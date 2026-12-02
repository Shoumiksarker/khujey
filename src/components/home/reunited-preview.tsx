'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { EditorialItemCard } from '@/components/items/editorial-item-card';
import { Button } from '@/components/ui/button';
import type { Item } from '@/types';

export interface ReunitedItemEntry {
  item: Item;
  returnedDate: string;
}

interface ReunitedPreviewProps {
  items: ReunitedItemEntry[];
  totalReturnedCount?: number | null;
  isLoading?: boolean;
  error?: string | null;
  requiresAuth?: boolean;
  onRetry?: () => void;
  onQuickView?: (item: Item) => void;
}

export function ReunitedPreview({
  items,
  totalReturnedCount = null,
  isLoading = false,
  error = null,
  requiresAuth = false,
  onRetry,
  onQuickView,
}: ReunitedPreviewProps) {
  const returnedSubtitle =
    !isLoading && !error && !requiresAuth && typeof totalReturnedCount === 'number'
      ? `${totalReturnedCount} ${totalReturnedCount === 1 ? 'item' : 'items'} safely returned to their owners across campus.`
      : 'Items safely returned to their owners across campus.';
  return (
    <section
      id="reunited-items"
      className="py-20 sm:py-28 border-t border-zinc-200/50 dark:border-zinc-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2">
            Campus Reunions
          </p>
          <h2 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50 leading-tight">
            Recently reunited.
          </h2>
          <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400 font-normal">
            {returnedSubtitle}
          </p>
        </div>

        {/* Loading / Error / Unauthenticated / Empty / Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col bg-white/50 dark:bg-zinc-900/40 border border-zinc-200/60 dark:border-zinc-800/80 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] w-full bg-zinc-200/70 dark:bg-zinc-800/70" />
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="h-3 w-24 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                  <div className="h-4 w-3/4 rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
                  <div className="h-3 w-1/2 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="py-12 px-6 border border-rose-200/70 dark:border-rose-900/40 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-3"
          >
            <AlertCircle className="w-5 h-5 mx-auto text-rose-500" />
            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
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
        ) : requiresAuth ? (
          <div className="py-12 px-6 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl bg-white/50 dark:bg-zinc-900/40 text-center space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Sign in with your campus account to view recently reunited items.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              Log in to view reunions
            </Link>
          </div>
        ) : items.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {items.map((entry) => (
              <EditorialItemCard
                key={entry.item.id}
                item={entry.item}
                reportedDateLabel={`Returned ${entry.returnedDate}`}
                actionLabel="View Details"
                onQuickView={(clickedItem) => onQuickView?.(clickedItem)}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-500 dark:text-zinc-400 py-10 text-center">
            No reunited items yet.
          </p>
        )}
      </div>
    </section>
  );
}
