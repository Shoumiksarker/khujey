'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { HeroSection } from '@/components/home/hero-section';
import {
  RecentlyReported,
  type CategoryFilterOption,
  type DateRangeFilter,
  type StatusFilter,
} from '@/components/home/recently-reported';
import { HowItWorks } from '@/components/home/how-it-works';
import { StatsSection, type EditorialStat } from '@/components/home/stats-section';
import { ReunitedPreview, type ReunitedItemEntry } from '@/components/home/reunited-preview';
import { ImageSearchHighlight } from '@/components/home/image-search-highlight';
import { ReportModal } from '@/components/home/report-modal';
import { ItemQuickViewModal } from '@/components/home/item-quick-view-modal';

import { createClient } from '@/lib/supabase/client';
import { formatDisplayDate } from '@/lib/format';
import type { DbItem, Item, ItemDetailsViewRow, ItemStatisticsRow } from '@/types';

const ITEM_DETAILS_SELECT =
  'id, user_id, category_id, title, description, status, location, date_lost_found, image_url, category_name, owner_name, created_at, updated_at';

function mapItemDetailsRowToItem(row: ItemDetailsViewRow): Item {
  const formattedDate = formatDisplayDate(row.date_lost_found);

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    type: row.status === 'found' ? 'found' : 'lost',
    dbStatus: row.status,
    category: row.category_name || 'Uncategorized',
    location: row.location,
    dateReported: row.date_lost_found,
    timeAgo: formattedDate,
    imageUrl: row.image_url || '',
    description: row.description,
    status: 'active',
  };
}

