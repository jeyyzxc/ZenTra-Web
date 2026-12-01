import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildTestimonyEditSetCookieHeader,
  evaluateTestimonyEditGuardrails,
  generateTestimonyEditCode,
  hashTestimonyEditCode,
  isHttpsRequest,
  parseVerifiedOwnedTestimonyIds,
  signTestimonyEditToken,
  verifyTestimonyEditCode,
  verifyTestimonyEditToken,
} from '@/lib/testimony-edit-security';
import {
  TESTIMONY_EDIT_COOLDOWN_SECONDS,
  TESTIMONY_EDIT_WINDOW_HOURS,
  TESTIMONY_IP_MAX_EDITS_PER_HOUR,
  TESTIMONY_MAX_EDITS,
} from '@/lib/testimony-types';

test('HMAC testimony edit tokens authenticate the original creator and reject tampering or expiration', () => {
  const nowMs = Date.parse('2026-11-28T10:00:00Z');
  const token = signTestimonyEditToken('testimony-123', nowMs);

  const valid = verifyTestimonyEditToken(token, nowMs + 60_000);
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.testimonyId, 'testimony-123');
  }

  // Tampered testimony ID fails verification
  const tampered = token.replace('testimony-123', 'testimony-999');
  assert.equal(verifyTestimonyEditToken(tampered, nowMs + 60_000).valid, false);

  // Expired after 24 hours fails verification
  assert.equal(
    verifyTestimonyEditToken(token, nowMs + (TESTIMONY_EDIT_WINDOW_HOURS + 1) * 3600_000).valid,
    false,
  );

  const setCookie = buildTestimonyEditSetCookieHeader(null, 'testimony-123', nowMs);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const cookiePair = setCookie.split(';')[0];
  const owned = parseVerifiedOwnedTestimonyIds(cookiePair, nowMs + 1000);
  assert.equal(owned.has('testimony-123'), true);
  assert.equal(owned.has('other-entry'), false);
});

test('evaluateTestimonyEditGuardrails enforces ownership, window, edit cap, cooldown, IP limit, honeypot, and no-op rules', () => {
  const submittedAt = new Date('2026-11-28T08:00:00Z');
  const now = new Date('2026-11-28T09:00:00Z');
  const base = {
    isOwner: true,
    isPublicAndApproved: true,
    submittedAt,
    editsUsed: 0,
    lastEditAt: null as Date | null,
    ipEditsLastHour: 0,
    honeypotValue: '',
    hasActualChange: true,
    now,
  };

  // Valid first edit passes
  const ok = evaluateTestimonyEditGuardrails(base);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.policyAfterEdit.editsUsed, 1);
    assert.equal(ok.policyAfterEdit.remainingEdits, TESTIMONY_MAX_EDITS - 1);
  }

  // Non-owner blocked (403)
  const nonOwner = evaluateTestimonyEditGuardrails({ ...base, isOwner: false });
  assert.equal(nonOwner.ok, false);
  if (!nonOwner.ok) assert.equal(nonOwner.status, 403);

  // Flagged / moderated entry blocked (403)
  const flagged = evaluateTestimonyEditGuardrails({ ...base, isPublicAndApproved: false });
  assert.equal(flagged.ok, false);
  if (!flagged.ok) assert.equal(flagged.status, 403);

  // Past 24-hour window blocked (403)
  const expired = evaluateTestimonyEditGuardrails({
    ...base,
    now: new Date(submittedAt.getTime() + (TESTIMONY_EDIT_WINDOW_HOURS + 1) * 3600_000),
  });
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.status, 403);

  // Exceeding max 3 edits blocked (429)
  const maxed = evaluateTestimonyEditGuardrails({ ...base, editsUsed: TESTIMONY_MAX_EDITS });
  assert.equal(maxed.ok, false);
  if (!maxed.ok) assert.equal(maxed.status, 429);

  // Cooldown active (< 120s) blocked (429)
  const cooling = evaluateTestimonyEditGuardrails({
    ...base,
    editsUsed: 1,
    lastEditAt: new Date(now.getTime() - (TESTIMONY_EDIT_COOLDOWN_SECONDS - 30) * 1000),
  });
  assert.equal(cooling.ok, false);
  if (!cooling.ok) {
    assert.equal(cooling.status, 429);
    assert.match(cooling.message, /wait/i);
  }

  // Global IP rate cap blocked (429)
  const ipLimited = evaluateTestimonyEditGuardrails({
    ...base,
    ipEditsLastHour: TESTIMONY_IP_MAX_EDITS_PER_HOUR,
  });
  assert.equal(ipLimited.ok, false);
  if (!ipLimited.ok) assert.equal(ipLimited.status, 429);

  // Honeypot triggered blocked (400)
  const bot = evaluateTestimonyEditGuardrails({ ...base, honeypotValue: 'https://spam.example' });
  assert.equal(bot.ok, false);
  if (!bot.ok) assert.equal(bot.status, 400);

  // No actual change rejected (400)
  const noop = evaluateTestimonyEditGuardrails({ ...base, hasActualChange: false });
  assert.equal(noop.ok, false);
  if (!noop.ok) assert.equal(noop.status, 400);
});

test('private testimony edit codes verify only for the matching entry and HTTPS cookie flag matches protocol', () => {
  const code = generateTestimonyEditCode();
  assert.match(code, /^[A-Z0-9]{3}-[A-Z0-9]{3}$/);

  const hash = hashTestimonyEditCode('entry-abc', code);
  assert.equal(verifyTestimonyEditCode('entry-abc', code, hash), true);
  assert.equal(
    verifyTestimonyEditCode('entry-abc', code.toLowerCase().replace('-', ''), hash),
    true,
  );
  assert.equal(verifyTestimonyEditCode('entry-abc', 'WRONG1', hash), false);
  assert.equal(verifyTestimonyEditCode('entry-xyz', code, hash), false);

  const httpCookie = buildTestimonyEditSetCookieHeader(null, 'entry-abc', Date.now(), false);
  assert.doesNotMatch(httpCookie, /;\s*Secure\b/i);
  const httpsCookie = buildTestimonyEditSetCookieHeader(null, 'entry-abc', Date.now(), true);
  assert.match(httpsCookie, /;\s*Secure\b/i);

  assert.equal(isHttpsRequest(new Request('http://localhost:3000/api/client/testimonies')), false);
  assert.equal(
    isHttpsRequest(new Request('https://zion.example.com/api/client/testimonies')),
    true,
  );
});
