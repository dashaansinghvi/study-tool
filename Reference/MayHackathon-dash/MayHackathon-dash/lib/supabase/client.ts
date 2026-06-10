import { createBrowserClient } from '@supabase/ssr';

// Browser Supabase client. Safe to import from client components.
// Reads NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY at call time.
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const disconnect = process.env.NEXT_PUBLIC_DISCONNECT_SUPABASE === 'true';
  if (disconnect || !url) {
    return {
      auth: {
        async signInWithPassword({ email, password }: any) {
          if (typeof document !== 'undefined') {
            document.cookie = `sb-dummy-token=true; path=/; max-age=3600; SameSite=Lax`;
            document.cookie = `sb-dummy-email=${encodeURIComponent(email)}; path=/; max-age=3600; SameSite=Lax`;
          }
          return { data: { user: { id: 'mock-user-id', email } }, error: null };
        },
        async signUp({ email, password }: any) {
          if (typeof document !== 'undefined') {
            document.cookie = `sb-dummy-token=true; path=/; max-age=3600; SameSite=Lax`;
            document.cookie = `sb-dummy-email=${encodeURIComponent(email)}; path=/; max-age=3600; SameSite=Lax`;
          }
          return {
            data: {
              user: { id: 'mock-user-id', email },
              session: { access_token: 'dummy' }
            },
            error: null
          };
        },
        async signInWithOtp({ email }: any) {
          if (typeof document !== 'undefined') {
            document.cookie = `sb-dummy-token=true; path=/; max-age=3600; SameSite=Lax`;
            document.cookie = `sb-dummy-email=${encodeURIComponent(email)}; path=/; max-age=3600; SameSite=Lax`;
          }
          return { data: { user: { id: 'mock-user-id', email } }, error: null };
        },
        async signOut() {
          if (typeof document !== 'undefined') {
            document.cookie = `sb-dummy-token=; path=/; max-age=0; SameSite=Lax`;
            document.cookie = `sb-dummy-email=; path=/; max-age=0; SameSite=Lax`;
          }
          return { error: null };
        }
      }
    } as any;
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

