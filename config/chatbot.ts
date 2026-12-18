import { BRAND } from './brand';
import { houseRulesData } from './house-rules';
import { policiesData } from './policies';
import { privacyData } from './privacy';
import { termsData } from './terms';
import { publicFacilities } from './public-facilities';
import { eventPackagePages } from './event-package-pages';
import {
  formatOfficialPackagePriceTextPhp,
  formatPhpCode,
  OFFICIAL_EVENT_CATEGORIES,
  OFFICIAL_PACKAGES,
} from './official-packages';
import type { ChatSource } from '@/lib/chatbot/types';

export const websiteChatSources: ChatSource[] = [
  {
    id: 'about-us-story',
    kind: 'venue',
    title: 'About Zion Events Place',
    href: '/about',
    text: [
      `${BRAND.legalName} — ${BRAND.tagline}`,
      'Founded on the belief that every celebration deserves an extraordinary backdrop, Zion Events Place blends breathtaking natural scenery with sophisticated architecture in San Pedro City, Laguna.',
      'What began as a passion for hosting intimate gatherings has blossomed into San Pedro City’s premier event venue.',
      'Track record: 12+ Years of Excellence, 400+ Happy Customers, 500+ Events Organized, and 98% Client Satisfaction.',
    ].join('\n\n'),
    keywords: [
      'about',
      'story',
      'history',
      'zion',
      'venue',
      'overview',
      'experience',
      'years',
      'san pedro',
    ],
  },
  {
    id: 'about-us-advantages',
    kind: 'venue',
    title: 'Why Choose Zion Events Place',
    href: '/about',
    text: [
      'Premium Venue: Meticulously designed interiors featuring elegant finishes and adaptable layouts for any occasion.',
      'Sustainable Celebrations: Partnering with eco-conscious caterers and local suppliers to minimize our environmental footprint.',
      'Seamless Planning: Comprehensive event packages and coordination assistance to ensure a stress-free experience.',
      'Award-Winning Aesthetic: A stunning architectural backdrop recognized for its unique blend of modern style and comfort.',
      'Satisfaction Guarantee: Our commitment to excellence ensures your event runs smoothly, backed by a dedicated service pledge.',
      'Expert Coordination 24/7: Our dedicated team of event specialists is always available to assist with your planning needs.',
    ].join('\n'),
    keywords: [
      'about',
      'advantages',
      'why choose',
      'benefits',
      'coordination',
      'premium',
      'sustainable',
    ],
  },
  {
    id: 'about-us-founders',
    kind: 'venue',
    title: 'Our Founders — Visionaries of Elegance',
    href: '/about',
    text: 'Driven by a shared passion for hospitality and design, our founders established Zion Events Place to redefine the standard for luxury celebrations in San Pedro City. With decades of combined experience in event management, they have cultivated a dedicated team committed to excellence for every occasion.',
    keywords: ['about', 'founders', 'owner', 'vision', 'hospitality', 'team'],
  },
  {
    id: 'client-testimonials',
    kind: 'venue',
    title: 'Client Testimonials & Verified Guest Reviews',
    href: '/testimonies',
    text: [
      'Zion Events Place maintains a 98% Client Satisfaction rate across 500+ organized events and 400+ happy clients.',
      'On our Testimonies page (/testimonies) and across our Home, About Us, and Event Package pages, prospective clients can explore verified guest reviews and celebration photos.',
      'Every client testimony transparent rates Zion across five core hospitality dimensions (1 to 5 stars): Approach, Food, Service, Venue, and Communication.',
      'Clients consistently praise Zion’s breathtaking overlooking view in San Pedro, Laguna, seamless on-the-day coordination, attentive staff, customizable styling, and stress-free rain backup transition between Garden Hall and Selah Indoor Hall.',
      'Past clients can also share their own celebration story and event photo directly on the Testimonies page via the "Share Your Experience" button.',
    ].join('\n'),
    keywords: [
      'testimonies',
      'testimonials',
      'reviews',
      'feedback',
      'ratings',
      'stars',
      'clients',
      'happy customers',
      'experience',
      'reputation',
    ],
  },
  {
    id: 'location',
    kind: 'venue',
    title: 'Zion location and directions',
    href: '/contact#zion-map',
    text: `${BRAND.address.full}\n\n${BRAND.directions.join('\n')}\n\nClients may click Open Zion Map below to open Google Maps pinned directly to Zion Events Place, or open Contact Map & Guide to view the interactive map and route landmarks on our Contact Us page.`,
    keywords: [
      'location',
      'address',
      'directions',
      'saan',
      'map',
      'google maps',
      'pinpoint',
      'waze',
      'route',
      'father masi',
      'san antonio',
      'holiday hills',
      '923p+6p',
      'san pedro',
      'laguna',
    ],
  },
  {
    id: 'visits',
    kind: 'venue',
    title: 'Visiting hours and ocular visits',
    href: '/contact',
    text: `${BRAND.visits.hours.map((entry) => `${entry.days}: ${entry.time}`).join('\n')}\n${BRAND.visits.notice}.`,
    keywords: [
      'visiting',
      'hour',
      'opening',
      'business',
      'tour',
      'ocular',
      'ocular visit',
      'site visit',
      'visit',
    ],
  },
  {
    id: 'contact',
    kind: 'contact',
    title: 'Contact the Zion team',
    href: '/contact',
    text: [
      `Email: ${BRAND.contact.email}`,
      `Phone: ${BRAND.contact.phone}`,
      `Address: ${BRAND.address.full}`,
      `Visiting Hours: ${BRAND.visits.hours.map((entry) => `${entry.days} (${entry.time})`).join(', ')}. ${BRAND.visits.notice}.`,
      `Social Media: ${BRAND.social.map((item) => item.label).join(', ')}`,
      'Use the Contact page or Book Now page to send your inquiry or start planning with the Zion team.',
    ].join('\n'),
    keywords: [
      'contact',
      'team',
      'email',
      'inquiry',
      'telephone',
      'phone',
      'number',
      'facebook',
      'instagram',
      'social',
    ],
  },
  ...publicFacilities.map((space): ChatSource => ({
    id: `facility:${space.id}`,
    kind: 'venue',
    title: `${space.name} (${space.category})`,
    href: '/facilities',
    text: `${space.description}\nKey highlights: ${space.features.map((feature) => feature.label).join('; ')}`,
    keywords: [
      space.name,
      space.category,
      'facility',
      'space',
      'spaces',
      'venue',
      'features',
      ...space.sourceSlugs.map((slug) => slug.replaceAll('-', ' ')),
    ],
  })),
  ...[
    {
      path: '/policies',
      data: policiesData,
      extraKeywords: ['policy', 'policies', 'event'],
    },
    {
      path: '/terms',
      data: termsData,
      extraKeywords: ['terms', 'conditions', 'contract', 'agreement', 'policy'],
    },
    {
      path: '/rules',
      data: houseRulesData,
      extraKeywords: ['house', 'rules', 'venue', 'regulations', 'pool', 'room', 'smoking', 'decor'],
    },
    {
      path: '/privacy',
      data: privacyData,
      extraKeywords: ['privacy', 'data', 'marketing', 'media', 'photos', 'release'],
    },
  ].flatMap(({ path, data, extraKeywords }) =>
    data.flatMap((category) =>
      category.sections.map((section): ChatSource => ({
        id: `${path}-${section.id}`,
        kind: 'policy',
        title: section.title,
        text: section.content.join('\n'),
        href: path,
        keywords: [
          ...extraKeywords,
          ...category.category.toLowerCase().split(/\W+/).filter(Boolean),
          ...section.id.split('-'),
        ],
      })),
    ),
  ),
];

