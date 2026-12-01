import { BRAND } from '@/config/brand';
import {
  calculateOfficialPackageQuote,
  findOfficialPackageByName,
  formatPhp,
  type OfficialPackageDefinition,
} from '@/config/official-packages';
import { validateFacebookAccount, validateFullName } from '@/lib/booking/booking-helpers';
import { VENUE_ONLY_CART_ELECTRICITY_FEE } from '@/lib/booking/package-recommendations';
import { conversationSummary, type ReceptionistConversation } from './conversation';
import {
  buildBookingAutoFillHref,
  evaluateConciergeDate,
  formatReadableIsoDate,
} from './concierge-enhancements';
import { extractFirstName } from './format-reply';
import {
  CONCIERGE_EVENT_OPTIONS,
  getConciergePackageOptions,
  getManilaDateParts,
  isValidInquiryEmail,
  isValidInquiryPhone,
  normalizeConciergeEventType,
  normalizeConciergePackage,
} from './inquiry-flow';
import type { ChatReply, ChatReplyWidget, GuidedBookingStepKey } from './types';

import { OCULAR_SUNDAY_SLOTS, OCULAR_WEEKDAY_SLOTS } from '@/lib/ocular-visit-schedule';

export const DIRECT_BOOKING_PAYMENT_METHODS = [
  'Bank Transfer',
  'GCash',
  'Cash at Venue',
  'Card / Check',
] as const;

export const SITE_VISIT_WEEKDAY_SLOTS = OCULAR_WEEKDAY_SLOTS;

export const SITE_VISIT_SUNDAY_SLOTS = OCULAR_SUNDAY_SLOTS;

export const DEFAULT_SITE_VISIT_TOUR_LABEL =
  'All Zion Settings (Selah Hall, Garden Hall & Pool Area)';

/**
 * Detects when a client explicitly wants BOTH to inquire about an event AND
 * arrange/schedule a site visit first.
 */
export function isInquiryWithSiteVisitIntent(question: string): boolean {
  const q = question.trim();
  if (!q) return false;
  const mentionsInquiry =
    /\b(inquir\w*|mag-?inquire|event\s+inquir\w*|inquire\s+(?:about|for|an|my))\b/i.test(q);
  const mentionsSiteVisit =
    /\b(site\s*visit|ocular(?:\s+visit)?|venue\s+(?:tour|visit|viewing)|visit\s+(?:the\s+)?(?:venue|place|zion)|tour\s+(?:the\s+)?(?:venue|zion)|see\s+the\s+(?:venue|place))\b/i.test(
      q,
    );
  const refusesInquiry =
    /\b(don'?t\s+want\s+(?:yet\s+)?to\s+inquir\w*|do\s+not\s+want\s+(?:yet\s+)?to\s+inquir\w*|without\s+(?:an\s+|filling\s+(?:up\s+|out\s+)?(?:the\s+)?)?inquir\w*|not\s+(?:yet\s+)?inquir\w*|no\s+inquir\w*|just\s+(?:want\s+to\s+)?(?:arrange|book|schedule|have)\s+(?:a\s+)?(?:site\s*visit|ocular)|site\s*visit\s+only|only\s+(?:a\s+)?(?:site\s*visit|ocular))\b/i.test(
      q,
    );

  return mentionsInquiry && mentionsSiteVisit && !refusesInquiry;
}

/**
 * Detects when a client wants to arrange/book a standalone site visit directly
 * WITHOUT needing to fill out the event inquiry form.
 */
