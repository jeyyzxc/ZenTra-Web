import 'server-only';

import { EventStatus, InquiryStatus } from '@prisma/client';
import { nextDateKey, venueDateKey, venueDateTime } from '@/lib/calendar-time';
import { prisma } from '@/lib/prisma';
import {
  addDaysIso,
  getManilaTodayIso,
  parseIsoParts,
  PUBLIC_CALENDAR_MAX_FUTURE_YEARS,
  toIsoDateParts,
  type PublicCalendarSnapshot,
} from '@/lib/public-calendar';

const OCULAR_SOURCE_PAGES = ['booking_ocular_visit', 'zeni_site_visit'] as const;
const PENDING_BOOKING_SOURCE_PAGES = new Set(['booking_downpayment', 'zeni_direct_booking']);
const ADMIN_BLOCK_RESERVATIONS = new Set(['BLOCKED', 'UNAVAILABLE', 'MAINTENANCE']);
const ADMIN_BLOCK_LABEL_PATTERN =
  /\b(maintenance|admin\s*(?:block|hold|unavailable)|venue\s*(?:closed|maintenance)|blackout|blocked|unavailable|renovation|management\s*(?:hold|block))\b/i;
const MAX_MULTI_DAY_SPAN = 14;
const MAX_RECORDS_PER_SOURCE = 1500;

function addBookingSpanToSet(
  startsAt: Date,
  endsAt: Date,
  target: Set<string>,
  minIso: string,
  maxIso: string,
) {
  const startIso = venueDateKey(startsAt);
  const endIso = venueDateKey(endsAt);
  let cursor = startIso < minIso ? minIso : startIso;
  const boundedEnd = endIso > maxIso ? maxIso : endIso;

  let guard = 0;
  while (cursor <= boundedEnd && guard < MAX_MULTI_DAY_SPAN) {
    target.add(cursor);
    if (cursor === boundedEnd) break;
    cursor = nextDateKey(cursor);
    guard += 1;
  }
}

function extractAdminBlockedDatesFromSettings(
  settings: unknown,
  minIso: string,
  maxIso: string,
): string[] {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return [];
  const root = settings as Record<string, unknown>;
  const calendarNode =
    root.calendar && typeof root.calendar === 'object' && !Array.isArray(root.calendar)
      ? (root.calendar as Record<string, unknown>)
      : null;

  const candidates = [
    root.blockedDates,
    root.adminBlockedDates,
    root.unavailableDates,
    calendarNode?.blockedDates,
    calendarNode?.adminBlockedDates,
    calendarNode?.unavailableDates,
  ];

  const collected: string[] = [];
  for (const list of candidates) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const raw =
        typeof item === 'string'
          ? item.trim()
          : item &&
              typeof item === 'object' &&
              typeof (item as { date?: unknown }).date === 'string'
            ? (item as { date: string }).date.trim()
            : '';
      if (raw && parseIsoParts(raw) && raw >= minIso && raw <= maxIso) {
        collected.push(raw);
      }
    }
  }
  return collected;
}

export interface PublicCalendarQueryResult {
  readonly year: number;
  readonly month: number;
}

export function resolvePublicCalendarQuery(
  rawYear: string | null,
  rawMonth: string | null,
  now: Date = new Date(),
): { ok: true; value: PublicCalendarQueryResult } | { ok: false; error: string } {
  const todayIso = getManilaTodayIso(now);
  const [currentYear, currentMonth] = todayIso.split('-').map(Number);
  const maxYear = currentYear + PUBLIC_CALENDAR_MAX_FUTURE_YEARS;

  const year = rawYear === null || rawYear.trim() === '' ? currentYear : Number(rawYear);
  const month = rawMonth === null || rawMonth.trim() === '' ? currentMonth : Number(rawMonth);

  if (!Number.isInteger(year) || year < currentYear || year > maxYear) {
    return {
      ok: false,
      error: `Year must be an integer between ${currentYear} and ${maxYear}.`,
    };
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return {
      ok: false,
      error: 'Month must be an integer between 1 and 12.',
    };
  }

  return { ok: true, value: { year, month } };
}

export interface LoadedZionCalendarSets {
  readonly todayIso: string;
  readonly bookedDates: Set<string>;
  readonly unavailableDates: Set<string>;
  readonly pendingDates: Set<string>;
  readonly inquiredDates: Set<string>;
  /** Union of `pendingDates` and `inquiredDates` for concierge availability evaluation. */
  readonly activeInquiryDates: Set<string>;
}

/**
 * Single authoritative live database reader for Zion's public schedule.
 * Shared by Homepage Zion Calendar, Zeni Chatbot Calendar, and Book Now (`/booking`).
 * Covers current Manila year through +3 future years and exposes only anonymous `YYYY-MM-DD` keys.
 */
