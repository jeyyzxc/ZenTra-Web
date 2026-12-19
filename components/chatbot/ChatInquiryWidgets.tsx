'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Cake,
  Calendar,
  CalendarCheck,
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
  Sparkles,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { formatReadableDate } from '@/lib/booking/booking-helpers';
import { evaluateConciergeDate } from '@/lib/chatbot/concierge-enhancements';
import { useLiveZionCalendar } from '@/components/client/useLiveZionCalendar';
import { computeDirectBookingPricing } from '@/lib/chatbot/direct-booking-flow';
import { CONCIERGE_EVENT_OPTIONS, getConciergePackageOptions } from '@/lib/chatbot/inquiry-flow';
import type { ChatReplyWidget, ReceptionistAction } from '@/lib/chatbot/types';
import {
  ChatContactFieldSet,
  ChatGuestStepperCard,
  ChatInlineDatePicker,
  ChatJourneyHeader,
  composeFullPhone,
  scrollChatLogToWidget,
  splitPhoneForCountry,
  validateChatContactValues,
  type ChatContactValues,
} from './ChatFormPrimitives';
import styles from './Chatbot.module.css';

type InquiryFormData = Extract<ChatReplyWidget, { type: 'inquiry_form' }>;
type EventSelectorData = Extract<ChatReplyWidget, { type: 'event_selector' }>;
type PackageSelectorData = Extract<ChatReplyWidget, { type: 'package_selector' }>;
type GuestSelectorData = Extract<ChatReplyWidget, { type: 'guest_selector' }>;
type InquirySummaryData = Extract<ChatReplyWidget, { type: 'inquiry_summary' }>;