export function isStandaloneSiteVisitIntent(question: string): boolean {
  const q = question.trim();
  if (!q) return false;
  if (isInquiryWithSiteVisitIntent(q)) return false;

  // Exclude pure informational visiting-hours or directions questions
  const isPureInfoQuestion =
    /^(?:what\s+are\s+your\s+visiting\s+hours|when\s+are\s+you\s+open|are\s+you\s+open|where\s+are\s+you\s+located|directions?\s+to)/i.test(
      q,
    ) && !/\b(arrange|schedule|book|set|reserve)\b/i.test(q);
  if (isPureInfoQuestion) return false;

  return /\b((?:want|like|love|need|can\s+i|could\s+i|please|help\s+me)\s+(?:to\s+)?(?:just\s+)?(?:arrange|schedule|book|set(?:\s+up)?|have|conduct|do)\s+(?:a\s+|an\s+|my\s+)?(?:site\s*visit|ocular(?:\s+visit)?|venue\s+(?:tour|visit|viewing))|(?:arrange|schedule|book)\s+(?:a\s+|an\s+|my\s+)?(?:site\s*visit|ocular(?:\s+visit)?|venue\s+(?:tour|visit|viewing))|(?:site\s*visit|ocular(?:\s+visit)?)\s+(?:only|form|please|booking|appointment)|just\s+(?:a\s+)?(?:site\s*visit|ocular)|visit\s+(?:zion|the\s+venue)\s+(?:first|only|without\s+inquir\w*)|mag-?ocular|pa-?schedule\s+(?:ng\s+)?(?:site\s*visit|ocular))\b/i.test(
    q,
  );
}

/**
 * Detects when a client explicitly wants to book/reserve an event directly inside Zeni.
 * Excludes informational "how do I book?" queries, policy/fee questions, site-visit bookings,
 * cancel/reschedule requests, and legacy inline HH:MM time-window orchestration tests.
 */
