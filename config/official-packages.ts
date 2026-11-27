import type { EventPackageMediaKey } from './event-package-pages';

export type OfficialCategorySlug =
  | 'wedding-reception'
  | 'debut'
  | 'birthday'
  | 'gender-reveal'
  | 'christmas-party'
  | 'christening'
  | 'venue-only';

export type BookingEventTypeId =
  | 'Wedding'
  | 'Debut'
  | 'Birthday'
  | 'Christening'
  | 'Christmas Party'
  | 'Gender Reveal'
  | 'Venue Only';

export interface OfficialPaxTier {
  readonly pax: number;
  readonly price: number;
  readonly label?: string;
  readonly isPeak?: boolean;
}

export interface OfficialInclusionGroup {
  readonly category: string;
  readonly items: readonly string[];
}

export interface OfficialEventCategoryDefinition {
  readonly slug: OfficialCategorySlug;
  readonly name: string;
  readonly bookingEventType: BookingEventTypeId;
  readonly eventPageKey?: EventPackageMediaKey;
  readonly routeHref: string;
  readonly description: string;
  readonly coverImageUrl: string;
  readonly displayOrder: number;
}

export interface OfficialPackageDefinition {
  readonly id: string;
  readonly slug: string;
  readonly categorySlug: OfficialCategorySlug;
  readonly categoryName: string;
  readonly name: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly badge?: string;
  readonly pdfPage: number;
  readonly eventTypes: readonly BookingEventTypeId[];
  readonly secondaryEventTypes?: readonly BookingEventTypeId[];
  readonly price: number;
  readonly paxIncluded: number;
  readonly paxTiers: readonly OfficialPaxTier[];
  readonly excessPaxFee: number;
  readonly peakPrice?: number;
  readonly peakMonths?: readonly number[]; // 1-based month numbers (e.g., 2 = Feb, 6 = Jun, 12 = Dec)
  readonly downpaymentPercent: number;
  readonly reservationFee: number;
  readonly checkInTime: string;
  readonly checkOutTime: string;
  readonly effectiveDate?: string;
  readonly scheduleRestriction?: string;
  readonly basePackageName?: string;
  readonly idealFor?: readonly string[];
  readonly policyNotes: readonly string[];
  readonly exclusions?: readonly string[];
  readonly paymentTerms?: readonly string[];
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly tagline: string;
  readonly venueAccessSummary: string;
  readonly highlights: readonly string[];
  readonly inclusionGroups: readonly OfficialInclusionGroup[];
}

export interface OfficialPackageQuote {
  readonly basePrice: number;
  readonly tierPax: number;
  readonly tierLabel: string;
  readonly excessGuests: number;
  readonly excessPaxFee: number;
  readonly excessTotal: number;
  readonly estimatedTotal: number;
  readonly downpaymentPercent: number;
  readonly downpaymentAmount: number;
  readonly remainingBalance: number;
  readonly isPeakRate: boolean;
}

export function formatPhp(amount: number): string {
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}

export function formatPhpCode(amount: number): string {
  return `PHP ${Math.round(amount).toLocaleString('en-PH')}`;
}

export const OFFICIAL_EVENT_CATEGORIES: readonly OfficialEventCategoryDefinition[] = [
  {
    slug: 'wedding-reception',
    name: 'Weddings',
    bookingEventType: 'Wedding',
    eventPageKey: 'weddings',
    routeHref: '/events/weddings',
    description:
      'Curated all-in wedding reception and ceremony packages including Zion Classic, Zion Premium, Zion Ultimate, and Intimate Wedding.',
    coverImageUrl: '/images/events/weddings/wedding1.webp',
    displayOrder: 1,
  },
  {
    slug: 'debut',
    name: 'Debuts',
    bookingEventType: 'Debut',
    eventPageKey: 'debuts',
    routeHref: '/events/debuts',
    description:
      'Elegant 18th birthday celebration packages featuring Zion Essential and our best-selling Zion Premium Hassle-Free debut experience.',
    coverImageUrl: '/images/events/debuts-birthdays/debut1.webp',
    displayOrder: 2,
  },
  {
    slug: 'birthday',
    name: 'Birthdays & Milestones',
    bookingEventType: 'Birthday',
    eventPageKey: 'birthdays',
    routeHref: '/events/birthdays',
    description:
      'Versatile milestone packages — Zion Essential ("The Elegant Celebration") and Zion Prestige ("The Ultimate Milestone Celebration") — for birthdays, anniversaries, and galas.',
    coverImageUrl: '/images/events/debuts-birthdays/birthday1.webp',
    displayOrder: 3,
  },
  {
    slug: 'gender-reveal',
    name: 'Gender Reveal',
    bookingEventType: 'Gender Reveal',
    eventPageKey: 'genderReveal',
    routeHref: '/events/gender-reveal',
    description:
      'Zion Special Gatherings packages for joyful baby gender reveals with flexible 30 to 120 pax tiers and curated minimalist setups.',
    coverImageUrl: '/images/events/gender-reveals/gender-reveal.webp',
    displayOrder: 4,
  },
  {
    slug: 'christmas-party',
    name: 'Christmas Party',
    bookingEventType: 'Christmas Party',
    eventPageKey: 'christmasParty',
    routeHref: '/events/christmas-party',
    description:
      'Festive year-end and corporate celebration packages featuring the all-inclusive 12-hour Zion Christmas Package — "Starry Night".',
    coverImageUrl: '/images/events/holidays/christmas-party.webp',
    displayOrder: 5,
  },
  {
    slug: 'christening',
    name: 'Christening',
    bookingEventType: 'Christening',
    eventPageKey: 'christening',
    routeHref: '/events/christening',
    description:
      'Warm family-centered baptism and christening reception packages with flexible 50 to 150 pax tiers, suite day-use, and managed buffet.',
    coverImageUrl: '/images/events/christenings/christening1.webp',
    displayOrder: 6,
  },
  {
    slug: 'venue-only',
    name: 'Venue Only',
    bookingEventType: 'Venue Only',
    routeHref: '/facilities#venue-only',
    description:
      'Exclusive venue-only rental of Selah Hall, The Garden, and Skyline Garden with tables, Tiffany chairs, suite room, pool access, and waived catering corkage.',
    coverImageUrl: '/images/venue/venue-view.webp',
    displayOrder: 7,
  },
] as const;

const WEDDING_CLASSIC_GROUPS: readonly OfficialInclusionGroup[] = [
  {
    category: 'Venue Experience',
    items: [
      'Exclusive 5-hour use of The Main Garden & Air-Conditioned Back-up Indoor Hall',
      '15-hour access to 1 Suite Room + 1 Deluxe Room (7:00 AM–10:00 PM)',
      'Secured parking for up to 45 vehicles with attendant assistance',
      'Back-up generator for uninterrupted celebration',
    ],
  },
  {
    category: 'Catering (Food & Beverages)',
    items: [
      'Buffet service with professional waiters & uniformed servers',
      '3 Main Courses (Chicken, Pork, Fish)',
      '1 Pasta dish, Sides & Dessert',
      'Unlimited rice and iced tea (3 hours)',
      'FREE plated food tasting for 2 pax (maximum of 2 trials)',
    ],
  },
  {
    category: 'Coordination & Program Management',
    items: [
      'Dedicated Wedding Management Team (8 uniformed coordinators with two-way radios)',
      'Bride and Groom Managers, Technical Managers, Registration Head, Floor Plan Head & Support Coordinators',
      'Comprehensive pre-event detailing meeting (timeline, supplier directory, floor plan, styling alignment)',
      'Free consultations via FB Messenger (8:00 AM–5:00 PM)',
      'Final coordination meeting for guest list, program confirmation & last-minute concerns',
    ],
  },
  {
    category: 'Styling & Set-up',
    items: [
      'Dressed rectangular tables with linens & Gold Tiffany chairs with cushions',
      'Flower centerpieces & acrylic table numbers for all guest tables',
      'Table runners & chair ribbons matched to your theme',
      'Elegant white couch & flowered white stage arc',
      '10 pairs of aisle flower arrangements (artificial)',
      'Backdrop styling for reception with lighted "Always & Forever" signage',
      'Glass podium for speakers',
    ],
  },
  {
    category: 'Basic Sounds System',
    items: [
      'Complete sound system with Program DJ',
      '2 FBT Speakers (2,000 watts), 8-channel mixer & 3 wireless microphones with stand',
      'Free use of projector + wide screen',
    ],
  },
  {
    category: 'Exclusive Freebies',
    items: [
      'White Bridal Entrance Backdrop & 1 bottle of red wine for toasting',
      'Round cocktail tables & Acrylic Seat Chart for registration',
      'Use of Customized Selfie Mirror',
      'Swimming Pool Access (7:00 AM–5:00 PM)',
    ],
  },
];

