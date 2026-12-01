import { z } from 'zod';

export const paymentRules = [
  'DEPOSIT_REQUIRED',
  'FULL_PAYMENT_REQUIRED',
  'NO_PAYMENT_REQUIRED',
] as const;
export type PaymentRule = (typeof paymentRules)[number];
export const REMEMBER_ME_SESSION_MINUTES = 14 * 24 * 60;
export const ADMIN_JWT_MAX_AGE_SECONDS = REMEMBER_ME_SESSION_MINUTES * 60;

export function parseRememberMeFlag(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'on';
  }
  return false;
}

export const ADMIN_EMAIL_MAX_LENGTH = 254;
export const ADMIN_EMAIL_LOCAL_MAX_LENGTH = 64;
export const ADMIN_EMAIL_DOMAIN_MAX_LENGTH = 253;
export const ADMIN_EMAIL_LABEL_MAX_LENGTH = 63;
export const ADMIN_USERNAME_MIN_LENGTH = 3;
export const ADMIN_USERNAME_MAX_LENGTH = 32;
export const ADMIN_LOGIN_PASSWORD_MIN_LENGTH = 8;
export const ADMIN_PASSWORD_MIN_LENGTH = 12;
export const ADMIN_PASSWORD_MAX_BYTES = 72;
export const ADMIN_PASSWORD_HISTORY_LIMIT = 5;
export const ADMIN_PASSWORD_CHANGE_MAX_ATTEMPTS = 5;
export const ADMIN_PASSWORD_CHANGE_LOCKOUT_MINUTES = 15;

const EMAIL_LOCAL_PATTERN = /^[a-zA-Z0-9._%+-]+$/;
const EMAIL_LABEL_PATTERN = /^[a-zA-Z0-9-]+$/;
const EMAIL_TLD_PATTERN = /^[a-zA-Z]{2,24}$/;
const USERNAME_ALLOWED_PATTERN = /^[a-zA-Z0-9._-]+$/;
const USERNAME_BOUNDARY_PATTERN = /^[a-zA-Z0-9].*[a-zA-Z0-9]$/;
const CONSECUTIVE_SEPARATOR_PATTERN = /[._-]{2}/;
const PASSWORD_UPPER_PATTERN = /[A-Z]/;
const PASSWORD_LOWER_PATTERN = /[a-z]/;
const PASSWORD_DIGIT_PATTERN = /\d/;
const PASSWORD_SYMBOL_PATTERN = /[^a-zA-Z0-9\s]/;
const SEQUENTIAL_RUN_TRACKS = [
  '0123456789',
  '9876543210',
  'abcdefghijklmnopqrstuvwxyz',
  'zyxwvutsrqponmlkjihgfedcba',
  'qwertyuiop',
  'poiuytrewq',
  'asdfghjkl',
  'lkjhgfdsa',
  'zxcvbnm',
  'mnbvcxz',
] as const;
const COMMON_PASSWORD_TERMS = [
  'password',
  'qwerty',
  'letmein',
  'welcome',
  'changeme',
  'iloveyou',
  'trustno1',
  'admin123',
  'superadmin',
  'zionevents',
  'zionplace',
  'zentra',
] as const;

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function hasRepeatedRun(value: string, minRun = 4): boolean {
  let run = 1;
  for (let index = 1; index < value.length; index += 1) {
    if (value[index] === value[index - 1]) {
      run += 1;
      if (run >= minRun) return true;
    } else {
      run = 1;
    }
  }
  return false;
}

function hasSequentialRun(value: string, minRun = 4): boolean {
  const lower = value.toLowerCase();
  for (let start = 0; start <= lower.length - minRun; start += 1) {
    const slice = lower.slice(start, start + minRun);
    if (SEQUENTIAL_RUN_TRACKS.some((track) => track.includes(slice))) {
      return true;
    }
  }
  return false;
}

function normalizeLeetspeak(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('0', 'o')
    .replaceAll('1', 'i')
    .replaceAll('3', 'e')
    .replaceAll('4', 'a')
    .replaceAll('5', 's')
    .replaceAll('7', 't')
    .replaceAll('@', 'a')
    .replaceAll('$', 's')
    .replaceAll('!', 'i');
}

