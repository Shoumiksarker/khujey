'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ArrowLeft, AlertCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { createClient } from '@/lib/supabase/client';
import { ensureUserProfile } from '@/lib/supabase/profile';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Reset messages
    setErrorMessage(null);
    setInfoMessage(null);

    // 1. Empty Email validation
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    // 2. Email format validation (rejects: abc, abc@, abc.com; accepts: example@gmail.com, student@university.edu)
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    // 3. Empty Password validation
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
          setErrorMessage('Invalid email or password.');
        } else if (msg.includes('email not confirmed')) {
          setErrorMessage('Please verify your email address before logging in.');
        } else {
          setErrorMessage(error.message || 'Login failed. Please check your credentials.');
        }
        setIsSubmitting(false);
        return;
      }

      if (data?.session) {
        // Ensure user profile exists in public.profiles table for verified users
        if (data.user) {
          const { error: profileError } = await ensureUserProfile(supabase, data.user);
          if (profileError) {
            console.error('Error ensuring profile during login:', profileError);
          }
        }

        router.push('/');
        router.refresh();
      } else {
        setIsSubmitting(false);
        setErrorMessage('Unable to establish a session. Please try again.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setErrorMessage('Network error occurred during login. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 selection:bg-emerald-500/20">
      
      {/* Top Utility Bar */}
      <header className="w-full px-4 sm:px-8 py-4 flex items-center justify-between border-b border-zinc-200/50 dark:border-zinc-800/60 bg-white/40 dark:bg-zinc-950/40 backdrop-blur-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to home</span>
        </Link>
        <ThemeToggle />
      </header>

      {/* Main Two-Part Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column: KHUJEY Branding & Philosophy */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            
            {/* Logo linked to home */}
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg w-fit"
            >
              <div className="w-10 h-10 relative shrink-0">
                <Image
                  src="/khujey-logo.png"
                  alt="KHUJEY Logo"
                  width={40}
                  height={40}
                  priority
                  className="object-contain"
                />
              </div>
              <span className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white font-mono flex items-center">
                KHUJEY
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 ml-1" />
              </span>
            </Link>

            {/* Tagline */}
            <div className="pt-2">
              <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2">
                Campus Lost &amp; Found
              </p>
              <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50 leading-snug">
                Find what you&apos;ve lost.<br />
                <span className="font-semibold text-zinc-950 dark:text-white">
                  Return what you&apos;ve found.
                </span>
              </h1>
              <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-normal max-w-sm">
                A centralized, safe university network to search for lost belongings and reconnect them with their owners.
              </p>
            </div>

            {/* Campus safe returns note */}
            <div className="pt-6 border-t border-zinc-200/60 dark:border-zinc-800/60 text-xs text-zinc-500 dark:text-zinc-400">
              <p>Designed for university students, faculty, and campus staff.</p>
            </div>

          </div>

          {/* Right Column: Clean Login Form */}
          <div className="lg:col-span-7 flex justify-center">
            <div className="w-full max-w-md bg-white/70 dark:bg-zinc-900/50 backdrop-blur-md border border-zinc-200/70 dark:border-zinc-800/80 rounded-2xl p-7 sm:p-9 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
              
              <div className="mb-6">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Welcome back
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 font-normal">
                  Sign in to continue to KHUJEY.
                </p>
              </div>

              {/* Validation / Info Alerts */}
              {errorMessage && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="mb-5 p-3 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-400 flex items-center gap-2.5 transition-all"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-5 p-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5 transition-all"
                >
                  <Info className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {/* Form */}
              <form noValidate onSubmit={handleSubmit} className="space-y-4">
                
                {/* Email Field */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                      if (infoMessage) setInfoMessage(null);
                    }}
                    placeholder="student@university.edu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                  />
                </div>

                {/* Password Field */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Password
                    </label>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                        if (infoMessage) setInfoMessage(null);
                      }}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 focus:outline-none p-1 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={isSubmitting}
                    className="py-2.5 rounded-xl text-sm font-semibold"
                  >
                    {isSubmitting ? 'Checking...' : 'Log in'}
                  </Button>
                </div>

              </form>

              {/* Register Prompt */}
              <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-800/80 text-center text-xs text-zinc-500 dark:text-zinc-400">
                <span>Don&apos;t have an account?</span>{' '}
                <Link
                  href="/register"
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline transition-colors"
                >
                  Register
                </Link>
              </div>

            </div>
          </div>

        </div>
      </main>

    </div>
  );
}
