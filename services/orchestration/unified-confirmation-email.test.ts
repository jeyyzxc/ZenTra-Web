import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { BRAND } from '@/config/brand';

test('buildUnifiedConfirmationEmailPayload satisfies all n8n Is Inquiry Complete? conditions for booking, ocular_visit, and inquiry', async () => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/zion_test';
  const { buildUnifiedConfirmationEmailPayload } = await import('./receptionist-turn.adapter');

  const bookingPayload = await buildUnifiedConfirmationEmailPayload({
    submissionKind: 'booking',
    referenceNumber: 'ZION-2026-4821',
    fullName: 'Maria Clara Santos',
    email: 'maria@example.com',
    phone: '+63 917 123 4567',
    facebookAccount: 'facebook.com/mariaclara',
    eventType: 'Wedding',
    eventTheme: 'Garden Romantic',
    packageName: 'Zion Classic',
    guestCount: 100,
    targetDateIso: '2026-12-19',
    estimatedTotalLabel: '₱210,000',
    downpaymentLabel: '₱42,000 (20%)',
    remainingBalanceLabel: '₱168,000',
    paymentChannel: 'GCash',
    paymentModeLabel: 'InstaPay QR Code',
    paymentSenderName: 'Maria Clara Santos',
    paymentReferenceNumber: 'GCASH-99887766',
    proofFileName: 'gcash-receipt.png',
  });

  assert.equal(bookingPayload.inquiryComplete, true);
  assert.equal(bookingPayload.mapsUrl, BRAND.maps.directionsUrl);
  assert.equal(bookingPayload.inquiryRecord.submissionKind, 'booking');
  assert.equal(bookingPayload.inquiryRecord.paymentChannel, 'GCash');
  assert.equal(bookingPayload.inquiryRecord.proofFileName, 'gcash-receipt.png');
  assert.ok(bookingPayload.inquiryRecord.guestCount > 0);
  assert.match(bookingPayload.inquiryRecord.targetDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(bookingPayload.logoBase64 && bookingPayload.logoBase64.length > 100);

  const ocularPayload = await buildUnifiedConfirmationEmailPayload({
    submissionKind: 'ocular_visit',
    referenceNumber: 'ZION-VST-2026-3041',
    fullName: 'Juan Dela Cruz',
    email: 'juan@example.com',
    phone: '+63 917 555 0199',
    facebookAccount: 'Juan Dela Cruz',
    siteVisitDateIso: '2026-12-10',
    siteVisitTimeSlot: '2:00 PM',
    visitorPhotoFileName: 'juan-selfie.jpg',
    notes: 'Arriving with family.',
  });

  assert.equal(ocularPayload.inquiryComplete, true);
  assert.equal(ocularPayload.mapsUrl, BRAND.maps.directionsUrl);
  assert.equal(ocularPayload.inquiryRecord.submissionKind, 'ocular_visit');
  assert.equal(ocularPayload.inquiryRecord.eventType, 'Ocular Visit');
  assert.match(ocularPayload.inquiryRecord.packageName, /Selah Hall/i);
  assert.match(ocularPayload.inquiryRecord.packageName, /Garden Hall/i);
  assert.equal(ocularPayload.inquiryRecord.siteVisitTimeSlot, '2:00 PM');
  assert.equal(ocularPayload.inquiryRecord.visitorPhotoFileName, 'juan-selfie.jpg');
  assert.equal(ocularPayload.inquiryRecord.guestCount, 1);
  assert.equal(ocularPayload.inquiryRecord.targetDate, '2026-12-10');

  const inquiryPayload = await buildUnifiedConfirmationEmailPayload({
    submissionKind: 'inquiry',
    referenceNumber: 'ZION-TKT-2026-7712',
    fullName: 'Elena Reyes',
    email: 'elena@example.com',
    phone: '+63 918 222 3344',
    facebookAccount: 'facebook.com/elenareyes',
    eventType: 'Debut',
    packageName: 'Zion Premium Debut',
    guestCount: 80,
    targetDateIso: '2026-12-12',
  });

  assert.equal(inquiryPayload.inquiryComplete, true);
  assert.equal(inquiryPayload.mapsUrl, BRAND.maps.directionsUrl);
  assert.equal(inquiryPayload.inquiryRecord.submissionKind, 'inquiry');
  assert.equal(inquiryPayload.inquiryRecord.eventType, 'Debut');
  assert.equal(inquiryPayload.inquiryRecord.guestCount, 80);
  assert.equal(inquiryPayload.inquiryRecord.targetDate, '2026-12-12');
});

