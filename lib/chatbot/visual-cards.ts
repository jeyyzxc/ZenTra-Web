import { BRAND } from '@/config/brand';
import {
  formatPhp,
  getOfficialCategoryBySlug,
  getOfficialPackagesForBookingEvent,
  OFFICIAL_PACKAGES,
  type BookingEventTypeId,
  type OfficialPackageDefinition,
} from '@/config/official-packages';
import { publicFacilities } from '@/config/public-facilities';
import { buildBookingAutoFillHref } from './concierge-enhancements';
import { isInternalPackageComparisonQuery } from './package-comparison';
import type {
  ChatReply,
  ChatReplyLink,
  ChatReplyWidget,
  ConversationSummary,
  VisualFacilityCardItem,
  VisualPackageCardItem,
} from './types';

function toVisualPackageCard(pkg: OfficialPackageDefinition): VisualPackageCardItem {
  const category = getOfficialCategoryBySlug(pkg.categorySlug);
  const eventType = pkg.eventTypes[0] ?? 'Wedding';
  const params = new URLSearchParams();
  params.set('eventType', eventType);
  if (pkg.categorySlug !== 'venue-only') {
    params.set('packageTier', pkg.shortName);
  }

  return {
    id: pkg.id,
    shortName: pkg.shortName,
    name: pkg.name,
    subtitle: pkg.subtitle,
    badge: pkg.badge,
    eventType,
    imageSrc: pkg.imageSrc,
    imageAlt: pkg.imageAlt,
    tagline: pkg.tagline,
    priceTiers: pkg.paxTiers.map((tier) => ({
      label: tier.label ?? `${tier.pax} pax`,
      priceLabel: formatPhp(tier.price),
    })),
    excessLabel: `+${formatPhp(pkg.excessPaxFee)} / excess head`,
    venueAccess: pkg.venueAccessSummary,
    hoursLabel: `${pkg.checkInTime} – ${pkg.checkOutTime}`,
    scheduleNote: pkg.scheduleRestriction,
    highlights: [...pkg.highlights],
    inclusionGroups: pkg.inclusionGroups.map((group) => ({
      category: group.category,
      items: [...group.items],
    })),
    policyNotes: [...pkg.policyNotes, ...(pkg.exclusions ?? []), ...(pkg.paymentTerms ?? [])],
    bookingHref: `/booking?${params.toString()}`,
    detailsHref: category?.routeHref ?? '/booking',
  };
}

function buildFacilityCardItems(): VisualFacilityCardItem[] {
  return publicFacilities.map((space) => ({
    id: space.id,
    number: space.number,
    name: space.name,
    category: space.category,
    badge: space.isNew ? 'New' : undefined,
    description: space.description,
    imageSrc: space.imageSrc,
    imageAlt: space.imageAlt,
    features: space.features.map((feature) => feature.label),
    detailsHref: `/facilities#setting-${space.number}`,
    bookingHref: '/booking',
  }));
}

const NARROW_POLICY_ONLY_PATTERN =
  /\b(pet\w*|dog\w*|cat\w*|cancel\w*|reschedul\w*|rebook\w*|refund\w*|security\s+deposit|damage\s+deposit|where\s+are\s+you\s+located|directions?|address|map|landmark|corkage\s+only|overtime|crew\s+meal|pegs?|wedding\s+tracker|testimoni\w*|reviews?|ratings?|who\s+founded|story|history)\b/i;

