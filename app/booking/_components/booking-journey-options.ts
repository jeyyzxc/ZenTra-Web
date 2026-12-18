export type StepNumber = 1 | 2 | 3 | 4 | 5;

interface JourneyStepMeta {
  readonly step: StepNumber;
  readonly code: string;
  readonly title: string;
  readonly shortTitle: string;
  readonly subtitle: string;
}

export const JOURNEY_STEPS: readonly JourneyStepMeta[] = [
  {
    step: 1,
    code: 'Step 1',
    title: 'What are we Celebrating?',
    shortTitle: 'Celebration',
    subtitle: 'Choose the occasion you are hosting at Zion Events Place.',
  },
  {
    step: 2,
    code: 'Step 2',
    title: 'Theme & Guest Scale',
    shortTitle: 'Theme & Guests',
    subtitle: 'Choose your preferred event theme and estimated guest count.',
  },
  {
    step: 3,
    code: 'Step 3',
    title: 'Date & Budget Range',
    shortTitle: 'Date & Budget',
    subtitle: 'Select your celebration date and target budget range.',
  },
  {
    step: 4,
    code: 'Step 4',
    title: 'Client Information',
    shortTitle: 'Client Details',
    subtitle: 'Complete your booking details to reserve your date.',
  },
  {
    step: 5,
    code: 'Step 5',
    title: 'Review & Complete Booking',
    shortTitle: 'Final Review',
    subtitle: 'Review your details before proceeding.',
  },
] as const;

export const EVENT_TYPES = [
  {
    id: 'Wedding',
    label: 'Wedding',
    emoji: '💍',
    tagline: 'Ceremony & reception tailored for timeless vows',
    imageSrc: '/images/events/weddings/wedding1.webp',
    imageAlt: 'Romantic wedding ceremony at Zion Events Place',
  },
  {
    id: 'Debut',
    label: 'Debut',
    emoji: '👑',
    tagline: 'An unforgettable 18th milestone celebration',
    imageSrc: '/images/events/debuts-birthdays/debut1.webp',
    imageAlt: 'Elegant 18th birthday debut celebration at Zion Events Place',
  },
  {
    id: 'Birthday',
    label: 'Birthday',
    emoji: '🎂',
    tagline: 'Intimate dinners to lively milestone parties',
    imageSrc: '/images/events/debuts-birthdays/birthday1.webp',
    imageAlt: 'Festive birthday celebration setup at Zion Events Place',
  },
  {
    id: 'Christening',
    label: 'Christening',
    emoji: '🕊️',
    tagline: 'Warm daytime gatherings for family & loved ones',
    imageSrc: '/images/events/christenings/christening1.webp',
    imageAlt: 'Warm family christening reception at Zion Events Place',
  },
  {
    id: 'Christmas Party',
    label: 'Christmas Party',
    emoji: '🎄',
    tagline: 'Festive corporate nights & holiday reunions',
    imageSrc: '/images/events/holidays/christmas-party.webp',
    imageAlt: 'Holiday Christmas party celebration at Zion Events Place',
  },
  {
    id: 'Gender Reveal',
    label: 'Gender Reveal',
    emoji: '🎀',
    tagline: 'Scenic sunset reveals with curated styling',
    imageSrc: '/images/events/gender-reveals/gender-reveal.webp',
    imageAlt: 'Curated gender reveal celebration at Zion Events Place',
  },
  {
    id: 'Venue Only',
    label: 'Venue Only',
    emoji: '🏛️',
    tagline: 'Exclusive hall & garden space for your custom setup',
    imageSrc: '/images/venue/venue-view.webp',
    imageAlt: 'Exclusive Venue Only rental of Selah Hall and The Garden at Zion Events Place',
  },
] as const;