const GENDER_REVEAL_CLASSIC_GROUPS: readonly OfficialInclusionGroup[] = [
  {
    category: 'Venue & Amenities',
    items: [
      'Garden Hall rental accommodating up to 150 guests',
      'Exclusive property use for private on-the-day photoshoot',
      'Hassle-free parking for 40 cars with attendant',
      'Swimming Pool Access (8:00 AM–5:00 PM)',
      'Back-up generator & dedicated venue coordinators',
    ],
  },
  {
    category: 'Catering & Service',
    items: [
      'Managed Buffet with 3 main courses (Chicken, Pork, Fish), pasta, sides & dessert',
      'Unlimited rice and iced tea for 3 hours',
      '2 professional waiters & uniformed servers',
    ],
  },
  {
    category: 'Styling & Audio-Visual',
    items: [
      'Wooden tables dressed to theme with rustic, greenery, or wooden décor setup',
      'White elegant couch for the expecting parents',
      'Lights & sounds with DJ, 3 wireless microphones + 1 wired microphone',
      'Projector with wide screen & operator',
    ],
  },
];

export const OFFICIAL_PACKAGES: readonly OfficialPackageDefinition[] = [
  // 1. WEDDINGS — Page 1
  {
    id: 'wedding-zion-classic',
    slug: 'zion-classic',
    categorySlug: 'wedding-reception',
    categoryName: 'Weddings',
    name: 'Zion Classic',
    shortName: 'Zion Classic',
    subtitle: 'Essential All-In Wedding Package',
    pdfPage: 1,
    eventTypes: ['Wedding'],
    price: 199000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 175000, label: '50 pax' },
      { pax: 100, price: 199000, label: '100 pax' },
    ],
    excessPaxFee: 1600,
    downpaymentPercent: 30,
    reservationFee: 30000,
    checkInTime: '7:00 AM',
    checkOutTime: '10:00 PM',
    effectiveDate: 'May 30, 2026',
    policyNotes: [
      'Rates effective May 30, 2026',
      'No Hidden Charges',
      'No Corkages for Lechon and Chopper',
      'Crew Meals included for our staff',
    ],
    imageSrc: '/images/events/weddings/dsc04920.webp',
    imageAlt: 'Zion Classic wedding reception setup at Zion Events Place',
    tagline:
      'Complete garden and indoor backup wedding experience with catering, 8-person coordination team, styling, sound system, and bridal rooms.',
    venueAccessSummary:
      '5-hour Main Garden & AC Indoor Hall + 15-hour Suite & Deluxe Room (7AM–10PM)',
    highlights: [
      'Exclusive 5-hour Main Garden & AC Back-up Indoor Hall + 15-hour Suite & Deluxe Room',
      'Buffet catering (3 mains, pasta, sides, dessert, 3-hr unli rice & iced tea) + free tasting for 2',
      '8 uniformed wedding coordinators with two-way radios & full styling with Gold Tiffany chairs',
      'Program DJ, 2,000W FBT speakers, projector, selfie mirror, red wine & pool access',
    ],
    inclusionGroups: WEDDING_CLASSIC_GROUPS,
  },

  // 2. WEDDINGS — Page 2
  {
    id: 'wedding-zion-premium',
    slug: 'zion-premium',
    categorySlug: 'wedding-reception',
    categoryName: 'Weddings',
    name: 'Zion Premium',
    shortName: 'Zion Premium',
    subtitle: 'Our Most Popular Wedding Package',
    badge: 'Most Popular',
    pdfPage: 2,
    eventTypes: ['Wedding'],
    price: 299000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 275000, label: '50 pax' },
      { pax: 100, price: 299000, label: '100 pax' },
    ],
    excessPaxFee: 2000,
    downpaymentPercent: 30,
    reservationFee: 40000,
    checkInTime: '4:00 PM (Day Before)',
    checkOutTime: '10:00 PM (Event Day)',
    effectiveDate: 'May 10, 2026',
    basePackageName: 'Zion Classic',
    policyNotes: [
      'Rates effective May 10, 2026',
      'Includes everything in Zion Classic, PLUS Selah Hall, LED Wall, Photo/Video + SDE, 30-hr rooms, Grazing Table, Host & Photobooth',
      'No Hidden Charges · No Corkages for Lechon and Chopper · Crew Meals included for our staff',
    ],
    imageSrc: '/images/events/weddings/dsc05482.webp',
    imageAlt: 'Zion Premium wedding celebration inside Selah Hall at Zion Events Place',
    tagline:
      'Our most popular wedding tier upgrading Zion Classic with Selah Glass Hall, 8×12ft LED Wall, full Photo/Video + SDE, 30-hour overnight rooms, grazing table, host, and photobooth.',
    venueAccessSummary:
      'Selah Glass Hall (8×12ft LED Wall) + Main Garden + 30-hour Overnight Suite & Deluxe Room',
    highlights: [
      'NEW Selah Grand Reception Glass Hall with fairy lights, wall drapery & 8ft × 12ft LED Wall',
      'Full-day Photo & Video coverage with Same-Day Edit (SDE), aerial drone & 256GB flash drive',
      '30-hour overnight Suite & Deluxe Room access (4PM day before – 10PM event day) + pool',
      'Cocktail Grazing Table, Zion-accredited Program Host & 3-hour Unlimited Photobooth',
    ],
    inclusionGroups: [
      {
        category: 'Selah Hall (NEW)',
        items: [
          'Grand Reception Glass Hall with Fairy lights Ceiling Treatment & Wall Drapery',
          '8ft × 12ft Full Reception LED Wall Display for SDE, program visuals, entrance moments & AVPs',
        ],
      },
      {
        category: 'Full Photo & Video Coverage + SDE',
        items: [
          'Full-day coverage (Preparation to End of Reception)',
          'Same-Day Edit (SDE) Wedding Film Highlights & Aerial drone coverage (venue permitting)',
          '100 enhanced and professionally edited wedding photos',
          'Free 256GB Flash Drive for transferring of files',
        ],
      },
      {
        category: '30-Hours Overnight Room Access',
        items: [
          'Exclusive use of Suite Room & Deluxe Room (good for 4 to 5 persons per room)',
          'Complimentary Swimming Pool Access (4:00 PM day before until 10:00 PM event day)',
        ],
      },
      {
        category: 'Grazing Table for Cocktail Hour',
        items: [
          'Seasonal fruits, Mini doughnuts, Mini waffles, Kakanin, Nachos with cheese, Marshmallows, Biscuits & Melon juice',
        ],
      },
      {
        category: 'Professional Program Host & Complimentary Photobooth',
        items: [
          'Zion-accredited professional host with program planning, flow design & 1 dedicated program meeting',
          'Unlimited 3-hour Strip-Sized Photobooth (no-stop time) with instant prints, attendant & soft copies',
        ],
      },
      {
        category: 'Base Inclusions (Everything in Zion Classic)',
        items: [
          'Full Zion Classic catering (3 mains, pasta, sides, dessert, tasting), 8-person Wedding Management Team, styling, Gold Tiffany chairs, Program DJ, 2,000W speakers, projector & exclusive freebies',
        ],
      },
    ],
  },

  // 3. WEDDINGS — Page 3
  {
    id: 'wedding-zion-ultimate',
    slug: 'zion-ultimate',
    categorySlug: 'wedding-reception',
    categoryName: 'Weddings',
    name: 'Zion Ultimate',
    shortName: 'Zion Ultimate',
    subtitle: 'Our Most Complete & Value Wedding Package',
    badge: 'Most Complete',
    pdfPage: 3,
    eventTypes: ['Wedding'],
    price: 385000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 360000, label: '50 pax' },
      { pax: 100, price: 385000, label: '100 pax' },
    ],
    excessPaxFee: 2200,
    downpaymentPercent: 30,
    reservationFee: 50000,
    checkInTime: '4:00 PM (Day Before)',
    checkOutTime: '10:00 PM (Event Day)',
    effectiveDate: 'May 30, 2026',
    basePackageName: 'Zion Premium',
    policyNotes: [
      'Rates effective May 30, 2026',
      'Includes everything in Zion Premium, PLUS Full Glam Team, Coffee Cart / Mobile Bar, 4 Main Courses, 3-Tier Cake, Prenup Shoot, Ceremony Officiating & Fireworks',
      'No Hidden Charges · No Corkages for Lechon and Chopper · Crew Meals included for Zion staff & Photo/Video team',
    ],
    imageSrc: '/images/events/weddings/dsc08346.webp',
    imageAlt: 'Zion Ultimate luxury all-in wedding celebration at Zion Events Place',
    tagline:
      'Our flagship all-in luxury wedding adding Full Glam HMUA, Coffee Cart or Mobile Bar, 4-course upgrade with 3-tier cake, Prenup Shoot, Ceremony Officiant & florals, and Fireworks Display.',
    venueAccessSummary:
      'Full Estate Access (Selah Hall, Main Garden, 30-hr Overnight Rooms & Free Prenup Venue)',
    highlights: [
      'Full Glam Team (3 bridal looks, groom grooming, unlimited retouches + 2 Mothers HMUA)',
      'Coffee Cart (100 pax) or Mobile Bar (70 pax) + 4 Main Courses (with Beef) & 3-Layer Edible Cake',
      'Prenup Photoshoot & Save the Date Video + free venue use & Photo/Video crew meals',
      'Wedding Officiant & Marriage Certificate processing, Fresh Bridal Bouquet & 1m 20s Fireworks',
    ],
    inclusionGroups: [
      {
        category: 'Full Glam and Beauty Team',
        items: [
          'Professional Bridal Hair & Makeup (3 looks) with hair accessories & unlimited retouches',
          'Light grooming for the Groom',
          'Hair & Makeup for 2 Mothers (or designated family members)',
        ],
      },
      {
        category: 'Elevated Guests Experience',
        items: [
          'Choice of Coffee Cart (good for 100 pax) OR Mobile Bar (good for 70 pax)',
          'Professional barista on duty with hot & iced beverage selections in a styled 2×2 booth',
        ],
      },
      {
        category: 'Enhanced Catering Upgrade',
        items: [
          '4 Main Courses (Chicken, Pork, Fish, Beef)',
          '3-Layered All-Edible White Wedding Cake',
        ],
      },
      {
        category: 'Prenup Shoot & Save the Date Video',
        items: [
          'Prenup Photoshoot & Save the Date Video with 50 enhanced prenup photos',
          'Free Use of Venue for Prenup shoot with Prep Room',
          'Crew Meals of the Photo and Video Staff on the wedding day',
        ],
      },
      {
        category: 'Ceremony Enhancements',
        items: [
          'Wedding Officiating (Civil, Garden, or Christian Ceremony) & Processing of Marriage Certificate',
          'Fresh Bridal Bouquet, Groom’s Boutonniere & 20 Additional Boutonnieres (Groomsmen, Parents & Principal Sponsors)',
          '8 Mini Bouquets, 3 Flower Baskets, Flower Crown & Fresh Petals for throwing',
        ],
      },
      {
        category: 'Fireworks Display & Full Zion Premium Base',
        items: [
          '1 Minute and 20 Seconds Classic Fireworks Display with Fireworks Operator',
          'Includes everything in Zion Premium (Selah Hall, 8×12ft LED Wall, Full Photo/Video + SDE, 30-hr rooms, Grazing Table, Host, Photobooth & full Zion Classic suite)',
        ],
      },
    ],
  },

  // 4. WEDDINGS — Page 4
  {
    id: 'wedding-intimate',
    slug: 'intimate-wedding',
    categorySlug: 'wedding-reception',
    categoryName: 'Weddings',
    name: 'Intimate Wedding',
    shortName: 'Intimate Wedding',
    subtitle: 'Mondays to Thursdays Only · Good for 30 Pax',
    badge: 'Mon–Thu Only',
    pdfPage: 4,
    eventTypes: ['Wedding'],
    price: 170000,
    paxIncluded: 30,
    paxTiers: [{ pax: 30, price: 170000, label: '30 pax (Mon–Thu)' }],
    excessPaxFee: 2000,
    downpaymentPercent: 30,
    reservationFee: 30000,
    checkInTime: '7:00 AM',
    checkOutTime: '10:00 PM',
    effectiveDate: 'March 1, 2026',
    scheduleRestriction: 'Mondays to Thursdays Only',
    policyNotes: [
      'Mondays to Thursdays Only',
      'Rates effective March 1, 2026',
      'No Hidden Charges · No Corkages for Lechon and Chopper · Crew Meals included for our staff',
    ],
    imageSrc: '/images/events/weddings/dsc08381.webp',
    imageAlt: 'Intimate weekday garden wedding celebration at Zion Events Place',
    tagline:
      'Weekday-exclusive intimate wedding crafted for 30 closest loved ones with the complete Zion Classic venue, catering, styling, 8-person coordination, and freebies.',
    venueAccessSummary:
      'Mon–Thu Exclusive · 5-hr Main Garden & AC Indoor Hall + 15-hr Suite & Deluxe Room (7AM–10PM)',
    highlights: [
      'Designed exclusively for Mondays to Thursdays (30 pax; PHP 2,000/head excess)',
      'Exclusive 5-hr Main Garden & AC Back-up Indoor Hall + 15-hr Suite & Deluxe Room (7AM–10PM)',
      'Full buffet catering (3 mains, pasta, sides, dessert, free tasting) & 8 uniformed coordinators',
      'Gold Tiffany chairs, stage arc, 10 aisle flower pairs, Program DJ, projector & bridal freebies',
    ],
    inclusionGroups: WEDDING_CLASSIC_GROUPS,
  },

  // 5. DEBUTS — Page 5
  {
    id: 'debut-zion-essential',
    slug: 'debut-zion-essential',
    categorySlug: 'debut',
    categoryName: 'Debuts',
    name: 'Zion Essential (Debut)',
    shortName: 'Zion Essential',
    subtitle: 'Simple yet Elegant Debut Package',
    pdfPage: 5,
    eventTypes: ['Debut'],
    price: 189000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 165000, label: '50 pax' },
      { pax: 100, price: 189000, label: '100 pax' },
    ],
    excessPaxFee: 1000,
    downpaymentPercent: 30,
    reservationFee: 30000,
    checkInTime: '10:00 AM',
    checkOutTime: '10:00 PM',
    policyNotes: [
      'No Hidden Charges',
      'No Corkages for Lechon and Chopper',
      'No Crew Meal needed for our staff',
    ],
    imageSrc: '/images/events/debuts-birthdays/debut1-2.webp',
    imageAlt: 'Zion Essential 18th birthday debut reception setup at Zion Events Place',
    tagline:
      'Simple yet elegant 18th birthday debut package with Main Garden, AC Holding Hall, 12-hour suite & pool access, buffet catering, cohesive styling, and DJ.',
    venueAccessSummary:
      '5-hr Main Garden & AC Indoor Holding Hall + 12-hr Suite Room & Pool (10AM–10PM)',
    highlights: [
      '5-hr Main Garden & AC Indoor Holding Hall + 12-hr Suite Room & Swimming Pool (10AM–10PM)',
      'Buffet catering (3 mains, pasta, sides, dessert, 3-hr unli rice & iced tea) + free tasting for 2',
      'Cohesive themed stage backdrop (Balloon or Floral), Gold Tiffany chairs & white couch',
      'Program DJ, 2,000W FBT speakers, projector, selfie mirror, cocktail tables & acrylic seat chart',
    ],
    inclusionGroups: [
      {
        category: 'Venue Experience',
        items: [
          '5-hour exclusive use of The Main Garden & 5-hour exclusive use of Air-Conditioned Indoor Holding Hall',
          '12 hours Swimming Pool Access (10:00 AM–10:00 PM) & 12 hours Room Access of 1 Suite Room (10:00 AM–10:00 PM)',
          'Secured parking for up to 45 vehicles with attendant & full back-up generator',
        ],
      },
      {
        category: 'Catering (Food & Beverages)',
        items: [
          'Buffet service with professional waiters & uniformed servers',
          '3 Main Courses (Chicken, Pork, Fish), 1 Pasta dish, Sides & Dessert',
          'Unlimited rice & iced tea (3 hours) + complimentary plated food tasting for 2 pax (max 2 trials)',
        ],
      },
      {
        category: 'Styling & Set-up',
        items: [
          'Clean cohesive theme styling with dressed rectangular tables & linens',
          'Gold Tiffany Chairs with cushions, flower centerpieces & acrylic table numbers',
          'Themed Stage Backdrop (Balloon or Floral), Elegant White Couch & Flowered Stage',
        ],
      },
      {
        category: 'Basic Sounds System & Exclusive Freebies',
        items: [
          'Complete sound system with Program DJ, 2 FBT Speakers (2,000W), 8-channel mixer, 3 wireless mics & free projector + wide screen',
          'Full-body customized selfie mirror, cocktail tables, registration area styling & acrylic seat chart display',
        ],
      },
    ],
  },

  // 6. DEBUTS — Page 6
  {
    id: 'debut-zion-premium-hassle-free',
    slug: 'debut-zion-premium-hassle-free',
    categorySlug: 'debut',
    categoryName: 'Debuts',
    name: 'Zion Premium Hassle-Free (Debut)',
    shortName: 'Zion Premium Hassle-Free',
    subtitle: 'Our Best Seller · Premium Debut Experience',
    badge: 'Best Seller',
    pdfPage: 6,
    eventTypes: ['Debut'],
    price: 289000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 250000, label: '50 pax' },
      { pax: 100, price: 289000, label: '100 pax' },
    ],
    excessPaxFee: 1200,
    downpaymentPercent: 30,
    reservationFee: 40000,
    checkInTime: '10:00 AM',
    checkOutTime: '10:00 PM',
    basePackageName: 'Zion Essential (Debut)',
    policyNotes: [
      'Includes everything in Zion Essential Debut Package, PLUS Selah Hall, LED Wall, Photo/Video + SDE, Host, 3-hr Photobooth, Debutant Freebies & Grazing Table',
      'No Hidden Charges · No Corkages for Lechon and Chopper · Crew Meals included',
    ],
    imageSrc: '/images/events/debuts-birthdays/debut2-2.webp',
    imageAlt: 'Zion Premium Hassle-Free debut celebration inside Selah Hall at Zion Events Place',
    tagline:
      'Our best-selling hassle-free debut upgrading Zion Essential with Selah Glass Hall, 8×12ft LED Wall, full Photo/Video + SDE, Host, 3-hr Photobooth, 3-tier cake, 18 roses/candles/shots, and grazing table.',
    venueAccessSummary:
      'Selah Glass Hall (8×12ft LED Wall) + Main Garden + 12-hr Suite Room & Pool (10AM–10PM)',
    highlights: [
      'NEW Selah Glass Hall with fairy lights, wall drapery & 8ft × 12ft Full Reception LED Wall',
      'Full-day Photo & Video coverage with Same-Day Edit (SDE), drone & 100 edited debut photos',
      'Zion-accredited Program Host, 3-hr Unlimited Magnetic Strip Photobooth & Cocktail Grazing Table',
      'FREE 3-Layered Birthday Cake, 18 red roses, 18 tealight candles, 18 shot glasses & Save the Date Video',
    ],
    inclusionGroups: [
      {
        category: 'Selah Hall (NEW)',
        items: [
          'Grand Reception Glass Hall with Fairy lights Ceiling Treatment & Wall Drapery',
          '8ft × 12ft Full Reception LED Wall Display',
        ],
      },
      {
        category: 'Full Photo & Video Coverage + SDE',
        items: [
          'Full-day coverage (Preparation to End of Reception) with Same-Day Edit (SDE) Debut Film Highlights',
          'Aerial drone coverage (venue permitting) & 100 enhanced and professionally edited debut photos',
        ],
      },
      {
        category: 'Program Host & 3 Hours Unlimited Photobooth',
        items: [
          'Zion-accredited professional host with program planning, flow design & 1 dedicated program meeting',
          'Strip-sized magnetic frame photobooth (unlimited 3 hours, no-stop) with instant prints, attendant & soft copies',
        ],
      },
      {
        category: 'Complimentary Debutant Freebies',
        items: [
          'FREE 3-Layered Themed Birthday Cake & FREE Save the Date Video',
          'FREE USE of 18 artificial long-stemmed red roses, FREE 18 tealight candles & FREE 18 shot glasses',
        ],
      },
      {
        category: 'Welcome Snacks & Drinks + Full Zion Essential Base',
        items: [
          'Styled cocktail grazing table (seasonal fruits, mini doughnuts, mini waffles, kakanin, nachos with cheese, marshmallows, biscuits & melon juice)',
          'Includes everything in Zion Essential Debut Package (catering, 12-hr suite & pool, styling, Tiffany chairs, DJ & freebies)',
        ],
      },
    ],
  },

  // 7. BIRTHDAYS & MILESTONES — Page 7
  {
    id: 'birthday-zion-essential',
    slug: 'birthday-zion-essential',
    categorySlug: 'birthday',
    categoryName: 'Birthdays & Milestones',
    name: 'Zion Essential — The Elegant Celebration',
    shortName: 'Zion Essential',
    subtitle: 'The Elegant Celebration',
    pdfPage: 7,
    eventTypes: ['Birthday'],
    secondaryEventTypes: ['Christening', 'Gender Reveal'],
    price: 179000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 155000, label: '50 pax' },
      { pax: 100, price: 179000, label: '100 pax' },
    ],
    excessPaxFee: 1000,
    downpaymentPercent: 30,
    reservationFee: 30000,
    checkInTime: 'Event Ingress',
    checkOutTime: '5-Hour Event Proper',
    idealFor: [
      'Adult Birthday Celebrations',
      'Baptism & Christening Receptions',
      'Graduation Celebrations',
      'Baby Showers & Bridal Showers',
      'Gender Reveal Parties',
      'Family Thanksgiving Gatherings',
      'Simple Anniversary Celebrations',
    ],
    policyNotes: [
      'No Hidden Charges',
      'No Corkage Fee for Lechon & Chopper',
      'No Crew Meals Required for Zion Staff',
    ],
    imageSrc: '/images/events/debuts-birthdays/birthday1.webp',
    imageAlt: 'Zion Essential Elegant Celebration birthday setup at Zion Events Place',
    tagline:
      'Refined all-in celebration featuring Selah Hall, Main Garden, 8ft × 12ft LED Wall, buffet catering, fairylight ceiling drapery, Gold Tiffany chairs, and Program DJ.',
    venueAccessSummary:
      '5-hour Zion Main Garden, Holding Area & Air-Conditioned Selah Hall + 8×12ft LED Wall',
    highlights: [
      'Exclusive 5-hr Main Garden, Holding Area & Air-Conditioned Selah Hall with 8ft × 12ft LED Wall',
      '3 Main Courses, 1 Pasta, Rice & Dessert, 3-hr Unlimited Iced Tea & complimentary tasting for 2',
      'Fairylight & ceiling drapery, themed stage backdrop, Gold Tiffany chairs & white celebrant couch',
      'Program DJ, sound system, wireless mics, full-body selfie mirror, cocktail tables & acrylic seat chart',
    ],
    inclusionGroups: [
      {
        category: 'Venue Experience',
        items: [
          'Exclusive 5-hour use of Zion Main Garden & Holding Area',
          'Air-conditioned Selah Hall as exclusive indoor venue and weather backup',
          'Parking for up to 45 vehicles with attendants & full back-up generator',
        ],
      },
      {
        category: 'Catering',
        items: [
          '3 Main Courses, 1 Pasta Dish, Rice & Dessert with Unlimited Iced Tea (3 Hours)',
          'Buffet service with uniformed professional waiters & complimentary food tasting for 2 guests',
        ],
      },
      {
        category: 'Signature Styling',
        items: [
          'Fairylight & ceiling drapery treatment with themed stage backdrop (Balloon or Floral)',
          'Gold Tiffany Chairs with cushions, dressed rectangular tables with premium linens',
          'Elegant floral centerpieces, acrylic table numbers & white celebrant couch',
        ],
      },
      {
        category: 'Sounds System, LED Wall & Complimentary Privileges',
        items: [
          'Professional Program DJ, complete sound system, wireless microphones & 8ft × 12ft LED Wall Display with operator',
          'Full-body customized selfie mirror, reception cocktail tables & acrylic seating chart display',
          'No hidden charges, no corkage fee for Lechon & Chopper, no crew meals required for Zion staff',
        ],
      },
    ],
  },

  // 8. BIRTHDAYS & MILESTONES — Page 8
  {
    id: 'birthday-zion-prestige',
    slug: 'birthday-zion-prestige',
    categorySlug: 'birthday',
    categoryName: 'Birthdays & Milestones',
    name: 'Zion Prestige — The Ultimate Milestone Celebration',
    shortName: 'Zion Prestige',
    subtitle: 'The Ultimate Milestone Celebration',
    badge: 'Ultimate Milestone',
    pdfPage: 8,
    eventTypes: ['Birthday'],
    secondaryEventTypes: ['Christmas Party'],
    price: 269000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 240000, label: '50 pax' },
      { pax: 100, price: 269000, label: '100 pax' },
    ],
    excessPaxFee: 1000,
    downpaymentPercent: 30,
    reservationFee: 40000,
    checkInTime: 'Event Ingress',
    checkOutTime: '5-Hour Event Proper',
    basePackageName: 'Zion Essential ("The Elegant Celebration")',
    idealFor: [
      'Milestone Birthdays (21st, 50th, 60th & 70th)',
      'Silver & Golden Anniversaries',
      'Corporate Gala & Appreciation Night',
      'Family Reunion & Church Anniversaries',
      'Awards & Recognition Night, Welcome Dinner & VIP Private Celebrations',
    ],
    policyNotes: [
      'Includes everything in Zion Essential ("The Elegant Celebration"), PLUS Fireworks, Live Saxophonist & Violinist, Fresh Florals, Grazing Table, Host, Photobooth & Suite Room',
      'No Hidden Charges · No Corkage Fee for Lechon & Chopper · Crew Meals Included for Zion Staff',
    ],
    imageSrc: '/images/events/debuts-birthdays/birthday-2.webp',
    imageAlt: 'Zion Prestige luxury milestone banquet hall setup at Zion Events Place',
    tagline:
      'Show-stopping milestone celebration adding timed Outdoor Fireworks, Live Saxophonist & Violinist, fresh floral long tables, grazing table, professional host, 3-hr photobooth, and Suite Room.',
    venueAccessSummary:
      'Selah Hall (8×12ft LED Wall) + Main Garden + Complimentary Suite Room, Prep Area & Pool Access',
    highlights: [
      'Grand Finale Luxury Outdoor Fireworks Display timed to one specific song',
      'Live Luxury Entertainment: Professional Saxophonist (2 sets) & Professional Violinist (2 sets)',
      'Zion Prestige fresh floral arrangements, luxury long table option & premium gazebo floral styling',
      'Styled Grazing Table, Professional Event Host, 3-hr Photobooth, Suite Room, Pool & Dedicated Event Manager',
    ],
    inclusionGroups: [
      {
        category: 'Grand Finale & Live Luxury Entertainment',
        items: [
          'Luxury Outdoor Fireworks Display with fireworks operator timed to one specific song',
          'Professional Saxophonist (2 performance sets) & Professional Violinist (2 performance sets)',
        ],
      },
      {
        category: 'Zion Prestige Styling & Luxury Cocktail Experience',
        items: [
          'Luxury long table setup option, fresh floral table arrangements, designer styling details & premium gazebo floral styling',
          'Styled Grazing Table (seasonal fruits, mini doughnuts, mini waffles, nachos with cheese, marshmallows, biscuits & fruit juice)',
        ],
      },
      {
        category: 'Zion Hosting Experience',
        items: [
          'Zion Professional Event Host with personalized program planning meeting, customized program flow & guest engagement activities',
        ],
      },
      {
        category: 'Exclusive Prestige Privileges & Zion Essential Base',
        items: [
          'Complimentary Suite Room, Unlimited Photobooth (3 hours), Complimentary Swimming Pool Access & Private Prep Area (up to 5 guests)',
          'Dedicated Event Manager, priority planning meetings, crew meals included & full Zion Essential base (Selah Hall, 8×12ft LED Wall, catering, DJ & styling)',
        ],
      },
    ],
  },

  // 9. GENDER REVEAL — Page 9
  {
    id: 'gender-reveal-classic',
    slug: 'classic-gender-reveal',
    categorySlug: 'gender-reveal',
    categoryName: 'Gender Reveal',
    name: 'Classic Gender Reveal',
    shortName: 'Classic Gender Reveal',
    subtitle: 'Zion Special Gatherings',
    pdfPage: 9,
    eventTypes: ['Gender Reveal'],
    price: 58000,
    paxIncluded: 30,
    paxTiers: [
      { pax: 30, price: 58000, label: '30 pax' },
      { pax: 50, price: 76000, label: '50 pax' },
      { pax: 70, price: 95000, label: '70 pax' },
      { pax: 100, price: 120000, label: '100 pax' },
      { pax: 120, price: 135000, label: '120 pax' },
    ],
    excessPaxFee: 900,
    downpaymentPercent: 30,
    reservationFee: 15000,
    checkInTime: '8:00 AM',
    checkOutTime: '5:00 PM',
    policyNotes: [
      'Flexible tiered pricing: 30 pax (PHP 58,000), 50 pax (PHP 76,000), 70 pax (PHP 95,000), 100 pax (PHP 120,000), 120 pax (PHP 135,000)',
      'Garden Hall accommodates up to 150 guests with exclusive photoshoot access',
    ],
    imageSrc: '/images/events/gender-reveals/gender-reveal.webp',
    imageAlt: 'Classic Gender Reveal setup at Zion Events Place',
    tagline:
      'Joyful Garden Hall gender reveal starting at ₱58,000 (30 pax) up to ₱135,000 (120 pax) with managed buffet, rustic or greenery styling, DJ, projector, and pool access.',
    venueAccessSummary:
      'Garden Hall (up to 150 guests) + Exclusive Photoshoot Access + Pool (8AM–5PM)',
    highlights: [
      'Tiered rates: ₱58k (30 pax), ₱76k (50 pax), ₱95k (70 pax), ₱120k (100 pax), ₱135k (120 pax)',
      'Garden Hall rental + exclusive property photoshoot use, 40-car parking & pool access (8AM–5PM)',
      'Managed Buffet (3 mains: Chicken, Pork, Fish; pasta, sides, dessert; 3-hr unli rice & iced tea)',
      'Rustic/greenery/wooden décor, white couch, lights & sounds with DJ, 4 mics & projector with operator',
    ],
    inclusionGroups: GENDER_REVEAL_CLASSIC_GROUPS,
  },

  // 10. GENDER REVEAL — Page 10
  {
    id: 'gender-reveal-premium',
    slug: 'premium-gender-reveal',
    categorySlug: 'gender-reveal',
    categoryName: 'Gender Reveal',
    name: 'Premium Gender Reveal',
    shortName: 'Premium Gender Reveal',
    subtitle: 'Zion Special Gatherings · Complete Reveal Setup',
    badge: 'Complete Reveal',
    pdfPage: 10,
    eventTypes: ['Gender Reveal'],
    price: 79000,
    paxIncluded: 30,
    paxTiers: [
      { pax: 30, price: 79000, label: '30 pax' },
      { pax: 50, price: 97000, label: '50 pax' },
      { pax: 70, price: 115000, label: '70 pax' },
      { pax: 100, price: 140000, label: '100 pax' },
      { pax: 120, price: 155000, label: '120 pax' },
    ],
    excessPaxFee: 900,
    downpaymentPercent: 30,
    reservationFee: 20000,
    checkInTime: '8:00 AM',
    checkOutTime: '5:00 PM',
    basePackageName: 'Classic Gender Reveal',
    policyNotes: [
      'Flexible tiered pricing: 30 pax (PHP 79,000), 50 pax (PHP 97,000), 70 pax (PHP 115,000), 100 pax (PHP 140,000), 120 pax (PHP 155,000)',
      'Includes everything in Classic Gender Reveal, PLUS White Minimalist Reveal Set-up, 2-Tier Cake, Foamed Tiffany Chairs & Smoke Reveal',
    ],
    imageSrc: '/images/events/gender-reveals/gender-reveal-2-2.webp',
    imageAlt: 'Premium Gender Reveal with minimalist styling and smoke reveal at Zion Events Place',
    tagline:
      'Elevated gender reveal starting at ₱79,000 (30 pax) up to ₱155,000 (120 pax) upgrading Classic with White Minimalist setup, 2-tier cake, Foamed Tiffany Chairs, and Smoke Gender Reveal.',
    venueAccessSummary:
      'Garden Hall (up to 150 guests) + White Minimalist Styling + Pool Access (8AM–5PM)',
    highlights: [
      'Tiered rates: ₱79k (30 pax), ₱97k (50 pax), ₱115k (70 pax), ₱140k (100 pax), ₱155k (120 pax)',
      'Themed Gender Reveal Set-up (White Minimalist) & dramatic Smoke Gender Reveal',
      '2-Tier White Minimalist Cake + Dressed Tables & Foamed Tiffany Chairs',
      'Full Classic Gender Reveal catering buffet, DJ, lights & sounds, projector, parking & pool access',
    ],
    inclusionGroups: [
      {
        category: 'Premium Reveal Enhancements',
        items: [
          'Themed Gender Reveal Set-up (White Minimalist)',
          '2-Tier White Minimalist Cake',
          'Dressed Tables & Foamed Tiffany Chairs',
          'Smoke Gender Reveal moment',
        ],
      },
      ...GENDER_REVEAL_CLASSIC_GROUPS,
    ],
  },

  // 11. CHRISTMAS PARTY — Page 11
  {
    id: 'christmas-starry-night',
    slug: 'zion-christmas-starry-night',
    categorySlug: 'christmas-party',
    categoryName: 'Christmas Party',
    name: 'Zion Christmas Package — "Starry Night"',
    shortName: 'Starry Night Christmas',
    subtitle: 'All-Inclusive Good for 100 Pax',
    badge: 'All-Inclusive',
    pdfPage: 11,
    eventTypes: ['Christmas Party'],
    price: 135000,
    paxIncluded: 100,
    paxTiers: [{ pax: 100, price: 135000, label: '100 pax' }],
    excessPaxFee: 900,
    downpaymentPercent: 30,
    reservationFee: 30000,
    checkInTime: '10:00 AM',
    checkOutTime: '12:00 MN',
    policyNotes: [
      '12-hour rental of 2 adjacent venues (6 hrs ingress 10AM–6PM, 5 hrs event 6PM–11PM, 1 hr egress 11PM–12MN; customizable)',
      'PHP 900 per head in excess of 100 pax',
      'Corkage included/waived for Lechon, Chopper & Outside Alcoholic Beverages',
    ],
    imageSrc: '/images/events/holidays/christmas-party.webp',
    imageAlt: 'Zion Christmas Package Starry Night celebration setup at Zion Events Place',
    tagline:
      'All-inclusive 12-hour holiday & corporate package for 100 pax across two adjacent venues (240 sqm AC Hall + 330 sqm Rope-Lit Cocktail Garden) with buffet, stage design, DJ, and 3-hr photobooth.',
    venueAccessSummary:
      '12-Hour Access to 2 Adjacent Venues (240 sqm AC Hall + 330 sqm Garden) + Suite Room & Pool',
    highlights: [
      '12-hr access to 2 adjacent venues: AC Indoor Hall (240 sqm) + Rope-Lit Cocktail Garden (330 sqm)',
      'Managed Buffet for 100 pax (3 mains, pasta, sides, dessert, 3-hr unli rice/iced tea; ₱900/excess)',
      'Themed company stage design, Tiffany chairs, Selfie Mirror, 3-hr Unlimited Photobooth (4R/Strip)',
      'Sounds with DJ, 10-ch Alto Mixer, projector, Suite Room (12PM–10PM), Pool (8AM–6PM) & waived alcohol/lechon corkage',
    ],
    inclusionGroups: [
      {
        category: 'Two Adjacent Venues & Amenities (12 Hours)',
        items: [
          'Air-conditioned indoor event hall (240 sqm) + Garden for cocktails with rope lights (330 sqm)',
          '12-hour schedule (6 hrs ingress 10AM–6PM, 5 hrs event proper 6PM–11PM, 1 hr egress 11PM–12MN; customizable)',
          'Full-day exclusive property use for photoshoots, 1 Suite Room (12:00 PM–10:00 PM) & Free Swimming Pool (8:00 AM–6:00 PM)',
          'Parking for 40 cars with attendant, back-up generator & security staff',
        ],
      },
      {
        category: 'Managed Buffet & Beverages',
        items: [
          '3 Main courses (Chicken, Pork, Fish), Pasta, Sides & Dessert with unli-rice & unli-iced tea (3 hours)',
          'Professional waiters & uniformed servers',
          'Corkage waived for Lechon, Chopper & Outside Alcoholic Beverages',
        ],
      },
      {
        category: 'Styling, Stage, Audio-Visual & Photobooth',
        items: [
          'Venue styling & themed company stage design, Tiffany chairs with cushion & ribbon, glass podium',
          'Basic registration set-up with FREE Selfie Mirror, souvenir racks, gift tables & cake tables',
          'Photobooth 4R or Strip with Frame (unlimited shots for 3 hours)',
          'Sounds system with DJ, 2 wireless mics, 1 wired mic, 10-channel Alto Mixer & projector screen with operator',
        ],
      },
    ],
  },

  // 12. CHRISTENING — Page 12
  {
    id: 'christening-package',
    slug: 'christening-package',
    categorySlug: 'christening',
    categoryName: 'Christening',
    name: 'Christening Package',
    shortName: 'Christening Package',
    subtitle: 'Zion Special Gatherings',
    badge: 'Special Gathering',
    pdfPage: 12,
    eventTypes: ['Christening'],
    price: 95000,
    paxIncluded: 100,
    paxTiers: [
      { pax: 50, price: 68000, label: '50 pax' },
      { pax: 70, price: 86000, label: '70 pax' },
      { pax: 100, price: 95000, label: '100 pax' },
      { pax: 120, price: 113000, label: '120 pax' },
      { pax: 150, price: 140000, label: '150 pax' },
    ],
    excessPaxFee: 900,
    downpaymentPercent: 30,
    reservationFee: 20000,
    checkInTime: '8:00 AM',
    checkOutTime: '5:00 PM',
    policyNotes: [
      'Flexible tiered pricing: 50 pax (PHP 68,000), 70 pax (PHP 86,000), 100 pax (PHP 95,000), 120 pax (PHP 113,000), 150 pax (PHP 140,000)',
      'Includes 10-hour Suite Room access for preparation & day-use',
    ],
    imageSrc: '/images/events/christenings/christening1.webp',
    imageAlt: 'Christening Package garden celebration at Zion Events Place',
    tagline:
      'Heartfelt Garden Hall christening package from ₱68,000 (50 pax) to ₱140,000 (150 pax) — ₱95,000 for 100 pax — with managed buffet, 10-hour Suite Room, Rustic/Garden décor, and pool access.',
    venueAccessSummary:
      'Garden Hall (up to 150 guests) + 10-hr Suite Room + Photoshoot & Pool Access (8AM–5PM)',
    highlights: [
      'Tiered rates: ₱68k (50 pax), ₱86k (70 pax), ₱95k (100 pax), ₱113k (120 pax), ₱140k (150 pax)',
      'Garden Hall rental + 10-hour Suite Room day-use, full-day photoshoot & pool access (8AM–5PM)',
      'Managed Buffet (3 mains, pasta, sides, dessert, 3-hr unli rice & iced tea) with uniformed servers',
      'Choice of Rustic or Garden décor, dressed tables, Tiffany chairs, ambiance lights/sounds & projector',
    ],
    inclusionGroups: [
      {
        category: 'Venue & Suite Access',
        items: [
          'Garden Hall rental accommodating up to 150 guests & full-day exclusive property use for photoshoots',
          '10-hour Suite Room access for preparation & day-use',
          'Swimming Pool Access (8:00 AM–5:00 PM), parking for 40 cars with attendant, back-up generator & venue coordinators',
        ],
      },
      {
        category: 'Catering & Service',
        items: [
          'Managed Buffet (3 main courses, pasta, sides, dessert, unlimited rice & iced tea for 3 hours)',
          'Professional uniformed servers & waiters',
        ],
      },
      {
        category: 'Styling & Audio-Visual',
        items: [
          'Choice of Rustic or Garden décor with dressed wooden tables, Tiffany chairs & white elegant couch',
          'Lights & sounds for ambiance, 3 wireless + 1 wired microphone & projector with screen and operator',
        ],
      },
    ],
  },

  // 13. VENUE ONLY — Page 13
  {
    id: 'venue-only-package',
    slug: 'venue-only',
    categorySlug: 'venue-only',
    categoryName: 'Venue Only',
    name: 'Venue Only',
    shortName: 'Venue Only',
    subtitle: 'Selah Hall & The Garden Exclusive Rental',
    badge: 'Venue Rental',
    pdfPage: 13,
    eventTypes: ['Venue Only'],
    secondaryEventTypes: [
      'Wedding',
      'Debut',
      'Birthday',
      'Christening',
      'Gender Reveal',
      'Christmas Party',
    ],
    price: 99000,
    peakPrice: 115000,
    peakMonths: [2, 6, 12],
    paxIncluded: 100,
    paxTiers: [
      { pax: 100, price: 99000, label: 'Non-Peak (up to 100 pax)', isPeak: false },
      {
        pax: 100,
        price: 115000,
        label: 'Peak Months (Feb, Jun & Dec)',
        isPeak: true,
      },
    ],
    excessPaxFee: 100,
    downpaymentPercent: 50,
    reservationFee: 49500,
    checkInTime: '8:00 AM',
    checkOutTime: '10:00 PM',
    policyNotes: [
      'Non-Peak Rate: PHP 99,000 (up to 100 pax) | Peak Season (December, June & February): PHP 115,000',
      '+PHP 100 per head in excess of 100 pax',
      'Waived Corkage for Catering and Lights & Sounds',
    ],
    exclusions: ['Electricity Fee for Outside Food Cart / Mobile Carts: PHP 1,500 per cart'],
    paymentTerms: [
      'We accept credit card payments',
      '50% down payment is needed to reserve the date',
      'Full payment due 30 days prior to the event',
    ],
    imageSrc: '/images/venue/venue-view.webp',
    imageAlt: 'Exclusive Venue Only rental of Selah Hall and The Garden at Zion Events Place',
    tagline:
      'Bring your own accredited caterer and styling team with exclusive access to Selah Hall, The Garden, Skyline Garden, tables & Tiffany chairs for 100 pax, Suite Room, and Swimming Pool.',
    venueAccessSummary:
      'Selah Hall, The Garden & Skyline Garden (4hr ingress + 4hr AC program + 2hr egress) + Suite & Pool (8AM–10PM)',
    highlights: [
      '₱99,000 Non-Peak | ₱115,000 Peak Months (Feb, Jun, Dec) for up to 100 pax (+₱100/head excess)',
      'Selah Hall & The Garden (4-hr ingress, 4-hr AC program, 2-hr egress) + Skyline Garden cocktail area',
      'Rectangular wooden tables & cushioned Tiffany chairs for 100 pax, 45-car parking & backup generator',
      'Complimentary Suite Room & Pool (8AM–10PM), housekeeping, security & waived catering/L&S corkage',
    ],
    inclusionGroups: [
      {
        category: 'Venue Spaces & Furniture',
        items: [
          'Venue rental of Selah Hall & The Garden (Main event space)',
          '4 hours ingress without AC, 4 hours AC for program, 2 hours egress without AC',
          'Spacious Skyline Garden with standing tables (cocktail area)',
          'Rectangular wooden tables & Tiffany chairs with cushion for 100 pax',
        ],
      },
      {
        category: 'Complimentary Amenities & Services',
        items: [
          'Complimentary Suite Room (8:00 AM–10:00 PM) & Complimentary Swimming Pool (8:00 AM–10:00 PM)',
          'Hassle-free parking for 45 cars with attendant & back-up generator',
          'Housekeeping & security personnel',
          'Waived Corkage for Catering and Lights & Sounds',
        ],
      },
      {
        category: 'Exclusions & Payment Terms',
        items: [
          'Exclusion: Electricity Fee for Outside Food Cart / Mobile Carts — PHP 1,500 per cart',
          'Excess Guests: +PHP 100 per head beyond 100 pax',
          'Peak Season Months (December, June, February): PHP 115,000',
          'Payment Terms: Credit card payments accepted; 50% down payment required to reserve the date; Full payment due 30 days prior to the event',
        ],
      },
    ],
  },
] as const;

