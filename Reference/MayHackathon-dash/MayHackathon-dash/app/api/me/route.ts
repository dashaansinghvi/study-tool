import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';

type ProfilePayload = {
  display_name: string | null;
  onboarded_at: string | null;
  plan: 'free' | 'pro';
};

export async function GET() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return apiError('unauthorized', 'Not signed in.');
  }

  // Fetch profile. If it's missing, auto-create it with default settings to prevent silent failures.
  let { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('display_name, onboarded_at, plan')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return apiError('internal', 'Failed to load profile.', {
      details: profileError.message,
    });
  }

  // Auto-initialize the profile row if it doesn't exist in the database (safeguard)
  if (!profile) {
    const defaultName = user.email?.split('@')[0] || 'User';
    const { data: createdProfile, error: createError } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        display_name: defaultName,
        plan: 'free'
      })
      .select('display_name, onboarded_at, plan')
      .maybeSingle();

    if (!createError && createdProfile) {
      profile = createdProfile;
    }
  }

  return NextResponse.json({
    user: { id: user.id, email: user.email ?? '' },
    profile: profile ?? null,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return apiError('unauthorized', 'Not signed in.');
  }

  try {
    const body = await request.json();
    const { display_name } = body;

    if (typeof display_name !== 'string') {
      return apiError('bad_request', 'Missing or invalid display_name parameter.');
    }

    const trimmedName = display_name.trim();
    if (trimmedName.length === 0) {
      return apiError('bad_request', 'Display name cannot be empty.');
    }

    // Use upsert to guarantee that we either create or update the row with the correct display name
    const { data, error: updateError } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        display_name: trimmedName,
        updated_at: new Date().toISOString()
      })
      .select('display_name, onboarded_at, plan')
      .maybeSingle();

    if (updateError) {
      return apiError('internal', 'Failed to update profile display name.', {
        details: updateError.message,
      });
    }

    // Purge the dynamic router layout cache so headers immediately fetch the fresh display name
    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      profile: data,
    });
  } catch (err: any) {
    return apiError('bad_request', 'Invalid JSON payload.', { details: err.message });
  }
}
