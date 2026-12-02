'use client';

import React, { createContext, useContext, useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

let listeners: Array<() => void> = [];

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners = [...listeners, listener];

  // Listen to changes across tabs
  const handleStorage = (e: StorageEvent) => {
    if (e.key === 'khujey-theme') {
      const isDark = e.newValue === 'dark';
      document.documentElement.classList.toggle('dark', isDark);
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);

  // Listen to system preference changes if no manual preference is saved
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handleMediaChange = (e: MediaQueryListEvent) => {
    if (!localStorage.getItem('khujey-theme')) {
      document.documentElement.classList.toggle('dark', e.matches);
      listener();
    }
  };
  mediaQuery.addEventListener('change', handleMediaChange);

  return () => {
    listeners = listeners.filter((l) => l !== listener);
    window.removeEventListener('storage', handleStorage);
    mediaQuery.removeEventListener('change', handleMediaChange);
  };
}

function getThemeSnapshot(): Theme {
  if (typeof window === 'undefined') return 'light';
  // Check the document class first since head script applied it synchronously
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function getThemeServerSnapshot(): Theme {
  return 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribe, getThemeSnapshot, getThemeServerSnapshot);

  const setTheme = (newTheme: Theme) => {
    try {
      localStorage.setItem('khujey-theme', newTheme);
    } catch {}
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
    emitChange();
  };

  const toggleTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    const nextTheme: Theme = isCurrentlyDark ? 'light' : 'dark';
    setTheme(nextTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
