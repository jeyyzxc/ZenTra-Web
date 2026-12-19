import 'server-only';

import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { N8nWorkflowStatus, Prisma } from '@prisma/client';
import { requireOutboundWebhookUrl } from '@/lib/email-delivery';
import {
  conversationSummary,
  formatConciergeTicketNumber,
  hasInquiryDetails,
  type ReceptionistConversation,
} from '@/lib/chatbot/conversation';
import {
  buildBookingAutoFillHref,
  buildMonthlyCalendarStatusReply,
  evaluateConciergeDate,
  findClosestAvailableDates,
  formatReadableIsoDate,
  isOcularVisitRequest,
} from '@/lib/chatbot/concierge-enhancements';
import {
  classifyReplyVerbosity,
  detectConversationTone,
  extractFirstName,
  sanitizeConciergeText,
  truncateAtCompleteSentence,
} from '@/lib/chatbot/format-reply';
import {
  isInquiryComplete,
  normalizeConciergeEventType,
  normalizeConciergePackage,
} from '@/lib/chatbot/inquiry-flow';
import {
  extractMentionedPackages,
  isInternalPackageComparisonQuery,
} from '@/lib/chatbot/package-comparison';
import type { ReceptionistCommand } from '@/lib/chatbot/receptionist';
import type { ChatReply, ChatSource, ReceptionistAction } from '@/lib/chatbot/types';
import { BRAND } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { loadLiveZionCalendarSetsSafe } from '@/services/public-calendar';
import { readOrchestrationSettings } from './developer-settings';

const ALLOWED_REPLY_KINDS = new Set<ChatReply['kind']>([
  'greeting',
  'discovery',
  'answer',
  'objection',
  'booking',
  'escalation',
  'scope',
  'handoff',
]);

const ALLOWED_ACTION_TYPES = new Set<ReceptionistAction['type']>([
  'select_package',
  'confirm_change',
  'decline',
  'accept_terms',
  'confirm_handoff',
  'start_booking',
  'start_direct_booking',
  'submit_direct_booking',
  'check_availability',
  'request_human',
  'confirm_escalation',
  'resume',
  'start_inquiry',
  'start_inquiry_with_site_visit',
  'submit_inquiry_profile',
  'submit_complete_inquiry',
  'select_event_type',
  'select_inquiry_package',
  'compare_packages',
  'select_guests',
  'select_event_date',
  'previous_inquiry_step',
  'restart_inquiry',
  'start_site_visit',
  'submit_site_visit',
  'site_visit_decision',
  'site_visit_timing',
  'select_site_visit_date',
  'edit_inquiry_details',
  'update_inquiry_inline',
  'show_calendar',
]);

export type N8nTurnExecutionResult =
  | { status: 'ok'; reply: ChatReply }
  | { status: 'not_configured' }
  | { status: 'degraded'; reason: string };

export type ZeniConfirmationKind = 'booking' | 'ocular_visit' | 'inquiry';

export interface InquiryFinalizationPayload {
  schemaVersion: 'zion.receptionist-turn.v1';
  event: 'receptionist.inquiry.completed';
  sentAt: string;
  conversationId: string;
  turnId: string;
  conversationTurn: number;
  alreadyGreeted: boolean;
  clientFirstName: string;
  ticketNumber: string;
  inquiryComplete: true;
  logoUrl: string;
  logoBase64?: string;
  logoMimeType?: string;
  bookingAutoFillUrl: string;
  mapsUrl?: string;
  inquiryRecord: {
    submissionKind?: ZeniConfirmationKind;
    ticketNumber: string;
    conversationId: string;
    fullName: string;
    firstName: string;
    email: string;
    phone: string;
    facebookAccount?: string;
    eventType: string;
    eventTheme?: string;
    packageName: string;
    targetDate: string;
    targetDateReadable: string;
    venue: string;
    guestCount: number;
    inquiryDetails: string;
    status: string;
    notes: string;
    sourceLabel?: string;
    statusLabel?: string;
    estimatedTotalLabel?: string;
    downpaymentLabel?: string;
    remainingBalanceLabel?: string;
    paymentChannel?: string;
    paymentModeLabel?: string;
    paymentSenderName?: string;
    paymentReferenceNumber?: string;
    proofFileName?: string;
    siteVisitStatus?: string;
    siteVisitPreference?: string;
    siteVisitDate?: string;
    siteVisitDateReadable?: string;
    siteVisitTimeSlot?: string;
    visitorPhotoFileName?: string;
    visitorPhotoUrl?: string;
  };
}

