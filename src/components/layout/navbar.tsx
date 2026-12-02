'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Menu, X, ArrowRight, LogOut } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { ensureUserProfile } from '@/lib/supabase/profile';
import type { User } from '@supabase/supabase-js';

const ensuredProfileUserIds = new Set<string>();

export function Navbar() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const supabase = createClient();

    const syncUserRole = async (activeUser: User | null) => {
      if (!activeUser?.id) {
        if (isMounted) setIsAdmin(false);
        return;
      }

      if (!ensuredProfileUserIds.has(activeUser.id)) {
        ensuredProfileUserIds.add(activeUser.id);
        const { error } = await ensureUserProfile(supabase, activeUser);
        if (error) {
          ensuredProfileUserIds.delete(activeUser.id);
          console.error('Error ensuring user profile:', error);
        }
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (!isMounted) return;
      setIsAdmin(!profileError && profile?.role === 'admin');
    };

    // Check active session on mount
    supabase.auth.getUser().then(({ data: { user: activeUser } }) => {
      if (!isMounted) return;
      setUser(activeUser);
      void syncUserRole(activeUser);
    });

    // Listen to real-time auth state changes (login, logout, token refresh, email verification)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void syncUserRole(nextUser);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    if (user?.id) ensuredProfileUserIds.delete(user.id);
    await supabase.auth.signOut();
    setUser(null);
    setIsAdmin(false);
    setMobileMenuOpen(false);
    router.push('/');
    router.refresh();
  };

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Find', href: '/#recent-items' },
    { name: 'Report', href: '/report' },
    { name: 'How It Works', href: '/#how-it-works' },
  ];

  const displayName =
    user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const initial = displayName[0]?.toUpperCase() || 'U';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200/50 dark:border-zinc-800/80 bg-white/65 dark:bg-zinc-950/70 backdrop-blur-md shadow-[0_1px_2px_rgba(0,0,0,0.015)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Logo / Brand Name */}
          <div className="flex items-center gap-4 lg:gap-8">
            <Link
              href="/"
              className="group flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg p-1"
            >
              <div className="relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 shrink-0 group-hover:scale-105 transition-transform duration-200">
                <Image
                  src="/khujey-logo.png"
                  alt="KHUJEY Logo"
                  width={44}
                  height={44}
                  priority
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-xl sm:text-2xl font-black tracking-tight text-zinc-900 dark:text-white font-mono flex items-center">
                KHUJEY
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 ml-1" />
              </span>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="px-3 lg:px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 transition-colors"
                >
                  {link.name}
                </Link>
              ))}
            </nav>
          </div>

          {/* Right Actions: Theme Toggle, User Profile or Login/Register */}
          <div className="hidden md:flex items-center gap-2 lg:gap-3 shrink-0">
            <ThemeToggle />
            
            <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-800 mx-1" />

            {user ? (
              <div className="flex items-center gap-2 lg:gap-3">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="px-2.5 lg:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors"
                  >
                    Admin
                  </Link>
                )}

                <Link
                  href="/my-activity"
                  className="px-2.5 lg:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 transition-colors"
                >
                  My Activity
                </Link>

                <Link
                  href="/my-activity"
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60 text-xs hover:border-zinc-300 dark:hover:border-zinc-600 transition-colors shrink-0"
                >
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center text-[11px] shrink-0">
                    {initial}
                  </div>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 max-w-[130px] truncate">
                    {displayName}
                  </span>
                </Link>

                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors cursor-pointer rounded-lg hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40"
                  aria-label="Log out"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Log out</span>
                </button>
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Login
                </Link>

                <Link href="/register">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<ArrowRight className="w-4 h-4" />}
                    iconPosition="right"
                    className="shadow-xs"
                  >
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Right Controls: Theme Toggle & Hamburger */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              type="button"
              className="p-2 rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl px-4 pt-3 pb-6 animate-in slide-in-from-top-4 duration-200">
          <div className="flex flex-col gap-1.5 mb-5">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 rounded-xl text-base font-medium text-zinc-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
              >
                {link.name}
              </Link>
            ))}
          </div>

          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-col gap-2.5">
            {user ? (
              <div className="space-y-3">
                <Link
                  href="/my-activity"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center text-xs shrink-0">
                      {initial}
                    </div>
                    <div className="truncate">
                      <p className="font-semibold">{displayName}</p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                    My Activity →
                  </span>
                </Link>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 bg-emerald-500/10 hover:bg-emerald-500/15 transition-colors"
                  >
                    <span>Admin Moderation</span>
                    <span>→</span>
                  </Link>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 text-sm px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100/80 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log out</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center font-medium transition-all duration-200 text-sm px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center font-semibold transition-all duration-200 text-sm px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-600 dark:text-zinc-950"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