function getLocalDateOffset(daysOffset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [totalItemsCount, setTotalItemsCount] = useState<number | null>(null);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  // Filter dropdown options loaded from Supabase
  const [categoryOptions, setCategoryOptions] = useState<CategoryFilterOption[]>([]);
  const [locationOptions, setLocationOptions] = useState<string[]>([]);

  const [reunitedItems, setReunitedItems] = useState<ReunitedItemEntry[]>([]);
  const [isLoadingReunited, setIsLoadingReunited] = useState(true);
  const [reunitedError, setReunitedError] = useState<string | null>(null);

  const [editorialStats, setEditorialStats] = useState<EditorialStat[] | null>(null);
  const [totalReturnedCount, setTotalReturnedCount] = useState<number | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Modals state
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportType, setReportType] = useState<'found' | 'lost'>('found');

  // Search & filter state (backed by Supabase queries)
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>('any');

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeFiltersRef = useRef({
    searchQuery: '',
    statusFilter: 'all' as StatusFilter,
    categoryFilter: '',
    locationFilter: '',
    dateRangeFilter: 'any' as DateRangeFilter,
  });

  useEffect(() => {
    activeFiltersRef.current = {
      searchQuery,
      statusFilter,
      categoryFilter,
      locationFilter,
      dateRangeFilter,
    };
  }, [searchQuery, statusFilter, categoryFilter, locationFilter, dateRangeFilter]);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  const loadFilterOptionsFromSupabase = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return { categories: [] as CategoryFilterOption[], locations: [] as string[] };

      const [catRes, locRes] = await Promise.all([
        supabase.from('categories').select('id, name').order('name', { ascending: true }),
        supabase
          .from('items')
          .select('location')
          .not('location', 'is', null)
          .order('location', { ascending: true })
          .limit(500),
      ]);

      const categories = (catRes.data ?? []) as CategoryFilterOption[];
      const uniqueLocations = Array.from(
        new Set(
          ((locRes.data ?? []) as Array<Pick<DbItem, 'location'>>)
            .map((r) => r.location?.trim())
            .filter((loc): loc is string => Boolean(loc))
        )
      ).sort((a, b) => a.localeCompare(b));

      return { categories, locations: uniqueLocations };
    } catch {
      return { categories: [] as CategoryFilterOption[], locations: [] as string[] };
    }
  }, []);

  const queryItemStatisticsFromSupabase = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return {
          stats: null as EditorialStat[] | null,
          returnedCount: null as number | null,
          error: null as string | null,
        };
      }

      const { data, error } = await supabase.rpc('get_item_statistics');

      if (error || !Array.isArray(data) || data.length === 0) {
        return {
          stats: null as EditorialStat[] | null,
          returnedCount: null as number | null,
          error: 'Unable to load campus statistics right now.',
        };
      }

      const row = data[0] as ItemStatisticsRow;
      const returnedCount = Number(row.returned_items) || 0;
      const recent7dCount = Number(row.items_last_7_days) || 0;
      const mappedStats: EditorialStat[] = [
        {
          id: 'reported',
          targetNumber: Number(row.total_items) || 0,
          label: 'Items reported',
          detail: `${recent7dCount} ${recent7dCount === 1 ? 'item' : 'items'} reported in the last 7 days`,
        },
        {
          id: 'found',
          targetNumber: Number(row.found_items) || 0,
          label: 'Items found',
          detail: 'Safely registered with precise location tags',
        },
        {
          id: 'returned',
          targetNumber: returnedCount,
          label: 'Items returned',
          detail: 'Reunited directly or through varsity proctor',
        },
      ];

      return { stats: mappedStats, returnedCount, error: null as string | null };
    } catch {
      return {
        stats: null as EditorialStat[] | null,
        returnedCount: null as number | null,
        error: 'Unable to load campus statistics right now.',
      };
    }
  }, []);

  const queryReunitedFromSupabase = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return {
          items: [] as ReunitedItemEntry[],
          error: null as string | null,
          requiresAuth: true,
        };
      }

      const { data, error } = await supabase
        .from('item_details')
        .select(ITEM_DETAILS_SELECT)
        .eq('status', 'returned')
        .order('updated_at', { ascending: false })
        .limit(6);

      if (error) {
        return {
          items: [] as ReunitedItemEntry[],
          error: 'Unable to load reunited items right now. Please try again.',
          requiresAuth: false,
        };
      }

      const entries: ReunitedItemEntry[] = ((data ?? []) as ItemDetailsViewRow[]).map((row) => ({
        item: mapItemDetailsRowToItem(row),
        returnedDate: formatDisplayDate(row.updated_at || row.created_at),
      }));

      return {
        items: entries,
        error: null as string | null,
        requiresAuth: false,
      };
    } catch {
      return {
        items: [] as ReunitedItemEntry[],
        error: 'Unable to load reunited items right now. Please try again.',
        requiresAuth: false,
      };
    }
  }, []);

  const queryItemsFromSupabase = useCallback(
    async (filters: {
      queryText: string;
      status: StatusFilter;
      categoryId: string;
      location: string;
      dateRange: DateRangeFilter;
    }) => {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          return {
            items: [] as Item[],
            count: null as number | null,
            error: null as string | null,
            requiresAuth: true,
          };
        }

        let query = supabase
          .from('item_details')
          .select(ITEM_DETAILS_SELECT, { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(24);

        // Status filter: All -> no status restriction; Lost -> 'lost'; Found -> 'found'
        if (filters.status === 'lost' || filters.status === 'found') {
          query = query.eq('status', filters.status);
        }

        // Title partial case-insensitive search
        const trimmed = filters.queryText.trim();
        if (trimmed) {
          const escaped = trimmed.replace(/[%_\\]/g, '\\$&');
          query = query.ilike('title', `%${escaped}%`);
        }

        // Category filter
        if (filters.categoryId) {
          query = query.eq('category_id', filters.categoryId);
        }

        // Location filter
        if (filters.location) {
          query = query.eq('location', filters.location);
        }

        // Date filter using date_lost_found
        if (filters.dateRange === 'today') {
          query = query.eq('date_lost_found', getLocalDateOffset(0));
        } else if (filters.dateRange === '7d') {
          query = query.gte('date_lost_found', getLocalDateOffset(-7));
        } else if (filters.dateRange === '30d') {
          query = query.gte('date_lost_found', getLocalDateOffset(-30));
        }

        const { data, count, error } = await query;

        if (error) {
          return {
            items: [] as Item[],
            count: null as number | null,
            error: 'Unable to load reported items right now. Please try again later.',
            requiresAuth: false,
          };
        }

        return {
          items: ((data ?? []) as ItemDetailsViewRow[]).map(mapItemDetailsRowToItem),
          count: typeof count === 'number' ? count : null,
          error: null as string | null,
          requiresAuth: false,
        };
      } catch {
        return {
          items: [] as Item[],
          count: null as number | null,
          error: 'Unable to load reported items right now. Please try again later.',
          requiresAuth: false,
        };
      }
    },
    []
  );

  useEffect(() => {
    let isCancelled = false;

    async function loadItems() {
      const result = await queryItemsFromSupabase({
        queryText: searchQuery,
        status: statusFilter,
        categoryId: categoryFilter,
        location: locationFilter,
        dateRange: dateRangeFilter,
      });
      if (isCancelled) return;
      setItems(result.items);
      setTotalItemsCount(result.count);
      setItemsError(result.error);
      setRequiresAuth(result.requiresAuth);
      setIsLoadingItems(false);
    }

    loadItems();

    return () => {
      isCancelled = true;
    };
  }, [
    queryItemsFromSupabase,
    searchQuery,
    statusFilter,
    categoryFilter,
    locationFilter,
    dateRangeFilter,
  ]);

  useEffect(() => {
    let isCancelled = false;

    async function loadFilterOptions() {
      const { categories, locations } = await loadFilterOptionsFromSupabase();
      if (isCancelled) return;
      setCategoryOptions(categories);
      setLocationOptions(locations);
    }

    loadFilterOptions();

    return () => {
      isCancelled = true;
    };
  }, [loadFilterOptionsFromSupabase]);

  useEffect(() => {
    let isCancelled = false;

    async function loadReunited() {
      const result = await queryReunitedFromSupabase();
      if (isCancelled) return;
      setReunitedItems(result.items);
      setReunitedError(result.error);
      setRequiresAuth(result.requiresAuth);
      setIsLoadingReunited(false);
    }

    loadReunited();

    return () => {
      isCancelled = true;
    };
  }, [queryReunitedFromSupabase]);

  useEffect(() => {
    let isCancelled = false;

    async function loadStats() {
      const result = await queryItemStatisticsFromSupabase();
      if (isCancelled) return;
      setEditorialStats(result.stats);
      setTotalReturnedCount(result.returnedCount);
      setStatsError(result.error);
      setIsLoadingStats(false);
    }

    loadStats();

    return () => {
      isCancelled = true;
    };
  }, [queryItemStatisticsFromSupabase]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        const latest = activeFiltersRef.current;
        const [itemsResult, reunitedResult, filterOpts, statsResult] = await Promise.all([
          queryItemsFromSupabase({
            queryText: latest.searchQuery,
            status: latest.statusFilter,
            categoryId: latest.categoryFilter,
            location: latest.locationFilter,
            dateRange: latest.dateRangeFilter,
          }),
          queryReunitedFromSupabase(),
          loadFilterOptionsFromSupabase(),
          queryItemStatisticsFromSupabase(),
        ]);
        setItems(itemsResult.items);
        setTotalItemsCount(itemsResult.count);
        setItemsError(itemsResult.error);
        setRequiresAuth(itemsResult.requiresAuth);
        setIsLoadingItems(false);

        setReunitedItems(reunitedResult.items);
        setReunitedError(reunitedResult.error);
        setIsLoadingReunited(false);

        setCategoryOptions(filterOpts.categories);
        setLocationOptions(filterOpts.locations);

        setEditorialStats(statsResult.stats);
        setTotalReturnedCount(statsResult.returnedCount);
        setStatsError(statsResult.error);
        setIsLoadingStats(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [
    queryItemsFromSupabase,
    queryReunitedFromSupabase,
    loadFilterOptionsFromSupabase,
    queryItemStatisticsFromSupabase,
  ]);

  const handleQuickView = (item: Item) => {
    setSelectedItem(item);
    setIsQuickViewOpen(true);
  };

  const applySearchQuery = (value: string) => {
    setSearchInput(value);
    if (value !== activeFiltersRef.current.searchQuery) {
      setIsLoadingItems(true);
      setItemsError(null);
      setSearchQuery(value);
    } else if (itemsError) {
      void handleRetry();
    }
  };

  const handleHeroSearch = (query: string) => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    applySearchQuery(query);
    const element = document.getElementById('recent-items');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(() => {
      if (value !== activeFiltersRef.current.searchQuery) {
        setIsLoadingItems(true);
        setItemsError(null);
        setSearchQuery(value);
      }
    }, 400);
  };

  const handleSearchSubmit = (value: string) => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    applySearchQuery(value);
  };

  const handleFilterChange = (nextFilter: StatusFilter) => {
    if (nextFilter !== statusFilter) {
      setIsLoadingItems(true);
      setItemsError(null);
      setStatusFilter(nextFilter);
    }
  };

  const handleCategoryChange = (nextCategoryId: string) => {
    if (nextCategoryId !== categoryFilter) {
      setIsLoadingItems(true);
      setItemsError(null);
      setCategoryFilter(nextCategoryId);
    }
  };

  const handleLocationChange = (nextLocation: string) => {
    if (nextLocation !== locationFilter) {
      setIsLoadingItems(true);
      setItemsError(null);
      setLocationFilter(nextLocation);
    }
  };

  const handleDateRangeChange = (nextDateRange: DateRangeFilter) => {
    if (nextDateRange !== dateRangeFilter) {
      setIsLoadingItems(true);
      setItemsError(null);
      setDateRangeFilter(nextDateRange);
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      statusFilter !== 'all' ||
      categoryFilter !== '' ||
      locationFilter !== '' ||
      dateRangeFilter !== 'any'
  );

  const handleClearFilters = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    setSearchInput('');
    const hasQueryChanges =
      searchQuery !== '' ||
      statusFilter !== 'all' ||
      categoryFilter !== '' ||
      locationFilter !== '' ||
      dateRangeFilter !== 'any';
    if (hasQueryChanges) {
      setIsLoadingItems(true);
      setItemsError(null);
      setSearchQuery('');
      setStatusFilter('all');
      setCategoryFilter('');
      setLocationFilter('');
      setDateRangeFilter('any');
    }
  };

  const handleRetry = async () => {
    setIsLoadingItems(true);
    setItemsError(null);
    const [result, filterOpts, statsResult] = await Promise.all([
      queryItemsFromSupabase({
        queryText: searchQuery,
        status: statusFilter,
        categoryId: categoryFilter,
        location: locationFilter,
        dateRange: dateRangeFilter,
      }),
      loadFilterOptionsFromSupabase(),
      queryItemStatisticsFromSupabase(),
    ]);
    setItems(result.items);
    setTotalItemsCount(result.count);
    setItemsError(result.error);
    setRequiresAuth(result.requiresAuth);
    setCategoryOptions(filterOpts.categories);
    setLocationOptions(filterOpts.locations);
    setEditorialStats(statsResult.stats);
    setTotalReturnedCount(statsResult.returnedCount);
    setStatsError(statsResult.error);
    setIsLoadingStats(false);
    setIsLoadingItems(false);
  };

  const handleRetryStats = async () => {
    setIsLoadingStats(true);
    setStatsError(null);
    const statsResult = await queryItemStatisticsFromSupabase();
    setEditorialStats(statsResult.stats);
    setTotalReturnedCount(statsResult.returnedCount);
    setStatsError(statsResult.error);
    setIsLoadingStats(false);
  };

  const handleRetryReunited = async () => {
    setIsLoadingReunited(true);
    setReunitedError(null);
    const result = await queryReunitedFromSupabase();
    setReunitedItems(result.items);
    setReunitedError(result.error);
    setRequiresAuth(result.requiresAuth);
    setIsLoadingReunited(false);
  };

  const handleRefreshAll = async () => {
    await Promise.all([handleRetry(), handleRetryReunited()]);
  };

  const openReportModal = (type: 'found' | 'lost' = 'found') => {
    setReportType(type);
    setIsReportOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 relative selection:bg-emerald-500/20">
      {/* Subtle atmospheric ambient washes (barely visible in light mode to provide depth without color blobs) */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        {/* Soft top-right ambient wash */}
        <div className="absolute -top-24 right-[-5%] w-[580px] h-[580px] rounded-full bg-emerald-600/[0.025] dark:bg-emerald-500/[0.015] blur-[130px]" />
        {/* Soft mid-left ambient wash */}
        <div className="absolute top-[38%] -left-[10%] w-[520px] h-[520px] rounded-full bg-teal-600/[0.02] dark:bg-teal-500/[0.01] blur-[140px]" />
      </div>

      {/* 1. Navbar */}
      <Navbar />

      {/* Main Content Sections */}
      <main className="flex-1">
        {/* 2 & 3. Editorial Asymmetric Hero Section */}
        <HeroSection
          onSearch={handleHeroSearch}
          onFindClick={() => {
            const el = document.getElementById('recent-items');
            el?.scrollIntoView({ behavior: 'smooth' });
          }}
          onReportClick={() => openReportModal('found')}
          onImageSearchClick={() => {
            const el = document.getElementById('image-search-section');
            el?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {/* 4 & 5. Real PostgreSQL Aggregate Stats (get_item_statistics) */}
        <StatsSection
          stats={editorialStats}
          isLoading={isLoadingStats}
          requiresAuth={requiresAuth}
          error={statsError}
          onRetry={handleRetryStats}
        />

        {/* 6. Editorial Discovery: Recently Reported (Real Supabase Search & Filters) */}
        <RecentlyReported
          items={items}
          totalCount={totalItemsCount}
          isLoading={isLoadingItems}
          error={itemsError}
          requiresAuth={requiresAuth}
          filter={statusFilter}
          onFilterChange={handleFilterChange}
          searchInput={searchInput}
          onSearchInputChange={handleSearchInputChange}
          onSearchSubmit={handleSearchSubmit}
          searchQuery={searchQuery}
          categories={categoryOptions}
          selectedCategoryId={categoryFilter}
          onCategoryChange={handleCategoryChange}
          locations={locationOptions}
          selectedLocation={locationFilter}
          onLocationChange={handleLocationChange}
          selectedDateRange={dateRangeFilter}
          onDateRangeChange={handleDateRangeChange}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleClearFilters}
          onRetry={handleRetry}
          onQuickView={handleQuickView}
        />

        {/* 7. How KHUJEY Works (Typography & Spacing Driven) */}
        <HowItWorks />

        {/* 8. Search by Image (Visual Preview) */}
        <ImageSearchHighlight />

        {/* 9. Recently Reunited (Real Returned Items from Supabase) */}
        <ReunitedPreview
          items={reunitedItems}
          totalReturnedCount={totalReturnedCount}
          isLoading={isLoadingReunited}
          error={reunitedError}
          requiresAuth={requiresAuth}
          onRetry={handleRetryReunited}
          onQuickView={handleQuickView}
        />
      </main>

      {/* 10. Minimalist Footer */}
      <Footer />

      {/* Quick View Item Details Modal (With Real Claims & Returned Support) */}
      <ItemQuickViewModal
        key={selectedItem?.id ?? 'none'}
        item={selectedItem}
        isOpen={isQuickViewOpen}
        onItemUpdated={handleRefreshAll}
        onClose={() => {
          setIsQuickViewOpen(false);
          setSelectedItem(null);
        }}
      />

      {/* Report Item Modal (Connected to Supabase) */}
      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        defaultType={reportType}
        onItemCreated={handleRetry}
      />
    </div>
  );
}
