import { BRAND } from '@/config/brand';
import {
  calculateOfficialPackageQuote,
  findOfficialPackageByName,
  formatOfficialPackagePriceTextPhp,
  formatPhpCode,
  getOfficialPackagesForBookingEvent,
  OFFICIAL_PACKAGES,
  type OfficialPackageDefinition,
} from '@/config/official-packages';
import { publicFacilities } from '@/config/public-facilities';
import { faqPageEntries, publicFaqs } from '@/config/public-faqs';
import { conversationSummary, type ReceptionistConversation } from './conversation';
import {
  buildMonthlyCalendarStatusReply,
  buildOcularVisitReply,
  buildOutOfScopeThreeStepReply,
  isMonthlyCalendarStatusRequest,
  isOcularVisitRequest,
} from './concierge-enhancements';
import { extractFirstName, sanitizeConciergeText } from './format-reply';
import {
  buildIntelligentPackageComparison,
  detectEventCategoryFromQuestion,
  isInternalPackageComparisonQuery,
} from './package-comparison';
import { answerVisitor } from './retrieval';
import type { ChatReply, ChatSource } from './types';

export const DEGRADED_AUTOMATION_NOTICE =
  'Notice: Our automated AI and email service is temporarily experiencing technical issues, so I am currently assisting you in backup mode. Please rest assured that I can still answer your questions, compare packages, check calendar availability, and record your full event inquiry right here.';

export const DEGRADED_AUTOMATION_SHORT_NOTICE =
  'Backup mode active: Our automated AI and email service is temporarily having issues, but I am still right here to assist with all your questions, comparisons, and event inquiries.';

function formatClientNamePrefix(state: ReceptionistConversation): string {
  const first = extractFirstName(state.client.name);
  return first ? `${first}, ` : '';
}

function parseBudgetPhp(question: string): number | null {
  const match = question.match(
    /\b(?:budget(?:\s+is|\s+of)?|around|under|up\s+to|within|have)\s*(?:php|₱|p)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i,
  );
  if (!match) return null;
  const raw = Number.parseFloat(match[1].replaceAll(',', ''));
  if (!Number.isFinite(raw) || raw <= 0) return null;
  return Math.round(match[2] ? raw * 1000 : raw);
}

function parseGuestCount(question: string, state: ReceptionistConversation): number | null {
  const match = question.match(
    /\b(\d{2,3})\s*(?:[a-z]+\s+){0,2}(?:guests?|pax|people|persons?|attendees?)\b/i,
  );
  if (match) {
    const parsed = Number.parseInt(match[1], 10);
    if (parsed >= 10 && parsed <= 500) return parsed;
  }
  return state.booking.guests ?? null;
}

