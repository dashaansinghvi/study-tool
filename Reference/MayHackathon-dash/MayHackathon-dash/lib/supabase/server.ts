import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { MockQueryBuilder } from './mock-db';

// Cookie-aware server client for route handlers and server components.
// In Next.js 16, cookies() is async — must be awaited.
// The setAll handler may throw when invoked from a Server Component
// (Next.js disallows writing cookies during render). We swallow that
// error: middleware (or a route handler, the natural next request) will
// refresh the session on the next round-trip.
export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const disconnect = process.env.NEXT_PUBLIC_DISCONNECT_SUPABASE === 'true';
  const cookieStore = await cookies();

  if (disconnect || !url) {
    return {
      auth: {
        async getUser() {
          const hasToken = cookieStore.get('sb-dummy-token')?.value === 'true';
          const email = cookieStore.get('sb-dummy-email')?.value || 'demo@voicebridge.ai';
          if (hasToken) {
            return {
              data: {
                user: { id: 'mock-user-id', email }
              },
              error: null
            };
          }
          return { data: { user: null }, error: new Error('No mock session') };
        },
        async signOut() {
          cookieStore.set('sb-dummy-token', '', { maxAge: 0, path: '/' });
          cookieStore.set('sb-dummy-email', '', { maxAge: 0, path: '/' });
          return { error: null };
        }
      },
      from(tableName: string) {
        return new MockQueryBuilder(tableName);
      }
    } as any;
  }

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Component context — cookie writes happen on the next request.
          }
        },
      },
    },
  );
}

