import 'server-only';
import { planReceptionistTurn, type ReceptionistCommand } from '@/lib/chatbot/receptionist';
import { receptionistIntent } from '@/lib/chatbot/intent';
import { captureSlots } from '@/lib/chatbot/slots';
import {
  applyConciergeInquiryEdits,
  buildInquirySummaryReply,
  buildMonthlyCalendarStatusReply,
  buildOcularVisitReply,
  evaluateConciergeDate,
  formatReadableIsoDate,
  isExplicitInquiryEditCommand,
  isInquiryRecallRequest,
  isMonthlyCalendarStatusRequest,
  isOcularVisitRequest,
} from '@/lib/chatbot/concierge-enhancements';
import {
  buildFallbackConciergeReply,
  DEGRADED_AUTOMATION_NOTICE,
  DEGRADED_AUTOMATION_SHORT_NOTICE,
} from '@/lib/chatbot/fallback-brain';
import {
  buildBookingJourneyReply,
  buildDirectBookingConfirmationReply,
  buildDirectBookingStepReply,
  buildSiteVisitFormReply,
  buildSiteVisitSummaryReply,
  computeDirectBookingPricing,
  getNextSequentialDirectBookingStep,
  getPreviousDirectBookingStep,
  isDirectBookingIntent,
  isInquiryWithSiteVisitIntent,
  isStandaloneSiteVisitIntent,
  nextMissingDirectBookingStep,
  validateSiteVisitSubmission,
} from '@/lib/chatbot/direct-booking-flow';
import {
  validateEmail,
  validateFacebookAccount,
  validateFullName,
} from '@/lib/booking/booking-helpers';
import { PAYMENT_CHANNELS } from '@/config/payment-channels';
import {
  buildCalendarStepReply,
  buildEventSelectorStepReply,
  buildFinalizedInquirySummaryReply,
  buildGuestSelectorStepReply,
  buildInquiryProfileStepReply,
  buildPackageSelectorStepReply,
  buildSiteVisitConfirmedReply,
  buildSiteVisitDeclinedReply,
  buildSiteVisitTimingPromptReply,
  detectRequestedInquiryStepJump,
  getManilaDateParts,
  getNextSequentialInquiryStep,
  getPreviousInquiryStep,
  isCalendarOrDateInquiry,
  isFreshCleanInquiryFormIntent,
  isInquiryComplete,
  isPackageComparisonQuestion,
  isReturnToFirstStepIntent,
  isStartInquiryIntent,
  isValidInquiryEmail,
  isValidInquiryPhone,
  nextMissingInquiryStep,
  normalizeConciergeEventType,
  normalizeConciergePackage,
  parseSiteVisitDecision,
  parseSiteVisitTiming,
  resetEntryFieldsForNewFlow,
  resetInquiryFormFields,
  type GuidedInquiryStep,
} from '@/lib/chatbot/inquiry-flow';
import { BRAND } from '@/config/brand';
import { buildIntelligentPackageComparison } from '@/lib/chatbot/package-comparison';
import {
  detectConversationTone,
  extractFirstName,
  sanitizeConciergeText,
} from '@/lib/chatbot/format-reply';
import {
  conversationSummary,
  formatConciergeTicketNumber,
  type ReceptionistConversation,
} from '@/lib/chatbot/conversation';
import { enrichReplyWithVisualsAndLinks } from '@/lib/chatbot/visual-cards';
import type {
  ChatReply,
  ChatSource,
  GuidedBookingStepKey,
  GuidedInquiryStepKey,
  ReceptionistAction,
} from '@/lib/chatbot/types';
import type { PublicSystemSettings } from '@/lib/system-settings-types';
import { ConversationError } from '@/lib/chatbot/session-security';
import { prisma } from '@/lib/prisma';
import { createReceptionistBookingAdapter } from '@/services/orchestration/receptionist-booking.adapter';
import { createReceptionistOrchestrationDispatch } from '@/services/orchestration/receptionist-dispatch';
import {
  RECEPTIONIST_BOOKING_CONTRACT_VERSION,
  receptionistBookingRequestSchema,
  type ReceptionistBookingRequest,
  type ReceptionistBookingResult,
} from '@/services/orchestration/receptionist-booking.contract';
import { bookingRequestLedger, canonicalBookingRequest, operationId } from './request-ledger';
import { bookingResultReply } from './booking-results';
import { persistDirectEventBooking, persistStandaloneSiteVisit } from './direct-booking';
import { submitReceptionistEscalation } from './escalation';
import {
  dispatchZeniConfirmationEmail,
  enqueuePendingInquiryFinalization,
  triggerPendingInquiryFlushIfDue,
} from './pending-inquiry-queue';
import {
  buildInquiryFinalizationPayload,
  executeN8nReceptionistTurn,
  finalizeInquiryViaN8n,
  isN8nWebhookConfigured,
  type N8nTurnExecutionResult,
} from '@/services/orchestration/receptionist-turn.adapter';

const venueIds: Record<string, string> = {
  'Selah Hall': 'selah-hall',
  'Garden Hall': 'garden-hall',
  'Pavilion Garden': 'pavilion-garden',
  'Pool and grounds': 'pool',
};

export function makeBookingRequest(
  state: ReceptionistConversation,
  command: ReceptionistCommand,
  sources: ChatSource[],
  now = new Date(),
): ReceptionistBookingRequest {
  const intent = state.booking.intent;
  if (!intent || !state.booking.consentToShare)
    throw new ConversationError('Please review and confirm the request first.', 422);
  const selected = sources.find(
    (source) => source.id === state.booking.packageId && source.offering,
  );
  const venueId = venueIds[state.booking.venue];
  const common = {
    schemaVersion: RECEPTIONIST_BOOKING_CONTRACT_VERSION,
    requestId: operationId(state.id, command.turnId),
    conversationId: state.id,
    turnId: command.turnId,
    stateRevision: state.revision,
    sentAt: now.toISOString(),
    kbReferences: state.kbItemsUsed.slice(-40),
  };
  const booking = {
    serviceId: selected?.offering?.serviceId ?? `venue:${venueId ?? 'unresolved'}`,
    ...(selected ? { packageId: selected.id } : {}),
    ...(venueId ? { venueId } : {}),
    preferredSlots: state.booking.dates.map((date) => ({
      date,
      ...(state.booking.startTime && state.booking.endTime
        ? { startTime: state.booking.startTime, endTime: state.booking.endTime }
        : {}),
    })),
    timePreference: state.booking.timePreference,
    timeZone: 'Asia/Manila' as const,
    ...(state.booking.guests ? { partySize: state.booking.guests } : {}),
  };
  if (intent === 'availability_check') {
    if (!venueId)
      throw new ConversationError(
        'Please choose a supported venue before checking availability.',
        422,
      );
    return receptionistBookingRequestSchema.parse({ ...common, intent, booking });
  }
  const client = {
    name: state.client.name,
    contact: {
      ...(state.client.email
        ? { email: state.client.email, preferredChannel: 'EMAIL' as const }
        : {}),
      ...(state.client.phone
        ? {
            phone: state.client.phone,
            ...(!state.client.email ? { preferredChannel: 'PHONE' as const } : {}),
          }
        : {}),
    },
    language: 'en',
  };
  const context = {
    clientGoalSummary: state.needs.goal.slice(0, 500),
    keyConcernsRaised: state.objections.slice(0, 10),
    objectionsResolved: [],
    promisesMade: state.statementsShared
      .filter((item) => state.kbItemsUsed.includes(item.kbReference))
      .slice(-10),
  };
  if (intent === 'cancel')
    return receptionistBookingRequestSchema.parse({
      ...common,
      intent,
      client,
      bookingReference: state.booking.reference,
      cancellationReason:
        'Client requested cancellation through the receptionist; ownership and applicable policy require backend verification.',
      context,
    });
  if (!selected)
    throw new ConversationError(
      'This request needs the Zion team to verify the service details. Please use the staff inquiry option.',
      422,
    );
  const termsAcknowledgements = state.booking.termsReferences.map((kbReference) => ({
    kbReference,
    acknowledgedAt: state.booking.termsAcknowledgedAt ?? now.toISOString(),
  }));
  return receptionistBookingRequestSchema.parse({
    ...common,
    intent,
    client,
    booking: {
      ...booking,
      ...(state.booking.specialRequests ? { specialRequests: state.booking.specialRequests } : {}),
    },
    termsAcknowledgements,
    context,
    ...(intent === 'reschedule' ? { bookingReference: state.booking.reference } : {}),
  });
}

type WorkflowDependencies = {
  executeBooking?: (request: ReceptionistBookingRequest) => Promise<ReceptionistBookingResult>;
  submitEscalation?: typeof submitReceptionistEscalation;
  finalizeInquiry?: typeof finalizeInquiryViaN8n;
  executeN8nTurn?: (input: {
    state: ReceptionistConversation;
    command: ReceptionistCommand;
    sources: ChatSource[];
  }) => Promise<N8nTurnExecutionResult>;
  now?: () => Date;
};

function toManilaIsoDate(date: Date): string {
  const manila = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return `${manila.getUTCFullYear()}-${String(manila.getUTCMonth() + 1).padStart(2, '0')}-${String(manila.getUTCDate()).padStart(2, '0')}`;
}

async function loadCalendarStatusSets(now: Date): Promise<{
  confirmedBookedDates: Set<string>;
  activeInquiryDates: Set<string>;
}> {
  const confirmedBookedDates = new Set<string>();
  const activeInquiryDates = new Set<string>();

  try {
    const bookings = await prisma.adminBooking.findMany({
      where: {
        reservation: 'CONFIRMED',
        startsAt: { gte: now },
      },
      select: { startsAt: true },
      take: 365,
    });
    for (const item of bookings) {
      confirmedBookedDates.add(toManilaIsoDate(item.startsAt));
    }
  } catch {
    // Fallback if adminBooking table is unavailable.
  }

  try {
    const events = await prisma.event.findMany({
      where: {
        status: 'CONFIRMED',
        date: { gte: now },
      },
      select: { date: true },
      take: 365,
    });
    for (const item of events) {
      confirmedBookedDates.add(toManilaIsoDate(item.date));
    }
  } catch {
    // Fallback if Event table is unavailable.
  }

  try {
    const inquiries = await prisma.inquiry.findMany({
      where: {
        requestedEventDate: { gte: now },
        status: { in: ['NEW', 'PENDING_RESPONSE', 'ANSWERED', 'FOLLOW_UP'] },
      },
      select: { requestedEventDate: true },
      take: 365,
    });
    for (const item of inquiries) {
      if (item.requestedEventDate) {
        activeInquiryDates.add(toManilaIsoDate(item.requestedEventDate));
      }
    }
  } catch {
    // Fallback if Inquiry table is unavailable.
  }

  return { confirmedBookedDates, activeInquiryDates };
}