export interface UnifiedConfirmationEmailInput {
  submissionKind: ZeniConfirmationKind;
  referenceNumber: string;
  conversationId?: string;
  turnId?: string;
  fullName: string;
  email: string;
  phone: string;
  facebookAccount?: string;
  eventType?: string;
  eventTheme?: string;
  packageName?: string;
  guestCount?: number;
  targetDateIso?: string;
  targetDateReadable?: string;
  venue?: string;
  estimatedTotalLabel?: string;
  downpaymentLabel?: string;
  remainingBalanceLabel?: string;
  paymentChannel?: string;
  paymentModeLabel?: string;
  paymentSenderName?: string;
  paymentReferenceNumber?: string;
  proofFileName?: string;
  siteVisitDateIso?: string;
  siteVisitDateReadable?: string;
  siteVisitTimeSlot?: string;
  visitorPhotoFileName?: string;
  visitorPhotoUrl?: string;
  notes?: string;
  sourceLabel?: string;
}

// Short cooldown circuit breaker so clients do not sit through repeated 18s timeouts
// while n8n / Gemini is down, while still probing quickly to detect automatic recovery.
const OUTAGE_COOLDOWN_MS = 20_000;
let circuitDegradedUntilMs = 0;
let cachedLogoBase64: string | null | undefined;

export function isN8nWebhookConfigured(): boolean {
  return Boolean(process.env.N8N_RECEPTIONIST_WEBHOOK_URL?.trim());
}

export function isN8nCircuitDegraded(nowMs = Date.now()): boolean {
  return nowMs < circuitDegradedUntilMs;
}

export function markN8nDegraded(nowMs = Date.now()): void {
  circuitDegradedUntilMs = nowMs + OUTAGE_COOLDOWN_MS;
}

export function markN8nHealthy(): void {
  circuitDegradedUntilMs = 0;
}

function signTurnPayload(body: string, timestamp: string, secret: string) {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

function resolvePublicAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3001').replace(/\/+$/, '');
}

/**
 * Loads Zion Events Place's logo as an optimized PNG base64 string for reliable inline
 * email CID embedding regardless of whether n8n can reach localhost.
 */
export async function loadZionEmailLogoBase64(): Promise<string | undefined> {
  if (cachedLogoBase64 !== undefined) {
    return cachedLogoBase64 ?? undefined;
  }

  try {
    const logoPath = path.join(process.cwd(), 'public', 'images', 'brand', 'logo.png');
    const rawBuffer = await readFile(logoPath);
    try {
      const sharpMod = (await import('sharp')) as {
        default?: (input: Buffer) => {
          resize: (
            width: number,
            height: number,
            options: {
              fit: 'contain';
              background: { r: number; g: number; b: number; alpha: number };
            },
          ) => {
            png: (opts: { compressionLevel: number; palette: boolean }) => {
              toBuffer: () => Promise<Buffer>;
            };
          };
        };
      };
      if (typeof sharpMod.default === 'function') {
        const resized = await sharpMod
          .default(rawBuffer)
          .resize(192, 192, {
            fit: 'contain',
            background: { r: 255, g: 251, b: 233, alpha: 0 },
          })
          .png({ compressionLevel: 9, palette: true })
          .toBuffer();
        cachedLogoBase64 = resized.toString('base64');
        return cachedLogoBase64;
      }
    } catch {
      // Use the original PNG bytes cleanly if sharp native bindings are unavailable.
    }
    cachedLogoBase64 = rawBuffer.toString('base64');
    return cachedLogoBase64;
  } catch {
    cachedLogoBase64 = null;
    return undefined;
  }
}

