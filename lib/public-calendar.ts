export type PublicCalendarDayStatus =
  'past' | 'available' | 'pending' | 'booked' | 'holiday' | 'unavailable';

export type PublicCalendarPreference = 'best' | 'weekend' | 'weekday' | 'soonest';

/** Number of future years beyond the current Manila year visible across client calendars. */
export const PUBLIC_CALENDAR_MAX_FUTURE_YEARS = 3;

export interface LiveZionCalendarSets {
  readonly bookedDates: ReadonlySet<string>;
  readonly unavailableDates: ReadonlySet<string>;
  readonly pendingDates: ReadonlySet<string>;
  readonly inquiredDates: ReadonlySet<string>;
}

export interface PublicCalendarSnapshot {
  readonly year: number;
  readonly month: number; // 1-12
  readonly todayIso: string;
  readonly timezone: 'Asia/Manila';
  readonly updatedAt: string;
  readonly source: 'live';
  readonly bookedDates: readonly string[];
  readonly unavailableDates?: readonly string[];
  readonly pendingDates: readonly string[];
  readonly inquiredDates: readonly string[];
}

export function toLiveZionCalendarSets(
  snapshot?: Pick<
    PublicCalendarSnapshot,
    'bookedDates' | 'unavailableDates' | 'pendingDates' | 'inquiredDates'
  > | null,
): LiveZionCalendarSets {
  return {
    bookedDates: new Set(snapshot?.bookedDates ?? []),
    unavailableDates: new Set(snapshot?.unavailableDates ?? []),
    pendingDates: new Set(snapshot?.pendingDates ?? []),
    inquiredDates: new Set(snapshot?.inquiredDates ?? []),
  };
}

export interface PublicCalendarDayInsight {
  readonly iso: string;
  readonly day: number;
  readonly weekday: number; // 0 = Sun ... 6 = Sat
  readonly status: PublicCalendarDayStatus;
  readonly isToday: boolean;
  readonly isMonday: boolean;
  readonly isWeekend: boolean;
  readonly isIdealPick: boolean;
  readonly idealBadgeLabel: string | null;
  readonly holidayName: string | null;
  readonly daysFromToday: number;
  readonly statusLabel: string;
  readonly shortStatusLabel: string;
  readonly guidance: string;
}

export interface PublicCalendarMonthSummary {
  readonly year: number;
  readonly month: number; // 1-12
  readonly monthName: string;
  readonly leadingBlanks: number;
  readonly days: readonly PublicCalendarDayInsight[];
  readonly openCount: number;
  readonly idealCount: number;
  readonly pendingCount: number;
  readonly bookedCount: number;
  readonly unavailableCount: number;
  readonly holidayCount: number;
}

export interface RecommendedCalendarDate {
  readonly iso: string;
  readonly weekdayShort: string;
  readonly readableShort: string;
  readonly readableFull: string;
  readonly tag: string;
  readonly reason: string;
}

export const CALENDAR_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const CALENDAR_WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** Fixed Philippine public & special holidays (MM-DD) for client planning context. */
export const PHILIPPINE_PUBLIC_HOLIDAYS: Readonly<Record<string, string>> = {
  '01-01': "New Year's Day",
  '02-25': 'EDSA People Power Anniversary',
  '04-09': 'Araw ng Kagitingan',
  '05-01': 'Labor Day',
  '06-12': 'Philippine Independence Day',
  '08-21': 'Ninoy Aquino Day',
  '08-31': 'National Heroes Day',
  '11-01': "All Saints' Day",
  '11-02': "All Souls' Day",
  '11-30': 'Bonifacio Day',
  '12-08': 'Feast of the Immaculate Conception',
  '12-24': 'Christmas Eve',
  '12-25': 'Christmas Day',
  '12-30': 'Rizal Day',
  '12-31': "New Year's Eve",
};

const COMFORTABLE_PLANNING_LEAD_DAYS = 14;
const SOONEST_MIN_LEAD_DAYS = 2;

