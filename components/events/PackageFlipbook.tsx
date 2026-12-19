'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { BRAND } from '@/config/brand';
import type { EventPackageMediaKey } from '@/config/event-package-pages';
import {
  formatOfficialPackagePriceRange,
  formatPhp,
  getOfficialPackagesForEventKey,
  type BookingEventTypeId,
  type OfficialPackageDefinition,
} from '@/config/official-packages';
import {
  createFlipbookSoundEngine,
  readFlipbookSoundMutedPreference,
  subscribeFlipbookSoundPreference,
  writeFlipbookSoundMutedPreference,
  type FlipbookSoundEngine,
} from '@/lib/events/flipbook-sound';
import { optimizedPublicMediaPath } from '@/lib/public-media';

import styles from './PackageFlipbook.module.css';

export interface LivePublishedPackageOverride {
  readonly slug: string;
  readonly packageName: string;
  readonly description: string | null;
  readonly price: number;
  readonly paxIncluded: number;
  readonly excessPaxFee: number;
  readonly checkInTime: string | null;
  readonly checkOutTime: string | null;
  readonly packageImageUrl: string | null;
  readonly inclusions: readonly {
    readonly inclusionName: string;
    readonly description: string | null;
  }[];
}

const PACKAGE_LABELS = {
  weddings: 'Wedding',
  birthdays: 'Birthday',
  debuts: 'Debut',
  christmasParty: 'Christmas Party',
  christening: 'Christening',
  genderReveal: 'Gender Reveal',
} as const satisfies Record<EventPackageMediaKey, string>;

type FlipbookEntry =
  | {
      readonly kind: 'toc';
      readonly id: 'toc';
      readonly tabLabel: string;
    }
  | {
      readonly kind: 'package';
      readonly id: string;
      readonly tabLabel: string;
      readonly sectionLabel: string;
      readonly pkg: OfficialPackageDefinition;
      readonly targetBookingEvent: BookingEventTypeId;
    };

interface PackageFlipbookProps {
  readonly eventType: EventPackageMediaKey;
  readonly bookingEventType: BookingEventTypeId;
  readonly livePackages?: readonly LivePublishedPackageOverride[];
}

function mergeLivePackageData(
  pkg: OfficialPackageDefinition,
  liveMap: ReadonlyMap<string, LivePublishedPackageOverride>,
): OfficialPackageDefinition {
  const live = liveMap.get(pkg.slug.toLowerCase());
  if (!live) return pkg;

  const updatedTiers = pkg.paxTiers.map((tier) =>
    tier.pax === live.paxIncluded && !tier.isPeak ? { ...tier, price: live.price } : tier,
  );

  return {
    ...pkg,
    name: live.packageName || pkg.name,
    price: live.price > 0 ? live.price : pkg.price,
    paxIncluded: live.paxIncluded > 0 ? live.paxIncluded : pkg.paxIncluded,
    excessPaxFee: live.excessPaxFee > 0 ? live.excessPaxFee : pkg.excessPaxFee,
    paxTiers: updatedTiers,
    checkInTime: live.checkInTime || pkg.checkInTime,
    checkOutTime: live.checkOutTime || pkg.checkOutTime,
    imageSrc: live.packageImageUrl || pkg.imageSrc,
  };
}

