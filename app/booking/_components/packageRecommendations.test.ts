import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildVenueOnlyQuote,
  getRecommendedPackages,
  VENUE_ONLY_CART_ELECTRICITY_FEE,
} from './packageRecommendations';

test('Wedding Classic weekend (100 pax, ₱170k–₱220k) recommends Zion Classic #1 and never Venue Only', () => {
  const recs = getRecommendedPackages({
    eventType: 'Wedding',
    eventTheme: 'Classic',
    packageTier: '',
    guestCount: 100,
    budgetRange: '₱170,000 – ₱220,000',
    addOns: [],
    eventDate: '2026-11-28', // Saturday
  });

  assert.equal(recs[0]?.pkg.id, 'wedding-zion-classic');
  assert.equal(recs[0]?.badge, 'Best Match');
  assert.equal(recs[0]?.estimatedTotal, 199000);
  assert.ok(!recs.some((item) => item.pkg.id === 'venue-only-package'));
  const intimate = recs.find((item) => item.pkg.id === 'wedding-intimate');
  assert.ok(intimate?.scheduleWarning);
});

test('Wedding Intimate weekday (30 pax, Wednesday, Classic) recommends Intimate Wedding #1', () => {
  const recs = getRecommendedPackages({
    eventType: 'Wedding',
    eventTheme: 'Classic',
    packageTier: '',
    guestCount: 30,
    budgetRange: '₱170,000 – ₱220,000',
    addOns: [],
    eventDate: '2026-11-25', // Wednesday
  });

  assert.equal(recs[0]?.pkg.id, 'wedding-intimate');
  assert.equal(recs[0]?.badge, 'Best Match');
  assert.equal(recs[0]?.estimatedTotal, 170000);
  assert.equal(recs[0]?.scheduleWarning, undefined);
});

test('Wedding Enchanted / Modern (100 pax, Flexible) recommends Zion Premium #1 (Selah Hall + Fairy Lights + LED Wall)', () => {
  for (const theme of ['Enchanted', 'Modern']) {
    const recs = getRecommendedPackages({
      eventType: 'Wedding',
      eventTheme: theme,
      packageTier: '',
      guestCount: 100,
      budgetRange: 'Flexible / Open to Proposal',
      addOns: ['LED Wall & Ambient Lighting', 'Photo & Video Coverage'],
      eventDate: '2026-11-28',
    });

    assert.equal(recs[0]?.pkg.id, 'wedding-zion-premium', `Expected Zion Premium for ${theme}`);
    assert.equal(recs[0]?.badge, 'Best Match');
  }
});

test('Wedding Glamorous (100 pax, ₱320k–₱420k or Flexible) recommends Zion Ultimate #1', () => {
  const recs = getRecommendedPackages({
    eventType: 'Wedding',
    eventTheme: 'Glamorous',
    packageTier: '',
    guestCount: 100,
    budgetRange: '₱320,000 – ₱420,000',
    addOns: ['Event Styling & Florals', 'Full-Course Catering & Grazing'],
    eventDate: '2026-12-05',
  });

  assert.equal(recs[0]?.pkg.id, 'wedding-zion-ultimate');
  assert.equal(recs[0]?.badge, 'Best Match');
  assert.equal(recs[0]?.estimatedTotal, 385000);
});

test('Debut themes recommend Zion Essential for Classic/Modern and Zion Premium Hassle-Free for Enchanted/Glamorous', () => {
  const classicDebut = getRecommendedPackages({
    eventType: 'Debut',
    eventTheme: 'Classic',
    packageTier: '',
    guestCount: 80,
    budgetRange: '₱165,000 – ₱210,000',
    addOns: [],
    eventDate: '2026-11-28',
  });
  assert.equal(classicDebut[0]?.pkg.id, 'debut-zion-essential');

  const glamDebut = getRecommendedPackages({
    eventType: 'Debut',
    eventTheme: 'Glamorous',
    packageTier: '',
    guestCount: 100,
    budgetRange: 'Flexible / Open to Proposal',
    addOns: ['LED Wall & Ambient Lighting'],
    eventDate: '2026-11-28',
  });
  assert.equal(glamDebut[0]?.pkg.id, 'debut-zion-premium-hassle-free');
});

