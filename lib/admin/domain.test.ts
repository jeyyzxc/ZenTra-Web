import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adminLoginLookupWhere,
  bookingInput,
  bookingEmail,
  canAccessAdmin,
  confirmationError,
  evaluateAdminPasswordRules,
  normalizeAdminLoginIdentifier,
  overlaps,
  paidTotal,
  parseRememberMeFlag,
  paymentStatus,
  REMEMBER_ME_SESSION_MINUTES,
  resolveAdminSessionDurationMinutes,
  validateAdminLoginIdentifier,
  validateAdminLoginPassword,
  validateAdminNewPassword,
} from './domain';
test('RBAC rejects clients and disabled or temporary accounts', () => {
  assert.equal(canAccessAdmin('CLIENT', 'ACTIVE'), false);
  assert.equal(canAccessAdmin('ADMIN', 'DISABLED'), false);
  assert.equal(canAccessAdmin('ADMIN', 'TEMP_ACCESS'), false);
  assert.equal(canAccessAdmin('ADMIN', 'ACTIVE'), true);
  assert.equal(canAccessAdmin('SUPERADMIN', 'ACTIVE'), true);
});
test('approval, reservation, payment, and contact verification are independent', () => {
  const b = {
    approval: 'APPROVED',
    verification: 'VERIFIED',
    reservation: 'REQUESTED',
    paymentRule: 'DEPOSIT_REQUIRED',
    depositCents: 3000000,
    totalCents: 10000000,
  };
  assert.match(confirmationError(b, 0, true)!, /reservation fee/);
  assert.equal(confirmationError(b, 3000000, true), null);
  assert.ok(confirmationError({ ...b, verification: 'FLAGGED' }, 3000000, true));
  assert.ok(confirmationError({ ...b, approval: 'PENDING' }, 3000000, true));
  assert.ok(confirmationError(b, 3000000, false));
  assert.ok(confirmationError({ ...b, paymentRule: 'FULL_PAYMENT_REQUIRED' }, 3000000, true));
  assert.equal(confirmationError({ ...b, paymentRule: 'NO_PAYMENT_REQUIRED' }, 0, true), null);
  assert.equal(paymentStatus(10000000, 3000000), 'PARTIAL');
  assert.equal(
    paidTotal([
      { amountCents: 100, voidedAt: null },
      { amountCents: 200, voidedAt: new Date() },
    ]),
    100,
  );
});
test('calendar intervals allow adjacent events but reject overlap', () => {
  const d = (s: string) => new Date(`2030-01-01T${s}:00Z`);
  assert.equal(
    overlaps(
      { startsAt: d('10:00'), endsAt: d('12:00') },
      { startsAt: d('12:00'), endsAt: d('13:00') },
    ),
    false,
  );
  assert.equal(
    overlaps(
      { startsAt: d('10:00'), endsAt: d('12:00') },
      { startsAt: d('11:00'), endsAt: d('13:00') },
    ),
    true,
  );
});
test('notifications consistently distinguish approval from paid or confirmed', () => {
  const email = bookingEmail(
    {
      reference: 'ZION-TEST',
      clientName: 'Client',
      approval: 'APPROVED',
      reservation: 'REQUESTED',
      totalCents: 100000,
      depositCents: 30000,
      paymentRule: 'DEPOSIT_REQUIRED',
    },
    0,
    'Cash at the venue after approval.',
    'REQUEST_APPROVED',
  );
  assert.match(email.body, /Approval: APPROVED/);
  assert.match(email.body, /Reservation: REQUESTED/);
  assert.match(email.body, /Payment: UNPAID/);
  assert.match(email.body, /cash reservation fee/);
});
test('server booking validation rejects unknown fields, invalid fee, and venue spoofing', () => {
  const future = new Date(Date.now() + 86400000).toISOString(),
    end = new Date(Date.now() + 90000000).toISOString();
  const b = {
    clientName: 'Test Client',
    email: 'test@example.com',
    phone: '09123456789',
    eventType: 'Wedding',
    packageName: 'Classic',
    venue: 'Zion Events Place',
    startsAt: future,
    endsAt: end,
    guests: 50,
    totalCents: 10000000,
    depositCents: 3000000,
    paymentRule: 'DEPOSIT_REQUIRED',
  };
  assert.equal(bookingInput.safeParse(b).success, true);
  assert.equal(bookingInput.safeParse({ ...b, approval: 'APPROVED' }).success, false);
  assert.equal(bookingInput.safeParse({ ...b, depositCents: 0 }).success, false);
  assert.equal(bookingInput.safeParse({ ...b, venue: 'Other spelling' }).success, false);
});
test('remember-me flag parsing and session duration enforce remembered vs standard timeouts', () => {
  assert.equal(parseRememberMeFlag(true), true);
  assert.equal(parseRememberMeFlag('true'), true);
  assert.equal(parseRememberMeFlag('1'), true);
  assert.equal(parseRememberMeFlag('on'), true);
  assert.equal(parseRememberMeFlag('false'), false);
  assert.equal(parseRememberMeFlag(undefined), false);

  assert.equal(
    resolveAdminSessionDurationMinutes({
      rememberMe: false,
      configuredTimeoutMinutes: 30,
      isLocalAccess: false,
    }),
    30,
  );
  assert.equal(
    resolveAdminSessionDurationMinutes({
      rememberMe: true,
      configuredTimeoutMinutes: 30,
      isLocalAccess: false,
    }),
    REMEMBER_ME_SESSION_MINUTES,
  );
  assert.equal(
    resolveAdminSessionDurationMinutes({
      rememberMe: true,
      configuredTimeoutMinutes: 30,
      isLocalAccess: true,
    }),
    480,
  );
});
test('login identifier normalization and lookup enforce production email and username restrictions', () => {
  assert.deepEqual(validateAdminLoginIdentifier('  Owner.Ops+1@Sub.Zion.Com.PH  '), {
    ok: true,
    kind: 'email',
    value: 'owner.ops+1@sub.zion.com.ph',
  });
  assert.deepEqual(validateAdminLoginIdentifier('  Zion_Owner-01  '), {
    ok: true,
    kind: 'username',
    value: 'zion_owner-01',
  });
  assert.equal(normalizeAdminLoginIdentifier('  Owner@Zion.Test  '), 'owner@zion.test');
  assert.equal(normalizeAdminLoginIdentifier('  ZionOwner  '), 'zionowner');

  // Invalid production email formats
  const invalidEmails = [
    'user@localhost',
    'user@domain',
    'user@domain.c',
    'user@domain.123',
    'user@@domain.com',
    '@domain.com',
    'user@',
    '.user@domain.com',
    'user.@domain.com',
    'user..name@domain.com',
    'user@domain..com',
    'user@.domain.com',
    'user@-domain.com',
    'user@domain-.com',
    'user name@domain.com',
    'user\n@domain.com',
    `${'a'.repeat(65)}@domain.com`,
    `user@${'a'.repeat(64)}.com`,
    `${'a'.repeat(62)}@${'b'.repeat(62)}.${'c'.repeat(62)}.${'d'.repeat(62)}.com`,
    'user<script>@domain.com',
  ];
  for (const candidate of invalidEmails) {
    assert.equal(
      validateAdminLoginIdentifier(candidate).ok,
      false,
      `Expected invalid email to be rejected: ${candidate}`,
    );
    assert.equal(normalizeAdminLoginIdentifier(candidate), '');
  }

  // Invalid production username formats
  const invalidUsernames = [
    '',
    '   ',
    'ab',
    'a'.repeat(33),
    '.owner',
    'owner.',
    '_owner',
    'owner-',
    'zion..admin',
    'zion__admin',
    'zion.-admin',
    'zion owner',
    'owner!',
  ];
  for (const candidate of invalidUsernames) {
    assert.equal(
      validateAdminLoginIdentifier(candidate).ok,
      false,
      `Expected invalid username to be rejected: ${candidate}`,
    );
    assert.equal(normalizeAdminLoginIdentifier(candidate), '');
  }
  assert.equal(normalizeAdminLoginIdentifier(null), '');

  assert.deepEqual(adminLoginLookupWhere('owner@zion.test'), {
    email: { equals: 'owner@zion.test', mode: 'insensitive' },
  });
  assert.deepEqual(adminLoginLookupWhere('zionowner'), {
    username: { equals: 'zionowner', mode: 'insensitive' },
  });
});
test('production password validators enforce login guardrails and strong new-password policy', () => {
  // Sign-in structural guardrails
  assert.equal(validateAdminLoginPassword('').ok, false);
  assert.equal(validateAdminLoginPassword('        ').ok, false);
  assert.equal(validateAdminLoginPassword('short7!').ok, false);
  assert.equal(validateAdminLoginPassword('ValidPass\0!23').ok, false);
  assert.equal(validateAdminLoginPassword('A'.repeat(73)).ok, false);
  assert.equal(validateAdminLoginPassword('😀'.repeat(19)).ok, false); // 76 UTF-8 bytes
  assert.equal(validateAdminLoginPassword('Isolated-preview-only-2026!').ok, true);
  assert.equal(validateAdminLoginPassword('Legacy8!').ok, true);

  // Strong new-password policy
  const context = {
    currentPassword: 'Current#Vault94!',
    email: 'jerome.ops@zion.ph',
    username: 'jerome_owner',
    fullName: 'Jerome Mendoza',
  };
  const weakNewPasswords = [
    'Short1!a', // < 12 chars
    'alllowercase123!', // missing uppercase
    'ALLUPPERCASE123!', // missing lowercase
    'NoDigitsHere!!aa', // missing number
    'NoSpecialChar123', // missing symbol
    ' ValidPass#2026!', // leading space
    'ValidPass#2026! ', // trailing space
    'ValidPass\n#2026!', // control char
    'KestrelAAAA#94!', // 4 repeated chars
    'Kestrel1234#94!', // sequential digits
    'KestrelAbcd#94!', // sequential letters
    'KestrelQwer#94!', // keyboard sequence
    'MyP@ssw0rd2026!', // leetspeak common word
    'ZenTra#Vault94!', // system brand word
    'ZionEvents#2026!', // venue brand word
    'Jerome#Vault94!', // contains username/name
    'Mendoza#Vault94!', // contains surname
    'Current#Vault94!', // matches currentPassword
    `${'K#m9'.repeat(19)}`, // 76 UTF-8 bytes > 72
  ];
  for (const candidate of weakNewPasswords) {
    assert.equal(
      validateAdminNewPassword(candidate, context).ok,
      false,
      `Expected weak new password to be rejected: ${candidate}`,
    );
  }

  const strong = evaluateAdminPasswordRules('Kestrel#Maple89!Quartz', context);
  assert.equal(strong.ok, true);
  assert.equal(strong.score, 4);
  assert.equal(strong.strengthLabel, 'Strong');
  assert.ok(strong.rules.every((rule) => rule.passed));
});