export function isDirectBookingIntent(question: string): boolean {
  const q = question.trim();
  if (!q) return false;

  // Never hijack site visits, inquiries, cancel/reschedule, policies, or "how do I book?" guides
  if (isStandaloneSiteVisitIntent(q) || isInquiryWithSiteVisitIntent(q)) return false;
  if (
    /\b(site\s*visit|ocular|venue\s+tour|cancel\w*|reschedul\w*|rebook\w*|how\s+(?:do|can)\s+(?:i|we)\s+book|how\s+to\s+book|booking\s+process|how\s+booking\s+works|booking\s+fee|reservation\s+fee|policy|policies|terms|refund|deposit)\b/i.test(
      q,
    )
  ) {
    return false;
  }

  // Preserve the legacy signed operational booking contract when a message contains an explicit HH:MM time window
  if (/\b\d{1,2}:\d{2}\s*(?:to|-|–)\s*\d{1,2}:\d{2}\b/i.test(q)) {
    return false;
  }

  return /\b((?:i\s+)?(?:want|would\s+like|like|'d\s+like|need|ready)\s+to\s+(?:directly\s+)?(?:book|reserve)\b|book\s+(?:an?\s+|my\s+|our\s+)?(?:event|wedding|debut|birthday|christening|gender\s*reveal|christmas\s*party|venue|date|zion\s+(?:classic|premium|ultimate|essential|prestige)|intimate\s+wedding|starry\s+night)|(?:direct(?:ly)?\s+book|book\s+directly|book\s+(?:it\s+)?(?:right\s+)?here|book\s+now|reserve\s+(?:my|our|a|the)\s+(?:event|wedding|debut|birthday|venue|date)|mag-?book|pa-?book))\b/i.test(
    q,
  );
}

export function getPreviousDirectBookingStep(
  currentStep: GuidedBookingStepKey,
): GuidedBookingStepKey | null {
  switch (currentStep) {
    case 'package':
      return 'event';
    case 'guests':
      return 'package';
    case 'date':
      return 'guests';
    case 'confirm':
      return 'date';
    default:
      return null;
  }
}

export function getNextSequentialDirectBookingStep(
  currentStep: GuidedBookingStepKey,
): GuidedBookingStepKey {
  switch (currentStep) {
    case 'event':
      return 'package';
    case 'package':
      return 'guests';
    case 'guests':
      return 'date';
    case 'date':
      return 'confirm';
    case 'confirm':
      return 'confirm';
  }
}

export function nextMissingDirectBookingStep(
  state: ReceptionistConversation,
): GuidedBookingStepKey {
  if (!state.booking.eventType.trim()) return 'event';
  if (!state.booking.packageName.trim()) return 'package';
  if (!state.booking.guests || state.booking.guests <= 0) return 'guests';
  if (!state.booking.dates[0] || !/^\d{4}-\d{2}-\d{2}$/.test(state.booking.dates[0])) {
    return 'date';
  }
  return 'confirm';
}

export interface DirectBookingPricing {
  pkg: OfficialPackageDefinition | null;
  venue: string;
  isVenueOnly?: boolean;
  isPeakRate?: boolean;
  venueCartCount?: number;
  venueCartFee?: number;
  estimatedTotal: number;
  estimatedTotalLabel: string;
  downpaymentPercent: number;
  downpaymentAmount: number;
  downpaymentLabel: string;
  remainingBalance: number;
  remainingBalanceLabel: string;
  excessSummary?: string;
  scheduleWarning?: string;
}

export function computeDirectBookingPricing(
  eventType: string,
  packageName: string,
  guests: number,
  targetDateIso: string,
  venueCartCount = 0,
): DirectBookingPricing {
  const isVenueOnly = eventType.trim().toLowerCase() === 'venue only';
  const pkg = findOfficialPackageByName(isVenueOnly ? 'Venue Only' : packageName, eventType);

  if (!pkg) {
    // Custom Proposal fallback estimate (coordinator confirms exact quote)
    const depositEstimate = 20000;
    return {
      pkg: null,
      venue: 'Selah Hall & Garden Hall (To be finalized)',
      isVenueOnly: false,
      isPeakRate: false,
      venueCartCount: 0,
      venueCartFee: 0,
      estimatedTotal: 0,
      estimatedTotalLabel: 'Custom Quotation',
      downpaymentPercent: 0,
      downpaymentAmount: depositEstimate,
      downpaymentLabel: `${formatPhp(depositEstimate)} Reservation Fee`,
      remainingBalance: 0,
      remainingBalanceLabel: 'Finalized with Coordinator',
    };
  }

  const quote = calculateOfficialPackageQuote(pkg, guests, targetDateIso);
  const safeCartCount =
    pkg.categorySlug === 'venue-only'
      ? Math.max(0, Math.min(20, Math.round(venueCartCount || 0)))
      : 0;
  const venueCartFee = safeCartCount * VENUE_ONLY_CART_ELECTRICITY_FEE;
  const totalWithCarts = quote.estimatedTotal + venueCartFee;
  const downpaymentPercent =
    pkg.downpaymentPercent || (pkg.categorySlug === 'venue-only' ? 50 : 20);
  const downpaymentAmount = Math.round((totalWithCarts * downpaymentPercent) / 100);
  const remainingBalance = Math.max(0, totalWithCarts - downpaymentAmount);

  let scheduleWarning: string | undefined;
  if (pkg.id === 'wedding-intimate' && /^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)) {
    const [y, m, d] = targetDateIso.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    if (weekday === 0 || weekday === 5 || weekday === 6) {
      scheduleWarning =
        'Intimate Wedding is exclusively available Mondays to Thursdays. Consider choosing a Mon–Thu date or switching to Zion Classic for Fri–Sun dates.';
    }
  } else if (pkg.peakPrice && quote.isPeakRate) {
    scheduleWarning = 'Peak Season rate applied (February, June, or December).';
  }

  const excessParts = [`${quote.tierLabel} (${formatPhp(quote.basePrice)})`];
  if (quote.excessGuests > 0) {
    excessParts.push(`${quote.excessGuests} excess pax × ${formatPhp(quote.excessPaxFee)}`);
  }
  if (safeCartCount > 0) {
    excessParts.push(
      `${safeCartCount} outside cart${safeCartCount === 1 ? '' : 's'} × ${formatPhp(VENUE_ONLY_CART_ELECTRICITY_FEE)}`,
    );
  }
  const excessSummary = excessParts.join(' + ');

  return {
    pkg,
    venue: pkg.venueAccessSummary.split('.')[0] || 'Selah Hall & Main Garden',
    isVenueOnly: pkg.categorySlug === 'venue-only',
    isPeakRate: quote.isPeakRate,
    venueCartCount: safeCartCount,
    venueCartFee,
    estimatedTotal: totalWithCarts,
    estimatedTotalLabel: formatPhp(totalWithCarts),
    downpaymentPercent,
    downpaymentAmount,
    downpaymentLabel: `${formatPhp(downpaymentAmount)} (${downpaymentPercent}%)`,
    remainingBalance,
    remainingBalanceLabel: formatPhp(remainingBalance),
    excessSummary,
    scheduleWarning,
  };
}

