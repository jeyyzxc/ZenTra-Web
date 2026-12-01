import { BRAND } from '@/config/brand';
import {
  calculateOfficialPackageQuote,
  findOfficialPackageByName,
  formatOfficialPackagePriceTextPhp,
  formatPhpCode,
  getOfficialPackagesForBookingEvent,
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
import {
  classifyReplyVerbosity,
  detectConversationTone,
  extractFirstName,
  sanitizeConciergeText,
  truncateAtCompleteSentence,
} from './format-reply';
import {
  buildIntelligentPackageComparison,
  detectEventCategoryFromQuestion,
  isInternalPackageComparisonQuery,
} from './package-comparison';
import { answerVisitor } from './retrieval';
import type { ChatReply, ChatSource } from './types';

export const DEGRADED_AUTOMATION_NOTICE =
  'Notice: Our automated AI and email service is temporarily experiencing technical issues, so I am currently assisting you in backup mode. Please rest assured that I can still answer your questions accurately, compare packages, check calendar availability, record your inquiry safely in our database (with automatic sync once service returns), and pre-fill your details for the booking page.';

export const DEGRADED_AUTOMATION_SHORT_NOTICE =
  'Backup mode active: Our automated AI and email service is temporarily having issues, but I am still right here to assist accurately, save your inquiry safely in our database, and carry your details to the booking page.';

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
      suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Ocular Visit', 'Payment Schedule'],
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
        suggestions: [
          'Start Inquiry',
          'Event Calendar',
          'Customize Package',
          'Arrange Ocular Visit',
        ],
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
        message: `${firstName ? `${firstName}, ` : ''}our most accessible ${eventType} option for ${headcount} guests is ${lowest.pkg.name} at ${formatPhpCode(lowest.quote.estimatedTotal)} (or Venue Only starting at PHP 99,000 Non-Peak if you prefer bringing your own caterer). Our coordinators are also happy to explore a tailored Custom Proposal during an ocular visit.`,
        sources: [],
        suggestions: ['Start Inquiry', 'Venue Only', 'Arrange Ocular Visit', 'Contact Team'],
        actions: [{ type: 'start_inquiry', label: 'Start Event Inquiry' }],
        context: conversationSummary(state),
      };
    }
  }

  return null;
}

const FAQ_GENERIC_STOPWORDS = new Set([
  'what',
  'where',
  'when',
  'how',
  'why',
  'who',
  'which',
  'are',
  'the',
  'for',
  'your',
  'you',
  'can',
  'could',
  'would',
  'should',
  'will',
  'does',
  'did',
  'with',
  'from',
  'about',
  'have',
  'has',
  'zion',
  'events',
  'event',
  'place',
  'please',
  'tell',
  'more',
  'this',
  'that',
  'they',
  'them',
  'there',
  'here',
  'some',
  'also',
  'just',
  'really',
  'very',
  'our',
  'wedding',
  'weddings',
  'debut',
  'debuts',
  'birthday',
  'birthdays',
  'party',
  'celebration',
  'venue',
  'package',
  'packages',
  'guest',
  'guests',
  'pax',
  'people',
  'bring',
  'allowed',
  'allow',
  'offer',
  'offers',
  'provide',
  'provides',
  'include',
  'included',
  'inclusions',
  'need',
  'want',
  'book',
  'booking',
  'date',
  'dates',
  'time',
  'day',
  'days',
  'hour',
  'hours',
  'cost',
  'price',
  'prices',
  'rate',
  'rates',
  'fee',
  'fees',
  'free',
  'make',
  'get',
  'use',
  'available',
  'service',
  'services',
  'option',
  'options',
  'during',
  'before',
  'after',
  'inside',
  'outside',
  'own',
]);