export const packageSourcePaths: Record<string, string> = {
  'wedding-reception': '/events/weddings',
  weddings: '/events/weddings',
  birthday: '/events/birthdays',
  debut: '/events/debuts',
  'christmas-party': '/events/christmas-party',
  christening: '/events/christening',
  'gender-reveal': '/events/gender-reveal',
  'venue-only': '/facilities#venue-only',
};

export const publicEventSources: ChatSource[] = Object.values(eventPackagePages).map((page) => ({
  id: `event-category:${page.eventCategorySlug}`,
  kind: 'venue',
  title: `${page.heroEyebrow} — ${page.heroTitle}`,
  text: [
    page.heroSubtitle,
    page.packageText,
    ...page.contentBlocks.map((block) => block.text),
  ].join('\n\n'),
  href: packageSourcePaths[page.eventCategorySlug],
  keywords: [
    page.eventCategorySlug.replaceAll('-', ' '),
    page.heroEyebrow.toLowerCase(),
    'event',
    'package',
    'celebration',
  ],
}));

// Backup package catalog derived from the official 13-page Zion Packages guide when live DB package records are unavailable.
export const backupPackageSources: ChatSource[] = OFFICIAL_PACKAGES.map((pkg): ChatSource => {
  const category = OFFICIAL_EVENT_CATEGORIES.find((c) => c.slug === pkg.categorySlug);
  const inclusionsText = pkg.inclusionGroups
    .map((group) => `${group.category}: ${group.items.join('; ')}`)
    .join('\n');
  const details = [
    `Published package rates: ${formatOfficialPackagePriceTextPhp(pkg)}`,
    `Standard guests included: ${pkg.paxIncluded} pax`,
    `Excess guest rate: ${formatPhpCode(pkg.excessPaxFee)} per head`,
    pkg.scheduleRestriction ? `Schedule restriction: ${pkg.scheduleRestriction}` : '',
    pkg.effectiveDate ? `Effective date: ${pkg.effectiveDate}` : '',
    pkg.basePackageName ? `Includes everything in ${pkg.basePackageName}, plus:` : '',
    pkg.policyNotes.length ? `Policies: ${pkg.policyNotes.join(' | ')}` : '',
    pkg.exclusions?.length ? `Exclusions: ${pkg.exclusions.join(' | ')}` : '',
    pkg.paymentTerms?.length ? `Payment terms: ${pkg.paymentTerms.join(' | ')}` : '',
    `Inclusions:\n${inclusionsText}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    id: `backup-pkg-${pkg.id}`,
    kind: 'package',
    title: `${pkg.categoryName} — ${pkg.name}`,
    href: category?.routeHref ?? packageSourcePaths[pkg.categorySlug] ?? '/booking',
    text: details,
    offering: {
      serviceId: pkg.categorySlug,
      category: pkg.categoryName,
      packageName: pkg.name,
      price: pkg.price,
      currency: 'PHP',
      guests: pkg.paxIncluded,
    },
    keywords: [
      pkg.categoryName.toLowerCase(),
      pkg.name.toLowerCase(),
      pkg.shortName.toLowerCase(),
      ...pkg.eventTypes.map((e) => e.toLowerCase()),
      ...(pkg.secondaryEventTypes ?? []).map((e) => e.toLowerCase()),
      'package',
      'price',
      'rate',
      'inclusion',
    ],
  };
});
