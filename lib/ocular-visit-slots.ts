import 'server-only';

import { InquiryStatus, Prisma } from '@prisma/client';

import {
  getOcularSlotsForWeekday,
  getOcularWindowLabel,
  MAX_OCULAR_CLIENTS_PER_HOUR,
  OCULAR_SHARED_DURATION_MINUTES,
  type OcularDateSlotsResponse,
  type OcularTimeSlotAvailability,
} from '@/lib/ocular-visit-schedule';
import { prisma } from '@/lib/prisma';

const OCULAR_SOURCE_PAGES = ['booking_ocular_visit', 'zeni_site_visit'] as const;

export function buildOcularSlotAvailabilityList(
  isoDate: string,
  countsBySlot: ReadonlyMap<string, number>,
  now: Date = new Date(),
): OcularDateSlotsResponse {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const todayIso = `${parts.find((p) => p.type === 'year')?.value ?? '2026'}-${parts.find((p) => p.type === 'month')?.value ?? '01'}-${parts.find((p) => p.type === 'day')?.value ?? '01'}`;
  const currentHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');

  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return {
      date: isoDate,
      isClosed: true,
      closedReason: 'Please choose a valid ocular visit date.',
      hoursLabel: 'Tuesdays to Saturdays · 10:00 AM to 6:00 PM',
      maxClientsPerHour: MAX_OCULAR_CLIENTS_PER_HOUR,
      sharedDurationMinutes: OCULAR_SHARED_DURATION_MINUTES,
      slots: [],
      availableSlots: [],
      fullSlotCount: 0,
    };
  }

  const [y, m, d] = isoDate.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  const isSunday = weekday === 0;
  const hoursLabel = isSunday
    ? 'Sundays · 2:00 PM to 6:00 PM'
    : 'Tuesdays to Saturdays · 10:00 AM to 6:00 PM';

  if (isoDate < todayIso) {
    return {
      date: isoDate,
      isClosed: true,
      closedReason: 'Please select today or an upcoming open date for your ocular visit.',
      hoursLabel,
      maxClientsPerHour: MAX_OCULAR_CLIENTS_PER_HOUR,
      sharedDurationMinutes: OCULAR_SHARED_DURATION_MINUTES,
      slots: [],
      availableSlots: [],
      fullSlotCount: 0,
    };
  }

  if (weekday === 1) {
    return {
      date: isoDate,
      isClosed: true,
      closedReason:
        'Zion Events Place is closed on Mondays for venue maintenance. Please pick a Tuesday to Sunday date.',
      hoursLabel: 'Closed Mondays for venue maintenance',
      maxClientsPerHour: MAX_OCULAR_CLIENTS_PER_HOUR,
      sharedDurationMinutes: OCULAR_SHARED_DURATION_MINUTES,
      slots: [],
      availableSlots: [],
      fullSlotCount: 0,
    };
  }

  if (isoDate === todayIso && currentHour >= 18) {
    return {
      date: isoDate,
      isClosed: true,
      closedReason:
        'Today’s viewing hours ended at 6:00 PM. Please select an upcoming Tuesday to Sunday date.',
      hoursLabel,
      maxClientsPerHour: MAX_OCULAR_CLIENTS_PER_HOUR,
      sharedDurationMinutes: OCULAR_SHARED_DURATION_MINUTES,
      slots: [],
      availableSlots: [],
      fullSlotCount: 0,
    };
  }

  const baseSlots = getOcularSlotsForWeekday(weekday);
  const slots: OcularTimeSlotAvailability[] = baseSlots.map((slot) => {
    const bookedCount = countsBySlot.get(slot) ?? 0;
    const remainingSpots = Math.max(0, MAX_OCULAR_CLIENTS_PER_HOUR - bookedCount);
    const isFull = remainingSpots === 0;
    const isShared = bookedCount === 1;

    return {
      slot,
      windowLabel: getOcularWindowLabel(slot),
      bookedCount,
      maxClients: MAX_OCULAR_CLIENTS_PER_HOUR,
      remainingSpots,
      isShared,
      isFull,
      durationNote: isFull
        ? 'Fully booked (2/2 clients)'
        : isShared
          ? `1 client already scheduled · Shared ${OCULAR_SHARED_DURATION_MINUTES}-min slot left`
          : `Open · Up to ${MAX_OCULAR_CLIENTS_PER_HOUR} clients/hr (${OCULAR_SHARED_DURATION_MINUTES} mins each if shared)`,
    };
  });

  const availableSlots = slots.filter((item) => !item.isFull);
  const fullSlotCount = slots.length - availableSlots.length;

  return {
    date: isoDate,
    isClosed: false,
    hoursLabel,
    maxClientsPerHour: MAX_OCULAR_CLIENTS_PER_HOUR,
    sharedDurationMinutes: OCULAR_SHARED_DURATION_MINUTES,
    slots,
    availableSlots,
    fullSlotCount,
  };
}

export async function getOcularSlotCountsForDate(
  isoDate: string,
  db: Pick<Prisma.TransactionClient, 'inquiry'> | typeof prisma = prisma,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return counts;

  const dayStart = new Date(`${isoDate}T00:00:00+08:00`);
  const dayEnd = new Date(`${isoDate}T23:59:59.999+08:00`);

  const rows = await db.inquiry.findMany({
    where: {
      sourcePage: { in: [...OCULAR_SOURCE_PAGES] },
      status: { notIn: [InquiryStatus.CLOSED, InquiryStatus.SPAM] },
      requestedEventDate: { gte: dayStart, lte: dayEnd },
      preferredContactTime: { not: null },
    },
    select: { preferredContactTime: true },
  });

  for (const row of rows) {
    const slot = row.preferredContactTime?.trim();
    if (!slot) continue;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }

  return counts;
}

export async function getOcularVisitDateAvailability(
  isoDate: string,
  now: Date = new Date(),
): Promise<OcularDateSlotsResponse> {
  const counts = await getOcularSlotCountsForDate(isoDate);
  return buildOcularSlotAvailabilityList(isoDate, counts, now);
}

export async function checkOcularVisitSlotCapacity(
  input: {
    isoDate: string;
    timeSlot: string;
    now?: Date;
  },
  db: Pick<Prisma.TransactionClient, 'inquiry'> | typeof prisma = prisma,
): Promise<
  | {
      ok: true;
      existingCount: number;
      isSharedWithAnotherClient: boolean;
      slotInfo: OcularTimeSlotAvailability;
    }
  | { ok: false; status: number; reason: string }
> {
  const counts = await getOcularSlotCountsForDate(input.isoDate, db);
  const summary = buildOcularSlotAvailabilityList(input.isoDate, counts, input.now);

  if (summary.isClosed) {
    return {
      ok: false,
      status: 400,
      reason: summary.closedReason || 'Selected ocular visit date is unavailable.',
    };
  }

  const matched = summary.slots.find((item) => item.slot === input.timeSlot.trim());
  if (!matched) {
    return {
      ok: false,
      status: 400,
      reason: `Please pick one of the official viewing time choices for ${summary.hoursLabel}.`,
    };
  }

  if (matched.isFull) {
    return {
      ok: false,
      status: 409,
      reason: `${matched.slot} (${matched.windowLabel}) already has ${MAX_OCULAR_CLIENTS_PER_HOUR} scheduled visitors and is no longer available. Please pick another open time slot.`,
    };
  }

  return {
    ok: true,
    existingCount: matched.bookedCount,
    isSharedWithAnotherClient: matched.bookedCount === 1,
    slotInfo: matched,
  };
}
