import {
  calculateOfficialPackageQuote,
  findOfficialPackageByName,
  formatPhp,
  getOfficialPackagesForBookingEvent,
  OFFICIAL_PACKAGES,
  type OfficialInclusionGroup,
  type OfficialPackageDefinition,
} from '@/config/official-packages';

export { formatPhp };

export const VENUE_ONLY_CART_ELECTRICITY_FEE = 1500;

export interface CuratedPackage {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly style: string;
  readonly eventTypes: readonly string[];
  readonly price: number;
  readonly paxIncluded: number;
  readonly excessPaxFee: number;
  readonly downpaymentPercent: number;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly tagline: string;
  readonly venueAccessSummary: string;
  readonly checkInTime: string;
  readonly checkOutTime: string;
  readonly effectiveDate?: string;
  readonly basePackageName?: string;
  readonly highlights: readonly string[];
  readonly inclusionGroups: readonly OfficialInclusionGroup[];
  readonly policyNotes: readonly string[];
  readonly exclusions?: readonly string[];
  readonly paymentTerms?: readonly string[];
  readonly tierLabel?: string;
  readonly scheduleRestriction?: string;
  readonly isPeakRate?: boolean;
  readonly matchedThemes: readonly string[];
}

export interface RecommendedPackage {
  readonly pkg: CuratedPackage;
  readonly estimatedTotal: number;
  readonly excessGuests: number;
  readonly venueCartCount: number;
  readonly venueCartFee: number;
  readonly downpaymentAmount: number;
  readonly remainingBalance: number;
  readonly matchScore: number;
  readonly withinBudget: boolean;
  readonly badge: 'Best Match' | 'Best Value' | null;
  readonly matchReasons: readonly string[];
  readonly scheduleWarning?: string;
}

export interface RecommendationInput {
  readonly eventType: string;
  readonly eventTheme?: string;
  readonly packageTier: string;
  readonly guestCount: number;
  readonly budgetRange: string;
  readonly addOns: readonly string[];
  readonly eventDate?: string;
  readonly venueCartCount?: number;
}

interface PackageThemeProfile {
  readonly primary: readonly string[];
  readonly secondary: readonly string[];
}

/**
 * Maps each official PDF package to the event themes it naturally fits
 * based on its actual venue spaces, lighting, florals, and production inclusions.
 */
const PACKAGE_THEME_FIT: Record<string, PackageThemeProfile> = {
  // Weddings
  'wedding-intimate': {
    primary: ['Classic', 'Enchanted'],
    secondary: ['Modern'],
  },
  'wedding-zion-classic': {
    primary: ['Classic'],
    secondary: ['Modern', 'Enchanted'],
  },
  'wedding-zion-premium': {
    // Selah Glass Hall, Fairy Lights Ceiling, Wall Drapery, 8x12ft LED Wall, SDE
    primary: ['Enchanted', 'Modern'],
    secondary: ['Classic', 'Glamorous'],
  },
  'wedding-zion-ultimate': {
    // Full Glam Team, Mobile Bar/Coffee Cart, 3-Tier Cake, Fresh Florals, Fireworks
    primary: ['Glamorous'],
    secondary: ['Enchanted', 'Modern', 'Classic'],
  },

  // Debuts
  'debut-zion-essential': {
    // Clean cohesive styling, simple yet elegant
    primary: ['Classic', 'Modern'],
    secondary: ['Enchanted'],
  },
  'debut-zion-premium-hassle-free': {
    // Selah Hall Fairy Lights, 8x12ft LED Wall, SDE, 3-Layer Cake, 18 Roses/Candles
    primary: ['Enchanted', 'Glamorous'],
    secondary: ['Modern', 'Classic'],
  },

  // Birthdays & Milestones (also cross-applicable to Christening, Gender Reveal, Christmas)
  'birthday-zion-essential': {
    // Selah Hall, 8x12ft LED Wall, Fairylight drapery, Gold Tiffany chairs
    primary: ['Classic', 'Modern'],
    secondary: ['Enchanted'],
  },
  'birthday-zion-prestige': {
    // Fireworks, Live Sax & Violin, Luxury Long Tables, Fresh Florals, Gazebo Florals
    primary: ['Glamorous', 'Enchanted'],
    secondary: ['Classic', 'Modern'],
  },

  // Gender Reveal
  'gender-reveal-classic': {
    // Garden Hall, rustic/greenery/wooden setup
    primary: ['Enchanted', 'Classic'],
    secondary: ['Modern'],
  },
  'gender-reveal-premium': {
    // White Minimalist Setup, 2-Tier Minimalist Cake, Foamed Tiffany Chairs, Smoke Reveal
    primary: ['Modern', 'Glamorous'],
    secondary: ['Classic', 'Enchanted'],
  },

  // Christmas Party
  'christmas-starry-night': {
    // 240 sqm AC Hall + 330 sqm Rope-Lit Cocktail Garden, company stage design, photobooth
    primary: ['Enchanted', 'Modern', 'Classic'],
    secondary: ['Glamorous'],
  },

  // Christening
  'christening-package': {
    // Garden Hall, Rustic or Garden decor, 10-hr Suite Room
    primary: ['Classic', 'Enchanted'],
    secondary: ['Modern'],
  },
};