export function buildBookingJourneyReply(
  state: ReceptionistConversation,
  options: {
    now?: Date;
    confirmedBookedDates?: ReadonlySet<string>;
    activeInquiryDates?: ReadonlySet<string>;
    messageOverride?: string;
  } = {},
): ChatReply {
  state.flags.directBookingMode = true;
  state.flags.directBookingFinalized = false;
  state.flags.directBookingStep = 'event';
  const today = getManilaDateParts(options.now ?? new Date());
  const firstName = extractFirstName(state.client.name);
  const greetingName = firstName ? `, ${firstName}` : '';
  const initialEventType = state.booking.eventType
    ? normalizeConciergeEventType(state.booking.eventType)
    : undefined;

  return {
    kind: 'booking',
    message:
      options.messageOverride ??
      (initialEventType === 'Venue Only'
        ? `Complete your Venue Only reservation details below${greetingName}.`
        : `Complete your event booking details below${greetingName}.`),
    sources: [],
    suggestions: [],
    actions: [],
    widget: {
      type: 'booking_journey',
      initialEventType,
      initialPackageTier: state.booking.packageName || undefined,
      initialGuests: state.booking.guests ?? undefined,
      initialDate: state.booking.dates[0] || undefined,
      initialName: state.client.name || undefined,
      initialEmail: state.client.email || undefined,
      initialPhone: state.client.phone || undefined,
      initialFacebook: state.client.facebookAccount || undefined,
      initialNotes: state.booking.specialRequests || undefined,
      todayIso: today.iso,
      confirmedBookedDates: [...(options.confirmedBookedDates ?? [])],
      activeInquiryDates: [...(options.activeInquiryDates ?? [])],
    },
    context: conversationSummary(state),
  };
}

export function buildDirectBookingStepReply(
  state: ReceptionistConversation,
  step: GuidedBookingStepKey,
  options: {
    now?: Date;
    confirmedBookedDates?: ReadonlySet<string>;
    activeInquiryDates?: ReadonlySet<string>;
    messageOverride?: string;
  } = {},
): ChatReply {
  state.flags.directBookingMode = true;
  state.flags.directBookingFinalized = false;
  state.flags.directBookingStep = step;
  const firstName = extractFirstName(state.client.name);
  const greetingName = firstName ? `, ${firstName}` : '';

  if (step === 'event') {
    return {
      kind: 'booking',
      message:
        options.messageOverride ?? `Choose the type of event you are booking${greetingName}.`,
      sources: [],
      suggestions: [],
      actions: [],
      widget: {
        type: 'event_selector',
        firstName: firstName || 'there',
        flowMode: 'direct_booking',
        selectedEvent: state.booking.eventType || undefined,
        canGoBack: false,
        options: CONCIERGE_EVENT_OPTIONS.map((item) => ({
          id: item.id,
          label: item.label,
          tagline: item.tagline,
        })),
      },
      context: conversationSummary(state),
    };
  }

  const eventLabel = normalizeConciergeEventType(state.booking.eventType || 'Wedding');

  if (step === 'package') {
    const packages = getConciergePackageOptions(eventLabel);
    return {
      kind: 'booking',
      message:
        options.messageOverride ??
        `Select your preferred ${eventLabel} package below${greetingName}.`,
      sources: [],
      suggestions: [],
      actions: [],
      widget: {
        type: 'package_selector',
        firstName: firstName || 'there',
        flowMode: 'direct_booking',
        eventType: eventLabel,
        selectedPackage: state.booking.packageName || undefined,
        showComparison: false,
        canGoBack: true,
        packages,
      },
      context: conversationSummary(state),
    };
  }

  const packageLabel = normalizeConciergePackage(
    state.booking.packageName || 'Zion Classic',
    eventLabel,
  );

  if (step === 'guests') {
    return {
      kind: 'booking',
      message:
        options.messageOverride ??
        `How many guests are you expecting for ${packageLabel}${greetingName}?`,
      sources: [],
      suggestions: [],
      actions: [],
      widget: {
        type: 'guest_selector',
        firstName: firstName || 'there',
        flowMode: 'direct_booking',
        eventType: eventLabel,
        packageName: packageLabel,
        selectedGuests: state.booking.guests ?? undefined,
        canGoBack: true,
        presets: [30, 50, 70, 100, 120, 150],
      },
      context: conversationSummary(state),
    };
  }

  if (step === 'date') {
    const now = options.now ?? new Date();
    const targetIso = state.booking.dates[0];
    let initialYear = now.getFullYear();
    let initialMonth = now.getMonth();
    if (targetIso && /^\d{4}-\d{2}-\d{2}$/.test(targetIso)) {
      const [y, m] = targetIso.split('-').map(Number);
      initialYear = y;
      initialMonth = m - 1;
    }

    return {
      kind: 'booking',
      message: options.messageOverride ?? `Select your preferred event date below${greetingName}.`,
      sources: [],
      suggestions: [],
      actions: [],
      widget: {
        type: 'calendar',
        initialYear,
        initialMonth,
        selectedDate: targetIso || undefined,
        highlightedDate: targetIso || undefined,
        mode: 'select_booking_date',
        canGoBack: true,
        promptToInquire: false,
        confirmedBookedDates: [...(options.confirmedBookedDates ?? [])],
        activeInquiryDates: [...(options.activeInquiryDates ?? [])],
      },
      context: conversationSummary(state),
    };
  }

  // Step 5: Direct Booking Review & Confirmation Form
  const targetDate = state.booking.dates[0] ?? '';
  const guests = state.booking.guests ?? 100;
  const pricing = computeDirectBookingPricing(eventLabel, packageLabel, guests, targetDate);

  const widget: ChatReplyWidget = {
    type: 'direct_booking_form',
    eventType: eventLabel,
    packageName: packageLabel,
    guests,
    targetDate,
    targetDateReadable: formatReadableIsoDate(targetDate),
    venueAccess: pricing.venue,
    estimatedTotal: pricing.estimatedTotal,
    estimatedTotalLabel: pricing.estimatedTotalLabel,
    downpaymentPercent: pricing.downpaymentPercent,
    downpaymentAmount: pricing.downpaymentAmount,
    downpaymentLabel: pricing.downpaymentLabel,
    remainingBalanceLabel: pricing.remainingBalanceLabel,
    excessSummary: pricing.excessSummary,
    scheduleWarning: pricing.scheduleWarning,
    initialName: state.client.name || undefined,
    initialEmail: state.client.email || undefined,
    initialPhone: state.client.phone || undefined,
    initialPaymentMethod: state.flags.directBookingPaymentMethod || 'Bank Transfer',
    initialNotes: state.booking.specialRequests || undefined,
    canGoBack: true,
  };

  return {
    kind: 'booking',
    message:
      options.messageOverride ??
      `Complete your booking details below to reserve your date${greetingName}.`,
    sources: [],
    suggestions: [],
    actions: [],
    widget,
    context: conversationSummary(state),
  };
}

