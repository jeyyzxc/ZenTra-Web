import 'server-only';

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import {
  TESTIMONY_EDIT_COOLDOWN_SECONDS,
  TESTIMONY_EDIT_WINDOW_HOURS,
  TESTIMONY_IP_MAX_EDITS_PER_HOUR,
  TESTIMONY_MAX_EDITS,
  type TestimonyEditPolicy,
} from '@/lib/testimony-types';

export const TESTIMONY_EDIT_COOKIE_NAME = 'zion_testimony_edits';
export const TESTIMONY_MAX_FAILED_CODE_ATTEMPTS = 5;
const EDIT_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_COOKIE_TOKENS = 10;
const EDIT_WINDOW_MS = TESTIMONY_EDIT_WINDOW_HOURS * 60 * 60 * 1000;
const EDIT_COOLDOWN_MS = TESTIMONY_EDIT_COOLDOWN_SECONDS * 1000;

function resolveSigningSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    'zion-local-testimony-edit-secret'
  );
}

function hmacSignature(payload: string): string {
  return createHmac('sha256', resolveSigningSecret()).update(payload).digest('base64url');
}

export function normalizeTestimonyEditCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function generateTestimonyEditCode(): string {
  const bytes = randomBytes(6);
  let chars = '';
  for (let i = 0; i < 6; i += 1) {
    chars += EDIT_CODE_ALPHABET[bytes[i] % EDIT_CODE_ALPHABET.length];
  }
  return `${chars.slice(0, 3)}-${chars.slice(3, 6)}`;
}

export function hashTestimonyEditCode(testimonyId: string, editCode: string): string {
  const normalized = normalizeTestimonyEditCode(editCode);
  return hmacSignature(`edit-code:${testimonyId.trim()}:${normalized}`);
}

export function verifyTestimonyEditCode(
  testimonyId: string,
  providedCode: string,
  expectedHash: string | null | undefined,
): boolean {
  if (!expectedHash) return false;
  const normalized = normalizeTestimonyEditCode(providedCode);
  if (normalized.length < 4) return false;
  const actualHash = hashTestimonyEditCode(testimonyId, normalized);
  const actualBuf = Buffer.from(actualHash, 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function isHttpsRequest(request?: Request | null): boolean {
  if (!request) return false;
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedProto) return forwardedProto === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function signTestimonyEditToken(testimonyId: string, issuedAtMs = Date.now()): string {
  const cleanId = testimonyId.trim();
  const payload = `${cleanId}.${issuedAtMs}`;
  const sig = hmacSignature(payload);
  return `${payload}.${sig}`;
}

export function verifyTestimonyEditToken(
  token: string,
  nowMs = Date.now(),
): { valid: true; testimonyId: string; issuedAtMs: number } | { valid: false } {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return { valid: false };
  const [testimonyId, issuedRaw, providedSig] = parts;
  const issuedAtMs = Number(issuedRaw);
  if (!testimonyId || !Number.isFinite(issuedAtMs) || issuedAtMs <= 0) {
    return { valid: false };
  }
  if (nowMs - issuedAtMs > EDIT_WINDOW_MS || issuedAtMs > nowMs + 5 * 60 * 1000) {
    return { valid: false };
  }
  const expectedSig = hmacSignature(`${testimonyId}.${issuedRaw}`);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return { valid: false };
  }
  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false };
  }
  return { valid: true, testimonyId, issuedAtMs };
}

function extractRawCookieTokens(cookieHeader: string | null): string[] {
  if (!cookieHeader) return [];
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key !== TESTIMONY_EDIT_COOKIE_NAME) continue;
    const rawValue = decodeURIComponent(pair.slice(idx + 1).trim());
    return rawValue
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export function parseVerifiedOwnedTestimonyIds(
  cookieHeader: string | null,
  nowMs = Date.now(),
): Set<string> {
  const owned = new Set<string>();
  const tokens = extractRawCookieTokens(cookieHeader);
  for (const token of tokens) {
    const verified = verifyTestimonyEditToken(token, nowMs);
    if (verified.valid) {
      owned.add(verified.testimonyId);
    }
  }
  return owned;
}

export function buildTestimonyEditSetCookieHeader(
  existingCookieHeader: string | null,
  newTestimonyId: string,
  nowMs = Date.now(),
  isSecure = false,
): string {
  const validExisting = extractRawCookieTokens(existingCookieHeader).filter((token) => {
    const check = verifyTestimonyEditToken(token, nowMs);
    return check.valid && check.testimonyId !== newTestimonyId;
  });
  const nextTokens = [signTestimonyEditToken(newTestimonyId, nowMs), ...validExisting].slice(
    0,
    MAX_COOKIE_TOKENS,
  );
  const encoded = encodeURIComponent(nextTokens.join(','));
  const maxAge = TESTIMONY_EDIT_WINDOW_HOURS * 60 * 60;
  const secureFlag = isSecure ? '; Secure' : '';
  return `${TESTIMONY_EDIT_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`;
}