export function toIsoDateParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [year, month, day] = iso.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function addDaysIso(iso: string, offsetDays: number): string {
  const parts = parseIsoParts(iso);
  if (!parts) return iso;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + offsetDays));
  return toIsoDateParts(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoParts(fromIso);
  const b = parseIsoParts(toIso);
  if (!a || !b) return 0;
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

export function getWeekdayFromIso(iso: string): number {
  const parts = parseIsoParts(iso);
  if (!parts) return 0;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

export function formatCalendarDateFull(iso: string): string {
  const parts = parseIsoParts(iso);
  if (!parts) return iso;
  const weekday = WEEKDAYS_LONG[getWeekdayFromIso(iso)];
  const monthName = CALENDAR_MONTH_NAMES[parts.month - 1];
  return `${weekday}, ${monthName} ${parts.day}, ${parts.year}`;
}

export function formatCalendarDateShort(iso: string): string {
  const parts = parseIsoParts(iso);
  if (!parts) return iso;
  const monthShort = CALENDAR_MONTH_NAMES[parts.month - 1].slice(0, 3);
  return `${monthShort} ${parts.day}, ${parts.year}`;
}

export function getHolidayNameForIso(iso: string): string | null {
  const parts = parseIsoParts(iso);
  if (!parts) return null;
  const key = `${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  return PHILIPPINE_PUBLIC_HOLIDAYS[key] ?? null;
}

export function getManilaTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value ?? '2026';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function resolveIdealMatch(
  weekday: number,
  daysFromToday: number,
  holidayName: string | null,
  preference: PublicCalendarPreference,
): { isIdealPick: boolean; label: string | null } {
  const isWeekend = weekday === 0 || weekday === 6;
  const isFriday = weekday === 5;
  const isCalmWeekday = weekday >= 2 && weekday <= 4;

  if (preference === 'soonest') {
    if (daysFromToday >= SOONEST_MIN_LEAD_DAYS && daysFromToday <= 21 && !holidayName) {
      return {
        isIdealPick: true,
        label: isWeekend ? 'Soonest Weekend' : 'Soonest Open',
      };
    }
    return { isIdealPick: false, label: null };
  }

  if (daysFromToday < COMFORTABLE_PLANNING_LEAD_DAYS || holidayName) {
    return { isIdealPick: false, label: null };
  }

  if (preference === 'weekend') {
    if (isWeekend) {
      return {
        isIdealPick: true,
        label: weekday === 6 ? 'Prime Saturday' : 'Prime Sunday',
      };
    }
    return { isIdealPick: false, label: null };
  }

  if (preference === 'weekday') {
    if (isFriday) return { isIdealPick: true, label: 'Prime Friday' };
    if (isCalmWeekday) return { isIdealPick: true, label: 'Calm Midweek' };
    return { isIdealPick: false, label: null };
  }

  // Default "best": prime weekends & Fridays with comfortable lead time and zero competing requests
  if (weekday === 6) return { isIdealPick: true, label: 'Prime Saturday' };
  if (weekday === 0) return { isIdealPick: true, label: 'Prime Sunday' };
  if (isFriday) return { isIdealPick: true, label: 'Prime Friday' };
  return { isIdealPick: false, label: null };
}

export function evaluatePublicCalendarDay(
  iso: string,
  options: {
    todayIso: string;
    bookedDates: ReadonlySet<string>;
    unavailableDates?: ReadonlySet<string>;
    pendingDates: ReadonlySet<string>;
    inquiredDates: ReadonlySet<string>;
    preference?: PublicCalendarPreference;
  },
): PublicCalendarDayInsight {
  const parts = parseIsoParts(iso);
  const day = parts?.day ?? 1;
  const weekday = getWeekdayFromIso(iso);
  const isWeekend = weekday === 0 || weekday === 6;
  const isMonday = weekday === 1;
  const isToday = iso === options.todayIso;
  const daysFromToday = diffDaysIso(options.todayIso, iso);
  const holidayName = getHolidayNameForIso(iso);
  const preference = options.preference ?? 'best';

  if (daysFromToday < 0) {
    return {
      iso,
      day,
      weekday,
      status: 'past',
      isToday: false,
      isMonday,
      isWeekend,
      isIdealPick: false,
      idealBadgeLabel: null,
      holidayName,
      daysFromToday,
      statusLabel: 'Past Date',
      shortStatusLabel: 'Past',
      guidance: 'This date has already passed. Choose today or an upcoming open date.',
    };
  }

  if (options.bookedDates.has(iso)) {
    return {
      iso,
      day,
      weekday,
      status: 'booked',
      isToday,
      isMonday,
      isWeekend,
      isIdealPick: false,
      idealBadgeLabel: null,
      holidayName,
      daysFromToday,
      statusLabel: 'Booked · Unavailable',
      shortStatusLabel: 'Booked',
      guidance:
        'Already reserved for an exclusive full-day celebration. Zion hosts one event per day—explore the closest open dates below.',
    };
  }

  if (options.unavailableDates?.has(iso)) {
    return {
      iso,
      day,
      weekday,
      status: 'unavailable',
      isToday,
      isMonday,
      isWeekend,
      isIdealPick: false,
      idealBadgeLabel: null,
      holidayName,
      daysFromToday,
      statusLabel: 'Admin Hold · Unavailable',
      shortStatusLabel: 'Admin Hold',
      guidance:
        'Unavailable due to scheduled venue maintenance or an administrative hold. Please choose an open date.',
    };
  }

  if (holidayName) {
    return {
      iso,
      day,
      weekday,
      status: 'holiday',
      isToday,
      isMonday,
      isWeekend,
      isIdealPick: false,
      idealBadgeLabel: null,
      holidayName,
      daysFromToday,
      statusLabel: 'Holiday · Unavailable',
      shortStatusLabel: 'Holiday',
      guidance: `Unavailable due to ${holidayName} (Philippine public/special holiday). Explore the closest open dates below.`,
    };
  }

  const hasPendingBooking = options.pendingDates.has(iso);
  const hasActiveInquiry = options.inquiredDates.has(iso);
  if (hasPendingBooking || hasActiveInquiry) {
    const contextNote = hasPendingBooking
      ? 'A reservation request is currently under admin review for this date.'
      : 'Another client is actively inquiring about this date.';
    return {
      iso,
      day,
      weekday,
      status: 'pending',
      isToday,
      isMonday,
      isWeekend,
      isIdealPick: false,
      idealBadgeLabel: null,
      holidayName,
      daysFromToday,
      statusLabel: hasPendingBooking
        ? 'Pending Review · Open to Inquire'
        : 'Inquired · High Demand',
      shortStatusLabel: hasPendingBooking ? 'Pending' : 'Inquired',
      guidance: `${contextNote} Until a booking is confirmed, you may still inquire or choose a completely open date nearby.`,
    };
  }

  const ideal = resolveIdealMatch(weekday, daysFromToday, holidayName, preference);

  let guidance: string;
  if (daysFromToday === 0) {
    guidance =
      'Open on today’s schedule. For same-day or short-notice events, message our coordinators directly to confirm preparation time.';
  } else if (daysFromToday < COMFORTABLE_PLANNING_LEAD_DAYS) {
    guidance =
      'Completely open on Zion’s calendar with no competing requests. Since this date is less than two weeks away, coordinate early for catering and styling lead time.';
  } else if (weekday === 6 || weekday === 0) {
    guidance = `An ideal ${WEEKDAYS_LONG[weekday]} date with comfortable planning time and zero competing inquiries—perfect for Weddings, Debuts, and grand family celebrations.`;
  } else if (weekday === 5) {
    guidance =
      'A prime Friday opening with ample planning lead time and no competing holds—wonderful for evening receptions, Debuts, and holiday gatherings.';
  } else if (isMonday) {
    guidance =
      'Completely open for private events with relaxed scheduling (note: on-site ocular tours are closed on Mondays for venue maintenance).';
  } else {
    guidance =
      'Completely open midweek date with calm venue availability, smooth guest travel, and eligibility for Zion’s weekday Intimate Wedding package.';
  }

  return {
    iso,
    day,
    weekday,
    status: 'available',
    isToday,
    isMonday,
    isWeekend,
    isIdealPick: ideal.isIdealPick,
    idealBadgeLabel: ideal.label,
    holidayName,
    daysFromToday,
    statusLabel: ideal.isIdealPick ? `Ideal Pick · ${ideal.label}` : 'Available · Open',
    shortStatusLabel: ideal.isIdealPick ? 'Ideal Pick' : 'Available',
    guidance,
  };
}

export function buildPublicCalendarMonth(
  snapshot: PublicCalendarSnapshot,
  preference: PublicCalendarPreference = 'best',
): PublicCalendarMonthSummary {
  const bookedSet = new Set(snapshot.bookedDates);
  const unavailableSet = new Set(snapshot.unavailableDates ?? []);
  const pendingSet = new Set(snapshot.pendingDates);
  const inquiredSet = new Set(snapshot.inquiredDates);

  const totalDays = new Date(Date.UTC(snapshot.year, snapshot.month, 0)).getUTCDate();
  const leadingBlanks = new Date(Date.UTC(snapshot.year, snapshot.month - 1, 1)).getUTCDay();

  const days: PublicCalendarDayInsight[] = [];
  let openCount = 0;
  let idealCount = 0;
  let pendingCount = 0;
  let bookedCount = 0;
  let unavailableCount = 0;
  let holidayCount = 0;

  for (let day = 1; day <= totalDays; day += 1) {
    const iso = toIsoDateParts(snapshot.year, snapshot.month, day);
    const insight = evaluatePublicCalendarDay(iso, {
      todayIso: snapshot.todayIso,
      bookedDates: bookedSet,
      unavailableDates: unavailableSet,
      pendingDates: pendingSet,
      inquiredDates: inquiredSet,
      preference,
    });
    days.push(insight);

    if (insight.status === 'available') {
      openCount += 1;
      if (insight.isIdealPick) idealCount += 1;
    } else if (insight.status === 'pending') {
      pendingCount += 1;
    } else if (insight.status === 'booked') {
      bookedCount += 1;
    } else if (insight.status === 'unavailable') {
      unavailableCount += 1;
    } else if (insight.status === 'holiday') {
      holidayCount += 1;
    }
  }

  return {
    year: snapshot.year,
    month: snapshot.month,
    monthName: CALENDAR_MONTH_NAMES[snapshot.month - 1] ?? 'Month',
    leadingBlanks,
    days,
    openCount,
    idealCount,
    pendingCount,
    bookedCount,
    unavailableCount,
    holidayCount,
  };
}

function buildRecommendedItem(insight: PublicCalendarDayInsight): RecommendedCalendarDate {
  const weekdayShort = CALENDAR_WEEKDAYS_SHORT[insight.weekday];
  let tag = insight.idealBadgeLabel ?? 'Open Date';
  let reason = 'Completely open with no competing inquiries';

  if (insight.holidayName) {
    tag = 'Holiday Open';
    reason = `${insight.holidayName} · Open on Zion’s schedule`;
  } else if (insight.daysFromToday < COMFORTABLE_PLANNING_LEAD_DAYS) {
    tag = 'Soonest Open';
    reason =
      insight.daysFromToday <= 1
        ? 'Available right away · confirm prep lead time'
        : `In ${insight.daysFromToday} days · open & clear`;
  } else if (insight.weekday === 6 || insight.weekday === 0) {
    tag = insight.weekday === 6 ? 'Prime Saturday' : 'Prime Sunday';
    reason = 'Prime weekend celebration date · zero holds';
  } else if (insight.weekday === 5) {
    tag = 'Prime Friday';
    reason = 'Ideal for evening receptions · clear schedule';
  } else {
    tag = 'Calm Midweek';
    reason = 'Relaxed weekday slot · Intimate Wedding friendly';
  }

  return {
    iso: insight.iso,
    weekdayShort,
    readableShort: formatCalendarDateShort(insight.iso),
    readableFull: formatCalendarDateFull(insight.iso),
    tag,
    reason,
  };
}

/**
 * Recommends up to `limit` best available dates for the client's chosen preference,
 * prioritizing dates in the viewed month and looking ahead up to 60 days if needed.
 */
export function pickRecommendedDates(
  snapshot: PublicCalendarSnapshot,
  preference: PublicCalendarPreference,
  limit = 4,
): RecommendedCalendarDate[] {
  const bookedSet = new Set(snapshot.bookedDates);
  const unavailableSet = new Set(snapshot.unavailableDates ?? []);
  const pendingSet = new Set(snapshot.pendingDates);
  const inquiredSet = new Set(snapshot.inquiredDates);

  const monthStartIso = toIsoDateParts(snapshot.year, snapshot.month, 1);
  const searchStartIso = monthStartIso > snapshot.todayIso ? monthStartIso : snapshot.todayIso;

  const exactMatches: PublicCalendarDayInsight[] = [];
  const fallbackMatches: PublicCalendarDayInsight[] = [];

  for (let offset = 0; offset <= 60; offset += 1) {
    const iso = addDaysIso(searchStartIso, offset);
    const insight = evaluatePublicCalendarDay(iso, {
      todayIso: snapshot.todayIso,
      bookedDates: bookedSet,
      unavailableDates: unavailableSet,
      pendingDates: pendingSet,
      inquiredDates: inquiredSet,
      preference,
    });

    if (insight.status !== 'available') continue;

    const matchesFilter =
      preference === 'weekend'
        ? insight.isWeekend
        : preference === 'weekday'
          ? !insight.isWeekend && !insight.isMonday
          : preference === 'soonest'
            ? insight.daysFromToday >= SOONEST_MIN_LEAD_DAYS
            : insight.isIdealPick;

    if (matchesFilter && insight.isIdealPick) {
      exactMatches.push(insight);
    } else if (matchesFilter && !insight.holidayName && insight.daysFromToday >= 2) {
      fallbackMatches.push(insight);
    }

    if (exactMatches.length >= limit) break;
  }

  const chosen = [...exactMatches, ...fallbackMatches].slice(0, limit);
  if (chosen.length > 0) {
    return chosen.map(buildRecommendedItem);
  }

  // Final safety fallback: any completely available date within 60 days
  const anyOpen: PublicCalendarDayInsight[] = [];
  for (let offset = 1; offset <= 60 && anyOpen.length < limit; offset += 1) {
    const iso = addDaysIso(searchStartIso, offset);
    const insight = evaluatePublicCalendarDay(iso, {
      todayIso: snapshot.todayIso,
      bookedDates: bookedSet,
      unavailableDates: unavailableSet,
      pendingDates: pendingSet,
      inquiredDates: inquiredSet,
      preference,
    });
    if (insight.status === 'available') anyOpen.push(insight);
  }
  return anyOpen.map(buildRecommendedItem);
}

/**
 * Finds the nearest completely open (`available`) dates around a target date
 * when a visitor selects a booked or pending date.
 */
export function findNearestOpenDates(
  targetIso: string,
  snapshot: PublicCalendarSnapshot,
  limit = 3,
): RecommendedCalendarDate[] {
  if (!parseIsoParts(targetIso)) return [];
  const bookedSet = new Set(snapshot.bookedDates);
  const unavailableSet = new Set(snapshot.unavailableDates ?? []);
  const pendingSet = new Set(snapshot.pendingDates);
  const inquiredSet = new Set(snapshot.inquiredDates);

  const matches: PublicCalendarDayInsight[] = [];
  for (let offset = 1; offset <= 45 && matches.length < limit; offset += 1) {
    for (const sign of [1, -1]) {
      if (matches.length >= limit) break;
      const candidateIso = addDaysIso(targetIso, offset * sign);
      if (candidateIso < snapshot.todayIso) continue;
      const insight = evaluatePublicCalendarDay(candidateIso, {
        todayIso: snapshot.todayIso,
        bookedDates: bookedSet,
        unavailableDates: unavailableSet,
        pendingDates: pendingSet,
        inquiredDates: inquiredSet,
        preference: 'best',
      });
      if (insight.status === 'available') {
        matches.push(insight);
      }
    }
  }

  return matches.map(buildRecommendedItem);
}
