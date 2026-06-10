import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Top-level /app/* gate: requires authentication only.
// The onboarded_at check lives in app/(app)/app/(authed)/layout.tsx so
// /app/onboarding remains reachable for not-yet-onboarded users.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  return (
    <div className="flex min-h-full flex-1 flex-col bg-transparent text-text-primary">
      {children}
    </div>
  );
}
