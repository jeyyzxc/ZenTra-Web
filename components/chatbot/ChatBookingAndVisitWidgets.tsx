'use client';

import Image from 'next/image';
import { type ChangeEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarCheck,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Info,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Ticket,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  isAllowedPaymentProofMimeType,
  PAYMENT_PROOF_ACCEPT_ATTRIBUTE,
  PAYMENT_PROOF_MAX_BYTES,
} from '@/config/payment-channels';
import {
  computeDirectBookingPricing,
  DIRECT_BOOKING_PAYMENT_METHODS,
  SITE_VISIT_SUNDAY_SLOTS,
  SITE_VISIT_WEEKDAY_SLOTS,
} from '@/lib/chatbot/direct-booking-flow';
import { CONCIERGE_EVENT_OPTIONS, getConciergePackageOptions } from '@/lib/chatbot/inquiry-flow';
import { evaluateConciergeDate, formatReadableIsoDate } from '@/lib/chatbot/concierge-enhancements';
import { useLiveZionCalendar } from '@/components/client/useLiveZionCalendar';
import {
  MAX_OCULAR_CLIENTS_PER_HOUR,
  OCULAR_SHARED_DURATION_MINUTES,
  type OcularDateSlotsResponse,
} from '@/lib/ocular-visit-schedule';
import type { ChatReplyWidget, ReceptionistAction } from '@/lib/chatbot/types';
import {
  ChatContactFieldSet,
  ChatInlineDatePicker,
  ChatJourneyHeader,
  composeFullPhone,
  scrollChatLogToWidget,
  splitPhoneForCountry,
  validateChatContactValues,
  type ChatContactValues,
} from './ChatFormPrimitives';
import styles from './Chatbot.module.css';

type DirectBookingFormData = Extract<ChatReplyWidget, { type: 'direct_booking_form' }>;
type BookingConfirmationData = Extract<ChatReplyWidget, { type: 'booking_confirmation' }>;
type SiteVisitFormData = Extract<ChatReplyWidget, { type: 'site_visit_form' }>;
type SiteVisitSummaryData = Extract<ChatReplyWidget, { type: 'site_visit_summary' }>;

const OCULAR_STEPS = [
  { number: 1, label: 'Schedule' },
  { number: 2, label: 'Visitor' },
  { number: 3, label: 'Confirm' },
] as const;

