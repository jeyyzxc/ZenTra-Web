import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveOcularVisitDateStatus, resolveScheduleStatus } from './booking/booking-helpers';
import { evaluateConciergeDate } from './chatbot/concierge-enhancements';
import {
  buildPublicCalendarMonth,
  evaluatePublicCalendarDay,
  findNearestOpenDates,
  pickRecommendedDates,
  PUBLIC_CALENDAR_MAX_FUTURE_YEARS,
  toLiveZionCalendarSets,
  type PublicCalendarSnapshot,
} from './public-calendar';

function makeSnapshot(overrides: Partial<PublicCalendarSnapshot> = {}): PublicCalendarSnapshot {
  return {
    year: 2026,
    month: 12,
    todayIso: '2026-12-03',
    timezone: 'Asia/Manila',
    updatedAt: '2026-12-03T03:30:00.000Z',
    source: 'live',
    bookedDates: ['2026-12-19', '2026-12-26'],
    unavailableDates: ['2026-12-14'],
    pendingDates: ['2026-12-20'],
    inquiredDates: ['2026-12-18'],
    ...overrides,
  };
}

test('PUBLIC_CALENDAR_MAX_FUTURE_YEARS spans current year up to three years in the future', () => {
  assert.equal(PUBLIC_CALENDAR_MAX_FUTURE_YEARS, 3);
});

test('evaluatePublicCalendarDay applies exact live status precedence including admin blocks without synthetic bookings', () => {
  const bookedDates = new Set(['2026-12-19']);
  const unavailableDates = new Set(['2026-12-14']);
  const pendingDates = new Set(['2026-12-20']);
  const inquiredDates = new Set(['2026-12-18']);

  // Past date
  const past = evaluatePublicCalendarDay('2026-12-02', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
  });
  assert.equal(past.status, 'past');
  assert.equal(past.isIdealPick, false);

  // Live booked date
  const booked = evaluatePublicCalendarDay('2026-12-19', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
  });
  assert.equal(booked.status, 'booked');
  assert.equal(booked.isIdealPick, false);

  // Admin maintenance / management hold date
  const adminHold = evaluatePublicCalendarDay('2026-12-14', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
  });
  assert.equal(adminHold.status, 'unavailable');
  assert.equal(adminHold.isIdealPick, false);
  assert.match(adminHold.statusLabel, /Admin Hold/i);

  // Philippine public holiday -> consistent holiday status across all 3 calendars
  const christmas = evaluatePublicCalendarDay('2026-12-25', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
    preference: 'best',
  });
  assert.equal(christmas.status, 'holiday');
  assert.equal(christmas.holidayName, 'Christmas Day');
  assert.equal(christmas.isIdealPick, false);

  // Live pending booking request
  const pending = evaluatePublicCalendarDay('2026-12-20', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
  });
  assert.equal(pending.status, 'pending');
  assert.equal(pending.isIdealPick, false);
  assert.match(pending.statusLabel, /Pending Review/i);

  // Live active inquiry
  const inquired = evaluatePublicCalendarDay('2026-12-18', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
  });
  assert.equal(inquired.status, 'pending');
  assert.equal(inquired.isIdealPick, false);
  assert.match(inquired.statusLabel, /Inquired/i);

  // Completely open prime Sunday >= 14 days ahead -> Ideal Pick
  const openWeekend = evaluatePublicCalendarDay('2026-12-27', {
    todayIso: '2026-12-03',
    bookedDates,
    unavailableDates,
    pendingDates,
    inquiredDates,
    preference: 'best',
  });
  assert.equal(openWeekend.status, 'available');
  assert.equal(openWeekend.isIdealPick, true);
  assert.equal(openWeekend.idealBadgeLabel, 'Prime Sunday');
});

test('buildPublicCalendarMonth computes accurate live month totals including holidays and admin holds', () => {
  const snapshot = makeSnapshot();
  const summary = buildPublicCalendarMonth(snapshot, 'best');

  assert.equal(summary.monthName, 'December');
  assert.equal(summary.days.length, 31);
  assert.equal(summary.bookedCount, 2); // Dec 19, Dec 26
  assert.equal(summary.unavailableCount, 1); // Dec 14 admin hold
  assert.equal(summary.pendingCount, 2); // Dec 18 inquired, Dec 20 pending
  assert.equal(summary.holidayCount, 5); // Dec 8, 24, 25, 30, 31
  // Remaining future days: Dec 3..31 = 29 days minus 2 booked minus 1 unavailable minus 2 pending minus 5 holidays = 19 open
  assert.equal(summary.openCount, 19);
  assert.ok(summary.idealCount >= 1);
});

test('pickRecommendedDates respects Best, Weekend, Weekday, and Soonest preferences and skips holidays and admin holds', () => {
  const snapshot = makeSnapshot({
    bookedDates: ['2026-12-19'],
    unavailableDates: ['2026-12-14', '2026-12-15'],
    pendingDates: ['2026-12-20'],
    inquiredDates: [],
  });

  const weekends = pickRecommendedDates(snapshot, 'weekend', 3);
  assert.equal(weekends.length, 3);
  for (const item of weekends) {
    assert.ok(['Sat', 'Sun'].includes(item.weekdayShort));
    assert.notEqual(item.iso, '2026-12-19');
    assert.notEqual(item.iso, '2026-12-20');
  }

  const weekdays = pickRecommendedDates(snapshot, 'weekday', 3);
  assert.equal(weekdays.length, 3);
  for (const item of weekdays) {
    assert.ok(['Tue', 'Wed', 'Thu', 'Fri'].includes(item.weekdayShort));
    assert.notEqual(item.iso, '2026-12-14');
    assert.notEqual(item.iso, '2026-12-15');
    assert.notEqual(item.iso, '2026-12-24');
    assert.notEqual(item.iso, '2026-12-25');
    assert.notEqual(item.iso, '2026-12-30');
    assert.notEqual(item.iso, '2026-12-31');
  }

  const soonest = pickRecommendedDates(snapshot, 'soonest', 3);
  assert.equal(soonest.length, 3);
  assert.equal(soonest[0]?.iso, '2026-12-05');
});

