import assert from 'node:assert/strict';
import test from 'node:test';

import {
  evaluateOcularVisitDate,
  formatPhoneForCountry,
  generateInquiryTicketReference,
  generateOcularVisitReference,
  resolveOcularVisitDateStatus,
  validateEmail,
  validateFacebookAccount,
  validateFullName,
  validatePhone,
  validateVisitorPhotoMeta,
} from './bookingFormHelpers';

test('evaluateOcularVisitDate blocks Mondays for venue maintenance', () => {
  // 2026-12-07 is a Monday
  const monday = evaluateOcularVisitDate('2026-12-07', new Date('2026-12-01T10:00:00+08:00'));
  assert.equal(monday.ok, false);
  assert.match(monday.error ?? '', /closed on Mondays/i);
  assert.equal(resolveOcularVisitDateStatus('2026-12-07'), 'unavailable');
});

test('evaluateOcularVisitDate blocks same-day visit after 6:00 PM Manila time', () => {
  // 2026-12-08 is a Tuesday
  const afterCutoff = evaluateOcularVisitDate('2026-12-08', new Date('2026-12-08T18:15:00+08:00'));
  assert.equal(afterCutoff.ok, false);
  assert.match(afterCutoff.error ?? '', /6:00 PM/i);
});

test('evaluateOcularVisitDate returns Sunday afternoon slots (2 PM–5 PM) and includes all Zion settings', () => {
  // Find an open Sunday in December 2026
  const candidates = ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27'];
  const openSunday = candidates.find(
    (iso) => evaluateOcularVisitDate(iso, new Date('2026-12-01T09:00:00+08:00')).ok,
  );
  assert.ok(openSunday, 'Expected at least one open Sunday in December 2026');
  const res = evaluateOcularVisitDate(openSunday, new Date('2026-12-01T09:00:00+08:00'));
  assert.equal(res.isSunday, true);
  assert.deepEqual(res.slots, ['2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM']);
  assert.match(res.tourScopeLabel, /Selah Hall/i);
  assert.match(res.tourScopeLabel, /Garden Hall/i);
});

test('validateVisitorPhotoMeta allows optional omission and enforces PNG/JPG/WebP + 5 MB cap', () => {
  assert.equal(validateVisitorPhotoMeta(null), '');
  assert.equal(
    validateVisitorPhotoMeta({ type: 'image/jpeg', size: 120_000, name: 'selfie.jpg' }),
    '',
  );
  assert.equal(
    validateVisitorPhotoMeta({ type: 'image/png', size: 2_000_000, name: 'id.png' }),
    '',
  );
  assert.match(
    validateVisitorPhotoMeta({ type: 'application/pdf', size: 12_000, name: 'id.pdf' }),
    /PNG, JPG, or WebP/i,
  );
  assert.match(
    validateVisitorPhotoMeta({ type: 'image/png', size: 6 * 1024 * 1024, name: 'huge.png' }),
    /5 MB/i,
  );
});

test('shared contact validators and reference generators validate Book Now Ocular & Inquiry inputs', () => {
  assert.equal(validateFullName('Maria Clara Santos'), '');
  assert.notEqual(validateFullName('Maria'), '');
  assert.equal(validateEmail('maria@example.com'), '');
  assert.notEqual(validateEmail('not-an-email'), '');
  assert.equal(formatPhoneForCountry('+63', '09171234567'), '917 123 4567');
  assert.equal(validatePhone('+63', '917 123 4567'), '');
  assert.equal(validateFacebookAccount('facebook.com/mariaclara'), '');
  assert.match(generateOcularVisitReference(), /^ZION-VST-\d{4}-\d{4}$/);
  assert.match(generateInquiryTicketReference(), /^ZION-TKT-\d{4}-\d{4}$/);
});
