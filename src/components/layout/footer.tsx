import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

export function Footer() {
  const links = [
    { name: 'Home', href: '/' },
    { name: 'Find', href: '/#recent-items' },
    { name: 'Report', href: '/report' },
    { name: 'How It Works', href: '/#how-it-works' },
  ];

  return (
    <footer className="border-t border-zinc-200/50 dark:border-zinc-800/80 bg-white/40 dark:bg-zinc-950/70 backdrop-blur-xs py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
          {/* Brand & Editorial Statement */}
          <div className="space-y-4 max-w-sm">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 relative shrink-0">
                <Image
                  src="/khujey-logo.png"
                  alt="KHUJEY"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </div>
              <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white font-mono">
                KHUJEY
              </span>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-400 font-normal leading-relaxed">
              Find what you&apos;ve lost.<br />
              Return what you&apos;ve found.
            </p>
          </div>

          {/* Simple Navigation */}
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-zinc-600 dark:text-zinc-400">
            {links.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>

        {/* Minimal Copyright */}
        <div className="mt-12 pt-8 border-t border-zinc-100 dark:border-zinc-900 text-xs text-zinc-400 dark:text-zinc-500 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} KHUJEY. Campus Lost &amp; Found Platform.</p>
          <p>Built for university communities.</p>
        </div>
      </div>
    </footer>
  );
}
