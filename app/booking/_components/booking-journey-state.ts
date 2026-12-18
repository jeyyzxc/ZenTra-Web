import { findOfficialPackageByName } from '@/config/official-packages';
import {
  parsePhoneIntoBookingFields,
  type ConciergeBookingPrefill,
} from '@/lib/chatbot/booking-prefill';
import type { InquiryFlowFormState, OcularVisitFormState } from './BookingAlternateFlows';
import { formatPhoneForCountry, getManilaNowInfo, getTodayIso } from './bookingFormHelpers';

export interface JourneyFormState {
  eventType: string;
  eventTheme: string;
  packageTier: string;
  guestCount: number;
  eventDate: string;
  budgetRange: string;
  addOns: string[];
  venueCartCount: number;
  fullName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  facebookAccount: string;
  notes: string;
}

export type Step4Field = 'fullName' | 'email' | 'phoneNumber' | 'facebookAccount';

export const INITIAL_TOUCHED_STEP4: Record<Step4Field, boolean> = {
  fullName: false,
  email: false,
  phoneNumber: false,
  facebookAccount: false,
};

export const INITIAL_FORM_STATE: JourneyFormState = {
  eventType: '',
  eventTheme: '',
  packageTier: '',
  guestCount: 80,
  eventDate: '',
  budgetRange: '',
  addOns: [],
  venueCartCount: 0,
  fullName: '',
  email: '',
  countryCode: '+63',
  phoneNumber: '',
  facebookAccount: '',
  notes: '',
};

export function createInitialOcularFormState(
  base?: Partial<JourneyFormState>,
): OcularVisitFormState {
  const manila = getManilaNowInfo();
  return {
    visitTiming: 'today',
    visitDate: manila.todayIso,
    timeSlot: '',
    fullName: base?.fullName ?? '',
    email: base?.email ?? '',
    countryCode: base?.countryCode ?? '+63',
    phoneNumber: base?.phoneNumber ?? '',
    facebookAccount: base?.facebookAccount ?? '',
    notes: '',
    visitorPhotoFile: null,
    visitorPhotoName: '',
    visitorPhotoByteSize: 0,
    visitorPhotoPreviewUrl: '',
  };
}

export function createInitialInquiryFlowState(
  base?: Partial<JourneyFormState>,
): InquiryFlowFormState {
  return {
    fullName: base?.fullName ?? '',
    email: base?.email ?? '',
    countryCode: base?.countryCode ?? '+63',
    phoneNumber: base?.phoneNumber ?? '',
    facebookAccount: base?.facebookAccount ?? '',
    eventType: base?.eventType ?? '',
    packageName: base?.packageTier ?? '',
    guestCount: base?.guestCount ?? 80,
    eventDate: base?.eventDate ?? '',
    notes: '',
  };
}

export function normalizeBookingEventParam(raw: string | null): string {
  if (!raw) return '';
  const v = raw.trim().toLowerCase();
  if (v.includes('venue only') || v.includes('venue rental')) return 'Venue Only';
  if (v.includes('wedding') || v.includes('kasal')) return 'Wedding';
  if (v.includes('debut') || v.includes('18th')) return 'Debut';
  if (v.includes('birthday')) return 'Birthday';
  if (v.includes('christening') || v.includes('baptism')) return 'Christening';
  if (v.includes('christmas') || v.includes('corporate') || v.includes('holiday'))
    return 'Christmas Party';
  if (v.includes('gender')) return 'Gender Reveal';
  return '';
}

function normalizeBookingDateParam(raw: string | null | undefined, todayIso: string): string {
  if (!raw) return '';
  const candidate = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return '';
  return candidate >= todayIso ? candidate : '';
}