interface EventThemeChoice {
  readonly id: string;
  readonly label: string;
  readonly microTagline: string;
  readonly description: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

export const EVENT_THEMES: readonly EventThemeChoice[] = [
  {
    id: 'Modern',
    label: 'Modern',
    microTagline: 'Sleek lines, minimalist edge',
    description:
      'Crisp architectural lines, balanced ambient lighting, and minimalist styling crafted for a sleek contemporary celebration.',
    imageSrc: '/images/events/weddings/minimalist-luxury-ceremony-backdrop.webp',
    imageAlt: 'Modern minimalist celebration backdrop at Zion Events Place',
  },
  {
    id: 'Classic',
    label: 'Classic',
    microTagline: 'Timeless polish, refined grace',
    description:
      'Graceful symmetry, soft neutral drapery, and refined floral centerpieces that lend enduring elegance to formal gatherings.',
    imageSrc: '/images/about/about-story-2.webp',
    imageAlt: 'Classic formal reception hall setup at Zion Events Place',
  },
  {
    id: 'Enchanted',
    label: 'Enchanted',
    microTagline: 'Warm glow, whimsical florals',
    description:
      'Cascading fairy lights, lush garden greenery, and warm candlelit accents that transform the space into a romantic retreat.',
    imageSrc: '/images/events/weddings/wedding8.webp',
    imageAlt: 'Enchanted evening celebration beneath warm fairy lights at Zion Events Place',
  },
  {
    id: 'Glamorous',
    label: 'Glamorous',
    microTagline: 'Bold luxury, radiant grandeur',
    description:
      'Dramatic evening spotlights, shimmering metallic accents, and opulent centerpiece styling tailored for a show-stopping affair.',
    imageSrc: '/images/events/weddings/gorgeous-wedding-decor.webp',
    imageAlt: 'Glamorous luxury floral and spotlight reception decor at Zion Events Place',
  },
] as const;

export const GUEST_PRESETS = [30, 50, 70, 100, 120, 150] as const;

interface BudgetRangeOption {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
}

const WEDDING_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱170,000 – ₱220,000',
    label: '₱170,000 – ₱220,000',
    detail: 'Intimate Wedding (₱170k Mon–Thu) & Zion Classic (₱175k–₱199k)',
  },
  {
    id: '₱220,000 – ₱320,000',
    label: '₱220,000 – ₱320,000',
    detail: 'Zion Premium with Selah Hall, LED Wall & Photo/Video (₱275k–₱299k)',
  },
  {
    id: '₱320,000 – ₱420,000',
    label: '₱320,000 – ₱420,000',
    detail: 'Zion Ultimate all-in with Glam Team, Prenup & Fireworks (₱360k–₱385k)',
  },
  {
    id: '₱420,000+',
    label: '₱420,000+',
    detail: 'Zion Ultimate with 120+ guests or bespoke upgrades',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const DEBUT_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱165,000 – ₱210,000',
    label: '₱165,000 – ₱210,000',
    detail: 'Zion Essential Debut (₱165k for 50 pax · ₱189k for 100 pax)',
  },
  {
    id: '₱210,000 – ₱300,000',
    label: '₱210,000 – ₱300,000',
    detail: 'Zion Premium Hassle-Free (₱250k for 50 pax · ₱289k for 100 pax)',
  },
  {
    id: '₱300,000+',
    label: '₱300,000+',
    detail: 'Premium Debut with 120+ guests & bespoke styling',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const BIRTHDAY_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱155,000 – ₱190,000',
    label: '₱155,000 – ₱190,000',
    detail: 'Zion Essential — The Elegant Celebration (₱155k–₱179k)',
  },
  {
    id: '₱190,000 – ₱280,000',
    label: '₱190,000 – ₱280,000',
    detail: 'Zion Prestige — The Ultimate Milestone (₱240k–₱269k)',
  },
  {
    id: '₱280,000+',
    label: '₱280,000+',
    detail: 'Milestone Gala with 120+ guests & luxury upgrades',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const GENDER_REVEAL_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱58,000 – ₱95,000',
    label: '₱58,000 – ₱95,000',
    detail: 'Classic (30–70 pax) or Premium Gender Reveal (30 pax)',
  },
  {
    id: '₱95,000 – ₱135,000',
    label: '₱95,000 – ₱135,000',
    detail: 'Classic (70–120 pax) or Premium Gender Reveal (50–70 pax)',
  },
  {
    id: '₱135,000 – ₱185,000',
    label: '₱135,000 – ₱185,000',
    detail: 'Premium (100–120 pax) or Zion Essential Selah Hall',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const CHRISTENING_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱68,000 – ₱95,000',
    label: '₱68,000 – ₱95,000',
    detail: 'Christening Package (50 pax ₱68k · 70 pax ₱86k · 100 pax ₱95k)',
  },
  {
    id: '₱95,000 – ₱140,000',
    label: '₱95,000 – ₱140,000',
    detail: 'Christening Package for 100–150 guests (₱95k–₱140k)',
  },
  {
    id: '₱140,000 – ₱185,000',
    label: '₱140,000 – ₱185,000',
    detail: 'Zion Essential — The Elegant Celebration (Selah Hall + LED Wall)',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const CHRISTMAS_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱120,000 – ₱155,000',
    label: '₱120,000 – ₱155,000',
    detail: 'Starry Night All-Inclusive 100 pax (₱135k; +₱900/excess)',
  },
  {
    id: '₱155,000 – ₱210,000',
    label: '₱155,000 – ₱210,000',
    detail: 'Starry Night for 125–180 pax (+₱900/excess head)',
  },
  {
    id: '₱210,000 – ₱280,000',
    label: '₱210,000 – ₱280,000',
    detail: 'Zion Prestige Corporate Gala & Appreciation Night (₱240k–₱269k)',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

export function getBudgetRangesForEvent(eventType: string): readonly BudgetRangeOption[] {
  if (eventType === 'Debut') return DEBUT_BUDGET_RANGES;
  if (eventType === 'Birthday') return BIRTHDAY_BUDGET_RANGES;
  if (eventType === 'Gender Reveal') return GENDER_REVEAL_BUDGET_RANGES;
  if (eventType === 'Christening') return CHRISTENING_BUDGET_RANGES;
  if (eventType === 'Christmas Party') return CHRISTMAS_BUDGET_RANGES;
  return WEDDING_BUDGET_RANGES;
}

export const CURATED_ADDONS = [
  'LED Wall & Ambient Lighting',
  'Full-Course Catering & Grazing',
  'Photo & Video Coverage',
  'Event Styling & Florals',
  'Acoustic / Live Entertainment',
  'Poolside Cocktail Hour',
] as const;

export const VENUE_ONLY_CART_ADDON = 'Outside Food / Mobile Cart Electricity (₱1,500/cart)';

export const VENUE_ONLY_CURATED_ADDONS = [
  VENUE_ONLY_CART_ADDON,
  'Outside Accredited Catering Setup (Waived Corkage)',
  'Outside Lights & Sounds Setup (Waived Corkage)',
  'Extended Air-Conditioning Hours (Ingress / Egress)',
  'Skyline Garden Cocktail Standing Tables Setup',
  'Extra Wooden Tables & Tiffany Chairs (100+ pax)',
] as const;

export const VENUE_ONLY_PDF_INCLUSIONS = [
  'Exclusive rental of Selah Hall & The Garden (4 hrs ingress no AC · 4 hrs AC program · 2 hrs egress no AC)',
  'Spacious Skyline Garden cocktail area with standing tables + rectangular wooden tables & cushioned Tiffany chairs for 100 pax',
  'Complimentary Suite Room & Swimming Pool access (8:00 AM–10:00 PM), 45-car parking with attendant & back-up generator',
  'Housekeeping & security personnel + waived corkage for outside catering and lights & sounds',
] as const;

export const LOADING_MESSAGES = [
  'Evaluating your selected theme, guest count & budget…',
  'Ranking best-match & best-value official Zion packages…',
  'Preparing your tailored Zion recommendations…',
] as const;

export const VENUE_ONLY_LOADING_MESSAGES = [
  'Confirming your exclusive date availability…',
  'Applying Zion’s fixed Venue Only seasonal rate…',
  'Preparing your 50% Venue Only reservation downpayment…',
] as const;
