'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, Search, X, RefreshCw } from 'lucide-react';
import { EditorialItemCard } from '@/components/items/editorial-item-card';
import { Button } from '@/components/ui/button';
import type { DbCategory, Item } from '@/types';

export type StatusFilter = 'all' | 'lost' | 'found';
export type DateRangeFilter = 'any' | 'today' | '7d' | '30d';
export type CategoryFilterOption = Pick<DbCategory, 'id' | 'name'>;

interface RecentlyReportedProps {
  items: Item[];
  totalCount: number | null;
  isLoading?: boolean;
  error?: string | null;
  requiresAuth?: boolean;
  filter: StatusFilter;
  onFilterChange: (filter: StatusFilter) => void;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  searchQuery?: string;
  categories: CategoryFilterOption[];
  selectedCategoryId: string;
  onCategoryChange: (categoryId: string) => void;
  locations: string[];
  selectedLocation: string;
  onLocationChange: (location: string) => void;
  selectedDateRange: DateRangeFilter;
  onDateRangeChange: (range: DateRangeFilter) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onRetry?: () => void;
  onQuickView: (item: Item) => void;
}

export function RecentlyReported({
  items,
  totalCount,
  isLoading = false,
  error = null,
  requiresAuth = false,
  filter,
  onFilterChange,
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  categories,
  selectedCategoryId,
  onCategoryChange,
  locations,
  selectedLocation,
  onLocationChange,
  selectedDateRange,
  onDateRangeChange,
  hasActiveFilters,
  onClearFilters,
  onRetry,
  onQuickView,
}: RecentlyReportedProps) {
  const effectiveCount = totalCount ?? items.length;
  const countLabel =
    effectiveCount === 0
      ? 'No items found'
      : effectiveCount === 1
        ? '1 item found'
        : `${effectiveCount} items found`;

  return (
    <section id="recent-items" className="py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200/50 dark:border-zinc-800/80 mb-6">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2">
              Campus Activity
            </p>
            <h2 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50">
              Recently reported
            </h2>
          </div>

          {/* Clean minimal Lost / Found / All filter tabs */}
          <div className="flex items-center gap-1 text-sm bg-white/40 dark:bg-zinc-900/40 p-1 rounded-xl border border-zinc-200/50 dark:border-zinc-800/60 backdrop-blur-xs w-fit">
            {(['all', 'lost', 'found'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => onFilterChange(tab)}
                className={`px-3 py-1.5 rounded-lg capitalize transition-all cursor-pointer text-xs sm:text-sm ${
                  filter === tab
                    ? 'font-semibold text-zinc-950 dark:text-white bg-white/90 dark:bg-zinc-800/90 shadow-2xs border border-zinc-200/60 dark:border-zinc-700/60 backdrop-blur-xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {tab === 'all' ? 'All' : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Minimal Editorial Search & Filter Controls */}
        {!requiresAuth && (
          <div className="mb-8 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              {/* Title Search Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit(searchInput);
                }}
                className="lg:col-span-4 relative flex items-center"
              >
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => onSearchInputChange(e.target.value)}
                  placeholder="Search item title..."
                  aria-label="Search item title"
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => onSearchSubmit('')}
                    aria-label="Clear search text"
                    className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>

              {/* Category Filter */}
              <div className="lg:col-span-3">
                <select
                  value={selectedCategoryId}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  aria-label="Filter by category"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Location Filter */}
              <div className="lg:col-span-3">
                <select
                  value={selectedLocation}
                  onChange={(e) => onLocationChange(e.target.value)}
                  aria-label="Filter by location"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="">All Locations</option>
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Range Filter */}
              <div className="lg:col-span-2">
                <select
                  value={selectedDateRange}
                  onChange={(e) => onDateRangeChange(e.target.value as DateRangeFilter)}
                  aria-label="Filter by date"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="any">Any Date</option>
                  <option value="today">Today</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                </select>
              </div>
            </div>

            {/* Subtle Result Count & Clear Filters Bar */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
                <span>{isLoading ? 'Searching...' : countLabel}</span>
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Filters</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* States: Loading / Error / Unauthenticated / Empty / Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col bg-white/50 dark:bg-zinc-900/40 border border-zinc-200/60 dark:border-zinc-800/80 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] w-full bg-zinc-200/70 dark:bg-zinc-800/70" />
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="flex justify-between">
                    <div className="h-3 w-20 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                    <div className="h-3 w-16 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                  </div>
                  <div className="h-4 w-3/4 rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/60">
                    <div className="h-3 w-1/2 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                  </div>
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
              Sign in with your campus account to view recently reported items.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              Log in to view items
            </Link>
          </div>
        ) : items.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {items.map((item) => (
              <EditorialItemCard
                key={item.id}
                item={item}
                onQuickView={onQuickView}
              />
            ))}
          </div>
        ) : (
          <div className="py-12 text-center space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No items found.
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Try changing your search or filters.
              </p>
            </div>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClearFilters}
              >
                Clear Filters
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
