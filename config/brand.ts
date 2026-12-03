const ADDRESS_QUERY = 'Father Masi St, San Antonio, San Pedro, 4023 Laguna';
const GOOGLE_MAPS_PLACE_ID = 'ChIJb0cLGSvXlzMRt6zfpOqEr3M';
const MAPS_QUERY = encodeURIComponent(`Zion Events Place, ${ADDRESS_QUERY}`);

export const BRAND = {
  name: 'Zion',
  legalName: 'Zion Events Place',
  nameUpper: 'ZION EVENTS PLACE',
  shortName: 'Zion',
  tagline: "Celebrate life's best moments with the view you'll always remember.",
  venueType: 'Event Place & Management',
  poweredBy: {
    label: 'Powered by',
    name: 'ZenTra',
  },
  logo: {
    src: '/images/brand/logo.png',
    markSrc: '/images/brand/logo.png',
    exportSrc: '/images/brand/logo.png',
    alt: 'Zion Events Place logo',
  },
  contact: {
    email: 'zioneventsplace@gmail.com',
    emailHref: 'mailto:zioneventsplace@gmail.com',
    phone: '0912 345 6789',
    phoneHref: 'tel:09123456789',
  },
  address: {
    full: ADDRESS_QUERY,
    lines: ['Father Masi St', 'San Antonio, San Pedro', '4023 Laguna'],
    plusCode: '923P+6P San Pedro, Laguna',
  },
  visits: {
    hours: [
      { days: 'Tuesdays to Saturdays', time: '10:00 AM to 6:00 PM' },
      { days: 'Sundays', time: '2:00 PM to 6:00 PM' },
    ],
    notice: 'All visits are strictly by appointment only',
  },
  maps: {
    embedUrl: `https://www.google.com/maps?q=${MAPS_QUERY}&output=embed`,
    directionsUrl: `https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}&query_place_id=${GOOGLE_MAPS_PLACE_ID}`,
    placeId: GOOGLE_MAPS_PLACE_ID,
    coordinates: {
      lat: 14.3530466,
      lng: 121.0367932,
    },
  },
  social: [
    { label: 'Facebook', handle: 'Facebook', href: 'https://www.facebook.com/' },
    { label: 'Instagram', handle: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'TikTok', handle: 'TikTok', href: 'https://www.tiktok.com/' },
  ],
  directions: [
    'Located along Father Masi Street in Barangay San Antonio (Holiday Hills area), San Pedro, 4023 Laguna — approximately 5 minutes from the SLEX San Pedro Exit.',
    'From SLEX San Pedro Exit, head toward Barangay San Antonio and Holiday Hills, then continue along Father Masi Street past Sisters of Mary Immaculate School toward the Zion Events Place entrance.',
    'For turn-by-turn navigation on Google Maps or Waze, pin "Zion Events Place" (Plus Code: 923P+6P San Pedro, Laguna).',
  ],
} as const;