/**
 * Maps curated Step 3 add-ons to packages that natively include them in the official PDF.
 */
const PACKAGE_INCLUDED_ADDONS: Record<string, readonly string[]> = {
  'wedding-zion-classic': ['Event Styling & Florals', 'Poolside Cocktail Hour'],
  'wedding-intimate': ['Event Styling & Florals', 'Poolside Cocktail Hour'],
  'wedding-zion-premium': [
    'LED Wall & Ambient Lighting',
    'Full-Course Catering & Grazing',
    'Photo & Video Coverage',
    'Event Styling & Florals',
    'Poolside Cocktail Hour',
  ],
  'wedding-zion-ultimate': [
    'LED Wall & Ambient Lighting',
    'Full-Course Catering & Grazing',
    'Photo & Video Coverage',
    'Event Styling & Florals',
    'Acoustic / Live Entertainment',
    'Poolside Cocktail Hour',
  ],
  'debut-zion-essential': ['Event Styling & Florals', 'Poolside Cocktail Hour'],
  'debut-zion-premium-hassle-free': [
    'LED Wall & Ambient Lighting',
    'Full-Course Catering & Grazing',
    'Photo & Video Coverage',
    'Event Styling & Florals',
    'Poolside Cocktail Hour',
  ],
  'birthday-zion-essential': ['LED Wall & Ambient Lighting', 'Event Styling & Florals'],
  'birthday-zion-prestige': [
    'LED Wall & Ambient Lighting',
    'Full-Course Catering & Grazing',
    'Event Styling & Florals',
    'Acoustic / Live Entertainment',
    'Poolside Cocktail Hour',
  ],
  'gender-reveal-classic': ['Poolside Cocktail Hour'],
  'gender-reveal-premium': ['Event Styling & Florals', 'Poolside Cocktail Hour'],
  'christmas-starry-night': ['Event Styling & Florals', 'Poolside Cocktail Hour'],
  'christening-package': ['Event Styling & Florals', 'Poolside Cocktail Hour'],
};

function parseBudgetBounds(budgetRange: string): { min: number; max: number; flexible: boolean } {
  const normalized = budgetRange.toLowerCase();
  if (!budgetRange || normalized.includes('flexible')) {
    return { min: 0, max: Number.POSITIVE_INFINITY, flexible: true };
  }

  const numbers = Array.from(budgetRange.matchAll(/₱?([\d,]+)/g)).map((m) =>
    Number.parseInt(m[1].replace(/,/g, ''), 10),
  );

  if (normalized.includes('under') && numbers.length >= 1) {
    return { min: 0, max: numbers[0], flexible: false };
  }
  if (budgetRange.includes('+') && numbers.length >= 1) {
    return { min: numbers[0], max: Number.POSITIVE_INFINITY, flexible: false };
  }
  if (numbers.length >= 2) {
    return { min: numbers[0], max: numbers[1], flexible: false };
  }
  return { min: 0, max: Number.POSITIVE_INFINITY, flexible: true };
}

function isWeekendDate(eventDateIso?: string): boolean {
  if (!eventDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(eventDateIso)) return false;
  const [y, m, d] = eventDateIso.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  return weekday === 0 || weekday === 5 || weekday === 6;
}

function toCuratedPackage(
  official: OfficialPackageDefinition,
  basePrice: number,
  tierPax: number,
  tierLabel: string,
  isPeakRate: boolean,
): CuratedPackage {
  const themeProfile = PACKAGE_THEME_FIT[official.id];
  return {
    id: official.id,
    name: official.name,
    shortName: official.shortName,
    subtitle: official.subtitle,
    style: isPeakRate ? 'Peak Season' : official.badge || official.shortName,
    eventTypes: [...official.eventTypes, ...(official.secondaryEventTypes ?? [])],
    price: basePrice,
    paxIncluded: tierPax,
    excessPaxFee: official.excessPaxFee,
    downpaymentPercent: official.downpaymentPercent,
    imageSrc: official.imageSrc,
    imageAlt: official.imageAlt,
    tagline: official.tagline,
    venueAccessSummary: official.venueAccessSummary,
    checkInTime: official.checkInTime,
    checkOutTime: official.checkOutTime,
    effectiveDate: official.effectiveDate,
    basePackageName: official.basePackageName,
    highlights: official.highlights,
    inclusionGroups: official.inclusionGroups,
    policyNotes: official.policyNotes,
    exclusions: official.exclusions,
    paymentTerms: official.paymentTerms,
    tierLabel,
    scheduleRestriction: official.scheduleRestriction,
    isPeakRate,
    matchedThemes: themeProfile?.primary ?? [],
  };
}

