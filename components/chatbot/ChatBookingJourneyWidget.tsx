'use client';

import Image from 'next/image';
import { type ChangeEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Download,
  Lock,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  formatPaymentProofSize,
  getDefaultTransferModeForChannel,
  getPaymentChannelById,
  PAYMENT_CHANNELS,
  PAYMENT_PROOF_ACCEPT_ATTRIBUTE,
  validateDownpaymentSubmission,
  validatePaymentProofFileMeta,
  type PaymentTransferMode,
} from '@/config/payment-channels';
import {
  BOOKING_EVENT_THEMES,
  BOOKING_EVENT_TYPES,
  CURATED_ADDONS,
  getBudgetRangesForEvent,
  VENUE_ONLY_CART_ADDON,
  VENUE_ONLY_CURATED_ADDONS,
  VENUE_ONLY_PDF_INCLUSIONS,
} from '@/lib/booking/booking-constants';
import { formatReadableDate } from '@/lib/booking/booking-helpers';
import {
  buildVenueOnlyQuote,
  formatPhp,
  getRecommendedPackages,
  VENUE_ONLY_CART_ELECTRICITY_FEE,
} from '@/lib/booking/package-recommendations';
import { evaluateConciergeDate } from '@/lib/chatbot/concierge-enhancements';
import { useLiveZionCalendar } from '@/components/client/useLiveZionCalendar';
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

type BookingJourneyData = Extract<ChatReplyWidget, { type: 'booking_journey' }>;
type JourneyPhase = 'journey' | 'suggestions' | 'downpayment';
type JourneyStep = 1 | 2 | 3 | 4 | 5;

const REGULAR_STEPS = [
  { number: 1, label: 'Event' },
  { number: 2, label: 'Style' },
  { number: 3, label: 'Date' },
  { number: 4, label: 'Info' },
  { number: 5, label: 'Review' },
] as const;

const VENUE_ONLY_STEPS = [
  { number: 1, label: 'Option' },
  { number: 2, label: 'Guests' },
  { number: 3, label: 'Date' },
  { number: 4, label: 'Info' },
  { number: 5, label: 'Review' },
] as const;

function isIntimateWeekdayConflict(eventDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return false;
  const [y, m, d] = eventDate.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  return weekday === 0 || weekday === 5 || weekday === 6;
}

