'use client';

import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { markItemAsReturned } from '@/lib/supabase/items';
import type { ItemDbStatus } from '@/types';

interface MarkReturnedControlProps {
  itemId: string;
  itemStatus?: ItemDbStatus;
  isOwner: boolean;
  onReturned?: () => void | Promise<void>;
  compact?: boolean;
}

export function MarkReturnedControl({
  itemId,
  itemStatus,
  isOwner,
  onReturned,
  compact = false,
}: MarkReturnedControlProps) {
  const [confirming, setConfirming] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markedReturned, setMarkedReturned] = useState(false);

  if (!isOwner) return null;

  if (markedReturned) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Item marked as returned.</span>
      </div>
    );
  }

  if (itemStatus !== 'claimed') return null;

  const handleConfirm = async () => {
    if (isUpdating) return;
    setError(null);
    setIsUpdating(true);

    try {
      const supabase = createClient();
      const result = await markItemAsReturned(supabase, itemId);

      if (!result.updated) {
        setError(result.error || 'Could not mark item as returned.');
        setIsUpdating(false);
        return;
      }

      setMarkedReturned(true);
      setConfirming(false);
      setIsUpdating(false);
      await onReturned?.();
    } catch {
      setError('A network error occurred. Please try again.');
      setIsUpdating(false);
    }
  };

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        className={compact ? 'w-full' : undefined}
      >
        Mark as Returned
      </Button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-zinc-50/90 dark:bg-zinc-900/70 p-3 space-y-2.5 text-left">
      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
        Has this item been returned to its owner?
      </p>

      {error && (
        <div
          role="alert"
          className="p-2 rounded-lg bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-[11px] text-rose-700 dark:text-rose-400 flex items-center gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isUpdating}
          onClick={() => {
            setConfirming(false);
            setError(null);
          }}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={isUpdating}
          onClick={handleConfirm}
          icon={isUpdating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : undefined}
        >
          {isUpdating ? 'Updating...' : 'Mark as Returned'}
        </Button>
      </div>
    </div>
  );
}
