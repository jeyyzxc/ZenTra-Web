import 'server-only';

import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { extractFirstName } from '@/lib/chatbot/format-reply';
import {
  executeN8nAdminZenaTurn,
  isAdminZenaN8nConfigured,
  syncAdminBookingViaN8n,
  type AdminZenaTurnResult,
} from '@/services/orchestration/admin-zena.adapter';
import type { AdminActor } from './access';
import { confirmationError, eventDate, money, paidTotal, paymentStatus } from './domain';
import { AdminError } from './errors';
import { adminMutate } from '@/services/admin/commands';
import { readVenuePolicy } from '@/services/admin/venue-policy';
import { readZentiBookingCounts } from './zena-ledger';
import type {
  ZenaActionType,
  ZenaBookingCard,
  ZenaMutationPayload,
  ZenaPulseSummary,
  ZenaQuickAction,
  ZenaReply,
} from './zena-types';

const ZENA_DEGRADED_NOTICE =
  'Backup mode is active while the Zion Admin automation reconnects. Zenti is assisting you directly from your live PostgreSQL ledger, and all booking, payment, calendar, and contract checks and audited actions remain fully available.';
const BOOKING_REFERENCE_PATTERN = /\b(ZION-[A-Z0-9-]+)\b/i;

const bookingCardDetails = {
  payments: { select: { amountCents: true, voidedAt: true } },
  contracts: { orderBy: { version: 'desc' }, take: 1 },
} satisfies Prisma.AdminBookingInclude;

type LoadedBooking = Prisma.AdminBookingGetPayload<{ include: typeof bookingCardDetails }>;