test('findNearestOpenDates skips booked, admin-blocked, holiday, and pending dates and returns closest open dates', () => {
  const snapshot = makeSnapshot({
    bookedDates: ['2026-12-19'],
    unavailableDates: ['2026-12-17'],
    pendingDates: ['2026-12-20'],
    inquiredDates: ['2026-12-18'],
  });

  const alternatives = findNearestOpenDates('2026-12-19', snapshot, 3);
  assert.equal(alternatives.length, 3);
  const isos = alternatives.map((item) => item.iso);
  assert.ok(!isos.includes('2026-12-17'));
  assert.ok(!isos.includes('2026-12-18'));
  assert.ok(!isos.includes('2026-12-19'));
  assert.ok(!isos.includes('2026-12-20'));
  assert.deepEqual(isos, ['2026-12-21', '2026-12-22', '2026-12-16']);

  // Alternatives around Christmas Day skip Dec 24 and Dec 25 holidays
  const aroundChristmas = findNearestOpenDates('2026-12-25', snapshot, 2);
  assert.ok(
    !aroundChristmas.some((item) => item.iso === '2026-12-24' || item.iso === '2026-12-25'),
  );
});

test('Homepage Calendar, Zeni Chatbot Calendar, and Book Now Calendar match 100% on every day including admin holds', () => {
  const snapshot = makeSnapshot();
  const liveSets = toLiveZionCalendarSets(snapshot);
  const activeInquiryUnion = new Set<string>([...liveSets.pendingDates, ...liveSets.inquiredDates]);

  for (let day = 3; day <= 31; day += 1) {
    const iso = `2026-12-${String(day).padStart(2, '0')}`;
    const home = evaluatePublicCalendarDay(iso, {
      todayIso: snapshot.todayIso,
      bookedDates: liveSets.bookedDates,
      unavailableDates: liveSets.unavailableDates,
      pendingDates: liveSets.pendingDates,
      inquiredDates: liveSets.inquiredDates,
    });
    const chatbot = evaluateConciergeDate(
      iso,
      liveSets.bookedDates,
      activeInquiryUnion,
      liveSets.unavailableDates,
    );
    const bookNow = resolveScheduleStatus(iso, liveSets);

    const expectedChatbot =
      home.status === 'pending'
        ? 'inquired'
        : home.status === 'unavailable'
          ? 'admin_unavailable'
          : home.status;
    const expectedBookNow = home.status === 'pending' ? 'inquired' : home.status;

    assert.equal(
      chatbot.indicator,
      expectedChatbot,
      `Chatbot mismatch on ${iso}: expected ${expectedChatbot}, got ${chatbot.indicator}`,
    );
    assert.equal(
      bookNow,
      expectedBookNow,
      `Book Now mismatch on ${iso}: expected ${expectedBookNow}, got ${bookNow}`,
    );
  }

  // Ocular Visit mode blocks Mondays consistently while matching live booked/admin/holiday/inquired dates on Tue-Sun
  assert.equal(resolveOcularVisitDateStatus('2026-12-07', liveSets), 'unavailable');
  assert.equal(resolveOcularVisitDateStatus('2026-12-14', liveSets), 'unavailable');
  assert.equal(resolveOcularVisitDateStatus('2026-12-19', liveSets), 'booked');
  assert.equal(resolveOcularVisitDateStatus('2026-12-25', liveSets), 'holiday');
  assert.equal(resolveOcularVisitDateStatus('2026-12-20', liveSets), 'inquired');
  assert.equal(resolveOcularVisitDateStatus('2026-12-22', liveSets), 'available');
});

test('Empty live schedule reports zero synthetic booked, unavailable, or inquired dates across all three calendars', () => {
  const emptySets = toLiveZionCalendarSets({
    bookedDates: [],
    unavailableDates: [],
    pendingDates: [],
    inquiredDates: [],
  });

  for (const iso of ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-12', '2026-12-21']) {
    const home = evaluatePublicCalendarDay(iso, {
      todayIso: '2026-12-03',
      bookedDates: emptySets.bookedDates,
      unavailableDates: emptySets.unavailableDates,
      pendingDates: emptySets.pendingDates,
      inquiredDates: emptySets.inquiredDates,
    });
    const chatbot = evaluateConciergeDate(
      iso,
      emptySets.bookedDates,
      emptySets.inquiredDates,
      emptySets.unavailableDates,
    );
    const bookNow = resolveScheduleStatus(iso, emptySets);

    assert.equal(home.status, 'available', `Expected home available on ${iso}`);
    assert.equal(chatbot.indicator, 'available', `Expected chatbot available on ${iso}`);
    assert.equal(bookNow, 'available', `Expected bookNow available on ${iso}`);
  }
});
