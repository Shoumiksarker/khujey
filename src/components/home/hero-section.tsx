'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Search, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HeroSectionProps {
  onSearch?: (query: string) => void;
  onFindClick?: () => void;
  onReportClick?: () => void;
  onImageSearchClick?: () => void;
}

export function HeroSection({
  onSearch,
  onFindClick,
  onReportClick,
  onImageSearchClick,
}: HeroSectionProps) {
  const [query, setQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(query);
    }
  };

  const handleSuggestionClick = (term: string) => {
    setQuery(term);
    if (onSearch) {
      onSearch(term);
    }
  };

  return (
    <section className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column: Editorial Headline & Product Search */}
          <div className="lg:col-span-7">
            
            {/* Small uppercase label */}
            <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-4">
              Campus Lost &amp; Found
            </p>

            {/* Large controlled headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50 leading-[1.12]">
              Lost something?<br />
              <span className="font-semibold text-zinc-950 dark:text-white">Let&apos;s find it.</span>
            </h1>

            {/* Supporting paragraph */}
            <p className="mt-5 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-xl leading-relaxed font-normal">
              Search lost and found items around your campus and reconnect with what matters.
            </p>

            {/* Search Interface as Main Interaction */}
            <form onSubmit={handleSearchSubmit} className="mt-8 max-w-xl">
              <div className="relative flex items-center bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/80 rounded-xl p-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)] dark:shadow-none focus-within:border-emerald-600 dark:focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-600 dark:focus-within:ring-emerald-500 transition-all">
                <Search className="w-5 h-5 text-zinc-400 dark:text-zinc-500 ml-3 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="What are you looking for?"
                  className="w-full pl-3 pr-2 py-2.5 bg-transparent text-sm sm:text-base text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="shrink-0 rounded-lg px-4 py-2 font-medium"
                >
                  Search
                </Button>
              </div>

              {/* Suggestions / Prompting cues */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="text-zinc-400 dark:text-zinc-500">Popular:</span>
                {['Phone', 'Wallet', 'Student ID', 'Keys', 'Backpack'].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSuggestionClick(item)}
                    className="hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline px-1 py-0.5 cursor-pointer"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </form>

            {/* Simple Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="md"
                onClick={onFindClick}
                className="px-5 py-2.5 rounded-lg"
              >
                Find an Item
              </Button>

            <Button
              variant="outline"
              size="md"
              onClick={onReportClick}
              className="px-5 py-2.5 rounded-lg border-zinc-200/90 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/60 backdrop-blur-xs hover:bg-white dark:hover:bg-zinc-800 shadow-2xs"
            >
              I Found Something
            </Button>

              <button
                type="button"
                onClick={onImageSearchClick}
                className="ml-2 text-xs font-medium text-zinc-600 hover:text-emerald-600 dark:text-zinc-400 dark:hover:text-emerald-400 transition-colors cursor-pointer underline underline-offset-4"
              >
                Or search with a photo →
              </button>
            </div>
          </div>

          {/* Right Column: Subtle Visual Composition (Searching for Lost Items) */}
          <div className="lg:col-span-5 relative mt-10 lg:mt-0">
            <div className="relative mx-auto max-w-sm sm:max-w-md">
              
              {/* 1. Main Translucent Glass Surface */}
              <div className="relative aspect-[4/3.8] rounded-2xl bg-white/55 dark:bg-zinc-900/40 backdrop-blur-md border border-zinc-200/60 dark:border-zinc-800/80 p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)] overflow-hidden">
                
                {/* 3 & 4. Subtle Abstract Campus Map / Search Ring Element */}
                <div className="absolute inset-0 pointer-events-none">
                  {/* Delicate abstract grid lines */}
                  <svg className="absolute inset-0 w-full h-full stroke-zinc-300/30 dark:stroke-zinc-700/25" fill="none">
                    <defs>
                      <pattern id="campus-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" strokeWidth="0.75" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#campus-grid)" />
                  </svg>

                  {/* Subtle search rings in KHUJEY green */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-emerald-500/15" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-emerald-500/20" />
                </div>

                {/* 2. Layered Lost-Item Visuals with Asymmetric Sizes */}
                <div className="relative h-full w-full flex items-center justify-center">
                  
                  {/* Main Item Visual: Smartphone in Editorial Frame */}
                  <div className="relative w-36 sm:w-40 aspect-[3/4.2] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700/70 shadow-sm z-10">
                    <Image
                      src="https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=600&q=80"
                      alt="Smartphone"
                      fill
                      sizes="160px"
                      className="object-cover"
                    />
                    
                    {/* Subtle Location Marker Tag */}
                    <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/60 to-transparent text-white">
                      <div className="flex items-center gap-1 text-[11px] font-medium truncate">
                        <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="truncate">Central Library</span>
                      </div>
                    </div>
                  </div>

                  {/* Supporting Item 1: Set of Keys (Asymmetric Top-Left Overlap) */}
                  <div className="absolute -top-1 left-2 sm:left-4 w-18 h-18 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-white/70 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/70 shadow-2xs z-20 backdrop-blur-xs">
                    <Image
                      src="https://images.unsplash.com/photo-1582139329536-e7284fece509?auto=format&fit=crop&w=300&q=80"
                      alt="Keys"
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>

                  {/* Supporting Item 2: Leather Wallet (Asymmetric Bottom-Right Overlap) */}
                  <div className="absolute -bottom-2 right-2 sm:right-4 w-24 sm:w-28 h-18 sm:h-20 rounded-xl overflow-hidden bg-white/70 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/70 shadow-2xs z-20 backdrop-blur-xs">
                    <Image
                      src="https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=300&q=80"
                      alt="Leather Wallet"
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  </div>

                  {/* Subtle Campus Search Marker */}
                  <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/60 dark:border-zinc-700/60 text-[10px] text-zinc-500 dark:text-zinc-400 z-10 backdrop-blur-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Campus Annex</span>
                  </div>

                </div>

              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
