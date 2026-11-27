import {
  calculateOfficialPackageQuote,
  formatPhpCode,
  getOfficialPackagesForBookingEvent,
  OFFICIAL_PACKAGES,
  type BookingEventTypeId,
  type OfficialPackageDefinition,
} from '@/config/official-packages';
import type { ReceptionistConversation } from './conversation';
import { extractFirstName } from './format-reply';
import type { ReceptionistAction } from './types';

type ClientPriorityGoal =
  'glamorous' | 'budget' | 'intimate' | 'hassle_free' | 'diy' | 'media' | 'entertainment' | null;

const PACKAGE_PATTERNS: ReadonlyArray<{
  id: string;
  pattern: RegExp;
  eventHint?: BookingEventTypeId;
}> = [
  {
    id: 'wedding-zion-classic',
    pattern: /\b(?:zion\s+)?classic(?:\s+wedding)?\b/i,
    eventHint: 'Wedding',
  },
  {
    id: 'debut-zion-premium-hassle-free',
    pattern: /\b(?:zion\s+)?premium\s+hassle[\s-]*free\b/i,
    eventHint: 'Debut',
  },
  {
    id: 'wedding-zion-premium',
    pattern: /\b(?:zion\s+)?(?:premium|signature)(?:\s+wedding)?\b/i,
    eventHint: 'Wedding',
  },
  {
    id: 'wedding-zion-ultimate',
    pattern: /\b(?:zion\s+)?(?:ultimate|grand)(?:\s+wedding)?\b/i,
    eventHint: 'Wedding',
  },
  { id: 'wedding-intimate', pattern: /\bintimate(?:\s+wedding)?\b/i, eventHint: 'Wedding' },
  { id: 'debut-zion-essential', pattern: /\b(?:zion\s+)?essential\s+debut\b/i, eventHint: 'Debut' },
  { id: 'birthday-zion-essential', pattern: /\b(?:zion\s+)?essential\b/i, eventHint: 'Birthday' },
  { id: 'birthday-zion-prestige', pattern: /\b(?:zion\s+)?prestige\b/i, eventHint: 'Birthday' },
  {
    id: 'gender-reveal-classic',
    pattern: /\bclassic\s+gender\s+reveal\b/i,
    eventHint: 'Gender Reveal',
  },
  {
    id: 'gender-reveal-premium',
    pattern: /\bpremium\s+gender\s+reveal\b/i,
    eventHint: 'Gender Reveal',
  },
  {
    id: 'christmas-starry-night',
    pattern: /\b(?:starry\s+night|christmas\s+package)\b/i,
    eventHint: 'Christmas Party',
  },
  {
    id: 'christening-package',
    pattern: /\bchristening(?:\s+package)?\b/i,
    eventHint: 'Christening',
  },
  { id: 'venue-only-package', pattern: /\bvenue\s+only(?:\s+rental)?\b/i, eventHint: 'Venue Only' },
];

const PACKAGE_ESSENCE: Readonly<
  Record<string, { role: string; standouts: string; bestFor: string }>
