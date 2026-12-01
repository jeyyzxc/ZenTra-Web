'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import useSWR, { useSWRConfig } from 'swr';
import {
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
  Send,
  Smile,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react';
import { useReducedMotion } from '@/components/shared/useReducedMotion';
import { chatbotEmojiGroups } from '@/config/chatbot-receptionist';
import { CONVERSATION_LIFETIME_MS, isConversationExpired } from '@/lib/chatbot/conversation';
import { extractFirstName, parseFormattedBlocks } from '@/lib/chatbot/format-reply';
import { containDialogFocus } from '@/lib/dialog-focus';
import type {
  ZenaBookingCard,
  ZenaMutationPayload,
  ZenaPulseSummary,
  ZenaQuickAction,
  ZenaReply,
} from '@/lib/admin/zena-types';
import type { AdminHeaderUser } from './AdminAccountControls';
import styles from './AdminZenaAssistant.module.css';

type ZenaExchange = {
  id: string;
  question: string;
  reply: ZenaReply;
};

type StoredZenaHistory = {
  sessionId: string;
  startedAt: string;
  expiresAt: string;
  history: ZenaExchange[];
};

type PendingInlineAction = Extract<ZenaQuickAction, { kind: 'mutate' }>;

const PLACEHOLDER_TEXT = 'Type a message...';

function storageKeyFor(email: string) {
  return `zion:zena-admin-chat:v1:${email.toLowerCase()}`;
}

function readStoredZena(email: string): StoredZenaHistory | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(storageKeyFor(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredZenaHistory>;
    if (!Array.isArray(parsed.history) || !parsed.sessionId) return null;
    if (isConversationExpired({ startedAt: parsed.startedAt, expiresAt: parsed.expiresAt })) {
      window.sessionStorage.removeItem(storageKeyFor(email));
      return null;
    }
    const startedAt = parsed.startedAt ?? new Date().toISOString();
    const expiresAt =
      parsed.expiresAt ?? new Date(Date.parse(startedAt) + CONVERSATION_LIFETIME_MS).toISOString();
    return {
      sessionId: parsed.sessionId,
      startedAt,
      expiresAt,
      history: parsed.history.slice(-20),
    };
  } catch {
    return null;
  }
}

function writeStoredZena(email: string, data: StoredZenaHistory | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!data || !data.history.length) {
      window.sessionStorage.removeItem(storageKeyFor(email));
      return;
    }
    window.sessionStorage.setItem(
      storageKeyFor(email),
      JSON.stringify({ ...data, history: data.history.slice(-20) }),
    );
  } catch {
    // Ignore private-mode storage errors cleanly.
  }
}

const DEFAULT_SUGGESTIONS = [
  "Today's Briefing",
  'Pending Bookings',
  'Unpaid Balances',
  'Upcoming Calendar',
  'Pending Contracts',
];

const zentiPortrait = '/images/admin/zena-assistant.webp';

function ZentiAvatar({
  participant,
  className = '',
}: {
  participant: 'assistant' | 'admin';
  className?: string;
}) {
  const isAssistant = participant === 'assistant';
  return (
    <span
      className={[styles.avatarFrame, isAssistant ? '' : styles.visitorAvatar, className]
        .filter(Boolean)
        .join(' ')}
      aria-hidden="true"
    >
      {isAssistant ? (
        <Image
          src={zentiPortrait}
          alt=""
          width={192}
          height={192}
          unoptimized
          sizes="48px"
          className={styles.avatarImage}
        />
      ) : (
        <UserRound size={18} strokeWidth={2.2} className={styles.visitorIcon} />
      )}
    </span>
  );
}

function ZentiMessageFrame({
  participant = 'assistant',
  wide = false,
  children,
}: {
  participant?: 'assistant' | 'admin';
  wide?: boolean;
  children: ReactNode;
}) {
  const isAdmin = participant === 'admin';
  return (
    <div className={isAdmin ? styles.visitorTurn : styles.assistantTurn}>
      <span className={styles.senderLabel}>{isAdmin ? 'You' : 'Zenti'}</span>
      <div className={styles.messageRow}>
        {!isAdmin && <ZentiAvatar participant="assistant" className={styles.messageAvatar} />}
        <div
          className={[styles.bubbleWrapper, wide ? styles.bubbleWrapperWide : '']
            .filter(Boolean)
            .join(' ')}
        >
          {children}
        </div>
        {isAdmin && <ZentiAvatar participant="admin" className={styles.messageAvatar} />}
      </div>
    </div>
  );
}