test('Gender Reveal Modern recommends Premium Gender Reveal (White Minimalist) while Enchanted under ₱95k recommends Classic', () => {
  const modernReveal = getRecommendedPackages({
    eventType: 'Gender Reveal',
    eventTheme: 'Modern',
    packageTier: '',
    guestCount: 50,
    budgetRange: '₱95,000 – ₱135,000',
    addOns: [],
    eventDate: '2026-11-28',
  });
  assert.equal(modernReveal[0]?.pkg.id, 'gender-reveal-premium');
  assert.equal(modernReveal[0]?.estimatedTotal, 97000);

  const enchantedReveal = getRecommendedPackages({
    eventType: 'Gender Reveal',
    eventTheme: 'Enchanted',
    packageTier: '',
    guestCount: 50,
    budgetRange: '₱58,000 – ₱95,000',
    addOns: [],
    eventDate: '2026-11-28',
  });
  assert.equal(enchantedReveal[0]?.pkg.id, 'gender-reveal-classic');
  assert.equal(enchantedReveal[0]?.estimatedTotal, 76000);
});

test('Christmas Party Glamorous Gala recommends Zion Prestige while Starry Night wins standard holiday budget', () => {
  const standardChristmas = getRecommendedPackages({
    eventType: 'Christmas Party',
    eventTheme: 'Enchanted',
    packageTier: '',
    guestCount: 100,
    budgetRange: '₱120,000 – ₱155,000',
    addOns: [],
    eventDate: '2026-12-12',
  });
  assert.equal(standardChristmas[0]?.pkg.id, 'christmas-starry-night');

  const glamGala = getRecommendedPackages({
    eventType: 'Christmas Party',
    eventTheme: 'Glamorous',
    packageTier: '',
    guestCount: 100,
    budgetRange: '₱210,000 – ₱280,000',
    addOns: ['Acoustic / Live Entertainment'],
    eventDate: '2026-12-12',
  });
  assert.equal(glamGala[0]?.pkg.id, 'birthday-zion-prestige');
});

test('Venue Only fixed pricing enforces ₱99k Non-Peak, ₱115k Peak (Feb/Jun/Dec), +₱100/excess pax, +₱1,500/cart, and 50% downpayment', () => {
  const nonPeak = buildVenueOnlyQuote(100, '2026-11-15', 0);
  assert.equal(nonPeak.pkg.price, 99000);
  assert.equal(nonPeak.pkg.isPeakRate, false);
  assert.equal(nonPeak.estimatedTotal, 99000);
  assert.equal(nonPeak.downpaymentAmount, 49500);
  assert.equal(nonPeak.remainingBalance, 49500);

  const peakWithExtras = buildVenueOnlyQuote(120, '2026-12-18', 2);
  assert.equal(peakWithExtras.pkg.price, 115000);
  assert.equal(peakWithExtras.pkg.isPeakRate, true);
  assert.equal(peakWithExtras.excessGuests, 20);
  assert.equal(peakWithExtras.venueCartCount, 2);
  assert.equal(peakWithExtras.venueCartFee, 2 * VENUE_ONLY_CART_ELECTRICITY_FEE);
  // 115,000 + (20 * 100 = 2,000) + (2 * 1,500 = 3,000) = 120,000
  assert.equal(peakWithExtras.estimatedTotal, 120000);
  assert.equal(peakWithExtras.downpaymentAmount, 60000);
  assert.equal(peakWithExtras.remainingBalance, 60000);

  for (const peakDate of ['2026-02-14', '2026-06-20', '2026-12-20']) {
    const q = buildVenueOnlyQuote(80, peakDate, 0);
    assert.equal(q.pkg.price, 115000, `Expected Peak ₱115k on ${peakDate}`);
  }
});

test('Every recommended package carries brief inclusions, venue access summary, and policy notes', () => {
  const recs = getRecommendedPackages({
    eventType: 'Birthday',
    eventTheme: 'Glamorous',
    packageTier: '',
    guestCount: 100,
    budgetRange: 'Flexible / Open to Proposal',
    addOns: [],
    eventDate: '2026-11-28',
  });
  assert.equal(recs[0]?.pkg.id, 'birthday-zion-prestige');
  for (const rec of recs) {
    assert.ok(rec.pkg.venueAccessSummary.length > 10);
    assert.ok(rec.pkg.highlights.length >= 3);
    assert.ok(rec.pkg.inclusionGroups.length >= 2);
    assert.ok(rec.pkg.policyNotes.length >= 1);
  }
});