> = {
  'wedding-zion-classic': {
    role: 'a well-rounded all-in garden wedding foundation',
    standouts:
      'Main Garden plus an air-conditioned backup indoor hall, 15-hour day-use Suite and Deluxe rooms, 3-main buffet catering with free tasting, an 8-person coordination team, Gold Tiffany chair styling, Program DJ, and projector',
    bestFor:
      'couples who want a complete, stress-free garden celebration at a practical investment while choosing their own outside photo/video or glam suppliers',
  },
  'wedding-zion-premium': {
    role: 'our most popular elevated reception upgrade',
    standouts:
      'everything in Zion Classic plus the air-conditioned Selah Grand Reception Glass Hall with fairy lights, wall drapery, and an 8ft by 12ft LED wall, full-day Photo and Video coverage with Same-Day Edit and drone, 30-hour overnight Suite and Deluxe rooms, a cocktail grazing table, an accredited program host, and a 3-hour unlimited photobooth',
    bestFor:
      'couples who want a polished, luminous Selah Hall reception, relaxed overnight prep, and seamless media and hosting coverage already bundled together',
  },
  'wedding-zion-ultimate': {
    role: 'our flagship head-to-toe luxury wedding experience',
    standouts:
      'everything in Zion Premium plus a full bridal and groom glam team (3 bridal looks and 2 mothers HMUA), an upgraded 4-main buffet adding beef and a 3-tier all-edible wedding cake, a prenup photoshoot and Save the Date video with free venue use, ceremony officiating with marriage certificate processing and fresh bridal florals, a coffee cart or mobile bar, and a classic fireworks display',
    bestFor:
      'couples dreaming of a truly glamorous, high-impact, zero-stress celebration where beauty, ceremony, gourmet dining, guest lounge drinks, and a fireworks finale are handled end to end',
  },
  'wedding-intimate': {
    role: 'a weekday-exclusive garden wedding designed for 30 closest loved ones',
    standouts:
      'the full Zion Classic venue, 15-hour rooms, buffet catering, 8-person coordination team, styling, DJ, and freebies tailored specifically for 30 guests from Monday to Thursday',
    bestFor:
      'couples planning an intimate, heartfelt weekday celebration with immediate family and closest friends',
  },
  'debut-zion-essential': {
    role: 'a clean, elegant 18th birthday debut foundation',
    standouts:
      'Main Garden and air-conditioned indoor holding hall, 12-hour Suite room and pool access, 3-main buffet catering, cohesive balloon or floral stage styling with Gold Tiffany chairs, Program DJ, projector, and selfie mirror',
    bestFor:
      'families seeking a stylish, streamlined debut without paying for bundled photo/video or program extras they prefer to arrange separately',
  },
  'debut-zion-premium-hassle-free': {
    role: 'our best-selling turn-key debut celebration',
    standouts:
      'everything in Zion Essential Debut plus Selah Glass Hall with fairy lights and an 8ft by 12ft LED wall, full Photo and Video with Same-Day Edit and drone, a professional host, 3-hour magnetic photobooth, cocktail grazing table, and complimentary debutant keepsakes including a 3-layer themed cake, 18 roses, 18 candles, 18 shot glasses, and a Save the Date video',
    bestFor:
      'families who want a glamorous, completely hassle-free 18th birthday with every debut tradition and visual highlight taken care of',
  },
  'birthday-zion-essential': {
    role: 'a refined all-in milestone and family celebration',
    standouts:
      '5-hour access to Main Garden and air-conditioned Selah Hall with an 8ft by 12ft LED wall, 3-main buffet catering, fairylight ceiling drapery, Gold Tiffany chairs, themed stage backdrop, and Program DJ',
    bestFor:
      'adult birthdays, graduations, thanksgiving gatherings, and family milestones that deserve an elegant glass-hall atmosphere at an approachable rate',
  },
  'birthday-zion-prestige': {
    role: 'our grandest VIP milestone and gala showcase',
    standouts:
      'everything in Zion Essential plus song-timed luxury outdoor fireworks, live Saxophonist and Violinist performances, fresh floral and luxury long-table styling, a grazing table, a professional host, 3-hour photobooth, complimentary Suite room, pool access, private prep area, and a dedicated Event Manager',
    bestFor:
      'landmark 21st, 50th, 60th, or 70th birthdays, golden anniversaries, corporate galas, and VIP evenings meant to feel unforgettable and high-glamour',
  },
  'gender-reveal-classic': {
    role: 'a warm, joyful garden gender reveal gathering',
    standouts:
      'Garden Hall for up to 150 capacity, full-day photoshoot access, swimming pool, managed 3-main buffet, rustic or greenery styling, lights and sounds with DJ, and projector with flexible 30 to 120 pax tiers',
    bestFor:
      'expecting parents who want a relaxed, scenic garden celebration with great food and room to bring their own reveal props',
  },
  'gender-reveal-premium': {
    role: 'an elevated, camera-ready minimalist gender reveal',
    standouts:
      'everything in Classic Gender Reveal plus a styled White Minimalist reveal setup, a 2-tier white minimalist cake, foamed Tiffany chairs, and a dramatic smoke gender reveal moment',
    bestFor:
      'parents who want a cohesive, editorial aesthetic and a show-stopping reveal moment ready right out of the box',
  },
  'christmas-starry-night': {
    role: 'an all-inclusive 12-hour holiday and corporate celebration for 100 guests',
    standouts:
      'two adjacent venues (240 sqm air-conditioned indoor hall plus 330 sqm rope-lit cocktail garden), Suite room and pool access, managed buffet, waived corkage for lechon and alcoholic beverages, company stage design, DJ, and 3-hour photobooth',
    bestFor:
      'companies and large groups looking for an effortless, festive year-end party with generous setup and program hours',
  },
  'christening-package': {
    role: 'a welcoming daytime family baptism reception',
    standouts:
      'Garden Hall, 10-hour Suite room day-use for baby and family rest, swimming pool access, managed buffet, Rustic or Garden styling, and ambiance audio-visuals across flexible 50 to 150 pax tiers',
    bestFor:
      'families prioritizing comfort for parents and little ones alongside a warm, scenic reception',
  },
  'venue-only-package': {
    role: 'exclusive blank-canvas rental of Selah Hall, The Garden, and Skyline Garden',
    standouts:
      'tables and cushioned Tiffany chairs for 100 guests, complimentary Suite room and swimming pool from 8:00 AM to 10:00 PM, 45-car parking, backup generator, and waived corkage for outside catering and lights and sounds',
    bestFor:
      'clients who already have a favorite caterer, stylist, or event team and want full creative freedom over Zion’s spaces',
  },
};