export function formatCooldownRemaining(remainingMs: number): string {
  const totalSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} second${secs === 1 ? '' : 's'}`;
  if (secs === 0) return `${mins} minute${mins === 1 ? '' : 's'}`;
  return `${mins}m ${secs}s`;
}

export interface EditGuardrailInput {
  isOwner: boolean;
  isPublicAndApproved: boolean;
  submittedAt: Date;
  editsUsed: number;
  lastEditAt: Date | null;
  ipEditsLastHour: number;
  honeypotValue?: string;
  hasActualChange?: boolean;
  now?: Date;
}

export function computeTestimonyEditPolicy(input: {
  submittedAt: Date;
  editsUsed: number;
  lastEditAt: Date | null;
  now?: Date;
}): TestimonyEditPolicy {
  const nowMs = (input.now ?? new Date()).getTime();
  const windowEndMs = input.submittedAt.getTime() + EDIT_WINDOW_MS;
  const remainingEdits = Math.max(0, TESTIMONY_MAX_EDITS - input.editsUsed);

  let nextEditAvailableAt: string | null = null;
  let lockedReason: string | null = null;

  if (nowMs > windowEndMs) {
    lockedReason = `Editing closed after the ${TESTIMONY_EDIT_WINDOW_HOURS}-hour window.`;
  } else if (remainingEdits === 0) {
    lockedReason = `Edit limit reached (${TESTIMONY_MAX_EDITS}/${TESTIMONY_MAX_EDITS} edits used).`;
  } else if (input.lastEditAt) {
    const cooldownEndMs = input.lastEditAt.getTime() + EDIT_COOLDOWN_MS;
    if (nowMs < cooldownEndMs) {
      nextEditAvailableAt = new Date(cooldownEndMs).toISOString();
      lockedReason = `Cooldown active — wait ${formatCooldownRemaining(cooldownEndMs - nowMs)} before editing again.`;
    }
  }

  return {
    editsUsed: input.editsUsed,
    maxEdits: TESTIMONY_MAX_EDITS,
    remainingEdits,
    editWindowEndsAt: new Date(windowEndMs).toISOString(),
    nextEditAvailableAt,
    lockedReason,
  };
}

export function evaluateTestimonyEditGuardrails(
  input: EditGuardrailInput,
):
  | { ok: true; policyAfterEdit: TestimonyEditPolicy }
  | { ok: false; status: number; message: string } {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  if (input.honeypotValue && input.honeypotValue.trim().length > 0) {
    return { ok: false, status: 400, message: 'Unable to process edit request.' };
  }

  if (!input.isOwner) {
    return {
      ok: false,
      status: 403,
      message: 'You can only edit testimonies that you submitted from this browser session.',
    };
  }

  if (!input.isPublicAndApproved) {
    return {
      ok: false,
      status: 403,
      message: 'This testimony is currently under moderation review and cannot be edited.',
    };
  }

  const windowEndMs = input.submittedAt.getTime() + EDIT_WINDOW_MS;
  if (nowMs > windowEndMs) {
    return {
      ok: false,
      status: 403,
      message: `This testimony can no longer be edited because the ${TESTIMONY_EDIT_WINDOW_HOURS}-hour editing window has passed.`,
    };
  }

  if (input.editsUsed >= TESTIMONY_MAX_EDITS) {
    return {
      ok: false,
      status: 429,
      message: `This testimony has reached the maximum of ${TESTIMONY_MAX_EDITS} edits to prevent spam.`,
    };
  }

  if (input.lastEditAt) {
    const cooldownEndMs = input.lastEditAt.getTime() + EDIT_COOLDOWN_MS;
    if (nowMs < cooldownEndMs) {
      return {
        ok: false,
        status: 429,
        message: `Please wait ${formatCooldownRemaining(cooldownEndMs - nowMs)} before editing this testimony again.`,
      };
    }
  }

  if (input.ipEditsLastHour >= TESTIMONY_IP_MAX_EDITS_PER_HOUR) {
    return {
      ok: false,
      status: 429,
      message:
        'Too many testimony edits from your connection within the past hour. Please try again later.',
    };
  }

  if (input.hasActualChange === false) {
    return {
      ok: false,
      status: 400,
      message: 'No changes were detected. Update at least one field before saving.',
    };
  }

  return {
    ok: true,
    policyAfterEdit: computeTestimonyEditPolicy({
      submittedAt: input.submittedAt,
      editsUsed: input.editsUsed + 1,
      lastEditAt: now,
      now,
    }),
  };
}