export const EVENT_PAGE_KEY_TO_CATEGORY_SLUG: Record<EventPackageMediaKey, OfficialCategorySlug> = {
  weddings: 'wedding-reception',
  debuts: 'debut',
  birthdays: 'birthday',
  christmasParty: 'christmas-party',
  christening: 'christening',
  genderReveal: 'gender-reveal',
};

export function isPeakSeasonMonth(eventDateIso?: string, peakMonths?: readonly number[]): boolean {
  if (!eventDateIso || !peakMonths || peakMonths.length === 0) return false;
  const match = eventDateIso.match(/^\d{4}-(\d{2})-\d{2}$/);
  if (!match) return false;
  const month = Number.parseInt(match[1], 10);
  return peakMonths.includes(month);
}

export function getOfficialCategoryBySlug(
  slug: string,
): OfficialEventCategoryDefinition | undefined {
  const normalized = slug.trim().toLowerCase();
  if (normalized === 'weddings') {
    return OFFICIAL_EVENT_CATEGORIES.find((c) => c.slug === 'wedding-reception');
  }
  return OFFICIAL_EVENT_CATEGORIES.find((c) => c.slug === normalized);
}

export function getOfficialPackagesForEventKey(eventKey: EventPackageMediaKey): {
  primary: OfficialPackageDefinition[];
  secondary: OfficialPackageDefinition[];
  venueOnly: OfficialPackageDefinition;
} {
  const categorySlug = EVENT_PAGE_KEY_TO_CATEGORY_SLUG[eventKey];
  const category = getOfficialCategoryBySlug(categorySlug);
  const bookingType = category?.bookingEventType;
  const primary = OFFICIAL_PACKAGES.filter((pkg) => pkg.categorySlug === categorySlug);
  const secondary = bookingType
    ? OFFICIAL_PACKAGES.filter(
        (pkg) =>
          pkg.categorySlug !== categorySlug &&
          pkg.categorySlug !== 'venue-only' &&
          pkg.secondaryEventTypes?.includes(bookingType),
      )
    : [];
  const venueOnly = OFFICIAL_PACKAGES.find((pkg) => pkg.categorySlug === 'venue-only')!;
  return { primary, secondary, venueOnly };
}

