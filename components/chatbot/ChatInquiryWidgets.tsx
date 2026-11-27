'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Cake,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Columns2,
  Copy,
  Crown,
  Gift,
  Heart,
  Mail,
  Pencil,
  Phone,
  Sparkles,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import type { ChatReplyWidget, ReceptionistAction } from '@/lib/chatbot/types';
import styles from './Chatbot.module.css';

type InquiryFormData = Extract<ChatReplyWidget, { type: 'inquiry_form' }>;
type EventSelectorData = Extract<ChatReplyWidget, { type: 'event_selector' }>;
type PackageSelectorData = Extract<ChatReplyWidget, { type: 'package_selector' }>;
type GuestSelectorData = Extract<ChatReplyWidget, { type: 'guest_selector' }>;
type InquirySummaryData = Extract<ChatReplyWidget, { type: 'inquiry_summary' }>;

function EventOptionIcon({ id }: { id: string }) {
  const lower = id.toLowerCase();
  if (lower.includes('wedding')) return <Heart size={15} aria-hidden="true" />;
  if (lower.includes('debut')) return <Crown size={15} aria-hidden="true" />;
  if (lower.includes('birthday')) return <Cake size={15} aria-hidden="true" />;
  if (lower.includes('christmas') || lower.includes('corporate')) {
    return <Gift size={15} aria-hidden="true" />;
  }
  if (lower.includes('venue')) return <Building2 size={15} aria-hidden="true" />;
  return <Sparkles size={15} aria-hidden="true" />;
}

function WidgetStepHeader({
  step,
  title,
  subtitle,
}: {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className={styles.stepProgressBlock}>
      <div className={styles.widgetHeaderRow}>
        <span className={styles.widgetStepBadge}>Step {step} of 5</span>
        <span className={styles.widgetTitle}>{title}</span>
      </div>
      {subtitle ? <p className={styles.widgetSub}>{subtitle}</p> : null}
      <div className={styles.stepProgressTrack} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((index) => (
          <span
            key={index}
            className={index <= step ? styles.stepProgressFill : styles.stepProgressEmpty}
          />
        ))}
      </div>
    </div>
  );
}

function WidgetBackButton({
  step,
  disabled,
  onAction,
}: {
  step: 'event' | 'package' | 'guests' | 'date';
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  return (
    <button
      type="button"
      className={styles.widgetBackBtn}
      disabled={disabled || !onAction}
      onClick={() =>
        onAction?.({
          type: 'previous_inquiry_step',
          label: 'Back to previous step',
          value: step,
        })
      }
    >
      <ArrowLeft size={15} aria-hidden="true" />
      <span>Back</span>
    </button>
  );
}

export function ChatInquiryFormWidget({
  data,
  disabled,
  onAction,
}: {
  data: InquiryFormData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const uid = useId();
  const [fullName, setFullName] = useState(data.initialName ?? '');
  const [email, setEmail] = useState(data.initialEmail ?? '');
  const [phone, setPhone] = useState(data.initialPhone ?? '');
  const [fieldError, setFieldError] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || !onAction) return;

    const cleanName = fullName.trim().replace(/\s+/g, ' ');
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const digitsPhone = cleanPhone.replace(/[\s()-]/g, '');

    if (cleanName.length < 2) {
      setFieldError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldError('Please enter a valid active email address.');
      return;
    }
    if (!/^(?:\+639\d{9}|09\d{9}|\+?\d{10,15})$/.test(digitsPhone)) {
      setFieldError('Please enter a valid active mobile number (for example, 0917 123 4567).');
      return;
    }

    setFieldError('');
    onAction({
      type: 'submit_inquiry_profile',
      label: `Submitted inquiry contact details for ${cleanName.slice(0, 60)}`,
      value: JSON.stringify({
        name: cleanName.slice(0, 90),
        email: cleanEmail.slice(0, 120),
        phone: digitsPhone.slice(0, 24),
      }),
    });
  };

  return (
    <form
      className={styles.widgetCard}
      onSubmit={handleSubmit}
      noValidate
      aria-label="Client basic inquiry information form"
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader
          step={1}
          title="Basic Information"
          subtitle="So our coordinators can prepare your personalized event summary."
        />

        {data.prefilledDateReadable ? (
          <div className={styles.widgetNotice}>
            <Calendar size={15} aria-hidden="true" />
            <span>
              Saved target date: <strong>{data.prefilledDateReadable}</strong>
            </span>
          </div>
        ) : null}

        <div className={styles.formField}>
          <label htmlFor={`${uid}-name`} className={styles.formLabel}>
            Full Name <span aria-hidden="true">*</span>
          </label>
          <div className={styles.inputIconWrap}>
            <User size={15} className={styles.inputFieldIcon} aria-hidden="true" />
            <input
              id={`${uid}-name`}
              type="text"
              required
              autoComplete="name"
              disabled={disabled}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldError) setFieldError('');
              }}
              placeholder="e.g., Maria Clara Santos"
              className={styles.formInputWithIcon}
            />
          </div>
        </div>

        <div className={styles.formField}>
          <label htmlFor={`${uid}-email`} className={styles.formLabel}>
            Active Email Address <span aria-hidden="true">*</span>
          </label>
          <div className={styles.inputIconWrap}>
            <Mail size={15} className={styles.inputFieldIcon} aria-hidden="true" />
            <input
              id={`${uid}-email`}
              type="email"
              required
              autoComplete="email"
              disabled={disabled}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldError) setFieldError('');
              }}
              placeholder="e.g., maria@example.com"
              className={styles.formInputWithIcon}
            />
          </div>
        </div>

        <div className={styles.formField}>
          <label htmlFor={`${uid}-phone`} className={styles.formLabel}>
            Active Phone Number <span aria-hidden="true">*</span>
          </label>
          <div className={styles.inputIconWrap}>
            <Phone size={15} className={styles.inputFieldIcon} aria-hidden="true" />
            <input
              id={`${uid}-phone`}
              type="tel"
              required
              autoComplete="tel"
              disabled={disabled}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (fieldError) setFieldError('');
              }}
              placeholder="e.g., 0917 123 4567"
              className={styles.formInputWithIcon}
            />
          </div>
        </div>

        {fieldError ? (
          <p className={styles.widgetError} role="alert">
            {fieldError}
          </p>
        ) : null}

        <button type="submit" className={styles.widgetPrimaryBtn} disabled={disabled || !onAction}>
          <span>Continue to Event Type</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

