import { BRAND } from '@/config/brand';
import {
  findOfficialPackageByName,
  formatOfficialPackagePriceTextPhp,
  formatPhp,
  formatPhpCode,
  getOfficialPackagesForBookingEvent,
  type OfficialPackageDefinition,
} from '@/config/official-packages';
import {
  conversationSummary,
  formatConciergeTicketNumber,
  type ReceptionistConversation,
} from './conversation';
import {
  buildBookingAutoFillHref,
  evaluateConciergeDate,
  findClosestAvailableDates,
  formatReadableIsoDate,
  parseRequestedMonthYear,
} from './concierge-enhancements';
import { extractFirstName } from './format-reply';
import {
  buildIntelligentPackageComparison,
  isInternalPackageComparisonQuery,
} from './package-comparison';
import type { ChatReply, ChatReplyWidget, GuidedInquiryStepKey } from './types';

export const CONCIERGE_EVENT_OPTIONS = [
  {
    id: 'Wedding',
    label: 'Wedding',
    tagline: 'Ceremony & reception',
  },
  {
    id: 'Debut',
    label: 'Debut',
    tagline: '18th birthday celebration',
  },
  {
    id: 'Birthday',
    label: 'Birthday Party',
    tagline: 'Milestone celebrations',
  },
  {
    id: 'Christening',
    label: 'Christening',
    tagline: 'Daytime family gathering',
  },
  {
    id: 'Gender Reveal',
    label: 'Gender Reveal',
    tagline: 'Curated reveal styling',
  },
  {
    id: 'Christmas Party',
    label: 'Christmas / Corporate',
    tagline: 'Holiday & gala events',
  },
  {
    id: 'Venue Only',
    label: 'Venue Only',
    tagline: 'Exclusive space rental',
  },
] as const;

export type ConciergePackageOption = {
  id: string;
  label: string;
  priceRange: string;
  compactPrice: string;
  compactMeta: string;
  guests: string;
  venueAccess: string;
  highlights: string[];
};

export function normalizeConciergeEventType(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (/venue only|venue rental/.test(lower)) return 'Venue Only';
  if (/wedding|kasal/.test(lower)) return 'Wedding';
  if (/debut|18th/.test(lower)) return 'Debut';
  if (/birthday/.test(lower)) return 'Birthday';
  if (/christen|baptis/.test(lower)) return 'Christening';
  if (/gender/.test(lower)) return 'Gender Reveal';
  if (/christmas|corporate|holiday party/.test(lower)) return 'Christmas Party';
  return raw.trim();
}

export function normalizeConciergePackage(raw: string, eventType?: string): string {
  const lower = raw.trim().toLowerCase();
  if (/custom/.test(lower)) return 'Custom Proposal';
  const matched = findOfficialPackageByName(raw, eventType);
  if (matched) return matched.shortName;
  return raw.trim();
}

function formatCompactPrice(pkg: OfficialPackageDefinition): string {
  const shortPeso = (val: number) =>
    val >= 1000 && val % 1000 === 0 ? `₱${Math.round(val / 1000)}k` : formatPhp(val);
  if (pkg.peakPrice) {
    return `${shortPeso(pkg.price)}–${shortPeso(pkg.peakPrice)}`;
  }
  const sorted = [...pkg.paxTiers].sort((a, b) => a.price - b.price);
  if (sorted.length <= 1) {
    return shortPeso(pkg.price);
  }
  return `${shortPeso(sorted[0].price)}–${shortPeso(sorted[sorted.length - 1].price)}`;
}

function formatCompactMeta(pkg: OfficialPackageDefinition): string {
  const paxMin = Math.min(...pkg.paxTiers.map((t) => t.pax));
  const paxMax = Math.max(...pkg.paxTiers.map((t) => t.pax));
  const paxPart = paxMin === paxMax ? `${paxMax} pax` : `${paxMin}–${paxMax} pax`;
  if (pkg.scheduleRestriction) return `${paxPart} · Mon–Thu`;
  if (pkg.peakPrice) return `Up to ${pkg.paxIncluded} pax · Space only`;
  if (pkg.badge) return `${paxPart} · ${pkg.badge}`;
  return paxPart;
}

