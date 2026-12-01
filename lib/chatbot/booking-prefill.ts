import { CONVERSATION_LIFETIME_MS, isConversationExpired } from './conversation';
import type { ConversationSummary } from './types';

export const CONCIERGE_BOOKING_PREFILL_KEY = 'zion:concierge-booking-prefill:v1';
export const CONCIERGE_BOOKING_PREFILL_EVENT = 'zion:booking-prefill-updated';

export interface ConciergeBookingPrefill {
  fullName?: string;
  email?: string;
  phone?: string;
  eventType?: string;
  packageTier?: string;
  guestCount?: number;
  eventDate?: string;
  ticketNumber?: string;
  startedAt?: string;
  expiresAt: string;
  updatedAt: string;
}

const SUPPORTED_COUNTRY_CODES = ['+971', '+63', '+44', '+61', '+65', '+81', '+1'] as const;

export function parsePhoneIntoBookingFields(rawPhone: string): {
  countryCode: string;
  phoneNumber: string;
} {
  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return { countryCode: '+63', phoneNumber: '' };
  }

  const compact = trimmed.replace(/[\s()-]/g, '');

  if (compact.startsWith('+')) {
    for (const code of SUPPORTED_COUNTRY_CODES) {
      if (compact.startsWith(code)) {
        return {
          countryCode: code,
          phoneNumber: compact.slice(code.length).replace(/\D/g, ''),
        };
      }
    }
  }

  const digits = compact.replace(/\D/g, '');
  if (digits.startsWith('63') && digits.length >= 12) {
    return {
      countryCode: '+63',
      phoneNumber: digits.slice(2, 12),
    };
  }
  if (digits.startsWith('09') && digits.length >= 11) {
    return {
      countryCode: '+63',
      phoneNumber: digits.slice(1, 11),
    };
  }
  return {
    countryCode: '+63',
    phoneNumber: digits.replace(/^0+/, '').slice(0, 10),
  };
}

function extractFirstIsoDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const candidate = raw.split(',')[0]?.trim() ?? '';
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : undefined;
}

/**
 * Extracts primary client & event details captured by Zeni (works identically whether n8n
 * is online or in local fallback mode) so `/booking` can pre-fill them automatically.
 */
export function extractBookingPrefillFromContext(
  context?: ConversationSummary | null,
  now = new Date(),
): ConciergeBookingPrefill | null {
  if (!context) return null;
  if (isConversationExpired({ startedAt: context.startedAt, expiresAt: context.expiresAt }, now)) {
    return null;
  }

  const fullName = context.name?.trim() || undefined;
  const email =
    context.email?.trim().toLowerCase() ||
    (context.contact?.includes('@') ? context.contact.trim().toLowerCase() : undefined);
  const phone =
    context.phone?.trim() ||
    (context.contact && !context.contact.includes('@') ? context.contact.trim() : undefined);
  const eventType = context.eventType?.trim() || undefined;
  const packageTier = context.packageName?.trim() || undefined;
  const guestCount =
    typeof context.guests === 'number' &&
    Number.isFinite(context.guests) &&
    context.guests >= 10 &&
    context.guests <= 500
      ? Math.round(context.guests)
      : undefined;
  const eventDate = extractFirstIsoDate(context.date);
  const ticketNumber = context.ticketNumber?.trim() || undefined;

  if (!fullName && !email && !phone && !eventType && !packageTier && !guestCount && !eventDate) {
    return null;
  }

  return {
    ...(fullName ? { fullName } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(eventType ? { eventType } : {}),
    ...(packageTier ? { packageTier } : {}),
    ...(guestCount ? { guestCount } : {}),
    ...(eventDate ? { eventDate } : {}),
    ...(ticketNumber ? { ticketNumber } : {}),
    ...(context.startedAt ? { startedAt: context.startedAt } : {}),
    expiresAt:
      context.expiresAt || new Date(now.getTime() + CONVERSATION_LIFETIME_MS).toISOString(),
    updatedAt: now.toISOString(),
  };
}

export function readConciergeBookingPrefill(now = new Date()): ConciergeBookingPrefill | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONCIERGE_BOOKING_PREFILL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConciergeBookingPrefill>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      isConversationExpired({ startedAt: parsed.startedAt, expiresAt: parsed.expiresAt }, now)
    ) {
      window.localStorage.removeItem(CONCIERGE_BOOKING_PREFILL_KEY);
      return null;
    }
    if (!parsed.expiresAt) return null;
    return parsed as ConciergeBookingPrefill;
  } catch {
    return null;
  }
}

export function writeConciergeBookingPrefillFromContext(
  context?: ConversationSummary | null,
  now = new Date(),
): ConciergeBookingPrefill | null {
  if (typeof window === 'undefined') return null;
  const draft = extractBookingPrefillFromContext(context, now);
  try {
    if (!draft) {
      return null;
    }
    window.localStorage.setItem(CONCIERGE_BOOKING_PREFILL_KEY, JSON.stringify(draft));
    window.dispatchEvent(
      new CustomEvent<ConciergeBookingPrefill>(CONCIERGE_BOOKING_PREFILL_EVENT, { detail: draft }),
    );
    return draft;
  } catch {
    return draft;
  }
}

export function clearConciergeBookingPrefill(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONCIERGE_BOOKING_PREFILL_KEY);
    window.dispatchEvent(new CustomEvent<null>(CONCIERGE_BOOKING_PREFILL_EVENT, { detail: null }));
  } catch {
    // Ignore storage access errors cleanly.
  }
}