export function ChatEventSelectorWidget({
  data,
  disabled,
  onAction,
}: {
  data: EventSelectorData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  return (
    <div className={styles.widgetCard} role="group" aria-label="Choose your event type">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader step={2} title="Event Type" subtitle="Choose your celebration." />

        <div className={styles.eventPillGrid}>
          {data.options.map((option) => {
            const selected = data.selectedEvent === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={disabled || !onAction}
                aria-pressed={selected}
                title={option.tagline}
                className={`${styles.eventPillBtn} ${selected ? styles.optionCardSelected : ''}`}
                onClick={() =>
                  onAction?.({
                    type: 'select_event_type',
                    label: option.label,
                    value: option.id,
                  })
                }
              >
                <span className={styles.eventPillIcon}>
                  <EventOptionIcon id={option.id} />
                </span>
                <span className={styles.eventPillLabel}>{option.label}</span>
                {selected ? (
                  <Check size={15} className={styles.eventPillCheck} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        {data.canGoBack !== false ? (
          <div className={styles.widgetFooterRow}>
            <WidgetBackButton step="event" disabled={disabled} onAction={onAction} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function formatCompactPriceFallback(pkg: PackageSelectorData['packages'][number]): string {
  if (pkg.compactPrice?.trim()) return pkg.compactPrice.trim();
  const raw = pkg.priceRange.trim();
  if (!raw) return 'Custom';
  if (/tailored|custom/i.test(raw)) return 'Custom';
  const amounts = [...raw.matchAll(/(?:PHP|₱)\s*([\d,]+)/gi)]
    .map((m) => Number.parseInt(m[1].replaceAll(',', ''), 10))
    .filter((n) => Number.isFinite(n) && n >= 1000);
  if (amounts.length > 0) {
    const shortPeso = (val: number) =>
      val % 1000 === 0 ? `₱${Math.round(val / 1000)}k` : `₱${val.toLocaleString('en-PH')}`;
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);
    return min === max ? shortPeso(min) : `${shortPeso(min)}–${shortPeso(max)}`;
  }
  return raw.length > 24 ? `${raw.slice(0, 22).trim()}…` : raw;
}

function formatCompactMetaFallback(pkg: PackageSelectorData['packages'][number]): string {
  if (pkg.compactMeta?.trim()) return pkg.compactMeta.trim();
  const raw = pkg.guests.trim();
  const paxRange = raw.match(
    /(\d+\s*(?:to|-|–)\s*\d+\s*pax|up\s+to\s+\d+\s*(?:pax|guests)|\d+\s*pax)/i,
  );
  const monThu = /mon(?:days?)?\s*(?:to|-|–)\s*thu/i.test(raw) ? ' · Mon–Thu' : '';
  if (paxRange) {
    return `${paxRange[1].replace(/\s+to\s+/i, '–')}${monThu}`;
  }
  return raw.length > 42 ? `${raw.slice(0, 40).trim()}…` : raw;
}

export function ChatPackageSelectorWidget({
  data,
  disabled,
  onAction,
}: {
  data: PackageSelectorData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  return (
    <div className={styles.widgetCard} role="region" aria-label="Choose your event package">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader
          step={3}
          title={`${data.eventType} Packages`}
          subtitle="Tap a package to continue, or ask Zeni to compare."
        />

        <div className={styles.packageCompactList}>
          {data.packages.map((pkg) => {
            const selected = data.selectedPackage === pkg.id;
            const compactPrice = formatCompactPriceFallback(pkg);
            const compactMeta = formatCompactMetaFallback(pkg);
            return (
              <button
                key={pkg.id}
                type="button"
                disabled={disabled || !onAction}
                aria-pressed={selected}
                className={`${styles.packageCompactBtn} ${selected ? styles.optionCardSelected : ''}`}
                onClick={() =>
                  onAction?.({
                    type: 'select_inquiry_package',
                    label: pkg.label,
                    value: pkg.id,
                  })
                }
              >
                <span className={styles.packageCompactTop}>
                  <span className={styles.packageCompactTitle}>{pkg.label}</span>
                  <span className={styles.packageCompactRight}>
                    <span className={styles.packageCompactPrice}>{compactPrice}</span>
                    {selected ? (
                      <Check size={15} className={styles.packageCompactCheck} aria-hidden="true" />
                    ) : (
                      <ArrowRight
                        size={14}
                        className={styles.packageCompactArrow}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </span>
                <span className={styles.packageCompactMeta}>{compactMeta}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.widgetFooterRow}>
          {data.canGoBack !== false ? (
            <WidgetBackButton step="package" disabled={disabled} onAction={onAction} />
          ) : (
            <span />
          )}

          <button
            type="button"
            className={styles.widgetSecondaryBtnCompact}
            disabled={disabled || !onAction}
            onClick={() =>
              onAction?.({
                type: 'compare_packages',
                label: `Compare ${data.eventType} packages`,
              })
            }
          >
            <Columns2 size={15} aria-hidden="true" />
            <span>Compare Packages</span>
          </button>
        </div>

        <p className={styles.widgetHint}>
          Want a quick pairing? Ask Zeni to compare any two packages (e.g., Classic vs Premium).
        </p>
      </div>
    </div>
  );
}

export function ChatGuestSelectorWidget({
  data,
  disabled,
  onAction,
}: {
  data: GuestSelectorData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const uid = useId();
  const [customGuests, setCustomGuests] = useState(
    data.selectedGuests && !data.presets.includes(data.selectedGuests)
      ? String(data.selectedGuests)
      : '',
  );
  const [guestError, setGuestError] = useState('');

  const handleCustomSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || !onAction) return;
    const count = Number.parseInt(customGuests.trim(), 10);
    if (!Number.isFinite(count) || count < 10 || count > 500) {
      setGuestError('Please enter a guest count between 10 and 500.');
      return;
    }
    setGuestError('');
    onAction({
      type: 'select_guests',
      label: `${count} guests`,
      value: String(count),
    });
  };

  return (
    <div className={styles.widgetCard} role="region" aria-label="Select estimated guest count">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader
          step={4}
          title="Estimated Guests"
          subtitle="Pick a preset or enter your expected headcount."
        />

        <div className={styles.guestChipGrid}>
          {data.presets.map((count) => {
            const selected = data.selectedGuests === count;
            return (
              <button
                key={count}
                type="button"
                disabled={disabled || !onAction}
                aria-pressed={selected}
                className={`${styles.guestChipBtn} ${selected ? styles.optionCardSelected : ''}`}
                onClick={() =>
                  onAction?.({
                    type: 'select_guests',
                    label: `${count} guests`,
                    value: String(count),
                  })
                }
              >
                <Users size={15} aria-hidden="true" />
                <span>{count} pax</span>
              </button>
            );
          })}
        </div>

        <form className={styles.customGuestForm} onSubmit={handleCustomSubmit} noValidate>
          <label htmlFor={`${uid}-guests`} className={styles.formLabel}>
            Or enter exact headcount
          </label>
          <div className={styles.customGuestRow}>
            <input
              id={`${uid}-guests`}
              type="number"
              min={10}
              max={500}
              inputMode="numeric"
              disabled={disabled}
              value={customGuests}
              onChange={(e) => {
                setCustomGuests(e.target.value);
                if (guestError) setGuestError('');
              }}
              placeholder="e.g., 135"
              className={styles.formInput}
            />
            <button
              type="submit"
              className={styles.widgetPrimaryBtn}
              disabled={disabled || !onAction || !customGuests.trim()}
            >
              <span>Continue</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          {guestError ? (
            <p className={styles.widgetError} role="alert">
              {guestError}
            </p>
          ) : null}
        </form>

        {data.canGoBack !== false ? (
          <div className={styles.widgetFooterRow}>
            <WidgetBackButton step="guests" disabled={disabled} onAction={onAction} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ChatInquirySummaryWidget({
  data,
  disabled,
  onNavigate,
  onAction,
}: {
  data: InquirySummaryData;
  disabled?: boolean;
  onNavigate: () => void;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyTicket = async () => {
    try {
      await navigator.clipboard.writeText(data.ticketNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={styles.summaryCard} role="region" aria-label="Official client inquiry summary">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <div className={styles.summaryHeader}>
          <div className={styles.summaryHeaderLeft}>
            <span className={styles.widgetIconBadge} aria-hidden="true">
              <Sparkles size={14} />
            </span>
            <span className={styles.summaryTitle}>Official Inquiry Summary</span>
          </div>
          <div className={styles.ticketRow}>
            <span className={styles.ticketBadge}>
              <Ticket size={14} aria-hidden="true" />
              {data.ticketNumber}
            </span>
            <button
              type="button"
              className={styles.copyTicketBtn}
              onClick={() => {
                void handleCopyTicket();
              }}
              aria-label={`Copy ticket number ${data.ticketNumber}`}
            >
              {copied ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <Copy size={15} aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <dl className={styles.summaryGrid}>
          <div className={styles.summaryRow}>
            <dt>Client Name</dt>
            <dd>{data.fullName}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Email Address</dt>
            <dd>{data.email}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Phone Number</dt>
            <dd>{data.phone}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Event Type</dt>
            <dd>{data.eventType}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Selected Package</dt>
            <dd>{data.packageName}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Estimated Guests</dt>
            <dd>{data.guests} guests</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Target Event Date</dt>
            <dd>
              {data.targetDateReadable}
              <span className={styles.summaryDateNote}>{data.dateStatusLabel}</span>
            </dd>
          </div>
          {data.siteVisitDateReadable ? (
            <div className={styles.summaryRow}>
              <dt>Requested Site Visit</dt>
              <dd>{data.siteVisitDateReadable}</dd>
            </div>
          ) : null}
        </dl>

        <div
          className={data.emailQueued ? styles.summaryStatusQueued : styles.summaryStatusStack}
          role="status"
        >
          <p className={styles.summaryStatusLine}>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>
              {data.savedToSheet
                ? 'Recorded in Zion Events Place Inquiry Registry.'
                : 'Saved securely in your Zion Concierge inquiry queue.'}
            </span>
          </p>
          <p className={styles.summaryStatusLine}>
            {data.emailQueued ? (
              <Clock size={15} aria-hidden="true" />
            ) : (
              <Mail size={15} aria-hidden="true" />
            )}
            <span>
              {data.emailQueued
                ? `Confirmation email for ${data.email} is queued and will be sent automatically as soon as our automated service returns to normal.`
                : data.emailSent
                  ? `Formal confirmation email sent to ${data.email}. If not in your inbox, kindly check your Spam or Junk folder.`
                  : `If you do not receive a confirmation email at ${data.email}, please check your Spam or Junk folder or contact our team.`}
            </span>
          </p>
        </div>

        <div className={styles.summaryActions}>
          <Link
            href={data.bookingAutoFillHref}
            className={styles.summaryPrimaryLink}
            onClick={onNavigate}
          >
            <span>Proceed to Book Now</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className={styles.widgetSecondaryBtn}
            disabled={disabled || !onAction}
            onClick={() =>
              onAction?.({
                type: 'edit_inquiry_details',
                label: 'Update my inquiry details',
              })
            }
          >
            <Pencil size={15} aria-hidden="true" />
            <span>Update Details</span>
          </button>
        </div>
      </div>
    </div>
  );
}
