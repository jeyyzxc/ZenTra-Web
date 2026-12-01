import 'server-only';

import { createHmac } from 'node:crypto';
import { N8nWorkflowStatus, Prisma } from '@prisma/client';
import { requireOutboundWebhookUrl } from '@/lib/email-delivery';
import {
  extractFirstName,
  sanitizeConciergeText,
  truncateAtCompleteSentence,
} from '@/lib/chatbot/format-reply';
import { prisma } from '@/lib/prisma';
import { loadZionEmailLogoBase64 } from './receptionist-turn.adapter';
import type { ZenaPulseSummary } from '@/lib/admin/zena-types';

const OUTAGE_COOLDOWN_MS = 20_000;
let adminCircuitDegradedUntilMs = 0;

export function isAdminZenaN8nConfigured(): boolean {
  return Boolean(process.env.N8N_ADMIN_WEBHOOK_URL?.trim());
}

export function isAdminZenaCircuitDegraded(nowMs = Date.now()): boolean {
  return nowMs < adminCircuitDegradedUntilMs;
}

export function markAdminZenaDegraded(nowMs = Date.now()): void {
  adminCircuitDegradedUntilMs = nowMs + OUTAGE_COOLDOWN_MS;
}

export function markAdminZenaHealthy(): void {
  adminCircuitDegradedUntilMs = 0;
}

function signPayload(body: string, timestamp: string, secret: string) {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

function resolveWebhookUrl(): string | null {
  const raw = process.env.N8N_ADMIN_WEBHOOK_URL?.trim();
  if (!raw) return null;
  try {
    return requireOutboundWebhookUrl(raw, 'N8N_ADMIN_WEBHOOK_URL');
  } catch {
    return null;
  }
}

export function normalizeZenaRemoteMessage(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as Record<string, unknown>;
  if (candidate.aiEngine === 'fallback') return null;
  if (candidate.error || candidate.status === 'error' || candidate.success === false) return null;
  const rawMessage =
    typeof candidate.message === 'string' && candidate.message.trim()
      ? candidate.message.trim()
      : typeof candidate.output === 'string' && candidate.output.trim()
        ? candidate.output.trim()
        : typeof candidate.text === 'string' && candidate.text.trim()
          ? candidate.text.trim()
          : '';
  if (!rawMessage) return null;
  if (
    /^(?:error in workflow|workflow could not be started|no item to return|problem in node|quota exceeded|resource_exhausted|rate limit exceeded|429 too many requests|503 service unavailable|internal server error|bad gateway|gateway timeout|unexpected error)\b/i.test(
      rawMessage,
    )
  ) {
    return null;
  }
  const cleaned = sanitizeConciergeText(rawMessage, { stripLeadingGreeting: false });
  return cleaned ? truncateAtCompleteSentence(cleaned, 6500) : null;
}

export type AdminZenaTurnResult =
  | { status: 'ok'; message: string }
  | { status: 'not_configured' }
  | { status: 'degraded'; reason: string };

export async function executeN8nAdminZenaTurn(input: {
  question: string;
  sessionId: string;
  adminName: string;
  adminRole: string;
  activeModule: string;
  pulse: ZenaPulseSummary;
  compactBookings: Array<{
    reference: string;
    clientName: string;
    email: string;
    phone: string;
    eventType: string;
    packageName: string;
    eventDate: string;
    guests: number;
    approval: string;
    verification: string;
    reservation: string;
    paymentRule: string;
    total: string;
    deposit: string;
    paid: string;
    balance: string;
    paymentStatus: string;
    contractStatus: string;
    nextStep: string;
  }>;
  recentInquiries: Array<{
    reference: string;
    fullName: string;
    eventInterest: string | null;
    packageInterest: string | null;
    status: string;
  }>;
}): Promise<AdminZenaTurnResult> {
  const webhookUrl = resolveWebhookUrl();
  if (!webhookUrl) return { status: 'not_configured' };

  if (isAdminZenaCircuitDegraded()) {
    return {
      status: 'degraded',
      reason: 'Zion Admin n8n circuit cooldown active after recent upstream error.',
    };
  }

  const secret =
    process.env.N8N_ADMIN_SECRET?.trim() || process.env.N8N_WEBHOOK_SECRET?.trim() || '';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const payload = {
    schemaVersion: 'zion.admin-zena.v1',
    event: 'admin.zena.turn',
    syncMode: false,
    sentAt: new Date().toISOString(),
    sessionId: input.sessionId,
    question: input.question,
    adminName: input.adminName,
    adminFirstName: extractFirstName(input.adminName) || 'Admin',
    adminRole: input.adminRole,
    activeModule: input.activeModule,
    adminContext: {
      pulse: input.pulse,
      bookings: input.compactBookings.slice(0, 25),
      recentInquiries: input.recentInquiries.slice(0, 10),
    },
  };
  const body = JSON.stringify(payload);
  const signature = secret ? signPayload(body, timestamp, secret) : '';

  let logId: string | null = null;
  try {
    const log = await prisma.n8nWorkflowLog.create({
      data: {
        workflowName: 'zion-admin-zena',
        relatedModule: 'admin-assistant',
        relatedRecordId: input.sessionId.slice(0, 80),
        triggerSource: 'admin.zena.turn',
        requestPayload: {
          question: input.question.slice(0, 400),
          activeModule: input.activeModule,
          adminRole: input.adminRole,
        } as Prisma.InputJsonValue,
        status: N8nWorkflowStatus.PROCESSING,
        startedAt: new Date(),
      },
      select: { id: true },
    });
    logId = log.id;
  } catch {
    // Do not block live admin assistant if log write fails.
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(18_000),
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-zion-source': 'admin-backend',
        'x-zion-event': 'admin.zena.turn',
        'x-zion-timestamp': timestamp,
        ...(signature ? { 'x-zion-signature': signature } : {}),
        ...(secret ? { 'x-zion-workflow-secret': secret } : {}),
      },
      body,
    });

    if (!response.ok) {
      throw new Error(`Zion Admin n8n webhook returned HTTP ${response.status}.`);
    }

    const raw = (await response.json()) as unknown;
    const message = normalizeZenaRemoteMessage(raw);
    if (!message) {
      throw new Error('Zion Admin n8n webhook returned fallback or invalid reply payload.');
    }

    markAdminZenaHealthy();
    if (logId) {
      await prisma.n8nWorkflowLog
        .update({
          where: { id: logId },
          data: {
            status: N8nWorkflowStatus.SUCCESS,
            completedAt: new Date(),
            responsePayload: { chars: message.length } as Prisma.InputJsonValue,
          },
        })
        .catch(() => undefined);
    }

    return { status: 'ok', message };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Zion Admin n8n webhook failed.';
    markAdminZenaDegraded();
    if (logId) {
      await prisma.n8nWorkflowLog
        .update({
          where: { id: logId },
          data: {
            status: N8nWorkflowStatus.FAILED,
            completedAt: new Date(),
            errorMessage: reason,
          },
        })
        .catch(() => undefined);
    }
    return { status: 'degraded', reason };
  }
}