function buildQuoteOrBudgetReasoning(
  question: string,
  state: ReceptionistConversation,
): ChatReply | null {
  const q = question.toLowerCase();
  const guests = parseGuestCount(question, state);
  const budget = parseBudgetPhp(question) ?? state.needs.budget;
  const asksCostOrFit =
    /\b(how\s+much|magkano|presyo|total|estimate|quote|cost|price|pricing|budget|fit|recommend|suggest|cheaper|worth)\b/i.test(
      q,
    );

  if (!asksCostOrFit) return null;

  const firstName = extractFirstName(state.client.name);
  const namedPkg = findOfficialPackageByName(question, state.booking.eventType);

  // 1. Exact calculation for a specific named package + guest count
  if (namedPkg && guests) {
    const quote = calculateOfficialPackageQuote(namedPkg, guests, state.booking.dates[0]);
    const sortedTiers = [...namedPkg.paxTiers].sort((a, b) => a.pax - b.pax);
    let tierTip = '';
    if (sortedTiers.length >= 2 && guests > sortedTiers[0].pax && guests < sortedTiers[1].pax) {
      const lowerCost =
        sortedTiers[0].price + (guests - sortedTiers[0].pax) * namedPkg.excessPaxFee;
      const upperCost = sortedTiers[1].price;
      if (upperCost <= lowerCost) {
        tierTip = ` Helpful tip: choosing the ${sortedTiers[1].pax}-pax tier (${formatPhpCode(upperCost)}) actually saves you ${formatPhpCode(lowerCost - upperCost)} compared to adding ${guests - sortedTiers[0].pax} excess heads onto the ${sortedTiers[0].pax}-pax tier (${formatPhpCode(lowerCost)}), while giving you extra room for guests.`;
      }
    }

    const breakdown =
      quote.excessGuests > 0
        ? `For ${guests} guests, ${namedPkg.name} totals an estimated ${formatPhpCode(quote.estimatedTotal)} (${formatPhpCode(quote.basePrice)} base for ${quote.tierLabel} plus ${quote.excessGuests} excess guests at ${formatPhpCode(quote.excessPaxFee)} per head).`
        : `For ${guests} guests, ${namedPkg.name} falls cleanly under the ${quote.tierLabel} tier at ${formatPhpCode(quote.basePrice)} with no excess head fees.`;

    const scheduleNote = namedPkg.scheduleRestriction
      ? ` Please note this tier applies to ${namedPkg.scheduleRestriction}.`
      : namedPkg.peakPrice
        ? ` Peak months (February, June, and December) are ${formatPhpCode(namedPkg.peakPrice)} while Non-Peak months are ${formatPhpCode(namedPkg.price)}.`
        : '';

    const message = `${firstName ? `${firstName}, ` : ''}${breakdown}${tierTip}${scheduleNote} No hidden charges apply, and corkage for lechon and chopper is waived. Would you like to compare this with another tier or start an inquiry?`;

    return {
      kind: 'answer',
      message,
      sources: [],
      suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Site Visit', 'Payment Schedule'],
      actions: [
        {
          type: 'start_inquiry',
          label: `Inquire: ${namedPkg.shortName}`,
          value: JSON.stringify({
            eventType: namedPkg.eventTypes[0] ?? 'Wedding',
            packageName: namedPkg.shortName,
          }),
        },
      ],
      context: conversationSummary(state),
    };
  }

  // 2. Budget-based consultative recommendation across event packages
  if (budget) {
    const eventType = detectEventCategoryFromQuestion(question, state.booking.eventType);
    const pool = getOfficialPackagesForBookingEvent(eventType, { includeVenueOnly: true });
    const headcount = guests ?? 100;
    const evaluated = pool
      .map((pkg) => ({
        pkg,
        quote: calculateOfficialPackageQuote(pkg, headcount, state.booking.dates[0]),
      }))
      .sort((a, b) => a.quote.estimatedTotal - b.quote.estimatedTotal);

    const fitting = evaluated.filter((item) => item.quote.estimatedTotal <= budget);
    const bestFit = fitting[fitting.length - 1];
    const nextStepUp = evaluated.find((item) => item.quote.estimatedTotal > budget);

    if (bestFit) {
      const lines = [
        `${firstName ? `${firstName}, ` : ''}with a target budget of ${formatPhpCode(budget)} for around ${headcount} guests, your strongest ${eventType} match is ${bestFit.pkg.name} at an estimated ${formatPhpCode(bestFit.quote.estimatedTotal)}.`,
        '',
        `• Why it fits: ${bestFit.pkg.tagline}`,
      ];
      if (nextStepUp) {
        const gap = nextStepUp.quote.estimatedTotal - budget;
        lines.push(
          `• Next Tier Up: ${nextStepUp.pkg.name} is ${formatPhpCode(nextStepUp.quote.estimatedTotal)} (${formatPhpCode(gap)} above your target) if you decide to stretch for upgraded inclusions.`,
        );
      }
      lines.push(
        '',
        'Would you like me to compare these options side by side or start a guided inquiry to check your preferred date?',
      );
      return {
        kind: 'answer',
        message: lines.join('\n'),
        sources: [],
        suggestions: ['Start Inquiry', 'Event Calendar', 'Customize Package', 'Arrange Site Visit'],
        actions: [
          {
            type: 'start_inquiry',
            label: `Inquire: ${bestFit.pkg.shortName}`,
            value: JSON.stringify({ eventType, packageName: bestFit.pkg.shortName }),
          },
        ],
        context: conversationSummary(state),
      };
    }

    const lowest = evaluated[0];
    if (lowest) {
      return {
        kind: 'answer',
        message: `${firstName ? `${firstName}, ` : ''}our most accessible ${eventType} option for ${headcount} guests is ${lowest.pkg.name} at ${formatPhpCode(lowest.quote.estimatedTotal)} (or Venue Only starting at PHP 99,000 Non-Peak if you prefer bringing your own caterer). Our coordinators are also happy to explore a tailored Custom Proposal during a site visit.`,
        sources: [],
        suggestions: ['Start Inquiry', 'Venue Only', 'Arrange Site Visit', 'Contact Team'],
        actions: [{ type: 'start_inquiry', label: 'Start Event Inquiry' }],
        context: conversationSummary(state),
      };
    }
  }

  return null;
}