function buildBookingCard(
  b: LoadedBooking,
  policyReviewed: boolean,
  policyVersion: number,
): ZenaBookingCard {
  const paid = paidTotal(b.payments);
  const balance = Math.max(0, b.totalCents - paid);
  const pStatus = paymentStatus(b.totalCents, paid);
  const latest = b.contracts[0] ?? null;
  const contractOutdated = Boolean(latest && latest.bookingRevision !== b.revision);
  const isClosed = b.reservation === 'CANCELLED' || b.reservation === 'COMPLETED';
  const confirmBlocker = confirmationError(b, paid, policyReviewed);
  const policyStale = b.policyVersion !== policyVersion;

  let nextStepHint = 'All post-booking milestones are on track.';
  if (b.reservation === 'CANCELLED') {
    nextStepHint = 'Cancelled booking — immutable payment and audit history retained.';
  } else if (b.reservation === 'COMPLETED') {
    nextStepHint = 'Event completed and settled.';
  } else if (b.verification === 'FLAGGED') {
    nextStepHint = 'Flagged for verification — resolve contact concerns before approval.';
  } else if (b.verification !== 'VERIFIED') {
    nextStepHint = 'Step 1: Verify the client’s contact details before approving.';
  } else if (policyStale && b.reservation === 'REQUESTED') {
    nextStepHint = 'Venue policy updated — re-review under the current policy, then approve.';
  } else if (b.approval === 'PENDING') {
    nextStepHint =
      'Step 2: Approve this verified request so cash receipts and contracts can proceed.';
  } else if (b.approval === 'REJECTED') {
    nextStepHint = 'Request was rejected.';
  } else if (b.reservation === 'REQUESTED') {
    if (confirmBlocker) {
      nextStepHint = confirmBlocker;
    } else {
      nextStepHint = 'Ready to Confirm — reservation fee met and verified.';
    }
  } else if (b.reservation === 'CONFIRMED') {
    if (!latest || contractOutdated) {
      nextStepHint = contractOutdated
        ? 'Booking changed after last contract draft — prepare an updated contract version.'
        : 'Date confirmed — prepare the Event Service Agreement draft.';
    } else if (latest.status === 'DRAFT') {
      nextStepHint = `Contract v${latest.version} is drafted — review and issue to the client.`;
    } else if (latest.status === 'ISSUED') {
      nextStepHint = `Contract v${latest.version} issued — record physical signature once signed.`;
    } else if (balance > 0) {
      nextStepHint = `Contract signed — collect remaining balance of ${money(balance)} prior to event.`;
    } else if (b.endsAt <= new Date()) {
      nextStepHint = 'Event date passed and fully paid — ready to mark Completed.';
    } else {
      nextStepHint = 'Confirmed, signed, and fully paid — ready for celebration day.';
    }
  }

  const actions: ZenaQuickAction[] = [];
  if (!isClosed) {
    if (b.reservation === 'REQUESTED' && b.verification !== 'VERIFIED') {
      actions.push({
        kind: 'mutate',
        label: 'Verify Client',
        actionType: 'VERIFY',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        defaultReason: 'Verified client identity, email, and active mobile number.',
        requiresReason: true,
        emphasis: 'primary',
      });
    }
    if (
      b.reservation === 'REQUESTED' &&
      b.verification === 'VERIFIED' &&
      b.approval === 'PENDING' &&
      !policyStale
    ) {
      actions.push({
        kind: 'mutate',
        label: 'Approve Request',
        actionType: 'APPROVE',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        defaultReason: 'Event details, guest scale, and schedule reviewed and approved.',
        requiresReason: true,
        emphasis: 'primary',
      });
    }
    if (b.approval === 'APPROVED' && balance > 0) {
      const suggestedAmount =
        paid < b.depositCents ? Math.ceil((b.depositCents - paid) / 100) : Math.ceil(balance / 100);
      actions.push({
        kind: 'mutate',
        label: 'Record Cash Receipt',
        actionType: 'CASH_RECEIPT',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        defaultAmountPesos: suggestedAmount,
        requiresPaymentForm: true,
        emphasis: b.reservation === 'REQUESTED' && paid < b.depositCents ? 'primary' : 'secondary',
      });
    }
    if (b.reservation === 'REQUESTED' && !confirmBlocker && !policyStale) {
      actions.push({
        kind: 'mutate',
        label: 'Confirm Date',
        actionType: 'CONFIRM',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        defaultReason: 'Verified client, approved request, and required cash payment settled.',
        requiresReason: true,
        emphasis: 'primary',
      });
    }
    if (
      policyReviewed &&
      b.approval === 'APPROVED' &&
      b.verification === 'VERIFIED' &&
      !policyStale &&
      (!latest || contractOutdated)
    ) {
      actions.push({
        kind: 'mutate',
        label: contractOutdated ? 'Prepare Updated Contract' : 'Prepare Contract',
        actionType: 'CREATE_CONTRACT',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        emphasis: b.reservation === 'CONFIRMED' ? 'primary' : 'secondary',
      });
    }
    if (latest && !contractOutdated && latest.status === 'DRAFT') {
      actions.push({
        kind: 'mutate',
        label: `Issue Contract v${latest.version}`,
        actionType: 'ISSUE_CONTRACT',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        contractId: latest.id,
        emphasis: 'primary',
      });
    }
    if (latest && !contractOutdated && latest.status === 'ISSUED') {
      actions.push({
        kind: 'mutate',
        label: `Record Signature v${latest.version}`,
        actionType: 'SIGN_CONTRACT',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        contractId: latest.id,
        requiresSignForm: true,
        emphasis: 'primary',
      });
    }
    if (b.reservation === 'CONFIRMED' && b.endsAt <= new Date() && balance === 0) {
      actions.push({
        kind: 'mutate',
        label: 'Mark Completed',
        actionType: 'COMPLETE',
        bookingId: b.id,
        bookingReference: b.reference,
        revision: b.revision,
        defaultReason: 'Celebration concluded cleanly and full contract balance settled.',
        requiresReason: true,
        emphasis: 'primary',
      });
    }
  }

  actions.push({
    kind: 'navigate',
    label: 'Open Booking',
    href: `/admin/bookings?id=${encodeURIComponent(b.id)}`,
    emphasis: 'secondary',
  });

  return {
    id: b.id,
    reference: b.reference,
    clientName: b.clientName,
    email: b.email,
    phone: b.phone,
    eventType: b.eventType,
    packageName: b.packageName,
    venue: b.venue,
    startsAtIso: b.startsAt.toISOString(),
    eventDateLabel: eventDate(b.startsAt),
    guests: b.guests,
    approval: b.approval,
    verification: b.verification,
    reservation: b.reservation,
    paymentRule: b.paymentRule,
    totalCents: b.totalCents,
    depositCents: b.depositCents,
    paidCents: paid,
    balanceCents: balance,
    paymentStatus: pStatus,
    totalLabel: money(b.totalCents),
    depositLabel: money(b.depositCents),
    paidLabel: money(paid),
    balanceLabel: money(balance),
    revision: b.revision,
    latestContract: latest
      ? {
          id: latest.id,
          version: latest.version,
          status: latest.status,
          bookingRevision: latest.bookingRevision,
          outdated: contractOutdated,
          signedBy: latest.signedBy,
          signedReference: latest.signedReference,
        }
      : null,
    nextStepHint,
    actions: actions.slice(0, 4),
  };
}