export function ChatBookingJourneyWidget({
  data,
  disabled,
  onAction,
}: {
  data: BookingJourneyData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const uid = useId();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const initialPhoneParts = useMemo(
    () => splitPhoneForCountry(data.initialPhone),
    [data.initialPhone],
  );

  const [phase, setPhase] = useState<JourneyPhase>('journey');
  const [step, setStep] = useState<JourneyStep>(1);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<JourneyStep>(1);

  const [eventType, setEventType] = useState(data.initialEventType ?? '');
  const [eventTheme, setEventTheme] = useState('');
  const [guestCount, setGuestCount] = useState(data.initialGuests ?? 100);
  const [eventDate, setEventDate] = useState(data.initialDate ?? '');
  const [budgetRange, setBudgetRange] = useState('');
  const [addOns, setAddOns] = useState<string[]>([]);
  const [venueCartCount, setVenueCartCount] = useState(0);
  const [contact, setContact] = useState<ChatContactValues>({
    fullName: data.initialName ?? '',
    email: data.initialEmail ?? '',
    countryCode: initialPhoneParts.countryCode,
    phone: initialPhoneParts.phone,
    facebookAccount: data.initialFacebook ?? '',
  });
  const [specialRequests, setSpecialRequests] = useState(data.initialNotes ?? '');

  const [stepError, setStepError] = useState('');
  const [showContactErrors, setShowContactErrors] = useState(false);
  const [editingReviewStep, setEditingReviewStep] = useState<null | 1 | 2 | 3 | 4>(null);

  // Suggestions phase state
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [expandedPackageId, setExpandedPackageId] = useState<string | null>(null);

  // Downpayment phase state
  const [paymentChannelId, setPaymentChannelId] = useState<string>(PAYMENT_CHANNELS[0].id);
  const [paymentMode, setPaymentMode] = useState<PaymentTransferMode>(
    getDefaultTransferModeForChannel(PAYMENT_CHANNELS[0]),
  );
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [qrLightboxOpen, setQrLightboxOpen] = useState(false);
  const [senderName, setSenderName] = useState(data.initialName ?? '');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [proofFileSize, setProofFileSize] = useState(0);
  const [proofMimeType, setProofMimeType] = useState('');
  const [uploadedProofUrl, setUploadedProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    scrollChatLogToWidget(cardRef.current);
  }, [phase, step]);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  useEffect(() => {
    if (!qrLightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setQrLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qrLightboxOpen]);

  const isVenueOnly = eventType === 'Venue Only';
  const { calendarSets: liveCalendar } = useLiveZionCalendar({
    initialBookedDates: data.confirmedBookedDates,
    initialInquiredDates: data.activeInquiryDates,
  });
  const bookedSet = liveCalendar.bookedDates;
  const inquiredSet = useMemo(
    () => new Set<string>([...liveCalendar.pendingDates, ...liveCalendar.inquiredDates]),
    [liveCalendar.pendingDates, liveCalendar.inquiredDates],
  );
  const budgetOptions = useMemo(() => getBudgetRangesForEvent(eventType || 'Wedding'), [eventType]);
  const effectiveBudget = budgetRange || budgetOptions[0]?.id || 'Flexible / Open to Proposal';

  const venueOnlyQuote = useMemo(
    () => buildVenueOnlyQuote(guestCount, eventDate || undefined, venueCartCount),
    [guestCount, eventDate, venueCartCount],
  );

  const recommendations = useMemo(() => {
    if (isVenueOnly || !eventType) return [];
    return getRecommendedPackages({
      eventType,
      eventTheme: eventTheme || undefined,
      packageTier: data.initialPackageTier || '',
      guestCount,
      budgetRange: effectiveBudget,
      addOns,
      eventDate: eventDate || undefined,
    });
  }, [
    isVenueOnly,
    eventType,
    eventTheme,
    data.initialPackageTier,
    guestCount,
    effectiveBudget,
    addOns,
    eventDate,
  ]);

  const activeRecommendation = useMemo(() => {
    if (isVenueOnly) return venueOnlyQuote;
    if (!recommendations.length) return null;
    return recommendations.find((rec) => rec.pkg.id === selectedPackageId) ?? recommendations[0];
  }, [isVenueOnly, venueOnlyQuote, recommendations, selectedPackageId]);

  const activeChannel = useMemo(() => getPaymentChannelById(paymentChannelId), [paymentChannelId]);

  const isDateSelectable = (iso: string): string => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return 'Please select your target event date.';
    }
    if (iso < data.todayIso) {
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

  const handleSelectEventType = (nextEvent: string) => {
    setEventType(nextEvent);
    setStepError('');
    if (nextEvent === 'Venue Only') {
      setEventTheme('');
      setBudgetRange('');
      setAddOns((prev) =>
        prev.filter((item) => (VENUE_ONLY_CURATED_ADDONS as readonly string[]).includes(item)),
      );
    } else {
      setVenueCartCount(0);
      setAddOns((prev) =>
        prev.filter((item) => (CURATED_ADDONS as readonly string[]).includes(item)),
      );
      const nextBudgets = getBudgetRangesForEvent(nextEvent);
      if (!nextBudgets.some((b) => b.id === budgetRange)) {
        setBudgetRange(nextBudgets[0]?.id ?? '');
      }
    }
  };

  const toggleAddOn = (item: string) => {
    setAddOns((prev) => {
      const exists = prev.includes(item);
      if (item === VENUE_ONLY_CART_ADDON) {
        setVenueCartCount(exists ? 0 : Math.max(1, venueCartCount));
      }
      return exists ? prev.filter((x) => x !== item) : [...prev, item];
    });
  };

  const handleAdjustVenueCarts = (nextCount: number) => {
    const clamped = Math.max(0, Math.min(10, nextCount));
    setVenueCartCount(clamped);
    setAddOns((prev) => {
      const hasCart = prev.includes(VENUE_ONLY_CART_ADDON);
      if (clamped > 0 && !hasCart) return [...prev, VENUE_ONLY_CART_ADDON];
      if (clamped === 0 && hasCart) return prev.filter((item) => item !== VENUE_ONLY_CART_ADDON);
      return prev;
    });
  };

  const handleNextStep = () => {
    setStepError('');
    if (step === 1) {
      if (!eventType) {
        setStepError('Please choose your celebration or Venue Only option.');
        return;
      }
      setStep(2);
      setMaxUnlockedStep((prev) => (prev < 2 ? 2 : prev));
      return;
    }
    if (step === 2) {
      if (!isVenueOnly && !eventTheme) {
        setStepError('Please choose an event theme.');
        return;
      }
      if (guestCount < 10 || guestCount > 500) {
        setStepError('Please enter a guest count between 10 and 500.');
        return;
      }
      setStep(3);
      setMaxUnlockedStep((prev) => (prev < 3 ? 3 : prev));
      return;
    }
    if (step === 3) {
      const dateErr = isDateSelectable(eventDate);
      if (dateErr) {
        setStepError(dateErr);
        return;
      }
      if (!isVenueOnly && !effectiveBudget) {
        setStepError('Please choose a budget range.');
        return;
      }
      setStep(4);
      setMaxUnlockedStep((prev) => (prev < 4 ? 4 : prev));
      return;
    }
    if (step === 4) {
      setShowContactErrors(true);
      const contactValidation = validateChatContactValues(contact);
      if (contactValidation.firstError) {
        setStepError(contactValidation.firstError);
        return;
      }
      setStep(5);
      setMaxUnlockedStep(5);
    }
  };

  const handleProceedFromReview = () => {
    setStepError('');
    const contactValidation = validateChatContactValues(contact);
    const dateErr = isDateSelectable(eventDate);
    if (!eventType) {
      setStepError('Please choose an event type.');
      return;
    }
    if (!isVenueOnly && !eventTheme) {
      setStepError('Please choose an event theme.');
      return;
    }
    if (dateErr) {
      setStepError(dateErr);
      return;
    }
    if (contactValidation.firstError) {
      setShowContactErrors(true);
      setStepError(contactValidation.firstError);
      return;
    }
    setEditingReviewStep(null);

    if (isVenueOnly) {
      // Exact Venue Only unique flow: bypass package suggestions and jump straight to 50% downpayment!
      if (!senderName.trim() && contact.fullName.trim()) {
        setSenderName(contact.fullName.trim());
      }
      setPhase('downpayment');
      return;
    }

    if (recommendations.length > 0 && !selectedPackageId) {
      setSelectedPackageId(recommendations[0].pkg.id);
    }
    setPhase('suggestions');
  };

  const handleSelectChannel = (channelId: string) => {
    const nextChannel = getPaymentChannelById(channelId);
    setPaymentChannelId(nextChannel.id);
    setPaymentMode(getDefaultTransferModeForChannel(nextChannel));
    setCopiedAccount(false);
    setPaymentError('');
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(activeChannel.accountNumber);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handleProofFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file) return;
    const validationError = validatePaymentProofFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (validationError) {
      setProofError(validationError);
      return;
    }
    if (proofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofError('');
    setPaymentError('');
    setProofFile(file);
    setProofFileName(file.name);
    setProofFileSize(file.size);
    setProofMimeType(file.type);
    setUploadedProofUrl('');
    setProofPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveProof = () => {
    if (proofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofFile(null);
    setProofPreviewUrl('');
    setProofFileName('');
    setProofFileSize(0);
    setProofMimeType('');
    setUploadedProofUrl('');
    setProofError('');
  };

  const handleSubmitDownpayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || uploadingProof || !onAction || !activeRecommendation) return;

    const validation = validateDownpaymentSubmission({
      method: activeChannel.id,
      senderName,
      referenceNumber,
      receiptFileName: proofFileName,
      receiptMimeType: proofMimeType,
      receiptByteSize: proofFileSize,
      hasReceiptFile: Boolean(proofFile || uploadedProofUrl),
      agreedToTerms,
    });

    if (!validation.valid) {
      setPaymentError(validation.message);
      return;
    }

    let finalProofUrl = uploadedProofUrl;
    let finalProofName = proofFileName;

    if (proofFile && !finalProofUrl) {
      setUploadingProof(true);
      setProofError('');
      setPaymentError('');
      try {
        const formData = new FormData();
        formData.append('paymentProof', proofFile);
        const response = await fetch('/api/client/payment-proof', {
          method: 'POST',
          body: formData,
        });
        const payload = (await response.json()) as {
          url?: string;
          fileName?: string;
          error?: string;
        };
        if (!response.ok || !payload.url) {
          setProofError(payload.error || 'Could not upload payment proof. Please try again.');
          setUploadingProof(false);
          return;
        }
        finalProofUrl = payload.url;
        finalProofName = payload.fileName || proofFile.name;
        setUploadedProofUrl(finalProofUrl);
        setProofFileName(finalProofName);
      } catch {
        setProofError('Could not upload payment proof. Please try again.');
        setUploadingProof(false);
        return;
      } finally {
        setUploadingProof(false);
      }
    }

    const fullPhone = composeFullPhone(contact.countryCode, contact.phone);
    const modeLabel =
      activeChannel.kind === 'cash'
        ? 'On-Hand Cash Payment'
        : activeChannel.qrCode && paymentMode === 'qr'
          ? 'QR Scan'
          : 'Account / Number Transfer';

    setPaymentError('');
    onAction({
      type: 'submit_direct_booking',
      label: isVenueOnly
        ? `Confirm Venue Only booking on ${formatReadableDate(eventDate)}`
        : `Confirm ${eventType} booking (${activeRecommendation.pkg.shortName})`,
      value: JSON.stringify({
        strictBookingParity: true,
        name: contact.fullName.trim().replace(/\s+/g, ' ').slice(0, 100),
        email: contact.email.trim().toLowerCase().slice(0, 254),
        phone: fullPhone.slice(0, 30),
        facebookAccount: contact.facebookAccount.trim().slice(0, 180),
        eventType,
        ...(isVenueOnly ? {} : { eventTheme, budgetRange: effectiveBudget }),
        packageName: isVenueOnly ? 'Venue Only' : activeRecommendation.pkg.shortName,
        guests: guestCount,
        targetDate: eventDate,
        addOns,
        venueCartCount: isVenueOnly ? venueCartCount : 0,
        paymentMethod: activeChannel.id,
        paymentMode,
        paymentModeLabel: modeLabel,
        senderName: senderName.trim().slice(0, 120),
        referenceNumber: referenceNumber.trim().slice(0, 80),
        proofFileName: finalProofName.slice(0, 140),
        proofUrl: finalProofUrl.slice(0, 260),
        notes: specialRequests.trim().slice(0, 260),
        acceptedTerms: true,
      }),
    });
  };

  /* ========================================================================
     PHASE 2: RECOMMENDED PACKAGES (Regular Events Only — Skipped for Venue Only)
     ======================================================================== */
  if (phase === 'suggestions' && !isVenueOnly) {
    return (
      <div
        ref={cardRef}
        className={styles.widgetCard}
        role="region"
        aria-label="Recommended packages"
      >
        <div className={styles.widgetTopAccent} aria-hidden="true" />
        <div className={styles.widgetInner}>
          <div className={styles.stepProgressBlock}>
            <div className={styles.widgetHeaderRow}>
              <span className={styles.widgetStepBadge}>Recommended Packages</span>
              <span className={styles.widgetTitle}>{eventType} Packages</span>
            </div>
            <p className={styles.widgetSub}>
              Matched for {guestCount} pax · {eventTheme} · {formatReadableDate(eventDate)}
            </p>
          </div>

          <div className={styles.recPackageList}>
            {recommendations.map((rec) => {
              const isSelected = activeRecommendation?.pkg.id === rec.pkg.id;
              const isExpanded = expandedPackageId === rec.pkg.id;
              return (
                <div
                  key={rec.pkg.id}
                  className={`${styles.recPackageCard} ${isSelected ? styles.recPackageCardSelected : ''}`}
                >
                  <div className={styles.recPackageTop}>
                    <div className={styles.recBadgeRow}>
                      {rec.badge ? (
                        <span className={styles.recHighlightBadge}>
                          <Sparkles size={11} aria-hidden="true" />
                          {rec.badge}
                        </span>
                      ) : null}
                      <span className={styles.recMatchPill}>{rec.matchScore}% Match</span>
                      {rec.withinBudget ? (
                        <span className={styles.recBudgetPill}>In Budget</span>
                      ) : null}
                    </div>
                    <h4 className={styles.recPackageTitle}>{rec.pkg.name}</h4>
                    <p className={styles.recPackageSub}>{rec.pkg.subtitle}</p>
                  </div>

                  <div className={styles.recPriceGrid}>
                    <div>
                      <span className={styles.recPriceLabel}>Estimated Total</span>
                      <strong className={styles.recPriceValue}>
                        {formatPhp(rec.estimatedTotal)}
                      </strong>
                    </div>
                    <div>
                      <span className={styles.recPriceLabel}>
                        Downpayment ({rec.pkg.downpaymentPercent}%)
                      </span>
                      <strong className={styles.recDownpaymentValue}>
                        {formatPhp(rec.downpaymentAmount)}
                      </strong>
                    </div>
                  </div>

                  {rec.scheduleWarning ? (
                    <p className={styles.widgetNotice}>
                      <AlertCircle size={13} aria-hidden="true" />
                      <span>{rec.scheduleWarning}</span>
                    </p>
                  ) : null}

                  <ul className={styles.recHighlightList}>
                    {rec.pkg.highlights.slice(0, 3).map((item) => (
                      <li key={item}>
                        <Check size={12} aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className={styles.recCardActions}>
                    <button
                      type="button"
                      className={styles.showcaseExpandBtn}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedPackageId(isExpanded ? null : rec.pkg.id)}
                    >
                      <span>{isExpanded ? 'Hide Inclusions' : 'Full Inclusions'}</span>
                      <ChevronDown
                        size={14}
                        className={isExpanded ? styles.chevronOpen : undefined}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedPackageId(rec.pkg.id)}
                      className={isSelected ? styles.widgetPrimaryBtn : styles.widgetSecondaryBtn}
                    >
                      {isSelected ? (
                        <>
                          <Check size={14} aria-hidden="true" />
                          <span>Selected</span>
                        </>
                      ) : (
                        <span>Select Package</span>
                      )}
                    </button>
                  </div>

                  {isExpanded ? (
                    <div className={styles.showcaseDetailsPanel}>
                      {rec.pkg.inclusionGroups.map((group) => (
                        <div key={group.category} className={styles.showcaseDetailGroup}>
                          <p className={styles.showcaseDetailGroupTitle}>{group.category}</p>
                          <ul className={styles.showcaseDetailList}>
                            {group.items.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className={styles.widgetFooterRow}>
            <button
              type="button"
              className={styles.widgetBackBtn}
              disabled={disabled}
              onClick={() => {
                setPhase('journey');
                setStep(5);
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Edit Details</span>
            </button>
            <button
              type="button"
              className={styles.widgetPrimaryBtn}
              style={{ flex: 1, width: 'auto' }}
              disabled={disabled || !activeRecommendation}
              onClick={() => {
                if (!senderName.trim() && contact.fullName.trim()) {
                  setSenderName(contact.fullName.trim());
                }
                setPhase('downpayment');
              }}
            >
              <span>Proceed to Downpayment</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ========================================================================
     PHASE 3: OFFICIAL DOWNPAYMENT SETTLEMENT (Shared by Regular & Venue Only)
     ======================================================================== */
  if (phase === 'downpayment' && activeRecommendation) {
    const isCash = activeChannel.kind === 'cash';
    const hasQr = Boolean(activeChannel.qrCode);

    return (
      <div ref={cardRef} className={styles.widgetCard}>
        <form
          onSubmit={(e) => {
            void handleSubmitDownpayment(e);
          }}
          noValidate
          aria-label="Official downpayment settlement"
        >
          <div className={styles.widgetTopAccent} aria-hidden="true" />
          <div className={styles.widgetInner}>
            <input
              ref={proofInputRef}
              id={`${uid}-payment-proof`}
              type="file"
              accept={PAYMENT_PROOF_ACCEPT_ATTRIBUTE}
              disabled={disabled || uploadingProof}
              onChange={handleProofFileChange}
              className={styles.srOnly}
            />

            <div className={styles.stepProgressBlock}>
              <div className={styles.widgetHeaderRow}>
                <span className={styles.widgetStepBadge}>
                  <Lock size={11} aria-hidden="true" />{' '}
                  {isVenueOnly
                    ? `Venue Only · ${activeRecommendation.pkg.isPeakRate ? 'Peak' : 'Non-Peak'} · 50% DP`
                    : `Date Lock · ${activeRecommendation.pkg.downpaymentPercent}% Downpayment`}
                </span>
                <span className={styles.widgetTitle}>Downpayment Settlement</span>
              </div>
              <p className={styles.widgetSub}>
                Complete your downpayment to lock {formatReadableDate(eventDate)}.
              </p>
            </div>

            <div className={styles.bookingQuoteBox}>
              <div className={styles.bookingQuoteTop}>
                <div>
                  <span className={styles.bookingQuoteEyebrow}>{eventType}</span>
                  <p className={styles.bookingQuotePkg}>
                    {isVenueOnly
                      ? `Venue Only (${activeRecommendation.pkg.isPeakRate ? 'Peak Season' : 'Non-Peak'})`
                      : activeRecommendation.pkg.name}
                  </p>
                </div>
                <span className={styles.bookingQuoteTotal}>
                  {formatPhp(activeRecommendation.estimatedTotal)}
                </span>
              </div>
              <p className={styles.bookingQuoteMeta}>
                {formatReadableDate(eventDate)} · {guestCount} pax
                {isVenueOnly && venueCartCount > 0
                  ? ` · ${venueCartCount} cart${venueCartCount > 1 ? 's' : ''} (+${formatPhp(activeRecommendation.venueCartFee)})`
                  : ''}
              </p>
              <div className={styles.bookingQuoteSplit}>
                <span>
                  Due Now ({activeRecommendation.pkg.downpaymentPercent}%):{' '}
                  <strong>{formatPhp(activeRecommendation.downpaymentAmount)}</strong>
                </span>
                <span>
                  Balance: <strong>{formatPhp(activeRecommendation.remainingBalance)}</strong>
                </span>
              </div>
            </div>

            {/* 8 Official Payment Channels */}
            <div className={styles.formField}>
              <span className={styles.formLabel}>Select Payment Channel</span>
              <div
                className={styles.paymentChannelGrid}
                role="radiogroup"
                aria-label="Official payment channels"
              >
                {PAYMENT_CHANNELS.map((channel) => {
                  const selected = activeChannel.id === channel.id;
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled || uploadingProof}
                      onClick={() => handleSelectChannel(channel.id)}
                      className={`${styles.paymentChannelBtn} ${selected ? styles.optionCardSelected : ''}`}
                    >
                      <span>{channel.label}</span>
                      {channel.qrCode ? <span className={styles.qrChannelBadge}>QR</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* QR / Account Switcher & Official Payment Details */}
            <div className={styles.paymentDetailBox}>
              {hasQr ? (
                <div
                  className={styles.paymentModeSwitch}
                  role="tablist"
                  aria-label="Transfer method"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentMode === 'qr'}
                    onClick={() => setPaymentMode('qr')}
                    className={`${styles.paymentModeTab} ${paymentMode === 'qr' ? styles.paymentModeTabActive : ''}`}
                  >
                    <QrCode size={13} aria-hidden="true" />
                    <span>Scan QR Code</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentMode === 'account'}
                    onClick={() => setPaymentMode('account')}
                    className={`${styles.paymentModeTab} ${paymentMode === 'account' ? styles.paymentModeTabActive : ''}`}
                  >
                    <CreditCard size={13} aria-hidden="true" />
                    <span>Account Details</span>
                  </button>
                </div>
              ) : null}

              {hasQr && paymentMode === 'qr' && activeChannel.qrCode ? (
                <div className={styles.qrDisplayBlock}>
                  <div className={styles.qrImageCard}>
                    <Image
                      src={activeChannel.qrCode.src}
                      alt={activeChannel.qrCode.alt}
                      width={activeChannel.qrCode.width}
                      height={activeChannel.qrCode.height}
                      className={styles.qrCodeImg}
                    />
                  </div>
                  <div className={styles.qrActionRow}>
                    <button
                      type="button"
                      className={styles.qrActionBtn}
                      onClick={() => setQrLightboxOpen(true)}
                    >
                      <ZoomIn size={14} aria-hidden="true" />
                      <span>Zoom QR</span>
                    </button>
                    <a
                      href={activeChannel.qrCode.src}
                      download={activeChannel.qrCode.downloadFileName}
                      className={styles.qrActionBtn}
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>Save QR</span>
                    </a>
                  </div>
                  <p className={styles.qrMetaHint}>
                    {activeChannel.accountName} · {activeChannel.accountNumber}
                  </p>
                </div>
              ) : (
                <div className={styles.accountDetailsStack}>
                  <div className={styles.accountDetailRow}>
                    <span className={styles.accountDetailLabel}>Account Name</span>
                    <strong>{activeChannel.accountName}</strong>
                  </div>
                  <div className={styles.accountDetailRow}>
                    <span className={styles.accountDetailLabel}>
                      {isCash ? 'Settlement Desk' : 'Account / Mobile No.'}
                    </span>
                    <div className={styles.accountCopyRow}>
                      <strong>{activeChannel.accountNumber}</strong>
                      {!isCash ? (
                        <button
                          type="button"
                          className={styles.copyTicketBtn}
                          onClick={() => {
                            void handleCopyAccount();
                          }}
                        >
                          {copiedAccount ? (
                            <Check size={13} aria-hidden="true" />
                          ) : (
                            <Copy size={13} aria-hidden="true" />
                          )}
                          <span>{copiedAccount ? 'Copied' : 'Copy'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <p className={styles.qrMetaHint}>{activeChannel.note}</p>
                </div>
              )}

              <div className={styles.exactAmountStrip}>
                <span>Exact Downpayment Due Now</span>
                <strong>{formatPhp(activeRecommendation.downpaymentAmount)}</strong>
              </div>
            </div>

            {/* Sender Name & Reference Number */}
            <div className={styles.formField}>
              <label htmlFor={`${uid}-sender`} className={styles.formLabel}>
                {isCash ? 'Payer Full Name' : 'Sender / Account Holder Name'}{' '}
                <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${uid}-sender`}
                type="text"
                required
                disabled={disabled || uploadingProof}
                value={senderName}
                maxLength={120}
                onChange={(e) => {
                  setSenderName(e.target.value);
                  if (paymentError) setPaymentError('');
                }}
                placeholder="e.g., Maria Clara Santos"
                className={styles.formInput}
              />
            </div>

            <div className={styles.formField}>
              <label htmlFor={`${uid}-ref`} className={styles.formLabel}>
                {isCash ? 'Official Receipt / Voucher No.' : 'Transaction Reference No.'}{' '}
                <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${uid}-ref`}
                type="text"
                required
                disabled={disabled || uploadingProof}
                value={referenceNumber}
                maxLength={80}
                onChange={(e) => {
                  setReferenceNumber(e.target.value);
                  if (paymentError) setPaymentError('');
                }}
                placeholder={isCash ? 'e.g., OR-2026-0412' : 'e.g., 901234567890'}
                className={styles.formInput}
              />
            </div>

            {/* Payment Confirmation Screenshot (No "Required" pill, No "Verified by Zion Admin Automation") */}
            <div className={styles.photoUploadBox}>
              <div className={styles.photoUploadHeader}>
                <span className={styles.formLabel}>Payment Confirmation Screenshot</span>
              </div>
              <p className={styles.photoUploadHint}>PNG, JPG, or WebP up to 4 MB.</p>

              {proofPreviewUrl ? (
                <div className={styles.photoUploadPreviewRow}>
                  <div className={styles.proofThumbBox}>
                    <Image
                      src={proofPreviewUrl}
                      alt={proofFileName || 'Payment proof preview'}
                      fill
                      unoptimized
                      sizes="52px"
                      className={styles.photoAvatarImg}
                    />
                  </div>
                  <div className={styles.photoUploadMeta}>
                    <p className={styles.photoUploadName}>{proofFileName}</p>
                    {proofFileSize > 0 ? (
                      <p className={styles.photoUploadHint}>
                        {formatPaymentProofSize(proofFileSize)}
                      </p>
                    ) : null}
                    <div className={styles.photoUploadActions}>
                      <button
                        type="button"
                        className={styles.photoActionBtn}
                        disabled={disabled || uploadingProof}
                        onClick={() => proofInputRef.current?.click()}
                      >
                        <Upload size={12} aria-hidden="true" />
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        className={styles.photoRemoveBtn}
                        disabled={disabled || uploadingProof}
                        onClick={handleRemoveProof}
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
                    disabled={disabled || uploadingProof}
                    onClick={() => proofInputRef.current?.click()}
                  >
                    <Upload size={13} aria-hidden="true" />
                    <span>Upload Screenshot</span>
                  </button>
                </div>
              )}

              {proofError ? (
                <p className={styles.widgetError} role="alert">
                  {proofError}
                </p>
              ) : null}
            </div>

            <label className={styles.consentRow}>
              <input
                type="checkbox"
                checked={agreedToTerms}
                disabled={disabled || uploadingProof}
                onChange={(e) => {
                  setAgreedToTerms(e.target.checked);
                  if (paymentError) setPaymentError('');
                }}
                className={styles.consentCheckbox}
              />
              <span>I confirm my booking and downpayment details are accurate.</span>
            </label>

            {paymentError ? (
              <p className={styles.widgetError} role="alert">
                {paymentError}
              </p>
            ) : null}

            <div className={styles.widgetFooterRow}>
              <button
                type="button"
                className={styles.widgetBackBtn}
                disabled={disabled || uploadingProof}
                onClick={() => {
                  if (isVenueOnly) {
                    setPhase('journey');
                    setStep(5);
                  } else {
                    setPhase('suggestions');
                  }
                }}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{isVenueOnly ? 'Edit Details' : 'Change Package'}</span>
              </button>
              <button
                type="submit"
                className={styles.widgetPrimaryBtn}
                style={{ flex: 1, width: 'auto' }}
                disabled={disabled || uploadingProof || !onAction}
              >
                <CalendarCheck size={15} aria-hidden="true" />
                <span>{uploadingProof ? 'Uploading Proof…' : 'Submit Booking & Proof'}</span>
              </button>
            </div>

            {qrLightboxOpen && activeChannel.qrCode ? (
              <div
                className={styles.qrModalBackdrop}
                role="dialog"
                aria-modal="true"
                aria-label={`${activeChannel.label} QR Code`}
              >
                <button
                  type="button"
                  className={styles.qrModalBackdropBtn}
                  aria-label="Close QR preview"
                  onClick={() => setQrLightboxOpen(false)}
                />
                <div className={styles.qrModalCard}>
                  <div className={styles.qrModalHeader}>
                    <span>{activeChannel.label} · InstaPay QR</span>
                    <button
                      type="button"
                      className={styles.inlineEditToggle}
                      onClick={() => setQrLightboxOpen(false)}
                      aria-label="Close QR preview"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className={styles.qrModalImageWrap}>
                    <Image
                      src={activeChannel.qrCode.src}
                      alt={activeChannel.qrCode.alt}
                      width={activeChannel.qrCode.width}
                      height={activeChannel.qrCode.height}
                      className={styles.qrModalImg}
                    />
                  </div>
                  <p className={styles.qrMetaHint}>
                    {activeChannel.accountName} · {activeChannel.accountNumber}
                  </p>
                  <a
                    href={activeChannel.qrCode.src}
                    download={activeChannel.qrCode.downloadFileName}
                    className={styles.widgetPrimaryBtn}
                  >
                    <Download size={14} aria-hidden="true" />
                    <span>Save QR Image</span>
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </form>
      </div>
    );
  }

  /* ========================================================================
     PHASE 1: 5-STEP BOOKING JOURNEY (Regular Events + Venue Only Unique Flow)
     ======================================================================== */
  const stepsList = isVenueOnly ? VENUE_ONLY_STEPS : REGULAR_STEPS;
  const stepTitles: Record<JourneyStep, { title: string; subtitle: string }> = isVenueOnly
    ? {
        1: { title: 'Celebration Type', subtitle: 'Choose your event or Venue Only rental.' },
        2: { title: 'Guest Scale & Capacity', subtitle: 'Confirm your estimated headcount.' },
        3: { title: 'Date & Fixed Rate', subtitle: 'Choose your date and optional venue add-ons.' },
        4: { title: 'Client Information', subtitle: 'Enter your details for your reservation.' },
        5: {
          title: 'Review Reservation',
          subtitle: 'Review or edit any section before downpayment.',
        },
      }
    : {
        1: { title: 'Celebration Type', subtitle: 'Choose the event you are hosting.' },
        2: { title: 'Theme & Guests', subtitle: 'Select your style and estimated headcount.' },
        3: { title: 'Date & Budget', subtitle: 'Select your target date and budget range.' },
        4: { title: 'Client Information', subtitle: 'Enter your contact details to continue.' },
        5: {
          title: 'Review Details',
          subtitle: 'Review or edit any section before viewing packages.',
        },
      };

  return (
    <div
      ref={cardRef}
      className={styles.widgetCard}
      role="region"
      aria-label="Zion event booking journey"
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />
      <div className={styles.widgetInner}>
        <ChatJourneyHeader
          badge={isVenueOnly ? `Venue Only · Step ${step} of 5` : `Booking · Step ${step} of 5`}
          title={stepTitles[step].title}
          subtitle={stepTitles[step].subtitle}
          steps={stepsList}
          currentStep={step}
          maxUnlockedStep={maxUnlockedStep}
          disabled={disabled}
          onJumpStep={(target) => {
            setStep(target as JourneyStep);
            setStepError('');
          }}
        />

        {/* STEP 1: EVENT TYPE */}
        {step === 1 ? (
          <div className={styles.visualChoiceGrid} role="radiogroup" aria-label="Celebration type">
            {BOOKING_EVENT_TYPES.map((option) => {
              const selected = eventType === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => handleSelectEventType(option.id)}
                  className={`${styles.visualChoiceCard} ${selected ? styles.visualChoiceCardSelected : ''}`}
                >
                  <div className={styles.visualChoiceThumb}>
                    <Image
                      src={option.imageSrc}
                      alt={option.imageAlt}
                      fill
                      sizes="140px"
                      className={styles.photoAvatarImg}
                    />
                    {selected ? (
                      <span className={styles.visualChoiceCheck} aria-hidden="true">
                        <Check size={12} />
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.visualChoiceBody}>
                    <span className={styles.visualChoiceTitle}>{option.label}</span>
                    <span className={styles.visualChoiceMeta}>{option.tagline}</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* STEP 2: THEME & GUESTS (Regular) OR GUEST SCALE ONLY (Venue Only) */}
        {step === 2 ? (
          <div className={styles.journeyStepBody}>
            {!isVenueOnly ? (
              <div className={styles.formField}>
                <span className={styles.formLabel}>
                  Event Theme <span aria-hidden="true">*</span>
                </span>
                <div className={styles.themeChoiceGrid} role="radiogroup" aria-label="Event theme">
                  {BOOKING_EVENT_THEMES.map((theme) => {
                    const selected = eventTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={disabled}
                        onClick={() => {
                          setEventTheme(theme.id);
                          setStepError('');
                        }}
                        className={`${styles.visualChoiceCard} ${selected ? styles.visualChoiceCardSelected : ''}`}
                      >
                        <div className={styles.visualChoiceThumb}>
                          <Image
                            src={theme.imageSrc}
                            alt={theme.imageAlt}
                            fill
                            sizes="140px"
                            className={styles.photoAvatarImg}
                          />
                          {selected ? (
                            <span className={styles.visualChoiceCheck} aria-hidden="true">
                              <Check size={12} />
                            </span>
                          ) : null}
                        </div>
                        <div className={styles.visualChoiceBody}>
                          <span className={styles.visualChoiceTitle}>{theme.label}</span>
                          <span className={styles.visualChoiceMeta}>{theme.microTagline}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <ChatGuestStepperCard
              uid={uid}
              guests={guestCount}
              onChange={(next) => {
                setGuestCount(next);
                setStepError('');
              }}
              disabled={disabled}
              subtitle={isVenueOnly ? '100 pax base included · +₱100 per excess guest' : undefined}
              pricePreview={
                isVenueOnly
                  ? {
                      label: venueOnlyQuote.pkg.isPeakRate
                        ? 'Peak Season Estimate'
                        : 'Venue Only Base Estimate',
                      totalLabel: formatPhp(venueOnlyQuote.estimatedTotal),
                      note: `50% downpayment: ${formatPhp(venueOnlyQuote.downpaymentAmount)}`,
                    }
                  : undefined
              }
            />
          </div>
        ) : null}

        {/* STEP 3: DATE & BUDGET (Regular) OR DATE, FIXED RATE & VENUE ADD-ONS (Venue Only) */}
        {step === 3 ? (
          <div className={styles.journeyStepBody}>
            <ChatInlineDatePicker
              id={`${uid}-bk-date`}
              label="Target Celebration Date"
              value={eventDate}
              todayIso={data.todayIso}
              confirmedBookedDates={bookedSet}
              activeInquiryDates={inquiredSet}
              disabled={disabled}
              placeholder="Select an available celebration date"
              onChange={(iso) => {
                setEventDate(iso);
                setStepError('');
              }}
            />

            {!isVenueOnly &&
            eventType === 'Wedding' &&
            eventDate &&
            isIntimateWeekdayConflict(eventDate) ? (
              <p className={styles.widgetNotice}>
                <AlertCircle size={13} aria-hidden="true" />
                <span>
                  Note: Intimate Wedding is Mon–Thu only. Zion Classic, Premium, and Ultimate remain
                  open on weekends.
                </span>
              </p>
            ) : null}

            {isVenueOnly ? (
              <>
                {/* Side-by-side Non-Peak vs Peak Fixed Rates */}
                <div className={styles.venueRateGrid}>
                  <div
                    className={`${styles.venueRateCard} ${!venueOnlyQuote.pkg.isPeakRate ? styles.venueRateCardActive : ''}`}
                  >
                    <div className={styles.venueRateTop}>
                      <span className={styles.venueRateName}>Non-Peak</span>
                      {!venueOnlyQuote.pkg.isPeakRate ? (
                        <span className={styles.appliedPill}>Applied</span>
                      ) : null}
                    </div>
                    <strong className={styles.venueRatePrice}>₱99,000</strong>
                    <span className={styles.venueRateNote}>Standard months · 100 pax</span>
                  </div>
                  <div
                    className={`${styles.venueRateCard} ${venueOnlyQuote.pkg.isPeakRate ? styles.venueRateCardActive : ''}`}
                  >
                    <div className={styles.venueRateTop}>
                      <span className={styles.venueRateName}>Peak Season</span>
                      {venueOnlyQuote.pkg.isPeakRate ? (
                        <span className={styles.appliedPill}>Applied</span>
                      ) : null}
                    </div>
                    <strong className={styles.venueRatePrice}>₱115,000</strong>
                    <span className={styles.venueRateNote}>Feb, Jun &amp; Dec · 100 pax</span>
                  </div>
                </div>

                {/* Live Fixed Breakdown */}
                <div className={styles.bookingQuoteBox}>
                  <div className={styles.bookingQuoteTop}>
                    <div>
                      <span className={styles.bookingQuoteEyebrow}>Venue Only Total</span>
                      <p className={styles.bookingQuotePkg}>
                        Base {formatPhp(venueOnlyQuote.pkg.price)}
                        {venueOnlyQuote.excessGuests > 0
                          ? ` + ${venueOnlyQuote.excessGuests} excess`
                          : ''}
                        {venueCartCount > 0 ? ` + ${venueCartCount} cart(s)` : ''}
                      </p>
                    </div>
                    <span className={styles.bookingQuoteTotal}>
                      {formatPhp(venueOnlyQuote.estimatedTotal)}
                    </span>
                  </div>
                  <div className={styles.bookingQuoteSplit}>
                    <span>
                      50% Downpayment:{' '}
                      <strong>{formatPhp(venueOnlyQuote.downpaymentAmount)}</strong>
                    </span>
                    <span>
                      Balance: <strong>{formatPhp(venueOnlyQuote.remainingBalance)}</strong>
                    </span>
                  </div>
                </div>

                <details className={styles.inclusionsAccordion}>
                  <summary className={styles.inclusionsSummary}>
                    View Official Venue Only Inclusions
                  </summary>
                  <ul className={styles.showcaseDetailList}>
                    {VENUE_ONLY_PDF_INCLUSIONS.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </details>

                <div className={styles.formField}>
                  <span className={styles.formLabel}>Venue Setup &amp; Add-Ons (Optional)</span>
                  <div className={styles.addonPillGrid}>
                    {VENUE_ONLY_CURATED_ADDONS.map((addon) => {
                      const active = addOns.includes(addon);
                      return (
                        <button
                          key={addon}
                          type="button"
                          disabled={disabled}
                          aria-pressed={active}
                          onClick={() => toggleAddOn(addon)}
                          className={`${styles.addonPillBtn} ${active ? styles.optionCardSelected : ''}`}
                        >
                          {active ? <Check size={12} aria-hidden="true" /> : null}
                          <span>{addon}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Outside Food / Mobile Cart Electricity Counter */}
                <div className={styles.cartCounterCard}>
                  <div>
                    <span className={styles.formLabel}>Outside Food / Mobile Carts</span>
                    <p className={styles.guestStepperSub}>
                      {formatPhp(VENUE_ONLY_CART_ELECTRICITY_FEE)} electricity fee per cart
                    </p>
                  </div>
                  <div className={styles.cartCounterControls}>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      disabled={disabled || venueCartCount <= 0}
                      aria-label="Remove outside food cart"
                      onClick={() => handleAdjustVenueCarts(venueCartCount - 1)}
                    >
                      <Minus size={13} aria-hidden="true" />
                    </button>
                    <strong className={styles.cartCounterValue}>{venueCartCount}</strong>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      disabled={disabled || venueCartCount >= 10}
                      aria-label="Add outside food cart"
                      onClick={() => handleAdjustVenueCarts(venueCartCount + 1)}
                    >
                      <Plus size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.formField}>
                  <span className={styles.formLabel}>
                    Target Budget Range <span aria-hidden="true">*</span>
                  </span>
                  <div
                    className={styles.budgetCardList}
                    role="radiogroup"
                    aria-label="Target budget"
                  >
                    {budgetOptions.map((option) => {
                      const selected = effectiveBudget === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={disabled}
                          onClick={() => {
                            setBudgetRange(option.id);
                            setStepError('');
                          }}
                          className={`${styles.budgetOptionBtn} ${selected ? styles.optionCardSelected : ''}`}
                        >
                          <span className={styles.budgetOptionLabel}>{option.label}</span>
                          <span className={styles.budgetOptionDetail}>{option.detail}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.formField}>
                  <span className={styles.formLabel}>Curated Add-Ons (Optional)</span>
                  <div className={styles.addonPillGrid}>
                    {CURATED_ADDONS.map((addon) => {
                      const active = addOns.includes(addon);
                      return (
                        <button
                          key={addon}
                          type="button"
                          disabled={disabled}
                          aria-pressed={active}
                          onClick={() => toggleAddOn(addon)}
                          className={`${styles.addonPillBtn} ${active ? styles.optionCardSelected : ''}`}
                        >
                          {active ? <Check size={12} aria-hidden="true" /> : null}
                          <span>{addon}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}

        {/* STEP 4: CLIENT INFORMATION */}
        {step === 4 ? (
          <div className={styles.journeyStepBody}>
            <ChatContactFieldSet
              uid={uid}
              values={contact}
              onChange={(patch) => {
                setContact((prev) => ({ ...prev, ...patch }));
                if (stepError) setStepError('');
              }}
              disabled={disabled}
              showErrors={showContactErrors}
            />
            <div className={styles.formField}>
              <label htmlFor={`${uid}-bk-notes`} className={styles.formLabel}>
                Special Requests (Optional)
              </label>
              <input
                id={`${uid}-bk-notes`}
                type="text"
                disabled={disabled}
                value={specialRequests}
                maxLength={260}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="e.g., Dietary requests, motif notes, or setup preferences"
                className={styles.formInput}
              />
            </div>
          </div>
        ) : null}

        {/* STEP 5: FINAL REVIEW WITH DIRECT IN-PLACE EDITING */}
        {step === 5 ? (
          <div className={styles.reviewSectionList}>
            {/* Card 1: Event Type */}
            <div className={styles.reviewCard}>
              <div className={styles.reviewCardHeader}>
                <span className={styles.reviewCardStep}>Step 1 · Celebration</span>
                <button
                  type="button"
                  className={styles.inlineEditToggle}
                  disabled={disabled}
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
                <div className={styles.formField}>
                  <select
                    aria-label="Edit event type"
                    value={eventType}
                    onChange={(e) => handleSelectEventType(e.target.value)}
                    className={styles.formInput}
                  >
                    {BOOKING_EVENT_TYPES.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className={styles.reviewCardValue}>{eventType}</p>
              )}
            </div>

            {/* Card 2: Theme & Guests OR Venue Capacity */}
            <div className={styles.reviewCard}>
              <div className={styles.reviewCardHeader}>
                <span className={styles.reviewCardStep}>
                  {isVenueOnly ? 'Step 2 · Guest Capacity' : 'Step 2 · Theme & Guests'}
                </span>
                <button
                  type="button"
                  className={styles.inlineEditToggle}
                  disabled={disabled}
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
                  {!isVenueOnly ? (
                    <div className={styles.formField}>
                      <label htmlFor={`${uid}-rev-theme`} className={styles.formLabel}>
                        Event Theme
                      </label>
                      <select
                        id={`${uid}-rev-theme`}
                        value={eventTheme}
                        onChange={(e) => setEventTheme(e.target.value)}
                        className={styles.formInput}
                      >
                        {BOOKING_EVENT_THEMES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  <ChatGuestStepperCard
                    uid={`${uid}-rev`}
                    guests={guestCount}
                    onChange={setGuestCount}
                    disabled={disabled}
                  />
                </div>
              ) : (
                <p className={styles.reviewCardValue}>
                  {isVenueOnly
                    ? `${guestCount} pax${venueOnlyQuote.excessGuests > 0 ? ` (+${venueOnlyQuote.excessGuests} excess)` : ' (within 100 pax base)'}`
                    : `${eventTheme || 'Not selected'} · ${guestCount} pax`}
                </p>
              )}
            </div>

            {/* Card 3: Date & Budget OR Date & Fixed Rate */}
            <div className={styles.reviewCard}>
              <div className={styles.reviewCardHeader}>
                <span className={styles.reviewCardStep}>
                  {isVenueOnly ? 'Step 3 · Date & Fixed Rate' : 'Step 3 · Date & Budget'}
                </span>
                <button
                  type="button"
                  className={styles.inlineEditToggle}
                  disabled={disabled}
                  onClick={() => setEditingReviewStep(editingReviewStep === 3 ? null : 3)}
                >
                  {editingReviewStep === 3 ? (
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
              {editingReviewStep === 3 ? (
                <div className={styles.inlineEditBox}>
                  <ChatInlineDatePicker
                    id={`${uid}-rev-date`}
                    label="Target Date"
                    value={eventDate}
                    todayIso={data.todayIso}
                    confirmedBookedDates={bookedSet}
                    activeInquiryDates={inquiredSet}
                    disabled={disabled}
                    onChange={setEventDate}
                  />
                  {isVenueOnly ? (
                    <div className={styles.cartCounterCard}>
                      <span className={styles.formLabel}>Outside Carts (₱1,500/cart)</span>
                      <div className={styles.cartCounterControls}>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={venueCartCount <= 0}
                          onClick={() => handleAdjustVenueCarts(venueCartCount - 1)}
                        >
                          <Minus size={13} aria-hidden="true" />
                        </button>
                        <strong className={styles.cartCounterValue}>{venueCartCount}</strong>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={venueCartCount >= 10}
                          onClick={() => handleAdjustVenueCarts(venueCartCount + 1)}
                        >
                          <Plus size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.formField}>
                      <label htmlFor={`${uid}-rev-budget`} className={styles.formLabel}>
                        Budget Range
                      </label>
                      <select
                        id={`${uid}-rev-budget`}
                        value={effectiveBudget}
                        onChange={(e) => setBudgetRange(e.target.value)}
                        className={styles.formInput}
                      >
                        {budgetOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <p className={styles.reviewCardValue}>
                    {formatReadableDate(eventDate)} ·{' '}
                    {isVenueOnly
                      ? `${venueOnlyQuote.pkg.isPeakRate ? 'Peak' : 'Non-Peak'} (${formatPhp(venueOnlyQuote.estimatedTotal)})`
                      : effectiveBudget}
                  </p>
                  {isVenueOnly ? (
                    <p className={styles.reviewCardSub}>
                      50% Downpayment: {formatPhp(venueOnlyQuote.downpaymentAmount)}
                      {venueCartCount > 0 ? ` · ${venueCartCount} outside cart(s)` : ''}
                    </p>
                  ) : addOns.length > 0 ? (
                    <p className={styles.reviewCardSub}>Add-ons: {addOns.join(', ')}</p>
                  ) : null}
                </>
              )}
            </div>

            {/* Card 4: Client Contact Details */}
            <div className={styles.reviewCard}>
              <div className={styles.reviewCardHeader}>
                <span className={styles.reviewCardStep}>Step 4 · Client Details</span>
                <button
                  type="button"
                  className={styles.inlineEditToggle}
                  disabled={disabled}
                  onClick={() => setEditingReviewStep(editingReviewStep === 4 ? null : 4)}
                >
                  {editingReviewStep === 4 ? (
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
              {editingReviewStep === 4 ? (
                <div className={styles.inlineEditBox}>
                  <ChatContactFieldSet
                    uid={`${uid}-rev`}
                    values={contact}
                    onChange={(patch) => setContact((prev) => ({ ...prev, ...patch }))}
                    disabled={disabled}
                    showErrors={showContactErrors}
                  />
                  <div className={styles.formField}>
                    <label htmlFor={`${uid}-rev-notes`} className={styles.formLabel}>
                      Special Requests (Optional)
                    </label>
                    <input
                      id={`${uid}-rev-notes`}
                      type="text"
                      value={specialRequests}
                      maxLength={260}
                      onChange={(e) => setSpecialRequests(e.target.value)}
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
                  {specialRequests ? (
                    <p className={styles.reviewCardSub}>Notes: {specialRequests}</p>
                  ) : null}
                </>
              )}
            </div>
          </div>
        ) : null}

        {stepError ? (
          <p className={styles.widgetError} role="alert">
            {stepError}
          </p>
        ) : null}

        <div className={styles.widgetFooterRow}>
          {step > 1 ? (
            <button
              type="button"
              className={styles.widgetBackBtn}
              disabled={disabled}
              onClick={() => {
                setStep((prev) => (prev > 1 ? ((prev - 1) as JourneyStep) : 1));
                setStepError('');
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : null}

          {step < 5 ? (
            <button
              type="button"
              className={styles.widgetPrimaryBtn}
              style={{ flex: 1, width: 'auto' }}
              disabled={disabled}
              onClick={handleNextStep}
            >
              <span>Continue</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className={styles.widgetPrimaryBtn}
              style={{ flex: 1, width: 'auto' }}
              disabled={disabled}
              onClick={handleProceedFromReview}
            >
              <span>
                {isVenueOnly ? 'Proceed to 50% Downpayment' : 'View Recommended Packages'}
              </span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
