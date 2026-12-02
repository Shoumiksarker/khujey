'use client';

import React, { useState } from 'react';
import { Camera, UploadCloud, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ImageSearchHighlight() {
  const [selectedDemo, setSelectedDemo] = useState(false);

  return (
    <section id="image-search-section" className="py-20 sm:py-28 border-t border-zinc-200/50 dark:border-zinc-800/80 bg-white/30 dark:bg-zinc-900/20 backdrop-blur-[2px]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left: Editorial Heading & Context */}
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-3">
              Upcoming Visual Search
            </p>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50 leading-tight">
              Can&apos;t describe it?<br />
              <span className="font-semibold text-zinc-950 dark:text-white">Show us.</span>
            </h2>

            <p className="mt-5 text-base text-zinc-600 dark:text-zinc-400 leading-relaxed font-normal max-w-lg">
              Some belongings are hard to put into words—a unique keychain, a specific phone case, or a hand-bound notebook. Soon, KHUJEY will let you upload a photo to discover visually similar items cataloged around your campus.
            </p>

            <div className="mt-8 flex items-center gap-4">
              <Button
                variant="primary"
                size="md"
                onClick={() => setSelectedDemo(!selectedDemo)}
                icon={<Camera className="w-4 h-4" />}
                className="px-5 py-2.5 rounded-lg"
              >
                Try Image Search
              </Button>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">
                Visual preview only
              </span>
            </div>
          </div>

          {/* Right: Minimalist, Understated Preview Frame */}
          <div className="lg:col-span-6">
            <div className="bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md border border-zinc-200/60 dark:border-zinc-800/80 rounded-2xl p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
              
              <div
                onClick={() => setSelectedDemo(!selectedDemo)}
                className={`border border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                  selectedDemo
                    ? 'border-emerald-500/60 bg-emerald-50/30 dark:bg-emerald-950/20'
                    : 'border-zinc-200 dark:border-zinc-700/80 bg-white/40 dark:bg-zinc-800/30 hover:bg-white/60 dark:hover:bg-zinc-800/50'
                }`}
              >
                <div className="w-12 h-12 mx-auto rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 mb-3">
                  {selectedDemo ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <UploadCloud className="w-6 h-6" />
                  )}
                </div>

                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {selectedDemo ? 'Sample image analyzed' : 'Drop a photo of your lost item'}
                </p>
                <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                  Supports JPG, PNG up to 10MB
                </p>
              </div>

              {/* Sample clean visual match feedback */}
              <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Visual match preview
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  {selectedDemo ? '94% similarity match found' : 'Ready for test photo'}
                </span>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