export function buildDirectBookingConfirmationReply(
  state: ReceptionistConversation,
  options: {
    bookingReference: string;
    inquiryReference?: string;
    venue: string;
    eventTheme?: string;
    isVenueOnly?: boolean;
    isPeakRate?: boolean;
    venueCartCount?: number;
    addOns?: string[];
    estimatedTotalLabel: string;
    downpaymentLabel: string;
    remainingBalanceLabel: string;
    paymentMethod: string;
    paymentModeLabel?: string;
    paymentSenderName?: string;
    paymentReferenceNumber?: string;
    proofFileName?: string;
    proofUrl?: string;
    notes?: string;
    savedToBookingSystem: boolean;
    emailSent: boolean;
    emailQueued?: boolean;
  },
): ChatReply {
  const firstName = extractFirstName(state.client.name) || 'Valued Guest';
  const eventType = normalizeConciergeEventType(state.booking.eventType);
  const packageName = normalizeConciergePackage(state.booking.packageName, eventType);
  const targetDate = state.booking.dates[0] ?? '';
  const targetDateReadable = formatReadableIsoDate(targetDate);

  state.booking.bookingReference = options.bookingReference;
  state.booking.status = 'pending_payment';
  state.flags.directBookingMode = false;
  state.flags.directBookingFinalized = true;
  state.flags.directBookingStep = null;
  state.flags.directBookingReference = options.bookingReference;
  state.flags.directBookingPaymentMethod = options.paymentMethod;
  state.flags.revisitingSteps = false;
  state.awaiting = null;

  const summary = conversationSummary(state);
  const bookingAutoFillHref = buildBookingAutoFillHref({
    ...summary,
    ticketNumber: options.bookingReference,
    eventType,
    packageName,
  });

  const message = `Thank you, ${firstName}. Your booking request for ${eventType} (${packageName}) on ${targetDateReadable} has been submitted under ${options.bookingReference}.`;

  return {
    kind: 'booking',
    message,
    sources: [],
    suggestions: [],
    actions: [],
    links: [
      {
        label: 'Open Zion Map',
        href: BRAND.maps.directionsUrl,
        emphasis: 'primary',
        external: true,
      },
    ],
    widget: {
      type: 'booking_confirmation',
      bookingReference: options.bookingReference,
      inquiryReference: options.inquiryReference,
      fullName: state.client.name,
      firstName,
      email: state.client.email,
      phone: state.client.phone,
      facebookAccount: state.client.facebookAccount || undefined,
      eventType,
      eventTheme: options.eventTheme,
      isVenueOnly: options.isVenueOnly,
      isPeakRate: options.isPeakRate,
      venueCartCount: options.venueCartCount,
      addOns: options.addOns,
      packageName,
      venue: options.venue,
      guests: state.booking.guests ?? 0,
      targetDate,
      targetDateReadable,
      estimatedTotalLabel: options.estimatedTotalLabel,
      downpaymentLabel: options.downpaymentLabel,
      remainingBalanceLabel: options.remainingBalanceLabel,
      paymentMethod: options.paymentMethod,
      paymentModeLabel: options.paymentModeLabel,
      paymentSenderName: options.paymentSenderName,
      paymentReferenceNumber: options.paymentReferenceNumber,
      proofFileName: options.proofFileName,
      proofUrl: options.proofUrl,
      notes: options.notes,
      savedToBookingSystem: options.savedToBookingSystem,
      emailSent: options.emailSent,
      emailQueued: Boolean(options.emailQueued),
      bookingAutoFillHref,
    },
    context: summary,
    flowCompleted: true,
  };
}

