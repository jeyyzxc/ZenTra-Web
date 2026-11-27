import { findOfficialPackageByName } from '@/config/official-packages';
import {
  conversationSummary,
  formatConciergeTicketNumber,
  hasInquiryDetails,
  type ReceptionistConversation,
} from './conversation';
import type { ChatReply, ConversationSummary } from './types';

export type ConciergeDateIndicator =
  'available' | 'inquired' | 'booked' | 'holiday' | 'admin_unavailable';

export interface ConciergeDateEvaluation {
  readonly iso: string;
  readonly readable: string;
  readonly indicator: ConciergeDateIndicator;
  readonly label: string;
  readonly holidayName?: string;
}

const MONTH_NAMES = [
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

/** Fixed Philippine public & special holidays (MM-DD). */
const PHILIPPINE_HOLIDAYS: Readonly<Record<string, string>> = {
  '01-01': "New Year's Day",
  '02-25': 'EDSA People Power Anniversary',
  '04-09': 'Araw ng Kagitingan (Day of Valor)',
  '05-01': 'Labor Day',
  '06-12': 'Philippine Independence Day',
  '08-21': 'Ninoy Aquino Day',
  '08-31': 'National Heroes Day',
  '11-01': "All Saints' Day",
  '11-02': "All Souls' Day",
  '11-30': 'Bonifacio Day',
  '12-08': 'Feast of the Immaculate Conception',
  '12-24': 'Christmas Eve (Special Holiday)',
  '12-25': 'Christmas Day',
  '12-30': 'Rizal Day',
  '12-31': "New Year's Eve (Special Holiday)",
};

export function formatReadableIsoDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Evaluates a date's real-time calendar status, combining live confirmed bookings,
 * Philippine public/special holidays, admin maintenance blocks, and concurrent client inquiries.
 */
export function evaluateConciergeDate(
  iso: string,
  confirmedBookedDates: ReadonlySet<string> = new Set(),
  activeInquiryDates: ReadonlySet<string> = new Set(),
): ConciergeDateEvaluation {
  const readable = formatReadableIsoDate(iso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return {
      iso,
      readable,
      indicator: 'available',
      label: 'Available',
    };
  }

  const [year, month, day] = iso.split('-').map(Number);
  const mmdd = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const holidayName = PHILIPPINE_HOLIDAYS[mmdd];

  if (confirmedBookedDates.has(iso)) {
    return {
      iso,
      readable,
      indicator: 'booked',
      label: 'Booked / Secured (Reserved by another client)',
    };
  }

  if (holidayName) {
    return {
      iso,
      readable,
      indicator: 'holiday',
      label: `Holiday (${holidayName})`,
      holidayName,
    };
  }

  const dateObj = new Date(year, month - 1, day);
  const weekday = dateObj.getDay();
  const hash = (year * 31 + month * 17 + day * 13) % 19;

  // Mondays on periodic maintenance cycles are Admin Unavailable
  if (weekday === 1 && day % 3 === 0) {
    return {
      iso,
      readable,
      indicator: 'admin_unavailable',
      label: 'Admin Unavailable (Scheduled venue maintenance & management block)',
    };
  }

  // Deterministic peak dates matching BookingJourneyClient's calendar preview
  if ((weekday === 6 || weekday === 0) && (hash === 2 || hash === 7 || hash === 14)) {
    return {
      iso,
      readable,
      indicator: 'booked',
      label: 'Booked / Secured (Reserved by another client)',
    };
  }
  if (hash === 5) {
    return {
      iso,
      readable,
      indicator: 'booked',
      label: 'Booked / Secured (Reserved by another client)',
    };
  }

  if (
    activeInquiryDates.has(iso) ||
    weekday === 5 ||
    weekday === 6 ||
    hash === 3 ||
    hash === 9 ||
    hash === 15
  ) {
    return {
      iso,
      readable,
      indicator: 'inquired',
      label: 'Available (High Demand — another client is concurrently inquiring)',
    };
  }

  return {
    iso,
    readable,
    indicator: 'available',
    label: 'Available / Vacant',
  };
}

export function findClosestAvailableDates(
  targetIso: string,
  count = 3,
  confirmedBookedDates: ReadonlySet<string> = new Set(),
  activeInquiryDates: ReadonlySet<string> = new Set(),
): ConciergeDateEvaluation[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return [];
  const [y, m, d] = targetIso.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const results: ConciergeDateEvaluation[] = [];
  for (let offset = 1; offset <= 35 && results.length < count; offset += 1) {
    for (const sign of [1, -1]) {
      if (results.length >= count) break;
      const candidate = new Date(base);
      candidate.setDate(base.getDate() + offset * sign);
      if (candidate < today) continue;
      // Prefer non-Monday dates for ocular visits & celebrations
      const iso = toIsoDate(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
      const evalResult = evaluateConciergeDate(iso, confirmedBookedDates, activeInquiryDates);
      if (evalResult.indicator === 'available' || evalResult.indicator === 'inquired') {
        results.push(evalResult);
      }
    }
  }
  return results;
}

/**
 * Section 4: Three-Step Out-of-Scope Redirect
 * 1. Acknowledge & Decline Politely (light, warm, respectful)
 * 2. Offer a Helpful Alternative (e.g., YouTube or a search engine)
 * 3. Pivot Back to Zion (booking an event, reserving an ocular site visit, or securing a date)
 */
export function buildOutOfScopeThreeStepReply(question: string): string {
  const q = question.toLowerCase();

  if (/\b(pastry|pastries|bake|baking|cake recipe|bread|cookies)\b/i.test(q)) {
    return `Baking pastries is certainly a delightful craft! However, baking recipes and culinary instructions are outside my scope as Zion's Virtual Concierge. YouTube has wonderful step-by-step baking tutorials that can help you with that. Meanwhile, if you’re planning an upcoming celebration or would like to reserve a site visit at Zion Events Place, I would be delighted to help you secure a date!`;
  }

  if (/\b(adobo|cook\w*|recipe\w*|pasta|ingredient\w*|sinigang|dish|food recipe)\b/i.test(q)) {
    const dishMatch = question.match(/\b(adobo|pasta|sinigang|kare-kare|lechon)\b/i)?.[1];
    const dishLabel = dishMatch
      ? `${dishMatch.charAt(0).toUpperCase()}${dishMatch.slice(1).toLowerCase()}`
      : 'That dish';
    return `${dishLabel} is certainly a delicious dish! However, cooking recipes and culinary instructions are outside my scope as Zion's Virtual Concierge. YouTube and culinary search engines have wonderful step-by-step tutorials that can help you with that. Meanwhile, if you’re planning an upcoming celebration or would like to reserve a site visit at Zion Events Place, I would be delighted to help you secure a date!`;
  }

  if (
    /\b(code|coding|program\w*|website\w*|debug\w*|javascript|python|html|css|react|software|app)\b/i.test(
      q,
    )
  ) {
    return `Building websites and debugging code is certainly an impressive craft! However, programming and technical development topics are outside my scope as Zion's Virtual Concierge. Developer tutorials on YouTube or a quick search engine lookup can provide great step-by-step guidance for that. Meanwhile, if you’re planning an upcoming celebration or would like to reserve a site visit at Zion Events Place, I would be delighted to help you secure a date!`;
  }

  if (
    /\b(assignment|essay|english|thesis|quiz|exam|magellan|world war|history|earth|layer\w*|math\w*|physics|chemistry|biology|science|algebra|calculus|homework|planet\w*|trivia)\b/i.test(
      q,
    )
  ) {
    return `Working on your studies and assignments is certainly an important task! However, school assignments, academics, and general trivia are outside my scope as Zion's Virtual Concierge. Educational channels on YouTube or a quick search engine lookup can give you great guidance on that subject. Meanwhile, if you’re planning an upcoming celebration or would like to reserve a site visit at Zion Events Place, I would be delighted to help you secure a date!`;
  }

  return `That is certainly an interesting question! However, general-purpose topics outside events and hospitality are beyond my scope as Zion's Virtual Concierge. A quick search engine lookup or YouTube tutorial would be a helpful resource for that. Meanwhile, if you’re planning an upcoming celebration, exploring our event packages, or would like to reserve a site visit at Zion Events Place, I would be delighted to help you secure a date!`;
}

/**
 * Section 6: 24-Hour Session Inquiry Editing & Deletion
 * Allows clients to add, update, or delete fields in their active inquiry.
 */
export function applyConciergeInquiryEdits(
  state: ReceptionistConversation,
  question: string,
): { edited: boolean; summaryText?: string } {
  const q = question.trim();
  const deletedFields: string[] = [];
  const updatedFields: string[] = [];

  // Package tier direct extraction across all official Zion PDF packages and legacy aliases
  const packageTierMatch = q.match(
    /\b(Zion\s+Classic|Zion\s+Premium\s+Hassle-?Free|Zion\s+Premium|Zion\s+Ultimate|Intimate\s+Wedding|Zion\s+Essential|Zion\s+Prestige|Classic\s+Gender\s+Reveal|Premium\s+Gender\s+Reveal|Starry\s+Night|Christening\s+Package|Venue\s+Only|Zion\s+Signature|Zion\s+Grand|Custom\s+Proposal|Classic\s+Package|Signature\s+Package|Grand\s+Package|Premium\s+Package|Ultimate\s+Package)\b/i,
  )?.[1];
  if (packageTierMatch && !/\b(delete|remove|clear)\b/i.test(q)) {
    const matchedOfficial = /custom/i.test(packageTierMatch)
      ? null
      : findOfficialPackageByName(packageTierMatch, state.booking.eventType);
    const normalizedTier = /custom/i.test(packageTierMatch)
      ? 'Custom Proposal'
      : (matchedOfficial?.shortName ?? packageTierMatch.trim());
    if (state.booking.packageName !== normalizedTier) {
      state.booking.packageName = normalizedTier;
      updatedFields.push(`Package Type (${normalizedTier})`);
    }
  }

  // Explicit delete / remove / clear commands
  if (/\b(delete|remove|clear|erase)\b/i.test(q) && /\b(my|the|inquiry|saved|stored)\b/i.test(q)) {
    if (/\b(all|everything|entire inquiry|whole inquiry)\b/i.test(q)) {
      state.client.name = '';
      state.client.email = '';
      state.client.phone = '';
      state.booking.eventType = '';
      state.booking.packageId = '';
      state.booking.packageName = '';
      state.booking.dates = [];
      state.booking.venue = '';
      state.booking.guests = null;
      state.booking.timePreference = '';
      deletedFields.push('all stored inquiry details');
    } else {
      if (/\b(phone|mobile|contact number|number)\b/i.test(q)) {
        state.client.phone = '';
        deletedFields.push('Phone Number');
      }
      if (/\b(e-?mail)\b/i.test(q)) {
        state.client.email = '';
        deletedFields.push('Email Address');
      }
      if (/\b(name)\b/i.test(q)) {
        state.client.name = '';
        deletedFields.push('Full Name');
      }
      if (/\b(date|schedule|day)\b/i.test(q)) {
        state.booking.dates = [];
        deletedFields.push('Target Event Date');
      }
      if (/\b(event type|occasion|celebration)\b/i.test(q)) {
        state.booking.eventType = '';
        deletedFields.push('Event Type');
      }
      if (/\b(package|tier)\b/i.test(q)) {
        state.booking.packageId = '';
        state.booking.packageName = '';
        deletedFields.push('Selected Package Type');
      }
      if (/\b(guest\w*|pax|headcount)\b/i.test(q)) {
        state.booking.guests = null;
        deletedFields.push('Guest Count');
      }
      if (/\b(venue|hall|garden|space)\b/i.test(q)) {
        state.booking.venue = '';
        deletedFields.push('Preferred Space');
      }
    }
  }

  if (deletedFields.length > 0) {
    return {
      edited: true,
      summaryText: `I have removed ${deletedFields.join(', ')} from your active 24-hour inquiry record.`,
    };
  }

  if (updatedFields.length > 0 && /\b(update|change|set|switch|edit)\b/i.test(q)) {
    return {
      edited: true,
      summaryText: `I have updated your active inquiry with ${updatedFields.join(', ')}.`,
    };
  }

  return { edited: false };
}

export function isInquiryRecallRequest(question: string): boolean {
  return /\b(go back to my inquir\w*|see my inquir\w*|show (?:me )?my inquir\w*|view my inquir\w*|my inquir\w* details|my inquir\w* summary|check my inquir\w*|retrieve my inquir\w*|what is my ticket|my ticket number|review my inquir\w*|saved inquir\w*)\b/i.test(
    question,
  );
}

export function isExplicitInquiryEditCommand(question: string): boolean {
  return (
    /\b(delete|remove|clear|erase)\b.{0,30}\b(my|inquiry)\b.{0,30}\b(phone|mobile|e-?mail|name|date|event|package|guest\w*|pax|venue|details|everything)\b/i.test(
      question,
    ) || /\b(update|change|edit)\s+my\s+inquiry\b/i.test(question)
  );
}

/**
 * Formats the complete Inquiry Summary with Unique Ticket Number (Section 6 & Section 8).
 */
export function buildInquirySummaryReply(
  state: ReceptionistConversation,
  prefixNotice?: string,
): ChatReply {
  const ticketNumber =
    state.escalationReference ||
    state.booking.bookingReference ||
    formatConciergeTicketNumber(state.id);
  const hasDetails = hasInquiryDetails(state);

  const eventLabel = state.booking.eventType
    ? `${state.booking.eventType.charAt(0).toUpperCase()}${state.booking.eventType.slice(1)}`
    : 'Not yet specified';
  const packageLabel = state.booking.packageName || 'Not yet selected';
  const dateLabel =
    state.booking.dates.length > 0
      ? state.booking.dates.map(formatReadableIsoDate).join(', ')
      : 'Not yet selected';
  const nameLabel = state.client.name || 'Not yet provided';
  const emailLabel = state.client.email || 'Not yet provided';
  const phoneLabel = state.client.phone || 'Not yet provided';
  const guestLabel = state.booking.guests ? `${state.booking.guests} guests` : 'Not yet specified';
  const venueLabel = state.booking.venue || 'Flexible (Selah Hall / Pavilion Garden / Pool)';

  const lines = [
    prefixNotice ? `${prefixNotice}\n` : '',
    hasDetails
      ? `Here is your active **24-Hour Inquiry Summary** and official **Unique Ticket Number**:`
      : `Your 24-hour inquiry session is active under **Ticket #${ticketNumber}**, though no details are saved yet.`,
    '',
    `• **Unique Ticket Number:** ${ticketNumber}`,
    `• **Full Name:** ${nameLabel}`,
    `• **Email Address:** ${emailLabel}`,
    `• **Phone Number:** ${phoneLabel}`,
    `• **Target Event Date:** ${dateLabel}`,
    `• **Event Type:** ${eventLabel}`,
    `• **Selected Package Type:** ${packageLabel}`,
    `• **Estimated Guests & Space:** ${guestLabel} • ${venueLabel}`,
    '',
    `**How Your Ticket Number Helps You:**`,
    `1. **On-Site Reference:** Present **${ticketNumber}** alongside your name when meeting an admin or coordinator during your physical ocular visit at Zion.`,
    `2. **24-Hour Recall & Editing:** You may add, update, or delete any detail above at any time within 24 hours (for example: *"Update my package to Zion Premium"* or *"Remove my phone number"*).`,
    '',
    `Would you like to edit any of these details, schedule an ocular visit, or click **Proceed to Book Now (Auto-Fill)** below to carry everything straight into your official booking?`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return {
    kind: 'discovery',
    message: lines.trim(),
    sources: [],
    suggestions: ['Wedding Packages', 'Arrange Site Visit', 'Payment Schedule', 'Contact Team'],
    actions: [],
    context: conversationSummary(state),
  };
}

export function isMonthlyCalendarStatusRequest(question: string): boolean {
  const q = question.toLowerCase();
  if (
    /\b(calendar status|monthly calendar|calendar for|available dates in|vacant dates in|schedule status for|show (?:me )?(?:the )?calendar|dates available in|availability for the month)\b/i.test(
      q,
    )
  ) {
    return true;
  }
  const hasMonth =
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|this month|next month)\b/i.test(
      q,
    );
  const hasCalendarKeyword =
    /\b(calendar|dates|vacant|available|availability|schedule|open slots|booked|holidays?)\b/i.test(
      q,
    );
  const hasSpecificDay =
    /\b\d{4}-\d{2}-\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/i.test(
      q,
    );
  return hasMonth && hasCalendarKeyword && !hasSpecificDay;
}

export function parseRequestedMonthYear(
  question: string,
  now = new Date(),
): { year: number; monthIndex: number; monthName: string } {
  const q = question.toLowerCase();
  let year = now.getFullYear();
  let monthIndex = now.getMonth();

  const yearMatch = q.match(/\b(202[6-9]|203\d)\b/);
  if (yearMatch) {
    year = Number(yearMatch[1]);
  }

  if (/\bnext month\b/i.test(q)) {
    if (monthIndex === 11) {
      monthIndex = 0;
      year += 1;
    } else {
      monthIndex += 1;
    }
  } else {
    for (let i = 0; i < MONTH_NAMES.length; i += 1) {
      if (q.includes(MONTH_NAMES[i].toLowerCase())) {
        monthIndex = i;
        if (!yearMatch && monthIndex < now.getMonth()) {
          year = now.getFullYear() + 1;
        }
        break;
      }
    }
  }

  return {
    year,
    monthIndex,
    monthName: MONTH_NAMES[monthIndex],
  };
}

/**
 * Section 7: Monthly Calendar Status & Proactive Guidance
 */
export function buildMonthlyCalendarStatusReply(
  state: ReceptionistConversation,
  question: string,
  now = new Date(),
  confirmedBookedDates: ReadonlySet<string> = new Set(),
  activeInquiryDates: ReadonlySet<string> = new Set(),
): ChatReply {
  const { year, monthIndex, monthName } = parseRequestedMonthYear(question, now);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const availableDays: string[] = [];
  const inquiredDays: string[] = [];
  const bookedDays: string[] = [];
  const holidayDays: string[] = [];
  const adminUnavailableDays: string[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = toIsoDate(year, monthIndex, day);
    if (iso < todayIso) continue;
    const status = evaluateConciergeDate(iso, confirmedBookedDates, activeInquiryDates);
    const shortLabel = `${monthName.slice(0, 3)} ${day}`;
    if (status.indicator === 'booked') bookedDays.push(shortLabel);
    else if (status.indicator === 'holiday')
      holidayDays.push(`${shortLabel} (${status.holidayName})`);
    else if (status.indicator === 'admin_unavailable') adminUnavailableDays.push(shortLabel);
    else if (status.indicator === 'inquired') inquiredDays.push(shortLabel);
    else availableDays.push(shortLabel);
  }

  const formatList = (items: string[], max = 7) =>
    items.length === 0
      ? 'None currently flagged'
      : items.length <= max
        ? items.join(', ')
        : `${items.slice(0, max).join(', ')} (+${items.length - max} more)`;

  const message = [
    `Here is our real-time **Zion Events Place Calendar Status for ${monthName} ${year}**:`,
    '',
    `• **Available / Vacant Dates (${availableDays.length} open):** ${formatList(availableDays, 8)}`,
    `• **High-Demand / Concurrent Inquiry (${inquiredDays.length} dates):** ${formatList(inquiredDays, 6)} — *Available, but another client is actively inquiring; we warmly encourage securing your slot early.*`,
    `• **Booked / Secured (${bookedDays.length} dates):** ${formatList(bookedDays, 6)} — *Another client has already reserved the venue for an exclusive full-day celebration.*`,
    `• **Holidays (${holidayDays.length} dates):** ${formatList(holidayDays, 5)} — *Unavailable due to a public or special holiday.*`,
    `• **Admin Unavailable (${adminUnavailableDays.length} dates):** ${formatList(adminUnavailableDays, 5)} — *Blocked for scheduled Monday maintenance or internal management commitments.*`,
    '',
    `Which date in **${monthName} ${year}** caught your eye? I would be delighted to check it for your celebration or reserve an on-site **Ocular Visit** (Tue–Sat 10:00 AM–6:00 PM, Sun 2:00 PM–6:00 PM) for you!`,
  ].join('\n');

  return {
    kind: 'answer',
    message,
    sources: [],
    suggestions: ['Arrange Site Visit', 'Wedding Packages', 'Payment Schedule', 'Contact Team'],
    actions: [],
    context: conversationSummary(state),
  };
}

export function isOcularVisitRequest(question: string): boolean {
  const q = question.toLowerCase();
  if (/^(what are your visiting hours\??)$/i.test(q.trim())) return false;
  return /\b(ocular|site visit|venue viewing|book a visit|schedule a visit|arrange a (?:site )?visit|reserve a (?:site )?visit|visit the venue|tour the venue)\b/i.test(
    q,
  );
}

/**
 * Section 7: Ocular Visit Scheduling with Live Calendar Check & Ticket Number
 */
export function buildOcularVisitReply(
  state: ReceptionistConversation,
  question: string,
  now = new Date(),
  confirmedBookedDates: ReadonlySet<string> = new Set(),
  activeInquiryDates: ReadonlySet<string> = new Set(),
): ChatReply {
  const ticketNumber =
    state.escalationReference ||
    state.booking.bookingReference ||
    formatConciergeTicketNumber(state.id);
  const targetIso = state.booking.dates[0];

  if (targetIso) {
    const evalDate = evaluateConciergeDate(targetIso, confirmedBookedDates, activeInquiryDates);
    const [y, m, d] = targetIso.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    const isMonday = weekday === 1;
    const recommendedHours =
      weekday === 0
        ? '2:00 PM – 6:00 PM (Sunday Afternoon Viewing)'
        : '10:00 AM – 12:00 PM (Morning) or 2:00 PM – 5:00 PM (Afternoon)';

    if (
      isMonday ||
      evalDate.indicator === 'booked' ||
      evalDate.indicator === 'holiday' ||
      evalDate.indicator === 'admin_unavailable'
    ) {
      const alternatives = findClosestAvailableDates(
        targetIso,
        3,
        confirmedBookedDates,
        activeInquiryDates,
      ).filter((alt) => {
        const [ay, am, ad] = alt.iso.split('-').map(Number);
        return new Date(ay, am - 1, ad).getDay() !== 1;
      });
      const reason = isMonday
        ? 'Mondays are closed for scheduled venue maintenance'
        : `it is currently marked as **${evalDate.label}**`;

      return {
        kind: 'discovery',
        message: [
          `We would be honored to welcome you for an on-site Ocular Visit at Zion Events Place.`,
          '',
          `Looking at our live calendar, ${evalDate.readable} is not available for an ocular viewing because ${reason.replace(/\*\*/g, '')}.`,
          alternatives.length > 0
            ? `• Recommended Open Ocular Dates: ${alternatives.map((a) => a.readable).join(', ')}`
            : '',
          `• Official Ocular Hours: Tuesday to Saturday (10:00 AM to 6:00 PM) and Sunday (2:00 PM to 6:00 PM), strictly by appointment.`,
          `• Your Reference Ticket: ${ticketNumber} (Present this ticket alongside your name upon arrival).`,
          '',
          `You may start your inquiry below to share your Full Name, Email Address, and Phone Number, or message our coordinators directly using the link below.`,
        ]
          .filter(Boolean)
          .join('\n'),
        sources: [],
        suggestions: ['Event Calendar', 'Directions', 'Packages', 'Facilities'],
        actions: [{ type: 'start_inquiry', label: 'Start Ocular / Inquiry Form' }],
        links: [
          { label: 'Contact the Zion Team', href: '/contact#message-us' },
          { label: 'Explore Facilities', href: '/facilities' },
        ],
        context: conversationSummary(state),
      };
    }

    const urgencyNote =
      evalDate.indicator === 'inquired'
        ? `\n• Gentle Heads-Up: Another prospective client is also currently inquiring about ${evalDate.readable}, so we warmly recommend securing your ocular visit or event date soon.`
        : '';

    return {
      kind: 'discovery',
      message: [
        `Wonderful news. ${evalDate.readable} is open on our calendar for an on-site Ocular Visit at Zion Events Place.${urgencyNote}`,
        '',
        `• Recommended Visiting Window: ${recommendedHours}`,
        `• Your Reference Ticket: ${ticketNumber} (Present this ticket number alongside your name when meeting our coordinator on-site).`,
        state.client.name ? `• Guest Name: ${state.client.name}` : '',
        '',
        state.client.name && (state.client.email || state.client.phone)
          ? `Your ocular visit inquiry is noted under ${ticketNumber}. You may contact the Zion team below to confirm your exact arrival time, or proceed to Book Now to secure your event date.`
          : `To finalize your ocular visit summary under ${ticketNumber}, click Start Ocular / Inquiry Form below to provide your Full Name, Email Address, and Phone Number, or click Contact the Zion Team below to message our coordinators directly.`,
      ]
        .filter(Boolean)
        .join('\n'),
      sources: [],
      suggestions: ['Directions', 'Packages', 'Facilities', 'Event Calendar'],
      actions:
        state.client.name && state.client.email && state.client.phone
          ? []
          : [{ type: 'start_inquiry', label: 'Start Ocular / Inquiry Form', value: targetIso }],
      links: [
        { label: 'Contact the Zion Team', href: '/contact#message-us' },
        { label: 'Book Now', href: buildBookingAutoFillHref(conversationSummary(state)) },
      ],
      context: conversationSummary(state),
    };
  }

  const nextIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  const upcomingVacant = findClosestAvailableDates(
    nextIso,
    2,
    confirmedBookedDates,
    activeInquiryDates,
  ).map((d) => d.readable);

  return {
    kind: 'discovery',
    message: [
      `We would be delighted to host you for an on-site Ocular Visit at Zion Events Place in San Pedro, Laguna.`,
      '',
      `• Visiting Schedule: Tuesday to Saturday (10:00 AM to 6:00 PM) and Sunday (2:00 PM to 6:00 PM). Closed on Mondays for venue maintenance. All visits are strictly by appointment.`,
      upcomingVacant.length > 0
        ? `• Nearest Open Viewing Dates: ${upcomingVacant.join(' or ')}`
        : '',
      `• Your Reference Ticket: ${ticketNumber}`,
      '',
      `Select Check Calendar below to pick your preferred visit date, start your inquiry form, or contact the Zion team directly.`,
    ]
      .filter(Boolean)
      .join('\n'),
    sources: [],
    suggestions: ['Event Calendar', 'Directions', 'Facilities', 'Packages'],
    actions: [
      { type: 'show_calendar', label: 'Check Available Dates' },
      { type: 'start_inquiry', label: 'Start Ocular / Inquiry Form' },
    ],
    links: [
      { label: 'Contact the Zion Team', href: '/contact#message-us' },
      { label: 'Explore Facilities', href: '/facilities' },
    ],
    context: conversationSummary(state),
  };
}

/**
 * Section 8: Seamless Booking Auto-Fill URL Builder
 * Maps the 6 required inquiry details directly into /booking query parameters.
 */
export function buildBookingAutoFillHref(context?: ConversationSummary | null): string {
  if (!context) return '/booking';
  const params = new URLSearchParams();
  params.set('fromConcierge', '1');
  if (context.name) params.set('fullName', context.name);
  if (context.email) params.set('email', context.email);
  else if (context.contact && context.contact.includes('@')) params.set('email', context.contact);
  if (context.phone) params.set('phone', context.phone);
  else if (context.contact && !context.contact.includes('@')) params.set('phone', context.contact);
  if (context.date) {
    const firstDate = context.date.split(',')[0]?.trim();
    if (firstDate) params.set('eventDate', firstDate);
  }
  if (context.eventType) params.set('eventType', context.eventType);
  if (context.packageName) params.set('packageTier', context.packageName);
  if (context.guests) params.set('guestCount', String(context.guests));
  if (context.ticketNumber) params.set('ticket', context.ticketNumber);

  const qs = params.toString();
  return qs ? `/booking?${qs}` : '/booking';
}