export function getOfficialPackagesForBookingEvent(
  eventType: string,
  options: { includeVenueOnly?: boolean } = {},
): OfficialPackageDefinition[] {
  const { includeVenueOnly = true } = options;
  const normalized = eventType.trim() as BookingEventTypeId;
  const primary = OFFICIAL_PACKAGES.filter((pkg) => pkg.eventTypes.includes(normalized));
  const secondary = OFFICIAL_PACKAGES.filter(
    (pkg) =>
      !pkg.eventTypes.includes(normalized) &&
      pkg.categorySlug !== 'venue-only' &&
      pkg.secondaryEventTypes?.includes(normalized),
  );
  const venueOnly = OFFICIAL_PACKAGES.find((pkg) => pkg.categorySlug === 'venue-only');
  if (normalized === 'Venue Only') {
    return venueOnly ? [venueOnly] : [];
  }
  const combined = [...primary, ...secondary];
  if (includeVenueOnly && venueOnly && !combined.some((p) => p.id === venueOnly.id)) {
    combined.push(venueOnly);
  }
  return combined.length > 0 ? combined : [...OFFICIAL_PACKAGES.slice(0, 4)];
}

export function calculateOfficialPackageQuote(
  pkg: OfficialPackageDefinition,
  guestCount: number,
  eventDateIso?: string,
): OfficialPackageQuote {
  const safeGuests = Math.max(1, Math.round(guestCount || pkg.paxIncluded));

  // Venue Only uses Non-Peak vs Peak-Month (Feb, Jun, Dec) pricing
  if (pkg.peakPrice && pkg.peakMonths) {
    const isPeak = isPeakSeasonMonth(eventDateIso, pkg.peakMonths);
    const basePrice = isPeak ? pkg.peakPrice : pkg.price;
    const excessGuests = Math.max(0, safeGuests - pkg.paxIncluded);
    const excessTotal = excessGuests * pkg.excessPaxFee;
    const estimatedTotal = basePrice + excessTotal;
    const downpaymentAmount = Math.round((estimatedTotal * pkg.downpaymentPercent) / 100);
    return {
      basePrice,
      tierPax: pkg.paxIncluded,
      tierLabel: isPeak
        ? `Peak Season (${pkg.paxIncluded} pax)`
        : `Non-Peak (${pkg.paxIncluded} pax)`,
      excessGuests,
      excessPaxFee: pkg.excessPaxFee,
      excessTotal,
      estimatedTotal,
      downpaymentPercent: pkg.downpaymentPercent,
      downpaymentAmount,
      remainingBalance: estimatedTotal - downpaymentAmount,
      isPeakRate: isPeak,
    };
  }

  // Pick the optimal pax tier (smallest tier >= guestCount, else compare lower tier + excess vs higher tier)
  const sortedTiers = [...pkg.paxTiers].sort((a, b) => a.pax - b.pax);
  let chosen = sortedTiers[sortedTiers.length - 1] ?? {
    pax: pkg.paxIncluded,
    price: pkg.price,
    label: `${pkg.paxIncluded} pax`,
  };

  if (sortedTiers.length > 1) {
    let bestCost = Number.POSITIVE_INFINITY;
    for (const tier of sortedTiers) {
      const excess = Math.max(0, safeGuests - tier.pax);
      // If a package has a discrete upper tier (e.g., 50 vs 100), calculate excess if above tier
      const cost = tier.price + excess * pkg.excessPaxFee;
      if (cost < bestCost || (cost === bestCost && tier.pax >= safeGuests)) {
        bestCost = cost;
        chosen = tier;
      }
    }
  }

  const excessGuests = Math.max(0, safeGuests - chosen.pax);
  const excessTotal = excessGuests * pkg.excessPaxFee;
  const estimatedTotal = chosen.price + excessTotal;
  const downpaymentAmount = Math.round((estimatedTotal * pkg.downpaymentPercent) / 100);

  return {
    basePrice: chosen.price,
    tierPax: chosen.pax,
    tierLabel: chosen.label ?? `${chosen.pax} pax`,
    excessGuests,
    excessPaxFee: pkg.excessPaxFee,
    excessTotal,
    estimatedTotal,
    downpaymentPercent: pkg.downpaymentPercent,
    downpaymentAmount,
    remainingBalance: estimatedTotal - downpaymentAmount,
    isPeakRate: false,
  };
}