function detectRequestedPackageSelection(
  question: string,
  replyMessage: string,
): {
  title: string;
  subtitle: string;
  packages: OfficialPackageDefinition[];
  initialPackageId?: string;
} | null {
  const q = question.toLowerCase();
  const combined = `${q} ${replyMessage.toLowerCase()}`;

  // Avoid showing package cards on narrow non-package policy/location/testimony queries
  if (
    NARROW_POLICY_ONLY_PATTERN.test(q) &&
    !/\b(package\w*|rates?|prices?|pricing|venue\s+only|inclusions?)\b/i.test(q)
  ) {
    return null;
  }

  // 1. Specific Venue Only inquiry
  if (/\b(venue\s+only|venue\s+rental|rent\s+(?:the\s+)?venue|space\s+only)\b/i.test(q)) {
    const venueOnly = OFFICIAL_PACKAGES.find((pkg) => pkg.categorySlug === 'venue-only');
    if (venueOnly) {
      return {
        title: 'Venue Only Rental',
        subtitle: 'Fixed seasonal pricing for Selah Hall, The Garden & Skyline Garden',
        packages: [venueOnly],
        initialPackageId: venueOnly.id,
      };
    }
  }

  // 2. Specific named packages
  const specificPackageMatchers: Array<{ pattern: RegExp; event: BookingEventTypeId; id: string }> =
    [
      { pattern: /\bintimate\s+wedding\b/i, event: 'Wedding', id: 'wedding-intimate' },
      { pattern: /\bzion\s+ultimate\b/i, event: 'Wedding', id: 'wedding-zion-ultimate' },
      {
        pattern: /\bzion\s+premium\s+hassle/i,
        event: 'Debut',
        id: 'debut-zion-premium-hassle-free',
      },
      { pattern: /\bzion\s+premium\b/i, event: 'Wedding', id: 'wedding-zion-premium' },
      { pattern: /\bzion\s+classic\b/i, event: 'Wedding', id: 'wedding-zion-classic' },
      { pattern: /\bzion\s+prestige\b/i, event: 'Birthday', id: 'birthday-zion-prestige' },
      { pattern: /\bstarry\s+night\b/i, event: 'Christmas Party', id: 'christmas-starry-night' },
      {
        pattern: /\bpremium\s+gender\s+reveal\b/i,
        event: 'Gender Reveal',
        id: 'gender-reveal-premium',
      },
      {
        pattern: /\bclassic\s+gender\s+reveal\b/i,
        event: 'Gender Reveal',
        id: 'gender-reveal-classic',
      },
    ];

  for (const matcher of specificPackageMatchers) {
    if (matcher.pattern.test(q)) {
      const list = getOfficialPackagesForBookingEvent(matcher.event, { includeVenueOnly: false });
      return {
        title: `${matcher.event} Packages`,
        subtitle: 'Explore official rates, guest tiers, and complete inclusions',
        packages: list,
        initialPackageId: matcher.id,
      };
    }
  }

  const asksAboutPackageOrPricing =
    /\b(package\w*|price\w*|pricing|rate\w*|cost\w*|magkano|presyo|inclusion\w*|catering|offer\w*|menu|tier\w*|customiz\w*)\b/i.test(
      q,
    );

  // 3. Event-specific package queries
  const eventChecks: Array<{ pattern: RegExp; event: BookingEventTypeId; title: string }> = [
    {
      pattern: /\b(wedding\w*|kasal|bridal|bride|groom)\b/i,
      event: 'Wedding',
      title: 'Wedding Packages',
    },
    { pattern: /\b(debut\w*|18th)\b/i, event: 'Debut', title: 'Debut Packages' },
    {
      pattern: /\b(birthday\w*|milestone\w*|anniversar\w*)\b/i,
      event: 'Birthday',
      title: 'Birthday & Milestone Packages',
    },
    {
      pattern: /\b(gender\s*reveal)\b/i,
      event: 'Gender Reveal',
      title: 'Gender Reveal Packages',
    },
    {
      pattern: /\b(christening|baptism\w*)\b/i,
      event: 'Christening',
      title: 'Christening Packages',
    },
    {
      pattern: /\b(christmas|corporate\s+party|holiday\s+party|year-?end)\b/i,
      event: 'Christmas Party',
      title: 'Christmas & Corporate Packages',
    },
  ];

  for (const check of eventChecks) {
    if (
      check.pattern.test(q) &&
      (asksAboutPackageOrPricing || /\b(tell me|show|explore|about)\b/i.test(q))
    ) {
      const list = getOfficialPackagesForBookingEvent(check.event, { includeVenueOnly: false });
      if (list.length > 0) {
        return {
          title: check.title,
          subtitle: 'Switch between official tiers to view rates and full inclusions',
          packages: list,
          initialPackageId: list[0].id,
        };
      }
    }
  }

  // 4. General packages & pricing overview (e.g., "Packages", "Package prices and rates")
  if (
    asksAboutPackageOrPricing &&
    !/\b(payment\s+schedule|mode\w*\s+of\s+payment|due\s+date|bank|gcash|maya)\b/i.test(q)
  ) {
    const featuredIds = [
      'wedding-zion-classic',
      'wedding-zion-premium',
      'wedding-zion-ultimate',
      'debut-zion-premium-hassle-free',
      'birthday-zion-essential',
      'gender-reveal-classic',
      'christening-package',
      'christmas-starry-night',
      'venue-only-package',
    ];
    const list = featuredIds
      .map((id) => OFFICIAL_PACKAGES.find((pkg) => pkg.id === id))
      .filter((pkg): pkg is OfficialPackageDefinition => Boolean(pkg));

    // If reply specifically highlighted Venue Only, focus it first
    const venueFocused = /\bvenue only\b/i.test(combined) && /\b99,000|115,000\b/.test(combined);
    return {
      title: 'Official Zion Event Packages',
      subtitle: 'Tap any package below to preview rates, guest tiers, and inclusions',
      packages: list,
      initialPackageId: venueFocused ? 'venue-only-package' : list[0]?.id,
    };
  }

  return null;
}