export async function buildZenaOperationalSnapshot(now = new Date()) {
  const [
    bookings,
    { reviewQueueCount, outstandingCents, ...bookingCounts },
    currentPolicy,
    pendingInquiries,
    outboxIssues,
    cashAgg,
    recentInquiries,
  ] = await Promise.all([
    prisma.adminBooking.findMany({
      include: bookingCardDetails,
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    readZentiBookingCounts(now),
    readVenuePolicy(),
    prisma.inquiry.count({ where: { status: { in: ['NEW', 'PENDING_RESPONSE'] } } }),
    prisma.adminOutbox.count({ where: { status: 'REVIEW_REQUIRED' } }),
    prisma.adminCashPayment.aggregate({
      _sum: { amountCents: true },
      where: { voidedAt: null },
    }),
    prisma.inquiry.findMany({
      orderBy: { submittedAt: 'desc' },
      take: 10,
      select: {
        inquiryReference: true,
        fullName: true,
        eventInterest: true,
        packageInterest: true,
        status: true,
      },
    }),
  ]);

  const cards = bookings.map((b) =>
    buildBookingCard(b, currentPolicy.reviewed, currentPolicy.version),
  );

  const totalCashCollectedCents = cashAgg._sum.amountCents ?? 0;

  const pulse: ZenaPulseSummary = {
    ...bookingCounts,
    pendingInquiries,
    outboxIssues,
    totalCashCollectedCents,
    totalCashCollectedLabel: money(totalCashCollectedCents),
    policyReviewed: currentPolicy.reviewed,
    policyPaymentRule: currentPolicy.paymentRule,
    n8nConfigured: isAdminZenaN8nConfigured(),
  };

  return {
    cards,
    pulse,
    reviewQueueCount,
    outstandingCents,
    policy: currentPolicy,
    recentInquiries,
  };
}

function selectRelevantCards(question: string, cards: ZenaBookingCard[]): ZenaBookingCard[] {
  const q = question.trim().toLowerCase();

  const refMatch = question.match(BOOKING_REFERENCE_PATTERN);
  if (refMatch) {
    const refUpper = refMatch[1].toUpperCase();
    const byRef = cards.filter((c) => c.reference.toUpperCase().includes(refUpper));
    if (byRef.length) return byRef.slice(0, 4);
  }

  const byClient = cards.filter((c) => {
    const nameTokens = c.clientName
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    return (
      (c.email && q.includes(c.email.toLowerCase())) ||
      (nameTokens.length > 0 && nameTokens.some((tok) => q.includes(tok)))
    );
  });
  if (byClient.length) return byClient.slice(0, 4);

  if (/\b(flag|flagged|concern|verify|unverified)\b/i.test(q)) {
    return cards
      .filter(
        (c) =>
          c.reservation === 'REQUESTED' &&
          (c.verification === 'FLAGGED' || c.verification === 'UNREVIEWED'),
      )
      .slice(0, 4);
  }
  if (/\b(pending|review|approve|approval|new booking|requests?)\b/i.test(q)) {
    return cards
      .filter((c) => c.reservation === 'REQUESTED' && c.approval !== 'REJECTED')
      .slice(0, 4);
  }
  if (/\b(unpaid|balance|payment|receipt|cash|deposit|collect|due)\b/i.test(q)) {
    return cards
      .filter(
        (c) => c.reservation !== 'CANCELLED' && c.reservation !== 'COMPLETED' && c.balanceCents > 0,
      )
      .slice(0, 4);
  }
  if (/\b(contract|agreement|draft|sign|signed|issue|issued)\b/i.test(q)) {
    return cards
      .filter(
        (c) =>
          c.reservation !== 'CANCELLED' &&
          c.reservation !== 'COMPLETED' &&
          c.approval === 'APPROVED',
      )
      .slice(0, 4);
  }
  return [];
}

async function buildZentiCalendarReply(
  targetDate: string | undefined,
  now: Date,
  snapshot: Awaited<ReturnType<typeof buildZenaOperationalSnapshot>>,
): Promise<ZenaReply> {
  const { policy, pulse } = snapshot;
  const base = {
    pulse,
    actions: [{ kind: 'navigate' as const, label: 'Open Calendar', href: '/admin/calendar' }],
    suggestions: ['Upcoming Calendar', 'Pending Bookings', "Today's Briefing"],
  };

  if (targetDate) {
    if (!z.iso.date().safeParse(targetDate).success) {
      return {
        ...base,
        message: 'Please enter a valid calendar date in YYYY-MM-DD format.',
      };
    }
    const dayStart = new Date(`${targetDate}T00:00:00+08:00`);
    const nextDay = new Date(dayStart);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const bookings = await prisma.adminBooking.findMany({
      where: {
        startsAt: { lt: nextDay },
        endsAt: { gt: dayStart },
        OR: [
          { reservation: 'CONFIRMED' },
          { reservation: 'REQUESTED', approval: { not: 'REJECTED' } },
        ],
      },
      orderBy: { startsAt: 'asc' },
      include: bookingCardDetails,
    });
    const confirmed = bookings.filter((booking) => booking.reservation === 'CONFIRMED');
    const pendingCount = bookings.length - confirmed.length;
    const dayLabel = `${targetDate} (Manila time)`;
    const messages = [
      confirmed.length
        ? `${dayLabel} has ${confirmed.length} confirmed ${confirmed.length === 1 ? 'reservation' : 'reservations'} on Zion’s calendar.`
        : `No confirmed reservations overlap ${dayLabel} on Zion’s calendar.`,
      pendingCount
        ? `${pendingCount} pending ${pendingCount === 1 ? 'request also overlaps' : 'requests also overlap'} that date.`
        : 'No pending requests overlap that date.',
    ];
    return {
      ...base,
      message: messages.join(' '),
      cards: (confirmed.length ? confirmed : bookings)
        .slice(0, 3)
        .map((booking) => buildBookingCard(booking, policy.reviewed, policy.version)),
    };
  }

  const upcoming = await prisma.adminBooking.findMany({
    where: { reservation: 'CONFIRMED', startsAt: { gte: now } },
    orderBy: { startsAt: 'asc' },
    take: 6,
    include: bookingCardDetails,
  });
  const cards = upcoming.map((booking) =>
    buildBookingCard(booking, policy.reviewed, policy.version),
  );
  if (!cards.length) {
    return { ...base, message: 'There are no upcoming confirmed reservations on Zion’s calendar.' };
  }
  const lines = cards.map(
    (card) =>
      `• ${card.eventDateLabel} — ${card.reference} (${card.clientName}, ${card.eventType} · ${card.packageName})`,
  );
  return {
    ...base,
    message: `Here are the next ${cards.length} confirmed reservations on Zion’s calendar:\n\n${lines.join('\n')}`,
    cards: cards.slice(0, 3),
  };
}

function buildZenaFallbackReply(input: {
  question: string;
  actor: AdminActor;
  snapshot: Awaited<ReturnType<typeof buildZenaOperationalSnapshot>>;
  relevantCards: ZenaBookingCard[];
  isDegradedOutage: boolean;
}): ZenaReply {
  const { question, actor, snapshot, relevantCards, isDegradedOutage } = input;
  const { cards, pulse, reviewQueueCount, outstandingCents } = snapshot;
  const q = question.trim().toLowerCase();
  const firstName = extractFirstName(actor.fullName || actor.username) || 'Admin';
  const wrap = (reply: ZenaReply): ZenaReply => ({
    ...reply,
    pulse,
    ...(isDegradedOutage ? { fallbackActive: true, degradedNotice: ZENA_DEGRADED_NOTICE } : {}),
  });

  const defaultSuggestions = [
    "Today's Briefing",
    'Pending Bookings',
    'Unpaid Balances',
    'Upcoming Calendar',
    'Pending Contracts',
  ];

  if (
    /^(?:hi+|hello+|hey+|yo+|good\s+(?:day|morning|afternoon|evening)|kumusta|kamusta)(?:[,\s]+(?:zenti|zena|po))?[!.,?\s]*$/i.test(
      question.trim(),
    )
  ) {
    return wrap({
      message: `Good day, ${firstName}. I am Zenti, your Zion Events Place admin concierge, and it is a pleasure to assist you today.\n\nRight now on your desk, you have ${pulse.pendingApproval} pending booking ${pulse.pendingApproval === 1 ? 'request' : 'requests'}, ${pulse.unpaidOrPartialCount} open balance ${pulse.unpaidOrPartialCount === 1 ? 'account' : 'accounts'}, ${pulse.confirmedUpcoming} upcoming confirmed ${pulse.confirmedUpcoming === 1 ? 'celebration' : 'celebrations'}, and ${pulse.contractsNeedingAction} agreement ${pulse.contractsNeedingAction === 1 ? 'item' : 'items'} awaiting action. Where would you like us to begin?`,
      cards: relevantCards,
      suggestions: defaultSuggestions,
    });
  }

  if (
    /^(?:thank(?:\s+you)?|thanks|ty|tysm|salamat|maraming\s+salamat|appreciate\s+it)(?:[,\s]+(?:so\s+much|zenti|zena|po))?[!.,?\s]*$/i.test(
      question.trim(),
    )
  ) {
    return wrap({
      message: `You are most welcome, ${firstName}. It is always a pleasure to assist you. Please let me know whenever there is anything else I can help you look up or take care of.`,
      cards: [],
      suggestions: defaultSuggestions,
    });
  }

  const hasExplicitRef = BOOKING_REFERENCE_PATTERN.test(question);
  if (hasExplicitRef && relevantCards.length === 0) {
    return wrap({
      message: `I checked Zion’s live booking registry carefully, ${firstName}, and did not find a booking matching that reference code. Kindly double-check the reference number or search by the client’s name in Bookings, and I will be glad to look it up again.`,
      actions: [{ kind: 'navigate', label: 'Open Bookings Ledger', href: '/admin/bookings' }],
      suggestions: ['Pending Bookings', "Today's Briefing", 'Unpaid Balances', 'Pending Contracts'],
    });
  }

  if (
    relevantCards.length > 0 &&
    (hasExplicitRef || /\b(check|show|status|details|about|booking for)\b/i.test(q))
  ) {
    const primary = relevantCards[0];
    if (relevantCards.length === 1) {
      const contractLine = primary.latestContract
        ? `v${primary.latestContract.version} (${primary.latestContract.status}${primary.latestContract.outdated ? ', outdated after a booking change' : ''})`
        : 'Not drafted yet';
      return wrap({
        message: [
          `Certainly, ${firstName}. Here is the live operational record for ${primary.reference} (${primary.clientName}):`,
          '',
          `• Event & Schedule: ${primary.eventType} · ${primary.packageName} (${primary.guests} guests) on ${primary.eventDateLabel}`,
          `• Lifecycle: Verification ${primary.verification} · Approval ${primary.approval} · Reservation ${primary.reservation}`,
          `• Payments: ${primary.paymentStatus} — Paid ${primary.paidLabel} of ${primary.totalLabel} (Deposit required: ${primary.depositLabel}, Remaining balance: ${primary.balanceLabel})`,
          `• Agreement: ${contractLine}`,
          `• Suggested Next Step: ${primary.nextStepHint}`,
        ].join('\n'),
        cards: relevantCards,
        suggestions: [
          'Pending Bookings',
          'Unpaid Balances',
          'Pending Contracts',
          'Upcoming Calendar',
        ],
      });
    }
  }

  if (/\b(payment|unpaid|balance|cash|receipt|deposit|revenue|collected)\b/i.test(q)) {
    const unpaid = cards.filter(
      (c) =>
        c.reservation !== 'CANCELLED' &&
        c.reservation !== 'COMPLETED' &&
        c.approval === 'APPROVED' &&
        c.balanceCents > 0,
    );
    const lines = [
      `Here is your live payment and cash ledger summary, ${firstName}:`,
      '',
      `• Total Non-Voided Cash Collected: ${pulse.totalCashCollectedLabel}`,
      `• Approved Open Bookings With Remaining Balance: ${pulse.unpaidOrPartialCount} (Total outstanding: ${money(Number(outstandingCents))})`,
      `• Active Venue Payment Policy: ${pulse.policyPaymentRule.replaceAll('_', ' ')}${pulse.policyReviewed ? ' (Reviewed)' : ' (Needs Review in Settings)'}`,
    ];
    if (unpaid.length > 0) {
      lines.push(
        '',
        'Whenever you are ready, you may record a verified cash receipt directly on any booking card below, and I will log the audit entry and queue the client notice.',
      );
    }
    return wrap({
      message: lines.join('\n'),
      cards: unpaid.slice(0, 4),
      actions: [{ kind: 'navigate', label: 'Open Payments Ledger', href: '/admin/payments' }],
      suggestions: ['Pending Bookings', 'Pending Contracts', 'Upcoming Calendar'],
    });
  }

  if (/\b(contract|agreement|draft|sign|signature|issue|issued)\b/i.test(q)) {
    const needingContracts = cards.filter(
      (c) =>
        c.reservation !== 'CANCELLED' &&
        c.reservation !== 'COMPLETED' &&
        c.approval === 'APPROVED' &&
        c.verification === 'VERIFIED' &&
        (!c.latestContract || c.latestContract.outdated || c.latestContract.status !== 'SIGNED'),
    );
    if (!pulse.contractsNeedingAction) {
      return wrap({
        message: `Everything looks beautifully in order, ${firstName}. All verified and approved open bookings currently have up-to-date signed agreements on file.${!pulse.policyReviewed ? ' Just a gentle reminder: your venue policy still needs review in Settings before drafting new agreements.' : ''}`,
        actions: [{ kind: 'navigate', label: 'Open Contracts Module', href: '/admin/contracts' }],
        suggestions: ["Today's Briefing", 'Pending Bookings', 'Unpaid Balances'],
      });
    }
    const lines = needingContracts.slice(0, 5).map((c) => {
      const st = !c.latestContract
        ? 'No draft yet'
        : c.latestContract.outdated
          ? `v${c.latestContract.version} outdated — updated draft needed`
          : `v${c.latestContract.version} ${c.latestContract.status}`;
      return `• ${c.reference} (${c.clientName}) — ${st}`;
    });
    return wrap({
      message: [
        `${pulse.contractsNeedingAction} open ${pulse.contractsNeedingAction === 1 ? 'booking needs' : 'bookings need'} agreement action, ${firstName}.`,
        ...(lines.length ? ['', 'Recent bookings needing action:', ...lines] : []),
        '',
        'Open Contracts to review the full list.',
      ].join('\n'),
      cards: needingContracts.slice(0, 4),
      actions: [{ kind: 'navigate', label: 'Open Contracts Module', href: '/admin/contracts' }],
      suggestions: ['Pending Bookings', 'Unpaid Balances', 'Upcoming Calendar'],
    });
  }

  if (
    /\b(pending|queue|flagged|verify|unverified|approve|booking|requests?|all bookings)\b/i.test(q)
  ) {
    const queue = cards.filter((c) => c.reservation === 'REQUESTED' && c.approval !== 'REJECTED');
    if (!reviewQueueCount) {
      return wrap({
        message: `Your pending booking queue is completely clear, ${firstName} — there are no open requests waiting for verification or approval right now.`,
        actions: [{ kind: 'navigate', label: 'Open Bookings Ledger', href: '/admin/bookings' }],
        suggestions: ['Upcoming Calendar', 'Unpaid Balances', 'Pending Contracts'],
      });
    }
    return wrap({
      message: `Your booking review queue has ${reviewQueueCount} open ${reviewQueueCount === 1 ? 'request' : 'requests'}, ${firstName}. Open Bookings to review the full queue.`,
      cards: queue.slice(0, 4),
      actions: [{ kind: 'navigate', label: 'Open Bookings Ledger', href: '/admin/bookings' }],
      suggestions: ['Unpaid Balances', 'Pending Contracts', 'Upcoming Calendar'],
    });
  }

  if (
    /\b(briefing|overview|summary|today|attention|status|dashboard|how\s+does|workflow|process|sop|policy|steps)\b/i.test(
      q,
    )
  ) {
    const alerts: string[] = [];
    if (!pulse.policyReviewed) {
      alerts.push(
        '• Venue Policy Reminder: Kindly review your cash instructions and contract terms in Settings to unlock reservation confirmations and agreements.',
      );
    }
    if (pulse.flaggedCount > 0) {
      alerts.push(
        `• Flagged Requests: ${pulse.flaggedCount} flagged booking request(s) need a closer look.`,
      );
    }
    if (pulse.outboxIssues > 0) {
      alerts.push(
        `• Email Outbox Notice: ${pulse.outboxIssues} client email notification(s) are waiting for delivery review in System Logs.`,
      );
    }
    const briefing = [
      `Here is today’s operational briefing for you, ${firstName}:`,
      '',
      `• Bookings Queue: ${pulse.pendingApproval} pending approval · ${pulse.unverifiedCount} unverified · ${pulse.confirmedUpcoming} upcoming confirmed celebrations`,
      `• Payments: ${pulse.totalCashCollectedLabel} total collected · ${pulse.unpaidOrPartialCount} approved open booking(s) with remaining balance`,
      `• Agreements: ${pulse.contractsNeedingAction} booking(s) needing a draft, issuance, or recorded signature`,
      `• Client Inquiries: ${pulse.pendingInquiries} open inquiry or site-visit record(s) awaiting follow-up`,
      ...(alerts.length ? ['', ...alerts] : []),
      '',
      'Post-Booking Order: Verify Client → Approve Request → Record Required Cash Receipt → Confirm Date → Prepare & Issue Agreement → Record Signature → Mark Completed.',
    ].join('\n');

    const priorityCards = cards
      .filter(
        (c) =>
          c.reservation === 'REQUESTED' ||
          (c.reservation === 'CONFIRMED' &&
            (!c.latestContract || c.latestContract.status !== 'SIGNED' || c.balanceCents > 0)),
      )
      .slice(0, 3);

    return wrap({
      message: briefing,
      cards: priorityCards,
      actions: [
        { kind: 'navigate', label: 'Bookings', href: '/admin/bookings' },
        { kind: 'navigate', label: 'Payments', href: '/admin/payments' },
        { kind: 'navigate', label: 'Contracts', href: '/admin/contracts' },
        { kind: 'navigate', label: 'Calendar', href: '/admin/calendar' },
      ],
      suggestions: defaultSuggestions,
    });
  }

  return wrap({
    message: `I would love to make sure I give you exact, verified details rather than guessing, ${firstName}. You may ask me to look up a booking by reference (for example, ZION-2026-...), check a date on the calendar (YYYY-MM-DD), review pending requests, check unpaid balances, manage agreements, or share Today’s Briefing.`,
    cards: relevantCards,
    suggestions: defaultSuggestions,
  });
}

const mutationSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.enum([
      'VERIFY',
      'FLAG',
      'APPROVE',
      'REJECT',
      'CONFIRM',
      'CANCEL',
      'COMPLETE',
      'REVIEW_POLICY',
    ]),
    bookingId: z.string().min(1).max(100),
    revision: z.number().int().nonnegative(),
    reason: z
      .string()
      .trim()
      .min(5, 'Please enter a brief audit reason (at least 5 characters).')
      .max(2000),
  }),
  z.object({
    type: z.literal('CASH_RECEIPT'),
    bookingId: z.string().min(1).max(100),
    revision: z.number().int().nonnegative(),
    amountPesos: z.number().positive().max(20_000_000),
    receiptNumber: z.string().trim().min(3, 'Enter a receipt number (min 3 characters).').max(80),
    receivedAt: z.iso.datetime().optional(),
    note: z.string().trim().max(1000).optional(),
  }),
  z.object({
    type: z.literal('CREATE_CONTRACT'),
    bookingId: z.string().min(1).max(100),
    revision: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal('ISSUE_CONTRACT'),
    bookingId: z.string().min(1).max(100),
    contractId: z.string().min(1).max(100),
    revision: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal('SIGN_CONTRACT'),
    bookingId: z.string().min(1).max(100),
    contractId: z.string().min(1).max(100),
    revision: z.number().int().nonnegative(),
    signer: z.string().trim().min(2, 'Enter the signer full name.').max(180),
    reference: z.string().trim().min(3, 'Enter the signed document reference.').max(180),
  }),
  z.object({
    type: z.literal('SYNC_N8N'),
    bookingId: z.string().min(1).max(100),
  }),
]);