export async function syncAdminBookingViaN8n(input: {
  syncAction: string;
  syncCalendar: boolean;
  sendEmail: boolean;
  booking: {
    reference: string;
    clientName: string;
    email: string;
    phone: string;
    eventType: string;
    packageName: string;
    venue: string;
    startsAtIso: string;
    endsAtIso: string;
    eventDateLabel: string;
    guests: number;
    approval: string;
    verification: string;
    reservation: string;
    totalLabel: string;
    depositLabel: string;
    paidLabel: string;
    balanceLabel: string;
    paymentStatus: string;
    contractSummary: string;
    notes: string;
  };
  actorName: string;
}): Promise<{ ok: boolean; sheetSynced: boolean; calendarSynced: boolean; emailSent: boolean }> {
  const webhookUrl = resolveWebhookUrl();
  if (!webhookUrl) {
    return { ok: false, sheetSynced: false, calendarSynced: false, emailSent: false };
  }

  const logoBase64 = await loadZionEmailLogoBase64();
  const secret =
    process.env.N8N_ADMIN_SECRET?.trim() || process.env.N8N_WEBHOOK_SECRET?.trim() || '';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const firstName = extractFirstName(input.booking.clientName) || 'Valued Client';
  const payload = {
    schemaVersion: 'zion.admin-zena.v1',
    event: 'admin.zena.sync',
    syncMode: true,
    syncAction: input.syncAction,
    syncCalendar: input.syncCalendar,
    sendEmail: input.sendEmail,
    sentAt: new Date().toISOString(),
    actorName: input.actorName,
    ...(logoBase64 ? { logoBase64, logoMimeType: 'image/png' } : {}),
    bookingRecord: {
      ...input.booking,
      firstName,
      targetDate: input.booking.startsAtIso.slice(0, 10),
      calendarSummary: `${input.booking.eventType} - ${input.booking.clientName} (${input.booking.reference})`,
      calendarDescription: [
        `Booking Reference: ${input.booking.reference}`,
        `Client: ${input.booking.clientName} (${input.booking.email} | ${input.booking.phone})`,
        `Package: ${input.booking.packageName} · ${input.booking.guests} guests`,
        `Status: ${input.booking.approval} / ${input.booking.reservation}`,
        `Payment: ${input.booking.paymentStatus} (Paid ${input.booking.paidLabel} / Total ${input.booking.totalLabel})`,
        `Contract: ${input.booking.contractSummary}`,
      ].join('\n'),
      inquiryDetails: `Package: ${input.booking.packageName} | Guests: ${input.booking.guests} pax | Payment: ${input.booking.paymentStatus} (${input.booking.paidLabel}/${input.booking.totalLabel}) | Contract: ${input.booking.contractSummary}`,
      statusLabel: `${input.booking.reservation} (${input.booking.paymentStatus})`,
    },
  };
  const body = JSON.stringify(payload);
  const signature = secret ? signPayload(body, timestamp, secret) : '';

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-zion-source': 'admin-backend',
        'x-zion-event': 'admin.zena.sync',
        'x-zion-timestamp': timestamp,
        ...(signature ? { 'x-zion-signature': signature } : {}),
        ...(secret ? { 'x-zion-workflow-secret': secret } : {}),
      },
      body,
    });
    if (!response.ok) {
      return { ok: false, sheetSynced: false, calendarSynced: false, emailSent: false };
    }
    const raw = (await response.json()) as Record<string, unknown>;
    return {
      ok: raw.ok === true || raw.sheetSynced === true || raw.emailSent === true,
      sheetSynced: raw.sheetSynced === true,
      calendarSynced: raw.calendarSynced === true,
      emailSent: raw.emailSent === true,
    };
  } catch {
    return { ok: false, sheetSynced: false, calendarSynced: false, emailSent: false };
  }
}
