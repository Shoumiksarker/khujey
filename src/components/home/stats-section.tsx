'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface EditorialStat {
  id: string;
  targetNumber: number;
  suffix?: string;
  label: string;
  detail: string;
}

interface StatsSectionProps {
  stats?: EditorialStat[] | null;
  isLoading?: boolean;
  requiresAuth?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const DEFAULT_STAT_METADATA: Array<Pick<EditorialStat, 'id' | 'label' | 'detail'>> = [
  {
    id: 'reported',
    label: 'Items reported',
    detail: 'Across all campus faculties and halls',
  },
  {
    id: 'found',
    label: 'Items found',
    detail: 'Safely registered with precise location tags',
  },
  {
    id: 'returned',
    label: 'Items returned',
    detail: 'Reunited directly or through varsity proctor',
  },
];

export function StatsSection({
  stats = null,
  isLoading = false,
  requiresAuth = false,
  error = null,
  onRetry,
}: StatsSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [hasAnimated, setHasAnimated] = useState(false);
  const [counts, setCounts] = useState<number[]>([0, 0, 0]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || hasAnimated) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasAnimated(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);

    return () => observer.disconnect();
  }, [hasAnimated]);

  useEffect(() => {
    if (!hasAnimated || !stats || stats.length === 0) return;

    const duration = 1100;
    let animationFrameId: number;
    let startTime: number | null = null;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);

      setCounts(stats.map((stat) => Math.round(stat.targetNumber * easeOut)));

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      } else {
        setCounts(stats.map((stat) => stat.targetNumber));
      }
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrameId);
  }, [hasAnimated, stats]);

  return (
    <section
      ref={sectionRef}
      className="py-12 sm:py-16 border-y border-zinc-200/50 dark:border-zinc-800/80 bg-white/40 dark:bg-zinc-900/25 backdrop-blur-[2px]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 lg:gap-16">
            {DEFAULT_STAT_METADATA.map((meta) => (
              <div key={meta.id} className="flex flex-col animate-pulse">
                <div className="h-8 w-16 rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
                <span className="mt-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  {meta.label}
                </span>
                <span className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-normal leading-relaxed">
                  {meta.detail}
                </span>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={onRetry}
              >
                Retry
              </Button>
            )}
          </div>
        ) : requiresAuth || !stats ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 lg:gap-16">
            {DEFAULT_STAT_METADATA.map((meta) => (
              <div key={meta.id} className="flex flex-col">
                <span className="text-2xl sm:text-3xl font-medium tracking-tight text-zinc-400 dark:text-zinc-600 font-sans">
                  —
                </span>
                <span className="mt-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  {meta.label}
                </span>
                <span className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-normal leading-relaxed">
                  Sign in to view live campus database totals
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 lg:gap-16">
            {stats.map((stat, index) => {
              const currentCount = hasAnimated ? (counts[index] ?? stat.targetNumber) : 0;
              const formatted = `${currentCount.toLocaleString('en-US')}${stat.suffix || ''}`;

              return (
                <div key={stat.id} className="flex flex-col">
                  <span className="text-2xl sm:text-3xl font-medium tracking-tight text-zinc-950 dark:text-zinc-50 font-sans tabular-nums">
                    {formatted}
                  </span>
                  <span className="mt-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    {stat.label}
                  </span>
                  <span className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-normal leading-relaxed">
                    {stat.detail}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
