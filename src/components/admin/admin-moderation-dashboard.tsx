'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Calendar,
  Eye,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { EditorialItemCard, ItemThumbnail } from '@/components/items/editorial-item-card';
import { ItemQuickViewModal } from '@/components/home/item-quick-view-modal';
import {
  AdminReportReviewModal,
  REPORT_STATUS_STYLES,
} from '@/components/admin/admin-report-review-modal';
import { createClient } from '@/lib/supabase/client';
import {
  deleteItemAsAdmin,
  fetchAdminCategories,
  fetchAdminCategoryCounts,
  fetchAdminItems,
  fetchAdminReports,
  fetchAdminStats,
  updateAdminReportStatus,
  type AdminCategoryCount,
  type AdminCategoryOption,
  type AdminItemEntry,
  type AdminModerationReport,
  type AdminStats,
} from '@/lib/supabase/admin';
import type { Item, ItemDbStatus, ReportStatus } from '@/types';

type AdminTab = 'reports' | 'items';
type ReportStatusFilter = 'all' | ReportStatus;
type ItemStatusFilter = 'all' | ItemDbStatus;

interface AdminModerationDashboardProps {
  adminName?: string | null;
}

export function AdminModerationDashboard({ adminName }: AdminModerationDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>('reports');

  // Stats state
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Categories & grouped category counts state
  const [categories, setCategories] = useState<AdminCategoryOption[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<AdminCategoryCount[]>([]);
  const [isLoadingCategoryCounts, setIsLoadingCategoryCounts] = useState(true);
  const [categoryCountsError, setCategoryCountsError] = useState<string | null>(null);

  // Reports moderation state
  const [reports, setReports] = useState<AdminModerationReport[]>([]);
  const [reportsCount, setReportsCount] = useState<number | null>(null);
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [reportStatusFilter, setReportStatusFilter] = useState<ReportStatusFilter>('all');
  const [reportSearchInput, setReportSearchInput] = useState('');
  const [reportSearchQuery, setReportSearchQuery] = useState('');
  const reportDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeReportQueryRef = useRef('');

  // Items overview state
  const [items, setItems] = useState<AdminItemEntry[]>([]);
  const [itemsCount, setItemsCount] = useState<number | null>(null);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [itemStatusFilter, setItemStatusFilter] = useState<ItemStatusFilter>('all');
  const [itemCategoryFilter, setItemCategoryFilter] = useState('');
  const [itemSearchInput, setItemSearchInput] = useState('');
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const itemDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeItemQueryRef = useRef('');

  // Inline item delete state (for Items Overview tab)
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [overviewFeedback, setOverviewFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modals
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [inspectedItem, setInspectedItem] = useState<Item | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  useEffect(() => {
    activeReportQueryRef.current = reportSearchQuery;
  }, [reportSearchQuery]);

  useEffect(() => {
    activeItemQueryRef.current = itemSearchQuery;
  }, [itemSearchQuery]);

  useEffect(() => {
    return () => {
      if (reportDebounceRef.current) clearTimeout(reportDebounceRef.current);
      if (itemDebounceRef.current) clearTimeout(itemDebounceRef.current);
    };
  }, []);

  // Keep session and admin role enforced on auth transitions
  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session?.user) {
        router.replace('/login');
        return;
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .maybeSingle();
      if (profile?.role !== 'admin') {
        router.replace('/');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  const loadStats = useCallback(async () => {
    setIsLoadingStats(true);
    setStatsError(null);
    const supabase = createClient();
    const result = await fetchAdminStats(supabase);
    setStats(result.data);
    setStatsError(result.error);
    setIsLoadingStats(false);
  }, []);

  const loadCategories = useCallback(async () => {
    setIsLoadingCategoryCounts(true);
    setCategoryCountsError(null);
    const supabase = createClient();
    const [catResult, countResult] = await Promise.all([
      fetchAdminCategories(supabase),
      fetchAdminCategoryCounts(supabase),
    ]);
    if (!catResult.error) {
      setCategories(catResult.data);
    }
    setCategoryCounts(countResult.data);
    setCategoryCountsError(countResult.error);
    setIsLoadingCategoryCounts(false);
  }, []);

  const loadReports = useCallback(
    async (status: ReportStatusFilter, searchTitle: string) => {
      const supabase = createClient();
      const result = await fetchAdminReports(supabase, { status, searchTitle });
      setReports(result.data);
      setReportsCount(result.count);
      setReportsError(result.error);
      setIsLoadingReports(false);
    },
    []
  );

  const loadItems = useCallback(
    async (status: ItemStatusFilter, categoryId: string, searchTitle: string) => {
      const supabase = createClient();
      const result = await fetchAdminItems(supabase, {
        status,
        categoryId,
        searchTitle,
      });
      setItems(result.data);
      setItemsCount(result.count);
      setItemsError(result.error);
      setIsLoadingItems(false);
    },
    []
  );

  // Initial stats + categories + grouped category counts load
  useEffect(() => {
    let isCancelled = false;
    async function initMeta() {
      const supabase = createClient();
      const [statsRes, catRes, catCountRes] = await Promise.all([
        fetchAdminStats(supabase),
        fetchAdminCategories(supabase),
        fetchAdminCategoryCounts(supabase),
      ]);
      if (isCancelled) return;
      setStats(statsRes.data);
      setStatsError(statsRes.error);
      setIsLoadingStats(false);
      if (!catRes.error) {
        setCategories(catRes.data);
      }
      setCategoryCounts(catCountRes.data);
      setCategoryCountsError(catCountRes.error);
      setIsLoadingCategoryCounts(false);
    }
    void initMeta();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Load reports whenever report filters change
  useEffect(() => {
    let isCancelled = false;
    async function run() {
      const supabase = createClient();
      const result = await fetchAdminReports(supabase, {
        status: reportStatusFilter,
        searchTitle: reportSearchQuery,
      });
      if (isCancelled) return;
      setReports(result.data);
      setReportsCount(result.count);
      setReportsError(result.error);
      setIsLoadingReports(false);
    }
    void run();
    return () => {
      isCancelled = true;
    };
  }, [reportStatusFilter, reportSearchQuery]);

  // Load items whenever item filters change
  useEffect(() => {
    let isCancelled = false;
    async function run() {
      const supabase = createClient();
      const result = await fetchAdminItems(supabase, {
        status: itemStatusFilter,
        categoryId: itemCategoryFilter,
        searchTitle: itemSearchQuery,
      });
      if (isCancelled) return;
      setItems(result.data);
      setItemsCount(result.count);
      setItemsError(result.error);
      setIsLoadingItems(false);
    }
    void run();
    return () => {
      isCancelled = true;
    };
  }, [itemStatusFilter, itemCategoryFilter, itemSearchQuery]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadStats(),
      loadCategories(),
      loadReports(reportStatusFilter, reportSearchQuery),
      loadItems(itemStatusFilter, itemCategoryFilter, itemSearchQuery),
    ]);
  }, [
    loadStats,
    loadCategories,
    loadReports,
    loadItems,
    reportStatusFilter,
    reportSearchQuery,
    itemStatusFilter,
    itemCategoryFilter,
    itemSearchQuery,
  ]);

  // Report filter handlers
  const handleReportStatusChange = (nextStatus: ReportStatusFilter) => {
    if (nextStatus !== reportStatusFilter) {
      setIsLoadingReports(true);
      setReportsError(null);
      setReportStatusFilter(nextStatus);
    }
  };

  const applyReportSearch = (value: string) => {
    setReportSearchInput(value);
    if (value !== activeReportQueryRef.current) {
      setIsLoadingReports(true);
      setReportsError(null);
      setReportSearchQuery(value);
    } else if (reportsError) {
      setIsLoadingReports(true);
      setReportsError(null);
      void loadReports(reportStatusFilter, value);
    }
  };

  const handleReportSearchInput = (value: string) => {
    setReportSearchInput(value);
    if (reportDebounceRef.current) clearTimeout(reportDebounceRef.current);
    reportDebounceRef.current = setTimeout(() => {
      if (value !== activeReportQueryRef.current) {
        setIsLoadingReports(true);
        setReportsError(null);
        setReportSearchQuery(value);
      }
    }, 400);
  };

  const handleClearReportFilters = () => {
    if (reportDebounceRef.current) clearTimeout(reportDebounceRef.current);
    setReportSearchInput('');
    if (reportSearchQuery !== '' || reportStatusFilter !== 'all') {
      setIsLoadingReports(true);
      setReportsError(null);
      setReportSearchQuery('');
      setReportStatusFilter('all');
    }
  };

  // Item filter handlers
  const handleItemStatusChange = (nextStatus: ItemStatusFilter) => {
    if (nextStatus !== itemStatusFilter) {
      setIsLoadingItems(true);
      setItemsError(null);
      setItemStatusFilter(nextStatus);
    }
  };

  const handleItemCategoryChange = (nextCategoryId: string) => {
    if (nextCategoryId !== itemCategoryFilter) {
      setIsLoadingItems(true);
      setItemsError(null);
      setItemCategoryFilter(nextCategoryId);
    }
  };

  const applyItemSearch = (value: string) => {
    setItemSearchInput(value);
    if (value !== activeItemQueryRef.current) {
      setIsLoadingItems(true);
      setItemsError(null);
      setItemSearchQuery(value);
    } else if (itemsError) {
      setIsLoadingItems(true);
      setItemsError(null);
      void loadItems(itemStatusFilter, itemCategoryFilter, value);
    }
  };

  const handleItemSearchInput = (value: string) => {
    setItemSearchInput(value);
    if (itemDebounceRef.current) clearTimeout(itemDebounceRef.current);
    itemDebounceRef.current = setTimeout(() => {
      if (value !== activeItemQueryRef.current) {
        setIsLoadingItems(true);
        setItemsError(null);
        setItemSearchQuery(value);
      }
    }, 400);
  };

  const handleClearItemFilters = () => {
    if (itemDebounceRef.current) clearTimeout(itemDebounceRef.current);
    setItemSearchInput('');
    if (itemSearchQuery !== '' || itemStatusFilter !== 'all' || itemCategoryFilter !== '') {
      setIsLoadingItems(true);
      setItemsError(null);
      setItemSearchQuery('');
      setItemStatusFilter('all');
      setItemCategoryFilter('');
    }
  };

  // Moderation mutations
  const handleUpdateReportStatus = async (reportId: string, nextStatus: ReportStatus) => {
    const supabase = createClient();
    const result = await updateAdminReportStatus(supabase, reportId, nextStatus);
    if (result.updated) {
      await Promise.all([
        loadStats(),
        loadReports(reportStatusFilter, reportSearchQuery),
      ]);
    }
    return result;
  };

  const handleDeleteItem = async (itemId: string) => {
    setOverviewFeedback(null);
    const supabase = createClient();
    const result = await deleteItemAsAdmin(supabase, itemId);
    if (result.deleted) {
      setConfirmDeleteItemId(null);
      setOverviewFeedback({
        type: 'success',
        message: 'Item removed along with its related claims and reports.',
      });
      await refreshAll();
    } else {
      setOverviewFeedback({
        type: 'error',
        message: result.error || 'Could not remove this item.',
      });
    }
    return result;
  };

  const selectedReport =
    selectedReportId ? reports.find((r) => r.id === selectedReportId) ?? null : null;

  const hasActiveReportFilters = Boolean(
    reportSearchQuery.trim() || reportStatusFilter !== 'all'
  );
  const hasActiveItemFilters = Boolean(
    itemSearchQuery.trim() || itemStatusFilter !== 'all' || itemCategoryFilter !== ''
  );

  const statCells = stats
    ? [
        { label: 'Total Items', value: stats.totalItems },
        { label: 'Lost', value: stats.lostItems },
        { label: 'Found', value: stats.foundItems },
        { label: 'Claimed', value: stats.claimedItems },
        { label: 'Returned', value: stats.returnedItems },
        { label: 'Total Claims', value: stats.totalClaims },
        { label: 'Pending Reports', value: stats.pendingReports },
        { label: 'Resolved Reports', value: stats.resolvedReports },
        { label: 'Reported (7d)', value: stats.itemsLast7Days },
        { label: 'Reported (30d)', value: stats.itemsLast30Days },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50">
      <Navbar />

      <main className="flex-1 py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Editorial Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200/70 dark:border-zinc-800/80">
            <div>
              <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Administration</span>
              </p>
              <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50">
                Moderation &amp; Overview
              </h1>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                {adminName ? `Signed in as ${adminName}. ` : ''}
                Review submitted item reports, inspect listings, and moderate campus content.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void refreshAll()}
            >
              Refresh Data
            </Button>
          </div>

          {/* Live Platform Statistics Strip */}
          <section aria-label="Moderation statistics">
            {isLoadingStats ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/40 animate-pulse space-y-2"
                  >
                    <div className="h-3 w-16 rounded bg-zinc-200/80 dark:bg-zinc-800" />
                    <div className="h-6 w-10 rounded bg-zinc-200 dark:bg-zinc-800" />
                  </div>
                ))}
              </div>
            ) : statsError ? (
              <div
                role="alert"
                className="p-4 rounded-xl border border-rose-200/70 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{statsError}</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => void loadStats()}
                >
                  Retry
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {statCells.map((cell) => (
                  <div
                    key={cell.label}
                    className="p-4 rounded-xl border border-zinc-200/70 dark:border-zinc-800/80 bg-white/60 dark:bg-zinc-900/40"
                  >
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {cell.label}
                    </p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                      {cell.value}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tab Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Admin moderation sections"
              className="flex flex-wrap items-center gap-1 text-sm bg-white/50 dark:bg-zinc-900/50 p-1 rounded-xl border border-zinc-200/60 dark:border-zinc-800/80 max-w-full w-fit"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'reports'}
                onClick={() => setActiveTab('reports')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm transition-all cursor-pointer ${
                  activeTab === 'reports'
                    ? 'font-semibold text-zinc-950 dark:text-white bg-white dark:bg-zinc-800 shadow-2xs border border-zinc-200/60 dark:border-zinc-700/60'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                Reports Moderation
                {stats ? ` (${stats.pendingReports} pending)` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'items'}
                onClick={() => setActiveTab('items')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm transition-all cursor-pointer ${
                  activeTab === 'items'
                    ? 'font-semibold text-zinc-950 dark:text-white bg-white dark:bg-zinc-800 shadow-2xs border border-zinc-200/60 dark:border-zinc-700/60'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                All Items
                {stats ? ` (${stats.totalItems})` : ''}
              </button>
            </div>
          </div>

          {overviewFeedback && (
            <div
              role={overviewFeedback.type === 'error' ? 'alert' : 'status'}
              className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
                overviewFeedback.type === 'error'
                  ? 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                  : 'border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              <span>{overviewFeedback.message}</span>
              <button
                type="button"
                onClick={() => setOverviewFeedback(null)}
                aria-label="Dismiss notification"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 1: REPORTS MODERATION */}
          {activeTab === 'reports' && (
            <section aria-label="Reports moderation" className="space-y-6">
              {stats && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300 mr-1">
                    By status:
                  </span>
                  {(
                    [
                      ['pending', stats.pendingReports],
                      ['reviewed', stats.reviewedReports],
                      ['resolved', stats.resolvedReports],
                      ['dismissed', stats.dismissedReports],
                    ] as const
                  ).map(([statusKey, statusCount]) => (
                    <span
                      key={statusKey}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${REPORT_STATUS_STYLES[statusKey].className}`}
                    >
                      <span>{REPORT_STATUS_STYLES[statusKey].label}:</span>
                      <span>{statusCount}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Filter Bar */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      applyReportSearch(reportSearchInput);
                    }}
                    className="sm:col-span-6 relative flex items-center"
                  >
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={reportSearchInput}
                      onChange={(e) => handleReportSearchInput(e.target.value)}
                      placeholder="Search reported item title..."
                      aria-label="Search reported item title"
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                    {reportSearchInput && (
                      <button
                        type="button"
                        onClick={() => applyReportSearch('')}
                        aria-label="Clear report title search"
                        className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </form>

                  <div className="sm:col-span-4">
                    <select
                      value={reportStatusFilter}
                      onChange={(e) =>
                        handleReportStatusChange(e.target.value as ReportStatusFilter)
                      }
                      aria-label="Filter reports by status"
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                    >
                      <option value="all">All Report Statuses</option>
                      <option value="pending">Pending</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-end text-xs text-zinc-500 dark:text-zinc-400">
                    {hasActiveReportFilters && (
                      <button
                        type="button"
                        onClick={handleClearReportFilters}
                        className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Clear Filters</span>
                      </button>
                    )}
                  </div>
                </div>

                {!isLoadingReports && !reportsError && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {reportsCount === 0
                      ? 'No reports found'
                      : reportsCount === 1
                        ? '1 report found'
                        : `${reportsCount ?? reports.length} reports found`}
                  </p>
                )}
              </div>

              {/* Reports States */}
              {isLoadingReports ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl border border-zinc-200/70 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/40 animate-pulse space-y-3"
                    >
                      <div className="h-4 w-48 rounded bg-zinc-200/80 dark:bg-zinc-800" />
                      <div className="h-3 w-full max-w-md rounded bg-zinc-200/70 dark:bg-zinc-800" />
                      <div className="h-20 w-full rounded-xl bg-zinc-200/60 dark:bg-zinc-800/70" />
                    </div>
                  ))}
                </div>
              ) : reportsError ? (
                <div
                  role="alert"
                  className="py-12 px-6 border border-rose-200/70 dark:border-rose-900/40 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-3"
                >
                  <AlertCircle className="w-5 h-5 mx-auto text-rose-500" />
                  <p className="text-sm text-rose-700 dark:text-rose-300">{reportsError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setIsLoadingReports(true);
                      setReportsError(null);
                      void loadReports(reportStatusFilter, reportSearchQuery);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ) : reports.length === 0 ? (
                <div className="py-14 px-6 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl bg-white/50 dark:bg-zinc-900/40 text-center space-y-3">
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    No moderation reports found.
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {hasActiveReportFilters
                      ? 'Try changing your report status filter or title search.'
                      : 'Submitted reports from campus users will appear here for review.'}
                  </p>
                  {hasActiveReportFilters && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearReportFilters}
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => {
                    const badge = REPORT_STATUS_STYLES[report.status];
                    return (
                      <article
                        key={report.id}
                        className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white/65 dark:bg-zinc-900/45 overflow-hidden"
                      >
                        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                          {/* Report Details */}
                          <div className="lg:col-span-7 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                Reported {report.createdAtLabel}
                              </span>
                            </div>

                            <div>
                              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                {report.reason}
                              </h2>
                              {report.description && (
                                <p className="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                                  {report.description}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                              <span className="inline-flex items-center gap-1.5">
                                <UserIcon className="w-3.5 h-3.5 text-zinc-400" />
                                <span>
                                  {report.reporter?.full_name || 'Authenticated campus user'}
                                </span>
                              </span>
                              {report.reporter?.email && <span>{report.reporter.email}</span>}
                              {report.reporter?.student_id && (
                                <span>ID: {report.reporter.student_id}</span>
                              )}
                            </div>

                            <div className="pt-2 flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setSelectedReportId(report.id);
                                  setIsReportModalOpen(true);
                                }}
                              >
                                Review Report
                              </Button>

                              {report.item && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  icon={<Eye className="w-3.5 h-3.5" />}
                                  onClick={() => {
                                    setInspectedItem(report.item);
                                    setIsQuickViewOpen(true);
                                  }}
                                >
                                  Inspect Item
                                </Button>
                              )}
                            </div>
                          </div>

                          {/* Associated Item Snapshot */}
                          <div className="lg:col-span-5">
                            {report.item ? (
                              <div className="rounded-xl border border-zinc-200/70 dark:border-zinc-800 overflow-hidden bg-white/70 dark:bg-zinc-950/40">
                                <ItemThumbnail
                                  imageUrl={report.item.imageUrl}
                                  title={report.item.title}
                                  category={report.item.category}
                                  status={report.item.dbStatus ?? report.item.type}
                                />
                                <div className="p-3.5 space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                                    <span>{report.item.category}</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="w-3 h-3" />
                                      {report.item.timeAgo}
                                    </span>
                                  </div>
                                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                                    {report.item.title}
                                  </p>
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1 truncate">
                                    <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span>{report.item.location}</span>
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="p-4 rounded-xl border border-zinc-200/70 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                                Associated item could not be loaded.
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: ADMIN ITEM OVERVIEW */}
          {activeTab === 'items' && (
            <section aria-label="Admin item overview" className="space-y-6">
              {/* Items Grouped by Category (GROUP BY via PostgreSQL RPC) */}
              <div className="p-4 rounded-2xl border border-zinc-200/70 dark:border-zinc-800/80 bg-white/55 dark:bg-zinc-900/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Items by Category
                  </p>
                  {categoryCountsError && (
                    <button
                      type="button"
                      onClick={() => void loadCategories()}
                      className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>

                {isLoadingCategoryCounts ? (
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-7 w-28 rounded-lg bg-zinc-200/70 dark:bg-zinc-800 animate-pulse"
                      />
                    ))}
                  </div>
                ) : categoryCountsError ? (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {categoryCountsError}
                  </p>
                ) : categoryCounts.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    No categories found.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {categoryCounts.map((cat) => {
                      const isSelected = itemCategoryFilter === cat.category_id;
                      return (
                        <button
                          key={cat.category_id}
                          type="button"
                          onClick={() =>
                            handleItemCategoryChange(
                              isSelected ? '' : cat.category_id
                            )
                          }
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-medium'
                              : 'border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/40 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <span>{cat.category_name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold tabular-nums">
                            {cat.item_count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Filter Bar */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      applyItemSearch(itemSearchInput);
                    }}
                    className="sm:col-span-5 relative flex items-center"
                  >
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={itemSearchInput}
                      onChange={(e) => handleItemSearchInput(e.target.value)}
                      placeholder="Search item title..."
                      aria-label="Search admin item title"
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                    {itemSearchInput && (
                      <button
                        type="button"
                        onClick={() => applyItemSearch('')}
                        aria-label="Clear item title search"
                        className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </form>

                  <div className="sm:col-span-3">
                    <select
                      value={itemStatusFilter}
                      onChange={(e) =>
                        handleItemStatusChange(e.target.value as ItemStatusFilter)
                      }
                      aria-label="Filter items by status"
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                    >
                      <option value="all">All Statuses</option>
                      <option value="lost">Lost</option>
                      <option value="found">Found</option>
                      <option value="claimed">Claimed</option>
                      <option value="returned">Returned</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      value={itemCategoryFilter}
                      onChange={(e) => handleItemCategoryChange(e.target.value)}
                      aria-label="Filter items by category"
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

                  <div className="sm:col-span-1 flex items-center justify-end text-xs">
                    {hasActiveItemFilters && (
                      <button
                        type="button"
                        onClick={handleClearItemFilters}
                        className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>

                {!isLoadingItems && !itemsError && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {itemsCount === 0
                      ? 'No items found'
                      : itemsCount === 1
                        ? '1 item found'
                        : `${itemsCount ?? items.length} items found`}
                  </p>
                )}
              </div>

              {/* Items States */}
              {isLoadingItems ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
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
              ) : itemsError ? (
                <div
                  role="alert"
                  className="py-12 px-6 border border-rose-200/70 dark:border-rose-900/40 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-3"
                >
                  <AlertCircle className="w-5 h-5 mx-auto text-rose-500" />
                  <p className="text-sm text-rose-700 dark:text-rose-300">{itemsError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setIsLoadingItems(true);
                      setItemsError(null);
                      void loadItems(itemStatusFilter, itemCategoryFilter, itemSearchQuery);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ) : items.length === 0 ? (
                <div className="py-14 px-6 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl bg-white/50 dark:bg-zinc-900/40 text-center space-y-3">
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    No items found.
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Try changing your search or filters.
                  </p>
                  {hasActiveItemFilters && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearItemFilters}
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {items.map((entry) => {
                    const isConfirming = confirmDeleteItemId === entry.item.id;
                    const isDeleting = deletingItemId === entry.item.id;
                    return (
                      <EditorialItemCard
                        key={entry.item.id}
                        item={entry.item}
                        reportedDateLabel={`Created ${entry.createdAtLabel}`}
                        actionLabel="Inspect Item"
                        onQuickView={(clickedItem) => {
                          setInspectedItem(clickedItem);
                          setIsQuickViewOpen(true);
                        }}
                        footerSlot={
                          <div className="space-y-2">
                            {entry.ownerName && (
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                Posted by {entry.ownerName}
                              </p>
                            )}

                            {!isConfirming ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteItemId(entry.item.id)}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove Item</span>
                              </button>
                            ) : (
                              <div className="p-2.5 rounded-lg border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 space-y-2">
                                <p className="text-[11px] text-rose-800 dark:text-rose-300">
                                  Remove this item and cascade-delete related claims/reports?
                                </p>
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteItemId(null)}
                                    className="px-2 py-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:underline cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={async () => {
                                      setDeletingItemId(entry.item.id);
                                      await handleDeleteItem(entry.item.id);
                                      setDeletingItemId(null);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
                                  >
                                    {isDeleting ? (
                                      <>
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                        <span>Removing...</span>
                                      </>
                                    ) : (
                                      <span>Confirm</span>
                                    )}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        }
                      />
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      <Footer />

      <AdminReportReviewModal
        key={selectedReport?.id ?? 'none'}
        report={selectedReport}
        isOpen={isReportModalOpen && Boolean(selectedReport)}
        onClose={() => {
          setIsReportModalOpen(false);
          setSelectedReportId(null);
        }}
        onUpdateStatus={handleUpdateReportStatus}
        onDeleteItem={handleDeleteItem}
        onInspectItem={(itemToInspect) => {
          setIsReportModalOpen(false);
          setInspectedItem(itemToInspect);
          setIsQuickViewOpen(true);
        }}
      />

      <ItemQuickViewModal
        key={inspectedItem?.id ?? 'none'}
        item={inspectedItem}
        isOpen={isQuickViewOpen}
        onItemUpdated={refreshAll}
        onClose={() => {
          setIsQuickViewOpen(false);
          setInspectedItem(null);
        }}
      />
    </div>
  );
}
