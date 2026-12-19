'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Download,
  FileImage,
  Lock,
  MapPin,
  Maximize2,
  Palette,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  formatPhp,
  VENUE_ONLY_CART_ELECTRICITY_FEE,
  type RecommendedPackage,
} from './packageRecommendations';

import { useReducedMotion } from '@/components/shared/useReducedMotion';
import {
  formatPaymentProofSize,
  getDefaultTransferModeForChannel,
  getPaymentChannelById,
  PAYMENT_CHANNELS,
  PAYMENT_PROOF_ACCEPT_ATTRIBUTE,
  QR_ENABLED_PAYMENT_CHANNELS,
  validateDownpaymentSubmission,
  validatePaymentProofFileMeta,
  type PaymentTransferMode,
} from '@/config/payment-channels';

export interface DownpaymentDetails {
  method: string;
  paymentMode: PaymentTransferMode;
  senderName: string;
  referenceNumber: string;
  receiptFileName: string;
  receiptMimeType: string;
  receiptByteSize: number;
  receiptPreviewUrl: string;
  receiptFile: File | null;
  agreedToTerms: boolean;
}

interface PackageSuggestionsViewProps {
  eventType: string;
  eventTheme: string;
  guestCount: number;
  eventDateLabel: string;
  budgetRange: string;
  recommendations: readonly RecommendedPackage[];
  selectedPackageId: string;
  onSelectPackage: (packageId: string) => void;
  onBackToReview: () => void;
  onProceedToDownpayment: () => void;
}

