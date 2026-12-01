import 'server-only';

import {
  EmailStatus,
  EmailType,
  InquiryPriority,
  NotificationPriority,
  NotificationType,
  Prisma,
  RelatedModule,
  TriggerSource,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  buildUnifiedConfirmationEmailPayload,
  isN8nCircuitDegraded,
  isN8nWebhookConfigured,
  sendInquiryFinalizationPayload,
  type InquiryFinalizationPayload,
  type UnifiedConfirmationEmailInput,
} from '@/services/orchestration/receptionist-turn.adapter';

export const CONCIERGE_EMAIL_WORKFLOW_NAME = 'zion-concierge-inquiry-finalized';
export const FALLBACK_INQUIRY_SOURCE_PAGE = 'zeni_fallback_queue';
export const SYNCED_INQUIRY_SOURCE_PAGE = 'zeni_concierge_synced';
/** Retain queued inquiries in PostgreSQL for 1 full week (7 days) while n8n is down. */
export const PENDING_INQUIRY_RETENTION_DAYS = 7;
export const PENDING_INQUIRY_RETENTION_MS = PENDING_INQUIRY_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const FLUSH_THROTTLE_MS = 15_000;
const WATCHER_INTERVAL_MS = 30_000;

export type FlushPendingResult = {
  attempted: number;
  sent: number;
  remaining: number;
  expired: number;
};

type GlobalQueueState = {
  conciergeEmailFlushing?: Promise<FlushPendingResult>;
  conciergeEmailLastSweepMs?: number;
  conciergeEmailWatcher?: NodeJS.Timeout;
};

const globalQueue = globalThis as unknown as GlobalQueueState;

/**
 * Progressive retry backoff inside the 7-day outage window so inquiries keep retrying
 * smoothly for up to 1 full week without hammering an offline n8n instance.
 */
export function getRetryBackoffMs(retryCount: number): number {
  if (retryCount <= 1) return 30_000; // 30s
  if (retryCount <= 4) return 2 * 60_000; // 2 min
  if (retryCount <= 8) return 5 * 60_000; // 5 min
  if (retryCount <= 14) return 15 * 60_000; // 15 min
  return 30 * 60_000; // 30 min max across the rest of the 7-day window
}

function stripHeavyBinaryForStorage(
  payload: InquiryFinalizationPayload,
): InquiryFinalizationPayload {
  // Never store large base64 images inside PostgreSQL JSON; logo bytes are re-read cleanly on replay.
  const copy: InquiryFinalizationPayload = { ...payload };
  delete copy.logoBase64;
  delete copy.logoMimeType;
  return copy;
}

function isStoredInquiryPayload(value: unknown): value is InquiryFinalizationPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  const record = obj.inquiryRecord as Record<string, unknown> | undefined;
  return (
    obj.event === 'receptionist.inquiry.completed' &&
    typeof obj.ticketNumber === 'string' &&
    Boolean(record && typeof record.email === 'string' && typeof record.fullName === 'string')
  );
}

function stopWatcherIfRunning(): void {
  if (globalQueue.conciergeEmailWatcher) {
    clearInterval(globalQueue.conciergeEmailWatcher);
    globalQueue.conciergeEmailWatcher = undefined;
  }
}

/**
 * Starts a lightweight self-stopping background recovery watcher whenever queued
 * concierge inquiries exist, automatically syncing them to Google Sheets & email once n8n recovers.
 */
export function ensurePendingEmailRecoveryWatcher(): void {
  if (process.env.NODE_ENV === 'test' || !isN8nWebhookConfigured()) return;
  if (globalQueue.conciergeEmailWatcher) return;

  const timer = setInterval(() => {
    void flushPendingInquiryFinalizations().catch(() => undefined);
  }, WATCHER_INTERVAL_MS);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  globalQueue.conciergeEmailWatcher = timer;
}

