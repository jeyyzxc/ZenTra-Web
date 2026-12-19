import type { LucideIcon } from 'lucide-react';
import {
  ArrowUpRight,
  Camera,
  MonitorPlay,
  Snowflake,
  Sparkles,
  Sunset,
  TreePine,
  UsersRound,
  Waves,
  Wine,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import OpenChatbotButton from '@/components/chatbot/OpenChatbotButton';
import FadeIn from '@/components/shared/FadeIn';
import { optimizedPublicMediaPath } from '@/lib/public-media';

import {
  publicFacilities,
  publicVenueOnlyOption,
  type PublicFacilitySpace,
  type PublicVenueOnlyOption,
  type FacilityIcon,
} from '@/config/public-facilities';

export type FacilitySpace = Omit<PublicFacilitySpace, 'features'> & {
  features: readonly { icon: LucideIcon; label: string }[];
};

export type VenueOnlyOptionDisplay = Omit<PublicVenueOnlyOption, 'highlights'> & {
  highlights: readonly { icon: LucideIcon; label: string }[];
};

const facilityIcons: Record<FacilityIcon, LucideIcon> = {
  Camera,
  MonitorPlay,
  Snowflake,
  Sparkles,
  Sunset,
  TreePine,
  UsersRound,
  Waves,
  Wine,
};

export const featuredFacilities: readonly FacilitySpace[] = publicFacilities.map((space) => ({
  ...space,
  features: space.features.map((feature) => ({ ...feature, icon: facilityIcons[feature.icon] })),
}));

export const featuredVenueOnlyOption: VenueOnlyOptionDisplay = {
  ...publicVenueOnlyOption,
  highlights: publicVenueOnlyOption.highlights.map((item) => ({
    ...item,
    icon: facilityIcons[item.icon],
  })),
};

export default function FacilitiesShowcase({
  spaces = featuredFacilities,
  venueOnlyOption = featuredVenueOnlyOption,
}: {
  spaces?: readonly FacilitySpace[];
  venueOnlyOption?: VenueOnlyOptionDisplay;
}) {
  return (
    <div className="relative overflow-hidden bg-[var(--palette-pearl)] text-[var(--palette-night-subtle)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[-12rem] top-24 h-[28rem] w-[28rem] rounded-full bg-zion-accent/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-14rem] top-[42rem] h-[34rem] w-[34rem] rounded-full bg-[var(--palette-forest)]/10 blur-3xl"
      />

      <section
        id="facilities-spaces"
        className="scroll-mt-24 relative mx-auto w-full max-w-7xl px-[var(--layout-gutter)] pb-10 pt-20 md:pb-16 md:pt-28"
      >
        <FadeIn className="mx-auto max-w-4xl text-center">
          <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-[var(--palette-gold-border)]/25 bg-surface/70 px-5 py-2 shadow-sm backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--palette-gold-border)]" />
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[var(--palette-gold-ink)]">
              Explore our settings
            </p>
          </div>
          <h2 className="font-serif font-normal text-[clamp(2.75rem,7vw,5.6rem)] leading-[0.98] tracking-[-0.025em] text-[var(--palette-night-subtle)]">
            Three distinct spaces.
            <span className="mt-2 block font-normal italic text-[var(--palette-gold-border)]">
              One remarkable setting.
            </span>
          </h2>
          <p className="mx-auto mt-7 max-w-2xl font-sans text-base leading-relaxed text-[var(--palette-muted)] sm:text-lg">
            Move beautifully from indoor elegance to open-air celebrations, with every setting
            designed to make your guests feel considered and every moment feel effortless.
          </p>
        </FadeIn>
      </section>

      <section className="relative mx-auto w-full max-w-7xl space-y-8 px-[var(--layout-gutter)] pb-20 md:space-y-12 md:pb-28">
        {spaces.map((space, index) => {
          const isReversed = index % 2 === 1;

          return (
            <FadeIn
              key={space.id}
              delay={index * 90}
              direction={isReversed ? 'left' : 'right'}
              className="group"
            >
              <article
                id={`setting-${space.number}`}
                className="scroll-mt-24 grid overflow-hidden rounded-[2rem] border border-white/80 bg-surface/75 shadow-[0_26px_80px_-40px_color-mix(in_srgb,var(--palette-night)_42%,transparent)] backdrop-blur-xl transition duration-700 hover:-translate-y-1 hover:shadow-[0_34px_90px_-38px_color-mix(in_srgb,var(--palette-night)_50%,transparent)] motion-reduce:transform-none motion-reduce:transition-none lg:grid-cols-12"
              >
                <div
                  className={`relative min-h-[24rem] overflow-hidden sm:min-h-[31rem] lg:col-span-7 lg:min-h-[38rem] ${
                    isReversed ? 'lg:order-2' : ''
                  }`}
                >
                  <Image
                    src={optimizedPublicMediaPath(space.imageSrc)}
                    alt={space.imageAlt}
                    fill
                    sizes="(min-width: 1280px) 730px, (min-width: 1024px) 58vw, 100vw"
                    className="object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.055] motion-reduce:transform-none motion-reduce:transition-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--palette-night-card)]/75 via-transparent to-black/10" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 text-white sm:p-8">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-[0.14em] text-[var(--palette-cream)]">
                        {space.category}
                      </p>
                      <p className="mt-2 font-serif text-3xl font-normal sm:text-4xl">
                        {space.name}
                      </p>
                    </div>
                    <span
                      className="font-serif text-5xl font-normal text-white/45 sm:text-6xl"
                      aria-hidden="true"
                    >
                      {space.number}
                    </span>
                  </div>

                  {space.isNew ? (
                    <div className="absolute left-5 top-5 sm:left-8 sm:top-8">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[var(--palette-cream)]/70 bg-[var(--palette-night-subtle)]/88 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--palette-gold-soft)] shadow-[0_10px_30px_color-mix(in_srgb,var(--palette-night)_28%,transparent)] backdrop-blur-md">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        New
                      </span>
                    </div>
                  ) : null}
                </div>

                <div
                  className={`flex flex-col justify-center p-7 sm:p-10 lg:col-span-5 lg:p-12 xl:p-14 ${
                    isReversed ? 'lg:order-1' : ''
                  }`}
                >
                  <p className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-[var(--palette-gold-border)]/25 bg-[var(--palette-paper)] px-3.5 py-1 text-xs font-medium uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[var(--palette-gold-border)]"
                      aria-hidden="true"
                    />
                    Setting {space.number}
                  </p>
                  <h3 className="font-serif font-normal text-[clamp(2.4rem,4vw,4rem)] leading-none tracking-[-0.02em] text-[var(--palette-night-subtle)]">
                    {space.name}
                  </h3>
                  <div className="my-6 h-px w-16 bg-gradient-to-r from-[var(--palette-gold-border)] to-transparent" />
                  <p className="font-sans text-base leading-relaxed text-[var(--palette-muted)] sm:text-[1.0625rem]">
                    {space.description}
                  </p>

                  <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    {space.features.map((feature) => (
                      <li
                        key={feature.label}
                        className="flex items-center gap-3 rounded-2xl border border-[var(--palette-gold-hover)]/20 bg-[var(--palette-paper)] px-4 py-3 text-sm font-medium text-[var(--palette-forest)] transition-colors duration-300 hover:border-[var(--palette-gold-border)]/45 hover:bg-[var(--palette-gold-soft)] motion-reduce:transition-none"
                      >
                        <feature.icon
                          className="h-4 w-4 shrink-0 text-[var(--palette-gold-border)]"
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                        <span>{feature.label}</span>
                      </li>
                    ))}
                  </ul>

                  <OpenChatbotButton
                    prompt={`Tell me about ${space.name}`}
                    className="mt-9 inline-flex min-h-11 w-fit items-center gap-3 rounded-full border border-[var(--palette-night-subtle)]/15 px-5 py-3 text-xs font-medium uppercase tracking-[0.1em] text-[var(--palette-night-subtle)] transition-all duration-300 hover:border-[var(--palette-gold-border)] hover:bg-[var(--palette-night-subtle)] hover:text-[var(--palette-gold-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    Ask about this setting
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </OpenChatbotButton>
                </div>
              </article>
            </FadeIn>
          );
        })}
      </section>

      {/* Dedicated Standalone Venue Only Option — Visually Distinct From Settings 01–03 */}
      <section
        id="venue-only-option"
        aria-labelledby="venue-only-option-heading"
        className="scroll-mt-24 relative mx-auto w-full max-w-7xl px-[var(--layout-gutter)] pb-8"
      >
        <FadeIn>
          <div className="mb-6 flex items-center gap-4">
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--palette-gold-border)]/45 to-transparent"
            />
            <span className="font-sans text-xs font-medium uppercase tracking-[0.14em] text-[var(--palette-gold-ink)]">
              Flexible Booking Option
            </span>
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--palette-gold-border)]/45 to-transparent"
            />
          </div>

          <div className="overflow-hidden rounded-[2rem] border-2 border-[var(--palette-gold-border)]/40 bg-gradient-to-br from-[var(--palette-paper)] via-[var(--palette-white)] to-[var(--palette-cream)]/85 shadow-[0_26px_76px_-38px_color-mix(in_srgb,var(--palette-night)_34%,transparent)] lg:grid lg:grid-cols-12">
            <div className="relative min-h-[19rem] overflow-hidden sm:min-h-[24rem] lg:col-span-5 lg:min-h-full">
              <Image
                src={optimizedPublicMediaPath(venueOnlyOption.imageSrc)}
                alt={venueOnlyOption.imageAlt}
                fill
                sizes="(min-width: 1024px) 42vw, 100vw"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[var(--palette-night-card)]/70 via-transparent to-black/10"
              />
              <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palette-cream)]/60 bg-[var(--palette-night-subtle)]/85 px-3.5 py-1.5 font-sans text-xs font-medium uppercase tracking-[0.12em] text-[var(--palette-gold-soft)] backdrop-blur-md">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Exclusive Full-Estate Rental
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7 lg:p-12">
              <p className="mb-3 inline-flex w-fit items-center gap-2 rounded-full border border-[var(--palette-gold-border)]/35 bg-[var(--palette-booklet-cover)]/35 px-3.5 py-1 font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink">
                {venueOnlyOption.badge}
              </p>

              <h3
                id="venue-only-option-heading"
                className="font-serif font-normal text-[clamp(2.25rem,3.6vw,3.4rem)] leading-none tracking-[-0.02em] text-[var(--palette-night-subtle)]"
              >
                {venueOnlyOption.name}
              </h3>

              <p className="mt-4 font-sans text-base leading-relaxed text-[var(--palette-muted)] sm:text-[1.0625rem]">
                {venueOnlyOption.description}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {venueOnlyOption.rates.map((rate) => (
                  <div
                    key={rate.label}
                    className="rounded-2xl border border-[var(--palette-gold-border)]/30 bg-[var(--palette-white)] px-4 py-3.5 shadow-2xs"
                  >
                    <p className="font-sans text-xs font-medium uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                      {rate.label}
                    </p>
                    <p className="mt-1 font-sans text-2xl font-semibold tabular-nums text-ink">
                      {rate.price}
                    </p>
                    <p className="font-sans text-xs text-[var(--palette-muted)]">{rate.note}</p>
                  </div>
                ))}
              </div>

              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {venueOnlyOption.highlights.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center gap-2.5 rounded-xl border border-[var(--palette-gold-hover)]/20 bg-[var(--palette-paper)] px-3.5 py-2.5 font-sans text-xs font-medium text-[var(--palette-forest)] sm:text-sm"
                  >
                    <item.icon
                      className="h-4 w-4 shrink-0 text-[var(--palette-gold-border)]"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/booking?eventType=Venue+Only"
                  className="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <span>Book Venue Only</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <OpenChatbotButton
                  prompt="Tell me about the Venue Only option and rates"
                  className="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-[var(--palette-night-subtle)]/20 bg-[var(--palette-white)] px-5 py-3 font-sans text-xs font-medium uppercase tracking-[0.1em] text-[var(--palette-night-subtle)] transition-all duration-300 hover:border-[var(--palette-gold-border)] hover:bg-[var(--palette-night-subtle)] hover:text-[var(--palette-gold-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  <span>Ask about Venue Only</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </OpenChatbotButton>
              </div>
            </div>
          </div>
        </FadeIn>
      </section>

      <section className="relative mx-auto w-full max-w-7xl px-[var(--layout-gutter)] py-20 md:py-28">
        <FadeIn>
          <div className="relative overflow-hidden rounded-[2rem] bg-[var(--palette-night-subtle)] px-6 py-14 text-center text-white shadow-[0_30px_80px_-35px_color-mix(in_srgb,var(--palette-night)_80%,transparent)] sm:px-10 md:py-20">
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zion-accent/25 blur-3xl"
            />
            <div className="relative mx-auto max-w-3xl">
              <p className="mb-5 text-xs font-medium uppercase tracking-[0.14em] text-[var(--palette-gold)]">
                Your celebration starts here
              </p>
              <h2 className="font-serif font-normal text-[clamp(2.5rem,6vw,5rem)] leading-[1.02]">
                See every setting in person.
              </h2>
              <p className="mx-auto mt-6 max-w-2xl font-sans text-base leading-relaxed text-white/85 sm:text-lg">
                Walk through each setting, explore your preferred setup, and let our team help you
                choose the space that best supports your guest experience.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <OpenChatbotButton
                  prompt="What are your visiting hours and how do I arrange an ocular visit?"
                  className="group relative inline-flex min-h-12 w-full items-center justify-center px-8 py-3.5 bg-[var(--palette-night-subtle)] text-white font-sans text-xs font-medium uppercase tracking-[0.12em] overflow-hidden rounded-full transition-all shadow-[0_15px_30px_-10px_color-mix(in_srgb,var(--palette-night)_40%,transparent)] hover:shadow-[0_20px_40px_-15px_color-mix(in_srgb,var(--palette-gold)_50%,transparent)] sm:w-auto"
                >
                  <div className="absolute inset-0 bg-[var(--palette-client-button)] transition-transform duration-500 ease-in-out translate-y-full group-hover:translate-y-0" />
                  <span className="relative z-10 flex items-center gap-3 transition-colors duration-500 group-hover:text-ink">
                    Arrange an ocular visit
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </OpenChatbotButton>
              </div>
            </div>
          </div>
        </FadeIn>
      </section>
    </div>
  );
}
