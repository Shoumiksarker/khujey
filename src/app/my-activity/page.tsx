'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  RefreshCw,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { EditorialItemCard, ItemThumbnail } from '@/components/items/editorial-item-card';
import { MarkReturnedControl } from '@/components/items/mark-returned-control';
import { ItemQuickViewModal } from '@/components/home/item-quick-view-modal';
import { createClient } from '@/lib/supabase/client';
import { formatDisplayDate } from '@/lib/format';
import type {
  ClaimStatus,
  Database,
  DbCategory,
  DbClaim,
  DbItem,
  Item,
  Profile,
} from '@/types';

type ActivityTab = 'reports' | 'claims' | 'incoming';

type ReportRow = Pick<
  Database['public']['Tables']['items']['Row'] & DbItem,
  | 'id'
  | 'user_id'
  | 'title'
  | 'description'
  | 'status'
  | 'location'
  | 'date_lost_found'
  | 'image_url'
  | 'created_at'
  | 'category_id'
> & {
  categories: Pick<DbCategory, 'name'> | Pick<DbCategory, 'name'>[] | null;
};

type ClaimItemJoin = Pick<
  DbItem,
  | 'id'
  | 'user_id'
  | 'title'
  | 'description'
  | 'status'
  | 'location'
  | 'date_lost_found'
  | 'image_url'
  | 'category_id'
> & {
  categories: Pick<DbCategory, 'name'> | Pick<DbCategory, 'name'>[] | null;
};

type ClaimantProfileJoin = Pick<Profile, 'full_name' | 'student_id' | 'department'>;

type ClaimRow = Pick<
  Database['public']['Tables']['claims']['Row'] & DbClaim,
  'id' | 'item_id' | 'claimant_id' | 'message' | 'status' | 'created_at'
> & {
  items: ClaimItemJoin | ClaimItemJoin[] | null;
};

type IncomingClaimRow = ClaimRow & {
  profiles: ClaimantProfileJoin | ClaimantProfileJoin[] | null;
};

interface ActivityReport {
  item: Item;
  reportedDate: string;
}

interface ActivityClaim {
  id: string;
  claimantId: string;
  message: string;
  status: ClaimStatus;
  submittedDate: string;
  item: Item | null;
}

interface IncomingClaim extends ActivityClaim {
  claimant: ClaimantProfileJoin | null;
}

const CLAIM_STATUS_STYLES: Record<ClaimStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className:
      'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25',
  },
  approved: {
    label: 'Approved',
    className:
      'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25',
  },
  rejected: {
    label: 'Rejected',
    className:
      'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25',
  },
};

function extractCategoryName(
  categories: Pick<DbCategory, 'name'> | Pick<DbCategory, 'name'>[] | null
): string {
  if (!categories) return 'Uncategorized';
  return Array.isArray(categories)
    ? categories[0]?.name || 'Uncategorized'
    : categories.name || 'Uncategorized';
}

function mapReportRow(row: ReportRow): ActivityReport {
  return {
    reportedDate: formatDisplayDate(row.created_at),
    item: {
      id: row.id,
      userId: row.user_id,
      title: row.title,
      type: row.status === 'found' ? 'found' : 'lost',
      dbStatus: row.status,
      category: extractCategoryName(row.categories),
      location: row.location,
      dateReported: row.date_lost_found,
      timeAgo: formatDisplayDate(row.date_lost_found),
      imageUrl: row.image_url || '',
      description: row.description,
      status: 'active',
    },
  };
}

function mapJoinedItem(joinedItem: ClaimItemJoin | null): Item | null {
  if (!joinedItem) return null;
  return {
    id: joinedItem.id,
    userId: joinedItem.user_id,
    title: joinedItem.title,
    type: joinedItem.status === 'found' ? 'found' : 'lost',
    dbStatus: joinedItem.status,
    category: extractCategoryName(joinedItem.categories),
    location: joinedItem.location,
    dateReported: joinedItem.date_lost_found,
    timeAgo: formatDisplayDate(joinedItem.date_lost_found),
    imageUrl: joinedItem.image_url || '',
    description: joinedItem.description,
    status: 'active',
  };
}

function mapClaimRow(row: ClaimRow): ActivityClaim {
  const joinedItem = Array.isArray(row.items) ? row.items[0] : row.items;

  return {
    id: row.id,
    claimantId: row.claimant_id,
    message: row.message,
    status: row.status,
    submittedDate: formatDisplayDate(row.created_at),
    item: mapJoinedItem(joinedItem ?? null),
  };
}