function normalizeRemoteReply(
  raw: unknown,
  state: ReceptionistConversation,
  sources: ChatSource[],
): ChatReply | null {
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
  // Reject raw n8n or LLM infrastructure error messages so fallback activates immediately.
  if (
    /^(?:error in workflow|workflow could not be started|no item to return|problem in node|quota exceeded|resource_exhausted|rate limit exceeded|429 too many requests|503 service unavailable|internal server error|bad gateway|gateway timeout|unexpected error)\b/i.test(
      rawMessage,
    )
  ) {
    return null;
  }

  const isGreetingReply = candidate.kind === 'greeting';
  const cleanedMessage = sanitizeConciergeText(rawMessage, {
    stripLeadingGreeting: state.turn > 1 && !isGreetingReply,
  });
  if (!cleanedMessage) return null;

  const mentionsTeamHandoff =
    /\b(contact the zion team|message us|contact page|reach our coordinators|zioneventsplace@gmail\.com)\b/i.test(
      cleanedMessage,
    );

  const kind: ChatReply['kind'] =
    typeof candidate.kind === 'string' &&
    ALLOWED_REPLY_KINDS.has(candidate.kind as ChatReply['kind'])
      ? (candidate.kind as ChatReply['kind'])
      : mentionsTeamHandoff
        ? 'handoff'
        : 'answer';

  const matchedSources: ChatReply['sources'] = [];
  if (Array.isArray(candidate.sources)) {
    for (const item of candidate.sources.slice(0, 3)) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const matched = sources.find(
        (source) =>
          (typeof entry.id === 'string' && source.id === entry.id) ||
          (typeof entry.title === 'string' &&
            typeof entry.href === 'string' &&
            source.title === entry.title &&
            source.href === entry.href),
      );
      if (matched) {
        matchedSources.push({
          title: matched.title,
          href: matched.href,
          excerpt: matched.text.slice(0, 3500),
        });
      }
    }
  }

  const suggestions = Array.isArray(candidate.suggestions)
    ? candidate.suggestions
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 80))
        .slice(0, 5)
    : [];

  const actions: ReceptionistAction[] = [];
  if (Array.isArray(candidate.actions)) {
    for (const item of candidate.actions.slice(0, 4)) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (
        typeof entry.type === 'string' &&
        ALLOWED_ACTION_TYPES.has(entry.type as ReceptionistAction['type']) &&
        typeof entry.label === 'string' &&
        entry.label.trim().length > 0
      ) {
        actions.push({
          type: entry.type as ReceptionistAction['type'],
          label: entry.label.trim().slice(0, 80),
          ...(typeof entry.value === 'string' && entry.value.trim()
            ? { value: entry.value.trim().slice(0, 160) }
            : {}),
        });
      }
    }
  }

  return {
    kind,
    message: truncateAtCompleteSentence(cleanedMessage, 6500),
    sources: matchedSources,
    suggestions,
    actions,
    context: conversationSummary(state),
  };
}

