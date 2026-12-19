'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getManilaTodayIso,
  toLiveZionCalendarSets,
  type LiveZionCalendarSets,
  type PublicCalendarSnapshot,
} from '@/lib/public-calendar';

const LIVE_CALENDAR_UPDATE_EVENT = 'zion-live-calendar-updated';

/**
 * Broadcasts a live calendar refresh across all open client calendar surfaces
 * (Homepage Zion Calendar, Zeni Chatbot Calendar, and Book Now date pickers).
 */
export function notifyLiveZionCalendarUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(LIVE_CALENDAR_UPDATE_EVENT));
}

export interface UseLiveZionCalendarOptions {
  readonly initialBookedDates?: readonly string[];
  readonly initialUnavailableDates?: readonly string[];
  readonly initialPendingDates?: readonly string[];
  readonly initialInquiredDates?: readonly string[];
}

export interface UseLiveZionCalendarResult {
  readonly snapshot: PublicCalendarSnapshot | null;
  readonly calendarSets: LiveZionCalendarSets;
  readonly todayIso: string;
  readonly isLoading: boolean;
  readonly errorMessage: string;
  readonly retry: () => void;
}

/**
 * Subscribes any client calendar surface to Zion's canonical live `/api/client/calendar` feed.
 * Silently re-syncs when returning to the browser tab or when another client widget submits a booking/inquiry.
 */
export function useLiveZionCalendar(
  options?: UseLiveZionCalendarOptions,
): UseLiveZionCalendarResult {
  const fallbackTodayIso = useMemo(() => getManilaTodayIso(), []);
  const [snapshot, setSnapshot] = useState<PublicCalendarSnapshot | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);

  const initialBooked = options?.initialBookedDates;
  const initialUnavailable = options?.initialUnavailableDates;
  const initialPending = options?.initialPendingDates;
  const initialInquired = options?.initialInquiredDates;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch('/api/client/calendar', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = (await response.json()) as PublicCalendarSnapshot & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || 'Unable to load the live Zion calendar right now.');
        }
        return payload;
      })
      .then((payload) => {
        if (!active) return;
        setSnapshot(payload);
        setErrorMessage('');
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load the live Zion calendar right now.',
        );
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshNonce]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const triggerSync = () => {
      setRefreshNonce((current) => current + 1);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener(LIVE_CALENDAR_UPDATE_EVENT, triggerSync);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener(LIVE_CALENDAR_UPDATE_EVENT, triggerSync);
    };
  }, []);

  const retry = useCallback(() => {
    setErrorMessage('');
    setRefreshNonce((current) => current + 1);
  }, []);

  const calendarSets = useMemo<LiveZionCalendarSets>(() => {
    if (snapshot) {
      return toLiveZionCalendarSets(snapshot);
    }
    return {
      bookedDates: new Set(initialBooked ?? []),
      unavailableDates: new Set(initialUnavailable ?? []),
      pendingDates: new Set(initialPending ?? []),
      inquiredDates: new Set(initialInquired ?? []),
    };
  }, [snapshot, initialBooked, initialUnavailable, initialPending, initialInquired]);

  const isLoading = !snapshot && !errorMessage;
  const todayIso = snapshot?.todayIso ?? fallbackTodayIso;

  return {
    snapshot,
    calendarSets,
    todayIso,
    isLoading,
    errorMessage,
    retry,
  };
}
