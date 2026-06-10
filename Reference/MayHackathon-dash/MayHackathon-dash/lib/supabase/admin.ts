import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { MockQueryBuilder } from './mock-db';

// Service-role Supabase client. Bypasses RLS entirely — every caller must
// authenticate the user via createSupabaseServerClient first and re-verify
// that the referenced row belongs to that user before mutating.
//
// Never import this from client code. The `import 'server-only'` directive
// fails the build if a client component tries.
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const disconnect = process.env.NEXT_PUBLIC_DISCONNECT_SUPABASE === 'true';
  if (disconnect || !url) {
    return {
      auth: {
        admin: {
          async listUsers({ page, perPage }: any = {}) {
            const db = (globalThis as any)._mockDb;
            const profiles = db?.profiles || [];
            const demoEmail = process.env.TTAI_DEMO_USER_EMAIL || 'demo@voicebridge.ai';
            const users = profiles.map((p: any) => ({
              id: p.id,
              email: p.id === 'mock-user-id' ? demoEmail : 'another@voicebridge.ai',
            }));

            return {
              data: { users },
              error: null
            };
          }
        }
      },
      from(tableName: string) {
        return new MockQueryBuilder(tableName);
      }
    } as any;
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}