function containsCommonPasswordTerm(value: string): boolean {
  const lower = value.toLowerCase();
  const normalized = normalizeLeetspeak(value);
  return COMMON_PASSWORD_TERMS.some((term) => lower.includes(term) || normalized.includes(term));
}

export type AdminPasswordContext = {
  currentPassword?: string;
  email?: string | null;
  username?: string | null;
  fullName?: string | null;
};

function containsAccountContext(value: string, context?: AdminPasswordContext): boolean {
  if (!context) return false;
  const lower = value.toLowerCase();
  const normalized = normalizeLeetspeak(value);
  const rawTokens: string[] = [];

  if (context.username) {
    rawTokens.push(context.username, ...context.username.split(/[^a-zA-Z0-9]+/));
  }
  if (context.email) {
    const localPart = context.email.split('@')[0] ?? '';
    rawTokens.push(localPart, ...localPart.split(/[^a-zA-Z0-9]+/));
  }
  if (context.fullName) {
    rawTokens.push(...context.fullName.split(/[^a-zA-Z0-9]+/));
  }

  const tokens = Array.from(
    new Set(
      rawTokens.map((token) => token.trim().toLowerCase()).filter((token) => token.length >= 3),
    ),
  );

  return tokens.some((token) => lower.includes(token) || normalized.includes(token));
}

export type AdminLoginPasswordValidation =
  { ok: true; value: string } | { ok: false; error: string };

