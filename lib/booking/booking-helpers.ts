import {
  formatPaymentProofSize,
  isAllowedPaymentProofMimeType,
  PAYMENT_PROOF_MAX_BYTES,
} from '@/config/payment-channels';
import { OCULAR_SUNDAY_SLOTS, OCULAR_WEEKDAY_SLOTS } from '@/lib/ocular-visit-schedule';
import {
  getHolidayNameForIso,
  getManilaTodayIso,
  parseIsoParts,
  type LiveZionCalendarSets,
} from '@/lib/public-calendar';

export type ZionDateStatus = 'available' | 'inquired' | 'booked' | 'holiday' | 'unavailable';

export const DEFAULT_OCULAR_TOUR_LABEL = 'All Zion Settings (Selah Hall, Garden Hall & Pool Area)';

export const COUNTRY_CODES = [
  { value: '+63', label: 'Philippines (+63)' },
  { value: '+1', label: 'United States (+1)' },
  { value: '+44', label: 'United Kingdom (+44)' },
  { value: '+61', label: 'Australia (+61)' },
  { value: '+65', label: 'Singapore (+65)' },
  { value: '+81', label: 'Japan (+81)' },
  { value: '+971', label: 'UAE (+971)' },
] as const;

export interface CountryPhoneRule {
  readonly placeholder: string;
  readonly maxDigits: number;
  readonly groups: readonly number[];
  readonly stripLeadingZero: boolean;
  readonly pattern: RegExp;
  readonly errorMessage: string;
}

export const COUNTRY_PHONE_RULES: Record<string, CountryPhoneRule> = {
  '+63': {
    placeholder: '917 123 4567',
    maxDigits: 10,
    groups: [3, 3, 4],
    stripLeadingZero: true,
    pattern: /^9\d{9}$/,
    errorMessage:
      'Philippine mobile numbers must start with 9 and have 10 digits (e.g., 917 123 4567).',
  },
  '+1': {
    placeholder: '212 555 0198',
    maxDigits: 10,
    groups: [3, 3, 4],
    stripLeadingZero: false,
    pattern: /^[2-9]\d{9}$/,
    errorMessage: 'US numbers must start with 2–9 and have 10 digits (e.g., 212 555 0198).',
  },
  '+44': {
    placeholder: '7700 900123',
    maxDigits: 10,
    groups: [4, 6],
    stripLeadingZero: true,
    pattern: /^7\d{9}$/,
    errorMessage: 'UK mobile numbers must start with 7 and have 10 digits (e.g., 7700 900123).',
  },
  '+61': {
    placeholder: '412 345 678',
    maxDigits: 9,
    groups: [3, 3, 3],
    stripLeadingZero: true,
    pattern: /^4\d{8}$/,
    errorMessage:
      'Australian mobile numbers must start with 4 and have 9 digits (e.g., 412 345 678).',
  },
  '+65': {
    placeholder: '8123 4567',
    maxDigits: 8,
    groups: [4, 4],
    stripLeadingZero: false,
    pattern: /^[89]\d{7}$/,
    errorMessage:
      'Singapore mobile numbers must start with 8 or 9 and have 8 digits (e.g., 8123 4567).',
  },
  '+81': {
    placeholder: '90 1234 5678',
    maxDigits: 10,
    groups: [2, 4, 4],
    stripLeadingZero: true,
    pattern: /^[789]0\d{8}$/,
    errorMessage:
      'Japanese mobile numbers must start with 70, 80, or 90 and have 10 digits (e.g., 90 1234 5678).',
  },
  '+971': {
    placeholder: '50 123 4567',
    maxDigits: 9,
    groups: [2, 3, 4],
    stripLeadingZero: true,
    pattern: /^5\d{8}$/,
    errorMessage: 'UAE mobile numbers must start with 5 and have 9 digits (e.g., 50 123 4567).',
  },
};

export function getPhoneRule(countryCode: string): CountryPhoneRule {
  return COUNTRY_PHONE_RULES[countryCode] ?? COUNTRY_PHONE_RULES['+63'];
}

