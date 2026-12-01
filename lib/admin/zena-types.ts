export type ZenaActionType =
  | 'VERIFY'
  | 'FLAG'
  | 'APPROVE'
  | 'REJECT'
  | 'CONFIRM'
  | 'CANCEL'
  | 'COMPLETE'
  | 'REVIEW_POLICY'
  | 'CASH_RECEIPT'
  | 'CREATE_CONTRACT'
  | 'ISSUE_CONTRACT'
  | 'SIGN_CONTRACT'
  | 'SYNC_N8N';

export type ZenaQuickAction =
  | {
      kind: 'prompt';
      label: string;
      prompt: string;
      emphasis?: 'primary' | 'secondary';
    }
  | {
      kind: 'navigate';
      label: string;
      href: string;
      emphasis?: 'primary' | 'secondary';
    }
  | {
      kind: 'mutate';
      label: string;
      actionType: ZenaActionType;
      bookingId: string;
      bookingReference: string;
      revision: number;
      contractId?: string;
      defaultReason?: string;
      defaultAmountPesos?: number;
      requiresReason?: boolean;
      requiresPaymentForm?: boolean;
      requiresSignForm?: boolean;
      emphasis?: 'primary' | 'danger' | 'secondary';
    };

export type ZenaBookingCard = {
  id: string;
  reference: string;
  clientName: string;
  email: string;
  phone: string;
  eventType: string;
  packageName: string;
  venue: string;
  startsAtIso: string;
  eventDateLabel: string;
  guests: number;
  approval: string;
  verification: string;
  reservation: string;
  paymentRule: string;
  totalCents: number;
  depositCents: number;
  paidCents: number;
  balanceCents: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  totalLabel: string;
  depositLabel: string;
  paidLabel: string;
  balanceLabel: string;
  revision: number;
  latestContract: {
    id: string;
    version: number;
    status: string;
    bookingRevision: number;
    outdated: boolean;
    signedBy?: string | null;
    signedReference?: string | null;
  } | null;
  nextStepHint: string;
  actions: ZenaQuickAction[];
};

export type ZenaPulseSummary = {
  totalBookings: number;
  pendingApproval: number;
  unverifiedCount: number;
  flaggedCount: number;
  confirmedUpcoming: number;
  unpaidOrPartialCount: number;
  contractsNeedingAction: number;
  pendingInquiries: number;
  outboxIssues: number;
  totalCashCollectedCents: number;
  totalCashCollectedLabel: string;
  policyReviewed: boolean;
  policyPaymentRule: string;
  n8nConfigured: boolean;
};

export type ZenaReply = {
  message: string;
  cards?: ZenaBookingCard[];
  actions?: ZenaQuickAction[];
  suggestions: string[];
  pulse?: ZenaPulseSummary;
  fallbackActive?: boolean;
  degradedNotice?: string;
  executedAction?: {
    actionType: ZenaActionType;
    bookingReference: string;
    summary: string;
    n8nSynced?: boolean;
  };
};

export type ZenaMutationPayload =
  | {
      type:
        | 'VERIFY'
        | 'FLAG'
        | 'APPROVE'
        | 'REJECT'
        | 'CONFIRM'
        | 'CANCEL'
        | 'COMPLETE'
        | 'REVIEW_POLICY';
      bookingId: string;
      revision: number;
      reason: string;
    }
  | {
      type: 'CASH_RECEIPT';
      bookingId: string;
      revision: number;
      amountPesos: number;
      receiptNumber: string;
      receivedAt?: string;
      note?: string;
    }
  | {
      type: 'CREATE_CONTRACT';
      bookingId: string;
      revision: number;
    }
  | {
      type: 'ISSUE_CONTRACT';
      bookingId: string;
      contractId: string;
      revision: number;
    }
  | {
      type: 'SIGN_CONTRACT';
      bookingId: string;
      contractId: string;
      revision: number;
      signer: string;
      reference: string;
    }
  | {
      type: 'SYNC_N8N';
      bookingId: string;
    };
