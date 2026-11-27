import 'server-only';

import { EmailStatus, EmailType, Prisma, RelatedModule, TriggerSource } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  isN8nWebhookConfigured,
  sendInquiryFinalizationPayload,
  type InquiryFinalizationPayload,
} from '@/services/orchestration/receptionist-turn.adapter';

export const CONCIERGE_EMAIL_WORKFLOW_NAME = 'zion-concierge-inquiry-finalized';
const MAX_RETRY_ATTEMPTS = 30;
const FLUSH_THROTTLE_MS = 15_000;
const WATCHER_INTERVAL_MS = 30_000;

type GlobalQueueState = {
  conciergeEmailFlushing?: Promise<{ attempted: number; sent: number; remaining: number }>;
  conciergeEmailLastSweepMs?: number;
  conciergeEmailWatcher?: NodeJS.Timeout;
};

const globalQueue = globalThis as unknown as GlobalQueueState;

function stripHeavyBinaryForStorage(
  payload: InquiryFinalizationPayload,
): InquiryFinalizationPayload {
  // Never store large base64 images inside PostgreSQL EmailLog JSON; logo bytes are re-read cleanly on replay.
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
 * concierge emails exist, automatically flushing them as soon as n8n recovers.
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

/**
 * Persists a complete client inquiry in PostgreSQL EmailLog so that when n8n / SMTP
 * recovers from an outage, Zeni automatically dispatches the confirmation email
 * (and Google Sheets upsert) with zero duplicate sends.
 */
export async function enqueuePendingInquiryFinalization(
  payload: InquiryFinalizationPayload,
  reason = 'Automation service temporarily unavailable; queued for automatic delivery.',
): Promise<{ queued: boolean; logId?: string }> {
  const storablePayload = stripHeavyBinaryForStorage(payload);
  const subject = `Zion Events Place — Official Event Inquiry Summary (${storablePayload.ticketNumber})`;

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
    return { queued: true, logId };
  } catch {
    return { queued: false };
  }
}

/**
 * Replays queued concierge confirmation emails through n8n atomically.
 * Stops early if n8n is still unavailable and stops the background watcher once empty.
 */
export async function flushPendingInquiryFinalizations(
  options: {
    sender?: (
      payload: InquiryFinalizationPayload,
    ) => Promise<{ savedToSheet: boolean; emailSent: boolean; errorMessage?: string }>;
    limit?: number;
  } = {},
): Promise<{ attempted: number; sent: number; remaining: number }> {
  const useDefaultSender = !options.sender;
  if (useDefaultSender && !isN8nWebhookConfigured()) {
    return { attempted: 0, sent: 0, remaining: 0 };
  }

  if (globalQueue.conciergeEmailFlushing) {
    return globalQueue.conciergeEmailFlushing;
  }

  const run = async (): Promise<{ attempted: number; sent: number; remaining: number }> => {
    const sender = options.sender ?? sendInquiryFinalizationPayload;
    const limit = Math.min(Math.max(options.limit ?? 5, 1), 20);
    let attempted = 0;
    let sent = 0;

    try {
      const pendingRows = await prisma.emailLog.findMany({
        where: {
          workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
          status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
          retryCount: { lt: MAX_RETRY_ATTEMPTS },
        },
        orderBy: { createdAt: 'asc' },
        take: limit,
        select: {
          id: true,
          payloadSummary: true,
          retryCount: true,
        },
      });

      if (pendingRows.length === 0) {
        stopWatcherIfRunning();
        return { attempted: 0, sent: 0, remaining: 0 };
      }

      for (const row of pendingRows) {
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

        // Atomic claim prevents duplicate sends across concurrent requests or workers.
        const claimed = await prisma.emailLog.updateMany({
          where: {
            id: row.id,
            status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
          },
          data: {
            status: EmailStatus.PENDING,
            retryCount: { increment: 1 },
            lastAttemptAt: new Date(),
          },
        });
        if (claimed.count !== 1) continue;

        attempted += 1;
        const delivery = await sender(row.payloadSummary);

        if (delivery.emailSent) {
          sent += 1;
          await prisma.emailLog
            .update({
              where: { id: row.id },
              data: {
                status: EmailStatus.SENT,
                sentAt: new Date(),
                errorMessage: null,
                failureReason: null,
              },
            })
            .catch(() => undefined);
        } else {
          await prisma.emailLog
            .update({
              where: { id: row.id },
              data: {
                status:
                  row.retryCount + 1 >= MAX_RETRY_ATTEMPTS
                    ? EmailStatus.FAILED
                    : EmailStatus.QUEUED,
                failedAt: new Date(),
                failureReason: 'AUTOMATION_RETRY_PENDING',
                errorMessage: (
                  delivery.errorMessage || 'Automation still unavailable; will retry automatically.'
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
          retryCount: { lt: MAX_RETRY_ATTEMPTS },
        },
      });

      if (remaining === 0) {
        stopWatcherIfRunning();
      } else {
        ensurePendingEmailRecoveryWatcher();
      }

      return { attempted, sent, remaining };
    } catch {
      return { attempted, sent, remaining: 0 };
    }
  };

  globalQueue.conciergeEmailFlushing = run().finally(() => {
    globalQueue.conciergeEmailFlushing = undefined;
  });

  return globalQueue.conciergeEmailFlushing;
}

/**
 * Throttled non-blocking trigger called whenever automation succeeds or public
 * chatbot/health routes receive traffic so queued emails send automatically upon recovery.
 */
export function triggerPendingInquiryFlushIfDue(force = false): void {
  if (process.env.NODE_ENV === 'test' || !isN8nWebhookConfigured()) return;
  const now = Date.now();
  const last = globalQueue.conciergeEmailLastSweepMs ?? 0;
  if (!force && now - last < FLUSH_THROTTLE_MS) return;
  globalQueue.conciergeEmailLastSweepMs = now;
  void flushPendingInquiryFinalizations().catch(() => undefined);
}
