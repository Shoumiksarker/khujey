'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Eye,
  Loader2,
  MapPin,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { ItemThumbnail } from '@/components/items/editorial-item-card';
import type { AdminModerationReport } from '@/lib/supabase/admin';
import type { Item, ReportStatus } from '@/types';

export const REPORT_STATUS_STYLES: Record<
  ReportStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending',
    className:
      'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25',
  },
  reviewed: {
    label: 'Reviewed',
    className:
      'bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-500/25',
  },
  resolved: {
    label: 'Resolved',
    className:
      'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25',
  },
  dismissed: {
    label: 'Dismissed',
    className:
      'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 border border-zinc-400/30',
  },
};

const MODERATION_ACTIONS: Array<{
  status: Extract<ReportStatus, 'reviewed' | 'resolved' | 'dismissed'>;
  label: string;
  variant: 'outline' | 'primary' | 'ghost';
}> = [
  { status: 'reviewed', label: 'Mark as Reviewed', variant: 'outline' },
  { status: 'resolved', label: 'Resolve Report', variant: 'primary' },
  { status: 'dismissed', label: 'Dismiss Report', variant: 'ghost' },
];

interface AdminReportReviewModalProps {
  report: AdminModerationReport | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus: (
    reportId: string,
    nextStatus: ReportStatus
  ) => Promise<{ updated: boolean; error: string | null }>;
  onDeleteItem: (
    itemId: string
  ) => Promise<{ deleted: boolean; error: string | null }>;
  onInspectItem: (item: Item) => void;
}

export function AdminReportReviewModal({
  report,
  isOpen,
  onClose,
  onUpdateStatus,
  onDeleteItem,
  onInspectItem,
}: AdminReportReviewModalProps) {
  const [updatingStatus, setUpdatingStatus] = useState<ReportStatus | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  if (!report) return null;

  const isBusy = updatingStatus !== null || isDeletingItem;
  const statusMeta = REPORT_STATUS_STYLES[report.status];

  const handleStatusClick = async (nextStatus: ReportStatus) => {
    if (isBusy || report.status === nextStatus) return;
    setActionError(null);
    setActionSuccess(null);
    setUpdatingStatus(nextStatus);

    const result = await onUpdateStatus(report.id, nextStatus);
    setUpdatingStatus(null);

    if (!result.updated) {
      setActionError(result.error || 'Could not update report status.');
      return;
    }

    setActionSuccess(`Report marked as ${nextStatus}.`);
  };

  const handleConfirmDelete = async () => {
    if (!report.item || isBusy) return;
    setActionError(null);
    setActionSuccess(null);
    setIsDeletingItem(true);

    const result = await onDeleteItem(report.item.id);
    setIsDeletingItem(false);

    if (!result.deleted) {
      setActionError(result.error || 'Could not remove this item.');
      return;
    }

    setConfirmingDelete(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Review Moderation Report">
      <div className="space-y-4">
        {/* Report Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            Submitted {report.createdAtLabel}
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.className}`}
          >
            {statusMeta.label}
          </span>
        </div>

        {/* Reason & Description */}
        <div className="space-y-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Reason
            </p>
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {report.reason}
            </p>
          </div>

          {report.description && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Additional Details
              </p>
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                {report.description}
              </p>
            </div>
          )}
        </div>

        {/* Reporter Info */}
        <div className="p-3 rounded-xl bg-zinc-50/80 dark:bg-zinc-950/50 border border-zinc-200/70 dark:border-zinc-800 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
            <UserIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>
              Reporter: {report.reporter?.full_name || 'Authenticated campus user'}
            </span>
          </div>
          {report.reporter?.email && (
            <p className="text-zinc-500 dark:text-zinc-400 pl-5">
              {report.reporter.email}
              {report.reporter.student_id ? ` · ID: ${report.reporter.student_id}` : ''}
              {report.reporter.department ? ` · ${report.reporter.department}` : ''}
            </p>
          )}
        </div>

        {/* Associated Item Preview */}
        {report.item ? (
          <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden bg-white/70 dark:bg-zinc-900/50">
            <div className="grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <ItemThumbnail
                  imageUrl={report.item.imageUrl}
                  title={report.item.title}
                  category={report.item.category}
                  status={report.item.dbStatus ?? report.item.type}
                />
              </div>
              <div className="sm:col-span-7 p-3.5 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {report.item.category}
                  </p>
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                    {report.item.title}
                  </h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                    {report.item.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                    {report.item.location}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Calendar className="w-3 h-3" />
                    {report.item.timeAgo}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-3.5 py-2.5 bg-zinc-50/70 dark:bg-zinc-950/40 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Eye className="w-3.5 h-3.5" />}
                onClick={() => onInspectItem(report.item!)}
                disabled={isBusy}
              >
                Inspect Item
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
            Associated item is no longer available.
          </div>
        )}

        {/* Feedback */}
        {actionError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{actionError}</span>
          </div>
        )}

        {actionSuccess && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Report Status Actions */}
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Update Report Status
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {MODERATION_ACTIONS.map((action) => {
              const isCurrent = report.status === action.status;
              const isLoading = updatingStatus === action.status;
              return (
                <Button
                  key={action.status}
                  type="button"
                  variant={action.variant}
                  size="sm"
                  disabled={isBusy || isCurrent}
                  onClick={() => void handleStatusClick(action.status)}
                >
                  {isLoading ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Updating...</span>
                    </span>
                  ) : (
                    action.label
                  )}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Explicit Reported Item Removal */}
        {report.item && (
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800">
            {!confirmingDelete ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Item violates campus guidelines?
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setActionError(null);
                    setConfirmingDelete(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Item</span>
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 space-y-2.5">
                <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                  Remove &ldquo;{report.item.title}&rdquo; from KHUJEY? Existing database cascade rules will also remove related claims and reports for this item.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isDeletingItem}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Cancel
                  </Button>
                  <button
                    type="button"
                    disabled={isDeletingItem}
                    onClick={() => void handleConfirmDelete()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isDeletingItem ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Removing...</span>
                      </>
                    ) : (
                      <span>Confirm Remove</span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