export function formatPhoneForCountry(countryCode: string, rawValue: string): string {
  const rule = getPhoneRule(countryCode);
  let digits = rawValue.replace(/\D/g, '');
  if (rule.stripLeadingZero && digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  digits = digits.slice(0, rule.maxDigits);

  const parts: string[] = [];
  let cursor = 0;
  for (const size of rule.groups) {
    if (cursor >= digits.length) break;
    parts.push(digits.slice(cursor, cursor + size));
    cursor += size;
  }
  if (cursor < digits.length) {
    parts.push(digits.slice(cursor));
  }
  return parts.join(' ');
}

export function validateFullName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Please enter the client’s full name.';
  }
  if (trimmed.length < 3) {
    return 'Full name must be at least 3 characters.';
  }
  if (!/^[a-zA-ZÀ-ÿ'’.\-\s]+$/.test(trimmed)) {
    return 'Full name can only contain letters, spaces, hyphens, or apostrophes.';
  }
  const wordParts = trimmed.split(/\s+/).filter((part) => /[a-zA-ZÀ-ÿ]/.test(part));
  if (wordParts.length < 2) {
    return 'Please enter both first and last name.';
  }
  return '';
}

export function validateEmail(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Please enter an official email address for your confirmation.';
  }
  if (trimmed.includes('..') || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed)) {
    return 'Please enter a valid email address (e.g., name@domain.com).';
  }
  return '';
}

export function validatePhone(countryCode: string, value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Please enter an active mobile number.';
  }
  if (!/^[0-9\s\-().]+$/.test(trimmed)) {
    return 'Mobile number can only contain digits, spaces, or hyphens.';
  }
  const rule = getPhoneRule(countryCode);
  let digits = trimmed.replace(/\D/g, '');
  if (rule.stripLeadingZero && digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  if (!rule.pattern.test(digits)) {
    return rule.errorMessage;
  }
  return '';
}

export function validateFacebookAccount(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Please enter your Facebook account name or profile link.';
  }
  if (trimmed.length < 3) {
    return 'Facebook account must be at least 3 characters.';
  }
  if (/^(?:https?:\/\/|www\.|m\.|facebook\.com|fb\.com)/i.test(trimmed)) {
    if (
      !/^(?:https?:\/\/)?(?:www\.|m\.)?(?:facebook\.com|fb\.com)\/[a-zA-Z0-9._?=&%-]{2,}\/?$/i.test(
        trimmed,
      )
    ) {
      return 'Enter a valid Facebook profile URL (e.g., facebook.com/yourname).';
    }
    return '';
  }
  if (!/[a-zA-Z0-9]{2,}/.test(trimmed)) {
    return 'Enter a valid Facebook account name, handle, or profile link.';
  }
  return '';
}

export function getTodayIso(): string {
  return getManilaTodayIso();
}

export function getManilaNowInfo(now: Date = new Date()): {
  todayIso: string;
  hour: number;
  weekday: number;
  canVisitToday: boolean;
  todayClosedReason?: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const y = Number(parts.find((p) => p.type === 'year')?.value ?? now.getFullYear());
  const m = Number(parts.find((p) => p.type === 'month')?.value ?? now.getMonth() + 1);
  const d = Number(parts.find((p) => p.type === 'day')?.value ?? now.getDate());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours());
  const todayIso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const weekday = new Date(y, m - 1, d).getDay();

  if (weekday === 1) {
    return {
      todayIso,
      hour,
      weekday,
      canVisitToday: false,
      todayClosedReason:
        'Zion Events Place is closed on Mondays for scheduled venue maintenance. Please pick a Tuesday to Sunday date.',
    };
  }
  if (hour >= 18) {
    return {
      todayIso,
      hour,
      weekday,
      canVisitToday: false,
      todayClosedReason:
        'Today’s viewing hours ended at 6:00 PM. Please select an upcoming Tuesday to Sunday date.',
    };
  }

  return { todayIso, hour, weekday, canVisitToday: true };
}

export function formatReadableDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Flexible / To be decided';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

export function generateBookingReference(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `ZION-${year}-${suffix}`;
}

export function generateOcularVisitReference(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `ZION-VST-${year}-${suffix}`;
}

export function generateInquiryTicketReference(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `ZION-TKT-${year}-${suffix}`;
}

export function getGuestScaleLabel(count: number): string {
  if (count <= 0) return 'Enter Headcount';
  if (count <= 50) return 'Intimate Gathering';
  if (count <= 100) return 'Classic Celebration';
  return 'Grand Reception';
}