function withOutageBanner(state: ReceptionistConversation, reply: ChatReply): ChatReply {
  const notice = state.flags.outageNoticeShown
    ? DEGRADED_AUTOMATION_SHORT_NOTICE
    : DEGRADED_AUTOMATION_NOTICE;
  state.flags.outageNoticeShown = true;
  return {
    ...reply,
    fallbackActive: true,
    degradedNotice: notice,
  };
}

async function renderGuidedInquiryStep(
  state: ReceptionistConversation,
  step: GuidedInquiryStep,
  command: ReceptionistCommand,
  now: Date,
  dependencies: WorkflowDependencies,
  messageOverride?: string,
  options: { promptSiteVisit?: boolean } = {},
): Promise<ChatReply> {
  if (step === 'profile') {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now);
    return buildInquiryProfileStepReply(state, {
      ...(messageOverride ? { introOverride: messageOverride } : {}),
      now,
      confirmedBookedDates,
      activeInquiryDates,
    });
  }
  if (step === 'event') {
    return buildEventSelectorStepReply(state, messageOverride ? { messageOverride } : {});
  }
  if (step === 'package') {
    return buildPackageSelectorStepReply(state, messageOverride ? { messageOverride } : {});
  }
  if (step === 'guests') {
    return buildGuestSelectorStepReply(state, messageOverride ? { messageOverride } : {});
  }
  if (step === 'date') {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now);
    return buildCalendarStepReply(state, {
      mode: 'select_inquiry_date',
      now,
      confirmedBookedDates,
      activeInquiryDates,
      messageOverride,
    });
  }

  // Strictly complete: all 7 fields verified. Save to Google Sheets & send formal email via n8n.
  // If n8n/email is temporarily down, queue persistently for automatic send upon recovery!
  const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now);
  let delivery: { savedToSheet: boolean; emailSent: boolean; errorMessage?: string } = {
    savedToSheet: false,
    emailSent: false,
  };
  let emailQueued = false;
  let automationFailed = false;

  if (dependencies.finalizeInquiry) {
    try {
      delivery = await dependencies.finalizeInquiry({ state, turnId: command.turnId });
    } catch {
      delivery = {
        savedToSheet: false,
        emailSent: false,
        errorMessage: 'Automation endpoint threw an error; stored in temporary DB backup.',
      };
    }
    if (!delivery.savedToSheet || !delivery.emailSent) {
      automationFailed = true;
      const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
      const queuedResult = await enqueuePendingInquiryFinalization(
        payload,
        delivery.errorMessage ||
          'Automation temporarily unavailable; stored in database for up to 7 days pending auto-sync.',
        now,
      );
      emailQueued = queuedResult.queued || queuedResult.savedToDatabase;
    }
  } else if (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured()) {
    delivery = await finalizeInquiryViaN8n({ state, turnId: command.turnId });
    if (delivery.savedToSheet && delivery.emailSent) {
      triggerPendingInquiryFlushIfDue(true);
    } else {
      automationFailed = true;
      const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
      const queuedResult = await enqueuePendingInquiryFinalization(
        payload,
        delivery.errorMessage ||
          'Automation temporarily unavailable; stored in database for up to 7 days pending auto-sync.',
        now,
      );
      emailQueued = queuedResult.queued || queuedResult.savedToDatabase;
    }
  } else if (process.env.NODE_ENV !== 'test') {
    // Even if n8n webhook URL is unconfigured, store the finalized inquiry safely in PostgreSQL.
    const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
    const queuedResult = await enqueuePendingInquiryFinalization(
      payload,
      'Automation webhook unconfigured; stored inquiry in database.',
      now,
    );
    emailQueued = queuedResult.queued || queuedResult.savedToDatabase;
  }

  state.flags.inquiryFinalized = true;
  state.flags.inquiryMode = false;
  state.flags.inquiryStep = null;
  state.flags.revisitingSteps = false;
  state.awaiting = null;

  const summaryReply = buildFinalizedInquirySummaryReply(state, {
    savedToSheet: delivery.savedToSheet,
    emailSent: delivery.emailSent,
    emailQueued,
    promptSiteVisit: options.promptSiteVisit,
    confirmedBookedDates,
    activeInquiryDates,
  });

  return automationFailed ? withOutageBanner(state, summaryReply) : summaryReply;
}

async function advanceDirectBooking(
  state: ReceptionistConversation,
  now: Date,
  justCompletedStep?: GuidedBookingStepKey,
  messageOverride?: string,
): Promise<ChatReply> {
  const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now);
  const step =
    state.flags.revisitingSteps && justCompletedStep
      ? getNextSequentialDirectBookingStep(justCompletedStep)
      : nextMissingDirectBookingStep(state);

  return buildDirectBookingStepReply(state, step, {
    now,
    confirmedBookedDates,
    activeInquiryDates,
    messageOverride,
  });
}

async function advanceGuidedInquiry(
  state: ReceptionistConversation,
  command: ReceptionistCommand,
  now: Date,
  dependencies: WorkflowDependencies,
  justCompletedStep?: GuidedInquiryStepKey,
): Promise<ChatReply> {
  // When a visitor backtracked via Back or "start from the beginning", let them walk forward
  // smoothly step-by-step instead of unexpectedly skipping straight to completion.
  if (state.flags.revisitingSteps && justCompletedStep) {
    const sequentialNext = getNextSequentialInquiryStep(justCompletedStep);
    if (sequentialNext === 'complete' && isInquiryComplete(state)) {
      return renderGuidedInquiryStep(state, 'complete', command, now, dependencies);
    }
    if (sequentialNext !== 'complete') {
      // If moving from guests -> date and a valid date was already pre-filled and they didn't revisit date,
      // still let them confirm or pick on Step 5 when revisiting, or advance normally.
      return renderGuidedInquiryStep(state, sequentialNext, command, now, dependencies);
    }
  }

  const step = nextMissingInquiryStep(state);
  return renderGuidedInquiryStep(state, step, command, now, dependencies);
}

async function runPackageComparisonTurn(input: {
  state: ReceptionistConversation;
  command: ReceptionistCommand;
  sources: ChatSource[];
  inInquiryFlow: boolean;
  dependencies: WorkflowDependencies;
}): Promise<ChatReply> {
  const { state, command, sources, inInquiryFlow, dependencies } = input;
  const localComparison = buildIntelligentPackageComparison(command.question, state, {
    inInquiryFlow,
  });

  const canTryN8n =
    Boolean(dependencies.executeN8nTurn) ||
    (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured());

  if (canTryN8n) {
    const runner = dependencies.executeN8nTurn ?? executeN8nReceptionistTurn;
    let remote: N8nTurnExecutionResult;
    try {
      remote = await runner({ state, command, sources });
    } catch {
      remote = { status: 'degraded', reason: 'Automation runner threw an unexpected error.' };
    }
    if (remote.status === 'ok') {
      triggerPendingInquiryFlushIfDue(true);
      return {
        kind: 'answer',
        message: remote.reply.message,
        sources: [],
        suggestions: [
          'Start Inquiry',
          'Event Calendar',
          'Arrange Ocular Visit',
          'Payment Schedule',
        ],
        actions: localComparison.actions,
        context: conversationSummary(state),
      };
    }
    if (remote.status === 'degraded') {
      return withOutageBanner(state, {
        kind: 'answer',
        message: localComparison.message,
        sources: [],
        suggestions: [
          'Start Inquiry',
          'Event Calendar',
          'Arrange Ocular Visit',
          'Payment Schedule',
        ],
        actions: localComparison.actions,
        context: conversationSummary(state),
      });
    }
  }

  return {
    kind: 'answer',
    message: localComparison.message,
    sources: [],
    suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Ocular Visit', 'Payment Schedule'],
    actions: localComparison.actions,
    context: conversationSummary(state),
  };
}

async function syncSiteVisitUpdate(
  state: ReceptionistConversation,
  turnId: string,
  dependencies: WorkflowDependencies,
): Promise<void> {
  if (!isInquiryComplete(state)) return;
  if (dependencies.finalizeInquiry) {
    await dependencies.finalizeInquiry({ state, turnId }).catch(() => undefined);
    return;
  }
  if (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured()) {
    const res = await finalizeInquiryViaN8n({ state, turnId }).catch(() => ({
      savedToSheet: false,
      emailSent: false,
      errorMessage: 'Ocular visit sync deferred.',
    }));
    if (!res.savedToSheet || !res.emailSent) {
      const payload = await buildInquiryFinalizationPayload({ state, turnId });
      await enqueuePendingInquiryFinalization(
        payload,
        res.errorMessage || 'Ocular visit update queued in database for automatic sync.',
      );
    }
  }
}