export function buildInitialBookingFormState(
  searchParams: Pick<URLSearchParams, 'get'>,
): JourneyFormState {
  const todayIso = getTodayIso();
  const mappedEvent = normalizeBookingEventParam(searchParams.get('eventType'));
  const rawPackage = searchParams.get('packageTier');
  const matchedPkg = rawPackage ? findOfficialPackageByName(rawPackage, mappedEvent) : undefined;
  const mappedPackage = matchedPkg?.shortName ?? '';
  const parsedGuests = Number(searchParams.get('guestCount'));
  const guestCount =
    Number.isFinite(parsedGuests) && parsedGuests >= 10 && parsedGuests <= 500
      ? parsedGuests
      : INITIAL_FORM_STATE.guestCount;
  const fullName = (searchParams.get('fullName') ?? '').trim().slice(0, 100);
  const email = (searchParams.get('email') ?? '').trim().toLowerCase().slice(0, 254);
  const rawPhone = (searchParams.get('phone') ?? '').trim();
  const parsedPhone = rawPhone
    ? parsePhoneIntoBookingFields(rawPhone)
    : { countryCode: INITIAL_FORM_STATE.countryCode, phoneNumber: '' };
  const formattedPhone = parsedPhone.phoneNumber
    ? formatPhoneForCountry(parsedPhone.countryCode, parsedPhone.phoneNumber)
    : '';
  const eventDate = normalizeBookingDateParam(searchParams.get('eventDate'), todayIso);

  return {
    ...INITIAL_FORM_STATE,
    eventType: mappedEvent,
    packageTier: mappedPackage || (mappedEvent === 'Venue Only' ? 'Venue Only' : ''),
    guestCount,
    eventDate,
    fullName,
    email,
    countryCode: parsedPhone.countryCode,
    phoneNumber: formattedPhone,
  };
}

export function mergeConciergePrefillIntoForm(
  prev: JourneyFormState,
  prefill: ConciergeBookingPrefill,
  todayIso: string,
): { next: JourneyFormState; changed: boolean } {
  const mappedEvent = !prev.eventType ? normalizeBookingEventParam(prefill.eventType ?? null) : '';
  const resolvedEvent = prev.eventType || mappedEvent;
  const matchedPkg =
    !prev.packageTier && prefill.packageTier
      ? findOfficialPackageByName(prefill.packageTier, resolvedEvent)
      : undefined;
  const mappedPackage =
    !prev.packageTier &&
    (matchedPkg?.shortName || (mappedEvent === 'Venue Only' ? 'Venue Only' : ''))
      ? matchedPkg?.shortName || 'Venue Only'
      : '';
  const mappedGuests =
    prev.guestCount === INITIAL_FORM_STATE.guestCount &&
    typeof prefill.guestCount === 'number' &&
    prefill.guestCount >= 10 &&
    prefill.guestCount <= 500
      ? prefill.guestCount
      : prev.guestCount;
  const mappedDate = !prev.eventDate ? normalizeBookingDateParam(prefill.eventDate, todayIso) : '';
  const mappedName =
    !prev.fullName.trim() && prefill.fullName ? prefill.fullName.trim().slice(0, 100) : '';
  const mappedEmail =
    !prev.email.trim() && prefill.email ? prefill.email.trim().toLowerCase().slice(0, 254) : '';
  const parsedPhone =
    !prev.phoneNumber.trim() && prefill.phone ? parsePhoneIntoBookingFields(prefill.phone) : null;
  const mappedPhone = parsedPhone?.phoneNumber
    ? formatPhoneForCountry(parsedPhone.countryCode, parsedPhone.phoneNumber)
    : '';

  const changed = Boolean(
    mappedEvent ||
    mappedPackage ||
    mappedGuests !== prev.guestCount ||
    mappedDate ||
    mappedName ||
    mappedEmail ||
    mappedPhone,
  );
  if (!changed) return { next: prev, changed: false };

  return {
    changed: true,
    next: {
      ...prev,
      ...(mappedEvent ? { eventType: mappedEvent } : {}),
      ...(mappedPackage ? { packageTier: mappedPackage } : {}),
      guestCount: mappedGuests,
      ...(mappedDate ? { eventDate: mappedDate } : {}),
      ...(mappedName ? { fullName: mappedName } : {}),
      ...(mappedEmail ? { email: mappedEmail } : {}),
      ...(mappedPhone && parsedPhone
        ? { countryCode: parsedPhone.countryCode, phoneNumber: mappedPhone }
        : {}),
    },
  };
}
