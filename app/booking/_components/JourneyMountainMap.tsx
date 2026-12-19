'use client';

import { Check, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';

import styles from './BookingJourney.module.css';
import { getJourneySceneCaption, resolveJourneySceneKey } from './journeySceneConfig';
import {
  buildConnectedWaveFrame,
  evaluateSurgeProgress,
  WAVE_SURGE_CYCLE_SECONDS,
  WAVE_VIEWBOX_HEIGHT,
  WAVE_VIEWBOX_WIDTH,
} from './journeyWaveGeometry';
import PackageJourneyScene from './PackageJourneyScene';

type MapPhase = 'journey' | 'loading' | 'summary';
export type StepNumber = 1 | 2 | 3 | 4 | 5;

export interface StepDescriptor {
  readonly step: StepNumber;
  readonly code: string;
  readonly milestoneTitle: string;
}

const BASE_STEPS: readonly StepDescriptor[] = [
  { step: 1, code: 'Step 1', milestoneTitle: 'Celebration' },
  { step: 2, code: 'Step 2', milestoneTitle: 'Theme & Guests' },
  { step: 3, code: 'Step 3', milestoneTitle: 'Date & Budget' },
  { step: 4, code: 'Step 4', milestoneTitle: 'Client Details' },
  { step: 5, code: 'Step 5', milestoneTitle: 'Final Review' },
] as const;

const VENUE_ONLY_STEPS: readonly StepDescriptor[] = [
  { step: 1, code: 'Step 1', milestoneTitle: 'Celebration' },
  { step: 2, code: 'Step 2', milestoneTitle: 'Guest Scale' },
  { step: 3, code: 'Step 3', milestoneTitle: 'Date & Fixed Rate' },
  { step: 4, code: 'Step 4', milestoneTitle: 'Client Details' },
  { step: 5, code: 'Step 5', milestoneTitle: 'Final Review' },
] as const;

const EVENT_EMOTE_SETS: Record<string, readonly [string, string, string, string, string]> = {
  Wedding: ['💍', '🏛️', '💐', '💌', '🥂'],
  Debut: ['👑', '✨', '🌹', '💌', '💃'],
  Birthday: ['🎂', '🎈', '🎁', '💌', '🎉'],
  Christening: ['🕊️', '🌿', '🕯️', '💌', '🤍'],
  'Christmas Party': ['🎄', '❄️', '🎁', '💌', '🥂'],
  'Gender Reveal': ['🎀', '🌤️', '🧁', '💌', '🎊'],
  'Venue Only': ['🏛️', '✨', '📅', '💌', '🥂'],
};

const DEFAULT_EMOTES: readonly [string, string, string, string, string] = [
  '✨',
  '🎨',
  '📅',
  '📝',
  '🥂',
];

// Underwater micro-bubbles repeated over two 800-unit tiles so horizontal drift loops seamlessly
const SUBMERGED_BUBBLES: readonly {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly opacity: number;
}[] = [
  { cx: 36, cy: 17.5, r: 1.25, opacity: 0.58 },
  { cx: 92, cy: 19.8, r: 0.95, opacity: 0.48 },
  { cx: 158, cy: 16.8, r: 1.15, opacity: 0.55 },
  { cx: 224, cy: 20.2, r: 0.9, opacity: 0.44 },
  { cx: 292, cy: 17.4, r: 1.25, opacity: 0.6 },
  { cx: 356, cy: 19.6, r: 0.95, opacity: 0.46 },
  { cx: 428, cy: 16.9, r: 1.15, opacity: 0.54 },
  { cx: 496, cy: 20.4, r: 0.9, opacity: 0.46 },
  { cx: 564, cy: 17.6, r: 1.25, opacity: 0.58 },
  { cx: 632, cy: 19.5, r: 0.95, opacity: 0.45 },
  { cx: 702, cy: 16.9, r: 1.1, opacity: 0.52 },
  { cx: 764, cy: 20.1, r: 0.9, opacity: 0.48 },
];

interface JourneyMountainMapProps {
  phase: MapPhase;
  currentStep: StepNumber;
  highestUnlocked: StepNumber;
  progressPercent: number;
  selectedEventType: string;
  customSteps?: readonly StepDescriptor[];
  customEmotes?: readonly string[];
  modeLabel?: string;
  onSelectStep: (step: StepNumber) => void;
}

export default function JourneyMountainMap({
  phase,
  currentStep,
  highestUnlocked,
  progressPercent,
  selectedEventType,
  customSteps,
  customEmotes,
  modeLabel,
  onSelectStep,
}: JourneyMountainMapProps) {
  const activeSteps =
    customSteps && customSteps.length >= 2
      ? customSteps
      : selectedEventType === 'Venue Only'
        ? VENUE_ONLY_STEPS
        : BASE_STEPS;
  const activeEmotes =
    customEmotes && customEmotes.length >= activeSteps.length
      ? customEmotes
      : (EVENT_EMOTE_SETS[selectedEventType] ?? DEFAULT_EMOTES);

  // Completed steps remain solidly filled; ONLY the active segment from the previous step
  // surges forward toward the current ongoing step.
  const isComplete = phase !== 'journey';
  const totalSegments = Math.max(1, activeSteps.length - 1);
  const stepSpan = 100 / totalSegments;
  const clampedStep = Math.min(currentStep, activeSteps.length);
  const surgeStartPercent = isComplete ? 100 : clampedStep === 1 ? 2 : (clampedStep - 2) * stepSpan;
  const surgeTargetPercent = isComplete
    ? 100
    : clampedStep === 1
      ? Math.round(stepSpan * 0.56)
      : (clampedStep - 1) * stepSpan;
  const isThreeStepTrack = activeSteps.length === 3;
  const headerBadgePrefix = modeLabel || selectedEventType;
  const sceneKey = resolveJourneySceneKey(selectedEventType);
  const sceneCaption = sceneKey
    ? getJourneySceneCaption(sceneKey, clampedStep, activeSteps.length, isComplete)
    : null;
  const railFillPercent = isComplete ? 100 : (clampedStep - 1) * stepSpan;

  const backPathRef = useRef<SVGPathElement>(null);
  const midPathRef = useRef<SVGPathElement>(null);
  const frontPathRef = useRef<SVGPathElement>(null);
  const foamPathRef = useRef<SVGPathElement>(null);
  const clipPathRef = useRef<SVGPathElement>(null);

  const initialFrame = useMemo(
    () =>
      buildConnectedWaveFrame({
        tipPercent: isComplete ? 100 : surgeTargetPercent,
        phaseSeconds: 0,
        isComplete,
      }),
    [isComplete, surgeTargetPercent],
  );

  useEffect(() => {
    if (sceneKey !== null) {
      return undefined;
    }

    const applyFrame = (frame: ReturnType<typeof buildConnectedWaveFrame>) => {
      backPathRef.current?.setAttribute('d', frame.backFill);
      midPathRef.current?.setAttribute('d', frame.midFill);
      frontPathRef.current?.setAttribute('d', frame.frontFill);
      foamPathRef.current?.setAttribute('d', frame.foamStroke);
      clipPathRef.current?.setAttribute('d', frame.frontFill);
    };

    applyFrame(initialFrame);

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopQuery = window.matchMedia('(min-width: 768px)');
    let rafId = 0;
    let startTimestamp: number | null = null;

    const tick = (timestamp: number) => {
      if (reducedMotionQuery.matches || !desktopQuery.matches || document.hidden) {
        rafId = 0;
        return;
      }

      if (startTimestamp === null) {
        startTimestamp = timestamp;
      }

      const elapsedSeconds = (timestamp - startTimestamp) / 1000;
      const tipPercent = isComplete
        ? 100
        : evaluateSurgeProgress(
            (elapsedSeconds % WAVE_SURGE_CYCLE_SECONDS) / WAVE_SURGE_CYCLE_SECONDS,
            surgeStartPercent,
            surgeTargetPercent,
          );

      applyFrame(
        buildConnectedWaveFrame({
          tipPercent,
          phaseSeconds: elapsedSeconds,
          isComplete,
        }),
      );

      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }

      if (reducedMotionQuery.matches || !desktopQuery.matches || document.hidden) {
        applyFrame(initialFrame);
        return;
      }

      startTimestamp = null;
      rafId = window.requestAnimationFrame(tick);
    };

    syncLoop();
    reducedMotionQuery.addEventListener('change', syncLoop);
    desktopQuery.addEventListener('change', syncLoop);
    document.addEventListener('visibilitychange', syncLoop);

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      reducedMotionQuery.removeEventListener('change', syncLoop);
      desktopQuery.removeEventListener('change', syncLoop);
      document.removeEventListener('visibilitychange', syncLoop);
    };
  }, [initialFrame, isComplete, sceneKey, surgeStartPercent, surgeTargetPercent]);

  return (
    <section
      aria-label="Booking journey progress"
      className="mb-8 overflow-hidden rounded-[2rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 p-5 shadow-[0_22px_54px_-28px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] backdrop-blur-md sm:p-7"
    >
      {/* Progress percentage badge & poetic scene milestone caption for themed celebration packages */}
      <div
        className={`mb-4 flex flex-wrap items-center gap-2 ${
          sceneCaption ? 'justify-between' : 'justify-end'
        }`}
      >
        {sceneCaption ? (
          <p className="font-serif text-sm italic text-[var(--palette-muted)]">{sceneCaption}</p>
        ) : null}
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--palette-gold-ink)]" aria-hidden="true" />
          <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] tabular-nums text-[var(--palette-gold-ink)]">
            {headerBadgePrefix ? `${headerBadgePrefix} · ` : ''}
            {progressPercent}% Complete
          </span>
        </div>
      </div>

      {/* Dedicated illustrated package progress animation (replaces wavy water for all 6 celebration packages) */}
      {sceneKey !== null ? (
        <div className="mb-5">
          <PackageJourneyScene
            sceneKey={sceneKey}
            currentStep={clampedStep}
            totalSteps={activeSteps.length}
            isComplete={isComplete}
          />
        </div>
      ) : null}

      {/* Milestone Track: Smooth connected ocean wave for Venue Only / default; clean golden rail under themed scenes */}
      <div className="relative pt-6 pb-2">
        {sceneKey === null ? (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[2.85rem] hidden h-6 overflow-hidden rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-paper)]/95 shadow-[inset_0_2px_6px_color-mix(in_srgb,var(--palette-ink)_14%,transparent)] md:block ${
              isThreeStepTrack ? 'right-[16.67%] left-[16.67%]' : 'right-[10%] left-[10%]'
            }`}
          >
            {/* Single unified smooth SVG ocean wave: rolling swells flow seamlessly into the sharp ground-touching tip */}
            <svg
              viewBox={`0 0 ${WAVE_VIEWBOX_WIDTH} ${WAVE_VIEWBOX_HEIGHT}`}
              preserveAspectRatio="none"
              className="block h-full w-full"
            >
              <defs>
                <linearGradient id="zionWaterMidGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--palette-client-section)" />
                  <stop offset="100%" stopColor="var(--palette-gold)" />
                </linearGradient>
                <linearGradient id="zionWaterFrontGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--palette-booklet-cover)" />
                  <stop offset="65%" stopColor="var(--palette-client-section)" />
                  <stop offset="100%" stopColor="var(--palette-gold-ink)" stopOpacity="0.68" />
                </linearGradient>
                <linearGradient id="zionWaterShimmerGrad" x1="0" y1="0" x2="1" y2="0.12">
                  <stop offset="0%" stopColor="var(--palette-white)" stopOpacity="0" />
                  <stop offset="44%" stopColor="var(--palette-white)" stopOpacity="0" />
                  <stop offset="50%" stopColor="var(--palette-white)" stopOpacity="0.34" />
                  <stop offset="56%" stopColor="var(--palette-white)" stopOpacity="0" />
                  <stop offset="100%" stopColor="var(--palette-white)" stopOpacity="0" />
                </linearGradient>
                <clipPath id="zionWaterFrontClip">
                  <path ref={clipPathRef} d={initialFrame.frontFill} />
                </clipPath>
              </defs>

              {/* Wave Layer 1: Deep amber back swell flowing smoothly to the ground */}
              <path
                ref={backPathRef}
                d={initialFrame.backFill}
                fill="var(--palette-gold)"
                opacity="0.54"
              />

              {/* Wave Layer 2: Rich golden-honey mid swell */}
              <path
                ref={midPathRef}
                d={initialFrame.midFill}
                fill="url(#zionWaterMidGrad)"
                opacity="0.9"
              />

              {/* Wave Layer 3: Sunlit front swell seamlessly tapering into the pointy shoreline tip */}
              <path ref={frontPathRef} d={initialFrame.frontFill} fill="url(#zionWaterFrontGrad)" />

              {/* Moving sunlit shimmer & underwater micro-bubbles clipped inside the exact smooth wave */}
              <g clipPath="url(#zionWaterFrontClip)">
                <rect
                  x="0"
                  y="0"
                  width={WAVE_VIEWBOX_WIDTH * 2}
                  height={WAVE_VIEWBOX_HEIGHT}
                  fill="url(#zionWaterShimmerGrad)"
                  className={styles.liquidSvgShimmer}
                />
                <g className={styles.liquidSvgBubbles}>
                  {SUBMERGED_BUBBLES.map((bubble) => (
                    <circle
                      key={`b1-${bubble.cx}`}
                      cx={bubble.cx}
                      cy={bubble.cy}
                      r={bubble.r}
                      fill="var(--palette-white)"
                      opacity={bubble.opacity}
                    />
                  ))}
                  {SUBMERGED_BUBBLES.map((bubble) => (
                    <circle
                      key={`b2-${bubble.cx}`}
                      cx={bubble.cx + WAVE_VIEWBOX_WIDTH}
                      cy={bubble.cy}
                      r={bubble.r}
                      fill="var(--palette-white)"
                      opacity={bubble.opacity}
                    />
                  ))}
                </g>
              </g>

              {/* Unbroken white sea-foam crest riding the exact smooth waves right into the pointy ground tip */}
              <path
                ref={foamPathRef}
                d={initialFrame.foamStroke}
                fill="none"
                stroke="var(--palette-white)"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
              />
            </svg>

            {/* Top glass tube specular reflection */}
            <span className="pointer-events-none absolute inset-x-3 top-0.5 h-1 rounded-full bg-[var(--palette-white)]/60" />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[3.55rem] hidden h-1.5 overflow-hidden rounded-full bg-[var(--palette-gold)]/20 md:block ${
              isThreeStepTrack ? 'right-[16.67%] left-[16.67%]' : 'right-[10%] left-[10%]'
            }`}
          >
            <div
              style={{ width: `${railFillPercent}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[var(--palette-booklet-cover)] to-[var(--palette-gold)] transition-all duration-700 motion-reduce:transition-none"
            />
          </div>
        )}

        {/* Dynamic Event-Matched Step Nodes */}
        <ol
          className={`relative z-10 grid gap-4 md:gap-0 ${
            isThreeStepTrack
              ? 'grid-cols-3 md:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
          }`}
        >
          {activeSteps.map((node, index) => {
            const emoji = activeEmotes[index];
            const isCompleted = phase !== 'journey' || node.step < currentStep;
            const isCurrent = phase === 'journey' && node.step === currentStep;
            const isUnlocked = phase === 'journey' && node.step <= highestUnlocked;

            return (
              <li key={node.step} className="relative flex flex-col items-center text-center">
                {isCurrent ? (
                  <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 font-sans text-xs font-medium uppercase tracking-[0.08em] text-[var(--palette-booklet-cover)] shadow-sm">
                    You are here
                  </span>
                ) : null}

                <button
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => onSelectStep(node.step)}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`${node.code}: ${node.milestoneTitle}`}
                  className={`group flex w-full flex-col items-center rounded-2xl px-2 py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    isUnlocked ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 text-2xl transition-all duration-300 sm:h-16 sm:w-16 ${
                      isCurrent
                        ? `${styles.activeNodeHalo} scale-105 border-[var(--palette-booklet-cover)] bg-[var(--palette-paper)] shadow-md`
                        : isCompleted
                          ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)] shadow-sm group-hover:scale-105'
                          : 'border-[var(--palette-gold)]/35 bg-[var(--palette-paper)] shadow-2xs'
                    }`}
                  >
                    <span
                      key={`${selectedEventType || 'default'}-${node.step}`}
                      role="img"
                      aria-hidden="true"
                      className={`${styles.emotePop} leading-none ${
                        isCurrent || isCompleted ? '' : 'opacity-55'
                      }`}
                    >
                      {emoji}
                    </span>

                    {isCompleted ? (
                      <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--palette-paper)] bg-[var(--palette-booklet-cover)] text-ink shadow-xs">
                        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                      </span>
                    ) : null}
                  </span>

                  <span
                    className={`mt-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] ${
                      isCurrent || isCompleted
                        ? 'text-[var(--palette-gold-ink)]'
                        : 'text-[var(--palette-gold-ink)]/60'
                    }`}
                  >
                    {node.code}
                  </span>
                  <span
                    className={`mt-0.5 font-sans text-sm font-medium ${
                      isCurrent || isCompleted ? 'text-ink' : 'text-ink/60'
                    }`}
                  >
                    {node.milestoneTitle}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