async function upsertFallbackInquiryRecord(
  payload: InquiryFinalizationPayload,
  now: Date,
): Promise<boolean> {
  const rec = payload.inquiryRecord;
  const retentionUntilIso = new Date(now.getTime() + PENDING_INQUIRY_RETENTION_MS)
    .toISOString()
    .slice(0, 10);
  const parsedEventDate = /^\d{4}-\d{2}-\d{2}$/.test(rec.targetDate)
    ? new Date(`${rec.targetDate}T08:00:00+08:00`)
    : null;
  const summaryBody = [
    `Zeni Fallback Database Record (Pending Automatic Spreadsheet & Email Sync)`,
    `Ticket Number: ${payload.ticketNumber}`,
    `Event Type: ${rec.eventType}`,
    `Selected Package: ${rec.packageName}`,
    `Estimated Guests: ${rec.guestCount} pax`,
    `Target Event Date: ${rec.targetDateReadable || rec.targetDate}`,
    rec.venue ? `Venue Preference: ${rec.venue}` : null,
    rec.siteVisitDateReadable
      ? `Ocular Visit Requested: ${rec.siteVisitDateReadable} (${rec.siteVisitPreference === 'same_day' ? 'Same Day' : 'Scheduled Date'})`
      : null,
    `Temporary DB Retention Window: Up to ${PENDING_INQUIRY_RETENTION_DAYS} days (until ${retentionUntilIso}) while n8n is offline.`,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 3000);

  try {
    const existing = await prisma.inquiry.findUnique({
      where: { inquiryReference: payload.ticketNumber },
      select: { id: true, sourcePage: true },
    });

    if (existing) {
      await prisma.inquiry.update({
        where: { id: existing.id },
        data: {
          fullName: rec.fullName.slice(0, 180),
          phoneNumber: rec.phone.slice(0, 40),
          email: rec.email.slice(0, 255),
          eventInterest: rec.eventType.slice(0, 180),
          packageInterest: rec.packageName.slice(0, 255),
          requestedEventDate: parsedEventDate,
          message: summaryBody,
          ...(existing.sourcePage === SYNCED_INQUIRY_SOURCE_PAGE
            ? {}
            : { sourcePage: FALLBACK_INQUIRY_SOURCE_PAGE }),
        },
      });
      return true;
    }

    await prisma.$transaction(async (tx) => {
      const created = await tx.inquiry.create({
        data: {
          inquiryReference: payload.ticketNumber.slice(0, 80),
          fullName: rec.fullName.slice(0, 180),
          phoneNumber: rec.phone.slice(0, 40),
          email: rec.email.slice(0, 255),
          message: summaryBody,
          eventInterest: rec.eventType.slice(0, 180),
          packageInterest: rec.packageName.slice(0, 255),
          requestedEventDate: parsedEventDate,
          sourcePage: FALLBACK_INQUIRY_SOURCE_PAGE,
          priority: InquiryPriority.HIGH,
        },
        select: { id: true },
      });

      await tx.inquiryActivity.create({
        data: {
          inquiryId: created.id,
          action: 'fallback_inquiry_stored',
          description: `Inquiry ${payload.ticketNumber} stored temporarily in PostgreSQL (7-day retention) while n8n is offline; queued for automatic Google Sheets & email sync.`,
          performedBy: rec.fullName.slice(0, 180),
        },
      });

      await tx.notification.create({
        data: {
          title: 'Zeni Inquiry Saved in Temporary DB Backup',
          message: `${rec.fullName} submitted inquiry ${payload.ticketNumber} (${rec.eventType} · ${rec.packageName}) while n8n was offline. Auto-sync to Google Sheets & email is queued for up to ${PENDING_INQUIRY_RETENTION_DAYS} days.`,
          type: NotificationType.INQUIRY,
          priority: NotificationPriority.HIGH,
          relatedModule: 'inquiries',
          relatedRecordId: created.id,
          source: FALLBACK_INQUIRY_SOURCE_PAGE,
        },
      });
    });

    return true;
  } catch {
    return false;
  }
}

async function markFallbackInquirySyncedToSpreadsheet(
  ticketNumber: string,
  syncedAt: Date,
): Promise<void> {
  try {
    const existing = await prisma.inquiry.findUnique({
      where: { inquiryReference: ticketNumber },
      select: { id: true, sourcePage: true },
    });
    if (!existing) return;

    await prisma.$transaction(async (tx) => {
      if (existing.sourcePage === FALLBACK_INQUIRY_SOURCE_PAGE) {
        await tx.inquiry.update({
          where: { id: existing.id },
          data: { sourcePage: SYNCED_INQUIRY_SOURCE_PAGE },
        });
      }
      await tx.inquiryActivity.create({
        data: {
          inquiryId: existing.id,
          action: 'synced_to_spreadsheet',
          description: `Automatically synced inquiry ${ticketNumber} to Google Sheets spreadsheet and dispatched confirmation email after n8n recovered (${syncedAt.toISOString()}).`,
          performedBy: 'zeni_auto_recovery',
        },
      });
    });
  } catch {
    // Non-fatal metadata update; EmailLog is already marked SENT.
  }
}