export function detectEventCategoryFromQuestion(
  question: string,
  fallbackEventType?: string,
): BookingEventTypeId {
  const q = question.toLowerCase();
  if (/\b(debut|18th)\b/i.test(q)) return 'Debut';
  if (/\b(gender\s*reveal)\b/i.test(q)) return 'Gender Reveal';
  if (/\b(birthday|milestone|prestige|anniversar|gala)\b/i.test(q)) return 'Birthday';
  if (/\b(christening|baptism)\b/i.test(q)) return 'Christening';
  if (/\b(christmas|starry\s*night|corporate\s+party|holiday\s+party)\b/i.test(q)) {
    return 'Christmas Party';
  }
  if (/\b(wedding|kasal|bridal|bride|groom|intimate\s+wedding|zion\s+ultimate)\b/i.test(q)) {
    return 'Wedding';
  }

  const hint = (fallbackEventType ?? '').trim().toLowerCase();
  if (hint.includes('debut')) return 'Debut';
  if (hint.includes('gender')) return 'Gender Reveal';
  if (hint.includes('birthday')) return 'Birthday';
  if (hint.includes('christen')) return 'Christening';
  if (hint.includes('christmas')) return 'Christmas Party';
  if (hint.includes('venue')) return 'Venue Only';
  return 'Wedding';
}

export function extractMentionedPackages(
  question: string,
  eventTypeHint?: string,
): OfficialPackageDefinition[] {
  const q = question.trim();
  const qLower = q.toLowerCase();
  const contextEvent = detectEventCategoryFromQuestion(q, eventTypeHint);
  const found: OfficialPackageDefinition[] = [];
  const seen = new Set<string>();

  const pushById = (id: string) => {
    if (seen.has(id)) return;
    const pkg = OFFICIAL_PACKAGES.find((item) => item.id === id);
    if (pkg) {
      seen.add(id);
      found.push(pkg);
    }
  };

  // Explicit contextual disambiguation for shared names like Classic / Premium / Essential
  const mentionsGenderReveal =
    /\bgender\s*reveal\b/i.test(qLower) || contextEvent === 'Gender Reveal';
  const mentionsDebut = /\bdebut|18th\b/i.test(qLower) || contextEvent === 'Debut';
  const mentionsBirthday =
    /\bbirthday|milestone|prestige|anniversar|gala\b/i.test(qLower) || contextEvent === 'Birthday';

  for (const matcher of PACKAGE_PATTERNS) {
    if (!matcher.pattern.test(q)) continue;

    if (matcher.id === 'wedding-zion-classic') {
      if (mentionsGenderReveal && !/\bzion\s+classic\b/i.test(qLower)) {
        pushById('gender-reveal-classic');
      } else {
        pushById('wedding-zion-classic');
      }
      continue;
    }

    if (matcher.id === 'wedding-zion-premium') {
      if (
        seen.has('debut-zion-premium-hassle-free') ||
        (mentionsDebut && !/\bwedding\b/i.test(qLower))
      ) {
        pushById('debut-zion-premium-hassle-free');
      } else if (mentionsGenderReveal && !/\bzion\s+premium\b/i.test(qLower)) {
        pushById('gender-reveal-premium');
      } else {
        pushById('wedding-zion-premium');
      }
      continue;
    }

    if (matcher.id === 'birthday-zion-essential') {
      if (seen.has('debut-zion-essential') || (mentionsDebut && !mentionsBirthday)) {
        pushById('debut-zion-essential');
      } else {
        pushById('birthday-zion-essential');
      }
      continue;
    }

    pushById(matcher.id);
  }

  return found;
}

