'use client';

import Image from 'next/image';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Award,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  Minus,
  PartyPopper,
  Pencil,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
} from 'lucide-react';
import { type ChangeEvent, type DragEvent, useEffect, useId, useRef, useState } from 'react';

import styles from './BookingJourney.module.css';
import BookingZionMapAndRecap from './BookingZionMapAndRecap';
import {
  COUNTRY_CODES,
  evaluateOcularVisitDate,
  formatPhoneForCountry,
  formatReadableDate,
  getGuestScaleLabel,
  getManilaNowInfo,
  getPhoneRule,
  resolveOcularVisitDateStatus,
  resolveScheduleStatus,
  validateEmail,
  validateFacebookAccount,
  validateFullName,
  validatePhone,
  validateVisitorPhotoMeta,
} from './bookingFormHelpers';
import type { StepDescriptor, StepNumber } from './JourneyMountainMap';

import ZionDatePicker from '@/components/client/ZionDatePicker';
import ZionSelectPopover from '@/components/client/ZionSelectPopover';
import { BRAND } from '@/config/brand';
import { formatPaymentProofSize, PAYMENT_PROOF_ACCEPT_ATTRIBUTE } from '@/config/payment-channels';
import { computeDirectBookingPricing } from '@/lib/chatbot/direct-booking-flow';
import { CONCIERGE_EVENT_OPTIONS, getConciergePackageOptions } from '@/lib/chatbot/inquiry-flow';
import {
  getOcularWindowLabel,
  MAX_OCULAR_CLIENTS_PER_HOUR,
  OCULAR_SHARED_DURATION_MINUTES,
  type OcularDateSlotsResponse,
  type OcularTimeSlotAvailability,
} from '@/lib/ocular-visit-schedule';
import {
  getHolidayNameForIso,
  PUBLIC_CALENDAR_MAX_FUTURE_YEARS,
  type LiveZionCalendarSets,
} from '@/lib/public-calendar';

export const OCULAR_VISIT_STEPS: readonly StepDescriptor[] = [
  { step: 1, code: 'Step 1', milestoneTitle: 'Date & Time' },
  { step: 2, code: 'Step 2', milestoneTitle: 'Visitor Info' },
  { step: 3, code: 'Step 3', milestoneTitle: 'Confirm Visit' },
] as const;

export const OCULAR_VISIT_EMOTES: readonly string[] = ['🗓️', '📸', '🏛️'] as const;

export const INQUIRY_JOURNEY_STEPS: readonly StepDescriptor[] = [
  { step: 1, code: 'Step 1', milestoneTitle: 'Contact Info' },
  { step: 2, code: 'Step 2', milestoneTitle: 'Event Type' },
  { step: 3, code: 'Step 3', milestoneTitle: 'Package' },
  { step: 4, code: 'Step 4', milestoneTitle: 'Guest Count' },
  { step: 5, code: 'Step 5', milestoneTitle: 'Date & Review' },
] as const;

export const INQUIRY_JOURNEY_EMOTES: readonly string[] = ['💌', '✨', '📋', '👥', '📅'] as const;

const GUEST_PRESETS = [30, 50, 70, 100, 120, 150] as const;

export interface OcularVisitFormState {
  visitTiming: 'today' | 'other_day';
  visitDate: string;
  timeSlot: string;
  fullName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  facebookAccount: string;
  notes: string;
  visitorPhotoFile: File | null;
  visitorPhotoName: string;
  visitorPhotoByteSize: number;
  visitorPhotoPreviewUrl: string;
}

export interface OcularVisitSubmissionResult {
  referenceNumber: string;
  inquiryReference: string;
  emailSent: boolean;
  emailQueued: boolean;
  emailRecipient: string;
  visitorPhotoUrl?: string;
}

export interface InquiryFlowFormState {
  fullName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  facebookAccount: string;
  eventType: string;
  packageName: string;
  guestCount: number;
  eventDate: string;
  notes: string;
}

export interface InquirySubmissionResult {
  referenceNumber: string;
  inquiryReference: string;
  emailSent: boolean;
  emailQueued: boolean;
  emailRecipient: string;
}

type ContactField = 'fullName' | 'email' | 'phoneNumber' | 'facebookAccount';