function detectFacilityShowcase(
  question: string,
): Extract<ChatReplyWidget, { type: 'facility_showcase' }> | null {
  const q = question.toLowerCase();
  if (
    !/\b(facilit\w*|selah|garden\s+hall|pavilion|main\s+garden|skyline\s+garden|pool|swimming|rain\s+backup|backup\s+venue|indoor\s+hall|venue\s+capacity|spaces?|settings?|amenities|suite\s+room)\b/i.test(
      q,
    )
  ) {
    return null;
  }

  let initialFacilityId = 'selah-hall';
  if (/\b(pavilion|garden\s+hall|garden|outdoor)\b/i.test(q) && !/\bselah\b/i.test(q)) {
    initialFacilityId = 'pavilion-garden';
  } else if (
    /\b(pool|swimming|waterside)\b/i.test(q) &&
    !/\bselah|pavilion|garden\s+hall\b/i.test(q)
  ) {
    initialFacilityId = 'pool';
  } else if (/\bvenue\s+only\b/i.test(q)) {
    initialFacilityId = 'venue-only';
  }

  return {
    type: 'facility_showcase',
    title: 'Zion Events Place Facilities',
    subtitle: 'Preview Selah Hall, Garden Hall, and The Pool & Scenic Grounds',
    initialFacilityId,
    facilities: buildFacilityCardItems(),
  };
}