export function validateAdminLoginPassword(value: unknown): AdminLoginPasswordValidation {
  if (typeof value !== 'string' || value.length === 0) {
    return { ok: false, error: 'Enter your password.' };
  }
  if (value.trim().length === 0) {
    return { ok: false, error: 'Password cannot consist of spaces only.' };
  }
  if (hasControlCharacter(value)) {
    return { ok: false, error: 'Password contains invalid characters.' };
  }
  if (utf8ByteLength(value) > ADMIN_PASSWORD_MAX_BYTES) {
    return {
      ok: false,
      error: `Password must be ${ADMIN_PASSWORD_MAX_BYTES} UTF-8 bytes or fewer.`,
    };
  }
  if (value.length < ADMIN_LOGIN_PASSWORD_MIN_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${ADMIN_LOGIN_PASSWORD_MIN_LENGTH} characters.`,
    };
  }
  return { ok: true, value };
}

export type AdminPasswordRuleCheck = {
  id:
    | 'length'
    | 'uppercase'
    | 'lowercase'
    | 'number'
    | 'symbol'
    | 'hygiene'
    | 'patterns'
    | 'personal';
  label: string;
  passed: boolean;
};

export type AdminPasswordEvaluation = {
  ok: boolean;
  error: string;
  score: 0 | 1 | 2 | 3 | 4;
  strengthLabel: 'Too weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  rules: AdminPasswordRuleCheck[];
};

export function evaluateAdminPasswordRules(
  password: string,
  context?: AdminPasswordContext,
): AdminPasswordEvaluation {
  const bytes = utf8ByteLength(password);
  const lengthOk =
    password.length >= ADMIN_PASSWORD_MIN_LENGTH && bytes <= ADMIN_PASSWORD_MAX_BYTES;
  const upperOk = PASSWORD_UPPER_PATTERN.test(password);
  const lowerOk = PASSWORD_LOWER_PATTERN.test(password);
  const digitOk = PASSWORD_DIGIT_PATTERN.test(password);
  const symbolOk = PASSWORD_SYMBOL_PATTERN.test(password);
  const hygieneOk =
    password.length > 0 && !hasControlCharacter(password) && password === password.trim();
  const patternsOk =
    password.length > 0 &&
    !hasRepeatedRun(password) &&
    !hasSequentialRun(password) &&
    !containsCommonPasswordTerm(password);
  const personalOk = password.length > 0 && !containsAccountContext(password, context);

  const rules: AdminPasswordRuleCheck[] = [
    {
      id: 'length',
      label: `At least ${ADMIN_PASSWORD_MIN_LENGTH} characters (max ${ADMIN_PASSWORD_MAX_BYTES} bytes)`,
      passed: lengthOk,
    },
    { id: 'uppercase', label: 'At least 1 uppercase letter (A–Z)', passed: upperOk },
    { id: 'lowercase', label: 'At least 1 lowercase letter (a–z)', passed: lowerOk },
    { id: 'number', label: 'At least 1 number (0–9)', passed: digitOk },
    { id: 'symbol', label: 'At least 1 special character (!@#$%...)', passed: symbolOk },
    {
      id: 'hygiene',
      label: 'No leading/trailing spaces or control characters',
      passed: hygieneOk,
    },
    {
      id: 'patterns',
      label: 'No repeated/sequential patterns or common words',
      passed: patternsOk,
    },
    {
      id: 'personal',
      label: 'Does not contain your username, email, or name',
      passed: personalOk,
    },
  ];

  let error = '';
  if (!password) {
    error = 'Enter a new password.';
  } else if (hasControlCharacter(password)) {
    error = 'Password cannot contain control characters.';
  } else if (password !== password.trim()) {
    error = 'Password cannot start or end with spaces.';
  } else if (bytes > ADMIN_PASSWORD_MAX_BYTES) {
    error = `Password must be ${ADMIN_PASSWORD_MAX_BYTES} UTF-8 bytes or fewer.`;
  } else if (password.length < ADMIN_PASSWORD_MIN_LENGTH) {
    error = `Password must be at least ${ADMIN_PASSWORD_MIN_LENGTH} characters.`;
  } else if (!upperOk || !lowerOk || !digitOk || !symbolOk) {
    error =
      'Password must include uppercase and lowercase letters, a number, and a special character.';
  } else if (hasRepeatedRun(password)) {
    error = 'Password cannot repeat the same character 4 or more times in a row.';
  } else if (hasSequentialRun(password)) {
    error = 'Password cannot contain sequential characters like 1234, abcd, or qwerty.';
  } else if (containsCommonPasswordTerm(password)) {
    error = 'Choose a stronger password without common or system-related words.';
  } else if (containsAccountContext(password, context)) {
    error = 'Password cannot contain your username, email address, or name.';
  } else if (context?.currentPassword && password === context.currentPassword) {
    error = 'New password must be different from your current password.';
  }

  const ok = error === '';
  const classCount = [upperOk, lowerOk, digitOk, symbolOk].filter(Boolean).length;
  const distinctChars = new Set(password).size;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (!password || password.length < ADMIN_LOGIN_PASSWORD_MIN_LENGTH || !hygieneOk) {
    score = 0;
  } else if (!ok) {
    score = lengthOk && classCount >= 3 && patternsOk && personalOk ? 2 : 1;
  } else if (password.length >= 16 || (password.length >= 14 && distinctChars >= 10)) {
    score = 4;
  } else {
    score = 3;
  }

  const strengthLabels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'] as const;
  return {
    ok,
    error,
    score,
    strengthLabel: strengthLabels[score],
    rules,
  };
}

export function validateAdminNewPassword(
  value: unknown,
  context?: AdminPasswordContext,
): AdminLoginPasswordValidation {
  if (typeof value !== 'string') {
    return { ok: false, error: 'Enter a new password.' };
  }
  const evaluation = evaluateAdminPasswordRules(value, context);
  return evaluation.ok ? { ok: true, value } : { ok: false, error: evaluation.error };
}

export type AdminLoginIdentifierValidation =
  { ok: true; kind: 'email' | 'username'; value: string } | { ok: false; error: string };

export function validateAdminLoginIdentifier(value: unknown): AdminLoginIdentifierValidation {
  if (typeof value !== 'string') {
    return { ok: false, error: 'Enter your email address or username.' };
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter your email address or username.' };
  }

  if (hasControlCharacter(trimmed)) {
    return { ok: false, error: 'Email or username contains invalid characters.' };
  }

  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      error: trimmed.includes('@')
        ? 'Email address cannot contain spaces.'
        : 'Username cannot contain spaces.',
    };
  }

  if (trimmed.includes('@')) {
    if (trimmed.length > ADMIN_EMAIL_MAX_LENGTH) {
      return {
        ok: false,
        error: `Email address must be ${ADMIN_EMAIL_MAX_LENGTH} characters or fewer.`,
      };
    }

    const parts = trimmed.split('@');
    if (parts.length !== 2) {
      return { ok: false, error: 'Enter a valid email address with a single @ symbol.' };
    }

    const [localPart, domainPart] = parts;
    if (!localPart || localPart.length > ADMIN_EMAIL_LOCAL_MAX_LENGTH) {
      return {
        ok: false,
        error: `The part before @ must be 1–${ADMIN_EMAIL_LOCAL_MAX_LENGTH} characters.`,
      };
    }

    if (
      !EMAIL_LOCAL_PATTERN.test(localPart) ||
      localPart.startsWith('.') ||
      localPart.endsWith('.') ||
      localPart.includes('..')
    ) {
      return {
        ok: false,
        error:
          'Enter a valid email address without leading, trailing, or consecutive dots before @.',
      };
    }

    if (
      !domainPart ||
      domainPart.length > ADMIN_EMAIL_DOMAIN_MAX_LENGTH ||
      !domainPart.includes('.') ||
      domainPart.startsWith('.') ||
      domainPart.endsWith('.') ||
      domainPart.includes('..')
    ) {
      return {
        ok: false,
        error: 'Enter a valid email domain (e.g., name@domain.com).',
      };
    }

    const labels = domainPart.split('.');
    if (
      labels.some(
        (label) =>
          !label ||
          label.length > ADMIN_EMAIL_LABEL_MAX_LENGTH ||
          !EMAIL_LABEL_PATTERN.test(label) ||
          label.startsWith('-') ||
          label.endsWith('-'),
      )
    ) {
      return {
        ok: false,
        error: 'Enter a valid email domain (domain labels cannot start or end with a hyphen).',
      };
    }

    const tld = labels[labels.length - 1];
    if (!EMAIL_TLD_PATTERN.test(tld)) {
      return {
        ok: false,
        error: 'Enter a valid email domain ending (e.g., .com, .ph, .org).',
      };
    }

    return { ok: true, kind: 'email', value: trimmed.toLowerCase() };
  }

  if (trimmed.length < ADMIN_USERNAME_MIN_LENGTH || trimmed.length > ADMIN_USERNAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Username must be ${ADMIN_USERNAME_MIN_LENGTH}–${ADMIN_USERNAME_MAX_LENGTH} characters.`,
    };
  }

  if (!USERNAME_ALLOWED_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error: 'Username can only contain letters, numbers, dots, hyphens, or underscores.',
    };
  }

  if (!USERNAME_BOUNDARY_PATTERN.test(trimmed) || CONSECUTIVE_SEPARATOR_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error:
        'Username must start and end with a letter or number without consecutive dots, hyphens, or underscores.',
    };
  }

  return { ok: true, kind: 'username', value: trimmed.toLowerCase() };
}

