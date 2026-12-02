import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import type { EmailOtpType } from '@supabase/supabase-js';
import { ensureUserProfile } from '@/lib/supabase/profile';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const rawNext = searchParams.get('next') ?? '/';
  const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(`${origin}/`);
  }

  // Create the redirect response ONCE so multiple setAll invocations preserve all cookies
  const response = NextResponse.redirect(`${origin}${safeNext}`);

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error('Error exchanging auth code for session:', error.message);
      return response;
    }

    if (data?.user) {
      const { error: profileError } = await ensureUserProfile(supabase, data.user);
      if (profileError) {
        console.error('Error ensuring profile after code exchange:', profileError);
      }
    }

    return response;
  }

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (error) {
      console.error('Error verifying email OTP token:', error.message);
      return response;
    }

    if (data?.user) {
      const { error: profileError } = await ensureUserProfile(supabase, data.user);
      if (profileError) {
        console.error('Error ensuring profile after OTP verification:', profileError);
      }
    }

    return response;
  }

  // If visited directly with an active session, ensure profile exists idempotently
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { error: profileError } = await ensureUserProfile(supabase, user);
    if (profileError) {
      console.error('Error ensuring profile on callback visit:', profileError);
    }
  }

  return response;
}