export async function executeN8nReceptionistTurn(input: {
  state: ReceptionistConversation;
  command: ReceptionistCommand;
  sources: ChatSource[];
}): Promise<N8nTurnExecutionResult> {
  const rawWebhookUrl = process.env.N8N_RECEPTIONIST_WEBHOOK_URL?.trim();
  if (!rawWebhookUrl) return { status: 'not_configured' };

  let webhookUrl: string;
  try {
    webhookUrl = requireOutboundWebhookUrl(rawWebhookUrl, 'N8N_RECEPTIONIST_WEBHOOK_URL');
  } catch {
    return { status: 'not_configured' };
  }

  if (isN8nCircuitDegraded()) {
    return {
      status: 'degraded',
      reason: 'Automation circuit cooldown active after recent upstream error.',
    };
  }

  // Keep live chat turns responsive well below the 50s client timeout so stalled
  // upstream model retries fall back promptly to Zeni's verified backup brain.
  let timeoutMs = 18000;
  try {
    const orchestration = await readOrchestrationSettings();
    timeoutMs = Math.min(Math.max(orchestration.value.timeoutMs, 5000), 22000);
  } catch {
    // Use 18s AI workflow timeout if developer configuration table is not installed.
  }

  const secret =
    process.env.N8N_RECEPTIONIST_SECRET?.trim() || process.env.N8N_WEBHOOK_SECRET?.trim() || '';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const summary = conversationSummary(input.state);
  const ticketNumber = summary.ticketNumber ?? formatConciergeTicketNumber(input.state.id);
  const primaryDate = input.state.booking.dates[0] || '';
  const liveCalendar = await loadLiveZionCalendarSetsSafe();
  const dateEvaluation = primaryDate
    ? {
        ...evaluateConciergeDate(
          primaryDate,
          liveCalendar.bookedDates,
          liveCalendar.activeInquiryDates,
          liveCalendar.unavailableDates,
        ),
        closestAlternatives: findClosestAvailableDates(
          primaryDate,
          3,
          liveCalendar.bookedDates,
          liveCalendar.activeInquiryDates,
          liveCalendar.unavailableDates,
        ),
      }
    : null;
  const monthlyCalendarPreview = buildMonthlyCalendarStatusReply(
    input.state,
    input.command.question,
    new Date(),
    liveCalendar.bookedDates,
    liveCalendar.activeInquiryDates,
    liveCalendar.unavailableDates,
  ).message;

  const qLower = input.command.question.toLowerCase();
  const qTokens = (qLower.match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2);
  const pinnedIds = new Set(['about-us-story', 'visits', 'contact', 'client-testimonials']);
  const rankedSources = input.sources
    .map((source) => {
      const titleHay = `${source.title} ${source.keywords.join(' ')}`.toLowerCase();
      const bodyHay = source.text.toLowerCase();
      let score = pinnedIds.has(source.id) ? 1 : 0;
      for (const token of qTokens) {
        if (titleHay.includes(token)) score += 4;
        else if (bodyHay.includes(token)) score += 1;
      }
      return { source, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ source }) => ({
      id: source.id,
      kind: source.kind,
      title: source.title,
      href: source.href,
      text: source.text.slice(0, 900),
      keywords: source.keywords.slice(0, 8),
    }));

  const appBaseUrl = resolvePublicAppBaseUrl();
  const clientFirstName = extractFirstName(input.state.client.name);
  const isComparison = isInternalPackageComparisonQuery(input.command.question);
  const mentionedPackages = isComparison
    ? extractMentionedPackages(input.command.question, input.state.booking.eventType).map(
        (pkg) => pkg.name,
      )
    : [];

  const payload = {
    schemaVersion: 'zion.receptionist-turn.v1',
    event: 'receptionist.turn',
    sentAt: new Date().toISOString(),
    conversationId: input.state.id,
    turnId: input.command.turnId,
    conversationTurn: input.state.turn,
    alreadyGreeted: input.state.turn > 1,
    clientFirstName,
    stateRevision: input.state.revision,
    question: input.command.question,
    action: input.command.action ?? null,
    ticketNumber,
    hasInquiryDetails: hasInquiryDetails(input.state),
    // Normal chat turns never trigger automatic spreadsheet/email finalization.
    inquiryComplete: false,
    responseStyleHint: classifyReplyVerbosity(input.command.question),
    toneSignal: detectConversationTone(input.command.question),
    activeInquiryStep: input.state.flags.inquiryStep ?? null,
    activeBookingStep: input.state.flags.directBookingStep ?? null,
    comparisonRequest: isComparison
      ? {
          isCustomSubset: mentionedPackages.length >= 2,
          requestedPackages: mentionedPackages,
          eventType: input.state.booking.eventType || null,
          guestCount: input.state.booking.guests ?? null,
        }
      : null,
    siteVisit: {
      status: input.state.flags.siteVisitStatus ?? null,
      preference: input.state.flags.siteVisitPreference ?? null,
      date: input.state.flags.siteVisitDate || null,
      dateReadable: input.state.flags.siteVisitDate
        ? formatReadableIsoDate(input.state.flags.siteVisitDate)
        : null,
    },
    logoUrl: `${appBaseUrl}/images/brand/logo.png`,
    inquiryRecord: {
      ticketNumber,
      conversationId: input.state.id,
      fullName: input.state.client.name || '',
      firstName: clientFirstName,
      email: input.state.client.email || '',
      phone: input.state.client.phone || '',
      eventType: input.state.booking.eventType
        ? normalizeConciergeEventType(input.state.booking.eventType)
        : '',
      packageName: input.state.booking.packageName
        ? normalizeConciergePackage(input.state.booking.packageName)
        : '',
      targetDate: primaryDate,
      targetDateReadable: primaryDate ? formatReadableIsoDate(primaryDate) : '',
      venue: input.state.booking.venue || '',
      guestCount: input.state.booking.guests ?? 0,
      inquiryType: isOcularVisitRequest(input.command.question) ? 'ocular_visit' : 'event_inquiry',
      status: input.state.booking.status || 'active_24h',
      latestQuestion: input.command.question.slice(0, 500),
    },
    dateEvaluation,
    monthlyCalendarPreview,
    context: summary,
    knowledgeBase: rankedSources,
  };
  const body = JSON.stringify(payload);
  const signature = secret ? signTurnPayload(body, timestamp, secret) : '';

  let logId: string | null = null;
  try {
    const log = await prisma.n8nWorkflowLog.create({
      data: {
        workflowName: 'zion-receptionist-chatbot',
        relatedModule: 'receptionist',
        relatedRecordId: input.state.id,
        triggerSource: 'receptionist.turn',
        requestPayload: {
          turnId: input.command.turnId,
          question: input.command.question,
          stateRevision: input.state.revision,
        } as Prisma.InputJsonValue,
        status: N8nWorkflowStatus.PROCESSING,
        startedAt: new Date(),
      },
      select: { id: true },
    });
    logId = log.id;
  } catch {
    // Do not block live conversation if workflow log write fails.
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-zion-source': 'backend',
        'x-zion-event': 'receptionist.turn',
        'x-zion-contract-version': 'zion.receptionist-turn.v1',
        'x-zion-timestamp': timestamp,
        'x-zion-idempotency-key': input.command.turnId,
        'x-zion-conversation-id': input.state.id,
        ...(signature ? { 'x-zion-signature': signature } : {}),
        ...(secret ? { 'x-zion-workflow-secret': secret } : {}),
      },
      body,
    });

    if (!response.ok) {
      throw new Error(`n8n receptionist webhook returned HTTP ${response.status}.`);
    }

    const rawJson = (await response.json()) as unknown;
    const normalized = normalizeRemoteReply(rawJson, input.state, input.sources);
    if (!normalized) {
      throw new Error('n8n receptionist webhook returned fallback or invalid reply payload.');
    }

    markN8nHealthy();

    if (logId) {
      await prisma.n8nWorkflowLog
        .update({
          where: { id: logId },
          data: {
            status: N8nWorkflowStatus.SUCCESS,
            completedAt: new Date(),
            responsePayload: {
              kind: normalized.kind,
              sourcesCount: normalized.sources.length,
            } as Prisma.InputJsonValue,
          },
        })
        .catch(() => undefined);
    }

    return { status: 'ok', reply: normalized };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'n8n receptionist webhook failed.';
    markN8nDegraded();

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