export function isInternalPackageComparisonQuery(question: string): boolean {
  const q = question.trim();
  if (!q) return false;

  // Never hijack external competitor comparisons (e.g. "Zion vs other venues").
  if (
    /\b(competitors?|other\s+(?:venues?|places?|events?\s+places?)|another\s+(?:venue|place)|rival\w*)\b/i.test(
      q,
    )
  ) {
    return false;
  }

  const mentioned = extractMentionedPackages(q);
  if (mentioned.length >= 2) {
    return true;
  }

  return /\b(compare|comparison|difference|differentiate|differences|distinguish|vs\.?|versus|which\s+(?:package|tier|one)\s+is\s+(?:the\s+)?(?:best|better)|between\s+(?:classic|premium|ultimate|essential|prestige|intimate|venue\s+only)|how\s+do\s+(?:the\s+|your\s+)?(?:packages|tiers)\s+differ|package\s+comparison)\b/i.test(
    q,
  );
}

function detectClientGoal(question: string): ClientPriorityGoal {
  const q = question.toLowerCase();
  if (
    /\b(glamorous|glam|luxury|luxurious|grand|extravagant|lavish|wow|show-?stopping|elegant\s+and\s+grand|vip|dream\s+wedding|high-?end|dreamy|magical)\b/i.test(
      q,
    )
  ) {
    return 'glamorous';
  }
  if (
    /\b(hassle[\s-]*free|stress[\s-]*free|all[\s-]*in|complete|convenien\w*|everything\s+included|no\s+worries|hands[\s-]*off|turnkey)\b/i.test(
      q,
    )
  ) {
    return 'hassle_free';
  }
  if (
    /\b(budget|affordable|cheaper|cheapest|practical|economical|cost[\s-]*effective|save|simple|minimal)\b/i.test(
      q,
    )
  ) {
    return 'budget';
  }
  if (/\b(intimate|small|few\s+guests|30\s*pax|weekday|close\s+family)\b/i.test(q)) {
    return 'intimate';
  }
  if (
    /\b(own\s+cater\w*|outside\s+cater\w*|diy|custom\s+setup|venue\s+only|bring\s+our\s+own|own\s+supplier)\b/i.test(
      q,
    )
  ) {
    return 'diy';
  }
  if (/\b(photo|video|sde|drone|photobooth|led\s+wall|overnight)\b/i.test(q)) {
    return 'media';
  }
  if (/\b(fireworks|saxophon\w*|violin\w*|live\s+music|coffee\s+cart|mobile\s+bar)\b/i.test(q)) {
    return 'entertainment';
  }
  return null;
}

function detectQuestionGuestCount(
  question: string,
  state?: ReceptionistConversation,
): number | null {
  const explicit = question.match(/\b(\d{2,3})\s*(?:guests?|pax|people|persons?)\b/i)?.[1];
  if (explicit) {
    const num = Number.parseInt(explicit, 10);
    if (num >= 10 && num <= 500) return num;
  }
  return state?.booking.guests ?? null;
}

