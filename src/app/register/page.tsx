'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ArrowLeft, AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { createClient } from '@/lib/supabase/client';
import { ensureUserProfile } from '@/lib/supabase/profile';

export default function RegisterPage() {
  const router = useRouter();

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // States
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailConfirmationRequired, setEmailConfirmationRequired] = useState(false);

  const clearMessages = () => {
    if (errorMessage) setErrorMessage(null);
    if (successMessage) setSuccessMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    // 1. Validation: Full Name
    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    // 2. Validation: Email
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    // 3. Validation: Student ID
    if (!studentId.trim()) {
      setErrorMessage('Please enter your student ID.');
      return;
    }

    // 4. Validation: Department
    if (!department.trim()) {
      setErrorMessage('Please enter your department.');
      return;
    }

    // 5. Validation: Password minimum length
    if (!password) {
      setErrorMessage('Please enter a password.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    // 6. Validation: Confirm Password match
    if (!confirmPassword) {
      setErrorMessage('Please confirm your password.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();

      // 7. Supabase Auth Registration
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            student_id: studentId.trim(),
            department: department.trim(),
            phone: phone.trim() || null,
          },
        },
      });

      if (error) {
        const lowerErr = error.message.toLowerCase();
        if (
          lowerErr.includes('already registered') ||
          lowerErr.includes('already in use') ||
          lowerErr.includes('user already exists')
        ) {
          setErrorMessage('An account with this email already exists.');
        } else {
          setErrorMessage(error.message || 'Registration failed. Please check your information and try again.');
        }
        setIsSubmitting(false);
        return;
      }

      // Check if user already exists (Supabase with email confirmations returns empty identities)
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMessage('An account with this email already exists.');
        setIsSubmitting(false);
        return;
      }

      if (!data.user) {
        setErrorMessage('Unable to complete registration. Please try again.');
        setIsSubmitting(false);
        return;
      }

      // 8. Create corresponding row in public.profiles table
      // If a session is returned immediately (email confirmation disabled):
      if (data.session) {
        const { error: profileError } = await ensureUserProfile(supabase, data.user, {
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          student_id: studentId.trim(),
          department: department.trim(),
        });

        if (profileError) {
          console.error('Failed to create profile row:', profileError);
          // Show user-friendly error without exposing technical database internals
          setErrorMessage('Account was created, but profile setup could not be completed. Please try logging in.');
          setIsSubmitting(false);
          return;
        }

        // Redirect authenticated user to home page
        router.push('/');
        router.refresh();
      } else {
        // Email confirmation is enabled in Supabase project
        setEmailConfirmationRequired(true);
        setSuccessMessage(
          `Registration successful! A verification email has been sent to ${email.trim()}. Please verify your email before logging in.`
        );
        setIsSubmitting(false);
      }
    } catch (err) {
      console.error('Registration exception:', err);
      setErrorMessage('Network error occurred during registration. Please check your connection and try again.');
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          
          {/* Left Column: KHUJEY Branding & Info */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6 lg:sticky lg:top-24">
            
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
                Join the campus network.<br />
                <span className="font-semibold text-zinc-950 dark:text-white">
                  Find and return with ease.
                </span>
              </h1>
              <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-normal max-w-sm">
                Create a student or faculty account to report lost belongings, claim turned-in items, and help keep our campus connected.
              </p>
            </div>

            {/* Trust bullet points */}
            <div className="pt-6 border-t border-zinc-200/60 dark:border-zinc-800/60 space-y-2.5 text-xs text-zinc-500 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>Verified university accounts only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>Safe return verification via Campus Proctor Hub</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>End-to-end encrypted claim and ownership verification</span>
              </div>
            </div>

          </div>

          {/* Right Column: Registration Card */}
          <div className="lg:col-span-7 flex justify-center w-full">
            <div className="w-full max-w-lg bg-white/70 dark:bg-zinc-900/50 backdrop-blur-md border border-zinc-200/70 dark:border-zinc-800/80 rounded-2xl p-7 sm:p-9 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
              
              {emailConfirmationRequired ? (
                /* Verification Email Sent Confirmation Screen */
                <div className="py-6 text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                      Check your email
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                      We sent a confirmation link to <span className="font-semibold text-zinc-900 dark:text-zinc-200">{email}</span>. Click the link to verify your university account and activate your profile.
                    </p>
                  </div>
                  <div className="pt-4">
                    <Link
                      href="/login"
                      className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                    >
                      Go to Login
                    </Link>
                  </div>
                </div>
              ) : (
                /* Standard Registration Form */
                <>
                  <div className="mb-6">
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                      Create an account
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 font-normal">
                      Register to search, post, and claim lost campus belongings.
                    </p>
                  </div>

                  {/* Error Alert */}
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

                  {/* Success Alert */}
                  {successMessage && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="mb-5 p-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5 transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  <form noValidate onSubmit={handleSubmit} className="space-y-4">
                    
                    {/* Full Name Field */}
                    <div>
                      <label
                        htmlFor="fullName"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="fullName"
                        type="text"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          clearMessages();
                        }}
                        placeholder="e.g. Tanvir Ahmed"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      />
                    </div>

                    {/* Email Field */}
                    <div>
                      <label
                        htmlFor="email"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        University Email <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearMessages();
                        }}
                        placeholder="student@university.edu"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      />
                    </div>

                    {/* Student ID & Department (Two columns on sm+) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="studentId"
                          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                        >
                          Student ID <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="studentId"
                          type="text"
                          value={studentId}
                          onChange={(e) => {
                            setStudentId(e.target.value);
                            clearMessages();
                          }}
                          placeholder="2021-1-60-001"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="department"
                          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                        >
                          Department <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="department"
                          type="text"
                          value={department}
                          onChange={(e) => {
                            setDepartment(e.target.value);
                            clearMessages();
                          }}
                          placeholder="CSE, EEE, BBA..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        />
                      </div>
                    </div>

                    {/* Phone Field (Optional) */}
                    <div>
                      <label
                        htmlFor="phone"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Phone Number <span className="text-zinc-400 font-normal">(Optional)</span>
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clearMessages();
                        }}
                        placeholder="+880 1700 000000"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      />
                    </div>

                    {/* Password Field */}
                    <div>
                      <label
                        htmlFor="password"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearMessages();
                          }}
                          placeholder="Minimum 6 characters"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 focus:outline-none p-1 cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Password Field */}
                    <div>
                      <label
                        htmlFor="confirmPassword"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Confirm Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="confirmPassword"
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            clearMessages();
                          }}
                          placeholder="Re-enter your password"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 focus:outline-none p-1 cursor-pointer"
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                        {isSubmitting ? 'Creating account...' : 'Create account'}
                      </Button>
                    </div>

                  </form>

                  {/* Login Prompt */}
                  <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-800/80 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    <span>Already have an account?</span>{' '}
                    <Link
                      href="/login"
                      className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline transition-colors"
                    >
                      Log in
                    </Link>
                  </div>
                </>
              )}

            </div>
          </div>

        </div>
      </main>

    </div>
  );
}
