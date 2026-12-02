'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/theme-context';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      suppressHydrationWarning
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl border border-zinc-200/60 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/80 backdrop-blur-xs text-zinc-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-700/60 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shadow-2xs cursor-pointer ${className}`}
      aria-label="Toggle theme"
      title="Toggle theme"
    >
      <span className="sr-only">Toggle theme</span>
      <div className="relative w-4 h-4">
        {/* Sun is shown in light mode, hidden in dark mode via CSS */}
        <Sun className="w-4 h-4 transition-transform duration-300 absolute inset-0 rotate-0 scale-100 opacity-100 dark:rotate-90 dark:scale-0 dark:opacity-0" />
        {/* Moon is hidden in light mode, shown in dark mode via CSS */}
        <Moon className="w-4 h-4 transition-transform duration-300 absolute inset-0 -rotate-90 scale-0 opacity-0 dark:rotate-0 dark:scale-100 dark:opacity-100 dark:text-emerald-400" />
      </div>
    </button>
  );
}