function formatPrimaryTierRate(pkg: OfficialPackageDefinition, guestCount: number | null): string {
  if (guestCount) {
    const quote = calculateOfficialPackageQuote(pkg, guestCount);
    return quote.excessGuests > 0
      ? `${formatPhpCode(quote.estimatedTotal)} estimated for ${guestCount} guests (${formatPhpCode(quote.basePrice)} base for ${quote.tierPax} pax plus ${quote.excessGuests} excess at ${formatPhpCode(quote.excessPaxFee)}/head)`
      : `${formatPhpCode(quote.basePrice)} (${quote.tierLabel})`;
  }
  if (pkg.peakPrice) {
    return `${formatPhpCode(pkg.price)} Non-Peak or ${formatPhpCode(pkg.peakPrice)} Peak Months (Feb, Jun, Dec) for up to ${pkg.paxIncluded} pax`;
  }
  if (pkg.paxTiers.length === 1) {
    return `${formatPhpCode(pkg.paxTiers[0].price)} for ${pkg.paxTiers[0].pax} pax`;
  }
  const min = pkg.paxTiers[0];
  const max = pkg.paxTiers[pkg.paxTiers.length - 1];
  return `${formatPhpCode(min.price)} (${min.pax} pax) to ${formatPhpCode(max.price)} (${max.pax} pax)`;
}

function describePairwiseUpgrade(
  lower: OfficialPackageDefinition,
  higher: OfficialPackageDefinition,
): string {
  const pairKey = `${lower.id}=>${higher.id}`;

  if (pairKey === 'wedding-zion-classic=>wedding-zion-premium') {
    return `Stepping up from Zion Classic to Zion Premium transforms both the venue feel and your planning workload. You move your main reception into the air-conditioned Selah Grand Reception Glass Hall with fairy lights, wall drapery, and an 8ft by 12ft LED wall, extend your Suite and Deluxe rooms from 15 hours to a full 30-hour overnight stay starting the afternoon before, and bundle full-day Photo and Video with Same-Day Edit and drone, a cocktail grazing table, an accredited host, and a 3-hour photobooth.`;
  }
  if (pairKey === 'wedding-zion-premium=>wedding-zion-ultimate') {
    return `Zion Ultimate keeps every signature highlight of Zion Premium, including Selah Glass Hall, the 8ft by 12ft LED wall, Photo and Video with SDE, 30-hour overnight rooms, grazing table, host, and photobooth, and elevates the celebration into a complete luxury production. It adds a Full Glam and Beauty Team (3 bridal looks, groom grooming, and 2 mothers HMUA), an upgraded 4-main buffet with beef and a 3-layer all-edible wedding cake, a prenup photoshoot and Save the Date video with free venue use and Photo/Video crew meals, ceremony officiating with marriage certificate processing and fresh bridal florals, your choice of a 100-pax Coffee Cart or 70-pax Mobile Bar, and a 1-minute 20-second classic fireworks finale.`;
  }
  if (pairKey === 'wedding-zion-classic=>wedding-zion-ultimate') {
    return `Moving from Zion Classic to Zion Ultimate is the jump from an essential garden wedding base to Zion’s most complete luxury experience. Beyond the Classic catering, styling, and 8-person coordination team, Zion Ultimate brings in Selah Glass Hall with its 8ft by 12ft LED wall, 30-hour overnight rooms, full Photo and Video with SDE and prenup shoot, Full Glam HMUA, a 4-main beef-upgraded menu with a 3-tier edible cake, a grazing table plus coffee cart or mobile bar, ceremony officiating and fresh florals, a professional host, photobooth, and a fireworks finale.`;
  }
  if (pairKey === 'wedding-intimate=>wedding-zion-classic') {
    return `Both packages share the same core Zion Classic venue, 15-hour rooms, catering quality, and 8-person coordination team. The difference is scale and schedule: Intimate Wedding is tailored exclusively for 30 guests on Mondays to Thursdays at PHP 170,000, whereas Zion Classic opens any day of the week for 50 pax (PHP 175,000) or 100 pax (PHP 199,000) with a lower excess rate of PHP 1,600 per head versus PHP 2,000 per head.`;
  }
  if (pairKey === 'debut-zion-essential=>debut-zion-premium-hassle-free') {
    return `Zion Premium Hassle-Free builds on Zion Essential Debut by upgrading the space to Selah Glass Hall with fairy lights and an 8ft by 12ft LED wall, adding full Photo and Video coverage with SDE and drone, a professional host, a 3-hour magnetic photobooth, a cocktail grazing table, and all key debutant essentials including a 3-layer themed cake, 18 red roses, 18 tealight candles, 18 shot glasses, and a Save the Date video.`;
  }
  if (pairKey === 'birthday-zion-essential=>birthday-zion-prestige') {
    return `While Zion Essential already gives you Selah Hall, the 8ft by 12ft LED wall, fairylight drapery, and 3-main catering, Zion Prestige elevates the evening into a VIP milestone gala by adding song-timed outdoor fireworks, live Saxophonist and Violinist sets, fresh floral luxury long-table styling, a grazing table, a professional host, a 3-hour photobooth, a complimentary Suite room with pool access, a private prep area, and a dedicated Event Manager.`;
  }
  if (pairKey === 'gender-reveal-classic=>gender-reveal-premium') {
    return `Premium Gender Reveal adds PHP 20,000 to PHP 21,000 per pax tier over Classic Gender Reveal to turn the Garden Hall into a styled White Minimalist reveal showcase complete with a 2-tier white minimalist cake, foamed Tiffany chairs, and a dramatic smoke gender reveal.`;
  }
  if (lower.id === 'venue-only-package' || higher.id === 'venue-only-package') {
    const fullPkg = lower.id === 'venue-only-package' ? higher : lower;
    return `Venue Only (PHP 99,000 Non-Peak or PHP 115,000 Peak Months for up to 100 pax) gives you exclusive access to Selah Hall, The Garden, Skyline Garden, tables, Tiffany chairs, Suite room, pool, and waived catering and lights-and-sounds corkage so you can bring your own outside suppliers. By contrast, ${fullPkg.shortName} is a curated all-in package that already bundles Zion’s catering, styling, coordination, and program essentials under one roof.`;
  }

  const higherEssence = PACKAGE_ESSENCE[higher.id];
  const lowerEssence = PACKAGE_ESSENCE[lower.id];
  return `${lower.shortName} focuses on ${lowerEssence?.role ?? lower.tagline}, while ${higher.shortName} steps up to ${higherEssence?.role ?? higher.tagline}, adding ${higherEssence?.standouts ?? higher.highlights.join(', ')}.`;
}