export function getConciergePackageOptions(eventType: string): ConciergePackageOption[] {
  const normalized = normalizeConciergeEventType(eventType || 'Wedding');
  const official = getOfficialPackagesForBookingEvent(normalized, { includeVenueOnly: true });
  const options: ConciergePackageOption[] = official.map((pkg) => {
    const paxMin = Math.min(...pkg.paxTiers.map((t) => t.pax));
    const paxMax = Math.max(...pkg.paxTiers.map((t) => t.pax));
    const guestsLabel =
      paxMin === paxMax
        ? `${paxMax} pax (+${formatPhpCode(pkg.excessPaxFee)}/excess head)`
        : `${paxMin} to ${paxMax} pax (+${formatPhpCode(pkg.excessPaxFee)}/excess head)`;
    return {
      id: pkg.shortName,
      label: pkg.shortName,
      priceRange: formatOfficialPackagePriceTextPhp(pkg),
      compactPrice: formatCompactPrice(pkg),
      compactMeta: formatCompactMeta(pkg),
      guests: pkg.scheduleRestriction ? `${guestsLabel} · ${pkg.scheduleRestriction}` : guestsLabel,
      venueAccess: pkg.venueAccessSummary,
      highlights: [...pkg.highlights],
    };
  });

  options.push({
    id: 'Custom Proposal',
    label: 'Custom Proposal',
    priceRange: 'Tailored quotation',
    compactPrice: 'Custom',
    compactMeta: 'Tailored inclusions · Up to 200 pax',
    guests: 'Up to 200 guests',
    venueAccess: 'Customizable Selah Hall, Main Garden, and Poolside spaces',
    highlights: [
      'Personalized inclusions crafted directly with a Zion Events coordinator',
      'Flexible menu, styling upgrades, and add-on supplier integration',
    ],
  });

  return options;
}

export function buildPackageComparisonMessage(eventType: string, firstName?: string): string {
  const normalizedEvent = normalizeConciergeEventType(eventType || 'Wedding');
  const syntheticState = {
    client: { name: firstName ?? '' },
    booking: { eventType: normalizedEvent, guests: null },
    flags: { inquiryMode: true },
  } as unknown as ReceptionistConversation;
  return buildIntelligentPackageComparison(
    `compare all ${normalizedEvent} packages`,
    syntheticState,
    {
      inInquiryFlow: true,
    },
  ).message;
}

export function isValidInquiryEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidInquiryPhone(phone: string): boolean {
  const normalized = phone.replace(/[\s()-]/g, '');
  return /^(?:\+639\d{9}|09\d{9}|\+?\d{10,15})$/.test(normalized);
}

/**
 * Strict completeness gate: an inquiry is ONLY complete (and eligible to be stored in
 * Google Sheets and emailed) when all 7 required details are present and valid.
 */
export function isInquiryComplete(state: ReceptionistConversation): boolean {
  return Boolean(
    state.client.name.trim().length >= 2 &&
    isValidInquiryEmail(state.client.email) &&
    isValidInquiryPhone(state.client.phone) &&
    state.booking.eventType.trim().length > 0 &&
    state.booking.packageName.trim().length > 0 &&
    typeof state.booking.guests === 'number' &&
    state.booking.guests > 0 &&
    Boolean(state.booking.dates[0] && /^\d{4}-\d{2}-\d{2}$/.test(state.booking.dates[0])),
  );
}

export type GuidedInquiryStep = GuidedInquiryStepKey | 'complete';

export function nextMissingInquiryStep(state: ReceptionistConversation): GuidedInquiryStep {
  if (
    !state.client.name.trim() ||
    !isValidInquiryEmail(state.client.email) ||
    !isValidInquiryPhone(state.client.phone)
  ) {
    return 'profile';
  }
  if (!state.booking.eventType.trim()) return 'event';
  if (!state.booking.packageName.trim()) return 'package';
  if (!state.booking.guests || state.booking.guests <= 0) return 'guests';
  if (!state.booking.dates[0] || !/^\d{4}-\d{2}-\d{2}$/.test(state.booking.dates[0])) {
    return 'date';
  }
  return 'complete';
}

export function getPreviousInquiryStep(
  currentStep: GuidedInquiryStepKey,
): GuidedInquiryStepKey | null {
  switch (currentStep) {
    case 'event':
      return 'profile';
    case 'package':
      return 'event';
    case 'guests':
      return 'package';
    case 'date':
      return 'guests';
    default:
      return null;
  }
}

export function getNextSequentialInquiryStep(currentStep: GuidedInquiryStepKey): GuidedInquiryStep {
  switch (currentStep) {
    case 'profile':
      return 'event';
    case 'event':
      return 'package';
    case 'package':
      return 'guests';
    case 'guests':
      return 'date';
    case 'date':
      return 'complete';
  }
}