/**
 * Builds the dedicated fixed-rate reservation summary for Venue Only (₱99,000 Non-Peak / ₱115,000 Peak).
 * Venue Only never runs through the package recommendation comparison screen.
 */
export function buildVenueOnlyQuote(
  guestCount: number,
  eventDate?: string,
  venueCartCount = 0,
): RecommendedPackage {
  const venueOnly =
    OFFICIAL_PACKAGES.find((pkg) => pkg.categorySlug === 'venue-only') ??
    OFFICIAL_PACKAGES[OFFICIAL_PACKAGES.length - 1];
  const quote = calculateOfficialPackageQuote(venueOnly, guestCount, eventDate);
  const safeCartCount = Math.max(0, Math.min(20, Math.round(venueCartCount || 0)));
  const venueCartFee = safeCartCount * VENUE_ONLY_CART_ELECTRICITY_FEE;
  const estimatedTotal = quote.estimatedTotal + venueCartFee;
  const downpaymentAmount = Math.round((estimatedTotal * venueOnly.downpaymentPercent) / 100);
  const remainingBalance = estimatedTotal - downpaymentAmount;

  const pkg = toCuratedPackage(
    venueOnly,
    quote.basePrice,
    quote.tierPax,
    quote.tierLabel,
    quote.isPeakRate,
  );

  return {
    pkg,
    estimatedTotal,
    excessGuests: quote.excessGuests,
    venueCartCount: safeCartCount,
    venueCartFee,
    downpaymentAmount,
    remainingBalance,
    matchScore: 100,
    withinBudget: true,
    badge: null,
    matchReasons: [
      quote.isPeakRate ? 'Fixed Peak Season Rate (₱115,000)' : 'Fixed Non-Peak Rate (₱99,000)',
      '50% down payment to reserve date',
    ],
  };
}

