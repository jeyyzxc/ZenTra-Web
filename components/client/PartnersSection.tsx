'use client';

import React from 'react';

import { GailysLogo, LALogo, MTLogo, RGieLogo, YKLogo, YesStudioLogo } from './PartnerLogos';

import FadeIn from '@/components/shared/FadeIn';

interface PartnerItem {
  readonly id: number;
  readonly name: string;
  readonly component: React.ReactNode;
}

const PARTNERS: readonly PartnerItem[] = [
  {
    id: 1,
    name: "Gaily's",
    component: <GailysLogo />,
  },
  {
    id: 2,
    name: 'YK Photo Booth',
    component: <YKLogo />,
  },
  {
    id: 3,
    name: 'Lennard Antonio',
    component: <LALogo />,
  },
  {
    id: 4,
    name: 'R-Gie Garcia Films',
    component: <RGieLogo />,
  },
  {
    id: 5,
    name: 'Marvin Tomandao Films',
    component: <MTLogo />,
  },
  {
    id: 6,
    name: "It's a Yes Studio",
    component: <YesStudioLogo />,
  },
];

export default function PartnersSection() {
  return (
    <section
      aria-labelledby="trusted-partners-heading"
      className="w-full border-t border-neutral-900/10 bg-transparent px-4 pt-8 pb-16 md:px-12 md:pt-10"
    >
      <div className="mx-auto max-w-6xl">
        {/* Editorial Heading */}
        <div className="mb-10 flex w-full justify-center overflow-hidden md:mb-12">
          <div className="group relative flex w-full min-w-0 cursor-default items-center justify-center gap-3 md:gap-6">
            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-r from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 md:max-w-20 md:group-hover:max-w-40" />

            <h2
              id="trusted-partners-heading"
              className="shrink-0 text-center font-serif text-[1.05rem] font-normal uppercase tracking-[0.08em] text-ink transition-all duration-700 ease-out group-hover:text-[var(--palette-client-section)] group-hover:drop-shadow-[0_1px_1px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] min-[360px]:text-xl min-[360px]:tracking-[0.1em] md:text-4xl md:tracking-[0.14em] md:group-hover:tracking-[0.17em]"
            >
              OUR TRUSTED PARTNERS
            </h2>

            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-l from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 md:max-w-20 md:group-hover:max-w-40" />
          </div>
        </div>

        {/* 3x2 Logo-Only Partner Containers */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 md:gap-6">
          {PARTNERS.map((partner, index) => (
            <FadeIn key={partner.id} delay={index * 50} direction="up">
              <div
                aria-label={partner.name}
                className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-[var(--palette-gold)]/25 bg-[var(--palette-paper)]/95 p-3 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[var(--palette-booklet-cover)] hover:shadow-[0_16px_36px_-18px_color-mix(in_srgb,var(--palette-ink)_20%,transparent)]"
              >
                <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-[var(--palette-gold)]/20 sm:h-40">
                  <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                    {partner.component}
                  </div>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
}