function detectBookingGuide(
  question: string,
  reply: ChatReply,
  context?: ConversationSummary | null,
): Extract<ChatReplyWidget, { type: 'booking_guide' }> | null {
  const q = question.toLowerCase();
  const isBookingOrOcularQuery =
    /\b(how\s+(?:do\s+i|to)\s+book|booking\s+process|how\s+booking\s+works|reserve\s+(?:a|the|my)\s+(?:date|venue|event)|ocular(?:\s+visit)?|site\s+visit|arrange\s+an?\s+(?:ocular\s+|site\s+)?visit|schedule\s+an?\s+(?:ocular\s+)?visit|venue\s+viewing|visiting\s+hours|tour\s+the\s+venue)\b/i.test(
      q,
    );

  if (!isBookingOrOcularQuery) return null;

  const isOcular = /\b(ocular|site\s+visit|visiting\s+hours|viewing|tour)\b/i.test(q);
  const ticketMatch = reply.message.match(/\b(ZION-TKT-[A-Z0-9]+)\b/);

  return {
    type: 'booking_guide',
    title: isOcular ? 'Arrange Your Ocular Visit' : 'How to Book at Zion Events Place',
    subtitle: isOcular
      ? 'Choose a date and time to tour Zion Events Place'
      : 'Complete your booking details to reserve your date',
    visitingHours: 'Tue–Sat 10:00 AM–6:00 PM · Sun 2:00 PM–6:00 PM (Closed Mondays)',
    location: BRAND.address.lines.join(', '),
    ticketNumber: context?.ticketNumber ?? ticketMatch?.[1],
    targetDateReadable: context?.date || undefined,
    steps: isOcular
      ? [
          {
            number: '01',
            title: 'Select Date & Time',
            detail: 'Choose an open date and viewing time slot.',
          },
          {
            number: '02',
            title: 'Share Visitor Details',
            detail: 'Provide your contact info and optional arrival photo.',
          },
          {
            number: '03',
            title: 'Arrive with Your Pass',
            detail: 'Present your reference code at the entrance gate.',
          },
        ]
      : [
          {
            number: '01',
            title: 'Choose Celebration & Guests',
            detail: 'Select your event type, theme or Venue Only, and guest count.',
          },
          {
            number: '02',
            title: 'Pick Your Event Date',
            detail: 'Check live availability and choose your preferred date.',
          },
          {
            number: '03',
            title: 'Reserve Your Date',
            detail: 'Select a package and submit your reservation downpayment.',
          },
        ],
    bookingHref: buildBookingAutoFillHref(context),
    contactHref: '/contact#message-us',
  };
}

/**
 * Automatically derives relevant, deduplicated, clickable Zion page links based on
 * what Zeni talked about and what the client asked, ensuring Zeni never references
 * an action or page without providing the link directly below.
 */