export async function executeReceptionistTurn(
  state: ReceptionistConversation,
  command: ReceptionistCommand,
  sources: ChatSource[],
  settings: PublicSystemSettings,
  dependencies: WorkflowDependencies = {},
): Promise<ChatReply> {
  const now = dependencies.now ?? (() => new Date());
  const text = command.question.trim();

  const applyPassiveSlots = () => {
    const slotChanges = captureSlots(state, text, sources, now());
    if (slotChanges.date) state.booking.dates = [slotChanges.date];
    if (slotChanges.guests) state.booking.guests = slotChanges.guests;
    if (slotChanges.venue) state.booking.venue = slotChanges.venue;
    if (slotChanges.packageId) {
      const pkg = sources.find((s) => s.id === slotChanges.packageId && s.offering);
      if (pkg?.offering) {
        state.booking.packageId = pkg.id;
        state.booking.packageName = pkg.offering.packageName;
      }
    }
    return applyConciergeInquiryEdits(state, text);
  };

  // 1. Handle interactive guided inquiry, Back step, Restart, and Site Visit actions explicitly.
  const actionType = command.action?.type;
  const actionValue = command.action?.value?.trim() ?? '';

  if (actionType === 'show_calendar') {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildCalendarStepReply(state, {
      mode: state.flags.inquiryMode ? 'select_inquiry_date' : 'browse',
      question: text,
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
      promptToInquire: !state.flags.inquiryMode,
    });
  }

  if (actionType === 'restart_inquiry') {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    if (actionValue === 'fresh') {
      const hadFinalizedInquiry = state.flags.inquiryFinalized;
      resetInquiryFormFields(state);
      if (hadFinalizedInquiry) {
        state.flags.inquiryTicketReference = formatConciergeTicketNumber(command.turnId);
      }
      return buildInquiryProfileStepReply(state, {
        introOverride:
          'Certainly. Here is a fresh, clean inquiry form starting at Step 1. Please enter your basic contact information below to begin.',
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
      });
    }
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.inquiryStep = 'profile';
    state.flags.revisitingSteps = true;
    state.awaiting = null;
    const firstName = extractFirstName(state.client.name);
    return buildInquiryProfileStepReply(state, {
      introOverride: `Of course${firstName ? `, ${firstName}` : ''}. Here is Step 1 of your inquiry form so you can review or update your details from the beginning.`,
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  if (actionType === 'start_direct_booking') {
    type StartDirectBookingPayload = {
      newEntry?: boolean;
      eventType?: string;
      packageName?: string;
      guests?: number;
      date?: string;
    };
    let isFreshNewEntry = false;
    let parsedBookingPayload: StartDirectBookingPayload | null = null;
    if (actionValue.startsWith('{')) {
      try {
        parsedBookingPayload = JSON.parse(actionValue) as StartDirectBookingPayload;
        isFreshNewEntry = parsedBookingPayload?.newEntry === true;
      } catch {
        parsedBookingPayload = null;
      }
    }
    if (isFreshNewEntry) {
      resetEntryFieldsForNewFlow(state);
    }
    state.flags.directBookingMode = true;
    state.flags.directBookingFinalized = false;
    state.flags.inquiryMode = false;
    state.flags.inquiryStep = null;
    state.flags.revisitingSteps = false;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    if (/^\d{4}-\d{2}-\d{2}$/.test(actionValue)) {
      const evalResult = evaluateConciergeDate(
        actionValue,
        confirmedBookedDates,
        activeInquiryDates,
      );
      if (evalResult.indicator === 'available' || evalResult.indicator === 'inquired') {
        state.booking.dates = [actionValue];
      }
    } else if (parsedBookingPayload) {
      if (parsedBookingPayload.eventType) {
        state.booking.eventType = normalizeConciergeEventType(parsedBookingPayload.eventType);
      }
      if (parsedBookingPayload.packageName) {
        state.booking.packageName = normalizeConciergePackage(
          parsedBookingPayload.packageName,
          state.booking.eventType,
        );
      }
      if (
        typeof parsedBookingPayload.guests === 'number' &&
        Number.isFinite(parsedBookingPayload.guests) &&
        parsedBookingPayload.guests >= 10 &&
        parsedBookingPayload.guests <= 500
      ) {
        state.booking.guests = Math.round(parsedBookingPayload.guests);
      }
      if (parsedBookingPayload.date && /^\d{4}-\d{2}-\d{2}$/.test(parsedBookingPayload.date)) {
        state.booking.dates = [parsedBookingPayload.date];
      }
    }
    return buildBookingJourneyReply(state, {
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
      ...(isFreshNewEntry
        ? { messageOverride: 'Certainly! Complete your new event booking details below.' }
        : {}),
    });
  }

  if (actionType === 'submit_direct_booking') {
    let parsed: {
      name?: string;
      email?: string;
      phone?: string;
      facebookAccount?: string;
      paymentMethod?: string;
      paymentMode?: string;
      paymentModeLabel?: string;
      senderName?: string;
      referenceNumber?: string;
      proofFileName?: string;
      proofUrl?: string;
      notes?: string;
      acceptedTerms?: boolean;
      eventType?: string;
      eventTheme?: string;
      budgetRange?: string;
      packageName?: string;
      guests?: number;
      targetDate?: string;
      addOns?: unknown;
      venueCartCount?: number;
      strictBookingParity?: boolean;
    } = {};
    try {
      parsed = JSON.parse(actionValue) as typeof parsed;
    } catch {
      parsed = {};
    }

    if (typeof parsed.eventType === 'string' && parsed.eventType.trim()) {
      state.booking.eventType = normalizeConciergeEventType(parsed.eventType);
    }
    if (typeof parsed.packageName === 'string' && parsed.packageName.trim()) {
      state.booking.packageName = normalizeConciergePackage(
        parsed.packageName,
        state.booking.eventType,
      );
    }
    if (
      typeof parsed.guests === 'number' &&
      Number.isFinite(parsed.guests) &&
      parsed.guests >= 10 &&
      parsed.guests <= 500
    ) {
      state.booking.guests = Math.round(parsed.guests);
    }
    if (typeof parsed.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.targetDate)) {
      state.booking.dates = [parsed.targetDate];
    }

    const strictBookingParity = parsed.strictBookingParity === true;
    const cleanName = (parsed.name ?? state.client.name ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 100);
    const cleanEmail = (parsed.email ?? state.client.email ?? '')
      .trim()
      .toLowerCase()
      .slice(0, 254);
    const cleanPhone = (parsed.phone ?? state.client.phone ?? '').trim().slice(0, 30);
    const cleanFacebook = (parsed.facebookAccount ?? state.client.facebookAccount ?? '')
      .trim()
      .slice(0, 180);
    const matchedChannel =
      typeof parsed.paymentMethod === 'string'
        ? PAYMENT_CHANNELS.find((channel) => channel.id === parsed.paymentMethod)
        : undefined;
    const paymentMethod =
      matchedChannel?.label ??
      ((parsed.paymentMethod ?? 'Bank Transfer').trim().slice(0, 60) || 'Bank Transfer');
    const paymentModeLabel =
      typeof parsed.paymentModeLabel === 'string' && parsed.paymentModeLabel.trim()
        ? parsed.paymentModeLabel.trim().slice(0, 60)
        : matchedChannel?.qrCode && parsed.paymentMode === 'qr'
          ? 'QR Scan'
          : matchedChannel?.kind === 'cash'
            ? 'On-Hand Cash Payment'
            : matchedChannel
              ? 'Account / Number Transfer'
              : undefined;
    const paymentSenderName = (parsed.senderName ?? '').trim().slice(0, 120);
    const paymentReferenceNumber = (parsed.referenceNumber ?? '').trim().slice(0, 80);
    const proofFileName = (parsed.proofFileName ?? '').trim().slice(0, 140);
    const rawProofUrl = (parsed.proofUrl ?? '').trim().slice(0, 260);
    let proofUrl = '';
    if (rawProofUrl.startsWith('/uploads/payment-proofs/')) {
      proofUrl = rawProofUrl;
    } else if (rawProofUrl) {
      try {
        const parsedUrl = new URL(rawProofUrl);
        if (parsedUrl.protocol === 'https:') {
          proofUrl = parsedUrl.toString();
        }
      } catch {
        proofUrl = '';
      }
    }

    const eventTheme = (parsed.eventTheme ?? '').trim().slice(0, 60);
    const budgetRange = (parsed.budgetRange ?? '').trim().slice(0, 80);
    const addOns = Array.isArray(parsed.addOns)
      ? parsed.addOns
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 80))
          .slice(0, 12)
      : [];
    const venueCartCount =
      typeof parsed.venueCartCount === 'number' && Number.isFinite(parsed.venueCartCount)
        ? Math.max(0, Math.min(10, Math.round(parsed.venueCartCount)))
        : 0;
    const notes = (parsed.notes ?? '').trim().slice(0, 260);
    const acceptedTerms = Boolean(parsed.acceptedTerms);

    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());

    const returnBookingError = (
      messageOverride: string,
      fallbackStep: GuidedBookingStepKey = 'confirm',
    ) =>
      strictBookingParity
        ? buildBookingJourneyReply(state, {
            now: now(),
            confirmedBookedDates,
            activeInquiryDates,
            messageOverride,
          })
        : buildDirectBookingStepReply(state, fallbackStep, {
            now: now(),
            confirmedBookedDates,
            activeInquiryDates,
            messageOverride,
          });

    if (strictBookingParity) {
      const nameErr = validateFullName(cleanName);
      if (nameErr) return returnBookingError(nameErr);
      const emailErr = validateEmail(cleanEmail);
      if (emailErr) return returnBookingError(emailErr);
      if (!isValidInquiryPhone(cleanPhone)) {
        return returnBookingError('Please enter a valid active mobile number.');
      }
      const fbErr = validateFacebookAccount(cleanFacebook);
      if (fbErr) return returnBookingError(fbErr);
      if (paymentSenderName.length < 3) {
        return returnBookingError('Please enter the sender or payer full name.');
      }
      const minRefLength = matchedChannel?.kind === 'cash' ? 4 : 6;
      if (paymentReferenceNumber.length < minRefLength) {
        return returnBookingError('Please enter a valid payment reference or receipt number.');
      }
      if (!proofFileName || !proofUrl) {
        return returnBookingError('Please upload your payment confirmation screenshot.');
      }
      if (!acceptedTerms) {
        return returnBookingError('Please confirm your booking details before submitting.');
      }
    } else if (
      cleanName.length < 2 ||
      !isValidInquiryEmail(cleanEmail) ||
      !isValidInquiryPhone(cleanPhone) ||
      !acceptedTerms
    ) {
      return returnBookingError(
        'Please make sure your full name, active email, mobile number, and booking acknowledgement are complete before confirming.',
        'confirm',
      );
    }

    const targetDate = state.booking.dates[0] ?? '';
    const dateEval = targetDate
      ? evaluateConciergeDate(targetDate, confirmedBookedDates, activeInquiryDates)
      : null;
    if (!dateEval || (dateEval.indicator !== 'available' && dateEval.indicator !== 'inquired')) {
      state.booking.dates = [];
      return returnBookingError(
        'Your selected event date is no longer open. Please choose another available date on our calendar below.',
        'date',
      );
    }

    state.client.name = cleanName;
    state.client.email = cleanEmail;
    state.client.phone = cleanPhone;
    if (cleanFacebook) {
      state.client.facebookAccount = cleanFacebook;
    }
    state.booking.specialRequests = notes;
    state.booking.termsAccepted = true;
    state.booking.termsAcknowledgedAt = now().toISOString();
    state.booking.consentToShare = true;
    state.flags.directBookingPaymentMethod = paymentMethod;

    const eventType = normalizeConciergeEventType(state.booking.eventType || 'Wedding');
    const isVenueOnly = eventType === 'Venue Only';
    const packageName = isVenueOnly
      ? 'Venue Only'
      : normalizeConciergePackage(state.booking.packageName || 'Zion Classic', eventType);
    state.booking.eventType = eventType;
    state.booking.packageName = packageName;
    const guests = state.booking.guests ?? 100;
    const pricing = computeDirectBookingPricing(
      eventType,
      packageName,
      guests,
      targetDate,
      isVenueOnly ? venueCartCount : 0,
    );

    const persisted = await persistDirectEventBooking({
      state,
      turnId: command.turnId,
      paymentMethod,
      paymentModeLabel,
      paymentSenderName: paymentSenderName || undefined,
      paymentReferenceNumber: paymentReferenceNumber || undefined,
      proofFileName: proofFileName || undefined,
      proofUrl: proofUrl || undefined,
      facebookAccount: cleanFacebook || undefined,
      eventTheme: isVenueOnly ? undefined : eventTheme || undefined,
      budgetRange: isVenueOnly ? undefined : budgetRange || undefined,
      addOns: addOns.length > 0 ? addOns : undefined,
      venueCartCount: isVenueOnly ? venueCartCount : 0,
      notes,
      pricing,
      settings,
      now: now(),
    });

    if (!persisted.ok) {
      if (persisted.conflict) {
        state.booking.dates = [];
        return returnBookingError(persisted.error, 'date');
      }
      return returnBookingError(persisted.error, 'confirm');
    }

    state.booking.bookingReference = persisted.bookingReference;
    let emailSent = false;
    let emailQueued = false;
    let automationFailed = false;

    if (dependencies.finalizeInquiry) {
      const delivery = await dependencies.finalizeInquiry({ state, turnId: command.turnId });
      emailSent = delivery.emailSent;
      if (!emailSent) {
        automationFailed = true;
        const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
        emailQueued = (
          await enqueuePendingInquiryFinalization(
            payload,
            delivery.errorMessage || 'Direct booking email queued for automatic send.',
          )
        ).queued;
      }
    } else if (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured()) {
      const delivery = await dispatchZeniConfirmationEmail(
        {
          submissionKind: 'booking',
          referenceNumber: persisted.bookingReference,
          conversationId: state.id,
          turnId: command.turnId,
          fullName: state.client.name,
          email: state.client.email,
          phone: state.client.phone,
          facebookAccount: cleanFacebook || undefined,
          eventType: state.booking.eventType,
          eventTheme: isVenueOnly ? undefined : eventTheme || undefined,
          packageName: state.booking.packageName,
          guestCount: state.booking.guests ?? 50,
          targetDateIso: state.booking.dates[0] ?? '',
          venue: pricing.venue,
          estimatedTotalLabel: pricing.estimatedTotalLabel,
          downpaymentLabel: pricing.downpaymentLabel,
          remainingBalanceLabel: pricing.remainingBalanceLabel,
          paymentChannel: paymentMethod,
          paymentModeLabel,
          paymentSenderName: paymentSenderName || undefined,
          paymentReferenceNumber: paymentReferenceNumber || undefined,
          proofFileName: proofFileName || undefined,
          notes: notes || undefined,
          sourceLabel: isVenueOnly
            ? 'Zeni Virtual Concierge — Venue Only Reservation'
            : 'Zeni Virtual Concierge — Event Booking',
        },
        { skipInquiryUpsert: persisted.savedToBookingSystem },
      );
      emailSent = delivery.emailSent;
      emailQueued = delivery.emailQueued;
      if (!emailSent) {
        automationFailed = true;
      }
    }

    const confirmation = buildDirectBookingConfirmationReply(state, {
      bookingReference: persisted.bookingReference,
      inquiryReference: persisted.inquiryReference,
      venue: pricing.venue,
      eventTheme: isVenueOnly ? undefined : eventTheme || undefined,
      isVenueOnly: pricing.isVenueOnly,
      isPeakRate: pricing.isPeakRate,
      venueCartCount: pricing.venueCartCount,
      addOns: addOns.length > 0 ? addOns : undefined,
      estimatedTotalLabel: pricing.estimatedTotalLabel,
      downpaymentLabel: pricing.downpaymentLabel,
      remainingBalanceLabel: pricing.remainingBalanceLabel,
      paymentMethod,
      paymentModeLabel,
      paymentSenderName: paymentSenderName || undefined,
      paymentReferenceNumber: paymentReferenceNumber || undefined,
      proofFileName: proofFileName || undefined,
      proofUrl: proofUrl || undefined,
      notes: notes || undefined,
      savedToBookingSystem: persisted.savedToBookingSystem,
      emailSent,
      emailQueued,
    });

    return automationFailed ? withOutageBanner(state, confirmation) : confirmation;
  }

  if (actionType === 'start_site_visit') {
    let isFreshNewEntry = false;
    if (actionValue.startsWith('{')) {
      try {
        const parsed = JSON.parse(actionValue) as { newEntry?: boolean };
        isFreshNewEntry = parsed.newEntry === true;
      } catch {
        isFreshNewEntry = false;
      }
    }
    if (isFreshNewEntry) {
      resetEntryFieldsForNewFlow(state);
    }
    state.flags.directBookingMode = false;
    state.flags.inquiryMode = false;
    state.flags.includeSiteVisitWithInquiry = false;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildSiteVisitFormReply(state, {
      purpose: 'visit_only',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
      ...(isFreshNewEntry
        ? {
            messageOverride:
              'Certainly! Choose your preferred date and viewing time for your new ocular visit below.',
          }
        : {}),
    });
  }

  if (actionType === 'start_inquiry_with_site_visit') {
    state.flags.directBookingMode = false;
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.includeSiteVisitWithInquiry = true;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildSiteVisitFormReply(state, {
      purpose: 'visit_and_inquiry',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  if (actionType === 'submit_site_visit') {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(actionValue) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const validated = validateSiteVisitSubmission(
      parsed,
      now(),
      confirmedBookedDates,
      activeInquiryDates,
    );
    const requestedPurpose =
      parsed.purpose === 'visit_and_inquiry' || state.flags.includeSiteVisitWithInquiry
        ? 'visit_and_inquiry'
        : 'visit_only';

    if (!validated.ok) {
      return buildSiteVisitFormReply(state, {
        purpose: requestedPurpose,
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
        messageOverride: validated.error,
      });
    }

    const submission = validated.data;
    const todayManila = getManilaDateParts(now());
    const existingReference =
      typeof parsed.existingReference === 'string' && parsed.existingReference.trim()
        ? parsed.existingReference.trim().slice(0, 80)
        : undefined;
    state.client.name = submission.name;
    state.client.email = submission.email;
    state.client.phone = submission.phone;
    if (submission.facebookAccount) {
      state.client.facebookAccount = submission.facebookAccount;
    } else if (Object.prototype.hasOwnProperty.call(parsed, 'facebookAccount')) {
      state.client.facebookAccount = '';
    }
    state.flags.siteVisitStatus = 'scheduled';
    state.flags.siteVisitDate = submission.date;
    state.flags.siteVisitTimeSlot = submission.timeSlot;
    state.flags.siteVisitSpaces = submission.spaces;
    state.flags.siteVisitPhotoFileName = submission.visitorPhotoFileName;
    state.flags.siteVisitPhotoUrl = submission.visitorPhotoUrl;
    state.flags.siteVisitPreference =
      submission.date === todayManila.iso ? 'same_day' : 'other_day';

    const saved = await persistStandaloneSiteVisit({
      submission,
      settings,
      existingReference,
      now: now(),
    });
    if (!saved.ok && saved.slotFull) {
      return buildSiteVisitFormReply(state, {
        purpose: requestedPurpose,
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
        messageOverride: saved.error,
      });
    }
    const visitReference = saved.ok
      ? saved.visitReference
      : existingReference || `ZION-VST-${command.turnId.slice(0, 6).toUpperCase()}`;
    state.flags.siteVisitReference = visitReference;

    // Combined flow: Site visit is booked first -> seamlessly continue into Event Inquiry with contact info pre-filled!
    if (requestedPurpose === 'visit_and_inquiry') {
      state.flags.inquiryMode = true;
      state.flags.inquiryFinalized = false;
      state.flags.includeSiteVisitWithInquiry = true;
      state.flags.revisitingSteps = false;
      state.awaiting = null;
      const firstName = extractFirstName(submission.name) || 'there';
      const readableVisit = formatReadableIsoDate(submission.date);
      const nextStep = nextMissingInquiryStep(state);
      const reply = await renderGuidedInquiryStep(
        state,
        nextStep,
        command,
        now(),
        dependencies,
        `Your ocular visit is scheduled for ${readableVisit} at ${submission.timeSlot} (${visitReference}). Let’s continue your event inquiry, ${firstName}.`,
      );
      return {
        ...reply,
        links: [
          {
            label: 'Open Zion Map',
            href: BRAND.maps.directionsUrl,
            emphasis: 'primary',
            external: true,
          },
          { label: 'Contact Map & Guide', href: '/contact#zion-map', emphasis: 'secondary' },
        ],
      };
    }

    let visitEmailSent = false;
    let visitEmailQueued = false;
    if (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured()) {
      const visitDelivery = await dispatchZeniConfirmationEmail(
        {
          submissionKind: 'ocular_visit',
          referenceNumber: visitReference,
          conversationId: state.id,
          turnId: command.turnId,
          fullName: submission.name,
          email: submission.email,
          phone: submission.phone,
          facebookAccount: submission.facebookAccount || undefined,
          siteVisitDateIso: submission.date,
          siteVisitTimeSlot: submission.timeSlot,
          visitorPhotoFileName: submission.visitorPhotoFileName || undefined,
          visitorPhotoUrl: submission.visitorPhotoUrl || undefined,
          notes: submission.notes || undefined,
          sourceLabel: 'Zeni Virtual Concierge — Ocular Visit',
        },
        { skipInquiryUpsert: saved.ok && saved.savedToRegistry },
      ).catch(() => ({ savedToSheet: false, emailSent: false, emailQueued: false }));
      visitEmailSent = visitDelivery.emailSent;
      visitEmailQueued = visitDelivery.emailQueued;
    }

    return buildSiteVisitSummaryReply(state, {
      visitReference,
      purpose: 'visit_only',
      dateIso: submission.date,
      timeSlot: submission.timeSlot,
      spacesToTour: submission.spaces,
      notes: submission.notes || undefined,
      visitorPhotoFileName: submission.visitorPhotoFileName || undefined,
      visitorPhotoUrl: submission.visitorPhotoUrl || undefined,
      todayIso: todayManila.iso,
      confirmedBookedDates: [...confirmedBookedDates],
      savedToRegistry: saved.ok && saved.savedToRegistry,
      emailSent: visitEmailSent,
      emailQueued: visitEmailQueued,
    });
  }

  if (actionType === 'previous_inquiry_step') {
    if (actionValue === 'site_visit_date') {
      return buildSiteVisitTimingPromptReply(state, now());
    }
    if (state.flags.directBookingMode) {
      const currentBookingStep = (
        ['event', 'package', 'guests', 'date', 'confirm'].includes(actionValue)
          ? actionValue
          : (state.flags.directBookingStep ?? nextMissingDirectBookingStep(state))
      ) as GuidedBookingStepKey;
      const targetStep = getPreviousDirectBookingStep(currentBookingStep) ?? 'event';
      state.flags.directBookingStep = targetStep;
      state.flags.revisitingSteps = true;
      const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
      return buildDirectBookingStepReply(state, targetStep, {
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
        messageOverride: `Certainly${extractFirstName(state.client.name) ? `, ${extractFirstName(state.client.name)}` : ''}. You may update this booking step below.`,
      });
    }
    const currentStep = (
      ['profile', 'event', 'package', 'guests', 'date'].includes(actionValue)
        ? actionValue
        : (state.flags.inquiryStep ??
          (nextMissingInquiryStep(state) === 'complete'
            ? 'date'
            : (nextMissingInquiryStep(state) as GuidedInquiryStepKey)))
    ) as GuidedInquiryStepKey;
    const targetStep = getPreviousInquiryStep(currentStep) ?? 'profile';
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.inquiryStep = targetStep;
    state.flags.revisitingSteps = true;
    state.awaiting = null;
    const firstName = extractFirstName(state.client.name);
    const backMessages: Record<GuidedInquiryStepKey, string> = {
      profile: `No problem${firstName ? `, ${firstName}` : ''}. Here is Step 1 so you can review or edit your contact information.`,
      event: `Certainly${firstName ? `, ${firstName}` : ''}. You may choose a different celebration type below.`,
      package: `Certainly${firstName ? `, ${firstName}` : ''}. Here are your ${normalizeConciergeEventType(state.booking.eventType || 'Wedding')} package options.`,
      guests: `Certainly${firstName ? `, ${firstName}` : ''}. You may adjust your estimated guest count below.`,
      date: `Certainly${firstName ? `, ${firstName}` : ''}. You may choose another event date below.`,
    };
    return renderGuidedInquiryStep(
      state,
      targetStep,
      command,
      now(),
      dependencies,
      backMessages[targetStep],
    );
  }

  if (actionType === 'start_inquiry') {
    type StartInquiryPayload = {
      newEntry?: boolean;
      eventType?: string;
      packageName?: string;
      date?: string;
    };
    let isFreshNewEntry = false;
    let parsedInquiryPayload: StartInquiryPayload | null = null;
    if (actionValue.startsWith('{')) {
      try {
        parsedInquiryPayload = JSON.parse(actionValue) as StartInquiryPayload;
        isFreshNewEntry = parsedInquiryPayload?.newEntry === true;
      } catch {
        parsedInquiryPayload = null;
      }
    }
    if (isFreshNewEntry) {
      resetEntryFieldsForNewFlow(state);
      state.flags.inquiryTicketReference = formatConciergeTicketNumber(command.turnId);
    }
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.revisitingSteps = false;
    state.flags.siteVisitStatus = null;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    if (/^\d{4}-\d{2}-\d{2}$/.test(actionValue)) {
      const evalResult = evaluateConciergeDate(
        actionValue,
        confirmedBookedDates,
        activeInquiryDates,
      );
      if (evalResult.indicator === 'available' || evalResult.indicator === 'inquired') {
        state.booking.dates = [actionValue];
      }
    } else if (parsedInquiryPayload) {
      if (parsedInquiryPayload.eventType) {
        state.booking.eventType = normalizeConciergeEventType(parsedInquiryPayload.eventType);
      }
      if (parsedInquiryPayload.packageName) {
        state.booking.packageName = normalizeConciergePackage(
          parsedInquiryPayload.packageName,
          state.booking.eventType,
        );
      }
      if (parsedInquiryPayload.date && /^\d{4}-\d{2}-\d{2}$/.test(parsedInquiryPayload.date)) {
        state.booking.dates = [parsedInquiryPayload.date];
      }
    }
    return buildInquiryProfileStepReply(state, {
      ...(isFreshNewEntry
        ? {
            introOverride:
              'Certainly! Here is a fresh inquiry form starting at Step 1. Share your contact details below to begin.',
          }
        : {}),
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  if (actionType === 'edit_inquiry_details') {
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.inquiryStep = 'profile';
    state.flags.revisitingSteps = true;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildInquiryProfileStepReply(state, {
      introOverride: 'Update your inquiry details below.',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  if (actionType === 'update_inquiry_inline') {
    let parsed: {
      name?: string;
      email?: string;
      phone?: string;
      facebookAccount?: string;
      eventType?: string;
      packageName?: string;
      guests?: number;
      targetDate?: string;
      strictBookingParity?: boolean;
    } = {};
    try {
      parsed = JSON.parse(actionValue) as typeof parsed;
    } catch {
      parsed = {};
    }

    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const strictBookingParity = parsed.strictBookingParity === true;
    const nextName =
      typeof parsed.name === 'string'
        ? parsed.name.trim().replace(/\s+/g, ' ').slice(0, 100)
        : state.client.name;
    const nextEmail =
      typeof parsed.email === 'string'
        ? parsed.email.trim().toLowerCase().slice(0, 254)
        : state.client.email;
    const nextPhone =
      typeof parsed.phone === 'string' ? parsed.phone.trim().slice(0, 30) : state.client.phone;
    const nextFacebook =
      typeof parsed.facebookAccount === 'string'
        ? parsed.facebookAccount.trim().slice(0, 180)
        : state.client.facebookAccount;
    const nextEvent =
      typeof parsed.eventType === 'string' && parsed.eventType.trim()
        ? normalizeConciergeEventType(parsed.eventType)
        : state.booking.eventType;
    const nextPackage =
      typeof parsed.packageName === 'string' && parsed.packageName.trim()
        ? normalizeConciergePackage(parsed.packageName, nextEvent)
        : state.booking.packageName;
    const nextGuests =
      typeof parsed.guests === 'number' &&
      Number.isFinite(parsed.guests) &&
      parsed.guests >= 10 &&
      parsed.guests <= 500
        ? Math.round(parsed.guests)
        : state.booking.guests;
    const nextDate =
      typeof parsed.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.targetDate)
        ? parsed.targetDate
        : (state.booking.dates[0] ?? '');

    const inlineContactError = strictBookingParity
      ? validateFullName(nextName) ||
        validateEmail(nextEmail) ||
        (!isValidInquiryPhone(nextPhone) ? 'Please provide a valid active mobile number.' : null) ||
        validateFacebookAccount(nextFacebook)
      : nextName.length < 2 || !isValidInquiryEmail(nextEmail) || !isValidInquiryPhone(nextPhone)
        ? 'Please provide a valid full name, email address, and mobile number.'
        : null;

    if (inlineContactError) {
      const reply = buildFinalizedInquirySummaryReply(state, {
        savedToSheet: false,
        emailSent: false,
        promptSiteVisit: false,
        confirmedBookedDates,
        activeInquiryDates,
      });
      return {
        ...reply,
        message: inlineContactError,
      };
    }

    if (nextDate) {
      const todayManila = getManilaDateParts(now());
      const dateEval = evaluateConciergeDate(nextDate, confirmedBookedDates, activeInquiryDates);
      if (
        nextDate < todayManila.iso ||
        (dateEval.indicator !== 'available' && dateEval.indicator !== 'inquired')
      ) {
        const reply = buildFinalizedInquirySummaryReply(state, {
          savedToSheet: false,
          emailSent: false,
          promptSiteVisit: false,
          confirmedBookedDates,
          activeInquiryDates,
        });
        return {
          ...reply,
          message: `${dateEval.readable} is unavailable (${dateEval.label}). Please choose another open date.`,
        };
      }
    }

    state.client.name = nextName;
    state.client.email = nextEmail;
    state.client.phone = nextPhone;
    state.client.facebookAccount = nextFacebook;
    if (nextEvent) state.booking.eventType = nextEvent;
    if (nextPackage) state.booking.packageName = nextPackage;
    if (nextGuests) state.booking.guests = nextGuests;
    if (nextDate) state.booking.dates = [nextDate];

    return renderGuidedInquiryStep(state, 'complete', command, now(), dependencies, undefined, {
      promptSiteVisit: false,
    });
  }

  if (actionType === 'submit_complete_inquiry') {
    let parsed: {
      name?: string;
      email?: string;
      phone?: string;
      facebookAccount?: string;
      eventType?: string;
      packageName?: string;
      guests?: number;
      targetDate?: string;
      notes?: string;
      strictBookingParity?: boolean;
    } = {};
    try {
      parsed = JSON.parse(actionValue) as typeof parsed;
    } catch {
      parsed = {};
    }

    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const strictBookingParity = parsed.strictBookingParity === true;
    const cleanName = (parsed.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 100);
    const cleanEmail = (parsed.email ?? '').trim().toLowerCase().slice(0, 254);
    const cleanPhone = (parsed.phone ?? '').trim().slice(0, 30);
    const cleanFacebook = (parsed.facebookAccount ?? '').trim().slice(0, 180);
    const cleanEvent = normalizeConciergeEventType(parsed.eventType || 'Wedding');
    const cleanPackage = normalizeConciergePackage(
      parsed.packageName || 'Zion Classic',
      cleanEvent,
    );
    const cleanGuests =
      typeof parsed.guests === 'number' && Number.isFinite(parsed.guests)
        ? Math.round(parsed.guests)
        : 0;
    const cleanDate = (parsed.targetDate ?? '').trim();
    const cleanNotes = (parsed.notes ?? '').trim().slice(0, 260);

    const validationError =
      (strictBookingParity
        ? validateFullName(cleanName)
        : cleanName.length < 2
          ? 'Please enter your full name.'
          : null) ||
      validateEmail(cleanEmail) ||
      (!isValidInquiryPhone(cleanPhone) ? 'Please enter a valid active mobile number.' : null) ||
      (strictBookingParity ? validateFacebookAccount(cleanFacebook) : null) ||
      (cleanGuests < 10 || cleanGuests > 500
        ? 'Please enter an estimated guest count between 10 and 500.'
        : null) ||
      (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ? 'Please select a valid target event date.' : null);

    if (validationError) {
      return buildInquiryProfileStepReply(state, {
        introOverride: validationError,
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
      });
    }

    const todayManila = getManilaDateParts(now());
    const dateEval = evaluateConciergeDate(cleanDate, confirmedBookedDates, activeInquiryDates);
    if (
      cleanDate < todayManila.iso ||
      (dateEval.indicator !== 'available' && dateEval.indicator !== 'inquired')
    ) {
      return buildInquiryProfileStepReply(state, {
        introOverride: `${dateEval.readable} is unavailable (${dateEval.label}). Please choose another open date.`,
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
      });
    }

    state.client.name = cleanName;
    state.client.email = cleanEmail;
    state.client.phone = cleanPhone;
    state.client.facebookAccount = cleanFacebook;
    state.booking.eventType = cleanEvent;
    state.booking.packageName = cleanPackage;
    state.booking.guests = cleanGuests;
    state.booking.dates = [cleanDate];
    if (cleanNotes) state.booking.specialRequests = cleanNotes;
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.revisitingSteps = false;
    state.awaiting = null;

    return renderGuidedInquiryStep(state, 'complete', command, now(), dependencies, undefined, {
      promptSiteVisit: false,
    });
  }

  if (actionType === 'submit_inquiry_profile') {
    let parsed: { name?: string; email?: string; phone?: string; facebookAccount?: string } = {};
    try {
      parsed = JSON.parse(actionValue) as {
        name?: string;
        email?: string;
        phone?: string;
        facebookAccount?: string;
      };
    } catch {
      parsed = {};
    }
    const cleanName = (parsed.name ?? '').trim().slice(0, 100);
    const cleanEmail = (parsed.email ?? '').trim().toLowerCase().slice(0, 254);
    const cleanPhone = (parsed.phone ?? '').trim().slice(0, 30);
    const cleanFacebook = (parsed.facebookAccount ?? '').trim().slice(0, 180);

    if (
      cleanName.length < 2 ||
      !isValidInquiryEmail(cleanEmail) ||
      !isValidInquiryPhone(cleanPhone)
    ) {
      const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
      return buildInquiryProfileStepReply(state, {
        introOverride:
          'Please make sure your full name, active email address, and active mobile number are complete and valid before continuing.',
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
      });
    }

    state.client.name = cleanName;
    state.client.email = cleanEmail;
    state.client.phone = cleanPhone;
    state.client.facebookAccount = cleanFacebook;
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.awaiting = null;
    return advanceGuidedInquiry(state, command, now(), dependencies, 'profile');
  }

  if (actionType === 'select_event_type' && actionValue) {
    const nextEvent = normalizeConciergeEventType(actionValue);
    if (nextEvent !== state.booking.eventType) {
      state.booking.packageName = '';
      state.booking.packageId = '';
    }
    state.booking.eventType = nextEvent;
    if (state.flags.directBookingMode) {
      return advanceDirectBooking(state, now(), 'event');
    }
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    return advanceGuidedInquiry(state, command, now(), dependencies, 'event');
  }

  if (actionType === 'compare_packages') {
    return runPackageComparisonTurn({
      state,
      command: {
        ...command,
        question: `Compare all ${normalizeConciergeEventType(state.booking.eventType || 'Wedding')} packages`,
      },
      sources,
      inInquiryFlow: true,
      dependencies,
    });
  }

  if (actionType === 'select_inquiry_package' && actionValue) {
    state.booking.packageName = normalizeConciergePackage(actionValue, state.booking.eventType);
    if (state.flags.directBookingMode) {
      return advanceDirectBooking(state, now(), 'package');
    }
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    return advanceGuidedInquiry(state, command, now(), dependencies, 'package');
  }

  if (actionType === 'select_guests' && actionValue) {
    const parsedGuests = Number.parseInt(actionValue, 10);
    if (Number.isFinite(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 10000) {
      state.booking.guests = parsedGuests;
      if (state.flags.directBookingMode) {
        return advanceDirectBooking(state, now(), 'guests');
      }
      state.flags.inquiryMode = true;
      state.flags.inquiryFinalized = false;
      return advanceGuidedInquiry(state, command, now(), dependencies, 'guests');
    }
    if (state.flags.directBookingMode) {
      return buildDirectBookingStepReply(state, 'guests', { now: now() });
    }
    return buildGuestSelectorStepReply(state);
  }

  if (actionType === 'select_event_date' && /^\d{4}-\d{2}-\d{2}$/.test(actionValue)) {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const evaluation = evaluateConciergeDate(actionValue, confirmedBookedDates, activeInquiryDates);
    if (evaluation.indicator !== 'available' && evaluation.indicator !== 'inquired') {
      if (state.flags.directBookingMode) {
        return buildDirectBookingStepReply(state, 'date', {
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
          messageOverride: `${evaluation.readable} is unavailable (${evaluation.label}). Please choose an open date from the calendar below.`,
        });
      }
      return buildCalendarStepReply(state, {
        mode: 'select_inquiry_date',
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
        highlightedDate: actionValue,
        messageOverride: `${evaluation.readable} is unavailable (${evaluation.label}). Please choose an open date from the calendar below.`,
      });
    }
    state.booking.dates = [actionValue];
    if (state.flags.directBookingMode) {
      return advanceDirectBooking(state, now(), 'date');
    }
    state.flags.inquiryMode = true;
    return advanceGuidedInquiry(state, command, now(), dependencies, 'date');
  }

  // Post-inquiry site visit interactive buttons
  if (actionType === 'site_visit_decision') {
    if (actionValue === 'yes') {
      return buildSiteVisitTimingPromptReply(state, now());
    }
    return buildSiteVisitDeclinedReply(state);
  }

  if (actionType === 'site_visit_timing') {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    if (actionValue === 'same_day') {
      const todayManila = getManilaDateParts(now());
      const reply = buildSiteVisitConfirmedReply(state, {
        dateIso: todayManila.iso,
        preference: 'same_day',
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
      });
      if (state.flags.siteVisitStatus === 'scheduled') {
        void syncSiteVisitUpdate(state, command.turnId, dependencies);
      }
      return reply;
    }
    state.flags.siteVisitStatus = 'awaiting_date';
    return buildCalendarStepReply(state, {
      mode: 'select_site_visit_date',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  if (actionType === 'select_site_visit_date' && /^\d{4}-\d{2}-\d{2}$/.test(actionValue)) {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const todayManila = getManilaDateParts(now());
    const reply = buildSiteVisitConfirmedReply(state, {
      dateIso: actionValue,
      preference: actionValue === todayManila.iso ? 'same_day' : 'other_day',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
    if (state.flags.siteVisitStatus === 'scheduled') {
      void syncSiteVisitUpdate(state, command.turnId, dependencies);
    }
    return reply;
  }

  if (actionType === 'decline' && (state.flags.inquiryMode || state.flags.directBookingMode)) {
    state.flags.inquiryMode = false;
    state.flags.inquiryStep = null;
    state.flags.directBookingMode = false;
    state.flags.directBookingStep = null;
    state.flags.revisitingSteps = false;
    const firstName = extractFirstName(state.client.name);
    return {
      kind: 'discovery',
      message: `Of course${firstName ? `, ${firstName}` : ''}. Take all the time you need. Feel free to ask any questions about Zion Events Place, and let me know whenever you would like to continue.`,
      sources: [],
      suggestions: ['Packages', 'Facilities', 'Event Calendar', 'Arrange Ocular Visit'],
      actions: [],
      context: conversationSummary(state),
    };
  }

  // 2. Natural-language Step 1 return / fresh clean inquiry form / jump to previous step.
  //    Works seamlessly from ANY inquiry step, after completion, or anywhere in chat!
  if (!command.action && isReturnToFirstStepIntent(text)) {
    if (isFreshCleanInquiryFormIntent(text)) {
      resetInquiryFormFields(state);
      return buildInquiryProfileStepReply(state, {
        introOverride:
          'Certainly. I have prepared a fresh, clean inquiry form starting right at Step 1. Please fill in your basic contact details below to begin.',
      });
    }
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.inquiryStep = 'profile';
    state.flags.revisitingSteps = true;
    state.flags.siteVisitStatus = null;
    state.awaiting = null;
    const firstName = extractFirstName(state.client.name);
    return buildInquiryProfileStepReply(state, {
      introOverride: `Of course${firstName ? `, ${firstName}` : ''}. I have brought you right back to Step 1 of the inquiry form so you can review or update your details from the beginning.`,
    });
  }

  if (!command.action && state.flags.inquiryMode && !state.flags.inquiryFinalized) {
    const activeStep =
      state.flags.inquiryStep ??
      (nextMissingInquiryStep(state) === 'complete'
        ? 'date'
        : (nextMissingInquiryStep(state) as GuidedInquiryStepKey));
    const jumpedStep = detectRequestedInquiryStepJump(text, activeStep);
    if (jumpedStep) {
      state.flags.inquiryStep = jumpedStep;
      state.flags.revisitingSteps = true;
      return renderGuidedInquiryStep(
        state,
        jumpedStep,
        command,
        now(),
        dependencies,
        `Certainly${extractFirstName(state.client.name) ? `, ${extractFirstName(state.client.name)}` : ''}. Here is that step of your inquiry form.`,
      );
    }
  }

  // 3. Natural-language Post-Inquiry Site Visit follow-up handling.
  if (!command.action && state.flags.inquiryFinalized && state.flags.siteVisitStatus) {
    if (state.flags.siteVisitStatus === 'prompted') {
      const decision = parseSiteVisitDecision(text);
      if (decision === 'no') {
        return buildSiteVisitDeclinedReply(state);
      }
      if (decision === 'yes') {
        // If they already said "yes, today" or "yes, on December 10, 2026", handle smoothly!
        const immediateTiming = parseSiteVisitTiming(text);
        const directDate = captureSlots(state, text, sources, now()).date;
        if (immediateTiming === 'same_day' || directDate) {
          const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
          const todayManila = getManilaDateParts(now());
          const chosenIso = directDate ?? todayManila.iso;
          const reply = buildSiteVisitConfirmedReply(state, {
            dateIso: chosenIso,
            preference: chosenIso === todayManila.iso ? 'same_day' : 'other_day',
            now: now(),
            confirmedBookedDates,
            activeInquiryDates,
          });
          if (reply.context?.siteVisitStatus === 'scheduled') {
            void syncSiteVisitUpdate(state, command.turnId, dependencies);
          }
          return reply;
        }
        return buildSiteVisitTimingPromptReply(state, now());
      }
    } else if (state.flags.siteVisitStatus === 'awaiting_timing') {
      const timing = parseSiteVisitTiming(text);
      const directDate = captureSlots(state, text, sources, now()).date;
      if (timing === 'same_day' || directDate) {
        const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
        const todayManila = getManilaDateParts(now());
        const chosenIso = directDate ?? todayManila.iso;
        const reply = buildSiteVisitConfirmedReply(state, {
          dateIso: chosenIso,
          preference: chosenIso === todayManila.iso ? 'same_day' : 'other_day',
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
        });
        if (reply.context?.siteVisitStatus === 'scheduled') {
          void syncSiteVisitUpdate(state, command.turnId, dependencies);
        }
        return reply;
      }
      if (timing === 'other_day') {
        state.flags.siteVisitStatus = 'awaiting_date';
        const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
        return buildCalendarStepReply(state, {
          mode: 'select_site_visit_date',
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
        });
      }
      if (parseSiteVisitDecision(text) === 'no') {
        return buildSiteVisitDeclinedReply(state);
      }
    } else if (state.flags.siteVisitStatus === 'awaiting_date') {
      const directDate = captureSlots(state, text, sources, now()).date;
      if (directDate) {
        const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
        const todayManila = getManilaDateParts(now());
        const reply = buildSiteVisitConfirmedReply(state, {
          dateIso: directDate,
          preference: directDate === todayManila.iso ? 'same_day' : 'other_day',
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
        });
        if (reply.context?.siteVisitStatus === 'scheduled') {
          void syncSiteVisitUpdate(state, command.turnId, dependencies);
        }
        return reply;
      }
      if (parseSiteVisitTiming(text) === 'same_day') {
        const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
        const todayManila = getManilaDateParts(now());
        const reply = buildSiteVisitConfirmedReply(state, {
          dateIso: todayManila.iso,
          preference: 'same_day',
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
        });
        if (reply.context?.siteVisitStatus === 'scheduled') {
          void syncSiteVisitUpdate(state, command.turnId, dependencies);
        }
        return reply;
      }
      if (parseSiteVisitDecision(text) === 'no') {
        return buildSiteVisitDeclinedReply(state);
      }
    }
  }

  // 4. Explicit 24-hour inquiry edits.
  if (!command.action && isExplicitInquiryEditCommand(text)) {
    const editResult = applyPassiveSlots();
    if (isInquiryComplete(state) && state.flags.inquiryFinalized) {
      const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
      let delivery = { savedToSheet: false, emailSent: false };
      let emailQueued = false;
      if (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured()) {
        const res = await finalizeInquiryViaN8n({ state, turnId: command.turnId });
        delivery = res;
        if (!res.emailSent) {
          const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
          emailQueued = (await enqueuePendingInquiryFinalization(payload, res.errorMessage)).queued;
        }
      }
      return buildFinalizedInquirySummaryReply(state, {
        savedToSheet: delivery.savedToSheet,
        emailSent: delivery.emailSent,
        emailQueued,
        confirmedBookedDates,
        activeInquiryDates,
      });
    }
    return buildInquirySummaryReply(state, editResult.summaryText);
  }

  const intent = receptionistIntent(text);

  // 5. Natural-language handling while inside the guided inquiry flow.
  if (!command.action && state.flags.inquiryMode && !state.flags.inquiryFinalized) {
    if (/^(?:cancel|stop|not now|maybe later|just browsing|never mind)[!.\s]*$/i.test(text)) {
      state.flags.inquiryMode = false;
      state.flags.inquiryStep = null;
      state.flags.revisitingSteps = false;
      const firstName = extractFirstName(state.client.name);
      return {
        kind: 'discovery',
        message: `Of course${firstName ? `, ${firstName}` : ''}. I have paused the inquiry form for now. Please let me know if you have any questions about our venues, packages, or policies.`,
        sources: [],
        suggestions: ['Packages', 'Facilities', 'Event Calendar', 'Visiting Hours'],
        actions: [],
        context: conversationSummary(state),
      };
    }

    const activeStep =
      state.flags.inquiryStep ??
      (nextMissingInquiryStep(state) === 'complete'
        ? 'date'
        : (nextMissingInquiryStep(state) as GuidedInquiryStepKey));

    // Step 3: Allow clients to select a package, compare all or custom packages cleanly
    // WITHOUT rendering a redundant giant package form below the comparison!
    if (activeStep === 'package') {
      if (isPackageComparisonQuestion(text)) {
        return runPackageComparisonTurn({
          state,
          command,
          sources,
          inInquiryFlow: true,
          dependencies,
        });
      }

      const tierMatch = text.match(
        /\b(Zion\s+Classic|Zion\s+Premium\s+Hassle-?Free|Zion\s+Premium|Zion\s+Ultimate|Intimate\s+Wedding|Zion\s+Essential|Zion\s+Prestige|Classic\s+Gender\s+Reveal|Premium\s+Gender\s+Reveal|Starry\s+Night|Christening\s+Package|Venue\s+Only|Zion\s+Signature|Zion\s+Grand|Custom\s+Proposal)\b/i,
      );
      if (
        tierMatch &&
        !/\?|\b(compare|difference|differentiate|what|which|how|include|tell)\b/i.test(text)
      ) {
        state.booking.packageName = normalizeConciergePackage(
          tierMatch[1],
          state.booking.eventType,
        );
        return advanceGuidedInquiry(state, command, now(), dependencies, 'package');
      }

      // Only intercept package-specific questions here — NEVER hijack unrelated questions
      // (such as visiting hours, directions, or out-of-scope requests) and NEVER re-attach
      // the full Step 3 package form beneath Zeni's answer.
      const isPackageDetailQuestion =
        /\b(package\w*|inclusion\w*|price\w*|pricing|rate\w*|cost\w*|magkano|presyo|food|catering|menu|photo|video|sde|styl\w*|led\s*wall|fireworks|hmua|cake|grazing|photobooth|tier\w*|classic|premium|ultimate|essential|prestige|intimate|venue\s+only)\b/i.test(
          text,
        );
      if (
        isPackageDetailQuestion &&
        !['off_topic', 'manipulation', 'sensitive', 'abuse', 'comparison'].includes(intent)
      ) {
        const resumeAction: ReceptionistAction = {
          type: 'previous_inquiry_step',
          label: 'Back to Package Choices',
          value: 'guests',
        };
        const canTryN8n =
          Boolean(dependencies.executeN8nTurn) ||
          (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured());
        if (canTryN8n) {
          const runner = dependencies.executeN8nTurn ?? executeN8nReceptionistTurn;
          const automated = await runner({ state, command, sources });
          if (automated.status === 'ok') {
            triggerPendingInquiryFlushIfDue();
            return {
              ...automated.reply,
              actions: [...(automated.reply.actions ?? []), resumeAction],
              context: conversationSummary(state),
            };
          }
          if (automated.status === 'degraded') {
            const fallbackAnswer = buildFallbackConciergeReply({
              state,
              question: text,
              sources,
              now: now(),
              isDegradedOutage: true,
            });
            return {
              ...fallbackAnswer,
              actions: [...(fallbackAnswer.actions ?? []), resumeAction],
            };
          }
        }
        const localAnswer = buildFallbackConciergeReply({
          state,
          question: text,
          sources,
          now: now(),
          isDegradedOutage: false,
        });
        return {
          ...localAnswer,
          actions: [...(localAnswer.actions ?? []), resumeAction],
        };
      }
    }

    // Step 2: Accept typed event choice directly.
    if (activeStep === 'event') {
      const prevEvent = state.booking.eventType;
      applyPassiveSlots();
      if (state.booking.eventType && state.booking.eventType !== prevEvent) {
        state.booking.eventType = normalizeConciergeEventType(state.booking.eventType);
        return advanceGuidedInquiry(state, command, now(), dependencies, 'event');
      }
    }

    // Step 4: Accept typed guest count (e.g., "120" or "120 guests").
    if (activeStep === 'guests') {
      const numMatch =
        text.match(/\b(\d{2,4})\s*(?:guests?|pax|people|persons?)?\b/i)?.[1] ??
        (/^\d{2,4}$/.test(text) ? text : undefined);
      if (numMatch && !/\?/.test(text)) {
        const count = Number.parseInt(numMatch, 10);
        if (count >= 10 && count <= 500) {
          state.booking.guests = count;
          return advanceGuidedInquiry(state, command, now(), dependencies, 'guests');
        }
      }
    }

    // Step 5: Accept typed event date.
    if (activeStep === 'date') {
      const prevDate = state.booking.dates[0];
      applyPassiveSlots();
      const newDate = state.booking.dates[0];
      if (newDate && newDate !== prevDate) {
        const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
        const evalResult = evaluateConciergeDate(newDate, confirmedBookedDates, activeInquiryDates);
        if (evalResult.indicator === 'available' || evalResult.indicator === 'inquired') {
          return advanceGuidedInquiry(state, command, now(), dependencies, 'date');
        }
        state.booking.dates = [];
        return buildCalendarStepReply(state, {
          mode: 'select_inquiry_date',
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
          highlightedDate: newDate,
          messageOverride: `${evalResult.readable} is unavailable (${evalResult.label}). Please choose an open date from the calendar below.`,
        });
      }
    }
  }

  // 5b. Natural-language handling while inside the Direct Event Booking flow.
  if (!command.action && state.flags.directBookingMode && !state.flags.directBookingFinalized) {
    if (/^(?:cancel|stop|not now|maybe later|just browsing|never mind)[!.\s]*$/i.test(text)) {
      state.flags.directBookingMode = false;
      state.flags.directBookingStep = null;
      state.flags.revisitingSteps = false;
      const firstName = extractFirstName(state.client.name);
      return {
        kind: 'discovery',
        message: `Of course${firstName ? `, ${firstName}` : ''}. I have paused your direct booking for now—let me know whenever you are ready to continue or explore packages.`,
        sources: [],
        suggestions: ['Book an Event', 'Arrange Ocular Visit', 'Packages', 'Event Calendar'],
        actions: [],
        context: conversationSummary(state),
      };
    }

    const activeBookingStep = state.flags.directBookingStep ?? nextMissingDirectBookingStep(state);

    if (activeBookingStep === 'package') {
      if (isPackageComparisonQuestion(text)) {
        return runPackageComparisonTurn({
          state,
          command,
          sources,
          inInquiryFlow: true,
          dependencies,
        });
      }
      const tierMatch = text.match(
        /\b(Zion\s+Classic|Zion\s+Premium\s+Hassle-?Free|Zion\s+Premium|Zion\s+Ultimate|Intimate\s+Wedding|Zion\s+Essential|Zion\s+Prestige|Classic\s+Gender\s+Reveal|Premium\s+Gender\s+Reveal|Starry\s+Night|Christening\s+Package|Venue\s+Only|Zion\s+Signature|Zion\s+Grand|Custom\s+Proposal)\b/i,
      );
      if (
        tierMatch &&
        !/\?|\b(compare|difference|differentiate|what|which|how|include|tell)\b/i.test(text)
      ) {
        state.booking.packageName = normalizeConciergePackage(
          tierMatch[1],
          state.booking.eventType,
        );
        return advanceDirectBooking(state, now(), 'package');
      }
    }

    if (activeBookingStep === 'event') {
      const prevEvent = state.booking.eventType;
      applyPassiveSlots();
      if (state.booking.eventType && state.booking.eventType !== prevEvent) {
        state.booking.eventType = normalizeConciergeEventType(state.booking.eventType);
        return advanceDirectBooking(state, now(), 'event');
      }
    }

    if (activeBookingStep === 'guests') {
      const numMatch =
        text.match(/\b(\d{2,4})\s*(?:guests?|pax|people|persons?)?\b/i)?.[1] ??
        (/^\d{2,4}$/.test(text) ? text : undefined);
      if (numMatch && !/\?/.test(text)) {
        const count = Number.parseInt(numMatch, 10);
        if (count >= 10 && count <= 500) {
          state.booking.guests = count;
          return advanceDirectBooking(state, now(), 'guests');
        }
      }
    }

    if (activeBookingStep === 'date') {
      const prevDate = state.booking.dates[0];
      applyPassiveSlots();
      const newDate = state.booking.dates[0];
      if (newDate && newDate !== prevDate) {
        const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
        const evalResult = evaluateConciergeDate(newDate, confirmedBookedDates, activeInquiryDates);
        if (evalResult.indicator === 'available' || evalResult.indicator === 'inquired') {
          return advanceDirectBooking(state, now(), 'date');
        }
        state.booking.dates = [];
        return buildDirectBookingStepReply(state, 'date', {
          now: now(),
          confirmedBookedDates,
          activeInquiryDates,
          messageOverride: `${evalResult.readable} is unavailable (${evalResult.label}). Please choose an open date from the calendar below.`,
        });
      }
    }
  }

  // 6. Natural-language internal package comparison OUTSIDE the inquiry form!
  if (!command.action && isPackageComparisonQuestion(text)) {
    applyPassiveSlots();
    const compared = await runPackageComparisonTurn({
      state,
      command,
      sources,
      inInquiryFlow: false,
      dependencies,
    });
    return enrichReplyWithVisualsAndLinks(compared, text);
  }

  // 7a. Combined Intent: Client wants BOTH to inquire AND arrange a site visit first!
  if (!command.action && isInquiryWithSiteVisitIntent(text)) {
    applyPassiveSlots();
    state.flags.directBookingMode = false;
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.includeSiteVisitWithInquiry = true;
    state.flags.revisitingSteps = false;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildSiteVisitFormReply(state, {
      purpose: 'visit_and_inquiry',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  // 7b. Standalone Site Visit ONLY: Client wants to arrange/book a site visit WITHOUT filling out an inquiry form!
  if (!command.action && isStandaloneSiteVisitIntent(text)) {
    applyPassiveSlots();
    state.flags.directBookingMode = false;
    state.flags.inquiryMode = false;
    state.flags.includeSiteVisitWithInquiry = false;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildSiteVisitFormReply(state, {
      purpose: 'visit_only',
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  // 7c. Direct Event Booking (and Venue Only) inside Zeni!
  if (!command.action && isDirectBookingIntent(text)) {
    applyPassiveSlots();
    if (/\bvenue\s*only\b/i.test(text)) {
      state.booking.eventType = 'Venue Only';
      state.booking.packageName = 'Venue Only';
    }
    state.flags.directBookingMode = true;
    state.flags.directBookingFinalized = false;
    state.flags.inquiryMode = false;
    state.flags.inquiryStep = null;
    state.flags.revisitingSteps = false;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildBookingJourneyReply(state, {
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  // 7d. Natural-language trigger: Client explicitly says they want to inquire.
  if (!command.action && isStartInquiryIntent(text)) {
    applyPassiveSlots();
    state.flags.directBookingMode = false;
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.includeSiteVisitWithInquiry = false;
    state.flags.revisitingSteps = false;
    state.flags.siteVisitStatus = null;
    state.awaiting = null;
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return buildInquiryProfileStepReply(state, {
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
    });
  }

  // 8. Recall completed inquiry summary cleanly with the modern interactive card.
  if (!command.action && isInquiryRecallRequest(text)) {
    applyPassiveSlots();
    if (isInquiryComplete(state)) {
      const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
      return buildFinalizedInquirySummaryReply(state, {
        savedToSheet: state.flags.inquiryFinalized,
        emailSent: state.flags.inquiryFinalized,
        promptSiteVisit: false,
        confirmedBookedDates,
        activeInquiryDates,
      });
    }
    return buildInquirySummaryReply(state);
  }

  // 9. Live interactive full-year calendar when asking about date availability or calendar status.
  const hasExplicitTimeWindow =
    /\b(?:\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))\s*(?:to|-|–)\s*(?:\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))\b/i.test(
      text,
    );
  if (
    !command.action &&
    !hasExplicitTimeWindow &&
    (isCalendarOrDateInquiry(text) || isMonthlyCalendarStatusRequest(text))
  ) {
    applyPassiveSlots();
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const askedDate = state.booking.dates[0];
    if (askedDate) {
      const evalResult = evaluateConciergeDate(askedDate, confirmedBookedDates, activeInquiryDates);
      if (evalResult.indicator !== 'available' && evalResult.indicator !== 'inquired') {
        state.booking.dates = [];
      }
    }
    return buildCalendarStepReply(state, {
      mode: 'browse',
      question: text,
      now: now(),
      confirmedBookedDates,
      activeInquiryDates,
      highlightedDate: askedDate,
      promptToInquire: true,
    });
  }

  // 10. Standard conversational Q&A delegated to n8n / Gemini AI Concierge.
  //     When automation/Gemini is degraded or unreachable, seamlessly switch to Zeni's
  //     powerful local Fallback Brain with a clear, direct, reassuring notice!
  const canDelegateToN8n =
    (Boolean(dependencies.executeN8nTurn) ||
      (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured())) &&
    !command.action &&
    !state.pendingChanges.length &&
    !state.flags.needsHuman &&
    ![
      'manipulation',
      'sensitive',
      'abuse',
      'human',
      'complaint',
      'reschedule',
      'cancel',
      'off_topic',
      'comparison',
    ].includes(intent);

  if (canDelegateToN8n) {
    applyPassiveSlots();
    const runner = dependencies.executeN8nTurn ?? executeN8nReceptionistTurn;
    let remoteResult: N8nTurnExecutionResult;
    try {
      remoteResult = await runner({
        state,
        command,
        sources,
      });
    } catch {
      remoteResult = { status: 'degraded', reason: 'Automation runner threw an unexpected error.' };
    }

    if (remoteResult.status === 'ok') {
      triggerPendingInquiryFlushIfDue(true);
      state.awaiting = null;
      if (state.booking.status === 'collecting') {
        state.booking.intent = null;
        state.booking.status = 'none';
      }
      if (intent === 'greeting') {
        remoteResult.reply.kind = 'greeting';
      }
      remoteResult.reply.context = conversationSummary(state);
      return enrichReplyWithVisualsAndLinks(remoteResult.reply, text);
    }

    if (remoteResult.status === 'degraded') {
      const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
      const fallbackReply = buildFallbackConciergeReply({
        state,
        question: text,
        sources,
        now: now(),
        confirmedBookedDates,
        activeInquiryDates,
        isDegradedOutage: true,
      });
      return enrichReplyWithVisualsAndLinks(fallbackReply, text);
    }
  }

  // 11. Local deterministic pipeline (also used in NODE_ENV === 'test' without n8n).
  if (!command.action && !state.awaiting) {
    const localTone = detectConversationTone(text);
    if (localTone === 'playful' || localTone === 'sympathetic' || localTone === 'empathetic') {
      const expressiveReply = buildFallbackConciergeReply({
        state,
        question: text,
        sources,
        now: now(),
        isDegradedOutage: false,
      });
      return enrichReplyWithVisualsAndLinks(expressiveReply, text);
    }
  }

  if (!command.action && isMonthlyCalendarStatusRequest(text)) {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    return enrichReplyWithVisualsAndLinks(
      buildMonthlyCalendarStatusReply(state, text, now(), confirmedBookedDates, activeInquiryDates),
      text,
    );
  }

  if (!command.action && !state.awaiting && isOcularVisitRequest(text)) {
    applyPassiveSlots();
    const { confirmedBookedDates } = await loadCalendarStatusSets(now());
    return enrichReplyWithVisualsAndLinks(
      buildOcularVisitReply(state, text, now(), confirmedBookedDates),
      text,
    );
  }

  const plan = planReceptionistTurn(state, command, sources, now());
  if (!plan.effect) {
    plan.reply.message = sanitizeConciergeText(plan.reply.message, {
      stripLeadingGreeting: state.turn > 1 && plan.reply.kind !== 'greeting',
    });
    return enrichReplyWithVisualsAndLinks(plan.reply, text);
  }

  if (plan.effect.type === 'escalation') {
    try {
      const reference = await (dependencies.submitEscalation ?? submitReceptionistEscalation)(
        state,
        operationId(state.id, command.turnId),
        settings,
      );
      state.escalationReference = reference;
      state.flags.needsHuman = false;
      state.stage = 'S7';
      return {
        kind: 'escalation',
        message: `Your inquiry has been saved in the Zion staff inbox as ${reference}. This does not create a reservation or confirm email delivery; please use the Contact page if you need another way to reach the team.`,
        sources: [],
        suggestions: [],
        actions: [],
      };
    } catch {
      console.error('[receptionist] Staff inquiry submission could not be verified.');
      return {
        kind: 'handoff',
        message:
          'I could not verify that your inquiry reached the staff inbox, so I will not say it has been sent. Your details remain in this short-lived conversation; please contact the team directly below.',
        sources: [],
        suggestions: [],
        actions: [],
      };
    }
  }

  let request: ReceptionistBookingRequest;
  try {
    request = makeBookingRequest(state, command, sources, now());
  } catch {
    state.booking.status = 'manual_review';
    state.flags.needsHuman = true;
    state.flags.reason = 'service_details_review';
    return {
      kind: 'handoff',
      message:
        'The booking team needs to verify the service or ownership details before this request can proceed. Would you like help preparing an inquiry?',
      sources: [],
      suggestions: [],
      actions: [{ type: 'request_human', label: 'Ask the Zion team' }],
    };
  }
  request = await canonicalBookingRequest(request);
  state.booking.requestId = request.requestId;
  const adapter = createReceptionistBookingAdapter({ ledger: bookingRequestLedger });
  const dispatch = createReceptionistOrchestrationDispatch({ booking: adapter });
  const execute = dependencies.executeBooking ?? dispatch.execute;
  let result = await execute(request);
  if (result.status === 'ERROR' && result.retryable && (result.retryAfterSeconds ?? 1) <= 2) {
    const delayMs = (result.retryAfterSeconds ?? 1) * 1000;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    result = await execute(request);
  }
  return bookingResultReply(state, request, result, sources, now());
}