export function formatOfficialPackagePriceRange(pkg: OfficialPackageDefinition): string {
  if (pkg.peakPrice) {
    return `${formatPhp(pkg.price)} Non-Peak · ${formatPhp(pkg.peakPrice)} Peak`;
  }
  const sorted = [...pkg.paxTiers].sort((a, b) => a.price - b.price);
  if (sorted.length <= 1) {
    return `${formatPhp(pkg.price)} (${pkg.paxIncluded} pax)`;
  }
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  return `${formatPhp(min.price)} (${min.pax} pax) – ${formatPhp(max.price)} (${max.pax} pax)`;
}

export function formatOfficialPackagePriceTextPhp(pkg: OfficialPackageDefinition): string {
  if (pkg.peakPrice) {
    return `${formatPhpCode(pkg.price)} (Non-Peak, up to ${pkg.paxIncluded} pax) | ${formatPhpCode(pkg.peakPrice)} (Peak Months: February, June, and December)`;
  }
  const sorted = [...pkg.paxTiers].sort((a, b) => a.pax - b.pax);
  return sorted.map((tier) => `${formatPhpCode(tier.price)} (${tier.pax} pax)`).join(' | ');
}

export function flattenOfficialPackageInclusions(
  pkg: OfficialPackageDefinition,
): Array<{ inclusionName: string; description: string; isFree: boolean; isOptional: boolean }> {
  return pkg.inclusionGroups.flatMap((group) =>
    group.items.map((item) => ({
      inclusionName: `[${group.category}] ${item.slice(0, 160)}`,
      description: item.length > 160 ? item : group.category,
      isFree: !group.category.toLowerCase().includes('exclusion'),
      isOptional: group.category.toLowerCase().includes('exclusion'),
    })),
  );
}