function scoreLocalFaqMatches(
  question: string,
): Array<{ title: string; answer: string; score: number }> {
  const qLower = question.toLowerCase();
  const stopWords = new Set([
    'what',
    'where',
    'when',
    'how',
    'why',
    'are',
    'the',
    'for',
    'your',
    'you',
    'can',
    'does',
    'with',
    'from',
    'about',
    'have',
    'zion',
    'events',
    'place',
    'please',
    'tell',
    'more',
  ]);
  const tokens = (qLower.match(/[a-z0-9]+/g) ?? []).filter(
    (w) => w.length >= 3 && !stopWords.has(w),
  );
  if (!tokens.length) return [];

  const allFaqs = [...publicFaqs, ...faqPageEntries];
  const scored: Array<{ title: string; answer: string; score: number }> = [];

  for (const faq of allFaqs) {
    const qHay = `${faq.question} ${(faq.tags ?? []).join(' ')}`.toLowerCase();
    const aHay = faq.answer.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (qHay.includes(token)) score += 3;
      else if (aHay.includes(token)) score += 1;
    }
    if (score >= 3) {
      scored.push({ title: faq.question, answer: faq.answer, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score);
}

function buildMultiTopicSynthesizedAnswer(
  question: string,
  state: ReceptionistConversation,
): string | null {
  const q = question.toLowerCase();
  const parts: string[] = [];

  if (/\b(pet|pets|dog|dogs|cat|cats|fur\s*baby)\b/i.test(q)) {
    parts.push(
      'Pets: Yes, pets are warmly welcome to join your celebration; we simply ask that they wear diapers during the event.',
    );
  }
  if (/\b(parking|cars?|vehicles?)\b/i.test(q)) {
    parts.push(
      'Parking: Zion Events Place provides secured on-site parking for up to 45 vehicles with parking attendants on duty.',
    );
  }
  if (/\b(rain|backup\s+venue|weather|outdoor\s+rain|transfer)\b/i.test(q)) {
    parts.push(
      'Rain Backup: Our air-conditioned Selah Indoor Hall sits right beside the garden so celebrations can transfer seamlessly rain or shine (final venue call is made at least 2 hours before the program).',
    );
  }
  if (
    /\b(generator|power|brownout|blackout|electricity)\b/i.test(q) &&
    !/\bfood\s*cart\b/i.test(q)
  ) {
    parts.push(
      'Backup Power: We have a dedicated backup generator prioritizing the Reception Hall, lights, sound system, LED wall, and fans.',
    );
  }
  if (/\b(corkage|lechon|alcohol|liquor|drinks|outside\s+food|food\s*cart)\b/i.test(q)) {
    parts.push(
      'Corkage & Outside Items: There is no corkage fee for lechon, chopper, or alcoholic beverages (outside general dishes are not permitted, and outside food/mobile carts incur an electricity fee depending on load or PHP 1,500 per cart on Venue Only).',
    );
  }
  if (
    /\b(visiting\s+hours|ocular\s+hours|open\s+hours|when\s+are\s+you\s+open|schedule\s+a\s+visit)\b/i.test(
      q,
    )
  ) {
    parts.push(
      'Visiting Hours: Tuesday to Saturday from 10:00 AM to 6:00 PM, and Sunday from 2:00 PM to 6:00 PM (closed Mondays for venue maintenance). All visits are strictly by appointment.',
    );
  }
  if (/\b(where\s+are\s+you|location|address|directions?|located|saan)\b/i.test(q)) {
    parts.push(`Location: ${BRAND.address.full} — just minutes from SLEX in San Pedro, Laguna.`);
  }
  if (/\b(contact|phone|number|email|reach\s+out)\b/i.test(q)) {
    parts.push(
      `Contact Team: You may reach our coordinators at 0956 361 2093 / 0929 532 9582 or ${BRAND.contact.email}.`,
    );
  }
  if (/\b(payment\s+schedule|when\s+are\s+.*payments?\s+due|due\s+dates?)\b/i.test(q)) {
    parts.push(
      'Payment Schedule: For packages with a pre-event shoot, 20% less the reservation fee is due on shoot day; 50% of the remaining balance is due 60 days before the event; full balance plus the refundable PHP 5,000 Security Damage Deposit are due 14 days prior. (For Venue Only: 50% down payment reserves the date and full payment is due 30 days before the event.)',
    );
  }
  if (
    /\b(modes?\s+of\s+payment|payment\s+methods?|credit\s+card|bank\s+transfer|gcash|cash|check)\b/i.test(
      q,
    )
  ) {
    parts.push('Modes of Payment: We accept Cash, Check, Card, and Bank Transfer payments.');
  }
  if (/\b(security\s+deposit|damage\s+deposit)\b/i.test(q)) {
    parts.push(
      'Security Damage Deposit: A refundable PHP 5,000 deposit is collected 14 days before the event and refunded within 2 to 48 hours afterward when there are no damages or unpaid overtime charges.',
    );
  }
  if (/\b(reschedul\w*|rebook\w*)\b/i.test(q)) {
    parts.push(
      'Rescheduling Policy: Requests must be submitted at least 6 months prior to the original event date, subject to availability and a PHP 20,000 rescheduling fee.',
    );
  }
  if (/\b(cancel\w*|refund\w*)\b/i.test(q)) {
    parts.push(
      'Cancellation & Reservation Fee: Reservation fees used to lock in a date are non-refundable and form part of the contract price; cancellation terms depend on proximity to the event date.',
    );
  }
  if (/\b(testimoni\w*|reviews?|ratings?|reputation|trust|legit)\b/i.test(q)) {
    parts.push(
      'Client Satisfaction: Zion Events Place holds a 98% client satisfaction rating across over 500 organized events and 400 happy clients, reviewed on Approach, Food, Service, Venue, and Communication.',
    );
  }
  if (/\b(children|kids|kiddie|child)\b/i.test(q)) {
    parts.push(
      'Children Policy: Children aged 5 and below dine for free at the buffet; guests aged 6 and above are counted as regular guests.',
    );
  }
  if (/\b(hmua|pegs?|styling|motif|themes?|tracker)\b/i.test(q)) {
    parts.push(
      'Styling & Planning: We match motifs including Classic White, Pastel, Rustic, Blue, Red, Pink & White, and Lavender & White using our curated materials, and provide a shared Wedding Details Tracker plus supplier group chats for your pegs.',
    );
  }
  if (/\b(capacity|how\s+many\s+guests|max\s+pax)\b/i.test(q)) {
    parts.push(
      'Venue Capacity: Our venue comfortably accommodates 50 to 120 guests (100 guests ideal inside Selah Hall and up to 150 to 200 guests across Garden Hall / customized setups).',
    );
  }

  // Only use the multi-topic synthesizer when 2+ topics appear OR a single clear operational FAQ topic matched cleanly
  if (parts.length >= 2) {
    const prefix = formatClientNamePrefix(state);
    return `${prefix}here are the details for each of your questions:\n\n${parts.map((item) => `• ${item}`).join('\n')}\n\nPlease let me know if you would like to explore packages, check a date on our calendar, or start an inquiry.`;
  }

  if (parts.length === 1) {
    const prefix = formatClientNamePrefix(state);
    return `${prefix}${parts[0].replace(/^[A-Za-z &]+:\s*/, '')} Would you like to check available dates or explore our packages as well?`;
  }

  return null;
}

function buildNamedPackageOverview(
  pkg: OfficialPackageDefinition,
  state: ReceptionistConversation,
): ChatReply {
  const firstName = extractFirstName(state.client.name);
  const lines = [
    `${firstName ? `${firstName}, ` : ''}${pkg.name} (${pkg.subtitle}) is ${pkg.tagline}`,
    '',
    `• Official Rates: ${formatOfficialPackagePriceTextPhp(pkg)} (Excess: ${formatPhpCode(pkg.excessPaxFee)} per head)`,
    `• Venue Access: ${pkg.venueAccessSummary}`,
    `• Standout Inclusions: ${pkg.highlights.slice(0, 3).join('; ')}.`,
  ];
  if (pkg.scheduleRestriction) {
    lines.push(`• Schedule Note: ${pkg.scheduleRestriction}.`);
  }
  lines.push(
    '',
    'You can inspect the full breakdown below, ask me to compare it with another package, or start an inquiry whenever you are ready.',
  );

  return {
    kind: 'answer',
    message: lines.join('\n'),
    sources: [],
    suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Site Visit', 'Payment Schedule'],
    actions: [
      {
        type: 'start_inquiry',
        label: `Inquire: ${pkg.shortName}`,
        value: JSON.stringify({
          eventType: pkg.eventTypes[0] ?? 'Wedding',
          packageName: pkg.shortName,
        }),
      },
    ],
    context: conversationSummary(state),
  };
}

function attachDegradedNotice(
  reply: ChatReply,
  state: ReceptionistConversation,
  isDegradedOutage: boolean,
): ChatReply {
  if (!isDegradedOutage) return reply;
  const notice = state.flags.outageNoticeShown
    ? DEGRADED_AUTOMATION_SHORT_NOTICE
    : DEGRADED_AUTOMATION_NOTICE;
  state.flags.outageNoticeShown = true;
  return {
    ...reply,
    fallbackActive: true,
    degradedNotice: notice,
  };
}

/**
 * Full-capability local Zeni Fallback Brain.
 * Steps in automatically whenever n8n / Gemini is unreachable, rate-limited, or errors,
 * retaining Zeni's persona, package comparison, quote reasoning, FAQ/policy mastery,
 * calendar status, ocular visit guidance, and inquiry support.
 */
export function buildFallbackConciergeReply(input: {
  state: ReceptionistConversation;
  question: string;
  sources: ChatSource[];
  now?: Date;
  confirmedBookedDates?: ReadonlySet<string>;
  activeInquiryDates?: ReadonlySet<string>;
  isDegradedOutage: boolean;
}): ChatReply {
  const { state, sources, isDegradedOutage } = input;
  const now = input.now ?? new Date();
  const question = input.question.trim();
  const qLower = question.toLowerCase();
  const firstName = extractFirstName(state.client.name);
  const finalize = (reply: ChatReply): ChatReply => {
    const cleaned = sanitizeConciergeText(reply.message, {
      stripLeadingGreeting: state.turn > 1 && reply.kind !== 'greeting',
    });
    return attachDegradedNotice(
      {
        ...reply,
        message: cleaned || reply.message,
        context: conversationSummary(state),
      },
      state,
      isDegradedOutage,
    );
  };

  // 1. Pure greeting or appreciation
  if (
    /^(?:(?:hi+|hello+|helo|hey+|yo+|yow|hiya|howdy|sup|wassup|what'?s up|good (?:day|morning|afternoon|evening)|kumusta|kamusta)(?:[,\s]+(?:po|there|zeni|zion|everyone|guys))?)[!.,?\s]*$/i.test(
      question,
    )
  ) {
    const msg =
      state.turn <= 1
        ? `Good day${firstName ? `, ${firstName}` : ''}, and welcome to Zion Events Place. I am Zeni, your Virtual Concierge. How may I assist you today with our event packages, venue facilities, live calendar, or an inquiry?`
        : `Hello again${firstName ? `, ${firstName}` : ''}. How may I assist you next with your celebration plans at Zion Events Place?`;
    return finalize({
      kind: 'greeting',
      message: msg,
      sources: [],
      suggestions: ['Start Inquiry', 'Event Calendar', 'Packages', 'Facilities'],
      actions: [],
    });
  }

  if (
    /^(?:thanks?(?:\s+you)?(?:\s+po)?|salamat(?:\s+po)?|appreciate it)[!.,?\s]*$/i.test(question)
  ) {
    return finalize({
      kind: 'greeting',
      message: `You are most welcome${firstName ? `, ${firstName}` : ''}. It is always a pleasure to assist you. Please let me know anytime if you have more questions or would like to arrange a site visit.`,
      sources: [],
      suggestions: ['Start Inquiry', 'Arrange Site Visit', 'Event Calendar', 'Packages'],
      actions: [],
    });
  }

  // 2. Out-of-scope guardrail (3-step polite redirect)
  if (
    /\b(cook|cooking|recipe|ingredient|menudo|adobo|sinigang|pasta|bake|baking|pastry|program\w*|coding|javascript|python|debug|homework|assignment|essay|thesis|magellan|world war|planet|weather forecast|politics|bitcoin)\b/i.test(
      qLower,
    ) &&
    !/\b(venue|zion|package|wedding|debut|birthday|christening|gender reveal|christmas|catering|ocular|visit|event)\b/i.test(
      qLower,
    )
  ) {
    return finalize({
      kind: 'scope',
      message: buildOutOfScopeThreeStepReply(question),
      sources: [],
      suggestions: ['Start Inquiry', 'Packages', 'Facilities', 'Event Calendar'],
      actions: [],
    });
  }

  // 3. Internal package comparisons (custom pair/subset OR all packages)
  if (isInternalPackageComparisonQuery(question)) {
    const comparison = buildIntelligentPackageComparison(question, state, {
      inInquiryFlow: state.flags.inquiryMode,
    });
    return finalize({
      kind: 'answer',
      message: comparison.message,
      sources: [],
      suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Site Visit', 'Customize Package'],
      actions: comparison.actions,
    });
  }

  // 4. Budget / guest-count exact quote reasoning
  const reasonedQuote = buildQuoteOrBudgetReasoning(question, state);
  if (reasonedQuote) {
    return finalize(reasonedQuote);
  }

  // 5. Monthly calendar status or ocular site visit requests
  if (isMonthlyCalendarStatusRequest(question)) {
    return finalize(
      buildMonthlyCalendarStatusReply(
        state,
        question,
        now,
        input.confirmedBookedDates,
        input.activeInquiryDates,
      ),
    );
  }

  if (isOcularVisitRequest(question)) {
    return finalize(
      buildOcularVisitReply(
        state,
        question,
        now,
        input.confirmedBookedDates,
        input.activeInquiryDates,
      ),
    );
  }

  // 6. Specific named package overview
  const namedPkg = findOfficialPackageByName(question, state.booking.eventType);
  if (namedPkg) {
    return finalize(buildNamedPackageOverview(namedPkg, state));
  }

  // 7. Facility inquiries (Selah Hall, Pavilion Garden, Pool)
  if (
    /\b(selah\s*hall|pavilion\s*garden|main\s*garden|swimming\s*pool|pool\s*area|facilit\w*|spaces?|amenities)\b/i.test(
      qLower,
    ) &&
    !/\b(pet|parking|corkage|payment|cancel|reschedul)\b/i.test(qLower)
  ) {
    const spaceSummaries = publicFacilities.map(
      (space) => `• ${space.name} (${space.category}): ${space.description}`,
    );
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, ` : ''}Zion Events Place offers three signature spaces plus Venue Only rental:\n\n${spaceSummaries.join('\n')}\n\nWould you like to schedule an ocular visit to view these spaces in person?`,
      sources: [],
      suggestions: ['Arrange Site Visit', 'Packages', 'Event Calendar', 'Start Inquiry'],
      actions: [{ type: 'start_inquiry', label: 'Start Event Inquiry' }],
    });
  }

  // 8. Category-level package overview (e.g., "wedding packages", "debut packages")
  if (
    /\b(package\w*|rates?|prices?|pricing|offers?|inclusions?)\b/i.test(qLower) &&
    !/\b(payment\s+schedule|mode\w*\s+of\s+payment|due\s+date|cancel|reschedul|deposit)\b/i.test(
      qLower,
    )
  ) {
    const eventType = detectEventCategoryFromQuestion(question, state.booking.eventType);
    const list = getOfficialPackagesForBookingEvent(eventType, { includeVenueOnly: false });
    const summaryLines = list.map(
      (pkg) => `• ${pkg.name}: ${formatOfficialPackagePriceTextPhp(pkg)} — ${pkg.tagline}`,
    );
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, here` : 'Here'} are our official ${eventType} packages at Zion Events Place:\n\n${summaryLines.join('\n')}\n\nYou may ask me to compare any two tiers, compute an estimate for your guest count, or start a guided inquiry right here.`,
      sources: [],
      suggestions: ['Start Inquiry', 'Event Calendar', 'Customize Package', 'Arrange Site Visit'],
      actions: [
        {
          type: 'start_inquiry',
          label: `Start ${eventType} Inquiry`,
          value: JSON.stringify({ eventType }),
        },
      ],
    });
  }

  // 9. Multi-topic & operational FAQ synthesis (handles compound questions cleanly!)
  const multiTopic = buildMultiTopicSynthesizedAnswer(question, state);
  if (multiTopic) {
    return finalize({
      kind: 'answer',
      message: multiTopic,
      sources: [],
      suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Site Visit'],
      actions: [],
    });
  }

  // 10. About Zion / Story / Founders
  if (/\b(about|story|history|founders?|who\s+(?:are|founded)|why\s+choose)\b/i.test(qLower)) {
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, ` : ''}Zion Events Place is San Pedro City, Laguna’s premier overlooking celebration venue, blending natural panoramic views with timeless architecture across 12+ years of hospitality, 500+ organized events, and a 98% client satisfaction rating. We host only one exclusive celebration per day so every couple and family receives our team’s undivided care.`,
      sources: [],
      suggestions: ['Facilities', 'Packages', 'Client Testimonials', 'Arrange Site Visit'],
      actions: [],
    });
  }

  // 11. Hesitation / reassurance
  if (
    /\b(hesitant|undecided|not\s*sure|still\s+thinking|expensive|budget|doubt|worry)\b/i.test(
      qLower,
    )
  ) {
    return finalize({
      kind: 'objection',
      message: `${firstName ? `${firstName}, ` : ''}taking your time to plan is completely understandable. Zion Events Place offers transparent all-in packages with no hidden charges, waived corkage for lechon and chopper, an 8-person coordination team for weddings, and our indoor Selah Hall right beside the garden as a seamless rain backup. Many of our 400+ happy clients start with a relaxed, no-obligation on-site ocular visit or a quick inquiry to lock in clarity on their preferred date.`,
      sources: [],
      suggestions: ['Arrange Site Visit', 'Packages', 'Client Testimonials', 'Start Inquiry'],
      actions: [{ type: 'start_inquiry', label: 'Start Event Inquiry' }],
    });
  }

  // 12. Published source retrieval (live DB FAQs, packages, policies, terms)
  const retrieved = answerVisitor(question, sources, state.lastKnowledgeQuestion);
  if (retrieved.kind === 'answer' && retrieved.sources.length > 0) {
    const primary = retrieved.sources[0];
    const cleanExcerpt = sanitizeConciergeText(primary.excerpt).slice(0, 850);
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, ` : ''}${cleanExcerpt}\n\nPlease let me know if there is anything else you would like to clarify or if you would like to start an inquiry.`,
      sources: retrieved.sources,
      suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Site Visit'],
      actions: [],
    });
  }

  // 13. Fuzzy local FAQ match across all 36 official FAQs
  const faqMatches = scoreLocalFaqMatches(question);
  if (faqMatches.length > 0) {
    const top = faqMatches.slice(0, 2);
    const body =
      top.length === 1
        ? `${firstName ? `${firstName}, ` : ''}${top[0].answer}`
        : `${firstName ? `${firstName}, here` : 'Here'} is what I found for your questions:\n\n${top.map((item) => `• ${item.title}: ${item.answer}`).join('\n')}`;
    return finalize({
      kind: 'answer',
      message: `${body}\n\nWould you like any additional details or help checking a date on our calendar?`,
      sources: [],
      suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Site Visit'],
      actions: [],
    });
  }

  // 14. Helpful consultative fallback when question is genuinely ambiguous or custom
  const catalogNames = OFFICIAL_PACKAGES.slice(0, 3)
    .map((p) => p.shortName)
    .join(', ');
  return finalize({
    kind: 'handoff',
    message: `${firstName ? `${firstName}, ` : ''}I want to make sure I give you the most accurate answer. Could you share a little more detail about what you are planning — such as your event type, estimated guest count, or preferred date? I can help compare packages (${catalogNames}, and more), check our live calendar, answer venue and policy questions, or record your full event inquiry right here, and our coordinators are also ready to help at 0956 361 2093 / ${BRAND.contact.email}.`,
    sources: [],
    suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Site Visit'],
    actions: [
      { type: 'start_inquiry', label: 'Start Event Inquiry' },
      { type: 'show_calendar', label: 'Check Event Calendar' },
    ],
  });
}