const INQUIRY_STEPS = [
  { number: 1, label: 'Contact' },
  { number: 2, label: 'Event' },
  { number: 3, label: 'Package' },
  { number: 4, label: 'Guests' },
  { number: 5, label: 'Review' },
] as const;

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
  prefix,
}: {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle?: string;
  prefix?: string;
}) {
  return (
    <div className={styles.stepProgressBlock}>
      <div className={styles.widgetHeaderRow}>
        <span className={styles.widgetStepBadge}>
          {prefix ? `${prefix} · Step ${step} of 5` : `Step ${step} of 5`}
        </span>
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
  const cardRef = useRef<HTMLFormElement | null>(null);
  const hasMountedRef = useRef(false);
  const initialPhoneParts = useMemo(
    () => splitPhoneForCountry(data.initialPhone),
    [data.initialPhone],
  );
  const todayIso = useMemo(() => {
    if (data.todayIso) return data.todayIso;
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, [data.todayIso]);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [editingReviewStep, setEditingReviewStep] = useState<null | 1 | 2 | 3 | 4>(null);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    scrollChatLogToWidget(cardRef.current);
  }, [step]);

  const [contact, setContact] = useState<ChatContactValues>({
    fullName: data.initialName ?? '',
    email: data.initialEmail ?? '',
    countryCode: initialPhoneParts.countryCode,
    phone: initialPhoneParts.phone,
    facebookAccount: data.initialFacebook ?? '',
  });
  const [eventType, setEventType] = useState(data.initialEventType ?? '');
  const [packageName, setPackageName] = useState(data.initialPackageName ?? '');
  const [guestCount, setGuestCount] = useState(data.initialGuests ?? 100);
  const [targetDate, setTargetDate] = useState(data.prefilledDate ?? '');
  const [notes, setNotes] = useState('');
  const [showContactErrors, setShowContactErrors] = useState(false);
  const [fieldError, setFieldError] = useState('');

  const { calendarSets: liveCalendar } = useLiveZionCalendar({
    initialBookedDates: data.confirmedBookedDates,
    initialInquiredDates: data.activeInquiryDates,
  });
  const bookedSet = liveCalendar.bookedDates;
  const inquiredSet = useMemo(
    () => new Set<string>([...liveCalendar.pendingDates, ...liveCalendar.inquiredDates]),
    [liveCalendar.pendingDates, liveCalendar.inquiredDates],
  );

  const packageOptions = useMemo(
    () => getConciergePackageOptions(eventType || 'Wedding'),
    [eventType],
  );

  const livePricing = useMemo(() => {
    if (!eventType || !packageName) return null;
    return computeDirectBookingPricing(eventType, packageName, guestCount, targetDate);
  }, [eventType, packageName, guestCount, targetDate]);

  const handleSelectEventType = (nextEvent: string) => {
    setEventType(nextEvent);
    const nextPackages = getConciergePackageOptions(nextEvent);
    if (!nextPackages.some((pkg) => pkg.label === packageName)) {
      setPackageName(nextPackages[0]?.label ?? 'Custom Proposal');
    }
    setFieldError('');
  };

  const validateDate = (iso: string): string => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return 'Please select your target event date.';
    }
    if (iso < todayIso) {
      return 'Please choose today or an upcoming open date.';
    }
    const evaluated = evaluateConciergeDate(
      iso,
      bookedSet,
      inquiredSet,
      liveCalendar.unavailableDates,
    );
    if (evaluated.indicator !== 'available' && evaluated.indicator !== 'inquired') {
      return `${evaluated.readable} is unavailable (${evaluated.label}).`;
    }
    return '';
  };

  const handleNextStep = () => {
    setFieldError('');
    if (step === 1) {
      setShowContactErrors(true);
      const validation = validateChatContactValues(contact);
      if (validation.firstError) {
        setFieldError(validation.firstError);
        return;
      }
      setStep(2);
      setMaxUnlockedStep((prev) => (prev < 2 ? 2 : prev));
      return;
    }
    if (step === 2) {
      if (!eventType) {
        setFieldError('Please select an event type.');
        return;
      }
      setStep(3);
      setMaxUnlockedStep((prev) => (prev < 3 ? 3 : prev));
      return;
    }
    if (step === 3) {
      if (!packageName) {
        setFieldError('Please select a package option.');
        return;
      }
      setStep(4);
      setMaxUnlockedStep((prev) => (prev < 4 ? 4 : prev));
      return;
    }
    if (step === 4) {
      if (guestCount < 10 || guestCount > 500) {
        setFieldError('Please enter a guest count between 10 and 500.');
        return;
      }
      setStep(5);
      setMaxUnlockedStep(5);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || !onAction) return;

    setShowContactErrors(true);
    const contactValidation = validateChatContactValues(contact);
    if (contactValidation.firstError) {
      setFieldError(contactValidation.firstError);
      return;
    }
    if (!eventType) {
      setFieldError('Please choose an event type.');
      return;
    }
    if (!packageName) {
      setFieldError('Please choose a package option.');
      return;
    }
    if (guestCount < 10 || guestCount > 500) {
      setFieldError('Please enter an estimated guest count between 10 and 500.');
      return;
    }
    const dateErr = validateDate(targetDate);
    if (dateErr) {
      setFieldError(dateErr);
      return;
    }

    const fullPhone = composeFullPhone(contact.countryCode, contact.phone);
    setFieldError('');
    setEditingReviewStep(null);
    onAction({
      type: 'submit_complete_inquiry',
      label: `Submitted ${eventType} inquiry (${packageName}, ${guestCount} pax)`,
      value: JSON.stringify({
        strictBookingParity: true,
        name: contact.fullName.trim().replace(/\s+/g, ' ').slice(0, 100),
        email: contact.email.trim().toLowerCase().slice(0, 254),
        phone: fullPhone.slice(0, 30),
        facebookAccount: contact.facebookAccount.trim().slice(0, 180),
        eventType,
        packageName,
        guests: guestCount,
        targetDate,
        notes: notes.trim().slice(0, 260),
      }),
    });
  };

  const stepMeta: Record<1 | 2 | 3 | 4 | 5, { title: string; subtitle: string }> = {
    1: { title: 'Contact Info', subtitle: 'Enter your contact details to request a quote.' },
    2: { title: 'Event Type', subtitle: 'Select the celebration you are planning.' },
    3: {
      title: `${eventType || 'Event'} Packages`,
      subtitle: 'Choose a package or compare options.',
    },
    4: { title: 'Guest Count', subtitle: 'Set your estimated guest headcount.' },
    5: { title: 'Date & Review', subtitle: 'Choose your date and review before submitting.' },
  };

  return (
    <form
      ref={cardRef}
      className={styles.widgetCard}
      onSubmit={handleSubmit}
      noValidate
      aria-label="Zion event inquiry journey"
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <ChatJourneyHeader
          badge={`Inquiry · Step ${step} of 5`}
          title={stepMeta[step].title}
          subtitle={stepMeta[step].subtitle}
          steps={INQUIRY_STEPS}
          currentStep={step}
          maxUnlockedStep={maxUnlockedStep}
          disabled={disabled}
          onJumpStep={(target) => {
            setStep(target as 1 | 2 | 3 | 4 | 5);
            setFieldError('');
          }}
        />

        {step === 1 && data.prefilledDateReadable ? (
          <div className={styles.widgetNotice}>
            <Calendar size={14} aria-hidden="true" />
            <span>
              Saved target date: <strong>{data.prefilledDateReadable}</strong>
            </span>
          </div>
        ) : null}

        {/* STEP 1: CONTACT DETAILS */}
        {step === 1 ? (
          <ChatContactFieldSet
            uid={`${uid}-inq`}
            values={contact}
            onChange={(patch) => {
              setContact((prev) => ({ ...prev, ...patch }));
              if (fieldError) setFieldError('');
            }}
            disabled={disabled}
            showErrors={showContactErrors}
          />
        ) : null}

        {/* STEP 2: EVENT TYPE */}
        {step === 2 ? (
          <div className={styles.eventPillGrid} role="radiogroup" aria-label="Choose event type">
            {CONCIERGE_EVENT_OPTIONS.map((option) => {
              const selected = eventType === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  disabled={disabled}
                  aria-checked={selected}
                  title={option.tagline}
                  className={`${styles.eventPillBtn} ${selected ? styles.optionCardSelected : ''}`}
                  onClick={() => handleSelectEventType(option.id)}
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
        ) : null}

        {/* STEP 3: OFFICIAL PACKAGE */}
        {step === 3 ? (
          <div className={styles.journeyStepBody}>
            <div
              className={styles.packageCompactList}
              role="radiogroup"
              aria-label="Package options"
            >
              {packageOptions.map((pkg) => {
                const selected = packageName === pkg.label;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    role="radio"
                    disabled={disabled}
                    aria-checked={selected}
                    className={`${styles.packageCompactBtn} ${selected ? styles.optionCardSelected : ''}`}
                    onClick={() => {
                      setPackageName(pkg.label);
                      setFieldError('');
                    }}
                  >
                    <span className={styles.packageCompactTop}>
                      <span className={styles.packageCompactTitle}>{pkg.label}</span>
                      <span className={styles.packageCompactRight}>
                        <span className={styles.packageCompactPrice}>
                          {pkg.compactPrice || pkg.priceRange}
                        </span>
                        {selected ? (
                          <Check
                            size={15}
                            className={styles.packageCompactCheck}
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>
                    </span>
                    <span className={styles.packageCompactMeta}>
                      {pkg.compactMeta || pkg.guests}
                    </span>
                  </button>
                );
              })}
            </div>

            {onAction ? (
              <button
                type="button"
                className={styles.widgetSecondaryBtnCompact}
                disabled={disabled}
                onClick={() =>
                  onAction({
                    type: 'compare_packages',
                    label: `Compare ${eventType || 'Wedding'} packages`,
                  })
                }
              >
                <Columns2 size={14} aria-hidden="true" />
                <span>Compare Packages</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* STEP 4: GUEST COUNT + LIVE ESTIMATE */}
        {step === 4 ? (
          <ChatGuestStepperCard
            uid={`${uid}-inq`}
            guests={guestCount}
            onChange={(next) => {
              setGuestCount(next);
              setFieldError('');
            }}
            disabled={disabled}
            pricePreview={
              livePricing
                ? {
                    label: `${packageName} Estimate`,
                    totalLabel: livePricing.estimatedTotalLabel,
                    note: `Downpayment: ${livePricing.downpaymentLabel}`,
                  }
                : undefined
            }
          />
        ) : null}

        {/* STEP 5: DATE, NOTES & 4 INLINE-EDITABLE REVIEW CARDS */}
        {step === 5 ? (
          <div className={styles.journeyStepBody}>
            <ChatInlineDatePicker
              id={`${uid}-inq-date`}
              label="Target Event Date"
              value={targetDate}
              todayIso={todayIso}
              confirmedBookedDates={bookedSet}
              activeInquiryDates={inquiredSet}
              disabled={disabled}
              placeholder="Select your target event date"
              onChange={(iso) => {
                setTargetDate(iso);
                setFieldError('');
              }}
            />

            <div className={styles.formField}>
              <label htmlFor={`${uid}-inq-notes`} className={styles.formLabel}>
                Questions or Notes (Optional)
              </label>
              <input
                id={`${uid}-inq-notes`}
                type="text"
                disabled={disabled}
                value={notes}
                maxLength={260}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Custom catering menu or styling questions"
                className={styles.formInput}
              />
            </div>

            <div className={styles.reviewSummaryCard}>
              <div className={styles.reviewSummaryRow}>
                <div className={styles.reviewCardHeader}>
                  <span className={styles.reviewCardStep}>Contact</span>
                  <button
                    type="button"
                    className={styles.inlineEditToggle}
                    disabled={disabled}
                    onClick={() => setEditingReviewStep(editingReviewStep === 1 ? null : 1)}
                  >
                    {editingReviewStep === 1 ? (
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
                {editingReviewStep === 1 ? (
                  <div className={styles.inlineEditBox}>
                    <ChatContactFieldSet
                      uid={`${uid}-inq-rev`}
                      values={contact}
                      onChange={(patch) => setContact((prev) => ({ ...prev, ...patch }))}
                      disabled={disabled}
                      showErrors={showContactErrors}
                    />
                  </div>
                ) : (
                  <>
                    <p className={styles.reviewCardValue}>{contact.fullName}</p>
                    <p className={styles.reviewCardSub}>
                      {contact.email} · {composeFullPhone(contact.countryCode, contact.phone)}
                    </p>
                    <p className={styles.reviewCardSub}>Facebook: {contact.facebookAccount}</p>
                  </>
                )}
              </div>

              <div className={styles.reviewSummaryRow}>
                <div className={styles.reviewCardHeader}>
                  <span className={styles.reviewCardStep}>Event Type</span>
                  <button
                    type="button"
                    className={styles.inlineEditToggle}
                    disabled={disabled}
                    onClick={() => setEditingReviewStep(editingReviewStep === 2 ? null : 2)}
                  >
                    {editingReviewStep === 2 ? (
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
                {editingReviewStep === 2 ? (
                  <select
                    aria-label="Edit event type"
                    value={eventType}
                    onChange={(e) => handleSelectEventType(e.target.value)}
                    className={styles.formInput}
                  >
                    {CONCIERGE_EVENT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className={styles.reviewCardValue}>{eventType}</p>
                )}
              </div>

              <div className={styles.reviewSummaryRow}>
                <div className={styles.reviewCardHeader}>
                  <span className={styles.reviewCardStep}>Package</span>
                  <button
                    type="button"
                    className={styles.inlineEditToggle}
                    disabled={disabled}
                    onClick={() => setEditingReviewStep(editingReviewStep === 3 ? null : 3)}
                  >
                    {editingReviewStep === 3 ? (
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
                {editingReviewStep === 3 ? (
                  <select
                    aria-label="Edit package"
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    className={styles.formInput}
                  >
                    {packageOptions.map((pkg) => (
                      <option key={pkg.id} value={pkg.label}>
                        {pkg.label} ({pkg.compactPrice || pkg.priceRange})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className={styles.reviewCardValue}>
                    {packageName}
                    {livePricing ? ` · ${livePricing.estimatedTotalLabel}` : ''}
                  </p>
                )}
              </div>

              <div className={styles.reviewSummaryRow}>
                <div className={styles.reviewCardHeader}>
                  <span className={styles.reviewCardStep}>Estimated Guests</span>
                  <button
                    type="button"
                    className={styles.inlineEditToggle}
                    disabled={disabled}
                    onClick={() => setEditingReviewStep(editingReviewStep === 4 ? null : 4)}
                  >
                    {editingReviewStep === 4 ? (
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
                {editingReviewStep === 4 ? (
                  <ChatGuestStepperCard
                    uid={`${uid}-inq-rev`}
                    guests={guestCount}
                    onChange={setGuestCount}
                    disabled={disabled}
                  />
                ) : (
                  <p className={styles.reviewCardValue}>
                    {guestCount} pax
                    {targetDate ? ` · ${formatReadableDate(targetDate)}` : ''}
                  </p>
                )}
              </div>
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
              disabled={disabled}
              onClick={() => {
                setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : 1));
                setFieldError('');
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : null}

          {step < 5 ? (
            <button
              type="button"
              className={`${styles.widgetPrimaryBtn} ${styles.widgetFooterGrow}`}
              disabled={disabled}
              onClick={handleNextStep}
            >
              <span>Continue</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              className={`${styles.widgetPrimaryBtn} ${styles.widgetFooterGrow}`}
              disabled={disabled || !onAction}
            >
              <span>Submit Event Inquiry</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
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
  const isBooking = data.flowMode === 'direct_booking';
  return (
    <div className={styles.widgetCard} role="group" aria-label="Choose your event type">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader
          step={isBooking ? 1 : 2}
          prefix={isBooking ? 'Booking' : undefined}
          title="Event Type"
          subtitle={
            isBooking
              ? 'Choose the event you are hosting.'
              : 'Select the type of event you are inquiring about.'
          }
        />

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
  const isBooking = data.flowMode === 'direct_booking';
  return (
    <div className={styles.widgetCard} role="region" aria-label="Choose your event package">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader
          step={isBooking ? 2 : 3}
          prefix={isBooking ? 'Booking' : undefined}
          title={`${data.eventType} Packages`}
          subtitle="Choose a package or compare options."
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

  const isBooking = data.flowMode === 'direct_booking';
  return (
    <div className={styles.widgetCard} role="region" aria-label="Select estimated guest count">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <WidgetStepHeader
          step={isBooking ? 3 : 4}
          prefix={isBooking ? 'Booking' : undefined}
          title="Estimated Guests"
          subtitle="Select a preset or enter your guest count."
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
  const uid = useId();
  const initialPhoneParts = useMemo(() => splitPhoneForCountry(data.phone), [data.phone]);
  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContact, setEditContact] = useState<ChatContactValues>({
    fullName: data.fullName,
    email: data.email,
    countryCode: initialPhoneParts.countryCode,
    phone: initialPhoneParts.phone,
    facebookAccount: data.facebookAccount ?? '',
  });
  const [editEventType, setEditEventType] = useState(data.eventType);
  const [editPackageName, setEditPackageName] = useState(data.packageName);
  const [editGuests, setEditGuests] = useState(data.guests);
  const [editDate, setEditDate] = useState(data.targetDate);
  const [showEditErrors, setShowEditErrors] = useState(false);
  const [editError, setEditError] = useState('');

  const availablePackages = useMemo(
    () => getConciergePackageOptions(editEventType || 'Wedding'),
    [editEventType],
  );
  const emptySet = useMemo(() => new Set<string>(), []);

  const handleCopyTicket = async () => {
    try {
      await navigator.clipboard.writeText(data.ticketNumber);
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
    if (!Number.isFinite(editGuests) || editGuests < 10 || editGuests > 500) {
      setEditError('Please enter a guest count between 10 and 500.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      setEditError('Please select a valid target event date.');
      return;
    }

    const fullPhone = composeFullPhone(editContact.countryCode, editContact.phone);
    setEditError('');
    setIsEditing(false);
    onAction({
      type: 'update_inquiry_inline',
      label: `Updated inquiry details (${editEventType}, ${editPackageName})`,
      value: JSON.stringify({
        strictBookingParity: true,
        name: editContact.fullName.trim().replace(/\s+/g, ' ').slice(0, 90),
        email: editContact.email.trim().toLowerCase().slice(0, 120),
        phone: fullPhone.slice(0, 30),
        facebookAccount: editContact.facebookAccount.trim().slice(0, 180),
        eventType: editEventType,
        packageName: editPackageName,
        guests: editGuests,
        targetDate: editDate,
      }),
    });
  };

  const statusText = data.emailQueued
    ? `Confirmation email queued for ${data.email}.`
    : data.emailSent
      ? `Confirmation email sent to ${data.email}.`
      : `Inquiry saved under ${data.ticketNumber}.`;

  return (
    <div className={styles.summaryCard} role="region" aria-label="Official client inquiry summary">
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <div className={styles.summaryHeader}>
          <div className={styles.summaryHeaderLeft}>
            <span className={styles.widgetIconBadge} aria-hidden="true">
              <Sparkles size={14} />
            </span>
            <span className={styles.summaryTitle}>Inquiry Summary</span>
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

        {isEditing ? (
          <form className={styles.inlineEditBox} onSubmit={handleSaveInlineEdit} noValidate>
            <div className={styles.inlineEditHeader}>
              <span className={styles.inlineEditTitle}>Edit Inquiry Details</span>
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

            <ChatContactFieldSet
              uid={`${uid}-edit`}
              values={editContact}
              onChange={(patch) => setEditContact((prev) => ({ ...prev, ...patch }))}
              disabled={disabled}
              showErrors={showEditErrors}
            />

            <div className={styles.formField}>
              <label htmlFor={`${uid}-edit-event`} className={styles.formLabel}>
                Event Type
              </label>
              <select
                id={`${uid}-edit-event`}
                value={editEventType}
                disabled={disabled}
                onChange={(e) => {
                  const nextEvent = e.target.value;
                  setEditEventType(nextEvent);
                  const nextOptions = getConciergePackageOptions(nextEvent);
                  if (!nextOptions.some((pkg) => pkg.label === editPackageName)) {
                    setEditPackageName(nextOptions[0]?.label ?? 'Custom Proposal');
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
              <label htmlFor={`${uid}-edit-package`} className={styles.formLabel}>
                Package
              </label>
              <select
                id={`${uid}-edit-package`}
                value={editPackageName}
                disabled={disabled}
                onChange={(e) => setEditPackageName(e.target.value)}
                className={styles.formInput}
              >
                {availablePackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.label}>
                    {pkg.label} ({pkg.compactPrice})
                  </option>
                ))}
              </select>
            </div>

            <ChatGuestStepperCard
              uid={`${uid}-edit`}
              guests={editGuests}
              onChange={setEditGuests}
              disabled={disabled}
            />

            <ChatInlineDatePicker
              id={`${uid}-edit-date`}
              label="Target Event Date"
              value={editDate}
              todayIso={todayIso}
              confirmedBookedDates={emptySet}
              disabled={disabled}
              onChange={setEditDate}
            />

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
              <dt>Event &amp; Package</dt>
              <dd>
                {data.eventType} · {data.packageName} ({data.guests} pax)
              </dd>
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
                <dt>Ocular Visit</dt>
                <dd>{data.siteVisitDateReadable}</dd>
              </div>
            ) : null}
          </dl>
        )}

        <div
          className={data.emailQueued ? styles.summaryStatusQueued : styles.summaryStatusStack}
          role="status"
        >
          <p className={styles.summaryStatusLine}>
            {data.emailQueued ? (
              <Clock size={15} aria-hidden="true" />
            ) : data.emailSent ? (
              <Mail size={15} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={15} aria-hidden="true" />
            )}
            <span>{statusText}</span>
          </p>
        </div>

        <div className={styles.nextStepsBox}>
          <p className={styles.nextStepsTitle}>Next Steps</p>
          <ol className={styles.nextStepsList}>
            <li>Our coordinator will follow up within 24 hours with a tailored quote.</li>
            <li>Keep {data.ticketNumber} handy when booking or visiting Zion Events Place.</li>
          </ol>
        </div>

        <div className={styles.summaryActions}>
          {onAction ? (
            <button
              type="button"
              className={styles.widgetPrimaryBtn}
              disabled={disabled}
              onClick={() =>
                onAction({
                  type: 'start_direct_booking',
                  label: `Book ${data.eventType}`,
                  value: JSON.stringify({
                    eventType: data.eventType,
                    packageName: data.packageName,
                    guests: data.guests,
                    date: data.targetDate,
                  }),
                })
              }
            >
              <CalendarCheck size={15} aria-hidden="true" />
              <span>Book an Event</span>
            </button>
          ) : (
            <Link
              href={data.bookingAutoFillHref}
              className={styles.summaryPrimaryLink}
              onClick={onNavigate}
            >
              <span>Proceed to Book Now</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            className={styles.widgetSecondaryBtn}
            disabled={disabled || !onAction}
            onClick={() => {
              setIsEditing((prev) => !prev);
              setEditError('');
            }}
          >
            <Pencil size={15} aria-hidden="true" />
            <span>{isEditing ? 'Close Editor' : 'Edit Details'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