export function resolveContextualReplyLinks(reply: ChatReply, question = ''): ChatReplyLink[] {
  const widgetType = reply.widget?.type;
  const isSelfContainedFlowOrSummary =
    widgetType === 'booking_journey' ||
    widgetType === 'inquiry_form' ||
    widgetType === 'event_selector' ||
    widgetType === 'package_selector' ||
    widgetType === 'guest_selector' ||
    widgetType === 'direct_booking_form' ||
    widgetType === 'site_visit_form' ||
    widgetType === 'booking_confirmation' ||
    widgetType === 'site_visit_summary' ||
    widgetType === 'inquiry_summary';

  if (reply.kind === 'scope' || reply.kind === 'greeting' || isSelfContainedFlowOrSummary) {
    return reply.links ? [...reply.links] : [];
  }

  // Package comparisons carry their own direct choice actions; avoid piling generic page links underneath.
  if (isInternalPackageComparisonQuery(question)) {
    return reply.links ? [...reply.links] : [];
  }

  const combined = `${question} ${reply.message}`.toLowerCase();
  const links: ChatReplyLink[] = [...(reply.links ?? [])];
  const seen = new Set<string>(links.map((item) => item.href));

  const addLink = (
    label: string,
    href: string,
    emphasis: 'primary' | 'secondary' = 'secondary',
    external?: boolean,
  ) => {
    if (seen.has(href)) return;
    seen.add(href);
    links.push({ label, href, emphasis, ...(external ? { external: true } : {}) });
  };

  // 1. Direct Zion Pinpoint Map & Directions links whenever location, map, or visit guidance is requested
  const mentionsDirectionsOrMap =
    /\b(directions?|google\s*maps?|waze|pin\s*point|pinpoint|map|how\s+(?:do\s+i|to)\s+(?:get|go|commute|drive|reach)\s+(?:there|to\s+zion)|route|landmarks?|where\s+(?:are\s+you|is\s+zion)|location|located|address|saan(?:\s+po)?|father\s*masi|fr\.?\s*masi|holiday\s+hills|san\s+antonio|923p|slex\s+san\s+pedro|visit\s+date:|visiting\s+hours)\b/i.test(
      combined,
    ) ||
    reply.sources.some(
      (source) =>
        source.href === '/contact#zion-map' || /\b(location|directions?)\b/i.test(source.title),
    );

  if (mentionsDirectionsOrMap) {
    addLink('Open Zion Map', BRAND.maps.directionsUrl, 'primary', true);
    addLink('Contact Map & Guide', '/contact#zion-map', 'secondary');
  }

  // 2. Explicit Contact / Coordinator / Ocular / Directions / Location mentions
  const mentionsContact =
    reply.kind === 'handoff' ||
    /\b(contact\s+the\s+zion\s+team|contact\s+page|contact\s+us|message\s+our\s+coordinators|message\s+the\s+team|reach\s+(?:out|our\s+coordinators)|call|email|ocular|site\s+visit|visiting\s+hours|directions?|address|san\s+pedro|located|where\s+are\s+you|human|staff|coordinator)\b/i.test(
      combined,
    ) ||
    reply.sources.some((source) => source.href.startsWith('/contact'));

  if (mentionsContact && widgetType !== 'booking_guide') {
    addLink('Contact the Zion Team', '/contact#message-us');
  }

  // 2. Direct Event Package Pages (when not already embedded inside package_showcase)
  if (widgetType !== 'package_showcase') {
    if (
      /\b(wedding\w*|zion\s+classic|zion\s+premium|zion\s+ultimate|intimate\s+wedding)\b/i.test(
        combined,
      )
    ) {
      addLink('Wedding Packages', '/events/weddings');
    } else if (/\b(debut\w*|18th\s+birthday)\b/i.test(combined)) {
      addLink('Debut Packages', '/events/debuts');
    } else if (/\b(birthday\w*|zion\s+prestige)\b/i.test(combined)) {
      addLink('Birthday Packages', '/events/birthdays');
    } else if (/\b(gender\s*reveal)\b/i.test(combined)) {
      addLink('Gender Reveal Packages', '/events/gender-reveal');
    } else if (/\b(christening|baptism\w*)\b/i.test(combined)) {
      addLink('Christening Packages', '/events/christening');
    } else if (/\b(christmas|starry\s+night)\b/i.test(combined)) {
      addLink('Christmas Party Packages', '/events/christmas-party');
    }
  }

  // 3. Facilities & Venue Only links (when not already inside facility_showcase)
  if (widgetType !== 'facility_showcase') {
    if (/\b(venue\s+only|venue\s+rental)\b/i.test(combined) && widgetType !== 'package_showcase') {
      addLink('Venue Only Details', '/facilities#venue-only');
    } else if (
      /\b(facilit\w*|selah\s+hall|garden\s+hall|pavilion\s+garden|main\s+garden|swimming\s+pool|skyline\s+garden)\b/i.test(
        combined,
      )
    ) {
      addLink('Explore Facilities', '/facilities');
    }
  }

  // 4. Testimonies & Gallery links
  if (
    /\b(testimoni\w*|client\s+reviews?|customer\s+reviews?|guest\s+reviews?|couple\s+reviews?|reviews?\s+(?:from|of|about)|ratings?)\b/i.test(
      combined,
    )
  ) {
    addLink('Read Client Testimonies', '/testimonies');
  }
  if (
    /\b(gallery|photos?|pictures?|portfolio)\b/i.test(combined) &&
    !/\bphotobooth\b/i.test(combined)
  ) {
    addLink('View Event Gallery', '/gallery');
  }

  // 5. Book Now link (when booking/reservation is discussed and not already shown inside a card CTA)
  const hasBuiltInBookingCta =
    widgetType === 'package_showcase' ||
    widgetType === 'facility_showcase' ||
    widgetType === 'booking_guide';
  const mentionsBooking =
    /\b(book\s+now|proceed\s+to\s+book|official\s+booking|lock\s+in|reserve\s+your\s+date|downpayment|reservation\s+fee)\b/i.test(
      combined,
    );
  const ctx = reply.context;
  const hasCompleteInquiry = Boolean(
    ctx?.inquiryFinalized ||
    (ctx &&
      ctx.name &&
      ctx.email &&
      ctx.phone &&
      ctx.eventType &&
      ctx.packageName &&
      ctx.guests &&
      ctx.date),
  );

  if (
    !hasBuiltInBookingCta &&
    reply.kind !== 'escalation' &&
    (mentionsBooking || hasCompleteInquiry)
  ) {
    addLink(
      hasCompleteInquiry ? 'Proceed to Book Now' : 'Book Now',
      buildBookingAutoFillHref(ctx),
      'primary',
    );
  }

  return links.slice(0, 3);
}

