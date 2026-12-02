import React from 'react';

export function HowItWorks() {
  const steps = [
    {
      num: '01',
      title: 'Report',
      desc: 'Tell us what was lost or found with precise campus location details and a quick photo.',
    },
    {
      num: '02',
      title: 'Search',
      desc: 'Search items reported around campus using simple keywords, building filters, or dates.',
    },
    {
      num: '03',
      title: 'Reconnect',
      desc: 'Connect with the person or university proctor office who can help verify and return it.',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 sm:py-28 border-t border-zinc-200/50 dark:border-zinc-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-2xl mb-16">
          <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2">
            The Process
          </p>
          <h2 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50 leading-tight">
            Finding something shouldn&apos;t be complicated.
          </h2>
        </div>

        {/* 3 Steps: Pure Typography & Spacing (No Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-16">
          {steps.map((step) => (
            <div key={step.num} className="flex flex-col">
              <span className="text-sm font-mono text-zinc-400 dark:text-zinc-500 mb-4 font-medium">
                {step.num}
              </span>
              <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                {step.num} — {step.title}
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-normal">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
