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
  resetInquiryFormFields,
  type GuidedInquiryStep,
} from '@/lib/chatbot/inquiry-flow';
import { buildIntelligentPackageComparison } from '@/lib/chatbot/package-comparison';
import { extractFirstName, sanitizeConciergeText } from '@/lib/chatbot/format-reply';
import { conversationSummary, type ReceptionistConversation } from '@/lib/chatbot/conversation';
import { enrichReplyWithVisualsAndLinks } from '@/lib/chatbot/visual-cards';
import type {
  ChatReply,
  ChatSource,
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
import { submitReceptionistEscalation } from './escalation';
import {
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
): Promise<ChatReply> {
  if (step === 'profile') {
    return buildInquiryProfileStepReply(
      state,
      messageOverride ? { introOverride: messageOverride } : {},
    );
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
    delivery = await dependencies.finalizeInquiry({ state, turnId: command.turnId });
    if (!delivery.emailSent) {
      automationFailed = true;
      const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
      const queuedResult = await enqueuePendingInquiryFinalization(
        payload,
        delivery.errorMessage || 'Email automation temporarily unavailable; queued for auto-send.',
      );
      emailQueued = queuedResult.queued;
    }
  } else if (process.env.NODE_ENV !== 'test' && isN8nWebhookConfigured()) {
    delivery = await finalizeInquiryViaN8n({ state, turnId: command.turnId });
    if (delivery.emailSent) {
      triggerPendingInquiryFlushIfDue(true);
    } else {
      automationFailed = true;
      const payload = await buildInquiryFinalizationPayload({ state, turnId: command.turnId });
      const queuedResult = await enqueuePendingInquiryFinalization(
        payload,
        delivery.errorMessage || 'Automation temporarily unavailable; queued for automatic email.',
      );
      emailQueued = queuedResult.queued;
    }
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
    confirmedBookedDates,
    activeInquiryDates,
  });

  return automationFailed ? withOutageBanner(state, summaryReply) : summaryReply;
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
    const remote = await runner({ state, command, sources });
    if (remote.status === 'ok') {
      triggerPendingInquiryFlushIfDue();
      return {
        kind: 'answer',
        message: remote.reply.message,
        sources: [],
        suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Site Visit', 'Payment Schedule'],
        actions: localComparison.actions,
        context: conversationSummary(state),
      };
    }
    if (remote.status === 'degraded') {
      return withOutageBanner(state, {
        kind: 'answer',
        message: localComparison.message,
        sources: [],
        suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Site Visit', 'Payment Schedule'],
        actions: localComparison.actions,
        context: conversationSummary(state),
      });
    }
  }

  return {
    kind: 'answer',
    message: localComparison.message,
    sources: [],
    suggestions: ['Start Inquiry', 'Event Calendar', 'Arrange Site Visit', 'Payment Schedule'],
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
      errorMessage: 'Site visit sync deferred.',
    }));
    if (!res.emailSent) {
      const payload = await buildInquiryFinalizationPayload({ state, turnId });
      await enqueuePendingInquiryFinalization(
        payload,
        res.errorMessage || 'Site visit update queued for automatic sync.',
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
    if (actionValue === 'fresh') {
      resetInquiryFormFields(state);
      return buildInquiryProfileStepReply(state, {
        introOverride:
          'Certainly. Here is a fresh, clean inquiry form starting at Step 1. Please enter your basic contact information below to begin.',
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
    });
  }

  if (actionType === 'previous_inquiry_step') {
    if (actionValue === 'site_visit_date') {
      return buildSiteVisitTimingPromptReply(state, now());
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
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.revisitingSteps = false;
    state.flags.siteVisitStatus = null;
    state.awaiting = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(actionValue)) {
      const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
      const evalResult = evaluateConciergeDate(
        actionValue,
        confirmedBookedDates,
        activeInquiryDates,
      );
      if (evalResult.indicator === 'available' || evalResult.indicator === 'inquired') {
        state.booking.dates = [actionValue];
      }
    } else if (actionValue.startsWith('{')) {
      try {
        const parsed = JSON.parse(actionValue) as {
          eventType?: string;
          packageName?: string;
          date?: string;
        };
        if (parsed.eventType) {
          state.booking.eventType = normalizeConciergeEventType(parsed.eventType);
        }
        if (parsed.packageName) {
          state.booking.packageName = normalizeConciergePackage(
            parsed.packageName,
            state.booking.eventType,
          );
        }
        if (parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)) {
          state.booking.dates = [parsed.date];
        }
      } catch {
        // Ignore malformed optional payload cleanly.
      }
    }
    return advanceGuidedInquiry(state, command, now(), dependencies);
  }

  if (actionType === 'edit_inquiry_details') {
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.inquiryStep = 'profile';
    state.flags.revisitingSteps = true;
    state.awaiting = null;
    return buildInquiryProfileStepReply(state, {
      introOverride:
        'Certainly. You may review or update your contact information below, or type which specific inquiry detail you would like to change.',
    });
  }

  if (actionType === 'submit_inquiry_profile') {
    let parsed: { name?: string; email?: string; phone?: string } = {};
    try {
      parsed = JSON.parse(actionValue) as { name?: string; email?: string; phone?: string };
    } catch {
      parsed = {};
    }
    const cleanName = (parsed.name ?? '').trim().slice(0, 100);
    const cleanEmail = (parsed.email ?? '').trim().toLowerCase().slice(0, 254);
    const cleanPhone = (parsed.phone ?? '').trim().slice(0, 30);

    if (
      cleanName.length < 2 ||
      !isValidInquiryEmail(cleanEmail) ||
      !isValidInquiryPhone(cleanPhone)
    ) {
      return buildInquiryProfileStepReply(state, {
        introOverride:
          'Please make sure your full name, active email address, and active mobile number are complete and valid before continuing.',
      });
    }

    state.client.name = cleanName;
    state.client.email = cleanEmail;
    state.client.phone = cleanPhone;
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
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    return advanceGuidedInquiry(state, command, now(), dependencies, 'package');
  }

  if (actionType === 'select_guests' && actionValue) {
    const parsedGuests = Number.parseInt(actionValue, 10);
    if (Number.isFinite(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 10000) {
      state.booking.guests = parsedGuests;
      state.flags.inquiryMode = true;
      state.flags.inquiryFinalized = false;
      return advanceGuidedInquiry(state, command, now(), dependencies, 'guests');
    }
    return buildGuestSelectorStepReply(state);
  }

  if (actionType === 'select_event_date' && /^\d{4}-\d{2}-\d{2}$/.test(actionValue)) {
    const { confirmedBookedDates, activeInquiryDates } = await loadCalendarStatusSets(now());
    const evaluation = evaluateConciergeDate(actionValue, confirmedBookedDates, activeInquiryDates);
    if (evaluation.indicator !== 'available' && evaluation.indicator !== 'inquired') {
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

  if (actionType === 'decline' && state.flags.inquiryMode) {
    state.flags.inquiryMode = false;
    state.flags.inquiryStep = null;
    state.flags.revisitingSteps = false;
    const firstName = extractFirstName(state.client.name);
    return {
      kind: 'discovery',
      message: `Of course${firstName ? `, ${firstName}` : ''}. Take all the time you need. Feel free to ask any questions about Zion Events Place, and let me know whenever you would like to continue your inquiry.`,
      sources: [],
      suggestions: ['Packages', 'Facilities', 'Event Calendar', 'Visiting Hours'],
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

  // 7. Natural-language trigger: Client explicitly says they want to inquire.
  if (!command.action && isStartInquiryIntent(text)) {
    applyPassiveSlots();
    state.flags.inquiryMode = true;
    state.flags.inquiryFinalized = false;
    state.flags.revisitingSteps = false;
    state.flags.siteVisitStatus = null;
    state.awaiting = null;
    return advanceGuidedInquiry(state, command, now(), dependencies);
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
    const remoteResult = await runner({
      state,
      command,
      sources,
    });

    if (remoteResult.status === 'ok') {
      triggerPendingInquiryFlushIfDue();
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