export function PackageSuggestionsView({
  eventType,
  eventTheme,
  guestCount,
  eventDateLabel,
  budgetRange,
  recommendations,
  selectedPackageId,
  onSelectPackage,
  onBackToReview,
  onProceedToDownpayment,
}: PackageSuggestionsViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [expandedPackageId, setExpandedPackageId] = useState<string | null>(null);
  const [expandOrigin, setExpandOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const selectedRec =
    recommendations.find((item) => item.pkg.id === selectedPackageId) ?? recommendations[0] ?? null;
  const expandedRec =
    expandedPackageId !== null
      ? (recommendations.find((item) => item.pkg.id === expandedPackageId) ?? null)
      : null;

  const openExpandedPackage = (packageId: string, triggerElement: HTMLButtonElement) => {
    lastTriggerRef.current = triggerElement;
    const cardElement = triggerElement.closest('article') ?? triggerElement;
    const rect = cardElement.getBoundingClientRect();
    const viewportCenterX = window.innerWidth / 2;
    const viewportCenterY = window.innerHeight / 2;
    const rawX = rect.left + rect.width / 2 - viewportCenterX;
    const rawY = rect.top + rect.height / 2 - viewportCenterY;
    // Clamp travel vector so the card smoothly glides into center without overshooting
    const clampedX = Math.max(-240, Math.min(240, rawX * 0.55));
    const clampedY = Math.max(-180, Math.min(180, rawY * 0.55));
    setExpandOrigin({ x: clampedX, y: clampedY });
    setExpandedPackageId(packageId);
  };

  const closeExpandedPackage = () => {
    setExpandedPackageId(null);
    window.requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!expandedRec) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpandedPackageId(null);
        window.requestAnimationFrame(() => {
          lastTriggerRef.current?.focus();
        });
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [expandedRec]);

  const isExpandedOpen = Boolean(expandedRec);

  return (
    <section
      aria-labelledby="package-suggestions-heading"
      className="w-full space-y-4 rounded-[1.75rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 p-4 shadow-[0_24px_60px_-30px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] sm:p-5 lg:p-6"
    >
      {/* Modern Structured Header & Event Brief Bar */}
      <div className="space-y-3.5 border-b border-[var(--palette-gold)]/20 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--palette-booklet-cover)]/45 px-3 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Ranked by Relevancy
            </span>
            <h2
              id="package-suggestions-heading"
              className="mt-1.5 font-serif text-2xl tracking-tight text-ink sm:text-3xl"
            >
              Recommended Packages for Your {eventType}
            </h2>
          </div>

          <button
            type="button"
            onClick={onBackToReview}
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-4 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-2xs transition-all hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Details</span>
          </button>
        </div>

        {/* Structured Event Brief Strip */}
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/45 p-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-[var(--palette-gold)]/20">
          <div className="flex items-center gap-2.5 lg:px-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-white)] text-[var(--palette-gold-ink)] shadow-2xs">
              <Palette className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs text-ink/60">Selected Theme</p>
              <p className="font-sans text-xs font-semibold text-ink sm:text-sm">
                {eventTheme || 'Curated'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 lg:px-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-white)] text-[var(--palette-gold-ink)] shadow-2xs">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs text-ink/60">Guest Count</p>
              <p className="font-sans text-xs font-semibold text-ink sm:text-sm">
                {guestCount} pax
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 lg:px-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-white)] text-[var(--palette-gold-ink)] shadow-2xs">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs text-ink/60">Event Date</p>
              <p className="font-sans text-xs font-semibold text-ink sm:text-sm">
                {eventDateLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 lg:px-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-white)] text-[var(--palette-gold-ink)] shadow-2xs">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs text-ink/60">Budget Range</p>
              <p className="font-sans text-xs font-semibold text-ink sm:text-sm">{budgetRange}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Restored Compact Ranked Package Cards Grid (softly blurs when a package is expanded) */}
      <div
        className={`grid grid-cols-1 gap-4 transition-all duration-300 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
          isExpandedOpen ? 'pointer-events-none scale-[0.985] opacity-55 blur-[2px]' : ''
        }`}
        aria-hidden={isExpandedOpen || undefined}
      >
        {recommendations.map((rec, index) => {
          const isSelected = selectedRec?.pkg.id === rec.pkg.id;
          const isTopPick = index === 0 && !rec.scheduleWarning;

          return (
            <article
              key={rec.pkg.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 ${
                isSelected
                  ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/55 shadow-md ring-2 ring-[var(--palette-booklet-cover)]/60'
                  : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] hover:border-[var(--palette-booklet-cover)] hover:shadow-sm'
              }`}
            >
              {/* Compact Package Photo + Relevancy Badges */}
              <div className="relative h-32 w-full overflow-hidden bg-[var(--palette-cream)]">
                <Image
                  src={rec.pkg.imageSrc}
                  alt={rec.pkg.imageAlt}
                  fill
                  sizes="(max-width: 639px) 100vw, (max-width: 1279px) 33vw, 25vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/10 to-transparent"
                />

                {/* Top-Left Best Match / Best Value Badge */}
                <div className="absolute top-2.5 left-2.5">
                  {rec.badge === 'Best Match' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-2.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-sm">
                      <Crown className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
                      Best Match
                    </span>
                  ) : rec.badge === 'Best Value' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-success)] px-2.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-white)] shadow-sm">
                      <BadgeCheck className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
                      Best Value
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-[var(--palette-paper)]/92 px-2.5 py-0.5 font-sans text-xs font-semibold text-ink shadow-xs backdrop-blur-xs">
                      #{index + 1} Match
                    </span>
                  )}
                </div>

                {/* Top-Right Match % */}
                <span className="absolute top-2.5 right-2.5 rounded-full border border-[var(--palette-white)]/50 bg-[var(--palette-paper)]/92 px-2.5 py-0.5 font-sans text-xs font-semibold text-ink shadow-xs backdrop-blur-xs">
                  {rec.matchScore}%
                </span>

                {/* Bottom-Left Style & Budget Fit */}
                <div className="absolute bottom-2 left-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--palette-paper)]/90 px-2.5 py-0.5 font-sans text-xs font-semibold text-ink backdrop-blur-xs">
                    {rec.pkg.style}
                  </span>
                  {rec.withinBudget ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-success-soft)] px-2 py-0.5 font-sans text-xs font-semibold text-[var(--palette-success)]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      In Budget
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Compact Card Body */}
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="font-serif text-lg font-medium leading-snug text-ink">
                    {rec.pkg.name}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 font-sans text-xs leading-relaxed text-ink/70">
                    {rec.pkg.tagline}
                  </p>

                  {/* Compact Pricing & Downpayment Strip */}
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/40 p-2.5">
                    <div>
                      <p className="font-sans text-xs font-semibold text-ink/60">Total</p>
                      <p className="font-sans  font-semibold tabular-nums text-ink">
                        {formatPhp(rec.estimatedTotal)}
                      </p>
                      <p className="font-sans text-xs text-ink/60">
                        {rec.excessGuests > 0
                          ? `${rec.pkg.paxIncluded} + ${rec.excessGuests} pax`
                          : `Up to ${rec.pkg.paxIncluded} pax`}
                      </p>
                    </div>
                    <div className="border-l border-[var(--palette-gold)]/20 pl-2">
                      <p className="font-sans text-xs font-semibold text-[var(--palette-gold-ink)]">
                        {rec.pkg.downpaymentPercent}% Down
                      </p>
                      <p className="font-sans  font-semibold tabular-nums text-[var(--palette-gold-ink)]">
                        {formatPhp(rec.downpaymentAmount)}
                      </p>
                      <p className="font-sans text-xs text-ink/60">Locks date</p>
                    </div>
                  </div>

                  {/* Top 3 Concise Inclusions */}
                  <ul className="mt-3 space-y-1 font-sans text-xs text-ink/80">
                    {rec.pkg.highlights.slice(0, 3).map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                          strokeWidth={2.5}
                          aria-hidden="true"
                        />
                        <span className="line-clamp-1">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Compact Expand + Select Actions */}
                <div className="mt-3.5 space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={(event) => openExpandedPackage(rec.pkg.id, event.currentTarget)}
                    aria-haspopup="dialog"
                    className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)] px-3.5 py-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink/85 transition-all hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)] hover:text-ink"
                  >
                    <Maximize2
                      className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]"
                      aria-hidden="true"
                    />
                    <span>Expand Details</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectPackage(rec.pkg.id)}
                    className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border px-4 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] transition-all ${
                      isSelected
                        ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink shadow-xs'
                        : isTopPick
                          ? 'border-[var(--palette-gold)] bg-[var(--palette-cream)] text-ink hover:bg-[var(--palette-booklet-cover)]'
                          : 'border-[var(--palette-gold)]/35 bg-[var(--palette-white)] text-ink hover:border-[var(--palette-booklet-cover)] hover:bg-[var(--palette-cream)]/60'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Selected</span>
                      </>
                    ) : (
                      <>
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Select Package</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Centered Expandable Package Details Modal with Blurred Background */}
      {typeof document !== 'undefined'
        ? createPortal(
            <AnimatePresence>
              {expandedRec ? (
                <motion.div
                  key="package-expand-backdrop"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="expanded-package-title"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.24, ease: 'easeOut' }}
                  onPointerDown={(event) => {
                    if (event.target === event.currentTarget) {
                      closeExpandedPackage();
                    }
                  }}
                  className="fixed inset-0 z-[180] flex items-center justify-center overscroll-contain bg-[var(--palette-ink)]/55 px-3 py-5 backdrop-blur-md sm:px-6 sm:py-8"
                >
                  <motion.div
                    key={expandedRec.pkg.id}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0.2,
                            x: expandOrigin.x,
                            y: expandOrigin.y,
                            scale: 0.78,
                          }
                    }
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            x: expandOrigin.x * 0.6,
                            y: expandOrigin.y * 0.6,
                            scale: 0.84,
                          }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                    }
                    className="events-scrollbar relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] border border-[var(--palette-gold)]/35 bg-[var(--palette-paper)] shadow-[0_32px_90px_-24px_color-mix(in_srgb,var(--palette-ink)_52%,transparent)]"
                  >
                    {/* Top Gold Accent Bar */}
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full shrink-0 bg-gradient-to-r from-[var(--palette-gold)] via-[var(--palette-booklet-cover)] to-[var(--palette-gold)]"
                    />

                    {/* Scrollable Modal Body */}
                    <div className="events-scrollbar flex-1 overflow-y-auto overscroll-contain">
                      {/* Hero Banner */}
                      <div className="relative h-48 w-full overflow-hidden bg-[var(--palette-cream)] sm:h-56">
                        <Image
                          src={expandedRec.pkg.imageSrc}
                          alt={expandedRec.pkg.imageAlt}
                          fill
                          sizes="(max-width: 896px) 100vw, 896px"
                          className="object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/25 to-ink/10"
                        />

                        {/* Top-Left Badges */}
                        <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                          {expandedRec.badge === 'Best Match' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-3 py-1 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink shadow-sm">
                              <Crown className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
                              Best Match
                            </span>
                          ) : expandedRec.badge === 'Best Value' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-success)] px-3 py-1 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-white)] shadow-sm">
                              <BadgeCheck
                                className="h-3.5 w-3.5"
                                strokeWidth={2.4}
                                aria-hidden="true"
                              />
                              Best Value
                            </span>
                          ) : null}
                          <span className="rounded-full border border-[var(--palette-white)]/40 bg-[var(--palette-paper)]/92 px-3 py-1 font-sans text-xs font-semibold text-ink shadow-xs backdrop-blur-xs">
                            {expandedRec.matchScore}% Match
                          </span>
                          {expandedRec.withinBudget ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-success-soft)] px-2.5 py-1 font-sans text-xs font-semibold text-[var(--palette-success)]">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              In Budget
                            </span>
                          ) : null}
                        </div>

                        {/* Top-Right Close Button */}
                        <button
                          ref={closeButtonRef}
                          type="button"
                          onClick={closeExpandedPackage}
                          aria-label={`Close ${expandedRec.pkg.name} details`}
                          className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--palette-white)]/45 bg-[var(--palette-paper)]/92 text-ink shadow-md backdrop-blur-xs transition-all hover:bg-[var(--palette-booklet-cover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-booklet-cover)]"
                        >
                          <X className="h-5 w-5" aria-hidden="true" />
                        </button>

                        {/* Bottom Hero Title */}
                        <div className="absolute right-5 bottom-4 left-5">
                          <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-booklet-cover)]">
                            {expandedRec.pkg.subtitle}
                          </p>
                          <h3
                            id="expanded-package-title"
                            className="mt-1 font-serif text-2xl font-semibold text-[var(--palette-white)] sm:text-3xl"
                          >
                            {expandedRec.pkg.name}
                          </h3>
                        </div>
                      </div>

                      {/* Expanded Package Details Content */}
                      <div className="space-y-6 p-5 sm:p-7">
                        <div className="space-y-3">
                          <p className="font-sans text-sm leading-relaxed text-ink/85">
                            {expandedRec.pkg.tagline}
                          </p>

                          {expandedRec.scheduleWarning ? (
                            <div
                              role="status"
                              className="flex items-start gap-2.5 rounded-2xl border border-[var(--palette-warning)]/40 bg-[var(--palette-warning-soft)] px-4 py-3 font-sans text-xs text-ink sm:text-sm"
                            >
                              <AlertTriangle
                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-warning)]"
                                aria-hidden="true"
                              />
                              <span>{expandedRec.scheduleWarning}</span>
                            </div>
                          ) : expandedRec.matchReasons.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {expandedRec.matchReasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-cream)]/65 px-3 py-1 font-sans text-xs font-semibold text-ink"
                                >
                                  <Check
                                    className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]"
                                    strokeWidth={2.6}
                                    aria-hidden="true"
                                  />
                                  {reason}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>

                        {/* Complete Pricing & Essential Terms Grid */}
                        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/45 p-4 sm:grid-cols-4">
                          <div>
                            <p className="font-sans text-xs font-semibold text-ink/60">
                              Estimated Total
                            </p>
                            <p className="mt-0.5 font-sans  font-semibold tabular-nums text-ink">
                              {formatPhp(expandedRec.estimatedTotal)}
                            </p>
                            <p className="font-sans text-xs text-ink/70">
                              {expandedRec.excessGuests > 0
                                ? `${expandedRec.pkg.paxIncluded} + ${expandedRec.excessGuests} excess`
                                : `Up to ${expandedRec.pkg.paxIncluded} pax`}
                            </p>
                          </div>

                          <div className="border-l border-[var(--palette-gold)]/20 pl-3">
                            <p className="font-sans text-xs font-semibold text-[var(--palette-gold-ink)]">
                              {expandedRec.pkg.downpaymentPercent}% Downpayment
                            </p>
                            <p className="mt-0.5 font-sans  font-semibold tabular-nums text-[var(--palette-gold-ink)]">
                              {formatPhp(expandedRec.downpaymentAmount)}
                            </p>
                            <p className="font-sans text-xs text-ink/70">Secures date</p>
                          </div>

                          <div className="sm:border-l sm:border-[var(--palette-gold)]/20 sm:pl-3">
                            <p className="font-sans text-xs font-semibold text-ink/60">
                              Excess Rate
                            </p>
                            <p className="mt-0.5 font-serif text-lg font-semibold text-ink">
                              {formatPhp(expandedRec.pkg.excessPaxFee)}
                            </p>
                            <p className="font-sans text-xs text-ink/70">per additional pax</p>
                          </div>

                          <div className="border-l border-[var(--palette-gold)]/20 pl-3">
                            <p className="font-sans text-xs font-semibold text-ink/60">
                              Access Hours
                            </p>
                            <p className="mt-0.5 inline-flex items-center gap-1 font-sans text-xs font-semibold text-ink sm:text-sm">
                              <Clock
                                className="h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                                aria-hidden="true"
                              />
                              <span>
                                {expandedRec.pkg.checkInTime} – {expandedRec.pkg.checkOutTime}
                              </span>
                            </p>
                            {expandedRec.pkg.effectiveDate ? (
                              <p className="mt-0.5 font-sans text-xs text-ink/65">
                                Effective {expandedRec.pkg.effectiveDate}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {/* Venue Access Callout */}
                        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] px-4 py-3 font-sans text-xs leading-relaxed text-ink sm:text-sm">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                            aria-hidden="true"
                          />
                          <div>
                            <span className="font-semibold text-[var(--palette-gold-ink)]">
                              Venue Access:{' '}
                            </span>
                            <span>{expandedRec.pkg.venueAccessSummary}</span>
                          </div>
                        </div>

                        {expandedRec.pkg.basePackageName ? (
                          <p className="rounded-2xl border border-[var(--palette-booklet-cover)]/60 bg-[var(--palette-cream)]/60 px-4 py-2.5 font-sans text-xs font-medium text-ink sm:text-sm">
                            Includes everything in{' '}
                            <strong className="font-semibold">
                              {expandedRec.pkg.basePackageName}
                            </strong>
                            , plus the complete upgrades below:
                          </p>
                        ) : null}

                        {/* Categorized Inclusions Grid */}
                        <div>
                          <h4 className="mb-3 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                            Complete Package Inclusions
                          </h4>
                          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            {expandedRec.pkg.inclusionGroups.map((group) => (
                              <div
                                key={group.category}
                                className="rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-4 shadow-2xs"
                              >
                                <p className="font-serif text-base font-semibold text-ink">
                                  {group.category}
                                </p>
                                <ul className="mt-2.5 space-y-1.5 font-sans text-xs leading-relaxed text-ink/85">
                                  {group.items.map((detailItem) => (
                                    <li key={detailItem} className="flex items-start gap-2">
                                      <Check
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                                        strokeWidth={2.5}
                                        aria-hidden="true"
                                      />
                                      <span>{detailItem}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Important Notes & Terms */}
                        {expandedRec.pkg.policyNotes.length > 0 ? (
                          <div className="rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35 p-4">
                            <h4 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                              Important Notes &amp; Policies
                            </h4>
                            <ul className="mt-2 space-y-1 font-sans text-xs leading-relaxed text-ink/80">
                              {expandedRec.pkg.policyNotes.map((note) => (
                                <li key={note}>• {note}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Sticky Modal Action Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--palette-gold)]/20 bg-[var(--palette-paper)]/95 px-5 py-4 backdrop-blur-md sm:px-7">
                      <div className="font-sans text-xs text-ink/75">
                        <strong className="font-serif text-base font-semibold text-ink">
                          {formatPhp(expandedRec.estimatedTotal)}
                        </strong>{' '}
                        total · Downpayment{' '}
                        <strong className="font-semibold text-[var(--palette-gold-ink)]">
                          {formatPhp(expandedRec.downpaymentAmount)}
                        </strong>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={closeExpandedPackage}
                          className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-5 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-cream)]"
                        >
                          Close
                        </button>

                        {selectedRec?.pkg.id === expandedRec.pkg.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedPackageId(null);
                              onProceedToDownpayment();
                            }}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-sm transition-all hover:bg-[var(--palette-client-button-hover)]"
                          >
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Proceed to Downpayment</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPackage(expandedRec.pkg.id);
                              closeExpandedPackage();
                            }}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-sm transition-all hover:bg-[var(--palette-client-button-hover)]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Select This Package</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}

      {/* Compact Bottom Action Footer */}
      {selectedRec ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--palette-gold)]/30 bg-[var(--palette-cream)]/65 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
              Selected:
            </span>
            <span className="font-serif text-lg font-medium text-ink">{selectedRec.pkg.name}</span>
            <span className="font-sans text-xs text-ink/75">
              Total{' '}
              <strong className="font-semibold text-ink">
                {formatPhp(selectedRec.estimatedTotal)}
              </strong>{' '}
              · Downpayment{' '}
              <strong className="font-semibold text-[var(--palette-gold-ink)]">
                {formatPhp(selectedRec.downpaymentAmount)}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onProceedToDownpayment}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-md"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Proceed to Downpayment</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}

interface DownpaymentViewProps {
  eventType: string;
  eventTheme?: string;
  isVenueOnly?: boolean;
  guestCount: number;
  eventDateLabel: string;
  selectedRecommendation: RecommendedPackage;
  downpayment: DownpaymentDetails;
  onChangeDownpayment: (updater: (prev: DownpaymentDetails) => DownpaymentDetails) => void;
  onBackToSuggestions: () => void;
  onSubmitDownpayment: () => void;
}

export function DownpaymentView({
  eventType,
  eventTheme,
  isVenueOnly = false,
  guestCount,
  eventDateLabel,
  selectedRecommendation,
  downpayment,
  onChangeDownpayment,
  onBackToSuggestions,
  onSubmitDownpayment,
}: DownpaymentViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [formError, setFormError] = useState('');
  const [errorField, setErrorField] = useState<
    'senderName' | 'referenceNumber' | 'receipt' | 'agreedToTerms' | null
  >(null);
  const [receiptError, setReceiptError] = useState('');
  const [isDraggingProof, setIsDraggingProof] = useState(false);
  const [lightboxMode, setLightboxMode] = useState<'qr' | 'proof' | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const senderInputRef = useRef<HTMLInputElement | null>(null);
  const referenceInputRef = useRef<HTMLInputElement | null>(null);
  const proofDropzoneRef = useRef<HTMLDivElement | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);
  const lastLightboxTriggerRef = useRef<HTMLButtonElement | null>(null);

  const activeChannel = getPaymentChannelById(downpayment.method);
  const isCashPayment = activeChannel.kind === 'cash';
  const hasQrOption = Boolean(activeChannel.qrCode);
  const effectiveMode: PaymentTransferMode = isCashPayment
    ? 'cash'
    : hasQrOption && downpayment.paymentMode === 'qr'
      ? 'qr'
      : 'account';
  const hasUploadedProof = Boolean(downpayment.receiptFile && downpayment.receiptFileName.trim());

  const closeLightbox = () => {
    setLightboxMode(null);
    window.requestAnimationFrame(() => {
      lastLightboxTriggerRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!lightboxMode) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      lightboxCloseRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxMode(null);
        window.requestAnimationFrame(() => {
          lastLightboxTriggerRef.current?.focus();
        });
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxMode]);

  const handleSelectChannel = (channelId: string) => {
    const nextChannel = getPaymentChannelById(channelId);
    const nextMode = getDefaultTransferModeForChannel(nextChannel);
    onChangeDownpayment((prev) => ({
      ...prev,
      method: nextChannel.id,
      paymentMode: nextMode,
    }));
    setCopiedAccount(false);
    setFormError('');
    setErrorField(null);
  };

  const handleSelectTransferMode = (mode: PaymentTransferMode) => {
    onChangeDownpayment((prev) => ({
      ...prev,
      paymentMode: mode,
    }));
  };

  const handleCopyAccount = async () => {
    if (isCashPayment) return;
    try {
      await navigator.clipboard.writeText(activeChannel.accountNumber.replace(/\s+/g, ''));
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2200);
    } catch {
      // Clipboard API unavailable; user can still select and copy manually.
    }
  };

  const applyProofFile = (file: File | null) => {
    if (!file) return;

    const validationError = validatePaymentProofFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (validationError) {
      setReceiptError(validationError);
      setFormError('');
      setErrorField('receipt');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    const nextPreviewUrl = URL.createObjectURL(file);
    onChangeDownpayment((prev) => {
      if (prev.receiptPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.receiptPreviewUrl);
      }
      return {
        ...prev,
        receiptFileName: file.name,
        receiptMimeType: file.type,
        receiptByteSize: file.size,
        receiptPreviewUrl: nextPreviewUrl,
        receiptFile: file,
      };
    });
    setReceiptError('');
    setFormError('');
    setErrorField(null);
  };

  const handleProofInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    applyProofFile(file);
  };

  const handleProofDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingProof(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    applyProofFile(file);
  };

  const handleRemoveProof = () => {
    onChangeDownpayment((prev) => {
      if (prev.receiptPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.receiptPreviewUrl);
      }
      return {
        ...prev,
        receiptFileName: '',
        receiptMimeType: '',
        receiptByteSize: 0,
        receiptPreviewUrl: '',
        receiptFile: null,
      };
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setReceiptError('');
    setFormError('');
    setErrorField(null);
  };

  const handleConfirm = () => {
    const result = validateDownpaymentSubmission({
      method: downpayment.method,
      senderName: downpayment.senderName,
      referenceNumber: downpayment.referenceNumber,
      receiptFileName: downpayment.receiptFileName,
      receiptMimeType: downpayment.receiptMimeType,
      receiptByteSize: downpayment.receiptByteSize,
      hasReceiptFile: Boolean(downpayment.receiptFile),
      agreedToTerms: downpayment.agreedToTerms,
    });

    if (!result.valid) {
      setFormError(result.message);
      setErrorField(result.field ?? null);
      if (result.field === 'receipt') {
        setReceiptError(result.message);
        proofDropzoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (result.field === 'senderName') {
        senderInputRef.current?.focus();
      } else if (result.field === 'referenceNumber') {
        referenceInputRef.current?.focus();
      }
      return;
    }

    setReceiptError('');
    setFormError('');
    setErrorField(null);
    onSubmitDownpayment();
  };

  const proofFormatLabel =
    downpayment.receiptMimeType === 'image/png'
      ? 'PNG'
      : downpayment.receiptMimeType === 'image/webp'
        ? 'WebP'
        : downpayment.receiptMimeType === 'image/jpeg'
          ? 'JPG'
          : 'Image';

  return (
    <section
      aria-labelledby="downpayment-heading"
      className="w-full space-y-5 rounded-[1.75rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 p-4 shadow-[0_24px_60px_-30px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] sm:p-5 lg:p-6"
    >
      {/* Modern Structured Downpayment Header & Lock Summary Strip */}
      <div className="space-y-3.5 border-b border-[var(--palette-gold)]/20 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--palette-booklet-cover)]/45 px-3 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {isVenueOnly
                ? `Venue Only · Fixed ${selectedRecommendation.pkg.isPeakRate ? 'Peak' : 'Non-Peak'} Rate · ${selectedRecommendation.pkg.downpaymentPercent}% Downpayment`
                : `Date Lock · ${selectedRecommendation.pkg.downpaymentPercent}% Downpayment`}
            </span>
            <h2
              id="downpayment-heading"
              className="mt-1.5 font-serif text-2xl tracking-tight text-ink sm:text-3xl"
            >
              Secure {eventDateLabel} with Your Downpayment
            </h2>
          </div>

          <button
            type="button"
            onClick={onBackToSuggestions}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-4 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-2xs transition-all hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isVenueOnly ? 'Edit Details' : 'Change Package'}</span>
          </button>
        </div>

        {/* Structured Date-Lock Summary Bar */}
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/45 p-3 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[var(--palette-gold)]/20">
          <div className="flex items-center gap-2.5 sm:px-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-white)] text-[var(--palette-gold-ink)] shadow-2xs">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-sans text-xs text-ink/60">
                {isVenueOnly ? 'Venue Reservation' : 'Selected Package'}
              </p>
              <p className="truncate font-sans text-xs font-semibold text-ink sm:text-sm">
                {isVenueOnly
                  ? `Venue Only (${selectedRecommendation.pkg.isPeakRate ? 'Peak ₱115k' : 'Non-Peak ₱99k'})`
                  : selectedRecommendation.pkg.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:px-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-white)] text-[var(--palette-gold-ink)] shadow-2xs">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs text-ink/60">Exclusive Date</p>
              <p className="font-sans text-xs font-semibold text-ink sm:text-sm">
                {eventDateLabel} · {guestCount} pax
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:px-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/45 text-ink shadow-2xs">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs text-ink/60">
                Required Downpayment ({selectedRecommendation.pkg.downpaymentPercent}%)
              </p>
              <p className="font-sans  font-semibold tabular-nums text-[var(--palette-gold-ink)] sm:text-base">
                {formatPhp(selectedRecommendation.downpaymentAmount)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Rebuilt Payment Channel, QR / Account Card & Required Proof Form */}
        <div className="space-y-5 lg:col-span-8">
          {/* 1. Payment Channel Selector */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                1. Choose Payment Channel
              </p>
              <span className="inline-flex items-center gap-1 font-sans text-xs font-medium text-ink/70">
                <QrCode className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]" aria-hidden="true" />
                <span>InstaPay QR available on GCash, BPI &amp; BDO</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {PAYMENT_CHANNELS.map((channel) => {
                const active = downpayment.method === channel.id;
                return (
                  <button
                    key={channel.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectChannel(channel.id)}
                    className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 ${
                      active
                        ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/85 shadow-xs ring-1 ring-[var(--palette-booklet-cover)]/65'
                        : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] hover:border-[var(--palette-booklet-cover)] hover:bg-[var(--palette-paper)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {channel.kind === 'cash' ? (
                        <Banknote
                          className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                          aria-hidden="true"
                        />
                      ) : channel.kind === 'bank' ? (
                        <Building2
                          className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <CreditCard
                          className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate font-sans text-xs font-semibold text-ink">
                        {channel.label}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {channel.qrCode ? (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-sans text-xs font-semibold ${
                            active
                              ? 'bg-[var(--palette-booklet-cover)] text-ink'
                              : 'bg-[var(--palette-cream)] text-[var(--palette-gold-ink)]'
                          }`}
                        >
                          <QrCode className="h-3 w-3" aria-hidden="true" />
                          <span>QR</span>
                        </span>
                      ) : null}
                      {active ? (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                          strokeWidth={2.6}
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Official Account & Interactive QR Code Panel */}
          <div className="rounded-2xl border border-[var(--palette-gold)]/30 bg-[var(--palette-cream)]/50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <p className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                  {isCashPayment
                    ? '2. On-Hand Cash Downpayment (Zion Admin)'
                    : hasQrOption
                      ? `2. Send Downpayment via ${activeChannel.label}`
                      : `2. Send Downpayment to Official ${activeChannel.label} Account`}
                </p>
                {activeChannel.accountType ? (
                  <p className="mt-0.5 font-sans text-xs text-ink/70">
                    {activeChannel.accountType}
                    {activeChannel.qrCode ? ` · ${activeChannel.qrCode.networkLabel} Enabled` : ''}
                  </p>
                ) : null}
              </div>

              {/* Mode Switcher for Applicable QR Channels (GCash, BPI, BDO) */}
              {hasQrOption ? (
                <div
                  role="group"
                  aria-label={`${activeChannel.label} payment view mode`}
                  className="inline-flex rounded-full border border-[var(--palette-gold)]/30 bg-[var(--palette-white)] p-1 shadow-2xs"
                >
                  <button
                    type="button"
                    aria-pressed={effectiveMode === 'qr'}
                    onClick={() => handleSelectTransferMode('qr')}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                      effectiveMode === 'qr'
                        ? 'bg-[var(--palette-booklet-cover)] text-ink shadow-2xs'
                        : 'text-ink/75 hover:text-ink'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Scan QR Code</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={effectiveMode === 'account'}
                    onClick={() => handleSelectTransferMode('account')}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                      effectiveMode === 'account'
                        ? 'bg-[var(--palette-booklet-cover)] text-ink shadow-2xs'
                        : 'text-ink/75 hover:text-ink'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Account Details</span>
                  </button>
                </div>
              ) : null}
            </div>

            {effectiveMode === 'qr' && activeChannel.qrCode ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
                {/* Official Scannable QR Card */}
                <div className="flex flex-col items-center rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] p-4 shadow-2xs sm:p-5 md:col-span-5">
                  <button
                    type="button"
                    onClick={(event) => {
                      lastLightboxTriggerRef.current = event.currentTarget;
                      setLightboxMode('qr');
                    }}
                    aria-label={`Enlarge official ${activeChannel.label} QR code`}
                    className="group relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] p-3.5 transition-all duration-200 hover:border-[var(--palette-gold-ink)] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    <Image
                      src={activeChannel.qrCode.src}
                      alt={activeChannel.qrCode.alt}
                      width={activeChannel.qrCode.width}
                      height={activeChannel.qrCode.height}
                      priority
                      className="h-auto w-full max-w-[13rem] rounded-lg object-contain transition-transform duration-200 group-hover:scale-[1.02] motion-reduce:transform-none"
                    />
                  </button>

                  {/* Modern, single-line, equal-width QR action controls */}
                  <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={(event) => {
                        lastLightboxTriggerRef.current = event.currentTarget;
                        setLightboxMode('qr');
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--palette-gold)]/40 bg-[var(--palette-paper)] px-3.5 py-2.5 font-sans text-xs font-semibold tracking-[0.04em] text-ink shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
                    >
                      <Maximize2
                        className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                        aria-hidden="true"
                      />
                      <span>Zoom QR</span>
                    </button>
                    <a
                      href={activeChannel.qrCode.src}
                      download={activeChannel.qrCode.downloadFileName}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-3.5 py-2.5 font-sans text-xs font-semibold tracking-[0.04em] text-ink shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
                    >
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Save QR</span>
                    </a>
                  </div>
                </div>

                {/* Official Account Verification Details Beside QR */}
                <div className="space-y-2.5 md:col-span-7">
                  <div className="rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-sans text-xs text-ink/65">Official Account Name</p>
                      {activeChannel.accountType ? (
                        <span className="rounded-full bg-[var(--palette-cream)] px-2.5 py-0.5 font-sans text-xs font-semibold text-[var(--palette-gold-ink)]">
                          {activeChannel.accountType}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 font-sans text-sm font-semibold text-ink">
                      {activeChannel.accountName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-sans text-xs text-ink/65">
                        {activeChannel.kind === 'wallet'
                          ? `${activeChannel.label} Mobile No.`
                          : `${activeChannel.label} Account No.`}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold tracking-wide text-ink">
                        {activeChannel.accountNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyAccount}
                      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-cream)]/75 px-3.5 py-1.5 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-booklet-cover)]/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                    >
                      {copiedAccount ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5 text-[var(--palette-success)]"
                            aria-hidden="true"
                          />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy No.</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="rounded-xl border border-[var(--palette-booklet-cover)]/70 bg-[var(--palette-booklet-cover)]/30 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-xs font-semibold text-ink/80">
                        Exact Amount Due Now
                      </p>
                      <p className="font-sans  font-semibold tabular-nums text-ink">
                        {formatPhp(selectedRecommendation.downpaymentAmount)}
                      </p>
                    </div>
                  </div>

                  <p className="rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)] px-3.5 py-2.5 font-sans text-xs leading-relaxed text-ink/80">
                    <strong className="font-semibold text-ink">How to pay via QR:</strong> Open your{' '}
                    {activeChannel.label} or any InstaPay-supported app, scan or upload this QR
                    code, confirm recipient{' '}
                    <strong className="font-semibold text-ink">{activeChannel.accountName}</strong>,
                    and save a screenshot of your completed transfer to upload below.{' '}
                    <span className="text-ink/70">{activeChannel.qrCode.feeNote}</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] px-3.5 py-2.5">
                    <p className="font-sans text-xs text-ink/60">
                      {isCashPayment ? 'Received By' : 'Account Name'}
                    </p>
                    <p className="mt-0.5 font-sans text-sm font-semibold text-ink">
                      {activeChannel.accountName}
                    </p>
                    {activeChannel.accountType && !isCashPayment ? (
                      <p className="mt-0.5 font-sans text-xs text-[var(--palette-gold-ink)]">
                        {activeChannel.accountType}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-sans text-xs text-ink/60">
                        {isCashPayment
                          ? 'Payment Mode'
                          : activeChannel.kind === 'wallet'
                            ? `${activeChannel.label} Mobile No.`
                            : `${activeChannel.label} Account No.`}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-sm font-semibold tracking-wide text-ink">
                        {activeChannel.accountNumber}
                      </p>
                    </div>
                    {!isCashPayment ? (
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-[var(--palette-gold)]/30 bg-[var(--palette-cream)]/70 px-3 py-1.5 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-booklet-cover)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        {copiedAccount ? (
                          <>
                            <Check
                              className="h-3.5 w-3.5 text-[var(--palette-success)]"
                              aria-hidden="true"
                            />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-[var(--palette-booklet-cover)]/65 bg-[var(--palette-booklet-cover)]/25 px-3.5 py-2.5">
                    <p className="font-sans text-xs text-ink/70">
                      {isCashPayment ? 'Cash Downpayment' : 'Amount Due Now'}
                    </p>
                    <p className="mt-0.5 font-sans  font-semibold tabular-nums text-ink">
                      {formatPhp(selectedRecommendation.downpaymentAmount)}
                    </p>
                  </div>
                </div>

                {!isCashPayment ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)] px-3.5 py-2.5 font-sans text-xs text-ink/80">
                    <span>{activeChannel.note}</span>
                    {hasQrOption ? (
                      <button
                        type="button"
                        onClick={() => handleSelectTransferMode('qr')}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-3 py-1 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Show {activeChannel.label} QR</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-ink/70">Prefer QR?</span>
                        {QR_ENABLED_PAYMENT_CHANNELS.map((qrChan) => (
                          <button
                            key={qrChan.id}
                            type="button"
                            onClick={() => handleSelectChannel(qrChan.id)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-2.5 py-1 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-booklet-cover)]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                          >
                            <QrCode className="h-3 w-3" aria-hidden="true" />
                            <span>{qrChan.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}

            <span className="sr-only" aria-live="polite">
              {copiedAccount ? `${activeChannel.label} account number copied to clipboard.` : ''}
            </span>
          </div>

          {/* 3. Payment Verification & Screenshot Upload */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                {isCashPayment
                  ? '3. Cash Receipt & Verification Proof'
                  : '3. Transfer Verification & Payment Screenshot'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="downpayment-sender-name"
                  className="mb-1 block font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink/80"
                >
                  {isCashPayment ? 'Payer Name' : 'Sender Name'}{' '}
                  <span className="text-[var(--palette-danger)]" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  ref={senderInputRef}
                  id="downpayment-sender-name"
                  type="text"
                  required
                  aria-invalid={errorField === 'senderName' || undefined}
                  value={downpayment.senderName}
                  onChange={(event) => {
                    onChangeDownpayment((prev) => ({ ...prev, senderName: event.target.value }));
                    setFormError('');
                    setErrorField(null);
                  }}
                  placeholder={isCashPayment ? 'Client / payer full name' : 'Account holder name'}
                  className={`min-h-11 w-full rounded-xl border bg-[var(--palette-white)] px-3.5 py-2.5 font-sans text-sm text-ink placeholder:text-ink/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                    errorField === 'senderName'
                      ? 'border-[var(--palette-danger)]'
                      : 'border-[var(--palette-gold)]/35 focus:border-[var(--palette-gold-ink)]'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="downpayment-ref-number"
                  className="mb-1 block font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink/80"
                >
                  {isCashPayment ? 'Official Receipt No.' : 'Reference No.'}{' '}
                  <span className="text-[var(--palette-danger)]" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  ref={referenceInputRef}
                  id="downpayment-ref-number"
                  type="text"
                  required
                  aria-invalid={errorField === 'referenceNumber' || undefined}
                  value={downpayment.referenceNumber}
                  onChange={(event) => {
                    onChangeDownpayment((prev) => ({
                      ...prev,
                      referenceNumber: event.target.value,
                    }));
                    setFormError('');
                    setErrorField(null);
                  }}
                  placeholder={isCashPayment ? 'e.g., OR-2026-0412' : 'e.g., 901234567890'}
                  className={`min-h-11 w-full rounded-xl border bg-[var(--palette-white)] px-3.5 py-2.5 font-sans text-sm text-ink placeholder:text-ink/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                    errorField === 'referenceNumber'
                      ? 'border-[var(--palette-danger)]'
                      : 'border-[var(--palette-gold)]/35 focus:border-[var(--palette-gold-ink)]'
                  }`}
                />
              </div>
            </div>

            {/* Payment Proof Screenshot Upload Panel */}
            <div ref={proofDropzoneRef} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="downpayment-receipt"
                  className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink/80"
                >
                  {isCashPayment
                    ? 'Signed Cash Receipt Photo / Screenshot'
                    : 'Payment Confirmation Screenshot'}
                </label>
              </div>

              <p
                id="downpayment-receipt-help"
                className="font-sans text-xs leading-relaxed text-ink/75"
              >
                {isCashPayment
                  ? 'Upload a clear PNG, JPG, or WebP photo of the signed Zion admin receipt (max 4 MB).'
                  : 'Upload a clear PNG, JPG, or WebP screenshot of your completed transfer (max 4 MB) showing the recipient, amount, date/time, and reference number.'}
              </p>

              <input
                ref={fileInputRef}
                id="downpayment-receipt"
                type="file"
                required
                accept={PAYMENT_PROOF_ACCEPT_ATTRIBUTE}
                aria-describedby={
                  receiptError
                    ? 'downpayment-receipt-help downpayment-receipt-error'
                    : 'downpayment-receipt-help'
                }
                aria-invalid={Boolean(receiptError) || errorField === 'receipt' || undefined}
                className="sr-only"
                onChange={handleProofInputChange}
              />

              {hasUploadedProof ? (
                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--palette-success)]/40 bg-[var(--palette-white)] p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    {downpayment.receiptPreviewUrl ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          lastLightboxTriggerRef.current = event.currentTarget;
                          setLightboxMode('proof');
                        }}
                        aria-label={`Preview uploaded payment screenshot ${downpayment.receiptFileName}`}
                        className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)] transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        <Image
                          src={downpayment.receiptPreviewUrl}
                          alt={`Uploaded payment proof screenshot: ${downpayment.receiptFileName}`}
                          fill
                          unoptimized
                          sizes="64px"
                          className="object-cover"
                        />
                      </button>
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[var(--palette-gold)]/30 bg-[var(--palette-cream)] text-[var(--palette-gold-ink)]">
                        <FileImage className="h-6 w-6" aria-hidden="true" />
                      </span>
                    )}

                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-success-soft)] px-2.5 py-0.5 font-sans text-xs font-semibold text-[var(--palette-success)]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Screenshot Ready for Verification</span>
                      </span>
                      <p className="mt-1 truncate font-sans text-sm font-semibold text-ink">
                        {downpayment.receiptFileName}
                      </p>
                      <p className="font-sans text-xs text-ink/65">
                        {proofFormatLabel} · {formatPaymentProofSize(downpayment.receiptByteSize)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {downpayment.receiptPreviewUrl ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          lastLightboxTriggerRef.current = event.currentTarget;
                          setLightboxMode('proof');
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-paper)] px-3.5 py-1.5 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Preview</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-3.5 py-1.5 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replace</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRemoveProof}
                      aria-label="Remove uploaded payment screenshot"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--palette-danger)]/35 bg-[var(--palette-danger-soft)] px-3.5 py-1.5 font-sans text-xs font-semibold text-[var(--palette-danger)] transition-colors hover:border-[var(--palette-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDraggingProof(true);
                  }}
                  onDragLeave={() => setIsDraggingProof(false)}
                  onDrop={handleProofDrop}
                  className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-all ${
                    isDraggingProof
                      ? 'border-[var(--palette-gold-ink)] bg-[var(--palette-cream)]/80'
                      : receiptError || errorField === 'receipt'
                        ? 'border-[var(--palette-danger)] bg-[var(--palette-danger-soft)]/50'
                        : 'border-[var(--palette-gold)]/45 bg-[var(--palette-white)] hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)]/35'
                  }`}
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--palette-cream)] text-[var(--palette-gold-ink)]">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-sans text-sm font-semibold text-ink">
                      Drag &amp; drop your payment screenshot here
                    </p>
                    <p className="font-sans text-xs text-ink/65">
                      PNG, JPG, or WebP image · Maximum 4 MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)]/55 px-5 py-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink transition-colors hover:bg-[var(--palette-booklet-cover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
                  >
                    <FileImage className="h-4 w-4" aria-hidden="true" />
                    <span>Upload Payment Screenshot</span>
                  </button>
                </div>
              )}

              {receiptError ? (
                <div
                  id="downpayment-receipt-error"
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--palette-danger)]/35 bg-[var(--palette-danger-soft)] px-3.5 py-2 font-sans text-xs font-medium text-[var(--palette-danger)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{receiptError}</span>
                </div>
              ) : null}
            </div>

            {/* Confirmation Checkbox & Submit */}
            <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/35 px-3.5 py-3 font-sans text-xs leading-relaxed text-ink/85">
              <input
                type="checkbox"
                checked={downpayment.agreedToTerms}
                onChange={(event) => {
                  onChangeDownpayment((prev) => ({ ...prev, agreedToTerms: event.target.checked }));
                  setFormError('');
                  setErrorField(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--palette-gold-ink)]"
              />
              <span>
                {isCashPayment ? (
                  <>
                    I confirm that I handed the{' '}
                    <strong className="text-ink">
                      {formatPhp(selectedRecommendation.downpaymentAmount)}
                    </strong>{' '}
                    cash downpayment directly to Zion Events Place admin and uploaded the signed
                    receipt photo to secure <strong className="text-ink">{eventDateLabel}</strong>,
                    subject to admin verification.
                  </>
                ) : (
                  <>
                    I confirm that I sent the{' '}
                    <strong className="text-ink">
                      {formatPhp(selectedRecommendation.downpaymentAmount)}
                    </strong>{' '}
                    downpayment to{' '}
                    <strong className="text-ink">
                      {activeChannel.label} ({activeChannel.accountName})
                    </strong>{' '}
                    and uploaded an authentic payment screenshot to secure{' '}
                    <strong className="text-ink">{eventDateLabel}</strong>, subject to admin
                    verification.
                  </>
                )}
              </span>
            </label>

            {formError && errorField !== 'receipt' ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[var(--palette-danger)]/35 bg-[var(--palette-danger-soft)] px-3.5 py-2.5 font-sans text-xs font-medium text-[var(--palette-danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Submit Downpayment &amp; Secure Date</span>
            </button>
          </div>
        </div>

        {/* Right: Fixed-Position Reservation & Payment Breakdown Card */}
        <aside className="rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/40 p-4 lg:col-span-4">
          <div className="relative h-28 w-full overflow-hidden rounded-xl bg-[var(--palette-cream)]">
            <Image
              src={selectedRecommendation.pkg.imageSrc}
              alt={selectedRecommendation.pkg.imageAlt}
              fill
              sizes="(max-width: 1023px) 100vw, 360px"
              className="object-cover"
            />
            {selectedRecommendation.badge ? (
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-2.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-xs">
                {selectedRecommendation.badge}
              </span>
            ) : null}
          </div>

          <h3 className="mt-3 font-serif text-xl font-medium text-ink">
            {isVenueOnly ? 'Venue Only — Selah Hall & Garden' : selectedRecommendation.pkg.name}
          </h3>
          <p className="mt-0.5 font-sans text-xs text-ink/70">
            {isVenueOnly
              ? `${selectedRecommendation.pkg.isPeakRate ? 'Peak Season' : 'Non-Peak'} · ${guestCount} pax · ${eventDateLabel}`
              : `${eventType}${eventTheme ? ` · ${eventTheme}` : ''} · ${guestCount} pax · ${eventDateLabel}`}
          </p>

          <dl className="mt-3.5 space-y-2 border-t border-[var(--palette-gold)]/20 pt-3 font-sans text-xs sm:text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-ink/70">
                {isVenueOnly
                  ? `Fixed Rate (up to ${selectedRecommendation.pkg.paxIncluded} pax)`
                  : `Package Base (${selectedRecommendation.pkg.paxIncluded} pax)`}
              </dt>
              <dd className="font-semibold text-ink">
                {formatPhp(selectedRecommendation.pkg.price)}
              </dd>
            </div>
            {selectedRecommendation.excessGuests > 0 ? (
              <div className="flex justify-between gap-2">
                <dt className="text-ink/70">
                  Excess Guests ({selectedRecommendation.excessGuests} pax)
                </dt>
                <dd className="font-semibold text-ink">
                  {formatPhp(
                    selectedRecommendation.excessGuests * selectedRecommendation.pkg.excessPaxFee,
                  )}
                </dd>
              </div>
            ) : null}
            {selectedRecommendation.venueCartCount > 0 ? (
              <div className="flex justify-between gap-2">
                <dt className="text-ink/70">
                  Outside Cart Electricity ({selectedRecommendation.venueCartCount} ×{' '}
                  {formatPhp(VENUE_ONLY_CART_ELECTRICITY_FEE)})
                </dt>
                <dd className="font-semibold text-ink">
                  {formatPhp(selectedRecommendation.venueCartFee)}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-2 border-t border-[var(--palette-gold)]/15 pt-2">
              <dt className="font-semibold text-ink">
                {isVenueOnly ? 'Fixed Venue Total' : 'Estimated Total'}
              </dt>
              <dd className="font-semibold text-ink">
                {formatPhp(selectedRecommendation.estimatedTotal)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 rounded-xl bg-[var(--palette-booklet-cover)]/35 px-3 py-2">
              <dt className="font-semibold text-ink">
                Downpayment ({selectedRecommendation.pkg.downpaymentPercent}%)
              </dt>
              <dd className="font-sans  font-semibold tabular-nums text-ink">
                {formatPhp(selectedRecommendation.downpaymentAmount)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 text-xs text-ink/70">
              <dt>{isVenueOnly ? 'Balance (Due 30 Days Prior)' : 'Remaining Balance'}</dt>
              <dd className="font-semibold text-ink">
                {formatPhp(selectedRecommendation.remainingBalance)}
              </dd>
            </div>
          </dl>

          {/* Payment Verification Readiness Checklist */}
          <div className="mt-4 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)] p-3">
            <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
              Verification Checklist
            </p>
            <ul className="mt-2 space-y-1.5 font-sans text-xs text-ink/80">
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[var(--palette-success)]"
                  aria-hidden="true"
                />
                <span>
                  Channel: <strong className="text-ink">{activeChannel.label}</strong>
                  {effectiveMode === 'qr' ? ' (InstaPay QR)' : ''}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    downpayment.senderName.trim().length >= 3 &&
                    downpayment.referenceNumber.trim().length >= (isCashPayment ? 4 : 6)
                      ? 'text-[var(--palette-success)]'
                      : 'text-ink/35'
                  }`}
                  aria-hidden="true"
                />
                <span>Sender &amp; reference details entered</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hasUploadedProof ? 'text-[var(--palette-success)]' : 'text-ink/35'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {hasUploadedProof ? 'Payment screenshot attached' : 'Payment screenshot pending'}
                </span>
              </li>
            </ul>
          </div>

          {isVenueOnly ? (
            <p className="mt-3 rounded-xl bg-[var(--palette-paper)] px-3 py-2 font-sans text-xs leading-relaxed text-ink/75">
              Credit card payments accepted. Waived corkage for outside catering and lights &amp;
              sounds.
            </p>
          ) : null}
        </aside>
      </div>

      {/* Accessible Full-Screen Lightbox for QR Code & Uploaded Proof Preview */}
      {typeof document !== 'undefined'
        ? createPortal(
            <AnimatePresence>
              {lightboxMode === 'qr' && activeChannel.qrCode ? (
                <motion.div
                  key="payment-qr-lightbox"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="payment-qr-dialog-title"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: 'easeOut' }}
                  onPointerDown={(event) => {
                    if (event.target === event.currentTarget) {
                      closeLightbox();
                    }
                  }}
                  className="fixed inset-0 z-[190] flex items-center justify-center overscroll-contain bg-[var(--palette-ink)]/65 px-4 py-6 backdrop-blur-md"
                >
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: prefersReducedMotion ? 0.01 : 0.24, ease: 'easeOut' }}
                    className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-y-auto rounded-[1.75rem] border border-[var(--palette-gold)]/40 bg-[var(--palette-paper)] p-5 shadow-2xl"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                          Official {activeChannel.qrCode.networkLabel}
                        </p>
                        <h3
                          id="payment-qr-dialog-title"
                          className="mt-0.5 font-serif text-xl font-semibold text-ink"
                        >
                          {activeChannel.label} — {activeChannel.accountName}
                        </h3>
                      </div>
                      <button
                        ref={lightboxCloseRef}
                        type="button"
                        onClick={closeLightbox}
                        aria-label={`Close ${activeChannel.label} QR code dialog`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-4 flex justify-center rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] p-4">
                      <Image
                        src={activeChannel.qrCode.src}
                        alt={activeChannel.qrCode.alt}
                        width={activeChannel.qrCode.width}
                        height={activeChannel.qrCode.height}
                        className="h-auto w-full max-w-[17rem] rounded-lg object-contain"
                      />
                    </div>

                    <div className="mt-4 space-y-2 rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-3.5 font-sans text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink/65">Account Holder</span>
                        <strong className="font-semibold text-ink">
                          {activeChannel.accountName}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink/65">Account / Mobile No.</span>
                        <strong className="font-mono font-semibold text-ink">
                          {activeChannel.accountNumber}
                        </strong>
                      </div>
                      {activeChannel.accountType ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink/65">Account Type</span>
                          <strong className="font-semibold text-ink">
                            {activeChannel.accountType}
                          </strong>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between gap-2 border-t border-[var(--palette-gold)]/15 pt-2">
                        <span className="font-semibold text-ink/80">Downpayment Due</span>
                        <strong className="font-sans  font-semibold tabular-nums text-[var(--palette-gold-ink)]">
                          {formatPhp(selectedRecommendation.downpaymentAmount)}
                        </strong>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.04em] text-ink shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] motion-reduce:transform-none motion-reduce:transition-none"
                      >
                        {copiedAccount ? (
                          <>
                            <Check
                              className="h-4 w-4 shrink-0 text-[var(--palette-success)]"
                              aria-hidden="true"
                            />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Copy No.</span>
                          </>
                        )}
                      </button>
                      <a
                        href={activeChannel.qrCode.src}
                        download={activeChannel.qrCode.downloadFileName}
                        className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.04em] text-ink shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] motion-reduce:transform-none motion-reduce:transition-none"
                      >
                        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Save QR</span>
                      </a>
                    </div>
                  </motion.div>
                </motion.div>
              ) : lightboxMode === 'proof' && downpayment.receiptPreviewUrl ? (
                <motion.div
                  key="payment-proof-lightbox"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="payment-proof-dialog-title"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: 'easeOut' }}
                  onPointerDown={(event) => {
                    if (event.target === event.currentTarget) {
                      closeLightbox();
                    }
                  }}
                  className="fixed inset-0 z-[190] flex items-center justify-center overscroll-contain bg-[var(--palette-ink)]/70 px-4 py-6 backdrop-blur-md"
                >
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: prefersReducedMotion ? 0.01 : 0.24, ease: 'easeOut' }}
                    className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-[var(--palette-gold)]/40 bg-[var(--palette-paper)] p-5 shadow-2xl"
                  >
                    <div className="flex items-start justify-between gap-3 pb-3">
                      <div className="min-w-0">
                        <p className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                          Attached Payment Proof
                        </p>
                        <h3
                          id="payment-proof-dialog-title"
                          className="mt-0.5 truncate font-serif text-lg font-semibold text-ink"
                        >
                          {downpayment.receiptFileName}
                        </h3>
                      </div>
                      <button
                        ref={lightboxCloseRef}
                        type="button"
                        onClick={closeLightbox}
                        aria-label="Close payment screenshot preview"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="relative flex min-h-[16rem] flex-1 items-center justify-center overflow-auto rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] p-3">
                      <Image
                        src={downpayment.receiptPreviewUrl}
                        alt={`Full preview of uploaded payment proof: ${downpayment.receiptFileName}`}
                        width={900}
                        height={1200}
                        unoptimized
                        className="max-h-[68vh] w-auto rounded-lg object-contain"
                      />
                    </div>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </section>
  );
}