function recommendForGoal(
  packages: OfficialPackageDefinition[],
  goal: ClientPriorityGoal,
  guestCount: number | null,
): string {
  const byPriceDesc = [...packages].sort((a, b) => b.price - a.price);
  const byPriceAsc = [...packages].sort((a, b) => a.price - b.price);
  const topTier = byPriceDesc[0];
  const entryTier = byPriceAsc[0];
  const venueOnly = packages.find((p) => p.id === 'venue-only-package');
  const intimate = packages.find((p) => p.id === 'wedding-intimate');
  const midTier = packages.length >= 2 ? byPriceDesc[1] : topTier;

  if (goal === 'glamorous' || goal === 'entertainment') {
    if (topTier.id === 'wedding-zion-ultimate') {
      return `If your top priority is making your celebration feel truly glamorous, Zion Ultimate is the strongest choice. Its full bridal glam team, 4-course menu with a 3-tier edible cake, fresh floral ceremony styling, coffee cart or mobile bar, and fireworks finale create a head-to-toe luxury atmosphere on top of Selah Hall’s fairy lights and 8ft by 12ft LED wall. If you already have your own HMUA and ceremony florals in mind and want to stay near PHP 299,000, Zion Premium still delivers that signature luminous Selah Glass Hall glamour.`;
    }
    return `If a glamorous, show-stopping impression is your priority, ${topTier.shortName} is the clear front-runner because it delivers the richest visual styling, signature ambiance, and guest wow-factor${midTier && midTier.id !== topTier.id ? `, while ${midTier.shortName} offers a slightly more streamlined investment` : ''}.`;
  }

  if (goal === 'hassle_free') {
    return `For the most effortless, hands-off planning experience, ${topTier.shortName} is the best fit because the major suppliers and celebration moments are already coordinated in one seamless package.`;
  }

  if (goal === 'diy' && venueOnly) {
    return `Since you prefer bringing your own caterer or custom styling team, Venue Only is tailored for that flexibility while waiving corkage for catering and lights and sounds.`;
  }

  if (goal === 'intimate' && intimate && (!guestCount || guestCount <= 40)) {
    return `For a warm gathering of around 30 closest guests on a Monday to Thursday, Intimate Wedding gives you the complete Zion Classic experience tailored for an intimate scale. If you are eyeing a Friday or weekend date, Zion Classic (50 pax tier) gives you full date flexibility.`;
  }

  if (goal === 'budget') {
    return `If keeping your budget streamlined is the main goal, ${entryTier.shortName} gives you the most practical starting investment while keeping Zion’s signature venue elegance and zero hidden charges.`;
  }

  if (goal === 'media') {
    const mediaPkg =
      packages.find(
        (p) => p.id === 'wedding-zion-premium' || p.id === 'debut-zion-premium-hassle-free',
      ) ?? topTier;
    return `If full-day Photo and Video coverage, Same-Day Edit, LED wall visuals, and photobooth memories matter most, ${mediaPkg.shortName} gives you the strongest built-in media value.`;
  }

  if (packages.length === 2) {
    const [a, b] = byPriceAsc;
    return `In short, choose ${a.shortName} if you prefer ${PACKAGE_ESSENCE[a.id]?.bestFor ?? 'a balanced, value-focused setup'}, or choose ${b.shortName} if you want ${PACKAGE_ESSENCE[b.id]?.bestFor ?? 'the more complete, upgraded celebration experience'}.`;
  }

  return `Tell me your estimated guest count, target budget, or the vibe you have in mind, and I will gladly narrow this down to the exact tier that suits your celebration best.`;
}