export function buildSiteVisitFormReply(
  state: ReceptionistConversation,
  options: {
    purpose: 'visit_only' | 'visit_and_inquiry';
    now?: Date;
    confirmedBookedDates?: ReadonlySet<string>;
    activeInquiryDates?: ReadonlySet<string>;
    messageOverride?: string;
    canGoBack?: boolean;
  },
): ChatReply {
  const now = options.now ?? new Date();
  const today = getManilaDateParts(now);
  const firstName = extractFirstName(state.client.name);
  const isMondayToday = today.weekday === 1;
  const isAfterHoursToday = today.hour >= 18;
  const bookedToday = Boolean(options.confirmedBookedDates?.has(today.iso));
  const todayEval = evaluateConciergeDate(today.iso, options.confirmedBookedDates);
  const canVisitToday =
    !isMondayToday &&
    !isAfterHoursToday &&
    !bookedToday &&
    todayEval.indicator !== 'holiday' &&
    todayEval.indicator !== 'admin_unavailable';

  let todayClosedReason: string | undefined;
  if (isMondayToday) {
    todayClosedReason = 'Closed Mondays. Please choose another date.';
  } else if (isAfterHoursToday) {
    todayClosedReason = 'Viewing hours for today have ended. Please choose another date.';
  } else if (bookedToday) {
    todayClosedReason = 'Today is unavailable for viewing. Please choose another date.';
  } else if (todayEval.indicator === 'holiday' || todayEval.indicator === 'admin_unavailable') {
    todayClosedReason = `Today is unavailable (${todayEval.label}).`;
  }

  // Always default to today's current Manila date so the visitor can review or edit freely
  const defaultDate = state.flags.siteVisitDate || today.iso;

  const defaultMessage =
    options.purpose === 'visit_and_inquiry'
      ? `Let’s schedule your ocular visit first${firstName ? `, ${firstName}` : ''}, then continue to your inquiry.`
      : `Choose your preferred ocular visit date and time below${firstName ? `, ${firstName}` : ''}.`;

  return {
    kind: 'discovery',
    message: options.messageOverride ?? defaultMessage,
    sources: [],
    suggestions: [],
    actions: [],
    widget: {
      type: 'site_visit_form',
      purpose: options.purpose,
      initialName: state.client.name || undefined,
      initialEmail: state.client.email || undefined,
      initialPhone: state.client.phone || undefined,
      initialFacebook: state.client.facebookAccount || undefined,
      initialDate: defaultDate,
      initialTimeSlot: state.flags.siteVisitTimeSlot || undefined,
      initialPhotoUrl: state.flags.siteVisitPhotoUrl || undefined,
      initialPhotoFileName: state.flags.siteVisitPhotoFileName || undefined,
      todayIso: today.iso,
      todayReadable: today.readable,
      canVisitToday,
      todayClosedReason,
      confirmedBookedDates: [...(options.confirmedBookedDates ?? [])],
      activeInquiryDates: [...(options.activeInquiryDates ?? [])],
      canGoBack: Boolean(options.canGoBack),
    },
    context: conversationSummary(state),
  };
}