function mapIncomingClaimRow(row: IncomingClaimRow): IncomingClaim {
  const base = mapClaimRow(row);
  const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;

  return {
    ...base,
    claimant: profile ?? null,
  };
}

export default function MyActivityPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<ActivityTab>('reports');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  // My Reports state
  const [reports, setReports] = useState<ActivityReport[]>([]);
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [reportsSuccessMessage, setReportsSuccessMessage] = useState<string | null>(null);

  // My Claims state
  const [claims, setClaims] = useState<ActivityClaim[]>([]);
  const [isLoadingClaims, setIsLoadingClaims] = useState(true);
  const [claimsError, setClaimsError] = useState<string | null>(null);

  // Incoming Claims state (for items owned by current user)
  const [incomingClaims, setIncomingClaims] = useState<IncomingClaim[]>([]);
  const [isLoadingIncoming, setIsLoadingIncoming] = useState(true);
  const [incomingError, setIncomingError] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<{
    claimId: string;
    action: 'approve' | 'reject';
  } | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Quick View modal
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  const loadReports = useCallback(async (authenticatedUserId: string) => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('items')
        .select(
          'id, user_id, title, description, status, location, date_lost_found, image_url, created_at, category_id, categories(name)'
        )
        .eq('user_id', authenticatedUserId)
        .order('created_at', { ascending: false });

      if (error) {
        return {
          data: [] as ActivityReport[],
          error: 'Unable to load your reported items right now. Please try again.',
        };
      }

      return {
        data: ((data ?? []) as ReportRow[]).map(mapReportRow),
        error: null as string | null,
      };
    } catch {
      return {
        data: [] as ActivityReport[],
        error: 'Unable to load your reported items right now. Please try again.',
      };
    }
  }, []);

  const loadClaims = useCallback(async (authenticatedUserId: string) => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('claims')
        .select(
          'id, item_id, claimant_id, message, status, created_at, items(id, user_id, title, description, status, location, date_lost_found, image_url, category_id, categories(name))'
        )
        .eq('claimant_id', authenticatedUserId)
        .order('created_at', { ascending: false });

      if (error) {
        return {
          data: [] as ActivityClaim[],
          error: 'Unable to load your submitted claims right now. Please try again.',
        };
      }

      return {
        data: ((data ?? []) as ClaimRow[]).map(mapClaimRow),
        error: null as string | null,
      };
    } catch {
      return {
        data: [] as ActivityClaim[],
        error: 'Unable to load your submitted claims right now. Please try again.',
      };
    }
  }, []);

  const loadIncomingClaims = useCallback(async (authenticatedUserId: string) => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('claims')
        .select(
          'id, item_id, claimant_id, message, status, created_at, items!inner(id, user_id, title, description, status, location, date_lost_found, image_url, category_id, categories(name)), profiles(full_name, student_id, department)'
        )
        .eq('items.user_id', authenticatedUserId)
        .order('created_at', { ascending: false });

      if (error) {
        return {
          data: [] as IncomingClaim[],
          error: 'Unable to load incoming claims right now. Please try again.',
        };
      }

      return {
        data: ((data ?? []) as IncomingClaimRow[]).map(mapIncomingClaimRow),
        error: null as string | null,
      };
    } catch {
      return {
        data: [] as IncomingClaim[],
        error: 'Unable to load incoming claims right now. Please try again.',
      };
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function initActivity() {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (isCancelled) return;

      if (authError || !user) {
        router.replace('/login');
        return;
      }

      setUserId(user.id);
      setIsCheckingAuth(false);

      const [reportsResult, claimsResult, incomingResult] = await Promise.all([
        loadReports(user.id),
        loadClaims(user.id),
        loadIncomingClaims(user.id),
      ]);

      if (isCancelled) return;

      setReports(reportsResult.data);
      setReportsError(reportsResult.error);
      setIsLoadingReports(false);

      setClaims(claimsResult.data);
      setClaimsError(claimsResult.error);
      setIsLoadingClaims(false);

      setIncomingClaims(incomingResult.data);
      setIncomingError(incomingResult.error);
      setIsLoadingIncoming(false);
    }

    initActivity();

    return () => {
      isCancelled = true;
    };
  }, [router, loadReports, loadClaims, loadIncomingClaims]);

  const handleRetryReports = async () => {
    if (!userId) return;
    setIsLoadingReports(true);
    setReportsError(null);
    const result = await loadReports(userId);
    setReports(result.data);
    setReportsError(result.error);
    setIsLoadingReports(false);
  };

  const handleRetryClaims = async () => {
    if (!userId) return;
    setIsLoadingClaims(true);
    setClaimsError(null);
    const result = await loadClaims(userId);
    setClaims(result.data);
    setClaimsError(result.error);
    setIsLoadingClaims(false);
  };

  const handleRetryIncoming = async () => {
    if (!userId) return;
    setIsLoadingIncoming(true);
    setIncomingError(null);
    const result = await loadIncomingClaims(userId);
    setIncomingClaims(result.data);
    setIncomingError(result.error);
    setIsLoadingIncoming(false);
  };

  const handleClaimDecision = async (
    claim: IncomingClaim,
    action: 'approve' | 'reject'
  ) => {
    if (processingAction || claim.status !== 'pending') return;

    setActionFeedback(null);
    setProcessingAction({ claimId: claim.id, action });

    try {
      const supabase = createClient();

      // Always get authenticated user from Supabase Auth (never trust client-supplied ID)
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setProcessingAction(null);
        router.replace('/login');
        return;
      }

      // Verify ownership via the item relationship loaded from the database
      if (!claim.item || claim.item.userId !== user.id) {
        setActionFeedback({
          type: 'error',
          message: 'You are only allowed to manage claims for items you reported.',
        });
        setProcessingAction(null);
        return;
      }

      const nextStatus: ClaimStatus = action === 'approve' ? 'approved' : 'rejected';

      // Update ONLY this specific pending claim
      const { data: updatedClaimRows, error: claimUpdateError } = await supabase
        .from('claims')
        .update({ status: nextStatus })
        .eq('id', claim.id)
        .eq('status', 'pending')
        .select('id, status');

      if (claimUpdateError) {
        const message =
          claimUpdateError.code === '42501'
            ? 'Permission denied by database RLS policy while updating claim status.'
            : 'Could not update claim status right now. Please try again.';
        setActionFeedback({ type: 'error', message });
        setProcessingAction(null);
        return;
      }

      if (!updatedClaimRows || updatedClaimRows.length === 0) {
        setActionFeedback({
          type: 'error',
          message:
            'This claim could not be updated. It may have already been processed or lacks an owner update RLS policy.',
        });
        setProcessingAction(null);
        return;
      }

      let feedbackMessage =
        action === 'approve' ? 'Claim approved.' : 'Claim rejected.';

      // On approval, transition item status from 'found' -> 'claimed' ONLY when currently 'found'
      if (action === 'approve') {
        if (claim.item.dbStatus === 'found') {
          const { data: updatedItemRows, error: itemUpdateError } = await supabase
            .from('items')
            .update({ status: 'claimed' })
            .eq('id', claim.item.id)
            .eq('user_id', user.id)
            .eq('status', 'found')
            .select('id, status');

          if (itemUpdateError) {
            feedbackMessage =
              'Claim approved, but the item status could not be updated automatically.';
          } else if (updatedItemRows && updatedItemRows.length > 0) {
            feedbackMessage = 'Claim approved and item status updated to claimed.';
          } else {
            feedbackMessage =
              'Claim approved. Item status had already changed and was preserved.';
          }
        } else if (claim.item.dbStatus) {
          feedbackMessage = `Claim approved. Item status remains ${claim.item.dbStatus}.`;
        }
      }

      // Refresh displayed incoming claims and reports from Supabase
      const [incomingResult, reportsResult] = await Promise.all([
        loadIncomingClaims(user.id),
        loadReports(user.id),
      ]);

      setIncomingClaims(incomingResult.data);
      setIncomingError(incomingResult.error);
      setReports(reportsResult.data);
      setReportsError(reportsResult.error);

      setActionFeedback({ type: 'success', message: feedbackMessage });
    } catch {
      setActionFeedback({
        type: 'error',
        message: 'A network error occurred while updating the claim. Please try again.',
      });
    } finally {
      setProcessingAction(null);
    }
  };

  const refreshOwnerActivity = useCallback(
    async (showReturnedBanner = false) => {
      if (!userId) return;
      const [reportsResult, incomingResult] = await Promise.all([
        loadReports(userId),
        loadIncomingClaims(userId),
      ]);
      setReports(reportsResult.data);
      setReportsError(reportsResult.error);
      setIncomingClaims(incomingResult.data);
      setIncomingError(incomingResult.error);
      if (showReturnedBanner) {
        setReportsSuccessMessage('Item marked as returned.');
        setActionFeedback({
          type: 'success',
          message: 'Item marked as returned.',
        });
      }
    },
    [userId, loadReports, loadIncomingClaims]
  );

  const handleOpenItemDetails = (item: Item) => {
    setSelectedItem(item);
    setIsQuickViewOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 selection:bg-emerald-500/20">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {isCheckingAuth ? (
          <div className="py-24 flex flex-col items-center justify-center text-sm text-zinc-500 dark:text-zinc-400 gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span>Verifying your session...</span>
          </div>
        ) : (
          <div>
            {/* Editorial Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-zinc-200/60 dark:border-zinc-800/80 mb-10">
              <div>
                <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2">
                  Personal Activity
                </p>
                <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50">
                  My Activity
                </h1>
                <p className="mt-2 text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
                  Manage the items you&apos;ve reported and the claims you&apos;ve submitted.
                </p>
              </div>

              {/* Clean Tab Switcher */}
              <div
                role="tablist"
                aria-label="Activity Sections"
                className="flex flex-wrap items-center gap-1 text-sm bg-white/50 dark:bg-zinc-900/40 p-1 rounded-xl border border-zinc-200/60 dark:border-zinc-800/70 max-w-full w-fit"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'reports'}
                  onClick={() => setActiveTab('reports')}
                  className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer text-xs sm:text-sm ${
                    activeTab === 'reports'
                      ? 'font-semibold text-zinc-950 dark:text-white bg-white dark:bg-zinc-800 shadow-2xs border border-zinc-200/70 dark:border-zinc-700/70'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  My Reports{!isLoadingReports && !reportsError ? ` (${reports.length})` : ''}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'claims'}
                  onClick={() => setActiveTab('claims')}
                  className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer text-xs sm:text-sm ${
                    activeTab === 'claims'
                      ? 'font-semibold text-zinc-950 dark:text-white bg-white dark:bg-zinc-800 shadow-2xs border border-zinc-200/70 dark:border-zinc-700/70'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  My Claims{!isLoadingClaims && !claimsError ? ` (${claims.length})` : ''}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'incoming'}
                  onClick={() => setActiveTab('incoming')}
                  className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer text-xs sm:text-sm ${
                    activeTab === 'incoming'
                      ? 'font-semibold text-zinc-950 dark:text-white bg-white dark:bg-zinc-800 shadow-2xs border border-zinc-200/70 dark:border-zinc-700/70'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Incoming Claims
                  {!isLoadingIncoming && !incomingError ? ` (${incomingClaims.length})` : ''}
                </button>
              </div>
            </div>

            {/* Section 1: My Reports */}
            {activeTab === 'reports' && (
              <section aria-label="My Reports" className="space-y-4">
                {reportsSuccessMessage && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl border bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/20 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{reportsSuccessMessage}</span>
                  </div>
                )}

                {isLoadingReports ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col bg-white/50 dark:bg-zinc-900/40 border border-zinc-200/60 dark:border-zinc-800/80 rounded-xl overflow-hidden animate-pulse"
                      >
                        <div className="aspect-[16/10] w-full bg-zinc-200/70 dark:bg-zinc-800/70" />
                        <div className="p-5 space-y-3">
                          <div className="h-3 w-24 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                          <div className="h-4 w-3/4 rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
                          <div className="h-3 w-1/2 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                        </div>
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
                      onClick={handleRetryReports}
                    >
                      Retry
                    </Button>
                  </div>
                ) : reports.length === 0 ? (
                  <div className="py-16 px-6 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl bg-white/50 dark:bg-zinc-900/30 text-center space-y-4">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      No items reported yet.
                    </p>
                    <Link href="/report">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ArrowRight className="w-3.5 h-3.5" />}
                        iconPosition="right"
                      >
                        Report an Item
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
                    {reports.map((report) => (
                      <EditorialItemCard
                        key={report.item.id}
                        item={report.item}
                        reportedDateLabel={`Reported ${report.reportedDate}`}
                        actionLabel="View Details"
                        onQuickView={handleOpenItemDetails}
                        footerSlot={
                          report.item.dbStatus === 'claimed' ? (
                            <MarkReturnedControl
                              itemId={report.item.id}
                              itemStatus={report.item.dbStatus}
                              isOwner={true}
                              compact
                              onReturned={() => refreshOwnerActivity(true)}
                            />
                          ) : undefined
                        }
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Section 2: My Claims */}
            {activeTab === 'claims' && (
              <section aria-label="My Claims">
                {isLoadingClaims ? (
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="border border-zinc-200/60 dark:border-zinc-800/80 rounded-xl bg-white/50 dark:bg-zinc-900/40 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 animate-pulse"
                      >
                        <div className="w-full sm:w-44 aspect-[16/10] rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70 shrink-0" />
                        <div className="flex-1 space-y-3">
                          <div className="h-4 w-1/3 rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
                          <div className="h-3 w-2/3 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                          <div className="h-3 w-1/4 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : claimsError ? (
                  <div
                    role="alert"
                    className="py-12 px-6 border border-rose-200/70 dark:border-rose-900/40 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-3"
                  >
                    <AlertCircle className="w-5 h-5 mx-auto text-rose-500" />
                    <p className="text-sm text-rose-700 dark:text-rose-300">{claimsError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={handleRetryClaims}
                    >
                      Retry
                    </Button>
                  </div>
                ) : claims.length === 0 ? (
                  <div className="py-16 px-6 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl bg-white/50 dark:bg-zinc-900/30 text-center space-y-4">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      No claims submitted yet.
                    </p>
                    <Link href="/#recent-items">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ArrowRight className="w-3.5 h-3.5" />}
                        iconPosition="right"
                      >
                        Find an Item
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {claims.map((claim) => {
                      const statusMeta = CLAIM_STATUS_STYLES[claim.status];

                      return (
                        <div
                          key={claim.id}
                          className="border border-zinc-200/70 dark:border-zinc-800/80 rounded-xl bg-white/60 dark:bg-zinc-900/40 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-6 items-start"
                        >
                          {/* Item Thumbnail */}
                          {claim.item && (
                            <div className="w-full sm:w-48 shrink-0 rounded-lg overflow-hidden">
                              <ItemThumbnail
                                imageUrl={claim.item.imageUrl}
                                title={claim.item.title}
                                category={claim.item.category}
                                status={claim.item.dbStatus ?? claim.item.type}
                              />
                            </div>
                          )}

                          {/* Claim & Item Details */}
                          <div className="flex-1 min-w-0 w-full flex flex-col gap-2.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {claim.item?.category ?? 'Uncategorized'}
                                </p>
                                <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                  {claim.item?.title ?? 'Reported item'}
                                </h2>
                              </div>

                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${statusMeta.className}`}
                              >
                                {statusMeta.label}
                              </span>
                            </div>

                            {/* User's Claim Message */}
                            <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 bg-zinc-50/80 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800 rounded-lg px-3 py-2 leading-relaxed">
                              {claim.message}
                            </p>

                            {/* Metadata & Action Row */}
                            <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                {claim.item?.location && (
                                  <span className="inline-flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span>{claim.item.location}</span>
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                                  <span>Submitted {claim.submittedDate}</span>
                                </span>
                              </div>

                              {claim.item && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenItemDetails(claim.item!)}
                                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  View Details
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Section 3: Incoming Claims (Owner Claim Management) */}
            {activeTab === 'incoming' && (
              <section aria-label="Incoming Claims" className="space-y-4">
                {actionFeedback && (
                  <div
                    role={actionFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                      actionFeedback.type === 'success'
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-500/10 dark:bg-rose-500/15 border-rose-500/20 text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {actionFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    )}
                    <span>{actionFeedback.message}</span>
                  </div>
                )}

                {isLoadingIncoming ? (
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="border border-zinc-200/60 dark:border-zinc-800/80 rounded-xl bg-white/50 dark:bg-zinc-900/40 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 animate-pulse"
                      >
                        <div className="w-full sm:w-44 aspect-[16/10] rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70 shrink-0" />
                        <div className="flex-1 space-y-3">
                          <div className="h-4 w-1/3 rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
                          <div className="h-3 w-2/3 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                          <div className="h-3 w-1/4 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : incomingError ? (
                  <div
                    role="alert"
                    className="py-12 px-6 border border-rose-200/70 dark:border-rose-900/40 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-3"
                  >
                    <AlertCircle className="w-5 h-5 mx-auto text-rose-500" />
                    <p className="text-sm text-rose-700 dark:text-rose-300">{incomingError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={handleRetryIncoming}
                    >
                      Retry
                    </Button>
                  </div>
                ) : incomingClaims.length === 0 ? (
                  <div className="py-16 px-6 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl bg-white/50 dark:bg-zinc-900/30 text-center">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      No incoming claims yet.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {incomingClaims.map((claim) => {
                      const statusMeta = CLAIM_STATUS_STYLES[claim.status];
                      const isApproving =
                        processingAction?.claimId === claim.id &&
                        processingAction.action === 'approve';
                      const isRejecting =
                        processingAction?.claimId === claim.id &&
                        processingAction.action === 'reject';

                      return (
                        <div
                          key={claim.id}
                          className="border border-zinc-200/70 dark:border-zinc-800/80 rounded-xl bg-white/60 dark:bg-zinc-900/40 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-6 items-start"
                        >
                          {/* Item Thumbnail */}
                          {claim.item && (
                            <div className="w-full sm:w-48 shrink-0 rounded-lg overflow-hidden">
                              <ItemThumbnail
                                imageUrl={claim.item.imageUrl}
                                title={claim.item.title}
                                category={claim.item.category}
                                status={claim.item.dbStatus ?? claim.item.type}
                              />
                            </div>
                          )}

                          {/* Claim Details & Review Actions */}
                          <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {claim.item?.category ?? 'Uncategorized'}
                                  {claim.item?.dbStatus ? ` · Item status: ${claim.item.dbStatus}` : ''}
                                </p>
                                <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                  {claim.item?.title ?? 'Reported item'}
                                </h2>
                              </div>

                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${statusMeta.className}`}
                              >
                                {statusMeta.label}
                              </span>
                            </div>

                            {/* Claimant Information (non-sensitive fields only) */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50/70 dark:bg-zinc-800/40 border border-zinc-200/60 dark:border-zinc-800 rounded-lg px-3 py-2">
                              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                                <UserIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span>{claim.claimant?.full_name || 'Campus Member'}</span>
                              </span>
                              <span>
                                ID: {claim.claimant?.student_id || 'Not provided'}
                              </span>
                              <span>
                                Dept: {claim.claimant?.department || 'Not provided'}
                              </span>
                            </div>

                            {/* Full Claim Verification Message */}
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1">
                                Verification Message
                              </p>
                              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 bg-white/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800 rounded-lg px-3 py-2.5 leading-relaxed">
                                {claim.message}
                              </p>
                            </div>

                            {/* Metadata & Approve/Reject Controls */}
                            <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                {claim.item?.location && (
                                  <span className="inline-flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span>{claim.item.location}</span>
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                                  <span>Submitted {claim.submittedDate}</span>
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
                                {claim.item && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenItemDetails(claim.item!)}
                                    className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:underline cursor-pointer mr-1"
                                  >
                                    View Item
                                  </button>
                                )}

                                {claim.status === 'approved' &&
                                  claim.item?.dbStatus === 'claimed' && (
                                    <MarkReturnedControl
                                      itemId={claim.item.id}
                                      itemStatus={claim.item.dbStatus}
                                      isOwner={true}
                                      onReturned={() => refreshOwnerActivity(true)}
                                    />
                                  )}

                                {claim.status === 'pending' && (
                                  <>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={processingAction !== null}
                                      onClick={() => handleClaimDecision(claim, 'reject')}
                                      className="border-rose-200/80 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                      icon={
                                        isRejecting ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <X className="w-3.5 h-3.5" />
                                        )
                                      }
                                    >
                                      {isRejecting ? 'Rejecting...' : 'Reject'}
                                    </Button>

                                    <Button
                                      type="button"
                                      variant="primary"
                                      size="sm"
                                      disabled={processingAction !== null}
                                      onClick={() => handleClaimDecision(claim, 'approve')}
                                      icon={
                                        isApproving ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <Check className="w-3.5 h-3.5" />
                                        )
                                      }
                                    >
                                      {isApproving ? 'Approving...' : 'Approve'}
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />

      <ItemQuickViewModal
        key={selectedItem?.id ?? 'none'}
        item={selectedItem}
        isOpen={isQuickViewOpen}
        onItemUpdated={() => refreshOwnerActivity(true)}
        onClose={() => {
          setIsQuickViewOpen(false);
          setSelectedItem(null);
        }}
      />
    </div>
  );
}