export function resetInquiryFormFields(state: ReceptionistConversation): void {
  state.client.name = '';
  state.client.email = '';
  state.client.phone = '';
  state.booking.eventType = '';
  state.booking.packageId = '';
  state.booking.packageName = '';
  state.booking.guests = null;
  state.booking.dates = [];
  state.booking.venue = '';
  state.booking.timePreference = '';
  state.flags.inquiryMode = true;
  state.flags.inquiryFinalized = false;
  state.flags.inquiryStep = 'profile';
  state.flags.revisitingSteps = false;
  state.flags.siteVisitStatus = null;
  state.flags.siteVisitPreference = null;
  state.flags.siteVisitDate = '';
  state.awaiting = null;
}

export function isFreshCleanInquiryFormIntent(question: string): boolean {
  const q = question.trim();
  return /\b((?:send|give|show|open)\s+(?:me\s+)?(?:a\s+)?(?:new|fresh|clean|blank)\b.{0,25}\b(?:inquir\w*|form)|(?:new|fresh|clean|blank)\s+(?:and\s+(?:clean|fresh)\s+)?inquir\w*\s*form|reset\s+(?:my\s+|the\s+)?inquir\w*(?:\s+form)?|start\s+(?:a\s+)?(?:brand\s+)?new\s+inquir\w*|start\s+over\s+fresh)\b/i.test(
    q,
  );
}