function ContactFieldGrid({
  prefix,
  fullName,
  email,
  countryCode,
  phoneNumber,
  facebookAccount,
  touched,
  onChange,
  onBlurField,
}: {
  prefix: string;
  fullName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  facebookAccount: string;
  touched: Record<ContactField, boolean>;
  onChange: (
    patch: Partial<{
      fullName: string;
      email: string;
      countryCode: string;
      phoneNumber: string;
      facebookAccount: string;
    }>,
  ) => void;
  onBlurField: (field: ContactField) => void;
}) {
  const nameErr = touched.fullName ? validateFullName(fullName) : '';
  const emailErr = touched.email ? validateEmail(email) : '';
  const phoneErr = touched.phoneNumber ? validatePhone(countryCode, phoneNumber) : '';
  const fbErr = touched.facebookAccount ? validateFacebookAccount(facebookAccount) : '';
  const phoneRule = getPhoneRule(countryCode);

  const inputBaseClass =
    'w-full min-h-12 rounded-2xl border bg-[var(--palette-white)] px-4 py-3.5 font-sans text-sm text-ink placeholder:text-ink/45 transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--palette-gold-ink)]';

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {/* Full Name */}
      <div>
        <label
          htmlFor={`${prefix}-full-name`}
          className="mb-2 flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
        >
          <User className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]" aria-hidden="true" />
          <span>Full Name</span>
          <span className="text-[var(--palette-danger)]">*</span>
        </label>
        <input
          id={`${prefix}-full-name`}
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={(e) => onChange({ fullName: e.target.value })}
          onBlur={() => onBlurField('fullName')}
          placeholder="e.g., Maria Clara Santos"
          aria-invalid={Boolean(nameErr)}
          aria-describedby={nameErr ? `${prefix}-full-name-error` : undefined}
          className={`${inputBaseClass} ${
            nameErr ? 'border-[var(--palette-danger)]' : 'border-[var(--palette-gold)]/35'
          }`}
        />
        {nameErr ? (
          <p
            id={`${prefix}-full-name-error`}
            role="alert"
            className="mt-1.5 font-sans text-xs font-medium text-[var(--palette-danger)]"
          >
            {nameErr}
          </p>
        ) : null}
      </div>

      {/* Email Address */}
      <div>
        <label
          htmlFor={`${prefix}-email`}
          className="mb-1.5 flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
        >
          <Mail className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]" aria-hidden="true" />
          <span>Email Address</span>
          <span className="text-[var(--palette-danger)]">*</span>
        </label>
        <input
          id={`${prefix}-email`}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => onChange({ email: e.target.value })}
          onBlur={() => onBlurField('email')}
          placeholder="name@example.com"
          aria-invalid={Boolean(emailErr)}
          aria-describedby={emailErr ? `${prefix}-email-error` : undefined}
          className={`${inputBaseClass} ${
            emailErr ? 'border-[var(--palette-danger)]' : 'border-[var(--palette-gold)]/35'
          }`}
        />
        {emailErr ? (
          <p
            id={`${prefix}-email-error`}
            role="alert"
            className="mt-1.5 font-sans text-xs font-medium text-[var(--palette-danger)]"
          >
            {emailErr}
          </p>
        ) : null}
      </div>

      {/* Mobile Number with Country Code */}
      <div>
        <label
          htmlFor={`${prefix}-phone`}
          className="mb-1.5 flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
        >
          <Phone className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]" aria-hidden="true" />
          <span>Active Mobile Number</span>
          <span className="text-[var(--palette-danger)]">*</span>
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="sm:w-44 sm:shrink-0">
            <ZionSelectPopover
              id={`${prefix}-country-code`}
              ariaLabel="Country dialing code"
              value={countryCode}
              options={COUNTRY_CODES.map((c) => ({ value: c.value, label: c.label }))}
              onChange={(nextCode) =>
                onChange({
                  countryCode: nextCode,
                  phoneNumber: formatPhoneForCountry(nextCode, phoneNumber),
                })
              }
            />
          </div>
          <input
            id={`${prefix}-phone`}
            type="tel"
            autoComplete="tel-national"
            inputMode="numeric"
            value={phoneNumber}
            onChange={(e) =>
              onChange({ phoneNumber: formatPhoneForCountry(countryCode, e.target.value) })
            }
            onBlur={() => onBlurField('phoneNumber')}
            placeholder={phoneRule.placeholder}
            aria-invalid={Boolean(phoneErr)}
            aria-describedby={phoneErr ? `${prefix}-phone-error` : undefined}
            className={`${inputBaseClass} flex-1 ${
              phoneErr ? 'border-[var(--palette-danger)]' : 'border-[var(--palette-gold)]/35'
            }`}
          />
        </div>
        {phoneErr ? (
          <p
            id={`${prefix}-phone-error`}
            role="alert"
            className="mt-1.5 font-sans text-xs font-medium text-[var(--palette-danger)]"
          >
            {phoneErr}
          </p>
        ) : null}
      </div>

      {/* Facebook Account */}
      <div>
        <label
          htmlFor={`${prefix}-facebook`}
          className="mb-1.5 flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
        >
          <AtSign className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]" aria-hidden="true" />
          <span>Facebook Account</span>
          <span className="text-[var(--palette-danger)]">*</span>
        </label>
        <input
          id={`${prefix}-facebook`}
          type="text"
          value={facebookAccount}
          onChange={(e) => onChange({ facebookAccount: e.target.value })}
          onBlur={() => onBlurField('facebookAccount')}
          placeholder="Name or facebook.com/profile"
          aria-invalid={Boolean(fbErr)}
          aria-describedby={fbErr ? `${prefix}-facebook-error` : undefined}
          className={`${inputBaseClass} ${
            fbErr ? 'border-[var(--palette-danger)]' : 'border-[var(--palette-gold)]/35'
          }`}
        />
        {fbErr ? (
          <p
            id={`${prefix}-facebook-error`}
            role="alert"
            className="mt-1.5 font-sans text-xs font-medium text-[var(--palette-danger)]"
          >
            {fbErr}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ============================================================================
 * OCULAR VISIT FLOW (Dedicated 3-Step Journey + Editorial Pass Summary)
 * ========================================================================== */

interface OcularVisitStepPanelProps {
  step: 1 | 2 | 3;
  form: OcularVisitFormState;
  liveCalendar?: LiveZionCalendarSets | null;
  stepError: string;
  isSubmitting: boolean;
  onChangeForm: (patch: Partial<OcularVisitFormState>) => void;
  onSelectVisitorPhoto: (file: File | null, errorMessage?: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onSubmitVisit: () => void;
}

export function OcularVisitStepPanel({
  step,
  form,
  liveCalendar,
  stepError,
  isSubmitting,
  onChangeForm,
  onSelectVisitorPhoto,
  onPrevStep,
  onNextStep,
  onSubmitVisit,
}: OcularVisitStepPanelProps) {
  const timeGroupId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [editingSection, setEditingSection] = useState<'schedule' | 'visitor' | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [touched, setTouched] = useState<Record<ContactField, boolean>>({
    fullName: false,
    email: false,
    phoneNumber: false,
    facebookAccount: false,
  });
  const [liveSlotData, setLiveSlotData] = useState<{
    date: string;
    response: OcularDateSlotsResponse;
  } | null>(null);

  const manila = getManilaNowInfo();
  const dateEval = evaluateOcularVisitDate(form.visitDate, undefined, liveCalendar);

  useEffect(() => {
    if (!form.visitDate || !dateEval.ok) {
      return;
    }
    const controller = new AbortController();
    void fetch(`/api/client/ocular-slots?date=${encodeURIComponent(form.visitDate)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<OcularDateSlotsResponse>) : null))
      .then((payload) => {
        if (!payload || controller.signal.aborted) return;
        setLiveSlotData({ date: form.visitDate, response: payload });
        if (form.timeSlot && !payload.availableSlots.some((item) => item.slot === form.timeSlot)) {
          onChangeForm({ timeSlot: '' });
        }
      })
      .catch(() => {
        // Fallback smoothly to schedule slots when offline
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.visitDate, dateEval.ok]);

  const activeDateSlots: readonly OcularTimeSlotAvailability[] =
    liveSlotData && liveSlotData.date === form.visitDate
      ? liveSlotData.response.availableSlots
      : dateEval.slots.map((slot) => ({
          slot,
          windowLabel: getOcularWindowLabel(slot),
          bookedCount: 0,
          maxClients: MAX_OCULAR_CLIENTS_PER_HOUR,
          remainingSpots: MAX_OCULAR_CLIENTS_PER_HOUR,
          isShared: false,
          isFull: false,
          durationNote: 'Available',
        }));
  const isFetchingSlots =
    Boolean(form.visitDate && dateEval.ok) && liveSlotData?.date !== form.visitDate;

  const stepMeta =
    step === 1
      ? {
          code: 'Step 1 of 3',
          title: 'Choose Your Ocular Visit Date & Time',
          subtitle: 'Select your preferred visit date and time.',
        }
      : step === 2
        ? {
            code: 'Step 2 of 3',
            title: 'Visitor Details',
            subtitle: 'Share your contact details to confirm your visit.',
          }
        : {
            code: 'Step 3 of 3',
            title: 'Review & Schedule Your Ocular Visit',
            subtitle: 'Review your details before confirming your visit.',
          };

  const handlePhotoFile = (file: File | null) => {
    if (!file) {
      setPhotoError('');
      onSelectVisitorPhoto(null);
      return;
    }
    const validationErr = validateVisitorPhotoMeta(file);
    if (validationErr) {
      setPhotoError(validationErr);
      onSelectVisitorPhoto(null, validationErr);
      return;
    }
    setPhotoError('');
    onSelectVisitorPhoto(file);
  };

  const handlePhotoInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    handlePhotoFile(file);
    event.target.value = '';
  };

  const handlePhotoDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingPhoto(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    if (file) {
      handlePhotoFile(file);
    }
  };

  const validateSection = (section: 'schedule' | 'visitor'): string => {
    if (section === 'schedule') {
      const check = evaluateOcularVisitDate(form.visitDate, undefined, liveCalendar);
      if (!check.ok) return check.error ?? 'Please select a valid ocular visit date.';
      if (!form.timeSlot) return 'Please choose your preferred viewing time slot.';
      return '';
    }
    return (
      validateFullName(form.fullName) ||
      validateEmail(form.email) ||
      validatePhone(form.countryCode, form.phoneNumber) ||
      validateFacebookAccount(form.facebookAccount)
    );
  };

  const handleToggleReviewEdit = (section: 'schedule' | 'visitor') => {
    if (editingSection === section) {
      const err = validateSection(section);
      if (err) {
        if (section === 'visitor') {
          setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
        }
        setReviewError(err);
        return;
      }
      setReviewError('');
      setEditingSection(null);
      return;
    }

    if (editingSection !== null) {
      const prevErr = validateSection(editingSection);
      if (prevErr) {
        if (editingSection === 'visitor') {
          setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
        }
        setReviewError(prevErr);
        return;
      }
    }

    setReviewError('');
    setEditingSection(section);
  };

  const handleContinueClick = () => {
    if (step === 2) {
      setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
    }
    if (step === 3) {
      for (const section of ['schedule', 'visitor'] as const) {
        const err = validateSection(section);
        if (err) {
          if (section === 'visitor') {
            setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
          }
          setEditingSection(section);
          setReviewError(err);
          return;
        }
      }
      setReviewError('');
      setEditingSection(null);
      onSubmitVisit();
    } else {
      onNextStep();
    }
  };

  const renderScheduleEditor = (pickerId: string) => (
    <div className="space-y-5">
      {/* Interactive Calendar Picker (Defaults to Today — Editable Anytime) */}
      <div className="rounded-[1.5rem] border-2 border-[var(--palette-gold)]/45 bg-[var(--palette-white)] p-5 shadow-xs">
        <label
          htmlFor={pickerId}
          className="mb-3 flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]"
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
          <span>Preferred Ocular Visit Date</span>
        </label>

        <ZionDatePicker
          id={pickerId}
          value={form.visitDate || manila.todayIso}
          minDate={manila.todayIso}
          maxDate={`${Number(manila.todayIso.slice(0, 4)) + PUBLIC_CALENDAR_MAX_FUTURE_YEARS}-12-31`}
          placeholder="Select an open ocular visit date"
          getDateStatus={(iso) => resolveOcularVisitDateStatus(iso, liveCalendar)}
          showUnavailableLegend
          unavailableLegendLabel="Closed Mon"
          onChange={(nextIso) => {
            setReviewError('');
            onChangeForm({
              visitTiming: nextIso === manila.todayIso ? 'today' : 'other_day',
              visitDate: nextIso || manila.todayIso,
              timeSlot: '',
            });
          }}
        />

        {form.visitDate && !dateEval.ok && dateEval.error ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--palette-danger)]/30 bg-[var(--palette-danger-soft)] px-3.5 py-2.5 font-sans text-xs text-[var(--palette-danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{dateEval.error}</span>
          </div>
        ) : null}
      </div>

      {/* Preferred Viewing Time Slot */}
      <div className="rounded-[1.5rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-white)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>Select Viewing Time</span>
          </p>
          {isFetchingSlots ? (
            <span className="font-sans text-xs font-medium text-[var(--palette-gold-ink)]">
              Checking availability…
            </span>
          ) : null}
        </div>

        {!form.visitDate || !dateEval.ok ? (
          <p className="mt-4 rounded-xl border border-dashed border-[var(--palette-gold)]/35 bg-[var(--palette-paper)]/60 px-4 py-3 font-sans text-xs text-ink/70">
            Select an available date above to view time choices.
          </p>
        ) : activeDateSlots.length === 0 ? (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--palette-danger)]/30 bg-[var(--palette-danger-soft)] px-4 py-3 font-sans text-xs font-medium text-[var(--palette-danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              All viewing times on {formatReadableDate(form.visitDate)} are full. Please choose
              another date.
            </span>
          </div>
        ) : (
          <>
            <div
              role="radiogroup"
              aria-label="Official ocular visit time choices"
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
            >
              {activeDateSlots.map((slotItem) => {
                const selected = form.timeSlot === slotItem.slot;
                return (
                  <label
                    key={slotItem.slot}
                    className={`relative flex min-h-[5rem] cursor-pointer flex-col items-start justify-between gap-2 rounded-2xl p-4 text-left transition-all has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--focus-ring)] ${
                      selected
                        ? 'border-2 border-[var(--palette-gold-ink)] bg-[var(--palette-booklet-cover)]/25 text-ink shadow-xs ring-2 ring-[var(--palette-booklet-cover)]/40 hover:bg-[var(--palette-booklet-cover)]/15'
                        : 'border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] text-ink hover:border-[var(--palette-gold-ink)] hover:bg-[var(--palette-cream)]/45'
                    }`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name={`${timeGroupId}-viewing-time`}
                      value={slotItem.slot}
                      checked={selected}
                      onChange={() => {
                        setReviewError('');
                        onChangeForm({ timeSlot: slotItem.slot });
                      }}
                    />
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="font-sans text-sm font-semibold text-ink">
                        {slotItem.slot}
                      </span>
                      {selected ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--palette-gold-ink)] text-[var(--palette-white)]">
                          <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--palette-gold)]/55 bg-[var(--palette-white)]"
                        />
                      )}
                    </span>
                    <span className="font-sans text-xs font-medium text-ink/80">
                      {slotItem.windowLabel}
                    </span>
                    {selected ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--palette-gold-ink)]/30 bg-[var(--palette-booklet-cover)]/40 px-2.5 py-0.5 font-sans text-xs font-semibold text-ink">
                        <span>Selected</span>
                      </span>
                    ) : (
                      <span className="font-sans text-xs font-semibold text-[var(--palette-success)]">
                        Available
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {activeDateSlots.find((item) => item.slot === form.timeSlot)?.isShared ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-[var(--palette-gold)]/45 bg-[var(--palette-cream)]/60 px-4 py-3 font-sans text-xs leading-relaxed text-ink"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold">Reminder:</strong> Another client has also
                  booked this viewing time. Your visit is still welcome and will be hosted as a
                  shared {OCULAR_SHARED_DURATION_MINUTES}-minute tour.
                </span>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );

  const renderPhotoUploader = () => (
    <div className="rounded-[1.5rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-white)]/95 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/45 text-ink">
            <Camera className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-lg font-medium text-ink">Visitor Photo</h3>
              <span className="rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-cream)] px-2.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                Optional
              </span>
            </div>
            <p className="mt-1 font-sans text-xs leading-relaxed text-ink/75 sm:text-sm">
              Upload a photo to help our team recognize you on arrival.
            </p>
          </div>
        </div>
      </div>

      {form.visitorPhotoPreviewUrl ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/80 p-4">
          <div className="flex items-center gap-3.5">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)] shadow-xs">
              <Image
                src={form.visitorPhotoPreviewUrl}
                alt={`Visitor photo preview ${form.visitorPhotoName}`}
                fill
                unoptimized
                sizes="64px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-success)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Photo Attached</span>
              </p>
              <p className="mt-0.5 truncate font-sans text-sm font-semibold text-ink">
                {form.visitorPhotoName}
              </p>
              <p className="font-sans text-xs text-ink/65">
                {formatPaymentProofSize(form.visitorPhotoByteSize)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] px-4 py-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replace Photo</span>
            </button>
            <button
              type="button"
              onClick={() => handlePhotoFile(null)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--palette-danger)]/35 bg-[var(--palette-white)] px-4 py-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-danger)] transition-colors hover:bg-[var(--palette-danger-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingPhoto(true);
          }}
          onDragLeave={() => setIsDraggingPhoto(false)}
          onDrop={handlePhotoDrop}
          className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-6 text-center transition-colors ${
            isDraggingPhoto
              ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/80'
              : 'border-[var(--palette-gold)]/35 bg-[var(--palette-paper)]/65 hover:border-[var(--palette-booklet-cover)]'
          }`}
        >
          <p className="font-sans text-sm font-semibold text-ink">
            Drag &amp; drop a photo here, or browse your device
          </p>
          <p className="mt-1 font-sans text-xs text-ink/65">PNG, JPG, or WebP · Max 4 MB</p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-3.5 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-gold)]/45 bg-[var(--palette-white)] px-5 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-2xs transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
          >
            <Camera className="h-4 w-4 text-[var(--palette-gold-ink)]" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>
        </div>
      )}

      {photoError ? (
        <p
          role="alert"
          className="mt-2.5 flex items-center gap-1.5 font-sans text-xs font-medium text-[var(--palette-danger)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{photoError}</span>
        </p>
      ) : null}
    </div>
  );

  const activeError = reviewError || stepError;

  return (
    <section
      key={`ocular-step-${step}`}
      aria-labelledby="journey-step-heading"
      className={`${styles.stepEnter} rounded-[2rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 p-6 shadow-[0_26px_64px_-32px_color-mix(in_srgb,var(--palette-ink)_24%,transparent)] backdrop-blur-md sm:p-8 lg:col-span-9 lg:p-10`}
    >
      {/* Shared hidden file input for Step 2 and Step 3 inline visitor editing */}
      <input
        ref={fileInputRef}
        id="ocular-visitor-photo-input"
        type="file"
        accept={PAYMENT_PROOF_ACCEPT_ATTRIBUTE}
        onChange={handlePhotoInputChange}
        className="sr-only"
      />

      <div className="mb-7 flex flex-col gap-1.5 border-b border-[var(--palette-gold)]/20 pb-6">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="block h-px w-8 bg-[var(--palette-booklet-cover)]" />
          <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
            Ocular Visit · {stepMeta.code}
          </p>
        </div>
        <h2
          id="journey-step-heading"
          className="font-serif text-2xl tracking-tight text-ink sm:text-3xl lg:text-[2.15rem]"
        >
          {stepMeta.title}
        </h2>
        <p className="font-sans text-sm text-ink/75 sm:text-base">{stepMeta.subtitle}</p>
      </div>

      {/* STEP 1: Date & Time */}
      {step === 1 ? renderScheduleEditor('ocular-visit-date-picker') : null}

      {/* STEP 2: Visitor Information & Optional Identification Photo */}
      {step === 2 ? (
        <div className="space-y-6">
          <ContactFieldGrid
            prefix="ocular"
            fullName={form.fullName}
            email={form.email}
            countryCode={form.countryCode}
            phoneNumber={form.phoneNumber}
            facebookAccount={form.facebookAccount}
            touched={touched}
            onChange={(patch) => onChangeForm(patch)}
            onBlurField={(field) => setTouched((prev) => ({ ...prev, [field]: true }))}
          />

          {renderPhotoUploader()}

          {/* Optional Tour Notes */}
          <div>
            <label
              htmlFor="ocular-visit-notes"
              className="mb-1.5 block font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
            >
              Tour Notes or Questions <span className="font-normal text-ink/55">(Optional)</span>
            </label>
            <textarea
              id="ocular-visit-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => onChangeForm({ notes: e.target.value })}
              placeholder="e.g., Planning a December wedding for 100 guests, coming with my partner and coordinator..."
              className="w-full rounded-2xl border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-4 py-3 font-sans text-sm text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-[var(--palette-gold-ink)]"
            />
          </div>
        </div>
      ) : null}

      {/* STEP 3: Final Review with Direct Inline Editing (matches Event Booking Step 5) */}
      {step === 3 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Step 1 Review / Inline Edit Card */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                editingSection === 'schedule'
                  ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md md:col-span-2'
                  : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                  Step 1 · Ocular Visit Schedule
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleReviewEdit('schedule')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    editingSection === 'schedule'
                      ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                      : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                  }`}
                >
                  {editingSection === 'schedule' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>

              {editingSection === 'schedule' ? (
                <div className="mt-4">{renderScheduleEditor('ocular-review-date-picker')}</div>
              ) : (
                <dl className="mt-3 space-y-2 font-sans text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Visit Date</dt>
                    <dd className="text-right font-semibold text-ink">
                      {formatReadableDate(form.visitDate)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Time Slot</dt>
                    <dd className="text-right font-semibold text-ink">{form.timeSlot}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Viewing Hours</dt>
                    <dd className="text-right font-medium text-ink">{dateEval.hoursLabel}</dd>
                  </div>
                </dl>
              )}
            </div>

            {/* Step 2 Review / Inline Edit Card */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                editingSection === 'visitor'
                  ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md md:col-span-2'
                  : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                  Step 2 · Visitor Details
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleReviewEdit('visitor')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    editingSection === 'visitor'
                      ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                      : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                  }`}
                >
                  {editingSection === 'visitor' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>

              {editingSection === 'visitor' ? (
                <div className="mt-4 space-y-5">
                  <ContactFieldGrid
                    prefix="ocular-review"
                    fullName={form.fullName}
                    email={form.email}
                    countryCode={form.countryCode}
                    phoneNumber={form.phoneNumber}
                    facebookAccount={form.facebookAccount}
                    touched={touched}
                    onChange={(patch) => {
                      setReviewError('');
                      onChangeForm(patch);
                    }}
                    onBlurField={(field) => setTouched((prev) => ({ ...prev, [field]: true }))}
                  />

                  {renderPhotoUploader()}

                  <div>
                    <label
                      htmlFor="ocular-review-notes"
                      className="mb-1.5 block font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
                    >
                      Tour Notes or Questions{' '}
                      <span className="font-normal text-ink/55">(Optional)</span>
                    </label>
                    <textarea
                      id="ocular-review-notes"
                      rows={2}
                      value={form.notes}
                      onChange={(e) => onChangeForm({ notes: e.target.value })}
                      placeholder="Optional notes or questions for our tour team..."
                      className="w-full rounded-2xl border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-4 py-3 font-sans text-sm text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-[var(--palette-gold-ink)]"
                    />
                  </div>
                </div>
              ) : (
                <dl className="mt-3 space-y-2 font-sans text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Full Name</dt>
                    <dd className="text-right font-semibold text-ink">{form.fullName}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Email</dt>
                    <dd className="break-all text-right font-medium text-ink">{form.email}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Mobile</dt>
                    <dd className="text-right font-medium text-ink">
                      {form.countryCode} {form.phoneNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/60">Facebook</dt>
                    <dd className="break-all text-right font-medium text-ink">
                      {form.facebookAccount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink/60">Visitor ID Photo</dt>
                    <dd className="flex items-center gap-2 text-right font-medium text-ink">
                      {form.visitorPhotoPreviewUrl ? (
                        <>
                          <span className="relative h-8 w-8 overflow-hidden rounded-full border border-[var(--palette-gold)]/40">
                            <Image
                              src={form.visitorPhotoPreviewUrl}
                              alt="Visitor photo thumbnail"
                              fill
                              unoptimized
                              sizes="32px"
                              className="object-cover"
                            />
                          </span>
                          <span className="max-w-36 truncate text-xs font-semibold">
                            {form.visitorPhotoName}
                          </span>
                        </>
                      ) : (
                        <span className="text-ink/60">Not attached (Optional)</span>
                      )}
                    </dd>
                  </div>
                  {form.notes.trim() ? (
                    <div className="border-t border-[var(--palette-gold)]/15 pt-2">
                      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/60">
                        Tour Notes
                      </dt>
                      <dd className="mt-1 text-xs leading-relaxed text-ink/85">
                        {form.notes.trim()}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {activeError ? (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2.5 rounded-2xl border border-[var(--palette-danger)]/30 bg-[var(--palette-danger-soft)] px-4 py-3 font-sans text-sm text-[var(--palette-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      {/* Footer Navigation */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--palette-gold)]/20 pt-6">
        <button
          type="button"
          onClick={() => {
            setEditingSection(null);
            setReviewError('');
            onPrevStep();
          }}
          disabled={step === 1 || isSubmitting}
          className={`inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-gold)]/35 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink transition-colors ${
            step === 1 || isSubmitting
              ? 'cursor-not-allowed opacity-40'
              : 'hover:bg-[var(--palette-cream)]'
          }`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleContinueClick}
          className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-8 py-3 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>
            {step === 3 ? (isSubmitting ? 'Scheduling Visit…' : 'Confirm Ocular Visit') : 'Next'}
          </span>
          {step === 3 ? (
            <Send className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}

interface OcularVisitSummaryViewProps {
  form: OcularVisitFormState;
  liveCalendar?: LiveZionCalendarSets | null;
  result: OcularVisitSubmissionResult;
  onProceedToBooking: () => void;
  onSwitchToInquiry: () => void;
  onReset: () => void;
}

export function OcularVisitSummaryView({
  form,
  liveCalendar,
  result,
  onProceedToBooking,
  onSwitchToInquiry,
  onReset,
}: OcularVisitSummaryViewProps) {
  const dateEval = evaluateOcularVisitDate(form.visitDate, undefined, liveCalendar);
  const visitDateLabel = formatReadableDate(form.visitDate);
  const previewSrc = form.visitorPhotoPreviewUrl || result.visitorPhotoUrl || '';

  return (
    <section
      aria-labelledby="ocular-summary-heading"
      className={`${styles.summaryEnter} mx-auto max-w-5xl overflow-hidden rounded-[1.75rem] border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] shadow-[0_28px_70px_-30px_color-mix(in_srgb,var(--palette-ink)_25%,transparent)]`}
    >
      <div
        aria-hidden="true"
        className="h-2 w-full bg-gradient-to-r from-[var(--palette-gold)] via-[var(--palette-booklet-cover)] to-[var(--palette-gold)]"
      />

      {/* Editorial Masthead matching OfficialBookingReceipt */}
      <div className="border-b border-[var(--palette-gold)]/25 bg-[var(--palette-paper)] px-6 py-6 sm:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="relative h-14 w-20 shrink-0 sm:h-16 sm:w-24">
              <Image
                src={BRAND.logo.src}
                alt={BRAND.logo.alt}
                fill
                sizes="96px"
                className="object-contain mix-blend-multiply"
              />
            </div>
            <div className="min-w-0">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                Official Ocular Visit Confirmation Pass
              </p>
              <h2
                id="ocular-summary-heading"
                className="mt-0.5 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
              >
                {BRAND.legalName}
              </h2>
              <p className="mt-0.5 font-sans text-xs text-ink/65">
                {BRAND.contact.email} · {BRAND.contact.phone}
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] px-4 py-3 text-left shadow-2xs md:min-w-56 md:text-right">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)]/45 px-3 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden="true" />
              Ocular Visit Scheduled
            </span>
            <p className="mt-2 font-mono text-sm font-semibold tracking-wider text-ink">
              {result.referenceNumber}
            </p>
            <p className="mt-0.5 font-sans text-xs text-ink/60">Guided Walkthrough Pass</p>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-5 border-b border-dashed border-[var(--palette-gold)]/35 pb-6 md:grid-cols-2">
          {/* Visitor Profile */}
          <div className="rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)]/75 p-4">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
              Visitor Details
            </h3>
            {previewSrc ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-2.5">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[var(--palette-booklet-cover)]">
                  <Image
                    src={previewSrc}
                    alt={`Visitor identification photo for ${form.fullName}`}
                    fill
                    unoptimized
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                    Gate Identification Photo Attached
                  </p>
                  <p className="truncate font-sans text-xs font-medium text-ink/75">
                    Attached for check-in
                  </p>
                </div>
              </div>
            ) : null}

            <dl className="mt-3 space-y-2 font-sans text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Visitor Name</dt>
                <dd className="text-right font-semibold text-ink">{form.fullName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Email</dt>
                <dd className="break-all text-right font-medium text-ink">{form.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Mobile</dt>
                <dd className="text-right font-medium text-ink">
                  {form.countryCode} {form.phoneNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Facebook</dt>
                <dd className="break-all text-right font-medium text-ink">
                  {form.facebookAccount}
                </dd>
              </div>
            </dl>
          </div>

          {/* Appointment Details */}
          <div className="rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)]/75 p-4">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
              Ocular Visit Schedule
            </h3>
            <dl className="mt-3 space-y-2 font-sans text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Visit Date</dt>
                <dd className="text-right font-semibold text-ink">{visitDateLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Selected Time</dt>
                <dd className="text-right font-semibold text-ink">{form.timeSlot}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Viewing Window</dt>
                <dd className="text-right font-medium text-ink">{dateEval.hoursLabel}</dd>
              </div>
            </dl>
            {form.notes.trim() ? (
              <div className="mt-3 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-3 font-sans text-xs text-ink/80">
                <strong className="text-ink">Notes:</strong> {form.notes.trim()}
              </div>
            ) : null}
          </div>
        </div>

        {/* Next Steps Recap + Dedicated Zion Pinpoint Map */}
        <BookingZionMapAndRecap
          mode="ocular"
          referenceNumber={result.referenceNumber}
          recipientEmail={result.emailRecipient}
          emailSent={result.emailSent}
          emailQueued={result.emailQueued}
          scheduledDateLabel={visitDateLabel}
          scheduledTimeSlot={form.timeSlot}
        />

        {/* Action Footer */}
        <div
          data-booking-no-print="true"
          className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--palette-gold)]/20 pt-6"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onProceedToBooking}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink shadow-sm transition-all hover:bg-[var(--palette-client-button-hover)]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Book an Event</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-gold)]/45 bg-[var(--palette-cream)]/70 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-booklet-cover)]/50"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save Pass</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onSwitchToInquiry}
              className="inline-flex min-h-12 items-center rounded-full border border-[var(--palette-gold)]/35 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-cream)]"
            >
              Send Event Inquiry
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/30 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-cream)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Schedule Another</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * EVENT INQUIRY FLOW (Zeni's Exact 5-Step Flow inside Book Now Shell)
 * ========================================================================== */

interface InquiryStepPanelProps {
  step: StepNumber;
  form: InquiryFlowFormState;
  liveCalendar?: LiveZionCalendarSets | null;
  stepError: string;
  isSubmitting: boolean;
  onChangeForm: (patch: Partial<InquiryFlowFormState>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onSubmitInquiry: () => void;
}

export function InquiryStepPanel({
  step,
  form,
  liveCalendar,
  stepError,
  isSubmitting,
  onChangeForm,
  onPrevStep,
  onNextStep,
  onSubmitInquiry,
}: InquiryStepPanelProps) {
  const [editingSection, setEditingSection] = useState<
    'contact' | 'event' | 'package' | 'guests' | null
  >(null);
  const [reviewError, setReviewError] = useState('');
  const [touched, setTouched] = useState<Record<ContactField, boolean>>({
    fullName: false,
    email: false,
    phoneNumber: false,
    facebookAccount: false,
  });

  const manila = getManilaNowInfo();
  const packageOptions = getConciergePackageOptions(form.eventType || 'Wedding');
  const livePricing = computeDirectBookingPricing(
    form.eventType || 'Wedding',
    form.packageName || packageOptions[0]?.label || '',
    form.guestCount,
    form.eventDate || manila.todayIso,
  );
  const selectedDateStatus = form.eventDate
    ? resolveScheduleStatus(form.eventDate, liveCalendar)
    : null;

  const stepMeta =
    step === 1
      ? {
          code: 'Step 1 of 5',
          title: 'Your Contact Information',
          subtitle: 'Share your contact details to request a quote.',
        }
      : step === 2
        ? {
            code: 'Step 2 of 5',
            title: 'What Event Are You Planning?',
            subtitle: 'Select the type of event you are inquiring about.',
          }
        : step === 3
          ? {
              code: 'Step 3 of 5',
              title: 'Select Your Preferred Package',
              subtitle: `Choose a package for ${form.eventType || 'your event'} or select a custom proposal.`,
            }
          : step === 4
            ? {
                code: 'Step 4 of 5',
                title: 'Estimated Guest Count',
                subtitle: 'Enter your expected number of guests.',
              }
            : {
                code: 'Step 5 of 5',
                title: 'Target Event Date & Review',
                subtitle: 'Select your preferred date and review your details.',
              };

  const validateSection = (section: 'contact' | 'event' | 'package' | 'guests'): string => {
    if (section === 'contact') {
      return (
        validateFullName(form.fullName) ||
        validateEmail(form.email) ||
        validatePhone(form.countryCode, form.phoneNumber) ||
        validateFacebookAccount(form.facebookAccount)
      );
    }
    if (section === 'event') {
      return form.eventType ? '' : 'Please select the type of event you are inquiring about.';
    }
    if (section === 'package') {
      return form.packageName ? '' : 'Please choose a preferred package or Custom Proposal.';
    }
    return Number.isFinite(form.guestCount) && form.guestCount >= 1
      ? ''
      : 'Please enter a valid estimated guest count.';
  };

  const handleToggleReviewEdit = (section: 'contact' | 'event' | 'package' | 'guests') => {
    if (editingSection === section) {
      const err = validateSection(section);
      if (err) {
        if (section === 'contact') {
          setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
        }
        setReviewError(err);
        return;
      }
      setReviewError('');
      setEditingSection(null);
      return;
    }

    if (editingSection !== null) {
      const prevErr = validateSection(editingSection);
      if (prevErr) {
        if (editingSection === 'contact') {
          setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
        }
        setReviewError(prevErr);
        return;
      }
    }

    setReviewError('');
    setEditingSection(section);
  };

  const handleContinueClick = () => {
    if (step === 1) {
      setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
    }
    if (step === 5) {
      for (const section of ['contact', 'event', 'package', 'guests'] as const) {
        const err = validateSection(section);
        if (err) {
          if (section === 'contact') {
            setTouched({ fullName: true, email: true, phoneNumber: true, facebookAccount: true });
          }
          setEditingSection(section);
          setReviewError(err);
          return;
        }
      }
      setReviewError('');
      setEditingSection(null);
      onSubmitInquiry();
    } else {
      onNextStep();
    }
  };

  const activeError = reviewError || stepError;

  return (
    <section
      key={`inquiry-step-${step}`}
      aria-labelledby="journey-step-heading"
      className={`${styles.stepEnter} rounded-[2rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 p-6 shadow-[0_26px_64px_-32px_color-mix(in_srgb,var(--palette-ink)_24%,transparent)] backdrop-blur-md sm:p-8 lg:col-span-9 lg:p-10`}
    >
      <div className="mb-7 flex flex-col gap-1.5 border-b border-[var(--palette-gold)]/20 pb-6">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="block h-px w-8 bg-[var(--palette-booklet-cover)]" />
          <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
            Event Inquiry · {stepMeta.code}
          </p>
        </div>
        <h2
          id="journey-step-heading"
          className="font-serif text-2xl tracking-tight text-ink sm:text-3xl lg:text-[2.15rem]"
        >
          {stepMeta.title}
        </h2>
        <p className="font-sans text-sm text-ink/75 sm:text-base">{stepMeta.subtitle}</p>
      </div>

      {/* STEP 1: Contact Information */}
      {step === 1 ? (
        <ContactFieldGrid
          prefix="inquiry"
          fullName={form.fullName}
          email={form.email}
          countryCode={form.countryCode}
          phoneNumber={form.phoneNumber}
          facebookAccount={form.facebookAccount}
          touched={touched}
          onChange={(patch) => onChangeForm(patch)}
          onBlurField={(field) => setTouched((prev) => ({ ...prev, [field]: true }))}
        />
      ) : null}

      {/* STEP 2: Event Type */}
      {step === 2 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {CONCIERGE_EVENT_OPTIONS.map((option) => {
            const selected = form.eventType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const nextPackages = getConciergePackageOptions(option.id);
                  const keepPkg = nextPackages.some((pkg) => pkg.label === form.packageName);
                  onChangeForm({
                    eventType: option.id,
                    packageName: keepPkg ? form.packageName : '',
                  });
                }}
                className={`flex min-h-28 flex-col justify-between rounded-[1.5rem] border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] focus-visible:ring-offset-2 ${
                  selected
                    ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/90 shadow-md ring-2 ring-[var(--palette-booklet-cover)]/50'
                    : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)]/90 hover:-translate-y-0.5 hover:border-[var(--palette-booklet-cover)] hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--palette-cream)] text-[var(--palette-gold-ink)]">
                    <PartyPopper className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {selected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-2.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                      Selected
                    </span>
                  ) : null}
                </div>
                <div className="mt-3">
                  <h3 className="font-serif text-xl font-medium text-ink">{option.label}</h3>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-ink/75">
                    {option.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* STEP 3: Preferred Package */}
      {step === 3 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {packageOptions.map((pkg) => {
            const selected = form.packageName === pkg.label;
            return (
              <button
                key={pkg.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onChangeForm({ packageName: pkg.label })}
                className={`flex flex-col justify-between rounded-[1.5rem] border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] focus-visible:ring-offset-2 ${
                  selected
                    ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/90 shadow-md ring-2 ring-[var(--palette-booklet-cover)]/50'
                    : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)]/90 hover:-translate-y-0.5 hover:border-[var(--palette-booklet-cover)] hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)] px-3 py-1 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pkg.compactPrice || pkg.priceRange}</span>
                  </span>
                  {selected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-2.5 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                      Selected
                    </span>
                  ) : null}
                </div>
                <div className="mt-3.5">
                  <h3 className="font-serif text-xl font-medium text-ink">{pkg.label}</h3>
                  <p className="mt-1 font-sans text-xs font-medium text-[var(--palette-gold-ink)]">
                    {pkg.guests} · {pkg.venueAccess}
                  </p>
                  {pkg.highlights.length > 0 ? (
                    <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink/75 sm:text-sm">
                      {pkg.highlights.slice(0, 2).join(' · ')}
                    </p>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* STEP 4: Guest Count */}
      {step === 4 ? (
        <div className="space-y-6">
          <div className="overflow-hidden rounded-[1.75rem] border border-[var(--palette-gold)]/25 bg-gradient-to-br from-[var(--palette-white)] via-[var(--palette-paper)] to-[var(--palette-cream)]/60 p-6 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/40 text-ink">
                    <Users className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <label
                    htmlFor="inquiry-guest-count-input"
                    className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]"
                  >
                    Expected Guest Count
                  </label>
                </div>
                <p className="mt-2 font-sans text-xs text-ink/70 sm:text-sm">
                  Adjust the count or pick a quick preset.
                </p>
              </div>
              <span className="rounded-full border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-3.5 py-1.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink">
                {getGuestScaleLabel(form.guestCount)}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Decrease guest count by 10"
                onClick={() => onChangeForm({ guestCount: Math.max(10, form.guestCount - 10) })}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
              >
                <Minus className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="flex items-baseline gap-2">
                <input
                  id="inquiry-guest-count-input"
                  type="number"
                  min={10}
                  max={500}
                  value={form.guestCount}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    onChangeForm({
                      guestCount: Number.isFinite(parsed)
                        ? Math.max(1, Math.min(500, Math.round(parsed)))
                        : 10,
                    });
                  }}
                  className="w-28 rounded-2xl border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] px-4 py-2.5 text-center font-sans text-3xl font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-[var(--palette-gold-ink)]"
                />
                <span className="font-sans text-sm font-semibold uppercase tracking-[0.1em] text-ink/70">
                  pax
                </span>
              </div>

              <button
                type="button"
                aria-label="Increase guest count by 10"
                onClick={() => onChangeForm({ guestCount: Math.min(500, form.guestCount + 10) })}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] text-ink transition-colors hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {GUEST_PRESETS.map((preset) => {
                const active = form.guestCount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeForm({ guestCount: preset })}
                    className={`min-h-11 rounded-full border px-4 py-1.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                      active
                        ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink'
                        : 'border-[var(--palette-gold)]/30 bg-[var(--palette-white)] text-ink hover:bg-[var(--palette-cream)]'
                    }`}
                  >
                    {preset} pax
                  </button>
                );
              })}
            </div>

            {/* Instant Package Estimate Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] px-4 py-3.5">
              <div>
                <p className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[var(--palette-gold-ink)]">
                  Estimated Rate for {form.packageName || 'Selected Package'}
                </p>
                {livePricing.excessSummary ? (
                  <p className="mt-0.5 font-sans text-xs text-ink/70">
                    {livePricing.excessSummary}
                  </p>
                ) : null}
              </div>
              <p className="font-serif text-xl font-semibold text-ink">
                {livePricing.estimatedTotalLabel}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* STEP 5: Target Event Date & Final Review with Direct Inline Editing */}
      {step === 5 ? (
        <div className="space-y-6">
          <div className="rounded-[1.5rem] border-2 border-[var(--palette-gold)]/45 bg-[var(--palette-white)] p-5 shadow-xs">
            <label
              htmlFor="inquiry-target-date-picker"
              className="mb-3 flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Target Event Date</span>
            </label>
            <ZionDatePicker
              id="inquiry-target-date-picker"
              value={form.eventDate}
              minDate={manila.todayIso}
              maxDate={`${Number(manila.todayIso.slice(0, 4)) + PUBLIC_CALENDAR_MAX_FUTURE_YEARS}-12-31`}
              placeholder="Select an open event date"
              getDateStatus={(iso) => resolveScheduleStatus(iso, liveCalendar)}
              onChange={(nextIso) => {
                setReviewError('');
                onChangeForm({ eventDate: nextIso });
              }}
            />
            {selectedDateStatus === 'booked' ||
            selectedDateStatus === 'holiday' ||
            selectedDateStatus === 'unavailable' ? (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--palette-danger)]/30 bg-[var(--palette-danger-soft)] px-3.5 py-2.5 font-sans text-xs text-[var(--palette-danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {selectedDateStatus === 'holiday' && getHolidayNameForIso(form.eventDate)
                    ? `${formatReadableDate(form.eventDate)} is unavailable (${getHolidayNameForIso(form.eventDate)}). Please choose an open date.`
                    : `${formatReadableDate(form.eventDate)} is currently unavailable. Please choose an open date.`}
                </span>
              </div>
            ) : null}
          </div>

          {/* Optional Inquiry Notes */}
          <div>
            <label
              htmlFor="inquiry-notes-input"
              className="mb-1.5 block font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink"
            >
              Additional Questions or Requests{' '}
              <span className="font-normal text-ink/55">(Optional)</span>
            </label>
            <textarea
              id="inquiry-notes-input"
              rows={3}
              value={form.notes}
              onChange={(e) => onChangeForm({ notes: e.target.value })}
              placeholder="Share any preferred motif, dietary requests, or questions for our Events Coordinator..."
              className="w-full rounded-2xl border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-4 py-3 font-sans text-sm text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-[var(--palette-gold-ink)]"
            />
          </div>

          {/* Structured Inline-Editable Review Cards (matches Event Booking Step 5) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Step 1 Review / Inline Edit Card */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                editingSection === 'contact'
                  ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                  : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                  Step 1 · Contact Information
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleReviewEdit('contact')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    editingSection === 'contact'
                      ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                      : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                  }`}
                >
                  {editingSection === 'contact' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>

              {editingSection === 'contact' ? (
                <div className="mt-4">
                  <ContactFieldGrid
                    prefix="inquiry-review"
                    fullName={form.fullName}
                    email={form.email}
                    countryCode={form.countryCode}
                    phoneNumber={form.phoneNumber}
                    facebookAccount={form.facebookAccount}
                    touched={touched}
                    onChange={(patch) => {
                      setReviewError('');
                      onChangeForm(patch);
                    }}
                    onBlurField={(field) => setTouched((prev) => ({ ...prev, [field]: true }))}
                  />
                </div>
              ) : (
                <>
                  <p className="mt-2 font-serif text-lg text-ink">{form.fullName}</p>
                  <p className="mt-0.5 break-all font-sans text-xs text-ink/75">
                    {form.email} · {form.countryCode} {form.phoneNumber}
                  </p>
                  <p className="mt-0.5 break-all font-sans text-xs text-ink/75">
                    Facebook: {form.facebookAccount}
                  </p>
                </>
              )}
            </div>

            {/* Step 2 Review / Inline Edit Card */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                editingSection === 'event'
                  ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                  : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                  Step 2 · Event Type
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleReviewEdit('event')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    editingSection === 'event'
                      ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                      : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                  }`}
                >
                  {editingSection === 'event' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>

              {editingSection === 'event' ? (
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {CONCIERGE_EVENT_OPTIONS.map((option) => {
                    const selected = form.eventType === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          const nextPackages = getConciergePackageOptions(option.id);
                          const keepPkg = nextPackages.some(
                            (pkg) => pkg.label === form.packageName,
                          );
                          setReviewError('');
                          onChangeForm({
                            eventType: option.id,
                            packageName: keepPkg
                              ? form.packageName
                              : (nextPackages[0]?.label ?? ''),
                          });
                        }}
                        className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left font-sans text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                          selected
                            ? 'border-[var(--palette-gold)] bg-[var(--palette-cream)] text-ink shadow-xs'
                            : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-gold)]/60'
                        }`}
                      >
                        <span>{option.label}</span>
                        {selected ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 font-serif text-xl text-ink">{form.eventType}</p>
              )}
            </div>

            {/* Step 3 Review / Inline Edit Card */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                editingSection === 'package'
                  ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                  : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                  Step 3 · Preferred Package
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleReviewEdit('package')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    editingSection === 'package'
                      ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                      : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                  }`}
                >
                  {editingSection === 'package' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>

              {editingSection === 'package' ? (
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {packageOptions.map((pkg) => {
                    const selected = form.packageName === pkg.label;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setReviewError('');
                          onChangeForm({ packageName: pkg.label });
                        }}
                        className={`flex flex-col gap-1 rounded-xl border px-3.5 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                          selected
                            ? 'border-[var(--palette-gold)] bg-[var(--palette-cream)] text-ink shadow-xs'
                            : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-gold)]/60'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-serif text-base font-medium text-ink">
                            {pkg.label}
                          </span>
                          {selected ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        <span className="font-sans text-xs font-semibold text-[var(--palette-gold-ink)]">
                          {pkg.compactPrice || pkg.priceRange} · {pkg.guests}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <p className="mt-2 font-serif text-lg text-ink">{form.packageName}</p>
                  <p className="mt-0.5 font-sans text-xs text-ink/75">
                    Estimated Rate: {livePricing.estimatedTotalLabel}
                  </p>
                </>
              )}
            </div>

            {/* Step 4 Review / Inline Edit Card */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                editingSection === 'guests'
                  ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                  : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                  Step 4 · Guest Count
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleReviewEdit('guests')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
                    editingSection === 'guests'
                      ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                      : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                  }`}
                >
                  {editingSection === 'guests' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
              </div>

              {editingSection === 'guests' ? (
                <div className="mt-4 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <label
                        htmlFor="inquiry-review-guest-count"
                        className="block font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink/70"
                      >
                        Estimated Guests
                      </label>
                      <p className="font-sans text-xs text-ink/65">
                        {getGuestScaleLabel(form.guestCount)} · {livePricing.estimatedTotalLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease guest count by 10"
                        onClick={() => {
                          setReviewError('');
                          onChangeForm({ guestCount: Math.max(10, form.guestCount - 10) });
                        }}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] text-ink transition-colors hover:bg-[var(--palette-cream)]"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <input
                        id="inquiry-review-guest-count"
                        type="number"
                        min={1}
                        max={500}
                        aria-label="Estimated guest count"
                        value={form.guestCount}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          setReviewError('');
                          onChangeForm({
                            guestCount: Number.isFinite(parsed)
                              ? Math.max(1, Math.min(500, Math.round(parsed)))
                              : 10,
                          });
                        }}
                        className="w-20 rounded-xl border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-2.5 py-1.5 text-center font-sans text-xl font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-[var(--palette-gold-ink)]"
                      />
                      <button
                        type="button"
                        aria-label="Increase guest count by 10"
                        onClick={() => {
                          setReviewError('');
                          onChangeForm({ guestCount: Math.min(500, form.guestCount + 10) });
                        }}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink transition-colors hover:bg-[var(--palette-client-button-hover)]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {GUEST_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setReviewError('');
                          onChangeForm({ guestCount: preset });
                        }}
                        className={`rounded-full border px-3 py-1 font-sans text-xs font-semibold transition-colors ${
                          form.guestCount === preset
                            ? 'border-[var(--palette-gold)] bg-[var(--palette-booklet-cover)] text-ink'
                            : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/75 hover:border-[var(--palette-gold)]'
                        }`}
                      >
                        {preset} pax
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <p className="mt-2 font-serif text-lg text-ink">{form.guestCount} guests</p>
                  <p className="mt-0.5 font-sans text-xs text-ink/75">
                    {getGuestScaleLabel(form.guestCount)}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {activeError ? (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2.5 rounded-2xl border border-[var(--palette-danger)]/30 bg-[var(--palette-danger-soft)] px-4 py-3 font-sans text-sm text-[var(--palette-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--palette-gold)]/20 pt-6">
        <button
          type="button"
          onClick={() => {
            setEditingSection(null);
            setReviewError('');
            onPrevStep();
          }}
          disabled={step === 1 || isSubmitting}
          className={`inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-gold)]/35 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink transition-colors ${
            step === 1 || isSubmitting
              ? 'cursor-not-allowed opacity-40'
              : 'hover:bg-[var(--palette-cream)]'
          }`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleContinueClick}
          className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-8 py-3 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>
            {step === 5 ? (isSubmitting ? 'Submitting Inquiry…' : 'Submit Event Inquiry') : 'Next'}
          </span>
          {step === 5 ? (
            <Send className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}

interface InquirySummaryViewProps {
  form: InquiryFlowFormState;
  result: InquirySubmissionResult;
  onProceedToBookThisEvent: () => void;
  onSwitchToOcular: () => void;
  onReset: () => void;
}

export function InquirySummaryView({
  form,
  result,
  onProceedToBookThisEvent,
  onSwitchToOcular,
  onReset,
}: InquirySummaryViewProps) {
  const dateLabel = formatReadableDate(form.eventDate);
  const pricing = computeDirectBookingPricing(
    form.eventType,
    form.packageName,
    form.guestCount,
    form.eventDate,
  );

  return (
    <section
      aria-labelledby="inquiry-summary-heading"
      className={`${styles.summaryEnter} mx-auto max-w-5xl overflow-hidden rounded-[1.75rem] border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] shadow-[0_28px_70px_-30px_color-mix(in_srgb,var(--palette-ink)_25%,transparent)]`}
    >
      <div
        aria-hidden="true"
        className="h-2 w-full bg-gradient-to-r from-[var(--palette-gold)] via-[var(--palette-booklet-cover)] to-[var(--palette-gold)]"
      />

      <div className="border-b border-[var(--palette-gold)]/25 bg-[var(--palette-paper)] px-6 py-6 sm:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="relative h-14 w-20 shrink-0 sm:h-16 sm:w-24">
              <Image
                src={BRAND.logo.src}
                alt={BRAND.logo.alt}
                fill
                sizes="96px"
                className="object-contain mix-blend-multiply"
              />
            </div>
            <div className="min-w-0">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                Official Event Inquiry Summary
              </p>
              <h2
                id="inquiry-summary-heading"
                className="mt-0.5 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
              >
                {BRAND.legalName}
              </h2>
              <p className="mt-0.5 font-sans text-xs text-ink/65">
                {BRAND.contact.email} · {BRAND.contact.phone}
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-2xl border border-[var(--palette-gold)]/25 bg-[var(--palette-white)] px-4 py-3 text-left shadow-2xs md:min-w-56 md:text-right">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)]/45 px-3 py-0.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden="true" />
              Inquiry Delivered
            </span>
            <p className="mt-2 font-mono text-sm font-semibold tracking-wider text-ink">
              {result.referenceNumber}
            </p>
            <p className="mt-0.5 font-sans text-xs text-ink/60">Quotation Request</p>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-5 border-b border-dashed border-[var(--palette-gold)]/35 pb-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)]/75 p-4">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
              Client Details
            </h3>
            <dl className="mt-3 space-y-2 font-sans text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Full Name</dt>
                <dd className="text-right font-semibold text-ink">{form.fullName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Email</dt>
                <dd className="break-all text-right font-medium text-ink">{form.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Mobile</dt>
                <dd className="text-right font-medium text-ink">
                  {form.countryCode} {form.phoneNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Facebook</dt>
                <dd className="break-all text-right font-medium text-ink">
                  {form.facebookAccount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-paper)]/75 p-4">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
              Event Details
            </h3>
            <dl className="mt-3 space-y-2 font-sans text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Event Type</dt>
                <dd className="text-right font-semibold text-ink">{form.eventType}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Preferred Package</dt>
                <dd className="text-right font-semibold text-ink">{form.packageName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Estimated Guests</dt>
                <dd className="text-right font-medium text-ink">{form.guestCount} pax</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink/60">Target Event Date</dt>
                <dd className="text-right font-semibold text-ink">{dateLabel}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-[var(--palette-gold)]/20 pt-2">
                <dt className="font-semibold text-ink">Estimated Rate</dt>
                <dd className="text-right font-sans  font-semibold tabular-nums text-ink">
                  {pricing.estimatedTotalLabel}
                </dd>
              </div>
            </dl>
            {form.notes.trim() ? (
              <div className="mt-3 rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-3 font-sans text-xs text-ink/80">
                <strong className="text-ink">Notes:</strong> {form.notes.trim()}
              </div>
            ) : null}
          </div>
        </div>

        {/* Next Steps Recap + Dedicated Zion Pinpoint Map */}
        <BookingZionMapAndRecap
          mode="inquiry"
          referenceNumber={result.referenceNumber}
          recipientEmail={result.emailRecipient}
          emailSent={result.emailSent}
          emailQueued={result.emailQueued}
          scheduledDateLabel={dateLabel}
        />

        <div
          data-booking-no-print="true"
          className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--palette-gold)]/20 pt-6"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onProceedToBookThisEvent}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink shadow-sm transition-all hover:bg-[var(--palette-client-button-hover)]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Proceed to Book This Event</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-gold)]/45 bg-[var(--palette-cream)]/70 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-booklet-cover)]/50"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save Summary</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onSwitchToOcular}
              className="inline-flex min-h-12 items-center rounded-full border border-[var(--palette-gold)]/35 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-cream)]"
            >
              Schedule Ocular Visit
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/30 px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-[var(--palette-cream)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start New Inquiry</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
