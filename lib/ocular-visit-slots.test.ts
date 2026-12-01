import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getOcularSlotsForWeekday,
  MAX_OCULAR_CLIENTS_PER_HOUR,
  OCULAR_SHARED_DURATION_MINUTES,
} from '@/lib/ocular-visit-schedule';

test('Ocular visit hourly slots match Contact Us schedule (Tue–Sat 10AM–6PM, Sun 2PM–6PM, Mon closed)', () => {
  assert.deepEqual(getOcularSlotsForWeekday(1), []);
  assert.deepEqual(getOcularSlotsForWeekday(0), ['2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM']);
  assert.deepEqual(getOcularSlotsForWeekday(2), [
    '10:00 AM',
    '11:00 AM',
    '12:00 PM',
    '1:00 PM',
    '2:00 PM',
    '3:00 PM',
    '4:00 PM',
    '5:00 PM',
  ]);
  assert.equal(MAX_OCULAR_CLIENTS_PER_HOUR, 2);
  assert.equal(OCULAR_SHARED_DURATION_MINUTES, 30);
});

test('buildOcularSlotAvailabilityList flags 1-client slots as shared (30 min each) and hides 2/2 full slots from available choices', async () => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/zion_test';
  const { buildOcularSlotAvailabilityList } = await import('@/lib/ocular-visit-slots');

  // 2026-12-08 is a Tuesday
  const counts = new Map<string, number>([
    ['2:00 PM', 1],
    ['3:00 PM', 2],
  ]);

  const result = buildOcularSlotAvailabilityList(
    '2026-12-08',
    counts,
    new Date('2026-12-01T09:00:00+08:00'),
  );

  assert.equal(result.isClosed, false);
  assert.equal(result.fullSlotCount, 1);
  assert.equal(result.slots.length, 8);
  assert.equal(result.availableSlots.length, 7);

  const twoPm = result.availableSlots.find((s) => s.slot === '2:00 PM');
  assert.ok(twoPm);
  assert.equal(twoPm.bookedCount, 1);
  assert.equal(twoPm.remainingSpots, 1);
  assert.equal(twoPm.isShared, true);
  assert.equal(twoPm.isFull, false);
  assert.match(twoPm.durationNote, /30-min/i);

  // 3:00 PM has 2 clients -> removed from availableSlots
  assert.equal(
    result.availableSlots.some((s) => s.slot === '3:00 PM'),
    false,
  );
  const threePmAll = result.slots.find((s) => s.slot === '3:00 PM');
  assert.equal(threePmAll?.isFull, true);
  assert.equal(threePmAll?.remainingSpots, 0);
});