export async function buildInquiryFinalizationPayload(input: {
  state: ReceptionistConversation;
  turnId: string;
}): Promise<InquiryFinalizationPayload> {
  const summary = conversationSummary(input.state);
  const ticketNumber = summary.ticketNumber ?? formatConciergeTicketNumber(input.state.id);
  const eventType = normalizeConciergeEventType(input.state.booking.eventType);
  const packageName = normalizeConciergePackage(input.state.booking.packageName, eventType);
  const targetDate = input.state.booking.dates[0] ?? '';
  const targetDateReadable = formatReadableIsoDate(targetDate);
  const firstName = extractFirstName(input.state.client.name);
  const appBaseUrl = resolvePublicAppBaseUrl();
  const bookingAutoFillUrl = `${appBaseUrl}${buildBookingAutoFillHref({
    ...summary,
    ticketNumber,
    eventType,
    packageName,
  })}`;
  const logoBase64 = await loadZionEmailLogoBase64();
  const siteVisitDate = input.state.flags.siteVisitDate || '';
  const siteVisitDateReadable = siteVisitDate ? formatReadableIsoDate(siteVisitDate) : '';
  const siteVisitNote = siteVisitDateReadable
    ? ` | Ocular Visit Requested: ${siteVisitDateReadable} (${input.state.flags.siteVisitPreference === 'same_day' ? 'Same Day' : 'Scheduled Date'})`
    : '';

  return {
    schemaVersion: 'zion.receptionist-turn.v1',
    event: 'receptionist.inquiry.completed',
    sentAt: new Date().toISOString(),
    conversationId: input.state.id,
    turnId: input.turnId,
    conversationTurn: input.state.turn,
    alreadyGreeted: true,
    clientFirstName: firstName,
    ticketNumber,
    inquiryComplete: true,
    logoUrl: `${appBaseUrl}/images/brand/logo.png`,
    ...(logoBase64 ? { logoBase64, logoMimeType: 'image/png' } : {}),
    bookingAutoFillUrl,
    mapsUrl: BRAND.maps.directionsUrl,
    inquiryRecord: {
      submissionKind: 'inquiry',
      ticketNumber,
      conversationId: input.state.id,
      fullName: input.state.client.name.trim(),
      firstName,
      email: input.state.client.email.trim().toLowerCase(),
      phone: input.state.client.phone.trim(),
      ...(input.state.client.facebookAccount?.trim()
        ? { facebookAccount: input.state.client.facebookAccount.trim() }
        : {}),
      eventType,
      packageName,
      targetDate,
      targetDateReadable,
      venue: input.state.booking.venue || 'To be selected during ocular visit',
      guestCount: input.state.booking.guests ?? 0,
      inquiryDetails: `Package: ${packageName} | Guests: ${input.state.booking.guests ?? 0} pax | Event: ${eventType}${siteVisitNote}`,
      status: 'Complete Inquiry - Email Sent',
      sourceLabel: 'Zeni Virtual Concierge',
      statusLabel: 'Complete Inquiry',
      notes: `Completed via Zeni Virtual Concierge guided inquiry flow on ${new Date().toISOString().slice(0, 10)}.${siteVisitNote}`,
      ...(input.state.flags.siteVisitStatus
        ? { siteVisitStatus: input.state.flags.siteVisitStatus }
        : {}),
      ...(input.state.flags.siteVisitPreference
        ? { siteVisitPreference: input.state.flags.siteVisitPreference }
        : {}),
      ...(siteVisitDate ? { siteVisitDate, siteVisitDateReadable } : {}),
    },
  };
}