export default function PackageFlipbook({
  eventType,
  bookingEventType,
  livePackages = [],
}: PackageFlipbookProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [turnDirection, setTurnDirection] = useState<'next' | 'prev'>('next');
  const [turnVersion, setTurnVersion] = useState(0);
  const [selectedTiersByPkg, setSelectedTiersByPkg] = useState<Record<string, number>>({});

  const coverButtonRef = useRef<HTMLButtonElement>(null);
  const insideCoverButtonRef = useRef<HTMLButtonElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const closeModalButtonRef = useRef<HTMLButtonElement>(null);
  const soundEngineRef = useRef<FlipbookSoundEngine | null>(null);
  const hasInteractedRef = useRef(false);
  const hasOpenedModalRef = useRef(false);

  const isSoundMuted = useSyncExternalStore(
    subscribeFlipbookSoundPreference,
    readFlipbookSoundMutedPreference,
    () => false,
  );

  const getSoundEngine = useCallback((): FlipbookSoundEngine => {
    if (!soundEngineRef.current) {
      soundEngineRef.current = createFlipbookSoundEngine();
    }
    soundEngineRef.current.setMuted(isSoundMuted);
    return soundEngineRef.current;
  }, [isSoundMuted]);

  const toggleSound = useCallback(() => {
    const nextMuted = !isSoundMuted;
    writeFlipbookSoundMutedPreference(nextMuted);
    const engine = getSoundEngine();
    engine.setMuted(nextMuted);
    if (!nextMuted) {
      engine.unlock();
    }
  }, [getSoundEngine, isSoundMuted]);

  useEffect(() => {
    soundEngineRef.current?.setMuted(isSoundMuted);
  }, [isSoundMuted]);

  useEffect(() => {
    return () => {
      soundEngineRef.current?.dispose();
      soundEngineRef.current = null;
    };
  }, []);

  const label = PACKAGE_LABELS[eventType];

  const entries = useMemo<FlipbookEntry[]>(() => {
    const { primary, secondary, venueOnly } = getOfficialPackagesForEventKey(eventType);
    const liveMap = new Map<string, LivePublishedPackageOverride>(
      livePackages.map((item) => [item.slug.toLowerCase(), item]),
    );

    const pages: FlipbookEntry[] = [
      {
        kind: 'toc',
        id: 'toc',
        tabLabel: 'Contents',
      },
      ...primary.map((raw) => {
        const pkg = mergeLivePackageData(raw, liveMap);
        return {
          kind: 'package' as const,
          id: pkg.id,
          tabLabel: pkg.shortName,
          sectionLabel: `${label} Package`,
          pkg,
          targetBookingEvent: bookingEventType,
        };
      }),
      ...secondary.map((raw) => {
        const pkg = mergeLivePackageData(raw, liveMap);
        return {
          kind: 'package' as const,
          id: pkg.id,
          tabLabel: pkg.shortName,
          sectionLabel: `Also Available for ${label}`,
          pkg,
          targetBookingEvent: bookingEventType,
        };
      }),
      {
        kind: 'package',
        id: venueOnly.id,
        tabLabel: 'Venue Only',
        sectionLabel: 'Flexible Venue Rental',
        pkg: mergeLivePackageData(venueOnly, liveMap),
        targetBookingEvent: 'Venue Only',
      },
    ];

    return pages;
  }, [eventType, bookingEventType, label, livePackages]);

  const totalPages = entries.length;
  const activeEntry = entries[Math.min(pageIndex, totalPages - 1)] ?? entries[0];

  const goToPage = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(totalPages - 1, nextIndex));
      if (clamped === pageIndex) return;
      const direction: 'next' | 'prev' = clamped > pageIndex ? 'next' : 'prev';
      const pageDelta = Math.abs(clamped - pageIndex);
      getSoundEngine().play(direction === 'next' ? 'page-next' : 'page-prev', { pageDelta });
      setTurnDirection(direction);
      setPageIndex(clamped);
      setTurnVersion((prev) => prev + 1);
    },
    [getSoundEngine, pageIndex, totalPages],
  );

  const goPrev = useCallback(() => goToPage(pageIndex - 1), [goToPage, pageIndex]);
  const goNext = useCallback(() => goToPage(pageIndex + 1), [goToPage, pageIndex]);

  const getActiveTierIndex = (pkg: OfficialPackageDefinition): number => {
    const saved = selectedTiersByPkg[pkg.id];
    if (typeof saved === 'number' && saved >= 0 && saved < pkg.paxTiers.length) {
      return saved;
    }
    const defaultIdx = pkg.paxTiers.findIndex((t) => t.pax === pkg.paxIncluded && !t.isPeak);
    return defaultIdx >= 0 ? defaultIdx : 0;
  };

  useEffect(() => {
    if (!hasInteractedRef.current) return;
    const focusFrame = window.requestAnimationFrame(() => {
      if (isOpen) {
        insideCoverButtonRef.current?.focus({ preventScroll: true });
      } else {
        coverButtonRef.current?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(focusFrame);
  }, [isOpen]);

  useEffect(() => {
    const focusFrame = window.requestAnimationFrame(() => {
      if (isFullscreen) {
        closeModalButtonRef.current?.focus({ preventScroll: true });
      } else if (hasOpenedModalRef.current) {
        expandButtonRef.current?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(focusFrame);
  }, [isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      } else if (event.key === 'ArrowRight') {
        goNext();
      } else if (event.key === 'ArrowLeft') {
        goPrev();
      }
    };

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen, goNext, goPrev]);

  const handleOpenCover = () => {
    hasInteractedRef.current = true;
    getSoundEngine().play('cover-open');
    setPageIndex(0);
    setTurnVersion(0);
    setIsOpen(true);
  };

  const handleCloseCover = () => {
    hasInteractedRef.current = true;
    getSoundEngine().play('cover-close');
    setIsFullscreen(false);
    setIsOpen(false);
  };

  const openFullscreen = () => {
    hasOpenedModalRef.current = true;
    // When expanding from the Contents page, jump cleanly to the first package spread if desired, or keep current page
    setIsFullscreen(true);
  };

  const closeFullscreen = () => {
    setIsFullscreen(false);
  };

  const renderInlinePageBody = () => {
    if (activeEntry.kind === 'toc') {
      const packageEntries = entries.filter(
        (entry): entry is Extract<FlipbookEntry, { kind: 'package' }> => entry.kind === 'package',
      );
      return (
        <div
          key={`inline-toc-${turnVersion}`}
          className={
            turnVersion > 0
              ? turnDirection === 'next'
                ? styles.pageFlipNext
                : styles.pageFlipPrev
              : undefined
          }
        >
          <p className={styles.pageKicker}>Official Zion Rates</p>
          <h3 className={styles.tocHeading}>{label} Collection</h3>
          <p className={styles.tocIntro}>
            Select any package below or flip through the pages to view rates, guest tiers, and
            complete official inclusions.
          </p>

          <div className={styles.tocList}>
            {packageEntries.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => goToPage(idx + 1)}
                className={styles.tocItemButton}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={styles.tocIndex}>{String(idx + 1).padStart(2, '0')}</span>
                  <span className="min-w-0">
                    <span className={`${styles.tocTitle} block truncate`}>{entry.pkg.name}</span>
                    <span className={`${styles.tocPrice} block truncate`}>
                      {formatOfficialPackagePriceRange(entry.pkg)}
                    </span>
                  </span>
                </span>
                <ChevronRight
                  size={16}
                  className="shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>
      );
    }

    const { pkg, sectionLabel, targetBookingEvent } = activeEntry;
    const tierIndex = getActiveTierIndex(pkg);
    const activeTier = pkg.paxTiers[tierIndex] ?? pkg.paxTiers[0];
    const bookingHref = `/booking?eventType=${encodeURIComponent(targetBookingEvent)}&packageTier=${encodeURIComponent(pkg.shortName)}&guestCount=${encodeURIComponent(String(activeTier?.pax ?? pkg.paxIncluded))}`;

    return (
      <div
        key={`inline-pkg-${pkg.id}-${turnVersion}`}
        className={
          turnVersion > 0
            ? turnDirection === 'next'
              ? styles.pageFlipNext
              : styles.pageFlipPrev
            : undefined
        }
      >
        <div className={styles.pkgMedia}>
          <Image
            src={optimizedPublicMediaPath(pkg.imageSrc)}
            alt={pkg.imageAlt}
            fill
            sizes="(max-width: 768px) 92vw, 420px"
            className="object-cover"
          />
          <div aria-hidden="true" className={styles.pkgMediaScrim} />
          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
            {pkg.badge ? (
              <span className={styles.pkgBadge}>
                <Sparkles size={12} aria-hidden="true" />
                {pkg.badge}
              </span>
            ) : null}
          </div>
          <div className="absolute inset-x-3 bottom-2.5 text-[var(--palette-white)]">
            <p className="font-sans text-xs font-medium uppercase tracking-[0.12em] text-[var(--palette-cream)]">
              {sectionLabel}
            </p>
            <h3 className="font-serif text-xl font-medium leading-tight text-[var(--palette-white)]">
              {pkg.name}
            </h3>
          </div>
        </div>

        <div className={styles.pkgPricePanel}>
          <div className={styles.pkgPriceRow}>
            <span className={styles.pkgPriceValue}>
              {formatPhp(activeTier?.price ?? pkg.price)}
            </span>
            <span className={styles.pkgPricePax}>
              Good for {activeTier?.label ?? `${pkg.paxIncluded} pax`}
            </span>
          </div>

          {pkg.paxTiers.length > 1 ? (
            <div
              className={styles.tierPills}
              role="group"
              aria-label={`Guest tiers for ${pkg.name}`}
            >
              {pkg.paxTiers.map((tier, idx) => {
                const active = idx === tierIndex;
                return (
                  <button
                    key={`${pkg.id}-tier-${tier.pax}-${idx}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTiersByPkg((prev) => ({ ...prev, [pkg.id]: idx }))}
                    className={`${styles.tierPill} ${active ? styles.tierPillActive : ''}`}
                  >
                    {tier.label ?? `${tier.pax} pax`} · {formatPhp(tier.price)}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className={styles.metaRow}>
            <span>
              <Users size={12} className="mr-1 inline-block align-[-2px]" aria-hidden="true" />
              Excess: <strong>{formatPhp(pkg.excessPaxFee)} / head</strong>
            </span>
            <span>
              <Clock size={12} className="mr-1 inline-block align-[-2px]" aria-hidden="true" />
              {pkg.checkInTime} – {pkg.checkOutTime}
            </span>
            {pkg.scheduleRestriction ? (
              <span>
                <Calendar size={12} className="mr-1 inline-block align-[-2px]" aria-hidden="true" />
                <strong>{pkg.scheduleRestriction}</strong>
              </span>
            ) : null}
            {pkg.effectiveDate ? <span>Effective {pkg.effectiveDate}</span> : null}
          </div>
        </div>

        {pkg.basePackageName ? (
          <div className={styles.inheritNote}>
            Includes everything in {pkg.basePackageName}, plus the upgrades below.
          </div>
        ) : null}

        <div className="mt-3 space-y-3">
          {pkg.inclusionGroups.map((group) => (
            <div
              key={group.category}
              className="rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-3"
            >
              <h4 className={styles.groupTitle}>{group.category}</h4>
              <ul className={styles.groupList}>
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className={styles.pageCtaRow}>
          <Link href={bookingHref} className={styles.bookBtn}>
            <span>Book This Package</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  };

  const renderFullscreenSpread = () => {
    if (activeEntry.kind === 'toc') {
      const packageEntries = entries.filter(
        (entry): entry is Extract<FlipbookEntry, { kind: 'package' }> => entry.kind === 'package',
      );
      return (
        <div
          key={`spread-toc-${turnVersion}`}
          className={`${styles.spreadGrid} ${
            turnVersion > 0
              ? turnDirection === 'next'
                ? styles.pageFlipNext
                : styles.pageFlipPrev
              : ''
          }`}
        >
          <div className={`${styles.spreadLeftPage} flex flex-col justify-between`}>
            <div>
              <p className={styles.pageKicker}>Zion Events Place · Official Booklet</p>
              <h3 className="mt-2 font-serif text-3xl text-ink sm:text-4xl">
                {label} Packages Edition
              </h3>
              <div className="my-5 h-px w-16 bg-[var(--palette-booklet-cover)]" />
              <p className="font-sans text-base leading-relaxed text-[var(--palette-muted)]">
                Browse each bound page in this collection for official rates, guest-count tiers,
                excess headcount fees, and complete venue, catering, styling, and coordination
                inclusions.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/60 p-5">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                Zion Standard Privileges
              </p>
              <ul className="mt-3 space-y-2 font-sans text-sm text-ink">
                <li className="flex items-start gap-2">
                  <Check
                    size={16}
                    className="mt-0.5 shrink-0 text-[var(--palette-gold-ink)]"
                    aria-hidden="true"
                  />
                  <span>No hidden charges on published all-in packages</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check
                    size={16}
                    className="mt-0.5 shrink-0 text-[var(--palette-gold-ink)]"
                    aria-hidden="true"
                  />
                  <span>No corkage fees for Lechon and Chopper</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check
                    size={16}
                    className="mt-0.5 shrink-0 text-[var(--palette-gold-ink)]"
                    aria-hidden="true"
                  />
                  <span>
                    One exclusive event per day with backup generator &amp; attended parking
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className={styles.spreadRightPage}>
            <p className={styles.pageKicker}>Table of Contents</p>
            <h4 className="mt-1 font-serif text-2xl text-ink">Inside This Booklet</h4>
            <div className={styles.tocList}>
              {packageEntries.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => goToPage(idx + 1)}
                  className={styles.tocItemButton}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={styles.tocIndex}>{String(idx + 1).padStart(2, '0')}</span>
                    <span className="min-w-0">
                      <span className={`${styles.tocTitle} block`}>{entry.pkg.name}</span>
                      <span className={`${styles.tocPrice} block`}>
                        {entry.sectionLabel} · {formatOfficialPackagePriceRange(entry.pkg)}
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-[var(--palette-gold-ink)]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    const { pkg, sectionLabel, targetBookingEvent } = activeEntry;
    const tierIndex = getActiveTierIndex(pkg);
    const activeTier = pkg.paxTiers[tierIndex] ?? pkg.paxTiers[0];
    const bookingHref = `/booking?eventType=${encodeURIComponent(targetBookingEvent)}&packageTier=${encodeURIComponent(pkg.shortName)}&guestCount=${encodeURIComponent(String(activeTier?.pax ?? pkg.paxIncluded))}`;

    return (
      <div
        key={`spread-pkg-${pkg.id}-${turnVersion}`}
        className={`${styles.spreadGrid} ${
          turnVersion > 0
            ? turnDirection === 'next'
              ? styles.pageFlipNext
              : styles.pageFlipPrev
            : ''
        }`}
      >
        {/* Left Spread Sheet: Photo, Pricing, Guest Tiers, Policies & CTAs */}
        <div className={`${styles.spreadLeftPage} flex flex-col justify-between gap-5`}>
          <div>
            <div className={styles.pkgMedia}>
              <Image
                src={optimizedPublicMediaPath(pkg.imageSrc)}
                alt={pkg.imageAlt}
                fill
                sizes="(min-width: 1024px) 520px, 95vw"
                className="object-cover"
              />
              <div aria-hidden="true" className={styles.pkgMediaScrim} />
              <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                {pkg.badge ? (
                  <span className={styles.pkgBadge}>
                    <Sparkles size={13} aria-hidden="true" />
                    {pkg.badge}
                  </span>
                ) : null}
                {pkg.scheduleRestriction ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-paper)]/95 px-3 py-1 font-sans text-xs font-semibold text-ink">
                    <Calendar size={13} aria-hidden="true" />
                    {pkg.scheduleRestriction}
                  </span>
                ) : null}
              </div>
              <div className="absolute inset-x-4 bottom-3 text-[var(--palette-white)]">
                <p className="font-sans text-xs font-medium uppercase tracking-[0.12em] text-[var(--palette-cream)]">
                  {sectionLabel}
                </p>
                <h3 className="font-serif text-2xl font-medium text-[var(--palette-white)] sm:text-3xl">
                  {pkg.name}
                </h3>
              </div>
            </div>

            <p className="mt-3 font-sans text-sm leading-relaxed text-[var(--palette-muted)]">
              {pkg.tagline}
            </p>

            <div className={styles.pkgPricePanel}>
              <div className={styles.pkgPriceRow}>
                <span className="font-sans text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
                  {formatPhp(activeTier?.price ?? pkg.price)}
                </span>
                <span className="font-sans text-sm font-medium text-[var(--palette-gold-ink)]">
                  Good for {activeTier?.label ?? `${pkg.paxIncluded} pax`}
                </span>
              </div>

              {pkg.paxTiers.length > 1 ? (
                <div
                  className={styles.tierPills}
                  role="group"
                  aria-label={`Select guest count tier for ${pkg.name}`}
                >
                  {pkg.paxTiers.map((tier, idx) => {
                    const active = idx === tierIndex;
                    return (
                      <button
                        key={`${pkg.id}-spread-tier-${tier.pax}-${idx}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setSelectedTiersByPkg((prev) => ({ ...prev, [pkg.id]: idx }))
                        }
                        className={`${styles.tierPill} ${active ? styles.tierPillActive : ''}`}
                      >
                        {tier.label ?? `${tier.pax} pax`} · {formatPhp(tier.price)}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className={styles.metaRow}>
                <span>
                  <Users size={13} className="mr-1 inline-block align-[-2px]" aria-hidden="true" />
                  Excess guest rate: <strong>{formatPhp(pkg.excessPaxFee)} / head</strong>
                </span>
                <span>
                  <Clock size={13} className="mr-1 inline-block align-[-2px]" aria-hidden="true" />
                  {pkg.checkInTime} – {pkg.checkOutTime}
                </span>
                {pkg.effectiveDate ? <span>Rates effective {pkg.effectiveDate}</span> : null}
              </div>
            </div>

            {pkg.policyNotes.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {pkg.policyNotes.map((note) => (
                  <span
                    key={note}
                    className="rounded-full border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/60 px-3 py-1 font-sans text-xs font-medium text-[var(--palette-muted)]"
                  >
                    {note}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className={styles.pageCtaRow}>
            <Link href={bookingHref} className={styles.bookBtn}>
              <span>Book This Package</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Right Spread Sheet: Complete Categorized Official Inclusions */}
        <div className={styles.spreadRightPage}>
          <p className={styles.pageKicker}>Complete Official Inclusions</p>
          <h4 className="mt-1 font-serif text-2xl text-ink">{pkg.subtitle}</h4>

          {pkg.basePackageName ? (
            <div className={styles.inheritNote}>
              Includes everything in {pkg.basePackageName}, plus all upgraded inclusions listed
              below.
            </div>
          ) : null}

          <div className="mt-4 space-y-4">
            {pkg.inclusionGroups.map((group) => (
              <div
                key={group.category}
                className="rounded-2xl border border-[var(--palette-gold)]/22 bg-[var(--palette-white)] p-4"
              >
                <h5 className={styles.groupTitle}>{group.category}</h5>
                <ul className="mt-2 space-y-1.5 font-sans text-sm leading-relaxed text-ink">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check
                        size={15}
                        strokeWidth={2.4}
                        className="mt-1 shrink-0 text-[var(--palette-gold-ink)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {pkg.idealFor && pkg.idealFor.length > 0 ? (
              <div className="rounded-2xl border border-[var(--palette-gold)]/22 bg-[var(--palette-cream)]/50 p-4 font-sans text-xs leading-relaxed text-[var(--palette-muted)]">
                <strong className="text-ink">Ideal For:</strong> {pkg.idealFor.join(' · ')}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  const fullscreenModal =
    isFullscreen && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${label} package flipbook full-screen spread`}
            className={`${styles.modalBackdrop} fixed inset-0 z-[200] flex items-center justify-center bg-ink/75 p-2.5 backdrop-blur-md sm:p-5`}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label="Close full-screen package flipbook"
              onClick={closeFullscreen}
              className="absolute inset-0 cursor-default bg-transparent"
            />
            <div className={`${styles.modalPanel} ${styles.spreadBookShell} relative z-10`}>
              <div className={styles.spreadTopRibbon}>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--palette-booklet-cover)] text-ink">
                    <BookOpen size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <p className={styles.pageKicker}>Zion Events Place</p>
                    <h2 className="font-serif text-lg font-medium text-ink sm:text-xl">
                      {label} Official Package Flipbook
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={styles.pageNumberBadge}>
                    Page {pageIndex + 1} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={toggleSound}
                    aria-label="Page flip sound"
                    aria-pressed={!isSoundMuted}
                    title={isSoundMuted ? 'Page flip sound is muted' : 'Page flip sound is on'}
                    className={`${styles.soundToggleBtn} ${isSoundMuted ? styles.soundToggleMuted : ''}`}
                  >
                    {isSoundMuted ? (
                      <VolumeX size={17} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Volume2 size={17} strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    ref={closeModalButtonRef}
                    type="button"
                    onClick={closeFullscreen}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] text-ink shadow-xs transition-colors hover:bg-[var(--palette-booklet-cover)]"
                    aria-label="Close full-screen package flipbook"
                  >
                    <X size={18} strokeWidth={2.2} />
                  </button>
                </div>
              </div>

              <div
                className={styles.spreadChapterTabs}
                role="tablist"
                aria-label={`${label} flipbook pages`}
              >
                {entries.map((entry, idx) => {
                  const active = idx === pageIndex;
                  return (
                    <button
                      key={`tab-${entry.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => goToPage(idx)}
                      className={`${styles.chapterTab} ${active ? styles.chapterTabActive : ''}`}
                    >
                      {idx === 0 ? 'Contents' : `${idx}. ${entry.tabLabel}`}
                    </button>
                  );
                })}
              </div>

              <div className={styles.spreadViewport}>
                {turnVersion > 0 ? (
                  <span
                    key={`spread-turn-${turnVersion}`}
                    aria-hidden="true"
                    className={`${styles.turningOverlay} ${
                      turnDirection === 'next'
                        ? styles.turningOverlayNext
                        : styles.turningOverlayPrev
                    }`}
                  />
                ) : null}
                {renderFullscreenSpread()}
              </div>

              <div className={styles.pageFooterBar}>
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={pageIndex <= 0}
                  className={styles.turnBtn}
                  aria-label="Turn to previous page"
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span>Previous Page</span>
                </button>

                <span className="font-sans text-xs font-semibold text-[var(--palette-muted)]">
                  Use arrow keys or buttons to flip pages
                </span>

                <button
                  type="button"
                  onClick={goNext}
                  disabled={pageIndex >= totalPages - 1}
                  className={styles.turnBtn}
                  aria-label="Turn to next page"
                >
                  <span>Next Page</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div className="flex w-full flex-col items-center">
        <div className={`${styles.bookFolio} ${isOpen ? styles.bookFolioOpen : ''}`}>
          {/* Bound right-hand book surface hosting our literal official package flipbook (unmounted until opened!) */}
          <div
            className={`${styles.pageSurface} ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
            aria-hidden={!isOpen}
          >
            <span className={styles.innerSpineShadow} aria-hidden="true" />
            <div className={styles.pageStage}>
              {isOpen ? (
                <>
                  <div className={styles.pageTopBar}>
                    <span className={`${styles.pageKicker} min-w-0 truncate`}>
                      {activeEntry.kind === 'toc' ? 'Contents' : activeEntry.tabLabel}
                    </span>
                    <div className={styles.pageTopMeta}>
                      <span className={styles.pageNumberBadge}>
                        Page {pageIndex + 1} / {totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={toggleSound}
                        aria-label="Page flip sound"
                        aria-pressed={!isSoundMuted}
                        title={isSoundMuted ? 'Page flip sound is muted' : 'Page flip sound is on'}
                        className={`${styles.soundToggleBtn} ${isSoundMuted ? styles.soundToggleMuted : ''}`}
                      >
                        {isSoundMuted ? (
                          <VolumeX size={16} strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Volume2 size={16} strokeWidth={2} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {turnVersion > 0 ? (
                    <span
                      key={`inline-turn-${turnVersion}`}
                      aria-hidden="true"
                      className={`${styles.turningOverlay} ${
                        turnDirection === 'next'
                          ? styles.turningOverlayNext
                          : styles.turningOverlayPrev
                      }`}
                    />
                  ) : null}

                  <div className={styles.pageScrollArea}>{renderInlinePageBody()}</div>

                  <div className={styles.pageFooterBar}>
                    <button
                      type="button"
                      onClick={goPrev}
                      disabled={pageIndex <= 0}
                      className={styles.turnBtn}
                      aria-label="Previous package page"
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                      <span>Prev</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => goToPage(0)}
                      disabled={pageIndex === 0}
                      className="min-h-11 rounded-full px-3 font-sans text-xs font-semibold text-[var(--palette-gold-ink)] underline-offset-4 hover:underline disabled:no-underline disabled:opacity-50"
                    >
                      {pageIndex === 0 ? `${totalPages - 1} Packages` : 'Contents'}
                    </button>

                    <button
                      type="button"
                      onClick={goNext}
                      disabled={pageIndex >= totalPages - 1}
                      className={styles.turnBtn}
                      aria-label="Next package page"
                    >
                      <span>Next</span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : (
                <div className={styles.underlayInner}>
                  <span className="font-sans text-xs uppercase tracking-[0.14em] text-[var(--palette-gold-ink)]">
                    Zion Events Place
                  </span>
                  <span className="font-serif text-2xl font-normal text-ink">
                    {label} Collection
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Isolated 3D hardcover layer */}
          <div className={styles.coverStage}>
            <div className={styles.coverLeaf}>
              {/* Front hardcover face */}
              <button
                ref={coverButtonRef}
                type="button"
                onClick={handleOpenCover}
                tabIndex={isOpen ? -1 : 0}
                aria-hidden={isOpen}
                aria-label={`Flip open the ${label} package booklet cover`}
                className={styles.coverFront}
              >
                <span className={styles.spineCrease} aria-hidden="true" />
                <span className={styles.innerFrame}>
                  <span className="font-sans text-xs font-medium uppercase tracking-[0.16em] text-ink/75">
                    Event Packages
                  </span>

                  <span className="relative flex w-full max-w-[15.5rem] items-center justify-center px-3 py-4">
                    <Image
                      src={BRAND.logo.src}
                      alt=""
                      width={520}
                      height={300}
                      priority
                      className="h-auto w-full object-contain"
                    />
                  </span>

                  <span className="flex flex-col items-center gap-3">
                    <span className="h-px w-12 bg-ink/30" />
                    <span className="font-serif text-lg tracking-wide text-ink sm:text-xl">
                      {label} Edition
                    </span>
                    <span className={styles.flipHint}>
                      <span>Flip Cover to Open</span>
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </span>
                  </span>
                </span>
              </button>

              {/* Inside front cover endpaper */}
              <button
                ref={insideCoverButtonRef}
                type="button"
                onClick={handleCloseCover}
                tabIndex={isOpen ? 0 : -1}
                aria-hidden={!isOpen}
                aria-label={`Close the ${label} package booklet cover`}
                className={styles.coverBack}
              >
                <span className={styles.coverBackInner}>
                  <span className="font-sans text-xs uppercase tracking-[0.14em] text-[var(--palette-gold-ink)]/80">
                    Zion Events Place
                  </span>
                  <span className="relative flex w-full max-w-[10.5rem] items-center justify-center opacity-30">
                    <Image
                      src={BRAND.logo.src}
                      alt=""
                      width={320}
                      height={180}
                      className="h-auto w-full object-contain"
                    />
                  </span>
                  <span className="flex flex-col items-center gap-2">
                    <span className="h-px w-10 bg-[var(--palette-gold)]/45" />
                    <span className="font-serif text-base italic text-ink/75">
                      {label} Collection
                    </span>
                    <span className="font-sans text-xs uppercase tracking-[0.16em] text-ink/55">
                      Click cover to close
                    </span>
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Control bar reserved below the booklet (only active once opened) */}
        <div
          className={`mt-4 flex min-h-11 w-full max-w-[28rem] items-center justify-between gap-2 px-1 transition-opacity duration-300 lg:justify-center ${
            isOpen ? 'opacity-100' : 'pointer-events-none invisible opacity-0'
          }`}
          aria-hidden={!isOpen}
        >
          <button
            ref={expandButtonRef}
            type="button"
            tabIndex={isOpen ? 0 : -1}
            onClick={openFullscreen}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-paper)]/95 px-5 py-2 font-sans text-xs font-semibold text-ink shadow-xs transition-colors hover:bg-[var(--palette-booklet-cover)]/65"
            aria-label={`Expand ${label} package flipbook to two-page spread`}
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            <span>Expand Book Spread</span>
          </button>

          <button
            type="button"
            tabIndex={isOpen ? 0 : -1}
            onClick={handleCloseCover}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-paper)]/95 px-4 py-2 font-sans text-xs font-semibold text-ink shadow-xs transition-colors hover:bg-[var(--palette-booklet-cover)]/65 lg:hidden"
            aria-label={`Close ${label} package booklet cover`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Close Cover</span>
          </button>
        </div>
      </div>

      {fullscreenModal}
    </>
  );
}