function buildEmailLogSubject(payload: InquiryFinalizationPayload): string {
  const kind = payload.inquiryRecord.submissionKind ?? 'inquiry';
  if (kind === 'booking') {
    return `Zion Events Place — Official Event Booking & Downpayment Summary (${payload.ticketNumber})`;
  }
  if (kind === 'ocular_visit') {
    return `Zion Events Place — Official Ocular Visit Confirmation (${payload.ticketNumber})`;
  }
  return `Zion Events Place — Official Event Inquiry Summary (${payload.ticketNumber})`;
}

/**
 * Persists a complete client inquiry in PostgreSQL (`Inquiry` + `EmailLog` outbox) for up to
 * 1 week (7 days) while n8n is unavailable, then automatically syncs to Google Sheets and
 * sends the confirmation email once n8n recovers — with zero duplicate sends.
 */
export async function enqueuePendingInquiryFinalization(
  payload: InquiryFinalizationPayload,
  reason = 'Automation service temporarily unavailable; stored in database for up to 7 days pending auto-sync.',
  now = new Date(),
  options: { skipInquiryUpsert?: boolean } = {},
): Promise<{ queued: boolean; savedToDatabase: boolean; logId?: string }> {
  const storablePayload = stripHeavyBinaryForStorage(payload);
  const subject = buildEmailLogSubject(storablePayload);
  const savedToDatabase = options.skipInquiryUpsert
    ? true
    : await upsertFallbackInquiryRecord(storablePayload, now);

  try {
    const existing = await prisma.emailLog.findFirst({
      where: {
        workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
        relatedRecordId: storablePayload.ticketNumber,
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true },
    });

    let logId: string;
    if (
      existing &&
      existing.status !== EmailStatus.SENT &&
      existing.status !== EmailStatus.DELIVERED
    ) {
      const updated = await prisma.emailLog.update({
        where: { id: existing.id },
        data: {
          recipientEmail: storablePayload.inquiryRecord.email,
          recipientName: storablePayload.inquiryRecord.fullName,
          subject,
          status: EmailStatus.QUEUED,
          errorMessage: reason.slice(0, 500),
          failureReason: 'AUTOMATION_OUTAGE_QUEUED',
          payloadSummary: storablePayload as unknown as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
      logId = updated.id;
    } else {
      const created = await prisma.emailLog.create({
        data: {
          recipientEmail: storablePayload.inquiryRecord.email,
          recipientName: storablePayload.inquiryRecord.fullName,
          emailType: EmailType.INQUIRY_REPLY,
          relatedModule: RelatedModule.INQUIRY,
          relatedRecordId: storablePayload.ticketNumber,
          subject,
          triggerSource: TriggerSource.N8N_WORKFLOW,
          workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
          status: EmailStatus.QUEUED,
          errorMessage: reason.slice(0, 500),
          failureReason: 'AUTOMATION_OUTAGE_QUEUED',
          emailPreview:
            `${storablePayload.inquiryRecord.eventType} · ${storablePayload.inquiryRecord.packageName} · ${storablePayload.inquiryRecord.targetDateReadable}`.slice(
              0,
              240,
            ),
          payloadSummary: storablePayload as unknown as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
      logId = created.id;
    }

    ensurePendingEmailRecoveryWatcher();
    return { queued: true, savedToDatabase, logId };
  } catch {
    return { queued: false, savedToDatabase };
  }
}

/**
 * Replays queued concierge inquiries through n8n (Google Sheets + confirmation email) across
 * the 7-day temporary DB retention window. Expires unsynced records older than 7 days, stops
 * early if n8n is still down, and stops the watcher once the queue is empty.
 */
export async function flushPendingInquiryFinalizations(
  options: {
    sender?: (
      payload: InquiryFinalizationPayload,
    ) => Promise<{ savedToSheet: boolean; emailSent: boolean; errorMessage?: string }>;
    limit?: number;
    now?: Date;
    ignoreBackoff?: boolean;
  } = {},
): Promise<FlushPendingResult> {
  const useDefaultSender = !options.sender;
  if (useDefaultSender && !isN8nWebhookConfigured()) {
    return { attempted: 0, sent: 0, remaining: 0, expired: 0 };
  }

  if (globalQueue.conciergeEmailFlushing) {
    return globalQueue.conciergeEmailFlushing;
  }

  const run = async (): Promise<FlushPendingResult> => {
    const sender = options.sender ?? sendInquiryFinalizationPayload;
    const limit = Math.min(Math.max(options.limit ?? 5, 1), 20);
    const now = options.now ?? new Date();
    const cutoffDate = new Date(now.getTime() - PENDING_INQUIRY_RETENTION_MS);
    const ignoreBackoff = options.ignoreBackoff ?? Boolean(options.sender);
    let attempted = 0;
    let sent = 0;
    let expired = 0;

    try {
      // 1. Retire temporary fallback queue entries older than the 7-day (1-week) retention window.
      const staleRows = await prisma.emailLog.findMany({
        where: {
          workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
          status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
          createdAt: { lt: cutoffDate },
        },
        select: { id: true, relatedRecordId: true },
      });

      if (staleRows.length > 0) {
        const staleIds = staleRows.map((row) => row.id);
        await prisma.emailLog
          .updateMany({
            where: { id: { in: staleIds } },
            data: {
              status: EmailStatus.NOT_SENT,
              failureReason: 'RETENTION_WINDOW_EXPIRED_7D',
              errorMessage: `Exceeded the ${PENDING_INQUIRY_RETENTION_DAYS}-day temporary database retention window while automation remained offline.`,
            },
          })
          .catch(() => undefined);
        expired = staleRows.length;

        for (const row of staleRows) {
          if (!row.relatedRecordId) continue;
          const inq = await prisma.inquiry
            .findUnique({
              where: { inquiryReference: row.relatedRecordId },
              select: { id: true },
            })
            .catch(() => null);
          if (inq) {
            await prisma.inquiryActivity
              .create({
                data: {
                  inquiryId: inq.id,
                  action: 'fallback_retention_expired',
                  description: `Auto-sync retry window ended after ${PENDING_INQUIRY_RETENTION_DAYS} days while n8n remained offline. Record remains safely viewable in admin inquiries.`,
                  performedBy: 'zeni_auto_recovery',
                },
              })
              .catch(() => undefined);
          }
        }
      }

      // 2. Fetch active queued inquiries still inside the 7-day temporary retention window.
      const pendingRows = await prisma.emailLog.findMany({
        where: {
          workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
          status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
          createdAt: { gte: cutoffDate },
        },
        orderBy: { createdAt: 'asc' },
        take: limit,
        select: {
          id: true,
          payloadSummary: true,
          retryCount: true,
          lastAttemptAt: true,
        },
      });

      if (pendingRows.length === 0) {
        stopWatcherIfRunning();
        return { attempted: 0, sent: 0, remaining: 0, expired };
      }

      for (const row of pendingRows) {
        if (!ignoreBackoff && row.lastAttemptAt) {
          const waitMs = getRetryBackoffMs(row.retryCount);
          if (now.getTime() - row.lastAttemptAt.getTime() < waitMs) {
            continue;
          }
        }

        if (!isStoredInquiryPayload(row.payloadSummary)) {
          await prisma.emailLog
            .update({
              where: { id: row.id },
              data: {
                status: EmailStatus.NOT_SENT,
                failureReason: 'INVALID_QUEUED_PAYLOAD',
                errorMessage: 'Queued concierge inquiry payload was incomplete.',
              },
            })
            .catch(() => undefined);
          continue;
        }

        // Atomic claim prevents duplicate spreadsheet writes or emails across concurrent workers.
        const claimed = await prisma.emailLog.updateMany({
          where: {
            id: row.id,
            status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
          },
          data: {
            status: EmailStatus.PENDING,
            retryCount: { increment: 1 },
            lastAttemptAt: now,
          },
        });
        if (claimed.count !== 1) continue;

        attempted += 1;
        const delivery = await sender(row.payloadSummary);
        const fullySynced = delivery.savedToSheet && delivery.emailSent;

        if (fullySynced) {
          sent += 1;
          await prisma.emailLog
            .update({
              where: { id: row.id },
              data: {
                status: EmailStatus.SENT,
                sentAt: now,
                errorMessage: null,
                failureReason: null,
              },
            })
            .catch(() => undefined);
          await markFallbackInquirySyncedToSpreadsheet(row.payloadSummary.ticketNumber, now);
        } else {
          await prisma.emailLog
            .update({
              where: { id: row.id },
              data: {
                status: EmailStatus.QUEUED,
                failedAt: now,
                failureReason: 'AUTOMATION_RETRY_PENDING',
                errorMessage: (
                  delivery.errorMessage ||
                  'Automation still unavailable; retained in database for automatic retry.'
                ).slice(0, 500),
              },
            })
            .catch(() => undefined);
          // Automation is still degraded; stop sweeping remaining rows until next probe.
          break;
        }
      }

      const remaining = await prisma.emailLog.count({
        where: {
          workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
          status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
          createdAt: { gte: cutoffDate },
        },
      });

      if (remaining === 0) {
        stopWatcherIfRunning();
      } else {
        ensurePendingEmailRecoveryWatcher();
      }

      return { attempted, sent, remaining, expired };
    } catch {
      return { attempted, sent, remaining: 0, expired };
    }
  };

  globalQueue.conciergeEmailFlushing = run().finally(() => {
    globalQueue.conciergeEmailFlushing = undefined;
  });

  return globalQueue.conciergeEmailFlushing;
}

/**
 * Throttled non-blocking trigger called whenever automation succeeds or public
 * chatbot/health routes receive traffic so queued inquiries sync to Google Sheets & email
 * automatically upon recovery.
 */
export function triggerPendingInquiryFlushIfDue(force = false): void {
  if (process.env.NODE_ENV === 'test' || !isN8nWebhookConfigured()) return;
  const now = Date.now();
  const last = globalQueue.conciergeEmailLastSweepMs ?? 0;
  if (!force && now - last < FLUSH_THROTTLE_MS) return;
  globalQueue.conciergeEmailLastSweepMs = now;
  void flushPendingInquiryFinalizations({ ignoreBackoff: force }).catch(() => undefined);
}

/**
 * Automatically dispatches Zeni's branded email summary (with inline circular Zion logo,
 * Zion pinpoint map link, and Next Steps recap) via live Zion Concierge n8n for Booked
 * Events, Ocular Visits, and Event Inquiries. Falls back cleanly to the 7-day PostgreSQL
 * auto-recovery outbox whenever automation is temporarily unavailable.
 */
export async function dispatchZeniConfirmationEmail(
  input: UnifiedConfirmationEmailInput,
  options: { skipInquiryUpsert?: boolean } = {},
): Promise<{
  savedToSheet: boolean;
  emailSent: boolean;
  emailQueued: boolean;
  errorMessage?: string;
}> {
  if (process.env.NODE_ENV === 'test' && !isN8nWebhookConfigured()) {
    return { savedToSheet: false, emailSent: false, emailQueued: false };
  }

  const payload = await buildUnifiedConfirmationEmailPayload(input);

  if (!isN8nWebhookConfigured()) {
    const queued = await enqueuePendingInquiryFinalization(
      payload,
      'Zeni email webhook URL is not configured; stored in database pending configuration.',
      new Date(),
      { skipInquiryUpsert: options.skipInquiryUpsert },
    );
    return {
      savedToSheet: false,
      emailSent: false,
      emailQueued: queued.queued,
      errorMessage: 'Email automation webhook is not configured.',
    };
  }

  if (isN8nCircuitDegraded()) {
    const queued = await enqueuePendingInquiryFinalization(
      payload,
      'Zeni email automation is temporarily offline; queued for automatic delivery once reconnected.',
      new Date(),
      { skipInquiryUpsert: options.skipInquiryUpsert },
    );
    return {
      savedToSheet: false,
      emailSent: false,
      emailQueued: queued.queued,
      errorMessage: 'Zeni automation is temporarily degraded; queued for automatic retry.',
    };
  }

  const delivery = await sendInquiryFinalizationPayload(payload);
  if (delivery.emailSent && delivery.savedToSheet) {
    triggerPendingInquiryFlushIfDue(true);
    return { savedToSheet: true, emailSent: true, emailQueued: false };
  }

  const queued = await enqueuePendingInquiryFinalization(
    payload,
    delivery.errorMessage || 'Zeni email confirmation queued for automatic retry.',
    new Date(),
    { skipInquiryUpsert: options.skipInquiryUpsert },
  );
  return {
    savedToSheet: delivery.savedToSheet,
    emailSent: delivery.emailSent,
    emailQueued: queued.queued,
    errorMessage: delivery.errorMessage,
  };
}