export async function executeZenaAction(
  rawPayload: unknown,
  actor: AdminActor,
  options: { syncN8n?: typeof syncAdminBookingViaN8n } = {},
): Promise<ZenaReply> {
  const payload = mutationSchema.parse(rawPayload) as ZenaMutationPayload;
  let actionSummary = '';
  let syncAction: string | null = null;
  let syncCalendar = false;
  let sendEmail = false;

  if (
    payload.type === 'VERIFY' ||
    payload.type === 'FLAG' ||
    payload.type === 'APPROVE' ||
    payload.type === 'REJECT' ||
    payload.type === 'CONFIRM' ||
    payload.type === 'CANCEL' ||
    payload.type === 'COMPLETE' ||
    payload.type === 'REVIEW_POLICY'
  ) {
    await adminMutate(
      {
        op: 'booking-action',
        id: payload.bookingId,
        revision: payload.revision,
        action: payload.type,
        reason: payload.reason,
      },
      actor,
    );
    actionSummary = `Executed ${payload.type.replaceAll('_', ' ')} successfully and logged to the immutable audit trail.`;
    if (payload.type === 'CONFIRM') {
      syncAction = 'RESERVATION_CONFIRMED';
      syncCalendar = true;
      sendEmail = true;
    } else if (payload.type === 'APPROVE') {
      syncAction = 'REQUEST_APPROVED';
      sendEmail = true;
    } else if (payload.type === 'CANCEL') {
      syncAction = 'BOOKING_CANCELLED';
      sendEmail = true;
    }
  } else if (payload.type === 'CASH_RECEIPT') {
    const amountCents = Math.round(payload.amountPesos * 100);
    await adminMutate(
      {
        op: 'cash-receipt',
        id: payload.bookingId,
        revision: payload.revision,
        amountCents,
        receiptNumber: payload.receiptNumber,
        receivedAt: payload.receivedAt ?? new Date().toISOString(),
        note: payload.note ?? '',
      },
      actor,
    );
    actionSummary = `Recorded cash receipt ${payload.receiptNumber} for ${money(amountCents)} and queued client receipt notice.`;
    syncAction = 'CASH_RECEIPT_RECORDED';
    sendEmail = true;
  } else if (payload.type === 'CREATE_CONTRACT') {
    await adminMutate(
      { op: 'create-contract', id: payload.bookingId, revision: payload.revision },
      actor,
    );
    actionSummary = 'Prepared a new Event Service Agreement draft from the verified booking.';
  } else if (payload.type === 'ISSUE_CONTRACT') {
    await adminMutate(
      {
        op: 'contract-action',
        id: payload.bookingId,
        contractId: payload.contractId,
        revision: payload.revision,
        action: 'ISSUE',
        signer: '',
        reference: '',
      },
      actor,
    );
    actionSummary = 'Issued the Event Service Agreement to the client for review and signing.';
    syncAction = 'CONTRACT_ISSUED';
    sendEmail = true;
  } else if (payload.type === 'SIGN_CONTRACT') {
    await adminMutate(
      {
        op: 'contract-action',
        id: payload.bookingId,
        contractId: payload.contractId,
        revision: payload.revision,
        action: 'SIGN',
        signer: payload.signer,
        reference: payload.reference,
      },
      actor,
    );
    actionSummary = `Recorded signed Event Service Agreement (Signer: ${payload.signer}, Ref: ${payload.reference}).`;
    syncAction = 'CONTRACT_SIGNED';
    sendEmail = true;
  } else if (payload.type === 'SYNC_N8N') {
    actionSummary = 'Triggered live synchronization with Zion Admin n8n automation.';
    syncAction = 'MANUAL_ADMIN_SYNC';
    syncCalendar = true;
    sendEmail = false;
  }

  const [snapshot, updatedBooking] = await Promise.all([
    buildZenaOperationalSnapshot(),
    prisma.adminBooking.findUnique({
      where: { id: payload.bookingId },
      include: bookingCardDetails,
    }),
  ]);
  if (!updatedBooking) {
    throw new AdminError('Updated booking could not be reloaded.', 404);
  }
  const updatedCard = buildBookingCard(
    updatedBooking,
    snapshot.policy.reviewed,
    snapshot.policy.version,
  );

  let n8nSynced = false;
  const shouldSync =
    Boolean(syncAction) &&
    (Boolean(options.syncN8n) || (process.env.NODE_ENV !== 'test' && isAdminZenaN8nConfigured()));

  if (shouldSync && syncAction) {
    const syncFn = options.syncN8n ?? syncAdminBookingViaN8n;
    const contractSummary = updatedCard.latestContract
      ? `v${updatedCard.latestContract.version} (${updatedCard.latestContract.status})`
      : 'Not yet drafted';
    const syncRes = await syncFn({
      syncAction,
      syncCalendar: syncCalendar && updatedBooking.reservation === 'CONFIRMED',
      sendEmail,
      booking: {
        reference: updatedBooking.reference,
        clientName: updatedBooking.clientName,
        email: updatedBooking.email,
        phone: updatedBooking.phone,
        eventType: updatedBooking.eventType,
        packageName: updatedBooking.packageName,
        venue: updatedBooking.venue,
        startsAtIso: updatedBooking.startsAt.toISOString(),
        endsAtIso: updatedBooking.endsAt.toISOString(),
        eventDateLabel: updatedCard.eventDateLabel,
        guests: updatedBooking.guests,
        approval: updatedBooking.approval,
        verification: updatedBooking.verification,
        reservation: updatedBooking.reservation,
        totalLabel: updatedCard.totalLabel,
        depositLabel: updatedCard.depositLabel,
        paidLabel: updatedCard.paidLabel,
        balanceLabel: updatedCard.balanceLabel,
        paymentStatus: updatedCard.paymentStatus,
        contractSummary,
        notes: updatedBooking.notes,
      },
      actorName: actor.fullName || actor.username,
    }).catch(() => ({ ok: false, sheetSynced: false, calendarSynced: false, emailSent: false }));
    n8nSynced = syncRes.ok;
  }

  const firstName = extractFirstName(actor.fullName || actor.username);
  const syncLine =
    syncAction && shouldSync
      ? n8nSynced
        ? ' Your spreadsheet, calendar, and client update have also synced cleanly.'
        : ' Everything is safely saved in PostgreSQL and the Admin Outbox while external automation sync reconnects.'
      : '';

  return {
    message: `All set${firstName ? `, ${firstName}` : ''}. For ${updatedCard.reference} (${updatedCard.clientName}): ${actionSummary}${syncLine}\n\nNext Step: ${updatedCard.nextStepHint}`,
    cards: [updatedCard],
    pulse: snapshot.pulse,
    suggestions: ["Today's Briefing", 'Pending Bookings', 'Unpaid Balances', 'Pending Contracts'],
    executedAction: {
      actionType: payload.type as ZenaActionType,
      bookingReference: updatedCard.reference,
      summary: actionSummary,
      n8nSynced,
    },
  };
}

