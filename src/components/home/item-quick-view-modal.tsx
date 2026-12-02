'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MarkReturnedControl } from '@/components/items/mark-returned-control';
import { createClient } from '@/lib/supabase/client';
import type { ClaimStatus, Database, Item, ItemDbStatus } from '@/types';
import {
  MapPin,
  Calendar,
  ShieldCheck,
  Share2,
  Package,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

type ClaimInsertPayload = Database['public']['Tables']['claims']['Insert'];

interface ItemQuickViewModalProps {
  item: Item | null;
  isOpen: boolean;
  onClose: () => void;
  onItemUpdated?: () => void | Promise<void>;
}

export function ItemQuickViewModal({
  item,
  isOpen,
  onClose,
  onItemUpdated,
}: ItemQuickViewModalProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [localStatus, setLocalStatus] = useState<ItemDbStatus | null>(null);

  // Auth & existing claim status for this item
  const [isCheckingStatus, setIsCheckingStatus] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [existingClaimStatus, setExistingClaimStatus] = useState<ClaimStatus | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  // Claim form state
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimMessage, setClaimMessage] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [claimSubmittedSuccess, setClaimSubmittedSuccess] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen || !item) return;

    const currentItem = item;
    let isCancelled = false;

    async function checkEligibility() {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (isCancelled) return;

        if (authError || !user) {
          setCurrentUserId(null);
          setExistingClaimStatus(null);
          setIsCheckingStatus(false);
          return;
        }

        setCurrentUserId(user.id);

        // Only check for an existing claim if this is a claimable found item not owned by current user
        const isClaimableFound =
          currentItem.type === 'found' &&
          currentItem.dbStatus !== 'claimed' &&
          currentItem.dbStatus !== 'returned';
        const isItemOwner = Boolean(currentItem.userId && currentItem.userId === user.id);

        if (isClaimableFound && !isItemOwner) {
          const { data: existingClaim } = await supabase
            .from('claims')
            .select('status')
            .eq('item_id', currentItem.id)
            .eq('claimant_id', user.id)
            .maybeSingle();

          if (isCancelled) return;

          if (existingClaim?.status) {
            setExistingClaimStatus(existingClaim.status as ClaimStatus);
          }
        }
      } catch {
        // Keep safe defaults on lookup error
      } finally {
        if (!isCancelled) {
          setIsCheckingStatus(false);
        }
      }
    }

    checkEligibility();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, item]);

  if (!item) return null;

  const effectiveStatus: ItemDbStatus = localStatus ?? item.dbStatus ?? item.type;
  const isClaimableStatus =
    item.type === 'found' && effectiveStatus === 'found';
  const isOwner = Boolean(currentUserId && item.userId && currentUserId === item.userId);
  const hasImage =
    Boolean(item.imageUrl && item.imageUrl.trim() !== '') &&
    failedImageUrl !== item.imageUrl;

  const handleOpenClaim = () => {
    setSubmitError(null);
    setValidationError(null);

    if (!currentUserId) {
      setShowAuthPrompt(true);
      return;
    }

    if (isOwner || existingClaimStatus || !isClaimableStatus) {
      return;
    }

    setShowClaimForm(true);
  };

  const handleCancelClaimForm = () => {
    if (isSubmitting) return;
    setShowClaimForm(false);
    setValidationError(null);
    setSubmitError(null);
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setValidationError(null);
    setSubmitError(null);

    const trimmedMessage = claimMessage.trim();
    if (!trimmedMessage) {
      setValidationError('Please describe something to verify this item belongs to you.');
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();

      // 1. Verify authenticated user right before submitting
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setCurrentUserId(null);
        setShowClaimForm(false);
        setShowAuthPrompt(true);
        setSubmitError('Please log in to submit a claim.');
        setIsSubmitting(false);
        return;
      }

      // 2. Prevent owner self-claiming
      if (item.userId && user.id === item.userId) {
        setSubmitError('You cannot submit a claim for an item you reported.');
        setIsSubmitting(false);
        return;
      }

      // 3. Insert into public.claims (database generates id, created_at, updated_at)
      const payload: ClaimInsertPayload = {
        item_id: item.id,
        claimant_id: user.id,
        message: trimmedMessage,
        status: 'pending',
      };

      const { error: insertError } = await supabase.from('claims').insert(payload);

      if (insertError) {
        if (insertError.code === '23505') {
          setExistingClaimStatus('pending');
          setShowClaimForm(false);
          setSubmitError('You have already submitted a claim for this item.');
          setIsSubmitting(false);
          return;
        }

        if (insertError.code === '42501') {
          setSubmitError(
            'Unable to verify your profile permissions. Please ensure you are signed in with a complete profile.'
          );
          setIsSubmitting(false);
          return;
        }

        setSubmitError('Could not submit your claim right now. Please try again.');
        setIsSubmitting(false);
        return;
      }

      setExistingClaimStatus('pending');
      setClaimSubmittedSuccess(true);
      setShowClaimForm(false);
      setClaimMessage('');
      setIsSubmitting(false);
    } catch {
      setSubmitError('A network error occurred while submitting your claim. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={item.title}>
      <div className="space-y-4">
        {/* Item Image */}
        <div className="relative w-full aspect-16/10 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800">
          {hasImage ? (
            <Image
              src={item.imageUrl}
              alt={item.title}
              fill
              unoptimized
              className="object-cover"
              onError={() => setFailedImageUrl(item.imageUrl)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-500 p-4 text-center">
              <Package className="w-8 h-8 mb-2 opacity-60" />
              <span className="text-xs font-medium">{item.category}</span>
            </div>
          )}
          <div className="absolute top-3 left-3">
            <Badge
              variant={
                effectiveStatus === 'found'
                  ? 'found'
                  : effectiveStatus === 'lost'
                    ? 'lost'
                    : effectiveStatus === 'returned'
                      ? 'reunited'
                      : 'neutral'
              }
              size="md"
              className="capitalize"
            >
              {effectiveStatus}
            </Badge>
          </div>
          <div className="absolute top-3 right-3">
            <Badge variant="category" size="sm" className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xs">
              {item.category}
            </Badge>
          </div>
        </div>

        {/* Location & Date details */}
        <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-zinc-600 dark:text-zinc-400 py-2 border-y border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-1.5 font-medium">
            <MapPin className="w-3.5 h-3.5 text-emerald-500" />
            <span>{item.location}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>{item.timeAgo}</span>
          </div>
          {item.campusZone && (
            <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
              {item.campusZone}
            </span>
          )}
        </div>

        {/* Description */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
            Details &amp; Identifying Information
          </h4>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {item.description}
          </p>
        </div>

        {/* Campus Claim Instruction Notice */}
        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold block">Campus Safe Exchange Protocol</span>
            <span className="text-[11px] opacity-90 block">
              Ownership proof is required before hand-off. Submit a claim with identifying details so the item owner can review and verify it.
            </span>
          </div>
        </div>

        {/* Status / Feedback Messages */}
        {claimSubmittedSuccess && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <span>
              Claim submitted successfully. The item owner can now review your claim.
            </span>
          </div>
        )}

        {!claimSubmittedSuccess && existingClaimStatus && (
          <div
            role="status"
            className="p-3 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-300 flex items-center justify-between gap-2"
          >
            <span>You have already submitted a claim for this item.</span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium capitalize bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
              {existingClaimStatus}
            </span>
          </div>
        )}

        {submitError && !showClaimForm && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-400 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{submitError}</span>
          </div>
        )}

        {isClaimableStatus && isOwner && (
          <div className="p-3 rounded-xl bg-zinc-100/70 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-zinc-700/70 text-xs text-zinc-600 dark:text-zinc-400">
            You reported this item, so you cannot submit a claim for it.
          </div>
        )}

        {showAuthPrompt && !currentUserId && (
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-2.5 text-xs">
            <p className="text-zinc-700 dark:text-zinc-300">
              Please log in or register to submit a claim for this item.
            </p>
            <div className="flex items-center gap-2">
              <Link href="/login" onClick={onClose}>
                <Button variant="primary" size="sm" type="button">
                  Log in
                </Button>
              </Link>
              <Link href="/register" onClick={onClose}>
                <Button variant="outline" size="sm" type="button">
                  Register
                </Button>
              </Link>
            </div>
          </div>
        )}

        {isOwner && effectiveStatus === 'claimed' && (
          <div className="pt-1">
            <MarkReturnedControl
              itemId={item.id}
              itemStatus={effectiveStatus}
              isOwner={isOwner}
              onReturned={async () => {
                setLocalStatus('returned');
                await onItemUpdated?.();
              }}
            />
          </div>
        )}

        {/* Claim Form */}
        {showClaimForm && isClaimableStatus && !isOwner && !existingClaimStatus ? (
          <form
            noValidate
            onSubmit={handleClaimSubmit}
            className="p-4 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 space-y-3"
          >
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Claiming Item
              </p>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {item.title}
              </p>
            </div>

            {submitError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                <span>{submitError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="claimMessage"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Verification Details <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="claimMessage"
                rows={3}
                value={claimMessage}
                onChange={(e) => {
                  setClaimMessage(e.target.value);
                  if (validationError) setValidationError(null);
                  if (submitError) setSubmitError(null);
                }}
                placeholder="Describe something that can help verify this item belongs to you..."
                className="w-full text-xs sm:text-sm bg-white dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl p-3 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 resize-y"
              />
              {validationError && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {validationError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelClaimForm}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Submitting...</span>
                  </span>
                ) : (
                  'Submit Claim'
                )}
              </Button>
            </div>
          </form>
        ) : (
          /* Default Modal Footer Actions */
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5 justify-between">
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              icon={<Share2 className="w-3.5 h-3.5" />}
              onClick={() => {
                if (navigator.clipboard) {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedNotice(true);
                  setTimeout(() => setCopiedNotice(false), 2000);
                }
              }}
            >
              {copiedNotice ? 'Link Copied' : 'Share Link'}
            </Button>

            {isClaimableStatus ? (
              !isOwner && !existingClaimStatus && (
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full sm:w-auto"
                  disabled={isCheckingStatus}
                  onClick={handleOpenClaim}
                >
                  {isCheckingStatus ? 'Checking...' : 'Claim This Item'}
                </Button>
              )
            ) : effectiveStatus === 'lost' ? (
              <Link href="/report" onClick={onClose} className="w-full sm:w-auto">
                <Button variant="primary" size="sm" className="w-full sm:w-auto">
                  I Found This Item
                </Button>
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </Modal>
  );
}