export function findOfficialPackageByName(
  raw: string,
  eventType?: string,
): OfficialPackageDefinition | undefined {
  const lower = raw.trim().toLowerCase();
  if (!lower) return undefined;

  const eventPool = eventType
    ? getOfficialPackagesForBookingEvent(eventType, { includeVenueOnly: true })
    : OFFICIAL_PACKAGES;

  // Exact name / shortName / slug match within event pool first
  for (const pool of [eventPool, OFFICIAL_PACKAGES]) {
    const exact = pool.find(
      (pkg) =>
        pkg.name.toLowerCase() === lower ||
        pkg.shortName.toLowerCase() === lower ||
        pkg.slug.toLowerCase() === lower ||
        pkg.id.toLowerCase() === lower,
    );
    if (exact) return exact;
  }

  if (lower.includes('venue only') || lower.includes('venue rental')) {
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'venue-only');
  }
  if (lower.includes('intimate')) {
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'intimate-wedding');
  }
  if (
    lower.includes('hassle') ||
    (lower.includes('premium') && eventType?.toLowerCase().includes('debut'))
  ) {
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'debut-zion-premium-hassle-free');
  }
  if (lower.includes('prestige')) {
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'birthday-zion-prestige');
  }
  if (lower.includes('starry') || lower.includes('christmas')) {
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'zion-christmas-starry-night');
  }
  if (lower.includes('christening') || lower.includes('baptism')) {
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'christening-package');
  }
  if (lower.includes('gender reveal')) {
    if (lower.includes('premium')) {
      return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'premium-gender-reveal');
    }
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'classic-gender-reveal');
  }
  if (lower.includes('essential')) {
    if (eventType?.toLowerCase().includes('debut')) {
      return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'debut-zion-essential');
    }
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'birthday-zion-essential');
  }
  if (lower.includes('ultimate') || lower.includes('grand')) {
    return OFFICIAL_PACKAGES.find(
      (pkg) => pkg.slug === 'wedding-zion-ultimate' || pkg.slug === 'zion-ultimate',
    );
  }
  if (lower.includes('premium') || lower.includes('signature')) {
    if (eventType?.toLowerCase().includes('gender')) {
      return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'premium-gender-reveal');
    }
    if (eventType?.toLowerCase().includes('debut')) {
      return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'debut-zion-premium-hassle-free');
    }
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'zion-premium');
  }
  if (lower.includes('classic')) {
    if (eventType?.toLowerCase().includes('gender')) {
      return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'classic-gender-reveal');
    }
    return OFFICIAL_PACKAGES.find((pkg) => pkg.slug === 'zion-classic');
  }
  return undefined;
}