/**
 * Enriches conversational replies with interactive visual showcase containers
 * (for packages, facilities, and booking/ocular guides) and automatically attaches
 * applicable Zion page links so replies stay concise, visual, and complete.
 */
export function enrichReplyWithVisualsAndLinks(
  reply: ChatReply,
  question: string,
  options: { condenseLongCopy?: boolean } = {},
): ChatReply {
  const condenseLongCopy = options.condenseLongCopy ?? process.env.NODE_ENV !== 'test';
  const nextReply: ChatReply = { ...reply };

  if (
    !nextReply.widget &&
    nextReply.kind !== 'greeting' &&
    nextReply.kind !== 'scope' &&
    nextReply.kind !== 'escalation' &&
    nextReply.kind !== 'handoff'
  ) {
    // Package comparisons belong cleanly in Zeni's prose + compact quick actions,
    // never duplicated by a heavy package showcase card below the comparison.
    const isComparison = isInternalPackageComparisonQuery(question);
    const packageMatch = isComparison
      ? null
      : detectRequestedPackageSelection(question, nextReply.message);
    if (packageMatch) {
      nextReply.widget = {
        type: 'package_showcase',
        title: packageMatch.title,
        subtitle: packageMatch.subtitle,
        initialPackageId: packageMatch.initialPackageId,
        packages: packageMatch.packages.map(toVisualPackageCard),
      };
      if (
        condenseLongCopy &&
        (nextReply.message.length > 320 || /\n\s*(?:•|-|\d+\.)/.test(nextReply.message))
      ) {
        nextReply.message =
          packageMatch.packages.length === 1
            ? `Here is the complete overview of our ${packageMatch.packages[0].name} option, including official rates, access hours, and inclusions. You may inspect full inclusions, start an inquiry, or proceed directly to Book Now below.`
            : `Here are our official ${packageMatch.title.toLowerCase()} with live rates, guest tiers, and inclusions. Select any tier below to explore full details, start an inquiry, or proceed directly to Book Now.`;
      }
    } else {
      const facilityWidget = detectFacilityShowcase(question);
      if (facilityWidget) {
        nextReply.widget = facilityWidget;
        if (
          condenseLongCopy &&
          (nextReply.message.length > 320 || /\n\s*(?:•|-|\d+\.)/.test(nextReply.message))
        ) {
          nextReply.message =
            'Explore our settings at Zion Events Place below, or arrange an ocular visit.';
        }
      } else {
        const bookingGuide = detectBookingGuide(question, nextReply, nextReply.context);
        if (bookingGuide) {
          nextReply.widget = bookingGuide;
          if (
            condenseLongCopy &&
            (nextReply.message.length > 360 || /\n\s*(?:•|-|\d+\.)/.test(nextReply.message))
          ) {
            nextReply.message = bookingGuide.title.includes('Ocular')
              ? 'View our ocular visit hours below and schedule your visit anytime.'
              : 'Follow the booking steps below or check available dates to get started.';
          }
        }
      }
    }
  }

  const resolvedLinks = resolveContextualReplyLinks(nextReply, question);
  if (resolvedLinks.length > 0) {
    nextReply.links = resolvedLinks;
  }

  return nextReply;
}