function getWeekdayFromIso(iso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return -1;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function ChatDirectBookingFormWidget({
  data,
  disabled,
  onAction,
}: {
  data: DirectBookingFormData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const uid = useId();
  const [eventType, setEventType] = useState(data.eventType);
  const [packageName, setPackageName] = useState(data.packageName);
  const [guests, setGuests] = useState(data.guests);
  const [editingQuote, setEditingQuote] = useState(false);

  const [fullName, setFullName] = useState(data.initialName ?? '');
  const [email, setEmail] = useState(data.initialEmail ?? '');
  const [phone, setPhone] = useState(data.initialPhone ?? '');
  const [paymentMethod, setPaymentMethod] = useState(
    data.initialPaymentMethod || DIRECT_BOOKING_PAYMENT_METHODS[0],
  );
  const [notes, setNotes] = useState(data.initialNotes ?? '');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [fieldError, setFieldError] = useState('');

  const availablePackages = useMemo(
    () => getConciergePackageOptions(eventType || 'Wedding'),
    [eventType],
  );

  const livePricing = useMemo(
    () => computeDirectBookingPricing(eventType, packageName, guests, data.targetDate),
    [eventType, packageName, guests, data.targetDate],
  );

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || !onAction) return;

    const cleanName = fullName.trim().replace(/\s+/g, ' ');
    const cleanEmail = email.trim().toLowerCase();
    const digitsPhone = phone.trim().replace(/[\s()-]/g, '');

    if (cleanName.length < 2) {
      setFieldError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldError('Please enter a valid active email address.');
      return;
    }
    if (!/^(?:\+639\d{9}|09\d{9}|\+?\d{10,15})$/.test(digitsPhone)) {
      setFieldError('Please enter a valid active mobile number (e.g., 0917 123 4567).');
      return;
    }
    if (!acceptedTerms) {
      setFieldError('Please confirm your booking details before submitting.');
      return;
    }

    setFieldError('');
    onAction({
      type: 'submit_direct_booking',
      label: `Confirm booking for ${eventType} (${packageName})`,
      value: JSON.stringify({
        name: cleanName.slice(0, 90),
        email: cleanEmail.slice(0, 120),
        phone: digitsPhone.slice(0, 24),
        paymentMethod,
        notes: notes.trim().slice(0, 260),
        acceptedTerms: true,
        eventType,
        packageName,
        guests,
      }),
    });
  };

  return (
    <form
      className={styles.widgetCard}
      onSubmit={handleSubmit}
      noValidate
      aria-label="Event booking confirmation form"
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <div className={styles.stepProgressBlock}>
          <div className={styles.widgetHeaderRow}>
            <span className={styles.widgetStepBadge}>Booking · Step 5 of 5</span>
            <span className={styles.widgetTitle}>Confirm Booking</span>
          </div>
          <p className={styles.widgetSub}>Complete your booking details to reserve your date.</p>
          <div className={styles.stepProgressTrack} aria-hidden="true">
            {[1, 2, 3, 4, 5].map((index) => (
              <span key={index} className={styles.stepProgressFill} />
            ))}
          </div>
        </div>

        <div className={styles.bookingQuoteBox}>
          <div className={styles.bookingQuoteTop}>
            <div>
              <span className={styles.bookingQuoteEyebrow}>{eventType}</span>
              <p className={styles.bookingQuotePkg}>{packageName}</p>
            </div>
            <div className={styles.photoUploadActions}>
              <span className={styles.bookingQuoteTotal}>{livePricing.estimatedTotalLabel}</span>
              <button
                type="button"
                className={styles.inlineEditToggle}
                disabled={disabled}
                onClick={() => setEditingQuote((prev) => !prev)}
              >
                {editingQuote ? (
                  <>
                    <Check size={12} aria-hidden="true" />
                    <span>Done</span>
                  </>
                ) : (
                  <>
                    <Pencil size={12} aria-hidden="true" />
                    <span>Edit</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {editingQuote ? (
            <div className={styles.inlineEditBox}>
              <div className={styles.formField}>
                <label htmlFor={`${uid}-bk-event`} className={styles.formLabel}>
                  Event Type
                </label>
                <select
                  id={`${uid}-bk-event`}
                  value={eventType}
                  disabled={disabled}
                  onChange={(e) => {
                    const nextEvent = e.target.value;
                    setEventType(nextEvent);
                    const nextOptions = getConciergePackageOptions(nextEvent);
                    if (!nextOptions.some((pkg) => pkg.label === packageName)) {
                      setPackageName(nextOptions[0]?.label ?? 'Custom Proposal');
                    }
                  }}
                  className={styles.formInput}
                >
                  {CONCIERGE_EVENT_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.formField}>
                <label htmlFor={`${uid}-bk-package`} className={styles.formLabel}>
                  Package
                </label>
                <select
                  id={`${uid}-bk-package`}
                  value={packageName}
                  disabled={disabled}
                  onChange={(e) => setPackageName(e.target.value)}
                  className={styles.formInput}
                >
                  {availablePackages.map((pkg) => (
                    <option key={pkg.id} value={pkg.label}>
                      {pkg.label} ({pkg.compactPrice})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.formField}>
                <label htmlFor={`${uid}-bk-guests`} className={styles.formLabel}>
                  Estimated Guests
                </label>
                <input
                  id={`${uid}-bk-guests`}
                  type="number"
                  min={10}
                  max={500}
                  value={guests}
                  disabled={disabled}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (Number.isFinite(parsed)) {
                      setGuests(Math.max(10, Math.min(500, parsed)));
                    }
                  }}
                  className={styles.formInput}
                />
              </div>
            </div>
          ) : (
            <p className={styles.bookingQuoteMeta}>
              {data.targetDateReadable} · {guests} pax
              {livePricing.excessSummary ? ` · ${livePricing.excessSummary}` : ''}
            </p>
          )}

          <div className={styles.bookingQuoteSplit}>
            <span>
              Downpayment: <strong>{livePricing.downpaymentLabel}</strong>
            </span>
            <span>
              Balance: <strong>{livePricing.remainingBalanceLabel}</strong>
            </span>
          </div>
        </div>

        {livePricing.scheduleWarning ? (
          <p className={styles.widgetNotice}>
            <Calendar size={14} aria-hidden="true" />
            <span>{livePricing.scheduleWarning}</span>
          </p>
        ) : null}

        <div className={styles.formField}>
          <label htmlFor={`${uid}-name`} className={styles.formLabel}>
            Full Name <span aria-hidden="true">*</span>
          </label>
          <div className={styles.inputIconWrap}>
            <User size={14} className={styles.inputFieldIcon} aria-hidden="true" />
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
            Active Email <span aria-hidden="true">*</span>
          </label>
          <div className={styles.inputIconWrap}>
            <Mail size={14} className={styles.inputFieldIcon} aria-hidden="true" />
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
            Mobile Number <span aria-hidden="true">*</span>
          </label>
          <div className={styles.inputIconWrap}>
            <Phone size={14} className={styles.inputFieldIcon} aria-hidden="true" />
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

        <div className={styles.formField}>
          <span className={styles.formLabel}>Preferred Payment Method</span>
          <div
            className={styles.choiceToggleGrid}
            role="group"
            aria-label="Preferred payment method"
          >
            {DIRECT_BOOKING_PAYMENT_METHODS.map((method) => {
              const active = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  className={`${styles.choiceToggleBtn} ${active ? styles.optionCardSelected : ''}`}
                  onClick={() => setPaymentMethod(method)}
                >
                  <CreditCard size={13} aria-hidden="true" />
                  <span>{method}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.formField}>
          <label htmlFor={`${uid}-notes`} className={styles.formLabel}>
            Theme or Special Requests (Optional)
          </label>
          <input
            id={`${uid}-notes`}
            type="text"
            disabled={disabled}
            value={notes}
            maxLength={260}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Enchanted Garden motif, vegetarian option"
            className={styles.formInput}
          />
        </div>

        <label className={styles.consentRow}>
          <input
            type="checkbox"
            checked={acceptedTerms}
            disabled={disabled}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (fieldError) setFieldError('');
            }}
            className={styles.consentCheckbox}
          />
          <span>I confirm my booking details are accurate.</span>
        </label>

        {fieldError ? (
          <p className={styles.widgetError} role="alert">
            {fieldError}
          </p>
        ) : null}

        <div className={styles.widgetFooterRow}>
          {data.canGoBack !== false ? (
            <button
              type="button"
              className={styles.widgetBackBtn}
              disabled={disabled || !onAction}
              onClick={() =>
                onAction?.({
                  type: 'previous_inquiry_step',
                  label: 'Back to date selection',
                  value: 'confirm',
                })
              }
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : null}

          <button
            type="submit"
            className={styles.widgetPrimaryBtn}
            style={{ flex: 1, width: 'auto' }}
            disabled={disabled || !onAction}
          >
            <CalendarCheck size={15} aria-hidden="true" />
            <span>Confirm Event Booking</span>
          </button>
        </div>
      </div>
    </form>
  );
}

export function ChatDirectBookingConfirmationWidget({ data }: { data: BookingConfirmationData }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.bookingReference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const statusText = data.emailQueued
    ? `Confirmation email queued for ${data.email}.`
    : data.emailSent
      ? `Confirmation email sent to ${data.email}.`
      : `Booking submitted under ${data.bookingReference}.`;

  const isVenueOnly = Boolean(data.isVenueOnly || data.eventType === 'Venue Only');

  return (
    <div
      className={styles.summaryCard}
      role="region"
      aria-label="Direct event booking confirmation"
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <div className={styles.summaryHeader}>
          <div className={styles.summaryHeaderLeft}>
            <span className={styles.widgetIconBadge} aria-hidden="true">
              <CalendarCheck size={14} />
            </span>
            <span className={styles.summaryTitle}>
              {isVenueOnly ? 'Venue Only Submitted' : 'Event Booking Submitted'}
            </span>
          </div>
          <div className={styles.ticketRow}>
            <span className={styles.ticketBadge}>
              <Ticket size={13} aria-hidden="true" />
              {data.bookingReference}
            </span>
            <button
              type="button"
              className={styles.copyTicketBtn}
              onClick={() => {
                void handleCopy();
              }}
              aria-label={`Copy booking reference ${data.bookingReference}`}
            >
              {copied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <dl className={styles.summaryGrid}>
          <div className={styles.summaryRow}>
            <dt>Client</dt>
            <dd>
              {data.fullName}
              <span className={styles.summaryDateNote}>
                {data.email} · {data.phone}
              </span>
              {data.facebookAccount ? (
                <span className={styles.summaryDateNote}>Facebook: {data.facebookAccount}</span>
              ) : null}
            </dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>{isVenueOnly ? 'Reservation' : 'Event & Package'}</dt>
            <dd>
              {isVenueOnly
                ? `Venue Only · ${data.isPeakRate ? 'Peak Season' : 'Non-Peak'} (${data.guests} pax)`
                : `${data.eventType} · ${data.packageName} (${data.guests} pax)`}
              {!isVenueOnly && data.eventTheme ? (
                <span className={styles.summaryDateNote}>Theme: {data.eventTheme}</span>
              ) : null}
              {isVenueOnly && data.venueCartCount && data.venueCartCount > 0 ? (
                <span className={styles.summaryDateNote}>
                  Outside Food Carts: {data.venueCartCount}
                </span>
              ) : null}
            </dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>Event Date</dt>
            <dd>{data.targetDateReadable}</dd>
          </div>
          {data.addOns && data.addOns.length > 0 ? (
            <div className={styles.summaryRow}>
              <dt>Add-Ons</dt>
              <dd>{data.addOns.join(', ')}</dd>
            </div>
          ) : null}
          <div className={styles.summaryRow}>
            <dt>Estimate &amp; Downpayment</dt>
            <dd>
              {data.estimatedTotalLabel} · Downpayment: {data.downpaymentLabel}
              <span className={styles.summaryDateNote}>
                Balance: {data.remainingBalanceLabel} · {data.paymentMethod}
                {data.paymentModeLabel ? ` (${data.paymentModeLabel})` : ''}
              </span>
              {data.paymentSenderName || data.paymentReferenceNumber ? (
                <span className={styles.summaryDateNote}>
                  {[
                    data.paymentSenderName ? `Payer: ${data.paymentSenderName}` : '',
                    data.paymentReferenceNumber ? `Ref: ${data.paymentReferenceNumber}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              ) : null}
            </dd>
          </div>
          {data.notes ? (
            <div className={styles.summaryRow}>
              <dt>Special Requests</dt>
              <dd>{data.notes}</dd>
            </div>
          ) : null}
        </dl>

        {data.proofUrl ? (
          <div className={styles.photoUploadPreviewRow}>
            <div className={styles.proofThumbBox}>
              <Image
                src={data.proofUrl}
                alt={data.proofFileName || 'Submitted payment proof'}
                fill
                unoptimized
                sizes="52px"
                className={styles.photoAvatarImg}
              />
            </div>
            <div className={styles.photoUploadMeta}>
              <p className={styles.photoUploadName}>Payment Proof Attached</p>
              {data.proofFileName ? (
                <p className={styles.photoUploadHint}>{data.proofFileName}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div
          className={data.emailQueued ? styles.summaryStatusQueued : styles.summaryStatusStack}
          role="status"
        >
          <p className={styles.summaryStatusLine}>
            {data.emailQueued ? (
              <Clock size={14} aria-hidden="true" />
            ) : data.emailSent ? (
              <Mail size={14} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={14} aria-hidden="true" />
            )}
            <span>{statusText}</span>
          </p>
        </div>

        <div className={styles.nextStepsBox}>
          <p className={styles.nextStepsTitle}>Next Steps</p>
          <ol className={styles.nextStepsList}>
            <li>
              Our admin desk will verify your payment proof and confirm your exclusive date lock
              within 24 hours.
            </li>
            <li>Keep {data.bookingReference} handy for contract and pre-event coordination.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export function ChatSiteVisitFormWidget({
  data,
  disabled,
  onAction,
}: {
  data: SiteVisitFormData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const uid = useId();
  const cardRef = useRef<HTMLFormElement | null>(null);
  const hasMountedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialPhoneParts = useMemo(
    () => splitPhoneForCountry(data.initialPhone),
    [data.initialPhone],
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<1 | 2 | 3>(1);
  const [editingReviewStep, setEditingReviewStep] = useState<null | 1 | 2>(null);

  const [visitDate, setVisitDate] = useState(data.initialDate ?? data.todayIso);
  const [timeSlot, setTimeSlot] = useState<string>(data.initialTimeSlot ?? '');
  const [contact, setContact] = useState<ChatContactValues>({
    fullName: data.initialName ?? '',
    email: data.initialEmail ?? '',
    countryCode: initialPhoneParts.countryCode,
    phone: initialPhoneParts.phone,
    facebookAccount: data.initialFacebook ?? '',
  });
  const [notes, setNotes] = useState(data.initialNotes ?? '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(data.initialPhotoUrl ?? '');
  const [photoFileName, setPhotoFileName] = useState(data.initialPhotoFileName ?? '');
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState(data.initialPhotoUrl ?? '');
  const [photoError, setPhotoError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showContactErrors, setShowContactErrors] = useState(false);
  const [fieldError, setFieldError] = useState('');

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    scrollChatLogToWidget(cardRef.current);
  }, [step]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const { calendarSets: liveCalendar } = useLiveZionCalendar({
    initialBookedDates: data.confirmedBookedDates,
    initialInquiredDates: data.activeInquiryDates,
  });
  const bookedSet = liveCalendar.bookedDates;
  const inquiredSet = useMemo(
    () => new Set<string>([...liveCalendar.pendingDates, ...liveCalendar.inquiredDates]),
    [liveCalendar.pendingDates, liveCalendar.inquiredDates],
  );
  const weekday = useMemo(() => getWeekdayFromIso(visitDate), [visitDate]);
  const [liveSlotData, setLiveSlotData] = useState<{
    date: string;
    response: OcularDateSlotsResponse;
  } | null>(null);

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || weekday === 1 || visitDate < data.todayIso) {
      return;
    }
    const controller = new AbortController();
    void fetch(`/api/client/ocular-slots?date=${encodeURIComponent(visitDate)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<OcularDateSlotsResponse>) : null))
      .then((payload) => {
        if (!payload || controller.signal.aborted) return;
        setLiveSlotData({ date: visitDate, response: payload });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [visitDate, weekday, data.todayIso]);

  const slotEntries = useMemo(() => {
    if (liveSlotData && liveSlotData.date === visitDate) {
      return liveSlotData.response.availableSlots;
    }
    const fallback = weekday === 0 ? SITE_VISIT_SUNDAY_SLOTS : SITE_VISIT_WEEKDAY_SLOTS;
    return fallback.map((slot) => ({
      slot,
      windowLabel: slot,
      bookedCount: 0,
      maxClients: MAX_OCULAR_CLIENTS_PER_HOUR,
      remainingSpots: MAX_OCULAR_CLIENTS_PER_HOUR,
      isShared: false,
      isFull: false,
      durationNote: '',
    }));
  }, [liveSlotData, visitDate, weekday]);

  const effectiveTimeSlot = slotEntries.some((entry) => entry.slot === timeSlot) ? timeSlot : '';

  const dateValidationMessage = useMemo(() => {
    if (!visitDate || !/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) {
      return 'Please pick an ocular visit date.';
    }
    if (visitDate < data.todayIso) {
      return 'Please pick today or an upcoming date.';
    }
    if (weekday === 1) {
      return 'Closed Mondays. Please choose another date.';
    }
    if (visitDate === data.todayIso && !data.canVisitToday) {
      return data.todayClosedReason || 'Today is unavailable. Please choose another date.';
    }
    const evaluated = evaluateConciergeDate(
      visitDate,
      bookedSet,
      inquiredSet,
      liveCalendar.unavailableDates,
    );
    if (
      evaluated.indicator === 'booked' ||
      evaluated.indicator === 'holiday' ||
      evaluated.indicator === 'admin_unavailable'
    ) {
      return `${evaluated.readable} is unavailable (${evaluated.label}).`;
    }
    return '';
  }, [
    visitDate,
    data.todayIso,
    data.canVisitToday,
    data.todayClosedReason,
    weekday,
    bookedSet,
    inquiredSet,
    liveCalendar.unavailableDates,
  ]);

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file) return;

    if (!isAllowedPaymentProofMimeType(file.type)) {
      setPhotoError('Please choose a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > PAYMENT_PROOF_MAX_BYTES) {
      setPhotoError('Photo must be 4 MB or smaller.');
      return;
    }

    if (photoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoError('');
    setPhotoFile(file);
    setPhotoFileName(file.name);
    setUploadedPhotoUrl('');
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemovePhoto = () => {
    if (photoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoFile(null);
    setPhotoPreviewUrl('');
    setPhotoFileName('');
    setUploadedPhotoUrl('');
    setPhotoError('');
  };

  const handleNextStep = () => {
    setFieldError('');
    if (step === 1) {
      if (dateValidationMessage) {
        setFieldError(dateValidationMessage);
        return;
      }
      if (!effectiveTimeSlot) {
        setFieldError(
          slotEntries.length === 0
            ? 'All viewing times on this date are full. Please choose another date.'
            : 'Please select a viewing time.',
        );
        return;
      }
      setStep(2);
      setMaxUnlockedStep((prev) => (prev < 2 ? 2 : prev));
      return;
    }

    if (step === 2) {
      setShowContactErrors(true);
      const validation = validateChatContactValues(contact);
      if (validation.firstError) {
        setFieldError(validation.firstError);
        return;
      }
      setStep(3);
      setMaxUnlockedStep(3);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || uploadingPhoto || !onAction) return;

    if (dateValidationMessage) {
      setFieldError(dateValidationMessage);
      return;
    }
    if (!effectiveTimeSlot) {
      setFieldError('Please select an available viewing time.');
      return;
    }
    setShowContactErrors(true);
    const contactValidation = validateChatContactValues(contact);
    if (contactValidation.firstError) {
      setFieldError(contactValidation.firstError);
      return;
    }

    let finalPhotoUrl = uploadedPhotoUrl;
    let finalPhotoName = photoFileName;

    if (photoFile && !finalPhotoUrl) {
      setUploadingPhoto(true);
      setPhotoError('');
      try {
        const body = new FormData();
        body.append('visitorPhoto', photoFile);
        const response = await fetch('/api/client/ocular-photo', {
          method: 'POST',
          body,
        });
        const payload = (await response.json()) as {
          url?: string;
          fileName?: string;
          error?: string;
        };
        if (!response.ok || !payload.url) {
          setPhotoError(payload.error || 'Could not upload photo. You may remove it or try again.');
          setUploadingPhoto(false);
          return;
        }
        finalPhotoUrl = payload.url;
        finalPhotoName = payload.fileName || photoFile.name;
        setUploadedPhotoUrl(finalPhotoUrl);
        setPhotoFileName(finalPhotoName);
      } catch {
        setPhotoError('Could not upload photo. You may remove it or try again.');
        setUploadingPhoto(false);
        return;
      } finally {
        setUploadingPhoto(false);
      }
    }

    const fullPhone = composeFullPhone(contact.countryCode, contact.phone);
    setFieldError('');
    setEditingReviewStep(null);
    const readable = formatReadableIsoDate(visitDate);
    onAction({
      type: 'submit_site_visit',
      label:
        data.purpose === 'visit_and_inquiry'
          ? `Scheduled ocular visit (${readable}, ${effectiveTimeSlot}) & continuing inquiry`
          : `Schedule ocular visit on ${readable} at ${effectiveTimeSlot}`,
      value: JSON.stringify({
        strictBookingParity: true,
        name: contact.fullName.trim().replace(/\s+/g, ' ').slice(0, 90),
        email: contact.email.trim().toLowerCase().slice(0, 120),
        phone: fullPhone.slice(0, 30),
        facebookAccount: contact.facebookAccount.trim().slice(0, 180),
        date: visitDate,
        timeSlot: effectiveTimeSlot,
        notes: notes.trim().slice(0, 220),
        ...(finalPhotoUrl
          ? {
              visitorPhotoUrl: finalPhotoUrl,
              visitorPhotoFileName: finalPhotoName.slice(0, 120),
            }
          : {}),
        purpose: data.purpose,
      }),
    });
  };

  const renderSlotGrid = () => {
    if (weekday === 1) {
      return (
        <p className={styles.widgetError} role="alert">
          Closed Mondays. Please choose another date.
        </p>
      );
    }
    if (slotEntries.length === 0) {
      return (
        <p className={styles.widgetError} role="alert">
          All viewing times on this date are full. Please choose another date.
        </p>
      );
    }
    const selectedSlotEntry = slotEntries.find((entry) => entry.slot === effectiveTimeSlot) ?? null;
    return (
      <>
        <div className={styles.timeSlotGrid} role="radiogroup" aria-label="Preferred viewing time">
          {slotEntries.map((entry) => {
            const active = effectiveTimeSlot === entry.slot;
            return (
              <label
                key={entry.slot}
                className={[styles.ocularSlotBtn, active ? styles.ocularSlotBtnSelected : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name={`${uid}-viewing-time`}
                  value={entry.slot}
                  checked={active}
                  disabled={disabled || uploadingPhoto}
                  onChange={() => {
                    setTimeSlot(entry.slot);
                    if (fieldError) setFieldError('');
                  }}
                />
                <span className={styles.ocularSlotTopRow}>
                  <span className={styles.ocularSlotTime}>{entry.windowLabel || entry.slot}</span>
                  <span
                    className={`${styles.ocularSlotIndicator} ${active ? styles.ocularSlotIndicatorSelected : ''}`}
                    aria-hidden="true"
                  >
                    {active ? <Check size={12} strokeWidth={3} /> : null}
                  </span>
                </span>
                <span className={styles.ocularSlotMetaRow}>
                  {active ? (
                    <span className={styles.ocularSlotTagSelected}>Selected</span>
                  ) : (
                    <span className={styles.ocularSlotTagOpen}>Available</span>
                  )}
                </span>
              </label>
            );
          })}
        </div>

        {selectedSlotEntry?.isShared ? (
          <div className={styles.ocularSharedNotice} role="status" aria-live="polite">
            <Info size={15} className={styles.ocularSharedNoticeIcon} aria-hidden="true" />
            <span>
              <strong>Reminder:</strong> Another client has also booked this viewing time. Your
              visit is still welcome and will be hosted as a shared {OCULAR_SHARED_DURATION_MINUTES}
              -minute tour.
            </span>
          </div>
        ) : null}
      </>
    );
  };

  const stepHeading: Record<1 | 2 | 3, { title: string; subtitle: string }> = {
    1: {
      title: 'Date & Viewing Time',
      subtitle:
        data.purpose === 'visit_and_inquiry'
          ? 'Schedule your visit first, then continue to your inquiry.'
          : 'Choose your preferred date and viewing time.',
    },
    2: {
      title: 'Visitor Information',
      subtitle: 'Share your contact details for gate check-in.',
    },
    3: {
      title: 'Review & Confirm',
      subtitle: 'Review or edit your ocular visit details below.',
    },
  };

  return (
    <form
      ref={cardRef}
      className={styles.widgetCard}
      onSubmit={(e) => {
        void handleSubmit(e);
      }}
      noValidate
      aria-label="Zion Events Place ocular visit form"
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <input
          ref={fileInputRef}
          id={`${uid}-sv-photo`}
          type="file"
          accept={PAYMENT_PROOF_ACCEPT_ATTRIBUTE}
          disabled={disabled || uploadingPhoto}
          onChange={handlePhotoChange}
          className={styles.srOnly}
        />

        <ChatJourneyHeader
          badge={
            data.purpose === 'visit_and_inquiry'
              ? `Visit + Inquiry · Step ${step} of 3`
              : `Ocular Visit · Step ${step} of 3`
          }
          title={stepHeading[step].title}
          subtitle={stepHeading[step].subtitle}
          steps={OCULAR_STEPS}
          currentStep={step}
          maxUnlockedStep={maxUnlockedStep}
          disabled={disabled || uploadingPhoto}
          onJumpStep={(target) => {
            setStep(target as 1 | 2 | 3);
            setFieldError('');
          }}
        />

        {/* STEP 1: DATE & LIVE TIME SLOTS */}
        {step === 1 ? (
          <div className={styles.journeyStepBody}>
            <ChatInlineDatePicker
              id={`${uid}-sv-date`}
              label="Preferred Visit Date"
              value={visitDate}
              todayIso={data.todayIso}
              confirmedBookedDates={bookedSet}
              activeInquiryDates={inquiredSet}
              ocularMode
              canVisitToday={data.canVisitToday}
              todayClosedReason={data.todayClosedReason}
              disabled={disabled || uploadingPhoto}
              onChange={(iso) => {
                setVisitDate(iso);
                setTimeSlot('');
                setFieldError('');
              }}
            />

            <div className={styles.formField}>
              <span className={styles.ocularSlotHeadingLabel}>
                <Clock size={13} aria-hidden="true" />
                <span>
                  Select Viewing Time <span aria-hidden="true">*</span>
                </span>
              </span>
              {renderSlotGrid()}
            </div>
          </div>
        ) : null}

        {/* STEP 2: VISITOR INFO + OPTIONAL PHOTO */}
        {step === 2 ? (
          <div className={styles.journeyStepBody}>
            <ChatContactFieldSet
              uid={`${uid}-sv`}
              values={contact}
              onChange={(patch) => {
                setContact((prev) => ({ ...prev, ...patch }));
                if (fieldError) setFieldError('');
              }}
              disabled={disabled || uploadingPhoto}
              showErrors={showContactErrors}
            />

            <div className={styles.photoUploadBox}>
              <div className={styles.photoUploadHeader}>
                <span className={styles.formLabel}>Visitor Photo (Optional)</span>
              </div>
              <p className={styles.photoUploadHint}>
                Upload a photo to help our team welcome you on arrival.
              </p>

              {photoPreviewUrl ? (
                <div className={styles.photoUploadPreviewRow}>
                  <div className={styles.photoAvatarThumb}>
                    <Image
                      src={photoPreviewUrl}
                      alt={
                        photoFileName ? `Visitor photo ${photoFileName}` : 'Visitor photo preview'
                      }
                      fill
                      unoptimized
                      sizes="44px"
                      className={styles.photoAvatarImg}
                    />
                  </div>
                  <div className={styles.photoUploadMeta}>
                    <p className={styles.photoUploadName}>{photoFileName || 'Visitor photo'}</p>
                    <div className={styles.photoUploadActions}>
                      <button
                        type="button"
                        className={styles.photoActionBtn}
                        disabled={disabled || uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={12} aria-hidden="true" />
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        className={styles.photoRemoveBtn}
                        disabled={disabled || uploadingPhoto}
                        onClick={handleRemovePhoto}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className={styles.photoUploadActions}>
                  <button
                    type="button"
                    className={styles.photoActionBtn}
                    disabled={disabled || uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={14} aria-hidden="true" />
                    <span>Upload Photo</span>
                  </button>
                </div>
              )}

              {photoError ? (
                <p className={styles.widgetError} role="alert">
                  {photoError}
                </p>
              ) : null}
            </div>

            <div className={styles.formField}>
              <label htmlFor={`${uid}-sv-notes`} className={styles.formLabel}>
                Tour Notes (Optional)
              </label>
              <input
                id={`${uid}-sv-notes`}
                type="text"
                disabled={disabled || uploadingPhoto}
                value={notes}
                maxLength={220}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Visiting with partner & parents"
                className={styles.formInput}
              />
            </div>
          </div>
        ) : null}

        {/* STEP 3: REVIEW & DIRECT IN-PLACE EDIT */}
        {step === 3 ? (
          <div className={styles.reviewSectionList}>
            <div className={styles.reviewCard}>
              <div className={styles.reviewCardHeader}>
                <span className={styles.reviewCardStep}>Step 1 · Ocular Visit Schedule</span>
                <button
                  type="button"
                  className={styles.inlineEditToggle}
                  disabled={disabled || uploadingPhoto}
                  onClick={() => setEditingReviewStep(editingReviewStep === 1 ? null : 1)}
                >
                  {editingReviewStep === 1 ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil size={12} aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>
              {editingReviewStep === 1 ? (
                <div className={styles.inlineEditBox}>
                  <ChatInlineDatePicker
                    id={`${uid}-sv-rev-date`}
                    label="Visit Date"
                    value={visitDate}
                    todayIso={data.todayIso}
                    confirmedBookedDates={bookedSet}
                    activeInquiryDates={inquiredSet}
                    ocularMode
                    canVisitToday={data.canVisitToday}
                    todayClosedReason={data.todayClosedReason}
                    disabled={disabled || uploadingPhoto}
                    onChange={(iso) => {
                      setVisitDate(iso);
                      setTimeSlot('');
                    }}
                  />
                  {renderSlotGrid()}
                </div>
              ) : (
                <p className={styles.reviewCardValue}>
                  {formatReadableIsoDate(visitDate)} · {effectiveTimeSlot}
                </p>
              )}
            </div>

            <div className={styles.reviewCard}>
              <div className={styles.reviewCardHeader}>
                <span className={styles.reviewCardStep}>Step 2 · Visitor Details</span>
                <button
                  type="button"
                  className={styles.inlineEditToggle}
                  disabled={disabled || uploadingPhoto}
                  onClick={() => setEditingReviewStep(editingReviewStep === 2 ? null : 2)}
                >
                  {editingReviewStep === 2 ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil size={12} aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>
              {editingReviewStep === 2 ? (
                <div className={styles.inlineEditBox}>
                  <ChatContactFieldSet
                    uid={`${uid}-sv-rev`}
                    values={contact}
                    onChange={(patch) => setContact((prev) => ({ ...prev, ...patch }))}
                    disabled={disabled || uploadingPhoto}
                    showErrors={showContactErrors}
                  />
                  <div className={styles.formField}>
                    <label htmlFor={`${uid}-sv-rev-notes`} className={styles.formLabel}>
                      Tour Notes (Optional)
                    </label>
                    <input
                      id={`${uid}-sv-rev-notes`}
                      type="text"
                      value={notes}
                      maxLength={220}
                      onChange={(e) => setNotes(e.target.value)}
                      className={styles.formInput}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <p className={styles.reviewCardValue}>{contact.fullName}</p>
                  <p className={styles.reviewCardSub}>
                    {contact.email} · {composeFullPhone(contact.countryCode, contact.phone)}
                  </p>
                  <p className={styles.reviewCardSub}>Facebook: {contact.facebookAccount}</p>
                  {photoPreviewUrl ? (
                    <p className={styles.reviewCardSub}>
                      Visitor Photo: {photoFileName || 'Attached'}
                    </p>
                  ) : null}
                  {notes ? <p className={styles.reviewCardSub}>Notes: {notes}</p> : null}
                </>
              )}
            </div>
          </div>
        ) : null}

        {fieldError ? (
          <p className={styles.widgetError} role="alert">
            {fieldError}
          </p>
        ) : null}

        <div className={styles.widgetFooterRow}>
          {step > 1 ? (
            <button
              type="button"
              className={styles.widgetBackBtn}
              disabled={disabled || uploadingPhoto}
              onClick={() => {
                setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3) : 1));
                setFieldError('');
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : null}

          {step < 3 ? (
            <button
              type="button"
              className={styles.widgetPrimaryBtn}
              style={{ flex: 1, width: 'auto' }}
              disabled={disabled || uploadingPhoto}
              onClick={handleNextStep}
            >
              <span>Continue</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              className={styles.widgetPrimaryBtn}
              style={{ flex: 1, width: 'auto' }}
              disabled={disabled || uploadingPhoto || !onAction}
            >
              <span>
                {uploadingPhoto
                  ? 'Uploading Photo…'
                  : data.purpose === 'visit_and_inquiry'
                    ? 'Confirm Visit & Continue Inquiry'
                    : 'Confirm Ocular Visit'}
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

export function ChatSiteVisitSummaryWidget({
  data,
  disabled,
  onAction,
}: {
  data: SiteVisitSummaryData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const uid = useId();
  const initialPhoneParts = useMemo(() => splitPhoneForCountry(data.phone), [data.phone]);
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDate, setEditDate] = useState(data.visitDate);
  const [editTimeSlot, setEditTimeSlot] = useState(data.timeSlot);
  const [editContact, setEditContact] = useState<ChatContactValues>({
    fullName: data.fullName,
    email: data.email,
    countryCode: initialPhoneParts.countryCode,
    phone: initialPhoneParts.phone,
    facebookAccount: data.facebookAccount ?? '',
  });
  const [editNotes, setEditNotes] = useState(data.notes ?? '');
  const [showEditErrors, setShowEditErrors] = useState(false);
  const [editError, setEditError] = useState('');
  const [liveSlotData, setLiveSlotData] = useState<{
    date: string;
    response: OcularDateSlotsResponse;
  } | null>(null);

  const todayIso = data.todayIso || data.visitDate;
  const bookedSet = useMemo(
    () => new Set(data.confirmedBookedDates ?? []),
    [data.confirmedBookedDates],
  );
  const editWeekday = useMemo(() => getWeekdayFromIso(editDate), [editDate]);

  useEffect(() => {
    if (!isEditing || !/^\d{4}-\d{2}-\d{2}$/.test(editDate) || editWeekday === 1) return;
    const controller = new AbortController();
    void fetch(`/api/client/ocular-slots?date=${encodeURIComponent(editDate)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<OcularDateSlotsResponse>) : null))
      .then((payload) => {
        if (!payload || controller.signal.aborted) return;
        setLiveSlotData({ date: editDate, response: payload });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [isEditing, editDate, editWeekday]);

  const editSlotEntries = useMemo(() => {
    const fallback = editWeekday === 0 ? SITE_VISIT_SUNDAY_SLOTS : SITE_VISIT_WEEKDAY_SLOTS;
    if (liveSlotData && liveSlotData.date === editDate) {
      const list = [...liveSlotData.response.availableSlots];
      if (editDate === data.visitDate && !list.some((item) => item.slot === data.timeSlot)) {
        list.push({
          slot: data.timeSlot,
          windowLabel: data.timeSlot,
          bookedCount: 1,
          maxClients: MAX_OCULAR_CLIENTS_PER_HOUR,
          remainingSpots: 1,
          isShared: false,
          isFull: false,
          durationNote: '',
        });
      }
      return list;
    }
    return fallback.map((slot) => ({
      slot,
      windowLabel: slot,
      bookedCount: 0,
      maxClients: MAX_OCULAR_CLIENTS_PER_HOUR,
      remainingSpots: MAX_OCULAR_CLIENTS_PER_HOUR,
      isShared: false,
      isFull: false,
      durationNote: '',
    }));
  }, [liveSlotData, editDate, editWeekday, data.visitDate, data.timeSlot]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.visitReference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveInlineEdit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || !onAction) return;

    setShowEditErrors(true);
    const contactValidation = validateChatContactValues(editContact);
    if (contactValidation.firstError) {
      setEditError(contactValidation.firstError);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate) || editWeekday === 1) {
      setEditError('Closed Mondays. Please choose another date.');
      return;
    }
    if (!editTimeSlot || !editSlotEntries.some((entry) => entry.slot === editTimeSlot)) {
      setEditError('Please select an available viewing time.');
      return;
    }

    const fullPhone = composeFullPhone(editContact.countryCode, editContact.phone);
    setEditError('');
    setIsEditing(false);
    const readable = formatReadableIsoDate(editDate);
    onAction({
      type: 'submit_site_visit',
      label: `Updated ocular visit to ${readable} at ${editTimeSlot}`,
      value: JSON.stringify({
        strictBookingParity: true,
        existingReference: data.visitReference,
        name: editContact.fullName.trim().replace(/\s+/g, ' ').slice(0, 90),
        email: editContact.email.trim().toLowerCase().slice(0, 120),
        phone: fullPhone.slice(0, 30),
        facebookAccount: editContact.facebookAccount.trim().slice(0, 180),
        date: editDate,
        timeSlot: editTimeSlot,
        notes: editNotes.trim().slice(0, 220),
        ...(data.visitorPhotoUrl
          ? {
              visitorPhotoUrl: data.visitorPhotoUrl,
              visitorPhotoFileName: data.visitorPhotoFileName,
            }
          : {}),
        purpose: data.purpose,
      }),
    });
  };

  const statusText = data.emailQueued
    ? `Confirmation email queued for ${data.email}.`
    : data.emailSent
      ? `Confirmation email sent to ${data.email}.`
      : `Visit scheduled under ${data.visitReference}.`;

  return (
    <div className={styles.summaryCard} role="region" aria-label="Ocular visit confirmation pass">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <div className={styles.summaryHeader}>
          <div className={styles.summaryHeaderLeft}>
            <span className={styles.widgetIconBadge} aria-hidden="true">
              <MapPin size={14} />
            </span>
            <span className={styles.summaryTitle}>Ocular Visit Scheduled</span>
          </div>
          <div className={styles.ticketRow}>
            <span className={styles.ticketBadge}>
              <Ticket size={13} aria-hidden="true" />
              {data.visitReference}
            </span>
            <button
              type="button"
              className={styles.copyTicketBtn}
              onClick={() => {
                void handleCopy();
              }}
              aria-label={`Copy ocular visit reference ${data.visitReference}`}
            >
              {copied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {isEditing ? (
          <form className={styles.inlineEditBox} onSubmit={handleSaveInlineEdit} noValidate>
            <div className={styles.inlineEditHeader}>
              <span className={styles.inlineEditTitle}>Edit Ocular Visit</span>
              <button
                type="button"
                className={styles.inlineEditToggle}
                onClick={() => {
                  setIsEditing(false);
                  setEditError('');
                }}
              >
                <X size={13} aria-hidden="true" />
                <span>Cancel</span>
              </button>
            </div>

            <ChatInlineDatePicker
              id={`${uid}-edit-vdate`}
              label="Visit Date"
              value={editDate}
              todayIso={todayIso}
              confirmedBookedDates={bookedSet}
              ocularMode
              disabled={disabled}
              onChange={(iso) => {
                setEditDate(iso);
                setEditTimeSlot('');
              }}
            />

            <div className={styles.formField}>
              <span className={styles.formLabel}>Select Viewing Time</span>
              {editWeekday === 1 ? (
                <p className={styles.widgetError} role="alert">
                  Closed Mondays. Please choose another date.
                </p>
              ) : editSlotEntries.length === 0 ? (
                <p className={styles.widgetError} role="alert">
                  All viewing times on this date are full. Please choose another date.
                </p>
              ) : (
                <>
                  <div className={styles.timeSlotGrid} role="radiogroup" aria-label="Viewing time">
                    {editSlotEntries.map((entry) => {
                      const active = editTimeSlot === entry.slot;
                      return (
                        <label
                          key={entry.slot}
                          className={[
                            styles.ocularSlotBtn,
                            active ? styles.ocularSlotBtnSelected : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <input
                            className="sr-only"
                            type="radio"
                            name={`${uid}-edit-viewing-time`}
                            value={entry.slot}
                            checked={active}
                            disabled={disabled}
                            onChange={() => setEditTimeSlot(entry.slot)}
                          />
                          <span className={styles.ocularSlotTopRow}>
                            <span className={styles.ocularSlotTime}>
                              {entry.windowLabel || entry.slot}
                            </span>
                            <span
                              className={`${styles.ocularSlotIndicator} ${active ? styles.ocularSlotIndicatorSelected : ''}`}
                              aria-hidden="true"
                            >
                              {active ? <Check size={12} strokeWidth={3} /> : null}
                            </span>
                          </span>
                          <span className={styles.ocularSlotMetaRow}>
                            {active ? (
                              <span className={styles.ocularSlotTagSelected}>Selected</span>
                            ) : (
                              <span className={styles.ocularSlotTagOpen}>Available</span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {editSlotEntries.find((entry) => entry.slot === editTimeSlot)?.isShared ? (
                    <div className={styles.ocularSharedNotice} role="status" aria-live="polite">
                      <Info
                        size={15}
                        className={styles.ocularSharedNoticeIcon}
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Reminder:</strong> Another client has also booked this viewing time.
                        Your visit is still welcome and will be hosted as a shared{' '}
                        {OCULAR_SHARED_DURATION_MINUTES}-minute tour.
                      </span>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <ChatContactFieldSet
              uid={`${uid}-edit-v`}
              values={editContact}
              onChange={(patch) => setEditContact((prev) => ({ ...prev, ...patch }))}
              disabled={disabled}
              showErrors={showEditErrors}
            />

            <div className={styles.formField}>
              <label htmlFor={`${uid}-edit-vnotes`} className={styles.formLabel}>
                Tour Notes (Optional)
              </label>
              <input
                id={`${uid}-edit-vnotes`}
                type="text"
                value={editNotes}
                disabled={disabled}
                onChange={(e) => setEditNotes(e.target.value)}
                className={styles.formInput}
              />
            </div>

            {editError ? (
              <p className={styles.widgetError} role="alert">
                {editError}
              </p>
            ) : null}

            <button
              type="submit"
              className={styles.widgetPrimaryBtn}
              disabled={disabled || !onAction}
            >
              <Check size={15} aria-hidden="true" />
              <span>Save Changes</span>
            </button>
          </form>
        ) : (
          <>
            {data.visitorPhotoUrl ? (
              <div className={styles.photoUploadPreviewRow}>
                <div className={styles.photoAvatarThumb}>
                  <Image
                    src={data.visitorPhotoUrl}
                    alt={`Visitor photo for ${data.fullName}`}
                    fill
                    unoptimized
                    sizes="44px"
                    className={styles.photoAvatarImg}
                  />
                </div>
                <div className={styles.photoUploadMeta}>
                  <p className={styles.photoUploadName}>Visitor Photo Attached</p>
                  <p className={styles.photoUploadHint}>Attached for gate check-in</p>
                </div>
              </div>
            ) : null}

            <dl className={styles.summaryGrid}>
              <div className={styles.summaryRow}>
                <dt>Visitor</dt>
                <dd>
                  {data.fullName}
                  <span className={styles.summaryDateNote}>
                    {data.email} · {data.phone}
                  </span>
                  {data.facebookAccount ? (
                    <span className={styles.summaryDateNote}>Facebook: {data.facebookAccount}</span>
                  ) : null}
                </dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Ocular Schedule</dt>
                <dd>
                  {data.visitDateReadable} · {data.timeSlot}
                  <span className={styles.summaryDateNote}>{data.visitingHours}</span>
                </dd>
              </div>
              {data.notes ? (
                <div className={styles.summaryRow}>
                  <dt>Notes</dt>
                  <dd>{data.notes}</dd>
                </div>
              ) : null}
            </dl>
          </>
        )}

        <div
          className={data.emailQueued ? styles.summaryStatusQueued : styles.summaryStatusStack}
          role="status"
        >
          <p className={styles.summaryStatusLine}>
            {data.emailQueued ? (
              <Clock size={14} aria-hidden="true" />
            ) : data.emailSent ? (
              <Mail size={14} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={14} aria-hidden="true" />
            )}
            <span>{statusText}</span>
          </p>
        </div>

        <div className={styles.nextStepsBox}>
          <p className={styles.nextStepsTitle}>Next Steps</p>
          <ol className={styles.nextStepsList}>
            <li>Arrive 10–15 minutes early and present {data.visitReference} at the gate.</li>
            <li>Tap Open Zion Map below anytime for directions to Zion Events Place.</li>
          </ol>
        </div>

        {onAction ? (
          <button
            type="button"
            className={styles.widgetSecondaryBtn}
            disabled={disabled}
            onClick={() => {
              setIsEditing((prev) => !prev);
              setEditError('');
            }}
          >
            <Pencil size={14} aria-hidden="true" />
            <span>{isEditing ? 'Close Editor' : 'Edit Visit Details'}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
