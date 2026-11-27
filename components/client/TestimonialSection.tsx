'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, MessageSquareQuote, Star } from 'lucide-react';
import { useReducedMotion } from '@/components/shared/useReducedMotion';
import type { PublicTestimony } from '@/lib/testimony-types';
import styles from './TestimonialSection.module.css';

const AUTO_ROTATE_INTERVAL_MS = 4000;

function Stars({ value }: { value: number }) {
  return (
    <span className={styles.stars} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          className={star <= value ? styles.starFilled : styles.starEmpty}
        />
      ))}
    </span>
  );
}

function formatEventDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export default function TestimonialSection() {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const [testimonies, setTestimonies] = useState<PublicTestimony[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isVisible, setIsVisible] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);

  // Fetch featured testimonies and client visibility settings in parallel so
  // first-visit loading has no sequential waterfall delay.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadTestimonies = fetch('/api/client/testimonies/featured?limit=6', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return { testimonies: [] as PublicTestimony[] };
        return (await response.json()) as { testimonies?: PublicTestimony[] };
      })
      .then((payload) => {
        if (!active) return;
        const items = payload.testimonies ?? [];
        setTestimonies(items);
        setActiveIndex(0);
        setCycleKey((current) => current + 1);
      })
      .catch(() => {
        if (!active) return;
        setTestimonies([]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const loadSettings = fetch('/api/client/settings', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          settings?: {
            client?: {
              maintenanceMode?: boolean;
              publicTestimoniesVisible?: boolean;
            };
          };
        };
      })
      .then((payload) => {
        if (!active || !payload?.settings?.client) return;
        const clientSettings = payload.settings.client;
        const visible =
          !clientSettings.maintenanceMode && clientSettings.publicTestimoniesVisible !== false;
        setIsVisible(visible);
      })
      .catch(() => {
        // Keep section visible on transient settings lookup failures.
      });

    void Promise.allSettled([loadTestimonies, loadSettings]);

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  // Pause background timer when the browser tab is hidden so the 4-second rhythm stays exact.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setIsTabVisible(visible);
      if (visible) {
        setCycleKey((current) => current + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Start the exact 4-second countdown as soon as the container is visible in the viewport.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visibleNow = entry.isIntersecting;
        setIsInView(visibleNow);
        if (visibleNow) {
          setCycleKey((current) => current + 1);
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  const count = testimonies.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  const step = useCallback(
    (direction: 1 | -1) => {
      if (count < 2) return;
      setActiveIndex((current) => (current + direction + count) % count);
      setCycleKey((current) => current + 1);
    },
    [count],
  );

  const isAutoPlaying = count >= 2 && isInView && isTabVisible && !prefersReducedMotion;

  // Deterministic 4-second single-shot timer reset cleanly on every slide change or manual jump.
  useEffect(() => {
    if (!isAutoPlaying) return;
    const timerId = window.setTimeout(() => {
      setActiveIndex((current) => (current + 1) % count);
      setCycleKey((current) => current + 1);
    }, AUTO_ROTATE_INTERVAL_MS);

    return () => window.clearTimeout(timerId);
  }, [count, cycleKey, isAutoPlaying, safeIndex]);

  const handleControlKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (count < 2) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  };

  if (!isVisible) {
    return null;
  }

  const testimony = testimonies[safeIndex];

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      aria-roledescription="carousel"
      className={styles.section}
    >
      <div className={styles.card}>
        <p className={styles.eyebrow}>Celebrated at Zion</p>
        <h2 id={headingId} className={styles.heading}>
          Testimonies
        </h2>

        <div className={styles.stage} aria-live={isAutoPlaying ? 'off' : 'polite'}>
          {testimony ? (
            <>
              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    onKeyDown={handleControlKeyDown}
                    className={`${styles.navButton} ${styles.navPrev}`}
                    aria-label="Previous testimony"
                  >
                    <ChevronLeft className="h-6 w-6" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    onKeyDown={handleControlKeyDown}
                    className={`${styles.navButton} ${styles.navNext}`}
                    aria-label="Next testimony"
                  >
                    <ChevronRight className="h-6 w-6" aria-hidden="true" />
                  </button>
                </>
              )}

              <article
                key={`${testimony.id}-${safeIndex}`}
                className={styles.slide}
                aria-roledescription="slide"
                aria-label={`Testimony ${safeIndex + 1} of ${count}`}
              >
                <Stars value={testimony.overallRating} />
                {testimony.comment.trim() && (
                  <>
                    <MessageSquareQuote className={styles.quoteIcon} aria-hidden="true" />
                    <blockquote className={styles.quote}>“{testimony.comment.trim()}”</blockquote>
                  </>
                )}
                <p className={styles.author}>{testimony.clientName}</p>
                <p className={styles.eventType}>{testimony.eventType}</p>
                {formatEventDate(testimony.eventDate) && (
                  <p className={styles.eventDate}>{formatEventDate(testimony.eventDate)}</p>
                )}
              </article>
            </>
          ) : isLoading ? (
            <div className={styles.loadingWrap} aria-label="Loading client testimonies">
              <div className={`${styles.skeletonLine} w-36`} />
              <div className={`${styles.skeletonLine} w-full`} />
              <div className={`${styles.skeletonLine} w-3/4`} />
              <div className={`${styles.skeletonLine} w-32`} />
            </div>
          ) : (
            <div className={styles.emptyState}>
              <MessageSquareQuote className={styles.quoteIcon} aria-hidden="true" />
              <p className={styles.emptyCopy}>
                Your story belongs here. Share your unforgettable Zion experience.
              </p>
            </div>
          )}
        </div>

        <Link href="/testimonies" className={styles.cta}>
          <span aria-hidden="true" className={styles.ctaFill} />
          <span className={styles.ctaLabel}>Read all testimonies</span>
        </Link>
      </div>
    </section>
  );
}
