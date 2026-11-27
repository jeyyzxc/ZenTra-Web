import assert from 'node:assert/strict';
import test from 'node:test';

import { buildOcularVisitReply } from './concierge-enhancements';
import { createConversation } from './conversation';
import type { ChatReply } from './types';
import { enrichReplyWithVisualsAndLinks, resolveContextualReplyLinks } from './visual-cards';

function makeBaseReply(overrides: Partial<ChatReply> = {}): ChatReply {
  return {
    kind: 'answer',
    message: 'Here are the details you requested.',
    sources: [],
    suggestions: [],
    actions: [],
    ...overrides,
  };
}

test('Venue Only package query attaches visual package_showcase card and condenses verbose replies', () => {
  const longText = [
    'Venue Only rental at Zion Events Place includes Selah Hall and The Garden.',
    '• Non-Peak Rate: PHP 99,000 for up to 100 pax',
    '• Peak Season (Feb, Jun, Dec): PHP 115,000',
    '• Excess pax: PHP 100 per head',
    '• Includes tables, Tiffany chairs, Suite Room, Pool, and waived corkage for catering and lights & sounds.',
    '• Exclusion: PHP 1,500 per outside food cart.',
  ].join('\n');

  const enriched = enrichReplyWithVisualsAndLinks(
    makeBaseReply({ message: longText }),
    'Tell me about the Venue Only package rates and inclusions',
    { condenseLongCopy: true },
  );

  assert.equal(enriched.widget?.type, 'package_showcase');
  if (enriched.widget?.type === 'package_showcase') {
    assert.equal(enriched.widget.packages.length, 1);
    assert.equal(enriched.widget.packages[0].id, 'venue-only-package');
    assert.equal(enriched.widget.packages[0].priceTiers.length, 2);
    assert.equal(enriched.widget.packages[0].detailsHref, '/facilities#venue-only');
  }
  assert.ok(enriched.message.length < 260, 'Expected concise intro above visual card');
});

test('Facilities query attaches facility_showcase pre-selected on the specific space asked', () => {
  const enriched = enrichReplyWithVisualsAndLinks(
    makeBaseReply({ message: 'Selah Hall is our indoor air-conditioned venue.' }),
    'Tell me about Selah Hall',
    { condenseLongCopy: true },
  );

  assert.equal(enriched.widget?.type, 'facility_showcase');
  if (enriched.widget?.type === 'facility_showcase') {
    assert.equal(enriched.widget.initialFacilityId, 'selah-hall');
    assert.equal(enriched.widget.facilities.length, 4);
  }

  const garden = enrichReplyWithVisualsAndLinks(
    makeBaseReply(),
    'Tell me about the Pavilion Garden',
    { condenseLongCopy: true },
  );
  assert.equal(garden.widget?.type, 'facility_showcase');
  if (garden.widget?.type === 'facility_showcase') {
    assert.equal(garden.widget.initialFacilityId, 'pavilion-garden');
  }
});

test('Ocular visit reply automatically includes Contact the Zion Team link and interactive start_inquiry action', () => {
  const state = createConversation('conv-ocular-links');
  state.booking.dates = ['2026-11-27'];
  const reply = buildOcularVisitReply(state, 'Arrange an ocular visit on November 27, 2026');
  const links = resolveContextualReplyLinks(reply, 'Arrange an ocular visit on November 27, 2026');

  assert.ok(
    links.some((item) => item.href === '/contact#message-us'),
    'Expected automatic Contact the Zion Team link on ocular reply',
  );
  assert.ok(
    (reply.actions ?? []).some((action) => action.type === 'start_inquiry'),
    'Expected start_inquiry button on ocular reply',
  );
  assert.doesNotMatch(reply.message, /\*\*/);
});

test('Contextual links automatically attach Contact link whenever Zeni mentions Contact the Zion team in text', () => {
  const reply = makeBaseReply({
    kind: 'discovery',
    message:
      'To finalize your ocular visit summary under ZION-TKT-3B9DC1, please share your Full Name, Email Address, and Phone Number (or click Contact the Zion team below to message our coordinators directly).',
  });

  const links = resolveContextualReplyLinks(reply, 'Check November 27 for a visit');
  assert.ok(links.some((link) => link.href === '/contact#message-us'));
});

test('Booking process query attaches visual booking_guide card with steps and links', () => {
  const enriched = enrichReplyWithVisualsAndLinks(
    makeBaseReply({
      message:
        'You can book an event by checking our calendar, selecting your package, and locking your exclusive date.',
    }),
    'How do I book an event at Zion?',
    { condenseLongCopy: true },
  );

  assert.equal(enriched.widget?.type, 'booking_guide');
  if (enriched.widget?.type === 'booking_guide') {
    assert.equal(enriched.widget.steps.length, 3);
    assert.equal(enriched.widget.contactHref, '/contact#message-us');
  }
  assert.ok(
    !(enriched.links ?? []).some((link) => link.href === '/testimonies'),
    'Booking guide wording ("Review the steps") must not falsely attach a Testimonies link',
  );
});

test('Internal package comparison queries never attach a redundant package_showcase card', () => {
  const pairReply = enrichReplyWithVisualsAndLinks(
    makeBaseReply({
      message:
        'Zion Classic and Zion Premium differ primarily in the Selah Grand Reception Glass Hall, LED wall, and full photo/video coverage.',
    }),
    'Compare Zion Classic vs Zion Premium',
    { condenseLongCopy: true },
  );
  assert.equal(pairReply.widget, undefined);

  const allReply = enrichReplyWithVisualsAndLinks(
    makeBaseReply({
      message: 'Here is how our wedding packages step up across tiers.',
    }),
    'Compare all wedding packages',
    { condenseLongCopy: true },
  );
  assert.equal(allReply.widget, undefined);
});