export function getRecommendedPackages(input: RecommendationInput): RecommendedPackage[] {
  if (input.eventType.trim() === 'Venue Only') {
    return [buildVenueOnlyQuote(input.guestCount, input.eventDate, input.venueCartCount ?? 0)];
  }

  const bounds = parseBudgetBounds(input.budgetRange);
  const pool = getOfficialPackagesForBookingEvent(input.eventType, { includeVenueOnly: false });
  const effectivePool = pool.length > 0 ? pool : OFFICIAL_PACKAGES.slice(0, 4);
  const selectedOfficial = findOfficialPackageByName(input.packageTier, input.eventType);
  const weekendDate = isWeekendDate(input.eventDate);
  const selectedTheme = (input.eventTheme ?? '').trim();

  const scored = effectivePool.map((official) => {
    const quote = calculateOfficialPackageQuote(official, input.guestCount, input.eventDate);
    const pkg = toCuratedPackage(
      official,
      quote.basePrice,
      quote.tierPax,
      quote.tierLabel,
      quote.isPeakRate,
    );

    const withinBudget =
      bounds.flexible ||
      (quote.estimatedTotal >= bounds.min * 0.88 && quote.estimatedTotal <= bounds.max * 1.05);
    const strictlyWithinBudget =
      bounds.flexible || (quote.estimatedTotal >= bounds.min && quote.estimatedTotal <= bounds.max);

    let score = 38;
    const reasons: string[] = [];
    let scheduleWarning: string | undefined;

    const isPrimaryCategory = official.eventTypes.includes(
      input.eventType as OfficialPackageDefinition['eventTypes'][number],
    );

    // 1. Primary dedicated category alignment
    if (isPrimaryCategory) {
      score += 12;
    } else {
      score += 3;
    }

    // 2. Theme aesthetic accuracy (primary decision signal alongside budget & guest count)
    const themeProfile = PACKAGE_THEME_FIT[official.id];
    if (selectedTheme && themeProfile) {
      if (themeProfile.primary.includes(selectedTheme)) {
        score += 24;
        reasons.push(`Ideal for ${selectedTheme} theme`);
      } else if (themeProfile.secondary.includes(selectedTheme)) {
        score += 11;
        reasons.push(`Adapts well to ${selectedTheme}`);
      } else {
        score -= 6;
      }
    }

    // 3. Budget relevancy (using exact pax-tier + excess quote)
    if (bounds.flexible) {
      score += 15;
    } else if (strictlyWithinBudget) {
      score += 28;
      reasons.push('Within your budget range');
    } else if (
      quote.estimatedTotal <= bounds.max * 1.12 &&
      quote.estimatedTotal >= bounds.min * 0.8
    ) {
      score += 13;
      reasons.push('Close to target budget');
    } else {
      const distance =
        quote.estimatedTotal > bounds.max
          ? (quote.estimatedTotal - bounds.max) / Math.max(1, bounds.max)
          : (bounds.min - quote.estimatedTotal) / Math.max(1, bounds.min);
      score -= Math.min(30, Math.round(distance * 44));
    }

    // 4. Guest count & pax-tier precision
    const paxDiff = Math.abs(quote.tierPax - input.guestCount);
    if (official.id === 'wedding-intimate') {
      if (input.guestCount <= 35) {
        score += 18;
        reasons.push(`Built for ${input.guestCount} intimate guests`);
      } else if (input.guestCount <= 45) {
        score += 6;
      } else {
        // Large guest count makes the 30-pax intimate tier inefficient compared to 50/100 pax tiers
        score -= 26;
      }
    } else if (quote.excessGuests === 0 && paxDiff <= 15) {
      score += 15;
      reasons.push(`Tailored for ${input.guestCount} pax`);
    } else if (quote.excessGuests <= 15 && paxDiff <= 30) {
      score += 10;
      reasons.push(`Fits ${input.guestCount} pax smoothly`);
    } else if (quote.excessGuests > 40) {
      score -= 8;
    } else {
      score += 4;
    }

    // 5. Schedule restriction gate (Intimate Wedding is strictly Mondays to Thursdays Only)
    if (official.scheduleRestriction) {
      if (weekendDate) {
        score -= 48;
        scheduleWarning = `${official.scheduleRestriction} — unavailable on your selected weekend date`;
      } else if (input.eventDate && input.guestCount <= 40) {
        score += 10;
        reasons.push('Weekday exclusive eligible');
      }
    }

    // 6. Add-on inclusion synergy (matches packages that natively include requested add-ons)
    const includedAddOns = PACKAGE_INCLUDED_ADDONS[official.id] ?? [];
    const matchedAddOnCount = input.addOns.filter((addon) => includedAddOns.includes(addon)).length;
    if (matchedAddOnCount >= 2) {
      score += Math.min(12, matchedAddOnCount * 4);
      reasons.push(`Includes ${matchedAddOnCount} selected add-ons`);
    } else if (matchedAddOnCount === 1) {
      score += 4;
    }

    // 7. Direct deep-link package preference (only when schedule-eligible)
    const isExactSelection =
      Boolean(selectedOfficial && selectedOfficial.id === official.id) ||
      official.shortName.toLowerCase() === input.packageTier.trim().toLowerCase() ||
      official.name.toLowerCase() === input.packageTier.trim().toLowerCase();

    if (isExactSelection && !scheduleWarning) {
      score += 16;
      reasons.unshift(`Pre-selected from catalog`);
    }

    const matchScore = Math.max(45, Math.min(99, Math.round(score)));

    return {
      pkg,
      estimatedTotal: quote.estimatedTotal,
      excessGuests: quote.excessGuests,
      venueCartCount: 0,
      venueCartFee: 0,
      downpaymentAmount: quote.downpaymentAmount,
      remainingBalance: quote.remainingBalance,
      matchScore,
      withinBudget,
      badge: null as 'Best Match' | 'Best Value' | null,
      matchReasons: reasons.slice(0, 3),
      scheduleWarning,
    };
  });

  scored.sort((a, b) => {
    // Schedule-valid packages always rank above schedule-conflicted packages
    const aConflict = Boolean(a.scheduleWarning);
    const bConflict = Boolean(b.scheduleWarning);
    if (aConflict !== bConflict) {
      return aConflict ? 1 : -1;
    }
    if (b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    if (a.withinBudget !== b.withinBudget) {
      return a.withinBudget ? -1 : 1;
    }
    return a.estimatedTotal - b.estimatedTotal;
  });

  if (scored.length > 0 && !scored[0].scheduleWarning) {
    scored[0].badge = 'Best Match';
  }
  if (scored.length > 1) {
    let bestValueIndex = -1;
    let bestCostPerPax = Number.POSITIVE_INFINITY;
    for (let i = 1; i < scored.length; i += 1) {
      const candidate = scored[i];
      if (candidate.scheduleWarning) continue;
      const effectivePax = Math.max(candidate.pkg.paxIncluded, input.guestCount);
      const costPerPax = candidate.estimatedTotal / Math.max(1, effectivePax);
      const preferenceBonus = candidate.withinBudget ? 0.88 : 1.12;
      const weightedCost = costPerPax * preferenceBonus;
      if (weightedCost < bestCostPerPax) {
        bestCostPerPax = weightedCost;
        bestValueIndex = i;
      }
    }
    if (bestValueIndex > 0) {
      scored[bestValueIndex].badge = 'Best Value';
    }
  }

  return scored;
}
