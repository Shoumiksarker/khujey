'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MapPin, Calendar, ArrowUpRight, Package } from 'lucide-react';
import type { Item, ItemDbStatus } from '@/types';

const STATUS_BADGE_STYLES: Record<ItemDbStatus, string> = {
  found: 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/30',
  lost: 'bg-amber-950/70 text-amber-300 border border-amber-500/30',
  claimed: 'bg-sky-950/70 text-sky-300 border border-sky-500/30',
  returned: 'bg-zinc-900/80 text-zinc-200 border border-zinc-500/30',
};

interface ItemThumbnailProps {
  imageUrl?: string;
  title: string;
  category: string;
  status: ItemDbStatus;
}

export function ItemThumbnail({
  imageUrl,
  title,
  category,
  status,
}: ItemThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedUrl = imageUrl?.trim() ?? '';
  const hasImage = trimmedUrl !== '' && failedSrc !== trimmedUrl;

  return (
    <div className="relative aspect-[16/10] w-full bg-zinc-100 dark:bg-zinc-800/80 overflow-hidden">
      {hasImage ? (
        <Image
          src={trimmedUrl}
          alt={title}
          fill
          unoptimized
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover group-hover:scale-102 transition-transform duration-300"
          onError={() => setFailedSrc(trimmedUrl)}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-500 px-4 text-center">
          <Package className="w-7 h-7 mb-1.5 opacity-60" />
          <span className="text-[11px] font-medium tracking-wide uppercase">
            {category}
          </span>
        </div>
      )}

      <div className="absolute top-3 left-3">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium uppercase tracking-wider backdrop-blur-md ${
            STATUS_BADGE_STYLES[status] ?? STATUS_BADGE_STYLES.lost
          }`}
        >
          {status}
        </span>
      </div>
    </div>
  );
}

interface EditorialItemCardProps {
  item: Item;
  onQuickView: (item: Item) => void;
  reportedDateLabel?: string;
  actionLabel?: string;
  footerSlot?: React.ReactNode;
}

export function EditorialItemCard({
  item,
  onQuickView,
  reportedDateLabel,
  actionLabel,
  footerSlot,
}: EditorialItemCardProps) {
  const displayStatus: ItemDbStatus = item.dbStatus ?? item.type;

  return (
    <div
      onClick={() => onQuickView(item)}
      className="group flex flex-col bg-white/60 dark:bg-zinc-900/40 backdrop-blur-xs border border-zinc-200/60 dark:border-zinc-800/80 rounded-xl overflow-hidden hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all duration-200 cursor-pointer"
    >
      <ItemThumbnail
        imageUrl={item.imageUrl}
        title={item.title}
        category={item.category}
        status={displayStatus}
      />

      <div className="p-4 sm:p-5 flex flex-col flex-1">
        {/* Category & Item Date */}
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
          <span className="truncate">{item.category}</span>
          <span className="text-[11px] shrink-0 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-zinc-400" />
            {item.timeAgo}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
          {item.title}
        </h3>

        {reportedDateLabel && (
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {reportedDateLabel}
          </p>
        )}

        {/* Location & Action */}
        <div className="mt-auto pt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-100 dark:border-zinc-800/60">
          <div className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{item.location}</span>
          </div>

          <span className="inline-flex items-center gap-1 shrink-0 ml-2 text-zinc-400 dark:text-zinc-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
            {actionLabel && <span className="text-[11px] font-medium">{actionLabel}</span>}
            <ArrowUpRight className="w-4 h-4" />
          </span>
        </div>

        {footerSlot && (
          <div
            className="pt-3 mt-3 border-t border-zinc-100 dark:border-zinc-800/60"
            onClick={(e) => e.stopPropagation()}
          >
            {footerSlot}
          </div>
        )}
      </div>
    </div>
  );
}