function FormattedMessage({ text }: { text: string }) {
  const blocks = parseFormattedBlocks(text);
  if (!blocks.length) return null;

  return (
    <div className={styles.formattedBody}>
      {blocks.map((block, index) => {
        if (block.type === 'bullet_list') {
          return (
            <ul key={index} className={styles.formattedList}>
              {block.items.map((item, idx) => (
                <li key={idx}>
                  {item.map((seg, sIdx) =>
                    seg.strong ? <strong key={sIdx}>{seg.text}</strong> : seg.text,
                  )}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === 'numbered_list') {
          return (
            <ol key={index} className={styles.formattedOrderedList}>
              {block.items.map((item, idx) => (
                <li key={idx}>
                  {item.map((seg, sIdx) =>
                    seg.strong ? <strong key={sIdx}>{seg.text}</strong> : seg.text,
                  )}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={index}>
            {block.segments.map((seg, sIdx) =>
              seg.strong ? <strong key={sIdx}>{seg.text}</strong> : seg.text,
            )}
          </p>
        );
      })}
    </div>
  );
}

export default function AdminZenaAssistant({
  user,
  inactive,
  onBeforeOpen,
  onNavigate,
}: {
  user: AdminHeaderUser;
  inactive: boolean;
  onBeforeOpen?: () => void;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { mutate: globalMutate } = useSWRConfig();

  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<ZenaExchange[]>([]);
  const [sessionMeta, setSessionMeta] = useState<{
    sessionId: string;
    startedAt: string;
    expiresAt: string;
  } | null>(null);
  const [inputText, setInputText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [placeholderCount, setPlaceholderCount] = useState(PLACEHOLDER_TEXT.length);
  const [placeholderDeleting, setPlaceholderDeleting] = useState(false);
  const [placeholderPaused, setPlaceholderPaused] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(true);
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingInlineAction | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [signerName, setSignerName] = useState('');
  const [signedRef, setSignedRef] = useState('');
  const [livePulse, setLivePulse] = useState<ZenaPulseSummary | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const smileyButtonRef = useRef<HTMLButtonElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const hydratedRef = useRef(false);

  const activeModule = pathname.replace(/^\/admin\/?/, '') || 'dashboard';
  const firstName = extractFirstName(user.fullName || user.username);
  const shouldAnimatePlaceholder = open && !reducedMotion && !inputText && !inputFocused;

  const { data: pulseData, mutate: refreshPulse } = useSWR<{ pulse?: ZenaPulseSummary }>(
    user.mustChangePassword ? null : '/api/admin/zena',
    async (url: string) => {
      const response = await fetch(url, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Unable to load Zenti status.');
      return body;
    },
    { refreshInterval: 60000, shouldRetryOnError: false },
  );

  const pulse = livePulse ?? pulseData?.pulse ?? null;
  const attentionCount = (pulse?.pendingApproval ?? 0) + (pulse?.flaggedCount ?? 0);
  const latestReply = history.length ? history[history.length - 1].reply : null;
  const suggestions = latestReply?.suggestions?.length
    ? latestReply.suggestions.slice(0, 4)
    : DEFAULT_SUGGESTIONS.slice(0, 4);

  const animatedNativePlaceholder = shouldAnimatePlaceholder
    ? `${PLACEHOLDER_TEXT.slice(0, placeholderCount)}${placeholderPaused ? (cursorVisible ? '|' : '') : '|'}`
    : PLACEHOLDER_TEXT;

  useEffect(() => {
    if (!shouldAnimatePlaceholder) return;

    let delay = placeholderDeleting ? 45 : 85;
    if (!placeholderDeleting && placeholderCount === PLACEHOLDER_TEXT.length) {
      delay = placeholderPaused ? 2_200 : 120;
    } else if (placeholderDeleting && placeholderCount === 0) {
      delay = 450;
    }

    const timer = window.setTimeout(() => {
      if (!placeholderDeleting) {
        if (placeholderCount < PLACEHOLDER_TEXT.length) {
          setPlaceholderCount((count) => count + 1);
          setPlaceholderPaused(false);
        } else if (!placeholderPaused) {
          setPlaceholderPaused(true);
        } else {
          setPlaceholderDeleting(true);
          setPlaceholderPaused(false);
        }
      } else if (placeholderCount > 0) {
        setPlaceholderCount((count) => count - 1);
      } else {
        setPlaceholderDeleting(false);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [shouldAnimatePlaceholder, placeholderCount, placeholderDeleting, placeholderPaused]);

  useEffect(() => {
    if (!shouldAnimatePlaceholder || !placeholderPaused) return;
    const blink = window.setInterval(() => {
      setCursorVisible((visible) => !visible);
    }, 480);
    return () => window.clearInterval(blink);
  }, [shouldAnimatePlaceholder, placeholderPaused]);

  useEffect(() => {
    if (!emojiOpen) return;
    emojiPickerRef.current?.querySelector<HTMLButtonElement>('button')?.focus({
      preventScroll: true,
    });
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (emojiPickerRef.current?.contains(target) || smileyButtonRef.current?.contains(target)) {
        return;
      }
      setEmojiOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [emojiOpen]);

  const startFreshChat = useCallback(() => {
    const now = new Date();
    const nextMeta = {
      sessionId: crypto.randomUUID(),
      startedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + CONVERSATION_LIFETIME_MS).toISOString(),
    };
    setSessionMeta(nextMeta);
    setHistory([]);
    setPendingAction(null);
    setPendingQuestion('');
    setEmojiOpen(false);
    setError('');
    setInputText('');
    writeStoredZena(user.email, null);
    titleRef.current?.focus({ preventScroll: true });
  }, [user.email]);

  useEffect(() => {
    if (!open) return;
    const element = dialogRef.current;
    const trigger = triggerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (element && !element.open) element.showModal();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && event.shiftKey && document.activeElement === titleRef.current) {
        event.preventDefault();
        (sendButtonRef.current?.disabled ? inputRef.current : sendButtonRef.current)?.focus();
        return;
      }
      containDialogFocus(event);
    };

    let pointerStartedOutside = false;
    const outsidePanel = (event: globalThis.MouseEvent) => {
      if (!element) return false;
      const bounds = element.getBoundingClientRect();
      return (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      );
    };
    const handlePointerDown = (event: PointerEvent) => {
      pointerStartedOutside = event.target === element && outsidePanel(event);
    };
    const resetPointer = () => {
      pointerStartedOutside = false;
    };
    const handleBackdropClick = (event: globalThis.MouseEvent) => {
      const dismiss = pointerStartedOutside && event.target === element && outsidePanel(event);
      resetPointer();
      if (dismiss) {
        setEmojiOpen(false);
        setOpen(false);
      }
    };

    element?.addEventListener('keydown', handleKeyDown);
    element?.addEventListener('pointerdown', handlePointerDown);
    element?.addEventListener('pointercancel', resetPointer);
    element?.addEventListener('click', handleBackdropClick);
    titleRef.current?.focus({ preventScroll: true });
    if (element) element.scrollTop = 0;

    return () => {
      element?.removeEventListener('keydown', handleKeyDown);
      element?.removeEventListener('pointerdown', handlePointerDown);
      element?.removeEventListener('pointercancel', resetPointer);
      element?.removeEventListener('click', handleBackdropClick);
      element?.close();
      document.body.style.overflow = prevOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (open && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [open, history, pendingQuestion, busy, pendingAction]);

  // 24-hour auto-reset while tab remains open
  useEffect(() => {
    if (!sessionMeta) return;
    const expiresMs = Date.parse(sessionMeta.expiresAt);
    if (!Number.isFinite(expiresMs)) return;
    const remaining = Math.max(0, expiresMs - Date.now());
    const timer = window.setTimeout(
      () => {
        if (isConversationExpired(sessionMeta)) {
          startFreshChat();
        }
      },
      remaining === 0 ? 0 : Math.min(remaining + 250, CONVERSATION_LIFETIME_MS),
    );
    return () => window.clearTimeout(timer);
  }, [sessionMeta, startFreshChat]);

  function openAssistant() {
    onBeforeOpen?.();
    if (!hydratedRef.current) {
      const stored = readStoredZena(user.email);
      if (stored) {
        setSessionMeta({
          sessionId: stored.sessionId,
          startedAt: stored.startedAt,
          expiresAt: stored.expiresAt,
        });
        setHistory(stored.history);
      } else {
        const now = new Date();
        setSessionMeta({
          sessionId: crypto.randomUUID(),
          startedAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + CONVERSATION_LIFETIME_MS).toISOString(),
        });
      }
      hydratedRef.current = true;
    } else if (sessionMeta && isConversationExpired(sessionMeta)) {
      startFreshChat();
    }
    setOpen(true);
    if (!user.mustChangePassword) void refreshPulse();
  }

  function ensureActiveSession() {
    if (sessionMeta && !isConversationExpired(sessionMeta)) return sessionMeta;
    const now = new Date();
    const fresh = {
      sessionId: crypto.randomUUID(),
      startedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + CONVERSATION_LIFETIME_MS).toISOString(),
    };
    setSessionMeta(fresh);
    setHistory([]);
    writeStoredZena(user.email, null);
    return fresh;
  }

  async function sendPrompt(rawPrompt: string) {
    const submitted = rawPrompt.trim();
    if (!submitted || busy) return;
    const active = ensureActiveSession();
    const expiredReset = sessionMeta ? isConversationExpired(sessionMeta) : false;

    setEmojiOpen(false);
    setBusy(true);
    setPendingQuestion(submitted);
    setError('');
    setPendingAction(null);
    setInputText('');

    try {
      const response = await fetch('/api/admin/zena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          question: submitted,
          sessionId: active.sessionId,
          activeModule,
        }),
      });
      const payload = (await response.json()) as ZenaReply & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Zenti could not process your request.');
      }
      if (payload.pulse) setLivePulse(payload.pulse);
      setHistory((prev) => {
        const base = expiredReset ? [] : prev.slice(-19);
        const next = [...base, { id: crypto.randomUUID(), question: submitted, reply: payload }];
        writeStoredZena(user.email, { ...active, history: next });
        return next;
      });
    } catch (failure) {
      setInputText(submitted);
      setError(
        failure instanceof Error ? failure.message : 'Unable to reach Zenti. Please try again.',
      );
    } finally {
      setPendingQuestion('');
      setBusy(false);
    }
  }

  async function submitMutation(mutationPayload: ZenaMutationPayload, label: string) {
    if (busy) return;
    const active = ensureActiveSession();
    setEmojiOpen(false);
    setBusy(true);
    setPendingQuestion(label);
    setError('');
    setPendingAction(null);

    try {
      const response = await fetch('/api/admin/zena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          action: mutationPayload,
          sessionId: active.sessionId,
          activeModule,
        }),
      });
      const payload = (await response.json()) as ZenaReply & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'The admin operation could not be completed.');
      }
      if (payload.pulse) setLivePulse(payload.pulse);
      setHistory((prev) => {
        const next = [
          ...prev.slice(-19),
          { id: crypto.randomUUID(), question: label, reply: payload },
        ];
        writeStoredZena(user.email, { ...active, history: next });
        return next;
      });
      void globalMutate('/api/admin/notifications');
      void refreshPulse();
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not complete the operation. Please check the booking state and retry.',
      );
    } finally {
      setPendingQuestion('');
      setBusy(false);
    }
  }

  function handleCardAction(action: ZenaQuickAction) {
    if (action.kind === 'prompt') {
      void sendPrompt(action.prompt);
      return;
    }
    if (action.kind === 'mutate') {
      if (action.requiresReason) {
        setPendingAction(action);
        setReasonText(action.defaultReason ?? '');
        setError('');
        return;
      }
      if (action.requiresPaymentForm) {
        setPendingAction(action);
        setCashAmount(String(action.defaultAmountPesos ?? ''));
        setReceiptNumber('');
        setCashNote('');
        setError('');
        return;
      }
      if (action.requiresSignForm) {
        setPendingAction(action);
        setSignerName('');
        setSignedRef('');
        setError('');
        return;
      }
      if (action.actionType === 'CREATE_CONTRACT') {
        void submitMutation(
          {
            type: 'CREATE_CONTRACT',
            bookingId: action.bookingId,
            revision: action.revision,
          },
          `${action.label} (${action.bookingReference})`,
        );
        return;
      }
      if (action.actionType === 'ISSUE_CONTRACT' && action.contractId) {
        void submitMutation(
          {
            type: 'ISSUE_CONTRACT',
            bookingId: action.bookingId,
            contractId: action.contractId,
            revision: action.revision,
          },
          `${action.label} (${action.bookingReference})`,
        );
      }
    }
  }

  function handleInlineFormSubmit(event: FormEvent) {
    event.preventDefault();
    if (!pendingAction) return;

    if (pendingAction.requiresReason) {
      const clean = reasonText.trim();
      if (clean.length < 5) {
        setError('Please enter a brief audit reason (at least 5 characters).');
        return;
      }
      void submitMutation(
        {
          type: pendingAction.actionType as
            | 'VERIFY'
            | 'FLAG'
            | 'APPROVE'
            | 'REJECT'
            | 'CONFIRM'
            | 'CANCEL'
            | 'COMPLETE'
            | 'REVIEW_POLICY',
          bookingId: pendingAction.bookingId,
          revision: pendingAction.revision,
          reason: clean,
        },
        `${pendingAction.label} — ${pendingAction.bookingReference}`,
      );
      return;
    }

    if (pendingAction.requiresPaymentForm) {
      const amount = Number(cashAmount);
      const cleanReceipt = receiptNumber.trim();
      if (!Number.isFinite(amount) || amount <= 0) {
        setError('Enter a valid positive cash amount in PHP.');
        return;
      }
      if (cleanReceipt.length < 3) {
        setError('Enter an official receipt number (at least 3 characters).');
        return;
      }
      void submitMutation(
        {
          type: 'CASH_RECEIPT',
          bookingId: pendingAction.bookingId,
          revision: pendingAction.revision,
          amountPesos: amount,
          receiptNumber: cleanReceipt,
          note: cashNote.trim(),
        },
        `Record cash receipt ${cleanReceipt} (₱${amount.toLocaleString('en-PH')}) — ${pendingAction.bookingReference}`,
      );
      return;
    }

    if (pendingAction.requiresSignForm && pendingAction.contractId) {
      const cleanSigner = signerName.trim();
      const cleanRef = signedRef.trim();
      if (cleanSigner.length < 2 || cleanRef.length < 3) {
        setError('Enter both the signer name and signed-document reference.');
        return;
      }
      void submitMutation(
        {
          type: 'SIGN_CONTRACT',
          bookingId: pendingAction.bookingId,
          contractId: pendingAction.contractId,
          revision: pendingAction.revision,
          signer: cleanSigner,
          reference: cleanRef,
        },
        `Record signed contract — ${pendingAction.bookingReference}`,
      );
    }
  }

  function renderBookingCard(card: ZenaBookingCard) {
    const isFlagged = card.verification === 'FLAGGED';
    return (
      <article key={`${card.id}-${card.revision}`} className={styles.bookingCard}>
        <div className={styles.widgetTopAccent} aria-hidden="true" />
        <div className={styles.bookingCardInner}>
          <div className={styles.cardHeader}>
            <div>
              <div className={styles.cardRef}>{card.reference}</div>
              <div className={styles.cardClient}>{card.clientName}</div>
            </div>
            <div className={styles.cardBadges}>
              <span className={`${styles.badge} ${isFlagged ? styles.badgeAlert : ''}`}>
                {card.reservation}
              </span>
              <span className={styles.badge}>{card.paymentStatus}</span>
            </div>
          </div>

          <div className={styles.cardMetaGrid}>
            <div>
              <span className={styles.metaLabel}>Event &amp; Package</span>
              <span className={styles.metaValue}>
                {card.eventType} · {card.packageName}
              </span>
            </div>
            <div>
              <span className={styles.metaLabel}>Schedule</span>
              <span className={styles.metaValue}>{card.eventDateLabel}</span>
            </div>
            <div>
              <span className={styles.metaLabel}>Paid / Total</span>
              <span className={styles.metaValue}>
                {card.paidLabel} / {card.totalLabel}
              </span>
            </div>
            <div>
              <span className={styles.metaLabel}>Contract</span>
              <span className={styles.metaValue}>
                {card.latestContract
                  ? `v${card.latestContract.version} · ${card.latestContract.status}${card.latestContract.outdated ? ' (Outdated)' : ''}`
                  : 'Not drafted'}
              </span>
            </div>
          </div>

          <p className={styles.cardHint}>{card.nextStepHint}</p>

          {card.actions.length > 0 && (
            <div className={styles.actionGrid}>
              {card.actions.map((act, idx) =>
                act.kind === 'navigate' ? (
                  <Link
                    key={`${act.href}-${idx}`}
                    href={act.href}
                    className={styles.actionLink}
                    onClick={(e) => {
                      setEmojiOpen(false);
                      setOpen(false);
                      onNavigate(e);
                    }}
                  >
                    <span>{act.label}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    key={`${act.label}-${idx}`}
                    type="button"
                    disabled={busy}
                    className={`${styles.actionBtn} ${act.emphasis === 'primary' ? styles.actionPrimary : ''}`}
                    onClick={() => handleCardAction(act)}
                  >
                    {act.label}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className={styles.triggerWrap}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.triggerBtn}
        disabled={inactive || user.mustChangePassword}
        aria-label={`Open chat with Zenti, Zion’s admin concierge${attentionCount > 0 ? `, ${attentionCount} booking items awaiting review` : ''}`}
        title="Zenti"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="admin-zena-dialog"
        onClick={openAssistant}
      >
        <Image
          src={zentiPortrait}
          alt=""
          width={38}
          height={38}
          className={styles.triggerPortrait}
          unoptimized
        />
      </button>

      <dialog
        ref={dialogRef}
        id="admin-zena-dialog"
        className={styles.dialog}
        aria-labelledby="admin-zena-title"
        aria-describedby="admin-zena-desc"
        onCancel={(event) => {
          event.preventDefault();
          if (emojiOpen) {
            setEmojiOpen(false);
            smileyButtonRef.current?.focus({ preventScroll: true });
            return;
          }
          setOpen(false);
        }}
      >
        <header className={styles.header}>
          <div className={styles.identity}>
            <ZentiAvatar participant="assistant" className={styles.headerProfile} />
            <div className={styles.identityText}>
              <div className={styles.identityTitleRow}>
                <h2
                  ref={titleRef}
                  id="admin-zena-title"
                  className={styles.identityTitle}
                  tabIndex={-1}
                >
                  Zenti
                </h2>
                <span className={styles.modeBadge}>
                  {latestReply?.fallbackActive
                    ? 'Backup Mode'
                    : pulse?.n8nConfigured
                      ? 'Live AI'
                      : 'Local Ledger'}
                </span>
              </div>
              <p id="admin-zena-desc" className={styles.identitySub}>
                Admin Concierge
              </p>
            </div>
          </div>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Start new Zenti conversation"
              title="New conversation"
              disabled={busy}
              onClick={startFreshChat}
            >
              <RotateCcw size={17} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Close chat"
              title="Close chat"
              onClick={() => {
                setEmojiOpen(false);
                setOpen(false);
              }}
            >
              <X size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </header>

        {pulse && (
          <div className={styles.pulseStrip} role="group" aria-label="Live operational summary">
            <button
              type="button"
              className={styles.pulseTile}
              disabled={busy}
              onClick={() => void sendPrompt('Show pending bookings awaiting review')}
            >
              <span className={styles.pulseCount}>{pulse.pendingApproval}</span>
              <span className={styles.pulseLabel}>Pending</span>
            </button>
            <button
              type="button"
              className={styles.pulseTile}
              disabled={busy}
              onClick={() => void sendPrompt('Show unpaid balances and payment summary')}
            >
              <span className={styles.pulseCount}>{pulse.unpaidOrPartialCount}</span>
              <span className={styles.pulseLabel}>Balances</span>
            </button>
            <button
              type="button"
              className={styles.pulseTile}
              disabled={busy}
              onClick={() => void sendPrompt('Show upcoming confirmed events on the calendar')}
            >
              <span className={styles.pulseCount}>{pulse.confirmedUpcoming}</span>
              <span className={styles.pulseLabel}>Confirmed</span>
            </button>
            <button
              type="button"
              className={styles.pulseTile}
              disabled={busy}
              onClick={() => void sendPrompt('Show contracts needing draft, issue, or signature')}
            >
              <span className={styles.pulseCount}>{pulse.contractsNeedingAction}</span>
              <span className={styles.pulseLabel}>Contracts</span>
            </button>
          </div>
        )}

        <div
          ref={logRef}
          className={styles.log}
          role="log"
          aria-label="Conversation with Zenti"
          aria-relevant="additions"
        >
          {!history.length && !pendingQuestion && (
            <ZentiMessageFrame participant="assistant">
              <div className={styles.incomingBubble}>
                <p className={styles.welcome}>
                  Good day{firstName ? `, ${firstName}` : ''}, and welcome back to Zion Events
                  Place.
                </p>
                <p>
                  I’m Zenti, your admin concierge. It would be my pleasure to assist you with
                  bookings, cash receipts, calendar availability, and agreements today.
                </p>
              </div>
            </ZentiMessageFrame>
          )}

          {history.map((item) => {
            const hasWidgets = Boolean(item.reply.cards?.length || item.reply.actions?.length);
            return (
              <div key={item.id} className={styles.exchange}>
                {item.question && (
                  <ZentiMessageFrame participant="admin">
                    <div className={styles.outgoingBubble}>
                      <p className={styles.messageText}>{item.question}</p>
                    </div>
                  </ZentiMessageFrame>
                )}

                <ZentiMessageFrame participant="assistant" wide={hasWidgets}>
                  <div
                    className={[
                      styles.incomingBubble,
                      hasWidgets ? styles.incomingBubbleWidget : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {item.reply.degradedNotice && (
                      <div className={styles.degradedBanner} role="status">
                        <TriangleAlert size={15} aria-hidden="true" />
                        <span>{item.reply.degradedNotice}</span>
                      </div>
                    )}

                    {item.reply.executedAction && (
                      <div className={styles.executedPill} role="status">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>
                          Audited: {item.reply.executedAction.actionType.replaceAll('_', ' ')} (
                          {item.reply.executedAction.bookingReference})
                        </span>
                      </div>
                    )}

                    <FormattedMessage text={item.reply.message} />

                    {item.reply.cards && item.reply.cards.length > 0 && (
                      <div className={styles.cardsList}>
                        {item.reply.cards.map(renderBookingCard)}
                      </div>
                    )}

                    {item.reply.actions && item.reply.actions.length > 0 && (
                      <div className={`${styles.actionGrid} ${styles.replyActions}`}>
                        {item.reply.actions.map((act, idx) =>
                          act.kind === 'navigate' ? (
                            <Link
                              key={`${act.href}-${idx}`}
                              href={act.href}
                              className={styles.actionLink}
                              onClick={(e) => {
                                setEmojiOpen(false);
                                setOpen(false);
                                onNavigate(e);
                              }}
                            >
                              <span>{act.label}</span>
                              <ArrowUpRight size={14} aria-hidden="true" />
                            </Link>
                          ) : (
                            <button
                              key={`${act.label}-${idx}`}
                              type="button"
                              disabled={busy}
                              className={styles.actionBtn}
                              onClick={() => handleCardAction(act)}
                            >
                              {act.label}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </ZentiMessageFrame>
              </div>
            );
          })}

          {pendingAction && (
            <ZentiMessageFrame participant="assistant" wide>
              <form className={styles.inlineForm} onSubmit={handleInlineFormSubmit}>
                <div className={styles.widgetTopAccent} aria-hidden="true" />
                <div className={styles.inlineFormInner}>
                  <h3 className={styles.inlineFormTitle}>
                    {pendingAction.label} — {pendingAction.bookingReference}
                  </h3>

                  {pendingAction.requiresReason && (
                    <label className={styles.inlineFormField}>
                      <span>Audit Reason (recorded in System Logs)</span>
                      <textarea
                        value={reasonText}
                        onChange={(e) => setReasonText(e.target.value)}
                        required
                        minLength={5}
                        maxLength={2000}
                        placeholder="Enter verification or decision note..."
                      />
                    </label>
                  )}

                  {pendingAction.requiresPaymentForm && (
                    <>
                      <label className={styles.inlineFormField}>
                        <span>Cash Amount Received (PHP)</span>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          required
                          placeholder="e.g. 50000"
                        />
                      </label>
                      <label className={styles.inlineFormField}>
                        <span>Official Receipt Number</span>
                        <input
                          type="text"
                          value={receiptNumber}
                          onChange={(e) => setReceiptNumber(e.target.value)}
                          required
                          minLength={3}
                          maxLength={80}
                          placeholder="e.g. OR-2026-0142"
                        />
                      </label>
                      <label className={styles.inlineFormField}>
                        <span>Payment Note (optional)</span>
                        <input
                          type="text"
                          value={cashNote}
                          onChange={(e) => setCashNote(e.target.value)}
                          maxLength={500}
                          placeholder="e.g. 50% downpayment received on-site"
                        />
                      </label>
                    </>
                  )}

                  {pendingAction.requiresSignForm && (
                    <>
                      <label className={styles.inlineFormField}>
                        <span>Client Signer Full Name</span>
                        <input
                          type="text"
                          value={signerName}
                          onChange={(e) => setSignerName(e.target.value)}
                          required
                          minLength={2}
                          maxLength={180}
                          placeholder="e.g. Clara Reyes"
                        />
                      </label>
                      <label className={styles.inlineFormField}>
                        <span>Signed Document Reference</span>
                        <input
                          type="text"
                          value={signedRef}
                          onChange={(e) => setSignedRef(e.target.value)}
                          required
                          minLength={3}
                          maxLength={180}
                          placeholder="e.g. BINDER-2026-019"
                        />
                      </label>
                    </>
                  )}

                  <div className={styles.inlineFormActions}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      disabled={busy}
                      onClick={() => {
                        setPendingAction(null);
                        setError('');
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={`${styles.actionBtn} ${styles.actionPrimary}`}
                      disabled={busy}
                    >
                      Confirm &amp; Audit
                    </button>
                  </div>
                </div>
              </form>
            </ZentiMessageFrame>
          )}

          {busy && (
            <div className={styles.exchange}>
              {pendingQuestion && (
                <ZentiMessageFrame participant="admin">
                  <div className={styles.outgoingBubble}>
                    <p className={styles.messageText}>{pendingQuestion}</p>
                  </div>
                </ZentiMessageFrame>
              )}
              <ZentiMessageFrame participant="assistant">
                <div className={styles.pendingBubble} role="status">
                  <span className={styles.srOnly}>Zenti is checking live records…</span>
                  <span className={styles.typingDots} aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </ZentiMessageFrame>
            </div>
          )}

          {!busy && !pendingAction && suggestions.length > 0 && (
            <div className={styles.suggestions} role="group" aria-label="Suggested actions">
              {suggestions.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className={styles.suggestionChip}
                  disabled={busy}
                  onClick={() => void sendPrompt(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.composer}>
          {emojiOpen && (
            <div
              ref={emojiPickerRef}
              id="admin-zenti-emojis"
              className={styles.emojiPicker}
              role="region"
              aria-label="Event and celebration emojis"
            >
              {chatbotEmojiGroups.map((group) => (
                <div key={group.label} className={styles.emojiGroup}>
                  <p className={styles.emojiGroupTitle}>{group.label}</p>
                  <div className={styles.emojiGrid}>
                    {group.emojis.map((emoji) => (
                      <button
                        key={emoji.symbol}
                        type="button"
                        className={styles.emojiButton}
                        aria-label={`Insert ${emoji.name}`}
                        title={emoji.name}
                        onClick={() => {
                          const el = inputRef.current;
                          const start = el?.selectionStart ?? inputText.length;
                          const end = el?.selectionEnd ?? inputText.length;
                          const next =
                            `${inputText.slice(0, start)}${emoji.symbol}${inputText.slice(end)}`.slice(
                              0,
                              1000,
                            );
                          setInputText(next);
                          window.requestAnimationFrame(() => {
                            if (!el) return;
                            const caret = Math.min(start + emoji.symbol.length, 1000);
                            el.focus();
                            el.setSelectionRange(caret, caret);
                          });
                        }}
                      >
                        <span aria-hidden="true">{emoji.symbol}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              setEmojiOpen(false);
              void sendPrompt(inputText);
            }}
          >
            <div className={styles.composerRow}>
              <button
                ref={smileyButtonRef}
                type="button"
                className={styles.smileyButton}
                aria-label="Choose an event emoji"
                title="Event & celebration emojis"
                aria-expanded={emojiOpen}
                aria-controls="admin-zenti-emojis"
                disabled={busy}
                onClick={() => setEmojiOpen((previous) => !previous)}
              >
                <Smile size={22} strokeWidth={2} aria-hidden="true" />
              </button>

              <div className={styles.inputBar}>
                <textarea
                  ref={inputRef}
                  id="admin-zenti-question"
                  className={styles.composerInput}
                  rows={1}
                  maxLength={1000}
                  aria-label="Message Zenti"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'admin-zenti-error' : undefined}
                  placeholder={animatedNativePlaceholder}
                  value={inputText}
                  readOnly={busy}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      setEmojiOpen(false);
                      if (inputText.trim()) void sendPrompt(inputText);
                    }
                  }}
                />
                <button
                  ref={sendButtonRef}
                  type="submit"
                  className={styles.sendBtn}
                  aria-label="Send message to Zenti"
                  title="Send message"
                  disabled={busy || !inputText.trim()}
                >
                  <Send size={18} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>

            {error && (
              <p id="admin-zenti-error" className={styles.errorBox} role="alert">
                {error}
              </p>
            )}
          </form>
        </div>
      </dialog>
    </div>
  );
}