function renderWorkflowEmailHtml(body: Record<string, unknown>, hasLogo = true): string {
  const workflowPath = resolve(
    process.cwd(),
    'services/orchestration/workflows/receptionist-chatbot.v1.json',
  );
  const parsed = JSON.parse(readFileSync(workflowPath, 'utf8')) as {
    nodes: Array<{ name: string; parameters?: { html?: string } }>;
  };
  const emailNode = parsed.nodes.find((node) => node.name === 'Send Formal Confirmation Email');
  assert.ok(emailNode?.parameters?.html, 'Expected Send Formal Confirmation Email html expression');

  const rawExpr = emailNode.parameters.html.trim();
  assert.ok(rawExpr.startsWith('={{') && rawExpr.endsWith('}}'), 'Expected n8n ={{ ... }} wrapper');
  const jsBody = rawExpr.slice(3, -2).trim();

  const evalFn = new Function('$', '$now', '$binary', `return (${jsBody});`) as (
    $: (name: string) => { first: () => { json: { body: Record<string, unknown> } } },
    $now: { toFormat: () => string },
    $binary: { zion_logo?: { mimeType: string } },
  ) => string;

  return evalFn(
    (name: string) => {
      assert.equal(name, 'Webhook');
      return { first: () => ({ json: { body } }) };
    },
    { toFormat: () => 'November 28, 2026, 6:55 AM' },
    hasLogo ? { zion_logo: { mimeType: 'image/png' } } : {},
  );
}

test('Send Formal Confirmation Email renders strictly one Zion Map button with zero duplicate buttons across booking, ocular_visit, and inquiry', async () => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/zion_test';
  const { buildUnifiedConfirmationEmailPayload } = await import('./receptionist-turn.adapter');

  const bookingPayload = await buildUnifiedConfirmationEmailPayload({
    submissionKind: 'booking',
    referenceNumber: 'ZION-2026-4821',
    fullName: 'Maria Clara Santos',
    email: 'maria@example.com',
    phone: '+63 917 123 4567',
    facebookAccount: 'facebook.com/mariaclara',
    eventType: 'Wedding',
    eventTheme: 'Garden Romantic',
    packageName: 'Zion Classic',
    guestCount: 100,
    targetDateIso: '2026-12-19',
    estimatedTotalLabel: '₱210,000',
    downpaymentLabel: '₱42,000 (20%)',
    remainingBalanceLabel: '₱168,000',
    paymentChannel: 'GCash',
    paymentModeLabel: 'InstaPay QR Code',
    paymentReferenceNumber: 'GCASH-99887766',
    proofFileName: 'gcash-receipt.png',
  });

  const ocularPayload = await buildUnifiedConfirmationEmailPayload({
    submissionKind: 'ocular_visit',
    referenceNumber: 'ZION-VST-2026-3041',
    fullName: 'Juan Dela Cruz',
    email: 'juan@example.com',
    phone: '+63 917 555 0199',
    facebookAccount: 'Juan Dela Cruz',
    siteVisitDateIso: '2026-12-10',
    siteVisitTimeSlot: '2:00 PM',
    visitorPhotoFileName: 'juan-selfie.jpg',
  });

  const inquiryPayload = await buildUnifiedConfirmationEmailPayload({
    submissionKind: 'inquiry',
    referenceNumber: 'ZION-TKT-2026-7712',
    fullName: 'Elena Reyes',
    email: 'elena@example.com',
    phone: '+63 918 222 3344',
    facebookAccount: 'facebook.com/elenareyes',
    eventType: 'Debut',
    packageName: 'Zion Premium Debut',
    guestCount: 80,
    targetDateIso: '2026-12-12',
  });

  const cases = [
    { kind: 'booking', payload: bookingPayload, expectedTotalLinks: 1, expectedBookingLinks: 0 },
    {
      kind: 'ocular_visit',
      payload: ocularPayload,
      expectedTotalLinks: 1,
      expectedBookingLinks: 0,
    },
    { kind: 'inquiry', payload: inquiryPayload, expectedTotalLinks: 2, expectedBookingLinks: 1 },
  ] as const;

  for (const item of cases) {
    const html = renderWorkflowEmailHtml(item.payload as unknown as Record<string, unknown>, true);
    const anchorMatches = html.match(/<a\s+href="[^"]+"/g) ?? [];
    const mapButtonMatches = html.match(/Google Maps/g) ?? [];
    const bookingLinkMatches = html.match(/Proceed to Official Booking Form/g) ?? [];

    assert.equal(
      anchorMatches.length,
      item.expectedTotalLinks,
      `${item.kind}: expected exactly ${item.expectedTotalLinks} CTA link(s), got ${anchorMatches.length}`,
    );
    assert.equal(
      mapButtonMatches.length,
      1,
      `${item.kind}: expected strictly 1 Google Maps button, got ${mapButtonMatches.length}`,
    );
    assert.equal(
      bookingLinkMatches.length,
      item.expectedBookingLinks,
      `${item.kind}: expected ${item.expectedBookingLinks} booking button(s)`,
    );
    assert.match(html, /cid:zion_logo/);
    assert.match(html, /Next Steps &amp; Quick Reminder/);
    assert.match(html, /Pinpoint Location &amp; Directions Map/);
    assert.doesNotMatch(html, /Site Visit/i);
    assert.doesNotMatch(html, /Pavilion Garden/i);
    assert.doesNotMatch(html, /all Zion settings/i);
    assert.doesNotMatch(html, /Included Settings/i);
  }
});