export async function loadLiveZionCalendarSets(options?: {
  now?: Date;
  minIso?: string;
  maxIso?: string;
  tolerateErrors?: boolean;
}): Promise<LoadedZionCalendarSets> {
  const now = options?.now ?? new Date();
  const tolerateErrors = Boolean(options?.tolerateErrors);
  const todayIso = getManilaTodayIso(now);
  const [currentYear] = todayIso.split('-').map(Number);

  const windowStartIso = options?.minIso ?? addDaysIso(todayIso, -14);
  const windowEndIso =
    options?.maxIso ?? toIsoDateParts(currentYear + PUBLIC_CALENDAR_MAX_FUTURE_YEARS, 12, 31);

  const windowStart = venueDateTime(windowStartIso, '00:00');
  const windowEnd = venueDateTime(nextDateKey(windowEndIso), '00:00');

  const bookedDates = new Set<string>();
  const unavailableDates = new Set<string>();
  const pendingDates = new Set<string>();
  const inquiredDates = new Set<string>();

  const readBookings = async () =>
    prisma.adminBooking.findMany({
      where: {
        reservation: {
          in: ['CONFIRMED', 'REQUESTED', 'BLOCKED', 'UNAVAILABLE', 'MAINTENANCE'],
        },
        approval: { not: 'DECLINED' },
        endsAt: { gte: windowStart },
        startsAt: { lt: windowEnd },
      },
      select: {
        startsAt: true,
        endsAt: true,
        reservation: true,
        eventType: true,
        packageName: true,
      },
      take: MAX_RECORDS_PER_SOURCE,
    });

  const readEvents = async () =>
    prisma.event.findMany({
      where: {
        status: { in: [EventStatus.CONFIRMED, EventStatus.PENDING] },
        date: { gte: windowStart, lt: windowEnd },
      },
      select: {
        date: true,
        status: true,
      },
      take: MAX_RECORDS_PER_SOURCE,
    });

  const readInquiries = async () =>
    prisma.inquiry.findMany({
      where: {
        requestedEventDate: { gte: windowStart, lt: windowEnd },
        status: {
          in: [
            InquiryStatus.NEW,
            InquiryStatus.PENDING_RESPONSE,
            InquiryStatus.ANSWERED,
            InquiryStatus.FOLLOW_UP,
          ],
        },
        sourcePage: { notIn: [...OCULAR_SOURCE_PAGES] },
      },
      select: {
        requestedEventDate: true,
        sourcePage: true,
      },
      take: MAX_RECORDS_PER_SOURCE,
    });

  const readSystemSettings = async () =>
    prisma.systemSetting.findUnique({
      where: { id: 'singleton' },
      select: { settings: true },
    });

  const safeRun = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    if (!tolerateErrors) return fn();
    try {
      return await fn();
    } catch {
      return fallback;
    }
  };

  const [bookings, events, inquiries, settingsRow] = await Promise.all([
    safeRun(readBookings, []),
    safeRun(readEvents, []),
    safeRun(readInquiries, []),
    safeRun(readSystemSettings, null),
  ]);

  for (const booking of bookings) {
    const isAdminReason =
      ADMIN_BLOCK_RESERVATIONS.has(booking.reservation) ||
      (booking.reservation === 'CONFIRMED' &&
        (ADMIN_BLOCK_LABEL_PATTERN.test(booking.eventType) ||
          ADMIN_BLOCK_LABEL_PATTERN.test(booking.packageName)));

    const target = isAdminReason
      ? unavailableDates
      : booking.reservation === 'CONFIRMED'
        ? bookedDates
        : pendingDates;
    addBookingSpanToSet(booking.startsAt, booking.endsAt, target, windowStartIso, windowEndIso);
  }

  for (const iso of extractAdminBlockedDatesFromSettings(
    settingsRow?.settings,
    windowStartIso,
    windowEndIso,
  )) {
    unavailableDates.add(iso);
  }

  for (const eventItem of events) {
    const iso = venueDateKey(eventItem.date);
    if (eventItem.status === EventStatus.CONFIRMED) {
      bookedDates.add(iso);
    } else {
      pendingDates.add(iso);
    }
  }

  for (const inquiry of inquiries) {
    if (!inquiry.requestedEventDate) continue;
    const iso = venueDateKey(inquiry.requestedEventDate);
    if (inquiry.sourcePage && PENDING_BOOKING_SOURCE_PAGES.has(inquiry.sourcePage)) {
      pendingDates.add(iso);
    } else {
      inquiredDates.add(iso);
    }
  }

  // Keep status buckets mutually exclusive by precedence: booked > unavailable > pending > inquired
  for (const iso of bookedDates) {
    unavailableDates.delete(iso);
    pendingDates.delete(iso);
    inquiredDates.delete(iso);
  }
  for (const iso of unavailableDates) {
    pendingDates.delete(iso);
    inquiredDates.delete(iso);
  }
  for (const iso of pendingDates) {
    inquiredDates.delete(iso);
  }

  const activeInquiryDates = new Set<string>([...pendingDates, ...inquiredDates]);

  return {
    todayIso,
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
    activeInquiryDates,
  };
}

/**
 * Fault-tolerant variant used by concierge workflows where an individual table may be unavailable.
 */
export async function loadLiveZionCalendarSetsSafe(
  now: Date = new Date(),
): Promise<LoadedZionCalendarSets> {
  return loadLiveZionCalendarSets({ now, tolerateErrors: true });
}

/**
 * Reads the complete live, privacy-safe date availability snapshot across Zion's 3-year bookable horizon.
 */
export async function readPublicCalendarSnapshot(
  year: number,
  month: number,
  now: Date = new Date(),
): Promise<PublicCalendarSnapshot> {
  const sets = await loadLiveZionCalendarSets({ now });

  return {
    year,
    month,
    todayIso: sets.todayIso,
    timezone: 'Asia/Manila',
    updatedAt: now.toISOString(),
    source: 'live',
    bookedDates: [...sets.bookedDates].sort(),
    unavailableDates: [...sets.unavailableDates].sort(),
    pendingDates: [...sets.pendingDates].sort(),
    inquiredDates: [...sets.inquiredDates].sort(),
  };
}
