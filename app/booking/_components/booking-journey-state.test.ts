import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInitialBookingFormState,
  createInitialInquiryFlowState,
  INITIAL_FORM_STATE,
  mergeConciergePrefillIntoForm,
} from './booking-journey-state';

test('booking links prefill event, package, guest count, and contact fields', () => {
  const params = new URLSearchParams({
    eventType: 'Venue Rental',
    guestCount: '120',
    fullName: '  Taylor Guest  ',
    email: ' TAYLOR@example.com ',
    phone: '+63 917 555 0123',
  });

  const form = buildInitialBookingFormState(params);
  assert.equal(form.eventType, 'Venue Only');
  assert.equal(form.packageTier, 'Venue Only');
  assert.equal(form.guestCount, 120);
  assert.equal(form.fullName, 'Taylor Guest');
  assert.equal(form.email, 'taylor@example.com');
  assert.equal(form.countryCode, '+63');
  assert.equal(form.phoneNumber.replace(/\D/g, ''), '9175550123');

  const inquiry = createInitialInquiryFlowState(form);
  assert.equal(inquiry.packageName, form.packageTier);
  assert.equal(inquiry.email, form.email);
});

test('concierge prefill preserves entered values and discards a past event date', () => {
  const form = { ...INITIAL_FORM_STATE, fullName: 'Entered name', guestCount: 90 };
  const { changed, next } = mergeConciergePrefillIntoForm(
    form,
    {
      fullName: 'Chat name',
      email: 'CHAT@example.com',
      eventType: 'Kasal',
      eventDate: '2026-07-01',
      guestCount: 120,
      updatedAt: '2026-07-02T00:00:00.000Z',
      expiresAt: '2026-07-03T00:00:00.000Z',
    },
    '2026-07-02',
  );

  assert.equal(changed, true);
  assert.equal(next.fullName, form.fullName);
  assert.equal(next.guestCount, form.guestCount);
  assert.equal(next.email, 'chat@example.com');
  assert.equal(next.eventType, 'Wedding');
  assert.equal(next.eventDate, '');
});