export function normalizeAdminLoginIdentifier(value: unknown): string {
  const result = validateAdminLoginIdentifier(value);
  return result.ok ? result.value : '';
}

export function adminLoginLookupWhere(identifier: string) {
  if (identifier.includes('@')) {
    return { email: { equals: identifier, mode: 'insensitive' as const } };
  }
  return { username: { equals: identifier, mode: 'insensitive' as const } };
}

export function resolveAdminSessionDurationMinutes(input: {
  rememberMe: boolean;
  configuredTimeoutMinutes: number;
  isLocalAccess: boolean;
}): number {
  if (input.isLocalAccess) return 8 * 60;
  if (input.rememberMe) return REMEMBER_ME_SESSION_MINUTES;
  const fallback = Number.isFinite(input.configuredTimeoutMinutes)
    ? Math.round(input.configuredTimeoutMinutes)
    : 30;
  return Math.max(15, Math.min(240, fallback));
}

export function canAccessAdmin(role: string, status: string) {
  return (
    (role === 'ADMIN' || role === 'SUPERADMIN') &&
    (status === 'ACTIVE' || status === 'PASSWORD_RESET_REQUIRED')
  );
}
export const bookingInput = z
  .object({
    clientName: z.string().trim().min(2).max(180),
    email: z
      .email()
      .max(255)
      .transform((v) => v.toLowerCase()),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{7,40}$/, 'Enter a valid contact number.'),
    eventType: z.string().trim().min(2).max(100),
    packageName: z.string().trim().min(2).max(180),
    venue: z.literal('Zion Events Place'),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    guests: z.number().int().min(1).max(10000),
    totalCents: z.number().int().min(1).max(2000000000),
    depositCents: z.number().int().min(0).max(2000000000),
    paymentRule: z.enum(paymentRules),
    notes: z.string().trim().max(3000).default(''),
  })
  .strict()
  .superRefine((b, ctx) => {
    if (Date.parse(b.endsAt) <= Date.parse(b.startsAt))
      ctx.addIssue({
        code: 'custom',
        message: 'End must be after start.',
        path: ['endsAt'],
      });
    if (Date.parse(b.startsAt) < Date.now())
      ctx.addIssue({
        code: 'custom',
        message: 'Choose a future event date.',
        path: ['startsAt'],
      });
    if (
      b.depositCents > b.totalCents ||
      (b.paymentRule === 'DEPOSIT_REQUIRED' && b.depositCents < 1)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Specify a valid reservation fee, not more than the total.',
        path: ['depositCents'],
      });
  });