export async function runZenaAdminTurn(input: {
  question: string;
  sessionId: string;
  activeModule?: string;
  actor: AdminActor;
  dependencies?: {
    executeN8nTurn?: typeof executeN8nAdminZenaTurn;
  };
}): Promise<ZenaReply> {
  const now = new Date();
  const snapshot = await buildZenaOperationalSnapshot(now);
  const targetDate = input.question.match(/\b(\d{4}-\d{2}-\d{2})\b/)?.[1];
  const isCalendarQuestion =
    /\b(calendar|schedule|upcoming|confirmed events?|booked dates?)\b/i.test(input.question);
  // Calendar answers need dedicated ledger queries, including when automation is online.
  if (!BOOKING_REFERENCE_PATTERN.test(input.question) && (targetDate || isCalendarQuestion)) {
    return buildZentiCalendarReply(targetDate, now, snapshot);
  }
  const relevantCards = selectRelevantCards(input.question, snapshot.cards);
  const canTryN8n =
    Boolean(input.dependencies?.executeN8nTurn) ||
    (process.env.NODE_ENV !== 'test' && isAdminZenaN8nConfigured());

  if (canTryN8n) {
    const runner = input.dependencies?.executeN8nTurn ?? executeN8nAdminZenaTurn;
    let remote: AdminZenaTurnResult;
    try {
      remote = await runner({
        question: input.question,
        sessionId: input.sessionId,
        adminName: input.actor.fullName || input.actor.username,
        adminRole: input.actor.role,
        activeModule: input.activeModule || 'dashboard',
        pulse: snapshot.pulse,
        compactBookings: snapshot.cards.slice(0, 25).map((c) => ({
          reference: c.reference,
          clientName: c.clientName,
          email: c.email,
          phone: c.phone,
          eventType: c.eventType,
          packageName: c.packageName,
          eventDate: c.eventDateLabel,
          guests: c.guests,
          approval: c.approval,
          verification: c.verification,
          reservation: c.reservation,
          paymentRule: c.paymentRule,
          total: c.totalLabel,
          deposit: c.depositLabel,
          paid: c.paidLabel,
          balance: c.balanceLabel,
          paymentStatus: c.paymentStatus,
          contractStatus: c.latestContract
            ? `v${c.latestContract.version} ${c.latestContract.status}${c.latestContract.outdated ? ' (outdated)' : ''}`
            : 'None',
          nextStep: c.nextStepHint,
        })),
        recentInquiries: snapshot.recentInquiries.map((inq) => ({
          reference: inq.inquiryReference,
          fullName: inq.fullName,
          eventInterest: inq.eventInterest,
          packageInterest: inq.packageInterest,
          status: inq.status,
        })),
      });
    } catch {
      remote = { status: 'degraded', reason: 'Zion Admin n8n runner threw an error.' };
    }

    if (remote.status === 'ok') {
      return {
        message: remote.message,
        cards: relevantCards,
        pulse: snapshot.pulse,
        suggestions: [
          "Today's Briefing",
          'Pending Bookings',
          'Unpaid Balances',
          'Upcoming Calendar',
          'Pending Contracts',
        ],
      };
    }

    if (remote.status === 'degraded') {
      return buildZenaFallbackReply({
        question: input.question,
        actor: input.actor,
        snapshot,
        relevantCards,
        isDegradedOutage: true,
      });
    }
  }

  return buildZenaFallbackReply({
    question: input.question,
    actor: input.actor,
    snapshot,
    relevantCards,
    isDegradedOutage: false,
  });
}