export function isReturnToFirstStepIntent(question: string): boolean {
  const q = question.trim();
  if (isFreshCleanInquiryFormIntent(q)) return true;
  return /\b((?:go|get|take\s+me|bring\s+me|return)\s+back\s+(?:to\s+|from\s+)?(?:the\s+)?(?:very\s+)?(?:start|beginning|first\s+step|step\s*(?:1|one))|back\s+to\s+(?:the\s+)?(?:very\s+)?(?:start|beginning|first\s+step|step\s*(?:1|one))|(?:can\s+(?:we|i)|let'?s|i\s+want\s+to|please)?\s*(?:start|begin|restart|redo)\s+(?:fresh|from\s+(?:the\s+)?(?:very\s+)?(?:beginning|start|first\s+step|step\s*(?:1|one))|over(?:\s+from\s+(?:the\s+)?(?:very\s+)?(?:start|beginning))?)|(?:no,?\s*)?from\s+the\s+(?:very\s+)?(?:first\s+step|beginning|start)|(?:send|give|show)\s+(?:me\s+)?(?:again\s+)?(?:the\s+)?inquir\w*\s+form(?:\s+again)?|open\s+(?:the\s+)?(?:first\s+step|step\s*(?:1|one))(?:\s+of\s+(?:the\s+)?inquir\w*)?|restart\s+(?:the\s+)?inquir\w*(?:\s+form|\s+process)?)\b/i.test(
    q,
  );
}

export function detectRequestedInquiryStepJump(
  question: string,
  currentStep: GuidedInquiryStepKey | null,
): GuidedInquiryStepKey | null {
  const q = question.trim().toLowerCase();
  if (
    /\b(?:back\s+to|go\s+to|return\s+to)\s+(?:the\s+)?(?:step\s*(?:1|one)|first\s+step|basic\s+info(?:rmation)?)\b/i.test(
      q,
    )
  ) {
    return 'profile';
  }
  if (
    /\b(?:back\s+to|go\s+to|return\s+to)\s+(?:the\s+)?(?:step\s*(?:2|two)|second\s+step|event\s+(?:type|selection))\b/i.test(
      q,
    )
  ) {
    return 'event';
  }
  if (
    /\b(?:back\s+to|go\s+to|return\s+to)\s+(?:the\s+)?(?:step\s*(?:3|three)|third\s+step|package\s+(?:selection|list|options))\b/i.test(
      q,
    )
  ) {
    return 'package';
  }
  if (
    /\b(?:back\s+to|go\s+to|return\s+to)\s+(?:the\s+)?(?:step\s*(?:4|four)|fourth\s+step|guest\s+(?:count|selection))\b/i.test(
      q,
    )
  ) {
    return 'guests';
  }
  if (
    /\b(?:back\s+to|go\s+to|return\s+to)\s+(?:the\s+)?(?:step\s*(?:5|five)|fifth\s+step|date\s+(?:selection|calendar))\b/i.test(
      q,
    )
  ) {
    return 'date';
  }
  if (/\b(previous\s+step|go\s+back(?:\s+one\s+step)?|back\s+one\s+step|last\s+step)\b/i.test(q)) {
    return currentStep ? getPreviousInquiryStep(currentStep) : 'profile';
  }
  return null;
}

export function isStartInquiryIntent(question: string): boolean {
  return /\b(want to inquire|like to inquire|start (?:my |an )?inquir|inquire now|i want to make an inquir|begin (?:my |an )?inquir|mag-?inquire|inquire about (?:an|my) event|yes,?\s*(?:let'?s\s+)?(?:start|proceed|inquire))\b/i.test(
    question.trim(),
  );
}

export function isPackageComparisonQuestion(question: string): boolean {
  return isInternalPackageComparisonQuery(question);
}

export function isCalendarOrDateInquiry(question: string): boolean {
  const q = question.toLowerCase();
  if (
    /\b(calendar|show (?:me )?(?:the )?dates|available dates|vacant dates|monthly schedule|check (?:the )?date|date availability|is .{0,25} available|available on|vacant on|open on|bakante)\b/i.test(
      q,
    )
  ) {
    return true;
  }
  return false;
}

export function parseSiteVisitDecision(question: string): 'yes' | 'no' | null {
  const q = question.trim().toLowerCase();
  if (
    /\b(no|nope|not\s+now|not\s+yet|maybe\s+later|just\s+inquir\w*|only\s+inquir\w*|inquir\w*\s+(?:only|first|for\s+now)|still\s+(?:hesitant|deciding|thinking)|can'?t\s+decide|skip|pass|later\s+na|hindi\s+muna|huwag\s+muna)\b/i.test(
      q,
    )
  ) {
    return 'no';
  }
  if (
    /\b(yes|yeah|yep|sure|okay|ok|opo|oo|please|i\s+(?:want|would\s+like)\s+(?:to\s+)?(?:have|arrange|schedule|book|do|conduct)\s+(?:a\s+)?(?:site\s+visit|ocular)|arrange\s+(?:a\s+)?(?:site\s+visit|ocular)|schedule\s+(?:a\s+)?(?:site\s+visit|ocular)|site\s+visit\s+please|ocular\s+visit)\b/i.test(
      q,
    )
  ) {
    return 'yes';
  }
  return null;
}

export function parseSiteVisitTiming(question: string): 'same_day' | 'other_day' | null {
  const q = question.trim().toLowerCase();
  if (
    /\b(today|same\s+day|same\s+date|this\s+(?:morning|afternoon|day)|right\s+now|later\s+today|ngayon(?:g\s+araw)?)\b/i.test(
      q,
    )
  ) {
    return 'same_day';
  }
  if (
    /\b(other\s+day|another\s+day|another\s+date|different\s+(?:day|date)|next\s+(?:day|week|month)|tomorrow|bukas|pick\s+a\s+date|choose\s+(?:a\s+)?date|ibang\s+araw)\b/i.test(
      q,
    )
  ) {
    return 'other_day';
  }
  return null;
}

export function getManilaDateParts(now = new Date()): {
  iso: string;
  weekday: number;
  hour: number;
  readable: string;
} {
  const manila = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const year = manila.getUTCFullYear();
  const month = manila.getUTCMonth() + 1;
  const day = manila.getUTCDate();
  const hour = manila.getUTCHours();
  const weekday = manila.getUTCDay();
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return {
    iso,
    weekday,
    hour,
    readable: formatReadableIsoDate(iso),
  };
}

export function buildInquiryProfileStepReply(
  state: ReceptionistConversation,
  options: { introOverride?: string } = {},
): ChatReply {
  state.flags.inquiryStep = 'profile';
  const prefilledDate = state.booking.dates[0] || undefined;
  const prefilledDateReadable = prefilledDate ? formatReadableIsoDate(prefilledDate) : undefined;
  const message =
    options.introOverride ??
    (prefilledDateReadable
      ? `I would be delighted to assist you with your inquiry for ${prefilledDateReadable}. Please complete your basic contact information below so we can begin.`
      : 'I would be delighted to assist you with your event inquiry. Please complete your basic contact information below so we can begin.');

  return {
    kind: 'discovery',
    message,
    sources: [],
    suggestions: [],
    actions: [],
    widget: {
      type: 'inquiry_form',
      initialName: state.client.name || undefined,
      initialEmail: state.client.email || undefined,
      initialPhone: state.client.phone || undefined,
      prefilledDate,
      prefilledDateReadable,
    },
    context: conversationSummary(state),
  };
}

export function buildEventSelectorStepReply(
  state: ReceptionistConversation,
  options: { messageOverride?: string } = {},
): ChatReply {
  state.flags.inquiryStep = 'event';
  const firstName = extractFirstName(state.client.name) || 'there';
  return {
    kind: 'discovery',
    message:
      options.messageOverride ??
      `Thank you, ${firstName}. Please select the type of celebration you are planning at Zion Events Place.`,
    sources: [],
    suggestions: [],
    actions: [],
    widget: {
      type: 'event_selector',
      firstName,
      selectedEvent: state.booking.eventType || undefined,
      canGoBack: true,
      options: CONCIERGE_EVENT_OPTIONS.map((item) => ({
        id: item.id,
        label: item.label,
        tagline: item.tagline,
      })),
    },
    context: conversationSummary(state),
  };
}

export function buildPackageSelectorStepReply(
  state: ReceptionistConversation,
  options: { showComparison?: boolean; messageOverride?: string } = {},
): ChatReply {
  state.flags.inquiryStep = 'package';
  const firstName = extractFirstName(state.client.name) || 'there';
  const eventLabel = normalizeConciergeEventType(state.booking.eventType || 'Wedding');
  const packages = getConciergePackageOptions(eventLabel);
  const message =
    options.messageOverride ??
    `Thank you, ${firstName}. Which ${eventLabel} package are you considering? Tap a package below, or ask me to compare any tiers before you decide.`;

  return {
    kind: 'discovery',
    message,
    sources: [],
    suggestions: [],
    actions: [],
    widget: {
      type: 'package_selector',
      firstName,
      eventType: eventLabel,
      selectedPackage: state.booking.packageName || undefined,
      showComparison: Boolean(options.showComparison),
      canGoBack: true,
      packages,
    },
    context: conversationSummary(state),
  };
}

export function buildGuestSelectorStepReply(
  state: ReceptionistConversation,
  options: { messageOverride?: string } = {},
): ChatReply {
  state.flags.inquiryStep = 'guests';
  const firstName = extractFirstName(state.client.name) || 'there';
  const eventLabel = normalizeConciergeEventType(state.booking.eventType || 'Wedding');
  const packageLabel = state.booking.packageName || 'Zion Classic';
  return {
    kind: 'discovery',
    message:
      options.messageOverride ??
      `Great choice, ${firstName}. Approximately how many guests are you expecting for your ${eventLabel} (${packageLabel})?`,
    sources: [],
    suggestions: [],
    actions: [],
    widget: {
      type: 'guest_selector',
      firstName,
      eventType: eventLabel,
      packageName: packageLabel,
      selectedGuests: state.booking.guests ?? undefined,
      canGoBack: true,
      presets: [30, 50, 70, 100, 120, 150],
    },
    context: conversationSummary(state),
  };
}

export function buildCalendarStepReply(
  state: ReceptionistConversation,
  options: {
    mode: 'browse' | 'select_inquiry_date' | 'select_site_visit_date';
    question?: string;
    now?: Date;
    confirmedBookedDates: ReadonlySet<string>;
    activeInquiryDates: ReadonlySet<string>;
    highlightedDate?: string;
    messageOverride?: string;
    promptToInquire?: boolean;
  },
): ChatReply {
  if (options.mode === 'select_inquiry_date') {
    state.flags.inquiryStep = 'date';
  }
  const now = options.now ?? new Date();
  const firstName = extractFirstName(state.client.name);
  const targetIso =
    options.highlightedDate ||
    (options.mode === 'select_site_visit_date'
      ? state.flags.siteVisitDate || undefined
      : state.booking.dates[0]);
  let initialYear = now.getFullYear();
  let initialMonth = now.getMonth();

  if (targetIso && /^\d{4}-\d{2}-\d{2}$/.test(targetIso)) {
    const [y, m] = targetIso.split('-').map(Number);
    initialYear = y;
    initialMonth = m - 1;
  } else if (options.question) {
    const parsed = parseRequestedMonthYear(options.question, now);
    initialYear = parsed.year;
    initialMonth = parsed.monthIndex;
  }

  let message = options.messageOverride;
  if (!message) {
    if (options.mode === 'select_site_visit_date') {
      message = firstName
        ? `Certainly, ${firstName}. Please select your preferred on-site ocular visit date below (Tuesdays to Saturdays 10:00 AM to 6:00 PM, Sundays 2:00 PM to 6:00 PM; closed Mondays for venue maintenance).`
        : 'Please select your preferred on-site ocular visit date below (Tuesdays to Saturdays 10:00 AM to 6:00 PM, Sundays 2:00 PM to 6:00 PM; closed Mondays).';
    } else if (options.mode === 'select_inquiry_date') {
      message = firstName
        ? `Almost finished, ${firstName}. Please choose your preferred event date from our calendar below.`
        : 'Please select your preferred event date from our calendar below.';
    } else if (targetIso) {
      const evaluation = evaluateConciergeDate(
        targetIso,
        options.confirmedBookedDates,
        options.activeInquiryDates,
      );
      if (evaluation.indicator === 'available') {
        message = `Good news${firstName ? `, ${firstName}` : ''}. ${evaluation.readable} is currently available for your celebration at Zion Events Place. I have noted this date for you. Would you like to proceed with an inquiry using ${evaluation.readable}?`;
      } else if (evaluation.indicator === 'inquired') {
        message = `${evaluation.readable} is currently available, though another prospective client is also inquiring about this date. I have noted this date for you and encourage securing it promptly. Would you like to start your inquiry now?`;
      } else if (evaluation.indicator === 'holiday') {
        message = `${evaluation.readable} is marked as unavailable due to ${evaluation.holidayName ?? 'a public holiday'}. Please browse our full-year calendar below to choose an available alternative date.`;
      } else if (evaluation.indicator === 'admin_unavailable') {
        message = `${evaluation.readable} is currently unavailable due to scheduled venue maintenance or management commitments. Please select an open date on our calendar below.`;
      } else {
        message = `${evaluation.readable} is already booked for an exclusive celebration. Please browse our full-year calendar below to explore open dates.`;
      }
    } else {
      message = `Here is our live full-year availability calendar for Zion Events Place. Browse any month to check open dates, concurrent inquiries, holidays, booked dates, and management holds. Click any available date to start your inquiry.`;
    }
  }

  const actions: ChatReply['actions'] =
    options.mode === 'browse' && options.promptToInquire
      ? [
          {
            type: 'start_inquiry',
            label: targetIso
              ? `Yes, start my inquiry for ${formatReadableIsoDate(targetIso)}`
              : 'Yes, start my inquiry',
            value: targetIso,
          },
          { type: 'decline', label: 'Just browsing for now' },
        ]
      : [];

  const widget: ChatReplyWidget = {
    type: 'calendar',
    initialYear,
    initialMonth,
    selectedDate:
      options.mode === 'select_site_visit_date'
        ? state.flags.siteVisitDate || undefined
        : state.booking.dates[0] || undefined,
    highlightedDate: targetIso,
    mode: options.mode,
    canGoBack: options.mode === 'select_inquiry_date' || options.mode === 'select_site_visit_date',
    promptToInquire: Boolean(options.promptToInquire),
    confirmedBookedDates: [...options.confirmedBookedDates],
    activeInquiryDates: [...options.activeInquiryDates],
  };

  return {
    kind: options.mode === 'browse' ? 'answer' : 'discovery',
    message,
    sources: [],
    suggestions: [],
    actions,
    widget,
    context: conversationSummary(state),
  };
}

export function buildFinalizedInquirySummaryReply(
  state: ReceptionistConversation,
  options: {
    savedToSheet: boolean;
    emailSent: boolean;
    emailQueued?: boolean;
    promptSiteVisit?: boolean;
    confirmedBookedDates?: ReadonlySet<string>;
    activeInquiryDates?: ReadonlySet<string>;
  },
): ChatReply {
  const ticketNumber =
    state.escalationReference ||
    state.booking.bookingReference ||
    formatConciergeTicketNumber(state.id);
  const firstName = extractFirstName(state.client.name) || 'Valued Guest';
  const eventType = normalizeConciergeEventType(state.booking.eventType);
  const packageName = normalizeConciergePackage(state.booking.packageName, eventType);
  const targetDate = state.booking.dates[0] ?? '';
  const dateEval = evaluateConciergeDate(
    targetDate,
    options.confirmedBookedDates,
    options.activeInquiryDates,
  );
  const shouldPromptSiteVisit =
    options.promptSiteVisit !== false &&
    state.flags.siteVisitStatus !== 'scheduled' &&
    state.flags.siteVisitStatus !== 'declined';
  if (shouldPromptSiteVisit) {
    state.flags.siteVisitStatus = 'prompted';
  }
  state.flags.inquiryStep = null;
  state.flags.revisitingSteps = false;

  const summary = conversationSummary(state);
  const bookingAutoFillHref = buildBookingAutoFillHref({
    ...summary,
    ticketNumber,
    eventType,
    packageName,
  });

  const emailNote = options.emailSent
    ? `A formal confirmation email with your inquiry summary and ticket number has been sent to ${state.client.email}.`
    : options.emailQueued
      ? `Our automated email service is currently experiencing temporary issues, so your confirmation email for ${state.client.email} has been safely queued under ticket ${ticketNumber} and will be sent automatically as soon as service returns to normal.`
      : `Your complete inquiry summary has been prepared under ticket ${ticketNumber}. If you do not receive a confirmation email shortly, please check your Spam or Junk folder or reach our coordinators directly.`;

  const siteVisitPrompt = shouldPromptSiteVisit
    ? `\n\nBefore we wrap up, ${firstName}, would you like to arrange a site visit (on-site ocular) at Zion Events Place to experience Selah Hall, Pavilion Garden, and our Pool Area in person, or are you simply inquiring for now while taking time to decide?`
    : '';

  const message = `Thank you, ${firstName}. Your event inquiry details are complete and recorded under ticket ${ticketNumber}. ${emailNote}${siteVisitPrompt}`;

  const actions: ChatReply['actions'] = shouldPromptSiteVisit
    ? [
        {
          type: 'site_visit_decision',
          label: 'Yes, arrange a site visit',
          value: 'yes',
        },
        {
          type: 'site_visit_decision',
          label: 'No, just inquiring for now',
          value: 'no',
        },
      ]
    : [];

  return {
    kind: 'answer',
    message,
    sources: [],
    suggestions: ['Payment Schedule', 'Directions', 'Facilities', 'Contact Team'],
    actions,
    widget: {
      type: 'inquiry_summary',
      ticketNumber,
      fullName: state.client.name,
      firstName,
      email: state.client.email,
      phone: state.client.phone,
      eventType,
      packageName,
      guests: state.booking.guests ?? 0,
      targetDate,
      targetDateReadable: dateEval.readable,
      dateIndicator: dateEval.indicator,
      dateStatusLabel: dateEval.label,
      savedToSheet: options.savedToSheet,
      emailSent: options.emailSent,
      emailQueued: Boolean(options.emailQueued),
      siteVisitDateReadable: state.flags.siteVisitDate
        ? formatReadableIsoDate(state.flags.siteVisitDate)
        : undefined,
      siteVisitStatus: state.flags.siteVisitStatus ?? undefined,
      bookingAutoFillHref,
    },
    context: {
      ...summary,
      ticketNumber,
      firstName,
      inquiryFinalized: true,
    },
  };
}

export function buildSiteVisitTimingPromptReply(
  state: ReceptionistConversation,
  now = new Date(),
): ChatReply {
  state.flags.siteVisitStatus = 'awaiting_timing';
  const firstName = extractFirstName(state.client.name);
  const today = getManilaDateParts(now);

  return {
    kind: 'discovery',
    message: `I would be delighted to arrange your on-site ocular visit${firstName ? `, ${firstName}` : ''}. Would you like to visit us today (${today.readable}), or would you prefer to schedule your site visit for another day?`,
    sources: [],
    suggestions: [],
    actions: [
      {
        type: 'site_visit_timing',
        label: `Today (${today.readable})`,
        value: 'same_day',
      },
      {
        type: 'site_visit_timing',
        label: 'Another Day (Choose Date)',
        value: 'other_day',
      },
    ],
    context: conversationSummary(state),
  };
}

export function buildSiteVisitDeclinedReply(state: ReceptionistConversation): ChatReply {
  state.flags.siteVisitStatus = 'declined';
  state.flags.siteVisitPreference = null;
  const firstName = extractFirstName(state.client.name);
  const ticketNumber =
    state.escalationReference ||
    state.booking.bookingReference ||
    formatConciergeTicketNumber(state.id);

  return {
    kind: 'answer',
    message: `Of course${firstName ? `, ${firstName}` : ''}, there is zero pressure at all. Take all the time you need to review your options and talk things over. Your inquiry details and reference ticket ${ticketNumber} remain safely recorded for you — whenever you are ready to arrange a site visit or proceed to booking, simply return here or reach out to our coordinators anytime.`,
    sources: [],
    suggestions: ['Packages', 'Payment Schedule', 'Directions', 'Contact Team'],
    actions: [],
    links: [
      {
        label: 'Proceed to Book Now',
        href: buildBookingAutoFillHref(conversationSummary(state)),
        emphasis: 'primary',
      },
      { label: 'Contact the Zion Team', href: '/contact#message-us', emphasis: 'secondary' },
    ],
    context: conversationSummary(state),
  };
}

export function buildSiteVisitConfirmedReply(
  state: ReceptionistConversation,
  options: {
    dateIso: string;
    preference: 'same_day' | 'other_day';
    now?: Date;
    confirmedBookedDates: ReadonlySet<string>;
    activeInquiryDates: ReadonlySet<string>;
  },
): ChatReply {
  const now = options.now ?? new Date();
  const firstName = extractFirstName(state.client.name);
  const ticketNumber =
    state.escalationReference ||
    state.booking.bookingReference ||
    formatConciergeTicketNumber(state.id);
  const [y, m, d] = options.dateIso.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  const todayManila = getManilaDateParts(now);
  const evalDate = evaluateConciergeDate(
    options.dateIso,
    options.confirmedBookedDates,
    options.activeInquiryDates,
  );

  const isSameDayClosed =
    options.preference === 'same_day' &&
    options.dateIso === todayManila.iso &&
    todayManila.hour >= 18;
  const isMonday = weekday === 1;
  const isBlocked =
    isMonday ||
    isSameDayClosed ||
    evalDate.indicator === 'booked' ||
    evalDate.indicator === 'holiday' ||
    evalDate.indicator === 'admin_unavailable';

  if (isBlocked) {
    state.flags.siteVisitStatus = 'awaiting_date';
    const alternatives = findClosestAvailableDates(
      options.dateIso,
      3,
      options.confirmedBookedDates,
      options.activeInquiryDates,
    ).filter((alt) => {
      const [ay, am, ad] = alt.iso.split('-').map(Number);
      return new Date(ay, am - 1, ad).getDay() !== 1;
    });
    const reason = isMonday
      ? 'Zion Events Place is closed on Mondays for scheduled venue maintenance'
      : isSameDayClosed
        ? 'our viewing hours for today have already concluded at 6:00 PM'
        : `it is currently marked as ${evalDate.label}`;
    const altNote = alternatives.length
      ? ` Nearest open dates include ${alternatives.map((a) => a.readable).join(', ')}.`
      : '';

    return buildCalendarStepReply(state, {
      mode: 'select_site_visit_date',
      now,
      confirmedBookedDates: options.confirmedBookedDates,
      activeInquiryDates: options.activeInquiryDates,
      highlightedDate: alternatives[0]?.iso,
      messageOverride: `${firstName ? `${firstName}, ` : ''}${evalDate.readable} is unavailable for an on-site visit because ${reason}.${altNote} Please select another open date on our calendar below.`,
    });
  }

  state.flags.siteVisitStatus = 'scheduled';
  state.flags.siteVisitPreference = options.preference;
  state.flags.siteVisitDate = options.dateIso;

  const hoursWindow =
    weekday === 0 ? 'Sunday, 2:00 PM to 6:00 PM' : 'Tuesday to Saturday, 10:00 AM to 6:00 PM';
  const sameDayLead =
    options.preference === 'same_day'
      ? `Wonderful${firstName ? `, ${firstName}` : ''}. I have noted your same-day on-site ocular visit request for today, ${evalDate.readable}.`
      : `Wonderful${firstName ? `, ${firstName}` : ''}. I have noted your on-site ocular visit request for ${evalDate.readable}.`;

  return {
    kind: 'answer',
    message: [
      sameDayLead,
      '',
      `• Visit Date: ${evalDate.readable}`,
      `• Visiting Hours: ${hoursWindow} (strictly by appointment)`,
      `• Venue Address: ${BRAND.address.full}`,
      `• Reference Ticket: ${ticketNumber} (kindly present this ticket alongside your name upon arrival)`,
      '',
      'Our coordinators look forward to welcoming you to Selah Hall, Pavilion Garden, and our Pool Area. If you would like to confirm your exact arrival time, you may message our team directly at 0956 361 2093 / 0929 532 9582.',
    ].join('\n'),
    sources: [],
    suggestions: ['Directions', 'Facilities', 'Payment Schedule', 'Contact Team'],
    actions: [],
    links: [
      { label: 'Contact the Zion Team', href: '/contact#message-us', emphasis: 'primary' },
      { label: 'Explore Facilities', href: '/facilities', emphasis: 'secondary' },
    ],
    context: conversationSummary(state),
  };
}