export function paidTotal(payments: { amountCents: number; voidedAt: Date | string | null }[]) {
  return payments.reduce((sum, p) => sum + (p.voidedAt ? 0 : p.amountCents), 0);
}
export function paymentStatus(total: number, paid: number) {
  return paid >= total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';
}
export function confirmationError(
  b: {
    approval: string;
    verification: string;
    reservation: string;
    paymentRule: string;
    depositCents: number;
    totalCents: number;
  },
  paid: number,
  reviewed: boolean,
) {
  if (!reviewed)
    return 'The venue must review its reservation and cash payment policy in Settings first.';
  if (b.approval !== 'APPROVED') return 'Approve this request first. Approval is not confirmation.';
  if (b.verification !== 'VERIFIED')
    return 'Verify the client contact before confirming; flagged or unreviewed requests cannot reserve dates.';
  if (b.reservation !== 'REQUESTED') return 'Only a requested reservation can be confirmed.';
  if (b.paymentRule === 'DEPOSIT_REQUIRED' && paid < b.depositCents)
    return 'The required cash reservation fee has not been received.';
  if (b.paymentRule === 'FULL_PAYMENT_REQUIRED' && paid < b.totalCents)
    return 'Full cash payment is required before confirmation.';
  return null;
}
export function overlaps(a: { startsAt: Date; endsAt: Date }, b: { startsAt: Date; endsAt: Date }) {
  return a.startsAt < b.endsAt && a.endsAt > b.startsAt;
}
export function money(cents: number) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(cents / 100);
}
export function eventDate(value: Date | string) {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
export function bookingEmail(
  b: {
    reference: string;
    clientName: string;
    approval: string;
    reservation: string;
    totalCents: number;
    depositCents: number;
    paymentRule: string;
  },
  paid: number,
  instructions: string,
  event: string,
) {
  const requirement =
    b.paymentRule === 'NO_PAYMENT_REQUIRED'
      ? 'No payment is required to secure this reservation.'
      : b.paymentRule === 'FULL_PAYMENT_REQUIRED'
        ? `Full cash payment of ${money(b.totalCents)} is required before confirmation.`
        : `A cash reservation fee of ${money(b.depositCents)} is required before confirmation.`;
  return {
    subject: `Zion Events Place | ${event.replaceAll('_', ' ')} | ${b.reference}`,
    body: `Hello ${b.clientName},\n\nBooking reference: ${b.reference}\nApproval: ${b.approval}\nReservation: ${b.reservation}\nPayment: ${paymentStatus(b.totalCents, paid)} (${money(paid)} received / ${money(b.totalCents)} total)\n\n${requirement}\n${instructions}\n\nApproval alone does not confirm a reservation or indicate payment. Only a CONFIRMED reservation secures the event schedule.\n\nZion Events Place`,
  };
}