function normalizeFaqToken(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function tokenizeStrictWords(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const result = new Set<string>();
  for (const w of words) {
    if (w.length < 3) continue;
    result.add(w);
    result.add(normalizeFaqToken(w));
  }
  return result;
}

function scoreLocalFaqMatches(
  question: string,
): Array<{ title: string; answer: string; score: number }> {
  const qLower = question.toLowerCase();
  const specificTokens = [
    ...new Set(
      (qLower.match(/[a-z0-9]+/g) ?? [])
        .filter((w) => w.length >= 3 && !FAQ_GENERIC_STOPWORDS.has(w))
        .map((w) => normalizeFaqToken(w)),
    ),
  ];
  // Never match an FAQ on generic filler words alone; prevents unrelated answers/hallucination.
  if (!specificTokens.length) return [];

  const allFaqs = [...publicFaqs, ...faqPageEntries];
  const scored: Array<{ title: string; answer: string; score: number }> = [];

  for (const faq of allFaqs) {
    const qWordSet = tokenizeStrictWords(`${faq.question} ${(faq.tags ?? []).join(' ')}`);
    const aWordSet = tokenizeStrictWords(faq.answer);
    let score = 0;
    let questionMatches = 0;
    let totalMatched = 0;
    for (const token of specificTokens) {
      if (qWordSet.has(token)) {
        score += 4;
        questionMatches += 1;
        totalMatched += 1;
      } else if (aWordSet.has(token)) {
        score += 1;
        totalMatched += 1;
      }
    }
    const coverage = totalMatched / specificTokens.length;
    const isReliableSingle = specificTokens.length === 1 && questionMatches === 1;
    const isReliableMulti =
      specificTokens.length >= 2 && questionMatches >= 1 && coverage >= 0.6 && score >= 5;
    if (isReliableSingle || isReliableMulti) {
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
  if (
    /\b(parking|car\s*park|park\s+(?:cars?|vehicles?)|how\s+many\s+(?:cars|vehicles)|vehicles?\s+(?:can\s+park|fit|parking))\b/i.test(
      q,
    )
  ) {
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
  if (/\bmonday\b/i.test(q) && /\b(open|close|closed|visit|ocular|available)\b/i.test(q)) {
    parts.push(
      'Monday Hours: No, Zion Events Place is closed on Mondays for venue maintenance. Visiting hours are Tuesday to Saturday (10:00 AM to 6:00 PM) and Sunday (2:00 PM to 6:00 PM), strictly by appointment.',
    );
  } else if (
    /\b(visiting\s+hours|ocular\s+hours|open\s+hours|when\s+are\s+you\s+open|schedule\s+a\s+visit)\b/i.test(
      q,
    )
  ) {
    parts.push(
      'Visiting Hours: Tuesday to Saturday from 10:00 AM to 6:00 PM, and Sunday from 2:00 PM to 6:00 PM (closed Mondays for venue maintenance). All visits are strictly by appointment.',
    );
  }
  if (
    /\b(where\s+are\s+you|where\s+is\s+zion|location|address|directions?|map|google\s*maps?|waze|pin\s*point|pinpoint|route|landmarks?|how\s+(?:do\s+i|to)\s+(?:get|go|commute|drive|reach)|located|saan)\b/i.test(
      q,
    )
  ) {
    parts.push(
      `Location & Directions: ${BRAND.address.full} — just minutes from SLEX in San Pedro, Laguna.\n${BRAND.directions.map((step) => `• ${step}`).join('\n')}\nYou may tap Open Zion Map below for our exact Google Maps pinpoint, or open Contact Map & Guide to view the map on our Contact Us page.`,
    );
  }
  if (
    /\b(contact\s+(?:info|details|us|team|zion|number)|(?:phone|mobile|telephone)\s+number|email\s+address|how\s+(?:do\s+i|to|can\s+i)\s+(?:contact|reach|call|message)|reach\s+out)\b/i.test(
      q,
    )
  ) {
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
    const directAnswer = parts[0].replace(/^[A-Za-z &]+:\s*/, '');
    if (classifyReplyVerbosity(question) === 'concise') {
      return `${prefix}${directAnswer}`;
    }
    return `${prefix}${directAnswer} Would you like to check available dates or explore our packages as well?`;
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
    suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Ocular Visit', 'Payment Schedule'],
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
      message: `You are most welcome${firstName ? `, ${firstName}` : ''}. It is always a pleasure to assist you. Please let me know anytime if you have more questions or would like to arrange an ocular visit.`,
      sources: [],
      suggestions: ['Start Inquiry', 'Arrange Ocular Visit', 'Event Calendar', 'Packages'],
      actions: [],
    });
  }

  // 1B. Emotional intelligence: sincere sympathy, calming empathy, playful wit, & joyful warmth
  const tone = detectConversationTone(question);
  const hasSubstantiveVenueQuery =
    /\b(package\w*|rates?|prices?|pricing|how much|compare|calendar|availab\w*|park\w*|pet\w*|corkage|payment|hours?|address|location|direction\w*|ocular|facilities|selah|pavilion|pool)\b/i.test(
      qLower,
    );

  if (tone === 'sympathetic') {
    const isBereavement =
      /\b(passed\s+away|died|death|funeral|memorial|condolence|grieving|mourning|lost\s+(?:my|our)\s+(?:mom|mother|dad|father|parent|grandma|grandpa|lola|lolo|sibling|brother|sister|partner|spouse|child|baby|friend|pet))\b/i.test(
        qLower,
      );
    const mentionsReschedule =
      /\b(reschedul\w*|cancel\w*|postpon\w*|rebook\w*|move\s+(?:the\s+)?date)\b/i.test(qLower);
    const opening = isBereavement
      ? `${firstName ? `${firstName}, I` : 'I'} am so truly sorry for your loss. Losing someone you love is deeply painful, and my heartfelt thoughts are with you and your family during this difficult time.`
      : `${firstName ? `${firstName}, I` : 'I'} am truly sorry to hear what you and your loved ones are going through right now. Your family's health and peace of mind always come first, far ahead of any event timeline.`;
    const reschedNote = mentionsReschedule
      ? '\n\nJust for your peace of mind whenever you are ready: Zion allows a one-time free rebooking within 6 months with at least 45 days’ notice, and our admin team will gladly walk through your options with care.'
      : '';
    return finalize({
      kind: 'answer',
      message: `${opening}\n\nPlease take things gently and at your own pace—there is zero rush here. Whenever you feel ready, whether weeks or months from now, I will be right here to support you quietly and warmly.${reschedNote}`,
      sources: [],
      suggestions: ['Rescheduling Policy', 'Event Calendar', 'Arrange Ocular Visit'],
      actions: [],
    });
  }

  if (tone === 'empathetic' && !hasSubstantiveVenueQuery) {
    const isBudgetWorry = /\b(budget|afford|cost|money|expensive|price)\b/i.test(qLower);
    const msg = isBudgetWorry
      ? `Take a deep breath${firstName ? `, ${firstName}` : ''}—it is completely normal to feel overwhelmed when balancing a meaningful celebration with a real budget. You do not have to figure everything out all at once.\n\nLet us take this just one simple step at a time. Share a rough guest count or target budget whenever you feel ready, and I will calmly help you find the best-value option at Zion with zero pressure.`
      : `Take a deep breath${firstName ? `, ${firstName}` : ''}—planning a big milestone is a lot to carry, and it is completely understandable to feel overwhelmed right now. You do not have to juggle every detail alone.\n\nLet us take this just one simple step at a time. Share just one thing on your mind—your target month, rough guest count, or even a relaxed walk around the venue—and I will gently guide you from there.`;
    return finalize({
      kind: 'answer',
      message: msg,
      sources: [],
      suggestions: ['Packages', 'Arrange Ocular Visit', 'Event Calendar', 'Start Inquiry'],
      actions: [],
    });
  }

  const isExplicitJokeOrTease =
    /\b(knock\s+knock|tell\s+(?:me\s+)?a(?:\s+\w+){0,2}\s+joke|got\s+any\s+jokes?|wedding\s+joke|joke\s+(?:for\s+me|lang|only)?|accept\s+(?:hugs|kisses|smiles|exposure|love|kidney|soul)|pay\s+(?:with|in)\s+(?:hugs|kisses|smiles|exposure|love|monopoly|good\s+vibes)|(?:rent|book)\s+.*(?:for\s+)?(?:1|5|10|20|50)\s*pesos?|marry\s+myself|will\s+you\s+marry\s+me|are\s+you\s+single|do\s+you\s+(?:sleep|eat|have\s+a\s+boyfriend|have\s+a\s+crush)|crash\s+(?:the|my)\s+wedding|runaway\s+(?:bride|groom)|zombie\s+apocalypse|alien\s+invasion|why\s+did\s+the\s+(?:bride|groom|cake|wedding|chicken))\b/i.test(
      qLower,
    );

  if (tone === 'playful' && (isExplicitJokeOrTease || !hasSubstantiveVenueQuery)) {
    let playfulMsg: string;
    if (
      /\b(hugs|kisses|smiles|exposure|love|kidney|soul|monopoly|good\s+vibes|(?:1|5|10|20|50)\s*pesos?)\b/i.test(
        qLower,
      )
    ) {
      playfulMsg = `Haha, if hugs and good vibes counted as downpayment${firstName ? `, ${firstName}` : ''}, our team in San Pedro, Laguna would be the richest and happiest crew around! Hugs are always free on the house, though official reservations do still use PHP via Cash, GCash, Maya, or Bank Transfer (and a PHP 5,000 pencil-booking deposit if you want to hold a date while deciding).\n\nWhenever you are ready to talk real numbers or take a relaxed tour of Zion, I am right here!`;
    } else if (/\bknock\s+knock\b/i.test(qLower)) {
      playfulMsg = `Ooh, I love a good knock-knock joke${firstName ? `, ${firstName}` : ''}! Who's there?`;
    } else if (
      /\b(tell\s+(?:me\s+)?a(?:\s+\w+){0,2}\s+joke|got\s+any\s+jokes?|wedding\s+joke)\b/i.test(
        qLower,
      )
    ) {
      playfulMsg = `Challenge accepted${firstName ? `, ${firstName}` : ''}! Why did the wedding cake burst into tears? Because it was in tiers! Haha—I promise our event coordination at Zion is much smoother than my dad jokes.\n\nWhenever you are ready to explore packages, peek at open dates, or arrange a visit, just let me know!`;
    } else if (
      /\b(will\s+you\s+marry\s+me|marry\s+myself|are\s+you\s+single|boyfriend|crush|do\s+you\s+(?:sleep|eat))\b/i.test(
        qLower,
      )
    ) {
      playfulMsg = `Haha, flattered${firstName ? `, ${firstName}` : ''}! I am happily devoted to hosting unforgettable celebrations at Zion Events Place—plus I run on pure hospitality and zero sleep so I never miss a message.\n\nNow, whose big day are we actually celebrating? I would love to help you explore packages or check our calendar!`;
    } else if (/\b(zombie|alien|runaway|crash)\b/i.test(qLower)) {
      playfulMsg = `Haha, love that imagination${firstName ? `, ${firstName}` : ''}! Our 24-hour guarded gated estate with CCTV and backup generator keeps celebrations remarkably peaceful—though I admit our standard contract does not cover zombie apocalypses just yet.\n\nIf you are planning a slightly calmer celebration (or want to scout the grounds on an ocular visit), I am happy to help!`;
    } else {
      playfulMsg = `Haha, you got me there${firstName ? `, ${firstName}` : ''}! I love keeping planning light and fun—celebrations should feel joyful, never stiff.\n\nWhenever you feel like exploring packages, checking open dates, or dropping by Zion for a tour, just say the word!`;
    }
    return finalize({
      kind: 'answer',
      message: playfulMsg,
      sources: [],
      suggestions: ['Packages', 'Event Calendar', 'Arrange Ocular Visit', 'Book an Event'],
      actions: [],
    });
  }

  if (tone === 'celebratory' && !hasSubstantiveVenueQuery) {
    return finalize({
      kind: 'answer',
      message: `Warmest congratulations${firstName ? `, ${firstName}` : ''}! What a wonderful milestone—I am genuinely thrilled for you and your loved ones.\n\nWhenever you are ready to dream up the celebration, I can walk you through our packages, check open dates on our live calendar, or arrange a relaxed visit to tour Zion in person.`,
      sources: [],
      suggestions: ['Packages', 'Event Calendar', 'Arrange Ocular Visit', 'Book an Event'],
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
      suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Ocular Visit', 'Customize Package'],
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

  // 7. Facility inquiries (Selah Hall, Garden Hall, Pool)
  const asksUnverifiedSpecificFeature =
    /\b(helipad|helicopter|elevator|wheelchair|ramp|halal|kosher|vegan|vegetarian|karaoke|videoke|drone|priest|pastor|bridal\s+car|valet|shuttle|hotel|airport|babysit\w*|daycare|wi-?fi|internet|livestream|live\s*stream|firework\w*\s+from\s+outside|outside\s+firework\w*)\b/i.test(
      qLower,
    );
  if (
    !asksUnverifiedSpecificFeature &&
    /\b(selah\s*hall|garden\s*hall|pavilion\s*garden|main\s*garden|swimming\s*pool|pool\s*area|facilit\w*|spaces?|settings?|amenities)\b/i.test(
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
      suggestions: ['Arrange Ocular Visit', 'Packages', 'Event Calendar', 'Start Inquiry'],
      actions: [{ type: 'start_inquiry', label: 'Start Event Inquiry' }],
    });
  }

  // 8. Category-level package overview (e.g., "wedding packages", "debut packages")
  // Do not dump the full package catalog when the client is asking a narrow yes/no question
  // about a specific unverified feature/inclusion (e.g. "Is a bridal car included?").
  const asksBroadPackageCatalog =
    /\b(package\w*|rates?|prices?|pricing|offers?|inclusions?)\b/i.test(qLower) &&
    !/\b(payment\s+schedule|mode\w*\s+of\s+payment|due\s+date|cancel|reschedul|deposit)\b/i.test(
      qLower,
    ) &&
    !asksUnverifiedSpecificFeature &&
    (!/^(?:is|are|do\s+you\s+(?:offer|provide|include|have)|does\s+(?:the|your)\s+package)\b/i.test(
      qLower,
    ) ||
      (/\b(what\s+(?:are\s+)?(?:your\s+)?packages?|wedding|debut|birthday|christening|gender\s*reveal|christmas|venue\s*only|rates?|prices?|pricing|packages?)\b/i.test(
        qLower,
      ) &&
        !/\b(included\s+in|include\s+(?:a|an|the))\b/i.test(qLower)));

  if (asksBroadPackageCatalog) {
    const eventType = detectEventCategoryFromQuestion(question, state.booking.eventType);
    const list = getOfficialPackagesForBookingEvent(eventType, { includeVenueOnly: false });
    const summaryLines = list.map(
      (pkg) => `• ${pkg.name}: ${formatOfficialPackagePriceTextPhp(pkg)} — ${pkg.tagline}`,
    );
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, here` : 'Here'} are our official ${eventType} packages at Zion Events Place:\n\n${summaryLines.join('\n')}\n\nYou may ask me to compare any two tiers, compute an estimate for your guest count, or start a guided inquiry right here.`,
      sources: [],
      suggestions: ['Start Inquiry', 'Event Calendar', 'Customize Package', 'Arrange Ocular Visit'],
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
      suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Ocular Visit'],
      actions: [],
    });
  }

  // 10. About Zion / Story / Founders
  if (/\b(about|story|history|founders?|who\s+(?:are|founded)|why\s+choose)\b/i.test(qLower)) {
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, ` : ''}Zion Events Place is San Pedro City, Laguna’s premier overlooking celebration venue, blending natural panoramic views with timeless architecture across 12+ years of hospitality, 500+ organized events, and a 98% client satisfaction rating. We host only one exclusive celebration per day so every couple and family receives our team’s undivided care.`,
      sources: [],
      suggestions: ['Facilities', 'Packages', 'Client Testimonials', 'Arrange Ocular Visit'],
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
      suggestions: ['Arrange Ocular Visit', 'Packages', 'Client Testimonials', 'Start Inquiry'],
      actions: [{ type: 'start_inquiry', label: 'Start Event Inquiry' }],
    });
  }

  // 12. Published source retrieval (live DB FAQs, packages, policies, terms)
  // Only carry previous question context on explicit short follow-ups so prior topics
  // never bleed into unrelated new questions.
  const isShortFollowUp =
    question.split(/\s+/).length <= 5 &&
    /\b(it|that|those|these|them|more|inclusions|price|cost|hours?)\b/i.test(qLower);
  const retrieved = answerVisitor(
    question,
    sources,
    isShortFollowUp ? state.lastKnowledgeQuestion : '',
  );
  if (
    !asksUnverifiedSpecificFeature &&
    retrieved.kind === 'answer' &&
    retrieved.sources.length > 0
  ) {
    const primary = retrieved.sources[0];
    const cleanExcerpt = truncateAtCompleteSentence(sanitizeConciergeText(primary.excerpt), 1200);
    return finalize({
      kind: 'answer',
      message: `${firstName ? `${firstName}, ` : ''}${cleanExcerpt}\n\nPlease let me know if there is anything else you would like to clarify.`,
      sources: retrieved.sources,
      suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Ocular Visit'],
      actions: [],
    });
  }

  // 13. Strict local FAQ match across all official FAQs (requires specific non-generic overlap)
  const faqMatches = asksUnverifiedSpecificFeature ? [] : scoreLocalFaqMatches(question);
  if (faqMatches.length > 0) {
    const isConcise = classifyReplyVerbosity(question) === 'concise';
    const top = faqMatches.slice(0, isConcise ? 1 : 2);
    const body =
      top.length === 1
        ? `${firstName ? `${firstName}, ` : ''}${top[0].answer}`
        : `${firstName ? `${firstName}, here` : 'Here'} is what I found for your questions:\n\n${top.map((item) => `• ${item.title}: ${item.answer}`).join('\n')}`;
    return finalize({
      kind: 'answer',
      message: isConcise
        ? body
        : `${body}\n\nPlease let me know if you need any further clarification on this.`,
      sources: [],
      suggestions: ['Start Inquiry', 'Packages', 'Event Calendar', 'Arrange Ocular Visit'],
      actions: [],
    });
  }

  // 14. Grounded, honest fallback: NEVER invent facts, NEVER dump unrelated info,
  //     and NEVER ask unrelated intake questions when a specific unverified detail was asked.
  const looksLikeSpecificQuestion =
    /\?$|^(?:do|does|did|is|are|can|could|will|would|what|how|where|when|who|which)\b/i.test(
      question,
    );
  const groundedMessage = looksLikeSpecificQuestion
    ? `${firstName ? `${firstName}, ` : ''}I want to be completely honest and accurate with you—I do not have that exact detail verified in Zion Events Place’s published information, so I would rather not guess or give you the wrong answer.\n\nOur coordinators can confirm this directly for you at 0956 361 2093 / 0929 532 9582 or ${BRAND.contact.email}, or through our Contact page. If you would like to rephrase or ask about another Zion package, space, or venue policy, I am right here to help.`
    : `${firstName ? `${firstName}, ` : ''}I want to make sure I address your exact question accurately. Could you please clarify what specific detail about Zion Events Place you are asking about? Our coordinators are also happy to assist directly at 0956 361 2093 / ${BRAND.contact.email}.`;

  return finalize({
    kind: 'handoff',
    message: groundedMessage,
    sources: [],
    suggestions: ['Packages', 'Facilities', 'Event Calendar', 'Contact Team'],
    actions: [{ type: 'request_human', label: 'Ask the Zion Team' }],
    links: [{ label: 'Contact the Zion Team', href: '/contact#message-us', emphasis: 'primary' }],
  });
}