export interface ParsedSiteVisitSubmission {
  name: string;
  email: string;
  phone: string;
  facebookAccount: string;
  date: string;
  timeSlot: string;
  spaces: string;
  notes: string;
  visitorPhotoFileName: string;
  visitorPhotoUrl: string;
  purpose: 'visit_only' | 'visit_and_inquiry';
}

function sanitizeSafeVisitorPhotoUrl(raw: unknown): string {
  const value = String(raw ?? '')
    .trim()
    .slice(0, 400);
  if (!value) return '';
  if (value.startsWith('/uploads/visitor-photos/')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

export function validateSiteVisitSubmission(
  raw: Record<string, unknown>,
  now: Date,
  confirmedBookedDates?: ReadonlySet<string>,
  activeInquiryDates?: ReadonlySet<string>,
): { ok: true; data: ParsedSiteVisitSubmission } | { ok: false; error: string } {
  const name = String(raw.name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100);
  const email = String(raw.email ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 254);
  const phone = String(raw.phone ?? '')
    .trim()
    .slice(0, 30);
  const facebookAccount = String(raw.facebookAccount ?? '')
    .trim()
    .slice(0, 180);
  const date = String(raw.date ?? '').trim();
  const timeSlot = String(raw.timeSlot ?? '')
    .trim()
    .slice(0, 40);
  const spaces = DEFAULT_SITE_VISIT_TOUR_LABEL;
  const notes = String(raw.notes ?? '')
    .trim()
    .slice(0, 300);
  const visitorPhotoFileName = String(raw.visitorPhotoFileName ?? '')
    .trim()
    .slice(0, 160);
  const visitorPhotoUrl = sanitizeSafeVisitorPhotoUrl(raw.visitorPhotoUrl);
  const purpose = raw.purpose === 'visit_and_inquiry' ? 'visit_and_inquiry' : 'visit_only';

  const strictParity = raw.strictBookingParity === true;
  if (strictParity) {
    const nameErr = validateFullName(name);
    if (nameErr) return { ok: false, error: nameErr };
  } else if (name.length < 2) {
    return { ok: false, error: 'Please enter your full name to schedule your ocular visit.' };
  }
  if (!isValidInquiryEmail(email)) {
    return { ok: false, error: 'Please enter a valid active email address.' };
  }
  if (!isValidInquiryPhone(phone)) {
    return {
      ok: false,
      error: 'Please enter a valid active mobile number (for example, 0917 123 4567).',
    };
  }
  if (strictParity) {
    const fbErr = validateFacebookAccount(facebookAccount);
    if (fbErr) return { ok: false, error: fbErr };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: 'Please select a valid ocular visit date.' };
  }

  const today = getManilaDateParts(now);
  if (date < today.iso) {
    return { ok: false, error: 'Please select today or a future date for your ocular visit.' };
  }

  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  if (weekday === 1) {
    return {
      ok: false,
      error: 'Closed Mondays. Please choose a Tuesday to Sunday date.',
    };
  }
  if (date === today.iso && today.hour >= 18) {
    return {
      ok: false,
      error: 'Viewing hours for today have ended. Please choose another date.',
    };
  }

  const evalDate = evaluateConciergeDate(date, confirmedBookedDates, activeInquiryDates);
  if (
    evalDate.indicator === 'booked' ||
    evalDate.indicator === 'holiday' ||
    evalDate.indicator === 'admin_unavailable'
  ) {
    return {
      ok: false,
      error: `${evalDate.readable} is unavailable (${evalDate.label}). Please choose another date.`,
    };
  }

  const allowedSlots: readonly string[] =
    weekday === 0 ? SITE_VISIT_SUNDAY_SLOTS : SITE_VISIT_WEEKDAY_SLOTS;
  if (!timeSlot || !allowedSlots.includes(timeSlot)) {
    return {
      ok: false,
      error:
        weekday === 0
          ? 'Please choose a Sunday viewing time (2:00 PM to 5:00 PM).'
          : 'Please choose a Tuesday–Saturday viewing time (10:00 AM to 5:00 PM).',
    };
  }
  const resolvedSlot = timeSlot;

  return {
    ok: true,
    data: {
      name,
      email,
      phone,
      facebookAccount,
      date,
      timeSlot: resolvedSlot,
      spaces: spaces || 'All Spaces',
      notes,
      visitorPhotoFileName: visitorPhotoUrl ? visitorPhotoFileName : '',
      visitorPhotoUrl,
      purpose,
    },
  };
}

export function buildSiteVisitSummaryReply(
  state: ReceptionistConversation,
  options: {
    visitReference: string;
    purpose: 'visit_only' | 'visit_and_inquiry';
    dateIso: string;
    timeSlot: string;
    spacesToTour: string;
    notes?: string;
    visitorPhotoFileName?: string;
    visitorPhotoUrl?: string;
    todayIso?: string;
    confirmedBookedDates?: readonly string[];
    savedToRegistry: boolean;
    emailSent?: boolean;
    emailQueued?: boolean;
  },
): ChatReply {
  const firstName = extractFirstName(state.client.name) || 'Valued Guest';
  const [y, m, d] = options.dateIso.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  const visitingHours =
    weekday === 0 ? 'Sunday, 2:00 PM – 6:00 PM' : 'Tuesday – Saturday, 10:00 AM – 6:00 PM';
  const visitDateReadable = formatReadableIsoDate(options.dateIso);

  state.flags.siteVisitStatus = 'scheduled';
  state.flags.siteVisitDate = options.dateIso;
  state.flags.siteVisitTimeSlot = options.timeSlot;
  state.flags.siteVisitSpaces = options.spacesToTour;
  state.flags.siteVisitReference = options.visitReference;
  if (options.visitorPhotoUrl !== undefined) {
    state.flags.siteVisitPhotoUrl = options.visitorPhotoUrl;
  }
  if (options.visitorPhotoFileName !== undefined) {
    state.flags.siteVisitPhotoFileName = options.visitorPhotoFileName;
  }

  const message =
    options.purpose === 'visit_only'
      ? `Your ocular visit is scheduled, ${firstName} — ${visitDateReadable} at ${options.timeSlot} (${options.visitReference}).`
      : `Your ocular visit for ${visitDateReadable} at ${options.timeSlot} is recorded (${options.visitReference}).`;

  return {
    kind: 'answer',
    message,
    sources: [],
    suggestions: [],
    actions: [],
    links: [
      {
        label: 'Open Zion Map',
        href: BRAND.maps.directionsUrl,
        emphasis: 'primary',
        external: true,
      },
    ],
    widget: {
      type: 'site_visit_summary',
      visitReference: options.visitReference,
      purpose: options.purpose,
      fullName: state.client.name,
      firstName,
      email: state.client.email,
      phone: state.client.phone,
      facebookAccount: state.client.facebookAccount || undefined,
      visitDate: options.dateIso,
      visitDateReadable,
      timeSlot: options.timeSlot,
      visitingHours,
      spacesToTour: options.spacesToTour || DEFAULT_SITE_VISIT_TOUR_LABEL,
      notes: options.notes,
      visitorPhotoUrl: options.visitorPhotoUrl || state.flags.siteVisitPhotoUrl || undefined,
      visitorPhotoFileName:
        options.visitorPhotoFileName || state.flags.siteVisitPhotoFileName || undefined,
      todayIso: options.todayIso,
      confirmedBookedDates: options.confirmedBookedDates ? [...options.confirmedBookedDates] : [],
      savedToRegistry: options.savedToRegistry,
      emailSent: options.emailSent,
      emailQueued: options.emailQueued,
    },
    context: conversationSummary(state),
    flowCompleted: true,
  };
}