export interface PackageComparisonResult {
  message: string;
  comparedPackages: OfficialPackageDefinition[];
  actions: ReceptionistAction[];
  isCustomSubset: boolean;
}

/**
 * Generates an interpretive, consultative comparison of either specific user-requested
 * packages (e.g., Zion Classic vs Zion Premium) or all packages for an event category,
 * grounded strictly in the official 13-page Zion Packages catalog without copying raw walls of text.
 */
export function buildIntelligentPackageComparison(
  question: string,
  state?: ReceptionistConversation,
  options: { inInquiryFlow?: boolean } = {},
): PackageComparisonResult {
  const firstName = extractFirstName(state?.client.name);
  const mentioned = extractMentionedPackages(question, state?.booking.eventType);
  const guestCount = detectQuestionGuestCount(question, state);
  const goal = detectClientGoal(question);
  const inInquiryFlow = Boolean(options.inInquiryFlow ?? state?.flags.inquiryMode);

  // 1. Custom comparison of specific named packages (2 or more)
  if (mentioned.length >= 2) {
    const sorted = [...mentioned].sort((a, b) => a.price - b.price);
    const introName = firstName ? `${firstName}, here` : 'Here';
    const namesJoined = sorted.map((p) => p.shortName).join(' and ');

    const paragraphs: string[] = [];

    if (sorted.length === 2) {
      const [lower, higher] = sorted;
      const lowerQuote = guestCount ? calculateOfficialPackageQuote(lower, guestCount) : null;
      const higherQuote = guestCount ? calculateOfficialPackageQuote(higher, guestCount) : null;
      const diffAmount =
        lowerQuote && higherQuote
          ? Math.abs(higherQuote.estimatedTotal - lowerQuote.estimatedTotal)
          : Math.abs(higher.price - lower.price);

      paragraphs.push(
        `${introName} is how ${lower.shortName} and ${higher.shortName} compare so you can decide with clarity:`,
      );
      paragraphs.push(
        `• ${lower.shortName}: ${formatPrimaryTierRate(lower, guestCount)} — ${PACKAGE_ESSENCE[lower.id]?.role ?? lower.tagline}.`,
      );
      paragraphs.push(
        `• ${higher.shortName}: ${formatPrimaryTierRate(higher, guestCount)} — ${PACKAGE_ESSENCE[higher.id]?.role ?? higher.tagline}.`,
      );
      paragraphs.push(
        `Key Difference (${formatPhpCode(diffAmount)} difference${guestCount ? ` for ${guestCount} guests` : ' at the standard tier'}): ${describePairwiseUpgrade(lower, higher)}`,
      );
      paragraphs.push(recommendForGoal(sorted, goal, guestCount));
    } else {
      paragraphs.push(
        `${introName} is a clear breakdown of how ${namesJoined} differ in experience and value:`,
      );
      for (const pkg of sorted) {
        const essence = PACKAGE_ESSENCE[pkg.id];
        paragraphs.push(
          `• ${pkg.shortName} (${formatPrimaryTierRate(pkg, guestCount)}): Positioned as ${essence?.role ?? pkg.tagline}. Best for ${essence?.bestFor ?? 'your celebration'}.`,
        );
      }
      paragraphs.push(recommendForGoal(sorted, goal, guestCount));
    }

    const actions: ReceptionistAction[] = inInquiryFlow
      ? [
          ...sorted.slice(0, 3).map((pkg): ReceptionistAction => ({
            type: 'select_inquiry_package',
            label: `Choose ${pkg.shortName}`,
            value: pkg.shortName,
          })),
          {
            type: 'previous_inquiry_step',
            label: 'Show Package List',
            value: 'guests', // returns cleanly to Step 3 package selector
          },
        ]
      : sorted.slice(0, 2).map((pkg): ReceptionistAction => ({
          type: 'start_inquiry',
          label: `Inquire: ${pkg.shortName}`,
          value: JSON.stringify({
            eventType: pkg.eventTypes[0] ?? 'Wedding',
            packageName: pkg.shortName,
          }),
        }));

    return {
      message: paragraphs.join('\n\n'),
      comparedPackages: sorted,
      actions,
      isCustomSubset: true,
    };
  }

  // 2. Full category interpretive comparison (all packages in the relevant event type)
  const eventType = detectEventCategoryFromQuestion(question, state?.booking.eventType);
  const categoryPackages = getOfficialPackagesForBookingEvent(eventType, {
    includeVenueOnly: true,
  });
  const introName = firstName ? `${firstName}, here` : 'Here';

  const lines: string[] = [
    `${introName} is how our ${eventType} options step up from one tier to the next, so you can easily spot the right fit:`,
    '',
  ];

  for (const pkg of categoryPackages) {
    const essence = PACKAGE_ESSENCE[pkg.id];
    const priceLabel = formatPrimaryTierRate(pkg, guestCount);
    lines.push(
      `• ${pkg.shortName} (${priceLabel}): ${essence ? `${essence.role.charAt(0).toUpperCase()}${essence.role.slice(1)} — best for ${essence.bestFor}.` : pkg.tagline}`,
    );
  }

  lines.push('');
  if (goal) {
    lines.push(recommendForGoal(categoryPackages, goal, guestCount));
  } else {
    lines.push(
      `If you would like a closer side-by-side comparison of any two specific packages (for example, Zion Classic vs Zion Premium or Zion Premium vs Zion Ultimate), just tell me which ones and what kind of celebration you envision.`,
    );
  }

  const primaryChoices = categoryPackages.filter((p) => p.id !== 'venue-only-package').slice(0, 3);
  const actions: ReceptionistAction[] = inInquiryFlow
    ? [
        ...primaryChoices.map((pkg): ReceptionistAction => ({
          type: 'select_inquiry_package',
          label: `Choose ${pkg.shortName}`,
          value: pkg.shortName,
        })),
        {
          type: 'previous_inquiry_step',
          label: 'View All Package Choices',
          value: 'guests',
        },
      ]
    : [
        {
          type: 'start_inquiry',
          label: `Inquire for ${eventType}`,
          value: JSON.stringify({ eventType }),
        },
      ];

  return {
    message: lines.join('\n'),
    comparedPackages: categoryPackages,
    actions,
    isCustomSubset: false,
  };
}