function todayManilaIsoFallback(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/**
 * Builds a unified Zion Concierge email & Google Sheets finalization payload
 * covering Booked Events, Ocular Visits, and Event Inquiries using the exact
 * branded email template, inline circular Zion logo, and Zion pinpoint map link.
 */
export async function buildUnifiedConfirmationEmailPayload(
  input: UnifiedConfirmationEmailInput,
): Promise<InquiryFinalizationPayload> {
  const fullName = input.fullName.trim();
  const firstName = extractFirstName(fullName) || 'Valued Guest';
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  const appBaseUrl = resolvePublicAppBaseUrl();
  const logoBase64 = await loadZionEmailLogoBase64();
  const isOcular = input.submissionKind === 'ocular_visit';
  const isBooking = input.submissionKind === 'booking';

  const rawDate = (isOcular ? input.siteVisitDateIso : input.targetDateIso) ?? '';
  const safeTargetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayManilaIsoFallback();
  const safeReadableDate =
    (isOcular ? input.siteVisitDateReadable : input.targetDateReadable)?.trim() ||
    formatReadableIsoDate(safeTargetDate);

  const eventType = isOcular
    ? 'Ocular Visit'
    : normalizeConciergeEventType(input.eventType?.trim() || 'Wedding');
  const packageName = isOcular
    ? 'All Zion Settings (Selah Hall, Garden Hall & Pool Area)'
    : input.packageName?.trim() || normalizeConciergePackage('', eventType);
  const guestCount = isOcular
    ? 1
    : Math.max(1, Number.isFinite(input.guestCount) ? Number(input.guestCount) : 50);

  const prefillParams = new URLSearchParams({
    fromConcierge: '1',
    ticket: input.referenceNumber,
    fullName,
    email,
    phone,
  });
  if (!isOcular) {
    prefillParams.set('eventType', eventType);
    if (packageName) prefillParams.set('packageTier', packageName);
    prefillParams.set('guestCount', String(guestCount));
    prefillParams.set('eventDate', safeTargetDate);
  }
  const bookingAutoFillUrl = `${appBaseUrl}/booking?${prefillParams.toString()}`;

  const sourceLabel =
    input.sourceLabel?.trim() ||
    (isBooking
      ? 'Book Now — Event Booking'
      : isOcular
        ? 'Book Now — Ocular Visit'
        : 'Book Now — Event Inquiry');
  const statusLabel = isBooking
    ? 'Booking & Downpayment Submitted'
    : isOcular
      ? 'Ocular Visit Scheduled'
      : 'Complete Inquiry';

  const detailSegments = isOcular
    ? [
        `Ocular Visit: ${safeReadableDate}${input.siteVisitTimeSlot ? ` at ${input.siteVisitTimeSlot}` : ''}`,
        `Tour Scope: ${packageName}`,
        input.facebookAccount ? `Facebook: ${input.facebookAccount}` : null,
        input.visitorPhotoFileName ? `Visitor ID Photo: ${input.visitorPhotoFileName}` : null,
      ]
    : isBooking
      ? [
          `Package: ${packageName}`,
          `Guests: ${guestCount} pax`,
          `Event: ${eventType}`,
          input.eventTheme ? `Theme: ${input.eventTheme}` : null,
          input.estimatedTotalLabel ? `Total: ${input.estimatedTotalLabel}` : null,
          input.downpaymentLabel ? `Downpayment: ${input.downpaymentLabel}` : null,
          input.paymentChannel ? `Channel: ${input.paymentChannel}` : null,
          input.paymentReferenceNumber ? `Payment Ref: ${input.paymentReferenceNumber}` : null,
        ]
      : [
          `Package: ${packageName}`,
          `Guests: ${guestCount} pax`,
          `Event: ${eventType}`,
          input.facebookAccount ? `Facebook: ${input.facebookAccount}` : null,
        ];

  const inquiryDetails = detailSegments.filter(Boolean).join(' | ');
  const notesText = [
    `${sourceLabel} (${input.referenceNumber}) recorded on ${new Date().toISOString().slice(0, 10)}.`,
    input.notes?.trim() ? `Client Notes: ${input.notes.trim()}` : null,
  ]
    .filter(Boolean)
    .join(' ');

  return {
    schemaVersion: 'zion.receptionist-turn.v1',
    event: 'receptionist.inquiry.completed',
    sentAt: new Date().toISOString(),
    conversationId: input.conversationId || `web-${input.submissionKind}-${input.referenceNumber}`,
    turnId: input.turnId || `${input.submissionKind}-${input.referenceNumber}-${Date.now()}`,
    conversationTurn: 1,
    alreadyGreeted: true,
    clientFirstName: firstName,
    ticketNumber: input.referenceNumber,
    inquiryComplete: true,
    logoUrl: `${appBaseUrl}/images/brand/logo.png`,
    ...(logoBase64 ? { logoBase64, logoMimeType: 'image/png' } : {}),
    bookingAutoFillUrl,
    mapsUrl: BRAND.maps.directionsUrl,
    inquiryRecord: {
      submissionKind: input.submissionKind,
      ticketNumber: input.referenceNumber,
      conversationId:
        input.conversationId || `web-${input.submissionKind}-${input.referenceNumber}`,
      fullName,
      firstName,
      email,
      phone,
      ...(input.facebookAccount?.trim() ? { facebookAccount: input.facebookAccount.trim() } : {}),
      eventType,
      ...(input.eventTheme?.trim() ? { eventTheme: input.eventTheme.trim() } : {}),
      packageName,
      targetDate: safeTargetDate,
      targetDateReadable: safeReadableDate,
      venue:
        input.venue?.trim() ||
        (isOcular
          ? 'All Zion Settings (Selah Hall, Garden Hall & Pool Area)'
          : 'Selah Hall & Garden Hall'),
      guestCount,
      inquiryDetails,
      status: `${statusLabel} - Email Sent`,
      notes: notesText,
      sourceLabel,
      statusLabel,
      ...(input.estimatedTotalLabel ? { estimatedTotalLabel: input.estimatedTotalLabel } : {}),
      ...(input.downpaymentLabel ? { downpaymentLabel: input.downpaymentLabel } : {}),
      ...(input.remainingBalanceLabel
        ? { remainingBalanceLabel: input.remainingBalanceLabel }
        : {}),
      ...(input.paymentChannel ? { paymentChannel: input.paymentChannel } : {}),
      ...(input.paymentModeLabel ? { paymentModeLabel: input.paymentModeLabel } : {}),
      ...(input.paymentSenderName ? { paymentSenderName: input.paymentSenderName } : {}),
      ...(input.paymentReferenceNumber
        ? { paymentReferenceNumber: input.paymentReferenceNumber }
        : {}),
      ...(input.proofFileName ? { proofFileName: input.proofFileName } : {}),
      ...(isOcular
        ? {
            siteVisitStatus: 'scheduled',
            siteVisitDate: safeTargetDate,
            siteVisitDateReadable: safeReadableDate,
            ...(input.siteVisitTimeSlot ? { siteVisitTimeSlot: input.siteVisitTimeSlot } : {}),
          }
        : {}),
      ...(input.visitorPhotoFileName ? { visitorPhotoFileName: input.visitorPhotoFileName } : {}),
      ...(input.visitorPhotoUrl ? { visitorPhotoUrl: input.visitorPhotoUrl } : {}),
    },
  };
}

/**
 * Dispatches an already-built complete inquiry payload to n8n (used both for live
 * finalization and automatic background replay once automation recovers).
 */
export async function sendInquiryFinalizationPayload(
  payload: InquiryFinalizationPayload,
): Promise<{ savedToSheet: boolean; emailSent: boolean; errorMessage?: string }> {
  const rawWebhookUrl = process.env.N8N_RECEPTIONIST_WEBHOOK_URL?.trim();
  if (!rawWebhookUrl) {
    return {
      savedToSheet: false,
      emailSent: false,
      errorMessage: 'Webhook URL is not configured.',
    };
  }

  let webhookUrl: string;
  try {
    webhookUrl = requireOutboundWebhookUrl(rawWebhookUrl, 'N8N_RECEPTIONIST_WEBHOOK_URL');
  } catch (err) {
    return {
      savedToSheet: false,
      emailSent: false,
      errorMessage: err instanceof Error ? err.message : 'Invalid webhook URL.',
    };
  }

  // Ensure replayed payloads from the database queue carry the live embedded Zion logo PNG.
  const enrichedPayload: InquiryFinalizationPayload = payload.logoBase64
    ? payload
    : {
        ...payload,
        ...((await loadZionEmailLogoBase64())
          ? { logoBase64: await loadZionEmailLogoBase64(), logoMimeType: 'image/png' }
          : {}),
      };

  const secret =
    process.env.N8N_RECEPTIONIST_SECRET?.trim() || process.env.N8N_WEBHOOK_SECRET?.trim() || '';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify(enrichedPayload);
  const signature = secret ? signTurnPayload(body, timestamp, secret) : '';

  let logId: string | null = null;
  try {
    const log = await prisma.n8nWorkflowLog.create({
      data: {
        workflowName: 'zion-concierge-inquiry-finalized',
        relatedModule: 'receptionist',
        relatedRecordId: enrichedPayload.ticketNumber,
        triggerSource: 'receptionist.inquiry.completed',
        requestPayload: {
          turnId: enrichedPayload.turnId,
          ticketNumber: enrichedPayload.ticketNumber,
          eventType: enrichedPayload.inquiryRecord.eventType,
          packageName: enrichedPayload.inquiryRecord.packageName,
          targetDate: enrichedPayload.inquiryRecord.targetDate,
        } as Prisma.InputJsonValue,
        status: N8nWorkflowStatus.PROCESSING,
        startedAt: new Date(),
      },
      select: { id: true },
    });
    logId = log.id;
  } catch {
    // Do not block finalization if workflow log table write fails.
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-zion-source': 'backend',
        'x-zion-event': 'receptionist.inquiry.completed',
        'x-zion-contract-version': 'zion.receptionist-turn.v1',
        'x-zion-timestamp': timestamp,
        'x-zion-idempotency-key': enrichedPayload.turnId,
        'x-zion-conversation-id': enrichedPayload.conversationId,
        ...(signature ? { 'x-zion-signature': signature } : {}),
        ...(secret ? { 'x-zion-workflow-secret': secret } : {}),
      },
      body,
    });

    if (!response.ok) {
      throw new Error(`n8n inquiry finalization returned HTTP ${response.status}.`);
    }

    const raw = (await response.json()) as Record<string, unknown>;
    const savedToSheet = raw.inquirySaved === true;
    const emailSent = raw.emailSent === true;
    const fullySynced = savedToSheet && emailSent;

    if (fullySynced) {
      markN8nHealthy();
    } else {
      markN8nDegraded();
    }

    if (logId) {
      await prisma.n8nWorkflowLog
        .update({
          where: { id: logId },
          data: {
            status: fullySynced ? N8nWorkflowStatus.SUCCESS : N8nWorkflowStatus.FAILED,
            completedAt: new Date(),
            responsePayload: {
              savedToSheet,
              emailSent,
              ticketNumber: enrichedPayload.ticketNumber,
            } as Prisma.InputJsonValue,
            ...(fullySynced
              ? {}
              : {
                  errorMessage: !savedToSheet
                    ? 'Spreadsheet sync node did not confirm write.'
                    : 'Email node did not confirm delivery.',
                }),
          },
        })
        .catch(() => undefined);
    }

    return {
      savedToSheet,
      emailSent,
      ...(fullySynced
        ? {}
        : {
            errorMessage: !savedToSheet
              ? 'Google Sheets sync was not confirmed by n8n.'
              : 'Email delivery was not confirmed by n8n.',
          }),
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'n8n inquiry finalization failed.';
    markN8nDegraded();

    if (logId) {
      await prisma.n8nWorkflowLog
        .update({
          where: { id: logId },
          data: {
            status: N8nWorkflowStatus.FAILED,
            completedAt: new Date(),
            errorMessage,
          },
        })
        .catch(() => undefined);
    }
    return { savedToSheet: false, emailSent: false, errorMessage };
  }
}

/**
 * Triggers the deterministic complete-inquiry branch in n8n (Google Sheets save +
 * formal confirmation email via SMTP). Strictly refuses to fire if any of the 7
 * required client/event inquiry fields are missing.
 */
export async function finalizeInquiryViaN8n(input: {
  state: ReceptionistConversation;
  turnId: string;
}): Promise<{ savedToSheet: boolean; emailSent: boolean; errorMessage?: string }> {
  if (!isInquiryComplete(input.state)) {
    return { savedToSheet: false, emailSent: false };
  }
  const payload = await buildInquiryFinalizationPayload(input);
  return sendInquiryFinalizationPayload(payload);
}
