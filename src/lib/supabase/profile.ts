import type { SupabaseClient, User } from '@supabase/supabase-js';

export interface ProfileOverrides {
  full_name?: string;
  email?: string;
  phone?: string | null;
  student_id?: string | null;
  department?: string | null;
}

/**
 * Ensures a row exists in `public.profiles` for the authenticated user.
 * Runs under the user's own authenticated session so Supabase RLS policies
 * (`auth.uid() = id` for SELECT and INSERT) are strictly enforced.
 * Safe to invoke multiple times without creating duplicate rows.
 */
export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User,
  overrides?: ProfileOverrides
): Promise<{ created: boolean; error: string | null }> {
  if (!user?.id) {
    return { created: false, error: 'Missing authenticated user ID.' };
  }

  // Verify the active authenticated user on the Supabase client
  await supabase.auth.getUser();

  // 1. Check if the profile row already exists to avoid duplicate inserts
  const {
    data: existingProfile,
    error: selectError,
    status: selectStatus,
  } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (selectError) {
    console.error('[ensureUserProfile] profiles SELECT failed', {
      httpStatus: selectStatus,
      code: selectError.code,
      message: selectError.message,
      details: selectError.details,
      hint: selectError.hint,
    });
    return { created: false, error: selectError.message };
  }

  if (existingProfile) {
    return { created: false, error: null };
  }

  // 2. Build profile payload from overrides or user_metadata stored during signUp
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;

  const rawFullName =
    overrides?.full_name ??
    (typeof meta.full_name === 'string' ? meta.full_name : '');

  const email = (
    overrides?.email ??
    user.email ??
    (typeof meta.email === 'string' ? meta.email : '')
  ).trim();

  if (!email) {
    return { created: false, error: 'Authenticated user has no email address.' };
  }

  // Satisfies CHECK (char_length(trim(full_name)) > 0) even if metadata was absent
  const fullName = rawFullName.trim() || email.split('@')[0] || 'KHUJEY User';

  const rawPhone =
    overrides?.phone !== undefined
      ? overrides.phone
      : typeof meta.phone === 'string'
        ? meta.phone
        : null;

  const rawStudentId =
    overrides?.student_id !== undefined
      ? overrides.student_id
      : typeof meta.student_id === 'string'
        ? meta.student_id
        : null;

  const rawDepartment =
    overrides?.department !== undefined
      ? overrides.department
      : typeof meta.department === 'string'
        ? meta.department
        : null;

  const { error: insertError, status: insertStatus } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      full_name: fullName,
      email,
      phone: rawPhone?.trim() || null,
      student_id: rawStudentId?.trim() || null,
      department: rawDepartment?.trim() || null,
      role: 'student',
    });

  if (insertError) {
    console.error('[ensureUserProfile] profiles INSERT failed', {
      httpStatus: insertStatus,
      code: insertError.code,
      message: insertError.message,
      details: insertError.details,
      hint: insertError.hint,
    });
    // 23505 = unique_violation (e.g. concurrent callback visit or pre-existing row)
    if (insertError.code === '23505') {
      return { created: false, error: null };
    }
    return { created: false, error: insertError.message };
  }

  return { created: true, error: null };
}