export function resolveScheduleStatus(
  iso: string,
  liveCalendar?: LiveZionCalendarSets | null,
): ZionDateStatus {
  if (!parseIsoParts(iso)) return 'available';

  if (liveCalendar?.bookedDates.has(iso)) {
    return 'booked';
  }
  if (liveCalendar?.unavailableDates.has(iso)) {
    return 'unavailable';
  }
  if (getHolidayNameForIso(iso)) {
    return 'holiday';
  }
  if (liveCalendar?.pendingDates.has(iso) || liveCalendar?.inquiredDates.has(iso)) {
    return 'inquired';
  }
  return 'available';
}

export function resolveOcularVisitDateStatus(
  iso: string,
  liveCalendar?: LiveZionCalendarSets | null,
): ZionDateStatus {
  if (!parseIsoParts(iso)) return 'available';
  const [year, month, day] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (weekday === 1) {
    return 'unavailable';
  }
  return resolveScheduleStatus(iso, liveCalendar);
}

export interface OcularVisitDateEvaluation {
  ok: boolean;
  error?: string;
  isSunday: boolean;
  slots: readonly string[];
  hoursLabel: string;
  tourScopeLabel: string;
}

export function evaluateOcularVisitDate(
  iso: string,
  now: Date = new Date(),
  liveCalendar?: LiveZionCalendarSets | null,
): OcularVisitDateEvaluation {
  const manila = getManilaNowInfo(now);
  const defaultWeekdayHours = 'Tuesday to Saturday · 10:00 AM to 6:00 PM';
  const sundayHours = 'Sunday · 2:00 PM to 6:00 PM';

  if (!parseIsoParts(iso)) {
    return {
      ok: false,
      error: 'Please select your preferred ocular visit date.',
      isSunday: false,
      slots: OCULAR_WEEKDAY_SLOTS,
      hoursLabel: defaultWeekdayHours,
      tourScopeLabel: DEFAULT_OCULAR_TOUR_LABEL,
    };
  }

  if (iso < manila.todayIso) {
    return {
      ok: false,
      error: 'Please choose today or a future date for your ocular visit.',
      isSunday: false,
      slots: OCULAR_WEEKDAY_SLOTS,
      hoursLabel: defaultWeekdayHours,
      tourScopeLabel: DEFAULT_OCULAR_TOUR_LABEL,
    };
  }

  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const isSunday = weekday === 0;
  const slots = isSunday ? OCULAR_SUNDAY_SLOTS : OCULAR_WEEKDAY_SLOTS;
  const hoursLabel = isSunday ? sundayHours : defaultWeekdayHours;

  if (weekday === 1) {
    return {
      ok: false,
      error:
        'Zion Events Place is closed on Mondays for scheduled venue maintenance. Please pick a Tuesday to Sunday date.',
      isSunday: false,
      slots: OCULAR_WEEKDAY_SLOTS,
      hoursLabel: defaultWeekdayHours,
      tourScopeLabel: DEFAULT_OCULAR_TOUR_LABEL,
    };
  }

  if (iso === manila.todayIso && manila.hour >= 18) {
    return {
      ok: false,
      error:
        'Today’s viewing hours ended at 6:00 PM. Please select another Tuesday to Sunday date.',
      isSunday,
      slots,
      hoursLabel,
      tourScopeLabel: DEFAULT_OCULAR_TOUR_LABEL,
    };
  }

  const dateStatus = resolveOcularVisitDateStatus(iso, liveCalendar);
  if (dateStatus === 'booked' || dateStatus === 'holiday' || dateStatus === 'unavailable') {
    const holidayName = getHolidayNameForIso(iso);
    const reason =
      dateStatus === 'holiday' && holidayName
        ? `${formatReadableDate(iso)} is unavailable due to ${holidayName}. Please select an open date.`
        : `${formatReadableDate(iso)} is unavailable for an ocular visit. Please select an open date.`;
    return {
      ok: false,
      error: reason,
      isSunday,
      slots,
      hoursLabel,
      tourScopeLabel: DEFAULT_OCULAR_TOUR_LABEL,
    };
  }

  return {
    ok: true,
    isSunday,
    slots,
    hoursLabel,
    tourScopeLabel: DEFAULT_OCULAR_TOUR_LABEL,
  };
}

export function validateVisitorPhotoMeta(
  file: { type: string; size: number; name?: string } | null | undefined,
): string {
  if (!file) return '';
  if (!isAllowedPaymentProofMimeType(file.type)) {
    return 'Visitor identification photo must be a PNG, JPG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'The selected photo file appears to be empty.';
  }
  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
    return `Visitor identification photo must be 4 MB or smaller (selected: ${formatPaymentProofSize(file.size)}).`;
  }
  return '';
}
