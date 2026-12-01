'use client';

import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Award,
  Calendar,
  CalendarCheck2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  Mail,
  MessageSquareText,
  Minus,
  PartyPopper,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  INQUIRY_JOURNEY_EMOTES,
  INQUIRY_JOURNEY_STEPS,
  InquiryStepPanel,
  InquirySummaryView,
  OCULAR_VISIT_EMOTES,
  OCULAR_VISIT_STEPS,
  OcularVisitStepPanel,
  OcularVisitSummaryView,
  type InquiryFlowFormState,
  type InquirySubmissionResult,
  type OcularVisitFormState,
  type OcularVisitSubmissionResult,
} from './BookingAlternateFlows';
import {
  COUNTRY_CODES,
  evaluateOcularVisitDate,
  formatPhoneForCountry,
  formatReadableDate,
  generateBookingReference,
  generateInquiryTicketReference,
  generateOcularVisitReference,
  getGuestScaleLabel,
  getManilaNowInfo,
  getPhoneRule,
  getTodayIso,
  resolveScheduleStatus,
  validateEmail,
  validateFacebookAccount,
  validateFullName,
  validatePhone,
} from './bookingFormHelpers';
import styles from './BookingJourney.module.css';
import {
  DownpaymentView,
  PackageSuggestionsView,
  type DownpaymentDetails,
} from './BookingPostReviewFlow';
import JourneyMountainMap from './JourneyMountainMap';
import OfficialBookingReceipt from './OfficialBookingReceipt';
import {
  buildVenueOnlyQuote,
  formatPhp,
  getRecommendedPackages,
  VENUE_ONLY_CART_ELECTRICITY_FEE,
} from './packageRecommendations';

import ZionDatePicker from '@/components/client/ZionDatePicker';
import ZionSelectPopover from '@/components/client/ZionSelectPopover';
import { BRAND } from '@/config/brand';
import { findOfficialPackageByName, isPeakSeasonMonth } from '@/config/official-packages';
import { getPaymentChannelById } from '@/config/payment-channels';
import {
  clearConciergeBookingPrefill,
  CONCIERGE_BOOKING_PREFILL_EVENT,
  CONCIERGE_BOOKING_PREFILL_KEY,
  extractBookingPrefillFromContext,
  parsePhoneIntoBookingFields,
  readConciergeBookingPrefill,
  type ConciergeBookingPrefill,
} from '@/lib/chatbot/booking-prefill';
import { DEFAULT_SITE_VISIT_TOUR_LABEL } from '@/lib/chatbot/direct-booking-flow';
import type { ChatReply } from '@/lib/chatbot/types';

type JourneyMode = 'booking' | 'ocular' | 'inquiry';
type JourneyPhase = 'journey' | 'loading' | 'suggestions' | 'downpayment' | 'summary';
type StepNumber = 1 | 2 | 3 | 4 | 5;

const INITIAL_DOWNPAYMENT: DownpaymentDetails = {
  method: 'GCash',
  paymentMode: 'qr',
  senderName: '',
  referenceNumber: '',
  receiptFileName: '',
  receiptMimeType: '',
  receiptByteSize: 0,
  receiptPreviewUrl: '',
  receiptFile: null,
  agreedToTerms: false,
};

interface JourneyStepMeta {
  readonly step: StepNumber;
  readonly code: string;
  readonly title: string;
  readonly shortTitle: string;
  readonly subtitle: string;
}

const JOURNEY_STEPS: readonly JourneyStepMeta[] = [
  {
    step: 1,
    code: 'Step 1',
    title: 'What are we Celebrating?',
    shortTitle: 'Celebration',
    subtitle: 'Choose the occasion you are hosting at Zion Events Place.',
  },
  {
    step: 2,
    code: 'Step 2',
    title: 'Theme & Guest Scale',
    shortTitle: 'Theme & Guests',
    subtitle: 'Choose your preferred event theme and estimated guest count.',
  },
  {
    step: 3,
    code: 'Step 3',
    title: 'Date & Budget Range',
    shortTitle: 'Date & Budget',
    subtitle: 'Select your celebration date and target budget range.',
  },
  {
    step: 4,
    code: 'Step 4',
    title: 'Client Information',
    shortTitle: 'Client Details',
    subtitle: 'Complete your booking details to reserve your date.',
  },
  {
    step: 5,
    code: 'Step 5',
    title: 'Review & Complete Booking',
    shortTitle: 'Final Review',
    subtitle: 'Review your details before proceeding.',
  },
] as const;

const EVENT_TYPES = [
  {
    id: 'Wedding',
    label: 'Wedding',
    emoji: '💍',
    tagline: 'Ceremony & reception tailored for timeless vows',
    imageSrc: '/images/events/weddings/wedding1.webp',
    imageAlt: 'Romantic wedding ceremony at Zion Events Place',
  },
  {
    id: 'Debut',
    label: 'Debut',
    emoji: '👑',
    tagline: 'An unforgettable 18th milestone celebration',
    imageSrc: '/images/events/debuts-birthdays/debut1.webp',
    imageAlt: 'Elegant 18th birthday debut celebration at Zion Events Place',
  },
  {
    id: 'Birthday',
    label: 'Birthday',
    emoji: '🎂',
    tagline: 'Intimate dinners to lively milestone parties',
    imageSrc: '/images/events/debuts-birthdays/birthday1.webp',
    imageAlt: 'Festive birthday celebration setup at Zion Events Place',
  },
  {
    id: 'Christening',
    label: 'Christening',
    emoji: '🕊️',
    tagline: 'Warm daytime gatherings for family & loved ones',
    imageSrc: '/images/events/christenings/christening1.webp',
    imageAlt: 'Warm family christening reception at Zion Events Place',
  },
  {
    id: 'Christmas Party',
    label: 'Christmas Party',
    emoji: '🎄',
    tagline: 'Festive corporate nights & holiday reunions',
    imageSrc: '/images/events/holidays/christmas-party.webp',
    imageAlt: 'Holiday Christmas party celebration at Zion Events Place',
  },
  {
    id: 'Gender Reveal',
    label: 'Gender Reveal',
    emoji: '🎀',
    tagline: 'Scenic sunset reveals with curated styling',
    imageSrc: '/images/events/gender-reveals/gender-reveal.webp',
    imageAlt: 'Curated gender reveal celebration at Zion Events Place',
  },
  {
    id: 'Venue Only',
    label: 'Venue Only',
    emoji: '🏛️',
    tagline: 'Exclusive hall & garden space for your custom setup',
    imageSrc: '/images/venue/venue-view.webp',
    imageAlt: 'Exclusive Venue Only rental of Selah Hall and The Garden at Zion Events Place',
  },
] as const;

interface EventThemeChoice {
  readonly id: string;
  readonly label: string;
  readonly microTagline: string;
  readonly description: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

const EVENT_THEMES: readonly EventThemeChoice[] = [
  {
    id: 'Modern',
    label: 'Modern',
    microTagline: 'Sleek lines, minimalist edge',
    description:
      'Crisp architectural lines, balanced ambient lighting, and minimalist styling crafted for a sleek contemporary celebration.',
    imageSrc: '/images/events/weddings/minimalist-luxury-ceremony-backdrop.webp',
    imageAlt: 'Modern minimalist celebration backdrop at Zion Events Place',
  },
  {
    id: 'Classic',
    label: 'Classic',
    microTagline: 'Timeless polish, refined grace',
    description:
      'Graceful symmetry, soft neutral drapery, and refined floral centerpieces that lend enduring elegance to formal gatherings.',
    imageSrc: '/images/about/about-story-2.webp',
    imageAlt: 'Classic formal reception hall setup at Zion Events Place',
  },
  {
    id: 'Enchanted',
    label: 'Enchanted',
    microTagline: 'Warm glow, whimsical florals',
    description:
      'Cascading fairy lights, lush garden greenery, and warm candlelit accents that transform the space into a romantic retreat.',
    imageSrc: '/images/events/weddings/wedding8.webp',
    imageAlt: 'Enchanted evening celebration beneath warm fairy lights at Zion Events Place',
  },
  {
    id: 'Glamorous',
    label: 'Glamorous',
    microTagline: 'Bold luxury, radiant grandeur',
    description:
      'Dramatic evening spotlights, shimmering metallic accents, and opulent centerpiece styling tailored for a show-stopping affair.',
    imageSrc: '/images/events/weddings/gorgeous-wedding-decor.webp',
    imageAlt: 'Glamorous luxury floral and spotlight reception decor at Zion Events Place',
  },
] as const;

const GUEST_PRESETS = [30, 50, 70, 100, 120, 150] as const;

interface BudgetRangeOption {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
}

const WEDDING_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱170,000 – ₱220,000',
    label: '₱170,000 – ₱220,000',
    detail: 'Intimate Wedding (₱170k Mon–Thu) & Zion Classic (₱175k–₱199k)',
  },
  {
    id: '₱220,000 – ₱320,000',
    label: '₱220,000 – ₱320,000',
    detail: 'Zion Premium with Selah Hall, LED Wall & Photo/Video (₱275k–₱299k)',
  },
  {
    id: '₱320,000 – ₱420,000',
    label: '₱320,000 – ₱420,000',
    detail: 'Zion Ultimate all-in with Glam Team, Prenup & Fireworks (₱360k–₱385k)',
  },
  {
    id: '₱420,000+',
    label: '₱420,000+',
    detail: 'Zion Ultimate with 120+ guests or bespoke upgrades',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const DEBUT_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱165,000 – ₱210,000',
    label: '₱165,000 – ₱210,000',
    detail: 'Zion Essential Debut (₱165k for 50 pax · ₱189k for 100 pax)',
  },
  {
    id: '₱210,000 – ₱300,000',
    label: '₱210,000 – ₱300,000',
    detail: 'Zion Premium Hassle-Free (₱250k for 50 pax · ₱289k for 100 pax)',
  },
  {
    id: '₱300,000+',
    label: '₱300,000+',
    detail: 'Premium Debut with 120+ guests & bespoke styling',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const BIRTHDAY_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱155,000 – ₱190,000',
    label: '₱155,000 – ₱190,000',
    detail: 'Zion Essential — The Elegant Celebration (₱155k–₱179k)',
  },
  {
    id: '₱190,000 – ₱280,000',
    label: '₱190,000 – ₱280,000',
    detail: 'Zion Prestige — The Ultimate Milestone (₱240k–₱269k)',
  },
  {
    id: '₱280,000+',
    label: '₱280,000+',
    detail: 'Milestone Gala with 120+ guests & luxury upgrades',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const GENDER_REVEAL_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱58,000 – ₱95,000',
    label: '₱58,000 – ₱95,000',
    detail: 'Classic (30–70 pax) or Premium Gender Reveal (30 pax)',
  },
  {
    id: '₱95,000 – ₱135,000',
    label: '₱95,000 – ₱135,000',
    detail: 'Classic (70–120 pax) or Premium Gender Reveal (50–70 pax)',
  },
  {
    id: '₱135,000 – ₱185,000',
    label: '₱135,000 – ₱185,000',
    detail: 'Premium (100–120 pax) or Zion Essential Selah Hall',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const CHRISTENING_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱68,000 – ₱95,000',
    label: '₱68,000 – ₱95,000',
    detail: 'Christening Package (50 pax ₱68k · 70 pax ₱86k · 100 pax ₱95k)',
  },
  {
    id: '₱95,000 – ₱140,000',
    label: '₱95,000 – ₱140,000',
    detail: 'Christening Package for 100–150 guests (₱95k–₱140k)',
  },
  {
    id: '₱140,000 – ₱185,000',
    label: '₱140,000 – ₱185,000',
    detail: 'Zion Essential — The Elegant Celebration (Selah Hall + LED Wall)',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

const CHRISTMAS_BUDGET_RANGES: readonly BudgetRangeOption[] = [
  {
    id: '₱120,000 – ₱155,000',
    label: '₱120,000 – ₱155,000',
    detail: 'Starry Night All-Inclusive 100 pax (₱135k; +₱900/excess)',
  },
  {
    id: '₱155,000 – ₱210,000',
    label: '₱155,000 – ₱210,000',
    detail: 'Starry Night for 125–180 pax (+₱900/excess head)',
  },
  {
    id: '₱210,000 – ₱280,000',
    label: '₱210,000 – ₱280,000',
    detail: 'Zion Prestige Corporate Gala & Appreciation Night (₱240k–₱269k)',
  },
  {
    id: 'Flexible / Open to Proposal',
    label: 'Flexible / Open to Proposal',
    detail: 'Tailored around your celebration priorities',
  },
] as const;

function getBudgetRangesForEvent(eventType: string): readonly BudgetRangeOption[] {
  if (eventType === 'Debut') return DEBUT_BUDGET_RANGES;
  if (eventType === 'Birthday') return BIRTHDAY_BUDGET_RANGES;
  if (eventType === 'Gender Reveal') return GENDER_REVEAL_BUDGET_RANGES;
  if (eventType === 'Christening') return CHRISTENING_BUDGET_RANGES;
  if (eventType === 'Christmas Party') return CHRISTMAS_BUDGET_RANGES;
  return WEDDING_BUDGET_RANGES;
}

const CURATED_ADDONS = [
  'LED Wall & Ambient Lighting',
  'Full-Course Catering & Grazing',
  'Photo & Video Coverage',
  'Event Styling & Florals',
  'Acoustic / Live Entertainment',
  'Poolside Cocktail Hour',
] as const;

const VENUE_ONLY_CART_ADDON = 'Outside Food / Mobile Cart Electricity (₱1,500/cart)';

const VENUE_ONLY_CURATED_ADDONS = [
  VENUE_ONLY_CART_ADDON,
  'Outside Accredited Catering Setup (Waived Corkage)',
  'Outside Lights & Sounds Setup (Waived Corkage)',
  'Extended Air-Conditioning Hours (Ingress / Egress)',
  'Skyline Garden Cocktail Standing Tables Setup',
  'Extra Wooden Tables & Tiffany Chairs (100+ pax)',
] as const;

const VENUE_ONLY_PDF_INCLUSIONS = [
  'Exclusive rental of Selah Hall & The Garden (4 hrs ingress no AC · 4 hrs AC program · 2 hrs egress no AC)',
  'Spacious Skyline Garden cocktail area with standing tables + rectangular wooden tables & cushioned Tiffany chairs for 100 pax',
  'Complimentary Suite Room & Swimming Pool access (8:00 AM–10:00 PM), 45-car parking with attendant & back-up generator',
  'Housekeeping & security personnel + waived corkage for outside catering and lights & sounds',
] as const;

const LOADING_MESSAGES = [
  'Evaluating your selected theme, guest count & budget…',
  'Ranking best-match & best-value official Zion packages…',
  'Preparing your tailored Zion recommendations…',
] as const;

const VENUE_ONLY_LOADING_MESSAGES = [
  'Confirming your exclusive date availability…',
  'Applying Zion’s fixed Venue Only seasonal rate…',
  'Preparing your 50% Venue Only reservation downpayment…',
] as const;

interface JourneyFormState {
  eventType: string;
  eventTheme: string;
  packageTier: string;
  guestCount: number;
  eventDate: string;
  budgetRange: string;
  addOns: string[];
  venueCartCount: number;
  fullName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  facebookAccount: string;
  notes: string;
}

type Step4Field = 'fullName' | 'email' | 'phoneNumber' | 'facebookAccount';

const INITIAL_TOUCHED_STEP4: Record<Step4Field, boolean> = {
  fullName: false,
  email: false,
  phoneNumber: false,
  facebookAccount: false,
};

const INITIAL_FORM_STATE: JourneyFormState = {
  eventType: '',
  eventTheme: '',
  packageTier: '',
  guestCount: 80,
  eventDate: '',
  budgetRange: '',
  addOns: [],
  venueCartCount: 0,
  fullName: '',
  email: '',
  countryCode: '+63',
  phoneNumber: '',
  facebookAccount: '',
  notes: '',
};

function createInitialOcularFormState(base?: Partial<JourneyFormState>): OcularVisitFormState {
  const manila = getManilaNowInfo();
  return {
    visitTiming: 'today',
    visitDate: manila.todayIso,
    timeSlot: '',
    fullName: base?.fullName ?? '',
    email: base?.email ?? '',
    countryCode: base?.countryCode ?? '+63',
    phoneNumber: base?.phoneNumber ?? '',
    facebookAccount: base?.facebookAccount ?? '',
    notes: '',
    visitorPhotoFile: null,
    visitorPhotoName: '',
    visitorPhotoByteSize: 0,
    visitorPhotoPreviewUrl: '',
  };
}

function createInitialInquiryFlowState(base?: Partial<JourneyFormState>): InquiryFlowFormState {
  return {
    fullName: base?.fullName ?? '',
    email: base?.email ?? '',
    countryCode: base?.countryCode ?? '+63',
    phoneNumber: base?.phoneNumber ?? '',
    facebookAccount: base?.facebookAccount ?? '',
    eventType: base?.eventType ?? '',
    packageName: base?.packageTier ?? '',
    guestCount: base?.guestCount ?? 80,
    eventDate: base?.eventDate ?? '',
    notes: '',
  };
}

function normalizeBookingEventParam(raw: string | null): string {
  if (!raw) return '';
  const v = raw.trim().toLowerCase();
  if (v.includes('venue only') || v.includes('venue rental')) return 'Venue Only';
  if (v.includes('wedding') || v.includes('kasal')) return 'Wedding';
  if (v.includes('debut') || v.includes('18th')) return 'Debut';
  if (v.includes('birthday')) return 'Birthday';
  if (v.includes('christening') || v.includes('baptism')) return 'Christening';
  if (v.includes('christmas') || v.includes('corporate') || v.includes('holiday'))
    return 'Christmas Party';
  if (v.includes('gender')) return 'Gender Reveal';
  return '';
}

function normalizeBookingDateParam(raw: string | null | undefined, todayIso: string): string {
  if (!raw) return '';
  const candidate = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return '';
  return candidate >= todayIso ? candidate : '';
}

function buildInitialBookingFormState(
  searchParams: ReturnType<typeof useSearchParams>,
): JourneyFormState {
  const todayIso = getTodayIso();
  const mappedEvent = normalizeBookingEventParam(searchParams.get('eventType'));
  const rawPackage = searchParams.get('packageTier');
  const matchedPkg = rawPackage ? findOfficialPackageByName(rawPackage, mappedEvent) : undefined;
  const mappedPackage = matchedPkg?.shortName ?? '';
  const parsedGuests = Number(searchParams.get('guestCount'));
  const guestCount =
    Number.isFinite(parsedGuests) && parsedGuests >= 10 && parsedGuests <= 500
      ? parsedGuests
      : INITIAL_FORM_STATE.guestCount;
  const fullName = (searchParams.get('fullName') ?? '').trim().slice(0, 100);
  const email = (searchParams.get('email') ?? '').trim().toLowerCase().slice(0, 254);
  const rawPhone = (searchParams.get('phone') ?? '').trim();
  const parsedPhone = rawPhone
    ? parsePhoneIntoBookingFields(rawPhone)
    : { countryCode: INITIAL_FORM_STATE.countryCode, phoneNumber: '' };
  const formattedPhone = parsedPhone.phoneNumber
    ? formatPhoneForCountry(parsedPhone.countryCode, parsedPhone.phoneNumber)
    : '';
  const eventDate = normalizeBookingDateParam(searchParams.get('eventDate'), todayIso);

  return {
    ...INITIAL_FORM_STATE,
    eventType: mappedEvent,
    packageTier: mappedPackage || (mappedEvent === 'Venue Only' ? 'Venue Only' : ''),
    guestCount,
    eventDate,
    fullName,
    email,
    countryCode: parsedPhone.countryCode,
    phoneNumber: formattedPhone,
  };
}

function mergeConciergePrefillIntoForm(
  prev: JourneyFormState,
  prefill: ConciergeBookingPrefill,
  todayIso: string,
): { next: JourneyFormState; changed: boolean } {
  const mappedEvent = !prev.eventType ? normalizeBookingEventParam(prefill.eventType ?? null) : '';
  const resolvedEvent = prev.eventType || mappedEvent;
  const matchedPkg =
    !prev.packageTier && prefill.packageTier
      ? findOfficialPackageByName(prefill.packageTier, resolvedEvent)
      : undefined;
  const mappedPackage =
    !prev.packageTier &&
    (matchedPkg?.shortName || (mappedEvent === 'Venue Only' ? 'Venue Only' : ''))
      ? matchedPkg?.shortName || 'Venue Only'
      : '';
  const mappedGuests =
    prev.guestCount === INITIAL_FORM_STATE.guestCount &&
    typeof prefill.guestCount === 'number' &&
    prefill.guestCount >= 10 &&
    prefill.guestCount <= 500
      ? prefill.guestCount
      : prev.guestCount;
  const mappedDate = !prev.eventDate ? normalizeBookingDateParam(prefill.eventDate, todayIso) : '';
  const mappedName =
    !prev.fullName.trim() && prefill.fullName ? prefill.fullName.trim().slice(0, 100) : '';
  const mappedEmail =
    !prev.email.trim() && prefill.email ? prefill.email.trim().toLowerCase().slice(0, 254) : '';
  const parsedPhone =
    !prev.phoneNumber.trim() && prefill.phone ? parsePhoneIntoBookingFields(prefill.phone) : null;
  const mappedPhone = parsedPhone?.phoneNumber
    ? formatPhoneForCountry(parsedPhone.countryCode, parsedPhone.phoneNumber)
    : '';

  const changed = Boolean(
    mappedEvent ||
    mappedPackage ||
    mappedGuests !== prev.guestCount ||
    mappedDate ||
    mappedName ||
    mappedEmail ||
    mappedPhone,
  );
  if (!changed) return { next: prev, changed: false };

  return {
    changed: true,
    next: {
      ...prev,
      ...(mappedEvent ? { eventType: mappedEvent } : {}),
      ...(mappedPackage ? { packageTier: mappedPackage } : {}),
      guestCount: mappedGuests,
      ...(mappedDate ? { eventDate: mappedDate } : {}),
      ...(mappedName ? { fullName: mappedName } : {}),
      ...(mappedEmail ? { email: mappedEmail } : {}),
      ...(mappedPhone && parsedPhone
        ? { countryCode: parsedPhone.countryCode, phoneNumber: mappedPhone }
        : {}),
    },
  };
}

export default function BookingJourneyClient() {
  const searchParams = useSearchParams();
  const [journeyMode, setJourneyMode] = useState<JourneyMode>(() => {
    const rawMode = (searchParams.get('mode') ?? '').trim().toLowerCase();
    if (rawMode === 'ocular' || rawMode === 'visit' || rawMode === 'site_visit') return 'ocular';
    if (rawMode === 'inquiry' || rawMode === 'inquiries') return 'inquiry';
    return 'booking';
  });
  const [phase, setPhase] = useState<JourneyPhase>('journey');
  const [currentStep, setCurrentStep] = useState<StepNumber>(1);
  const [form, setForm] = useState<JourneyFormState>(() =>
    buildInitialBookingFormState(searchParams),
  );
  const [highestUnlocked, setHighestUnlocked] = useState<StepNumber>(() =>
    normalizeBookingEventParam(searchParams.get('eventType')) ? 2 : 1,
  );
  const [conciergePrefillNotice, setConciergePrefillNotice] = useState<{
    ticketNumber?: string;
  } | null>(() =>
    searchParams.get('fromConcierge') === '1'
      ? { ticketNumber: searchParams.get('ticket')?.trim() || undefined }
      : null,
  );
  const [touchedStep4, setTouchedStep4] =
    useState<Record<Step4Field, boolean>>(INITIAL_TOUCHED_STEP4);
  const [editingReviewStep, setEditingReviewStep] = useState<1 | 2 | 3 | 4 | null>(null);
  const [stepError, setStepError] = useState<string>('');
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const [bookingRef, setBookingRef] = useState<string>('');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [downpayment, setDownpayment] = useState<DownpaymentDetails>(INITIAL_DOWNPAYMENT);

  const [isSendingInquiry, setIsSendingInquiry] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [bookingEmailDelivery, setBookingEmailDelivery] = useState<{
    emailSent: boolean;
    emailQueued: boolean;
  }>({ emailSent: false, emailQueued: false });

  // Dedicated Ocular Visit mode state
  const [ocularPhase, setOcularPhase] = useState<'journey' | 'summary'>('journey');
  const [ocularStep, setOcularStep] = useState<1 | 2 | 3>(1);
  const [ocularHighestUnlocked, setOcularHighestUnlocked] = useState<1 | 2 | 3>(1);
  const [ocularForm, setOcularForm] = useState<OcularVisitFormState>(() =>
    createInitialOcularFormState(buildInitialBookingFormState(searchParams)),
  );
  const [ocularError, setOcularError] = useState('');
  const [isSubmittingOcular, setIsSubmittingOcular] = useState(false);
  const [ocularResult, setOcularResult] = useState<OcularVisitSubmissionResult | null>(null);

  // Dedicated Event Inquiries mode state (mirrors Zeni's 5-step flow)
  const [inquiryPhase, setInquiryPhase] = useState<'journey' | 'summary'>('journey');
  const [inquiryStep, setInquiryStep] = useState<StepNumber>(1);
  const [inquiryHighestUnlocked, setInquiryHighestUnlocked] = useState<StepNumber>(1);
  const [inquiryFlowForm, setInquiryFlowForm] = useState<InquiryFlowFormState>(() =>
    createInitialInquiryFlowState(buildInitialBookingFormState(searchParams)),
  );
  const [inquiryFlowError, setInquiryFlowError] = useState('');
  const [isSubmittingInquiryFlow, setIsSubmittingInquiryFlow] = useState(false);
  const [inquiryFlowResult, setInquiryFlowResult] = useState<InquirySubmissionResult | null>(null);

  const stageTopRef = useRef<HTMLDivElement>(null);
  const todayIso = useMemo(() => getTodayIso(), []);
  const applyConciergePrefill = useCallback(
    (prefill: ConciergeBookingPrefill | null) => {
      if (!prefill) return;
      setForm((prev) => {
        const merged = mergeConciergePrefillIntoForm(prev, prefill, todayIso);
        if (merged.changed) {
          if (merged.next.eventType) {
            setHighestUnlocked((current) => (current < 2 ? 2 : current));
          }
          setConciergePrefillNotice({ ticketNumber: prefill.ticketNumber });
          return merged.next;
        }
        return prev;
      });
    },
    [todayIso],
  );

  // Automatically hydrate client primary details captured by Zeni (works even when n8n is down)
  // from both local browser sync and the encrypted PostgreSQL chatbot session.
  useEffect(() => {
    let cancelled = false;
    const localDraft = readConciergeBookingPrefill();
    if (localDraft) {
      queueMicrotask(() => {
        if (!cancelled) applyConciergePrefill(localDraft);
      });
    }
    void fetch('/api/client/chatbot', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { reply?: ChatReply | null } | null) => {
        if (cancelled || !payload?.reply?.context) return;
        const fromSession = extractBookingPrefillFromContext(payload.reply.context);
        if (fromSession) {
          applyConciergePrefill(fromSession);
        }
      })
      .catch(() => {
        // Ignore silent background session check errors cleanly.
      });

    const handlePrefillEvent = (event: Event) => {
      const detail = (event as CustomEvent<ConciergeBookingPrefill | null>).detail;
      if (detail) {
        applyConciergePrefill(detail);
      }
    };
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== CONCIERGE_BOOKING_PREFILL_KEY) return;
      const refreshed = readConciergeBookingPrefill();
      if (refreshed) {
        applyConciergePrefill(refreshed);
      }
    };

    window.addEventListener(CONCIERGE_BOOKING_PREFILL_EVENT, handlePrefillEvent);
    window.addEventListener('storage', handleStorageEvent);
    return () => {
      cancelled = true;
      window.removeEventListener(CONCIERGE_BOOKING_PREFILL_EVENT, handlePrefillEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [applyConciergePrefill]);
  const getDateStatus = useCallback((iso: string) => resolveScheduleStatus(iso), []);
  const selectedDateStatus = useMemo(
    () => (form.eventDate ? resolveScheduleStatus(form.eventDate) : null),
    [form.eventDate],
  );
  const activeBudgetRanges = useMemo(
    () => getBudgetRangesForEvent(form.eventType),
    [form.eventType],
  );
  const isVenueOnlySelected = form.eventType === 'Venue Only';
  const isVenueOnlyPeakDate = useMemo(
    () => isVenueOnlySelected && isPeakSeasonMonth(form.eventDate, [2, 6, 12]),
    [isVenueOnlySelected, form.eventDate],
  );
  const venueOnlyQuote = useMemo(
    () => buildVenueOnlyQuote(form.guestCount, form.eventDate, form.venueCartCount),
    [form.guestCount, form.eventDate, form.venueCartCount],
  );
  const venueOnlyRateLabel = useMemo(() => {
    if (!form.eventDate) {
      return 'Fixed ₱99,000 Non-Peak · ₱115,000 Peak (Feb, Jun, Dec)';
    }
    return isVenueOnlyPeakDate
      ? 'Peak Season Fixed Rate — ₱115,000 (Feb, Jun, Dec)'
      : 'Non-Peak Fixed Rate — ₱99,000';
  }, [form.eventDate, isVenueOnlyPeakDate]);
  const isIntimateWeekendConflict = useMemo(() => {
    if (form.packageTier !== 'Intimate Wedding' || !/^\d{4}-\d{2}-\d{2}$/.test(form.eventDate)) {
      return false;
    }
    const [y, m, d] = form.eventDate.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    return weekday === 0 || weekday === 5 || weekday === 6;
  }, [form.packageTier, form.eventDate]);
  const recommendations = useMemo(
    () =>
      getRecommendedPackages({
        eventType: form.eventType,
        eventTheme: form.eventTheme,
        packageTier: form.packageTier,
        guestCount: form.guestCount,
        budgetRange: form.budgetRange,
        addOns: form.addOns,
        eventDate: form.eventDate,
        venueCartCount: form.venueCartCount,
      }),
    [
      form.eventType,
      form.eventTheme,
      form.packageTier,
      form.guestCount,
      form.budgetRange,
      form.addOns,
      form.eventDate,
      form.venueCartCount,
    ],
  );
  const selectedRecommendation = useMemo(() => {
    if (isVenueOnlySelected) {
      return venueOnlyQuote;
    }
    return (
      recommendations.find((item) => item.pkg.id === selectedPackageId) ??
      recommendations[0] ??
      null
    );
  }, [isVenueOnlySelected, venueOnlyQuote, recommendations, selectedPackageId]);

  const handleSelectEventType = (eventId: string) => {
    const switchingToVenueOnly = eventId === 'Venue Only';
    const allowedBudgets = getBudgetRangesForEvent(eventId);
    const allowedAddOns: readonly string[] = switchingToVenueOnly
      ? VENUE_ONLY_CURATED_ADDONS
      : CURATED_ADDONS;

    setForm((prev) => {
      const nextAddOns = prev.addOns.filter((item) => allowedAddOns.includes(item));
      return {
        ...prev,
        eventType: eventId,
        eventTheme: switchingToVenueOnly ? '' : prev.eventTheme,
        packageTier: switchingToVenueOnly
          ? 'Venue Only'
          : prev.packageTier === 'Venue Only'
            ? ''
            : prev.packageTier,
        budgetRange: switchingToVenueOnly
          ? ''
          : allowedBudgets.some((item) => item.id === prev.budgetRange)
            ? prev.budgetRange
            : '',
        addOns: nextAddOns,
        venueCartCount:
          switchingToVenueOnly && nextAddOns.includes(VENUE_ONLY_CART_ADDON)
            ? Math.max(1, prev.venueCartCount)
            : 0,
      };
    });
    setStepError('');
  };

  const currentMeta = useMemo(() => {
    const base = JOURNEY_STEPS[currentStep - 1];
    if (!isVenueOnlySelected) return base;
    if (currentStep === 2) {
      return {
        ...base,
        title: 'Guest Scale & Venue Capacity',
        shortTitle: 'Guest Scale',
        subtitle:
          'Set your expected headcount for Selah Hall & The Garden—the fixed rate covers up to 100 pax (+₱100/head excess).',
      };
    }
    if (currentStep === 3) {
      return {
        ...base,
        title: 'Date, Fixed Rate & Venue Add-Ons',
        shortTitle: 'Date & Fixed Rate',
        subtitle:
          'Pick your exclusive date to apply Zion’s fixed Non-Peak (₱99,000) or Peak Season (₱115,000) rate and optional venue add-ons.',
      };
    }
    if (currentStep === 5) {
      return {
        ...base,
        subtitle:
          'Verify your Venue Only details before proceeding directly to your 50% date-lock downpayment.',
      };
    }
    return base;
  }, [currentStep, isVenueOnlySelected]);

  const progressPercent = useMemo(() => {
    if (phase !== 'journey') return 100;
    return Math.round(((currentStep - 1) / (JOURNEY_STEPS.length - 1)) * 100);
  }, [phase, currentStep]);

  const receiptPreviewUrlRef = useRef('');
  useEffect(() => {
    receiptPreviewUrlRef.current = downpayment.receiptPreviewUrl;
  }, [downpayment.receiptPreviewUrl]);

  const visitorPhotoPreviewUrlRef = useRef('');
  useEffect(() => {
    visitorPhotoPreviewUrlRef.current = ocularForm.visitorPhotoPreviewUrl;
  }, [ocularForm.visitorPhotoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (receiptPreviewUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreviewUrlRef.current);
      }
      if (visitorPhotoPreviewUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(visitorPhotoPreviewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (phase !== 'loading') {
      return;
    }

    const stepOneTimer = window.setTimeout(() => setLoadingStepIndex(1), 550);
    const stepTwoTimer = window.setTimeout(() => setLoadingStepIndex(2), 1100);
    const finishTimer = window.setTimeout(() => {
      setDownpayment((prev) => ({
        ...prev,
        senderName: prev.senderName.trim() ? prev.senderName : form.fullName.trim(),
      }));
      if (isVenueOnlySelected) {
        setSelectedPackageId(venueOnlyQuote.pkg.id);
        setPhase('downpayment');
      } else {
        setSelectedPackageId(recommendations[0]?.pkg.id ?? '');
        setPhase('suggestions');
      }
    }, 1650);

    return () => {
      window.clearTimeout(stepOneTimer);
      window.clearTimeout(stepTwoTimer);
      window.clearTimeout(finishTimer);
    };
  }, [phase, isVenueOnlySelected, venueOnlyQuote.pkg.id, recommendations, form.fullName]);

  const scrollToTopOfJourney = () => {
    stageTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const step4FieldErrors = useMemo(
    () => ({
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      phoneNumber: validatePhone(form.countryCode, form.phoneNumber),
      facebookAccount: validateFacebookAccount(form.facebookAccount),
    }),
    [form.fullName, form.email, form.countryCode, form.phoneNumber, form.facebookAccount],
  );

  const validateStep = (step: StepNumber): string => {
    if (step === 1 && !form.eventType) {
      return 'Please choose what you are celebrating to proceed to Step 2.';
    }
    if (step === 2) {
      if (!isVenueOnlySelected && !form.eventTheme) {
        return 'Please select an event theme to continue.';
      }
      if (!Number.isFinite(form.guestCount) || form.guestCount < 1) {
        return 'Please enter a valid estimated guest count.';
      }
    }
    if (step === 3) {
      if (!form.eventDate) return 'Please pick an available celebration date.';
      const status = resolveScheduleStatus(form.eventDate);
      if (status === 'booked' || status === 'unavailable') {
        return 'That date is no longer open. Please choose an available date.';
      }
      if (!isVenueOnlySelected && !form.budgetRange) {
        return 'Please select a budget range to proceed to Step 4.';
      }
    }
    if (step === 4) {
      if (step4FieldErrors.fullName) return step4FieldErrors.fullName;
      if (step4FieldErrors.email) return step4FieldErrors.email;
      if (step4FieldErrors.phoneNumber) return step4FieldErrors.phoneNumber;
      if (step4FieldErrors.facebookAccount) return step4FieldErrors.facebookAccount;
    }
    if (step === 5) {
      for (const s of [1, 2, 3, 4] as const) {
        const sectionError = validateStep(s);
        if (sectionError) return sectionError;
      }
    }
    return '';
  };

  const handleToggleReviewEdit = (section: 1 | 2 | 3 | 4) => {
    if (editingReviewStep === section) {
      const error = validateStep(section);
      if (error) {
        if (section === 4) {
          setTouchedStep4({
            fullName: true,
            email: true,
            phoneNumber: true,
            facebookAccount: true,
          });
        }
        setStepError(error);
        return;
      }
      setStepError('');
      setEditingReviewStep(null);
      return;
    }

    if (editingReviewStep !== null) {
      const prevError = validateStep(editingReviewStep);
      if (prevError) {
        if (editingReviewStep === 4) {
          setTouchedStep4({
            fullName: true,
            email: true,
            phoneNumber: true,
            facebookAccount: true,
          });
        }
        setStepError(prevError);
        return;
      }
    }

    setStepError('');
    setEditingReviewStep(section);
  };

  const handleNextStep = () => {
    if (currentStep === 5) {
      for (const section of [1, 2, 3, 4] as const) {
        const sectionError = validateStep(section);
        if (sectionError) {
          if (section === 4) {
            setTouchedStep4({
              fullName: true,
              email: true,
              phoneNumber: true,
              facebookAccount: true,
            });
          }
          setEditingReviewStep(section);
          setStepError(sectionError);
          return;
        }
      }
    } else {
      const error = validateStep(currentStep);
      if (error) {
        if (currentStep === 4) {
          setTouchedStep4({
            fullName: true,
            email: true,
            phoneNumber: true,
            facebookAccount: true,
          });
        }
        setStepError(error);
        return;
      }
    }

    setStepError('');
    if (currentStep < 5) {
      const next = (currentStep + 1) as StepNumber;
      setCurrentStep(next);
      setHighestUnlocked((prev) => (next > prev ? next : prev));
      scrollToTopOfJourney();
    } else {
      setEditingReviewStep(null);
      setInquiryFeedback(null);
      setLoadingStepIndex(0);
      setPhase('loading');
      scrollToTopOfJourney();
    }
  };

  const handlePrevStep = () => {
    setStepError('');
    setEditingReviewStep(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as StepNumber);
      scrollToTopOfJourney();
    }
  };

  const jumpToStep = (target: StepNumber) => {
    if (target <= highestUnlocked && phase === 'journey') {
      setStepError('');
      setEditingReviewStep(null);
      setCurrentStep(target);
      scrollToTopOfJourney();
    }
  };

  const toggleAddOn = (addon: string) => {
    setForm((prev) => {
      const exists = prev.addOns.includes(addon);
      const nextAddOns = exists
        ? prev.addOns.filter((item) => item !== addon)
        : [...prev.addOns, addon];
      const nextCartCount =
        addon === VENUE_ONLY_CART_ADDON
          ? exists
            ? 0
            : Math.max(1, prev.venueCartCount)
          : prev.venueCartCount;
      return {
        ...prev,
        addOns: nextAddOns,
        venueCartCount: nextCartCount,
      };
    });
  };

  const adjustVenueCartCount = (delta: number) => {
    setForm((prev) => ({
      ...prev,
      venueCartCount: Math.max(1, Math.min(10, (prev.venueCartCount || 1) + delta)),
    }));
  };

  const adjustGuestCount = (delta: number) => {
    setForm((prev) => ({
      ...prev,
      guestCount: Math.max(1, Math.min(500, (prev.guestCount || 0) + delta)),
    }));
    setStepError('');
  };

  const handleResetJourney = () => {
    clearConciergeBookingPrefill();
    setConciergePrefillNotice(null);
    setForm(INITIAL_FORM_STATE);
    setTouchedStep4(INITIAL_TOUCHED_STEP4);
    setEditingReviewStep(null);
    setSelectedPackageId('');
    setDownpayment((prev) => {
      if (prev.receiptPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.receiptPreviewUrl);
      }
      return INITIAL_DOWNPAYMENT;
    });
    setCurrentStep(1);
    setHighestUnlocked(1);
    setStepError('');
    setInquiryFeedback(null);
    setBookingEmailDelivery({ emailSent: false, emailQueued: false });
    setBookingRef('');
    setPhase('journey');
    scrollToTopOfJourney();
  };

  const getSharedPrimaryContact = () => {
    if (journeyMode === 'ocular') {
      return {
        fullName: ocularForm.fullName,
        email: ocularForm.email,
        countryCode: ocularForm.countryCode,
        phoneNumber: ocularForm.phoneNumber,
        facebookAccount: ocularForm.facebookAccount,
      };
    }
    if (journeyMode === 'inquiry') {
      return {
        fullName: inquiryFlowForm.fullName,
        email: inquiryFlowForm.email,
        countryCode: inquiryFlowForm.countryCode,
        phoneNumber: inquiryFlowForm.phoneNumber,
        facebookAccount: inquiryFlowForm.facebookAccount,
      };
    }
    return {
      fullName: form.fullName,
      email: form.email,
      countryCode: form.countryCode,
      phoneNumber: form.phoneNumber,
      facebookAccount: form.facebookAccount,
    };
  };

  const handleSwitchJourneyMode = (targetMode: JourneyMode) => {
    if (targetMode === journeyMode) return;
    const shared = getSharedPrimaryContact();

    if (targetMode === 'ocular') {
      setOcularForm((prev) => ({
        ...prev,
        fullName: prev.fullName.trim() ? prev.fullName : shared.fullName,
        email: prev.email.trim() ? prev.email : shared.email,
        countryCode: prev.phoneNumber.trim() ? prev.countryCode : shared.countryCode,
        phoneNumber: prev.phoneNumber.trim() ? prev.phoneNumber : shared.phoneNumber,
        facebookAccount: prev.facebookAccount.trim()
          ? prev.facebookAccount
          : shared.facebookAccount,
      }));
      setOcularError('');
    } else if (targetMode === 'inquiry') {
      setInquiryFlowForm((prev) => ({
        ...prev,
        fullName: prev.fullName.trim() ? prev.fullName : shared.fullName,
        email: prev.email.trim() ? prev.email : shared.email,
        countryCode: prev.phoneNumber.trim() ? prev.countryCode : shared.countryCode,
        phoneNumber: prev.phoneNumber.trim() ? prev.phoneNumber : shared.phoneNumber,
        facebookAccount: prev.facebookAccount.trim()
          ? prev.facebookAccount
          : shared.facebookAccount,
        eventType: prev.eventType || form.eventType,
        guestCount: prev.guestCount || form.guestCount,
        eventDate: prev.eventDate || form.eventDate,
      }));
      setInquiryFlowError('');
    } else {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName.trim() ? prev.fullName : shared.fullName,
        email: prev.email.trim() ? prev.email : shared.email,
        countryCode: prev.phoneNumber.trim() ? prev.countryCode : shared.countryCode,
        phoneNumber: prev.phoneNumber.trim() ? prev.phoneNumber : shared.phoneNumber,
        facebookAccount: prev.facebookAccount.trim()
          ? prev.facebookAccount
          : shared.facebookAccount,
      }));
      setStepError('');
    }

    setJourneyMode(targetMode);
    scrollToTopOfJourney();
  };

  const handleSelectVisitorPhoto = (file: File | null, errorMessage?: string) => {
    setOcularForm((prev) => {
      if (prev.visitorPhotoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.visitorPhotoPreviewUrl);
      }
      if (!file) {
        return {
          ...prev,
          visitorPhotoFile: null,
          visitorPhotoName: '',
          visitorPhotoByteSize: 0,
          visitorPhotoPreviewUrl: '',
        };
      }
      return {
        ...prev,
        visitorPhotoFile: file,
        visitorPhotoName: file.name,
        visitorPhotoByteSize: file.size,
        visitorPhotoPreviewUrl: URL.createObjectURL(file),
      };
    });
    if (errorMessage) {
      setOcularError(errorMessage);
    } else {
      setOcularError('');
    }
  };

  const validateOcularStep = (stepToCheck: 1 | 2 | 3): string => {
    if (stepToCheck === 1) {
      const evalDate = evaluateOcularVisitDate(ocularForm.visitDate);
      if (!evalDate.ok) return evalDate.error ?? 'Please select a valid ocular visit date.';
      if (!ocularForm.timeSlot) return 'Please choose your preferred viewing time slot.';
      return '';
    }
    if (stepToCheck === 2) {
      return (
        validateFullName(ocularForm.fullName) ||
        validateEmail(ocularForm.email) ||
        validatePhone(ocularForm.countryCode, ocularForm.phoneNumber) ||
        validateFacebookAccount(ocularForm.facebookAccount)
      );
    }
    return validateOcularStep(1) || validateOcularStep(2);
  };

  const handleOcularNextStep = () => {
    const err = validateOcularStep(ocularStep);
    if (err) {
      setOcularError(err);
      return;
    }
    setOcularError('');
    if (ocularStep < 3) {
      const next = (ocularStep + 1) as 1 | 2 | 3;
      setOcularStep(next);
      setOcularHighestUnlocked((prev) => (next > prev ? next : prev));
      scrollToTopOfJourney();
    }
  };

  const handleOcularPrevStep = () => {
    setOcularError('');
    if (ocularStep > 1) {
      setOcularStep((prev) => (prev - 1) as 1 | 2 | 3);
      scrollToTopOfJourney();
    }
  };

  const handleSubmitOcularVisit = async () => {
    if (isSubmittingOcular) return;
    const err = validateOcularStep(3);
    if (err) {
      setOcularError(err);
      return;
    }

    setIsSubmittingOcular(true);
    setOcularError('');
    const visitRef = generateOcularVisitReference();
    const visitDateReadable = formatReadableDate(ocularForm.visitDate);

    const summaryLines = [
      `Ocular Visit Reference: ${visitRef}`,
      `Visit Date: ${visitDateReadable}`,
      `Preferred Time Slot: ${ocularForm.timeSlot}`,
      `Included Settings: ${DEFAULT_SITE_VISIT_TOUR_LABEL}`,
      `Facebook Account: ${ocularForm.facebookAccount.trim()}`,
      ocularForm.visitorPhotoName
        ? `Visitor Identification Photo: ${ocularForm.visitorPhotoName}`
        : 'Visitor Identification Photo: Not provided (Optional)',
      ocularForm.notes.trim() ? `Visitor Notes: ${ocularForm.notes.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const payloadForm = new FormData();
    payloadForm.set('sourcePage', 'booking_ocular_visit');
    payloadForm.set('bookingReference', visitRef);
    payloadForm.set('fullName', ocularForm.fullName.trim());
    payloadForm.set('email', ocularForm.email.trim());
    payloadForm.set('phone', `${ocularForm.countryCode} ${ocularForm.phoneNumber.trim()}`);
    payloadForm.set('facebookAccount', ocularForm.facebookAccount.trim());
    payloadForm.set('subject', `Ocular Visit Appointment (${visitRef})`);
    payloadForm.set('eventInterest', 'Ocular Visit');
    payloadForm.set('packageInterest', DEFAULT_SITE_VISIT_TOUR_LABEL);
    payloadForm.set('ocularVisitDate', ocularForm.visitDate);
    payloadForm.set('ocularVisitDateReadable', visitDateReadable);
    payloadForm.set('ocularVisitTimeSlot', ocularForm.timeSlot);
    payloadForm.set('preferredContactTime', ocularForm.timeSlot);
    payloadForm.set('clientNotes', ocularForm.notes.trim());
    payloadForm.set('message', summaryLines);
    if (ocularForm.visitorPhotoFile) {
      payloadForm.set(
        'visitorPhoto',
        ocularForm.visitorPhotoFile,
        ocularForm.visitorPhotoFile.name,
      );
    }

    try {
      const response = await fetch('/api/client/inquiries', {
        method: 'POST',
        body: payloadForm,
      });
      const data = (await response.json().catch(() => null)) as {
        inquiryReference?: string;
        bookingReference?: string;
        emailSent?: boolean;
        emailQueued?: boolean;
        emailRecipient?: string;
        visitorPhoto?: { url?: string };
        error?: string;
      } | null;

      if (!response.ok) {
        setOcularError(
          data?.error ??
            'Unable to schedule your ocular visit right now. Please try again or reach us via Contact Us.',
        );
      } else {
        setOcularResult({
          referenceNumber: data?.bookingReference || visitRef,
          inquiryReference: data?.inquiryReference || visitRef,
          emailSent: Boolean(data?.emailSent),
          emailQueued: Boolean(data?.emailQueued),
          emailRecipient: data?.emailRecipient || ocularForm.email.trim(),
          visitorPhotoUrl: data?.visitorPhoto?.url,
        });
        setOcularPhase('summary');
        scrollToTopOfJourney();
      }
    } catch {
      setOcularError(
        'Network error while scheduling your ocular visit. Please check your connection and try again.',
      );
    } finally {
      setIsSubmittingOcular(false);
    }
  };

  const handleResetOcularVisit = () => {
    if (ocularForm.visitorPhotoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(ocularForm.visitorPhotoPreviewUrl);
    }
    setOcularForm(createInitialOcularFormState());
    setOcularStep(1);
    setOcularHighestUnlocked(1);
    setOcularError('');
    setOcularResult(null);
    setOcularPhase('journey');
    scrollToTopOfJourney();
  };

  const validateInquiryFlowStep = (stepToCheck: StepNumber): string => {
    if (stepToCheck === 1) {
      return (
        validateFullName(inquiryFlowForm.fullName) ||
        validateEmail(inquiryFlowForm.email) ||
        validatePhone(inquiryFlowForm.countryCode, inquiryFlowForm.phoneNumber) ||
        validateFacebookAccount(inquiryFlowForm.facebookAccount)
      );
    }
    if (stepToCheck === 2) {
      return inquiryFlowForm.eventType
        ? ''
        : 'Please select the type of event you are inquiring about.';
    }
    if (stepToCheck === 3) {
      return inquiryFlowForm.packageName
        ? ''
        : 'Please choose a preferred package or Custom Proposal.';
    }
    if (stepToCheck === 4) {
      return Number.isFinite(inquiryFlowForm.guestCount) && inquiryFlowForm.guestCount >= 1
        ? ''
        : 'Please enter a valid estimated guest count.';
    }
    if (!inquiryFlowForm.eventDate) {
      return 'Please pick your target event date to complete your inquiry.';
    }
    const status = resolveScheduleStatus(inquiryFlowForm.eventDate);
    if (status === 'booked' || status === 'unavailable') {
      return 'That date is currently unavailable. Please select an open date.';
    }
    return '';
  };

  const handleInquiryNextStep = () => {
    const err = validateInquiryFlowStep(inquiryStep);
    if (err) {
      setInquiryFlowError(err);
      return;
    }
    setInquiryFlowError('');
    if (inquiryStep < 5) {
      const next = (inquiryStep + 1) as StepNumber;
      setInquiryStep(next);
      setInquiryHighestUnlocked((prev) => (next > prev ? next : prev));
      scrollToTopOfJourney();
    }
  };

  const handleInquiryPrevStep = () => {
    setInquiryFlowError('');
    if (inquiryStep > 1) {
      setInquiryStep((prev) => (prev - 1) as StepNumber);
      scrollToTopOfJourney();
    }
  };

  const handleSubmitInquiryFlow = async () => {
    if (isSubmittingInquiryFlow) return;
    for (const s of [1, 2, 3, 4, 5] as const) {
      const err = validateInquiryFlowStep(s);
      if (err) {
        setInquiryFlowError(err);
        return;
      }
    }

    setIsSubmittingInquiryFlow(true);
    setInquiryFlowError('');
    const ticketRef = generateInquiryTicketReference();
    const dateReadable = formatReadableDate(inquiryFlowForm.eventDate);
    const summaryLines = [
      `Inquiry Ticket: ${ticketRef}`,
      `Event Type: ${inquiryFlowForm.eventType}`,
      `Preferred Package: ${inquiryFlowForm.packageName}`,
      `Estimated Guests: ${inquiryFlowForm.guestCount} pax`,
      `Target Event Date: ${dateReadable}`,
      `Facebook Account: ${inquiryFlowForm.facebookAccount.trim()}`,
      inquiryFlowForm.notes.trim() ? `Client Notes: ${inquiryFlowForm.notes.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await fetch('/api/client/inquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sourcePage: 'booking_inquiry',
          bookingReference: ticketRef,
          fullName: inquiryFlowForm.fullName.trim(),
          email: inquiryFlowForm.email.trim(),
          phone: `${inquiryFlowForm.countryCode} ${inquiryFlowForm.phoneNumber.trim()}`,
          facebookAccount: inquiryFlowForm.facebookAccount.trim(),
          subject: `Event Inquiry (${ticketRef})`,
          eventInterest: inquiryFlowForm.eventType,
          packageInterest: inquiryFlowForm.packageName,
          guestCount: inquiryFlowForm.guestCount,
          eventDate: inquiryFlowForm.eventDate,
          eventDateReadable: dateReadable,
          clientNotes: inquiryFlowForm.notes.trim(),
          message: summaryLines,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        inquiryReference?: string;
        bookingReference?: string;
        emailSent?: boolean;
        emailQueued?: boolean;
        emailRecipient?: string;
        error?: string;
      } | null;

      if (!response.ok) {
        setInquiryFlowError(
          data?.error ??
            'Unable to submit your event inquiry right now. Please try again or contact Zion directly.',
        );
      } else {
        setInquiryFlowResult({
          referenceNumber: data?.bookingReference || ticketRef,
          inquiryReference: data?.inquiryReference || ticketRef,
          emailSent: Boolean(data?.emailSent),
          emailQueued: Boolean(data?.emailQueued),
          emailRecipient: data?.emailRecipient || inquiryFlowForm.email.trim(),
        });
        setInquiryPhase('summary');
        scrollToTopOfJourney();
      }
    } catch {
      setInquiryFlowError(
        'Network error while submitting your event inquiry. Please check your connection and try again.',
      );
    } finally {
      setIsSubmittingInquiryFlow(false);
    }
  };

  const handleResetInquiryFlow = () => {
    setInquiryFlowForm(createInitialInquiryFlowState());
    setInquiryStep(1);
    setInquiryHighestUnlocked(1);
    setInquiryFlowError('');
    setInquiryFlowResult(null);
    setInquiryPhase('journey');
    scrollToTopOfJourney();
  };

  const handleProceedFromInquiryToBooking = () => {
    const matchedPkg = findOfficialPackageByName(
      inquiryFlowForm.packageName,
      inquiryFlowForm.eventType,
    );
    const mappedEvent = normalizeBookingEventParam(inquiryFlowForm.eventType);
    setForm((prev) => ({
      ...prev,
      fullName: inquiryFlowForm.fullName,
      email: inquiryFlowForm.email,
      countryCode: inquiryFlowForm.countryCode,
      phoneNumber: inquiryFlowForm.phoneNumber,
      facebookAccount: inquiryFlowForm.facebookAccount,
      eventType: mappedEvent || prev.eventType,
      packageTier:
        matchedPkg?.shortName || (mappedEvent === 'Venue Only' ? 'Venue Only' : prev.packageTier),
      guestCount: inquiryFlowForm.guestCount || prev.guestCount,
      eventDate: inquiryFlowForm.eventDate || prev.eventDate,
      notes: inquiryFlowForm.notes || prev.notes,
    }));
    if (mappedEvent) {
      setHighestUnlocked((prev) => (prev < 2 ? 2 : prev));
    }
    setPhase('journey');
    setCurrentStep(mappedEvent ? 2 : 1);
    setJourneyMode('booking');
    scrollToTopOfJourney();
  };

  const handleSendToZion = async (overrideBookingRef?: string) => {
    if (isSendingInquiry) return;
    const activeBookingRef = overrideBookingRef || bookingRef || generateBookingReference();

    if (!downpayment.receiptFile) {
      setInquiryFeedback({
        type: 'error',
        text: 'Your payment proof screenshot is required before submitting. Please return to the Downpayment step and attach your screenshot.',
      });
      return;
    }

    setIsSendingInquiry(true);
    setInquiryFeedback(null);

    const activeChannel = getPaymentChannelById(downpayment.method);
    const paymentModeLabel =
      activeChannel.kind === 'cash'
        ? 'On-Hand Cash'
        : downpayment.paymentMode === 'qr' && activeChannel.qrCode
          ? 'InstaPay QR Code'
          : 'Official Account Transfer';
    const eventDateReadable = formatReadableDate(form.eventDate);

    const summaryLines = [
      `Booking Reference: ${activeBookingRef}`,
      `Event Type: ${form.eventType}`,
      !isVenueOnlySelected && form.eventTheme ? `Event Theme: ${form.eventTheme}` : null,
      selectedRecommendation
        ? isVenueOnlySelected
          ? `Fixed Venue Rate: ${venueOnlyRateLabel} (Total: ${formatPhp(selectedRecommendation.estimatedTotal)})`
          : `Selected Package: ${selectedRecommendation.pkg.name} (${formatPhp(selectedRecommendation.estimatedTotal)})`
        : null,
      `Estimated Guests: ${form.guestCount} pax`,
      `Event Date: ${eventDateReadable}`,
      !isVenueOnlySelected ? `Budget Range: ${form.budgetRange}` : null,
      isVenueOnlySelected && form.venueCartCount > 0
        ? `Outside Food / Mobile Cart Electricity: ${form.venueCartCount} cart(s) (${formatPhp(form.venueCartCount * VENUE_ONLY_CART_ELECTRICITY_FEE)})`
        : null,
      `${isVenueOnlySelected ? 'Venue Only Options' : 'Curated Add-ons'}: ${form.addOns.length > 0 ? form.addOns.join(', ') : 'None selected'}`,
      selectedRecommendation
        ? `Downpayment (${selectedRecommendation.pkg.downpaymentPercent}%): ${formatPhp(selectedRecommendation.downpaymentAmount)} via ${activeChannel.label} (${paymentModeLabel})`
        : null,
      activeChannel.kind !== 'cash'
        ? `Official Recipient Account: ${activeChannel.accountName} · ${activeChannel.accountNumber}${activeChannel.accountType ? ` (${activeChannel.accountType})` : ''}`
        : `Official Recipient: ${activeChannel.accountName}`,
      downpayment.referenceNumber.trim()
        ? `Payment Reference No.: ${downpayment.referenceNumber.trim()} (Sender: ${downpayment.senderName.trim()})`
        : null,
      `Payment Proof Screenshot: ${downpayment.receiptFileName}`,
      selectedRecommendation
        ? `Remaining Balance: ${formatPhp(selectedRecommendation.remainingBalance)}`
        : null,
      `Facebook Account: ${form.facebookAccount.trim()}`,
      form.notes.trim() ? `Booking Requests & Notes: ${form.notes.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const submissionForm = new FormData();
    submissionForm.set('sourcePage', 'booking_downpayment');
    submissionForm.set('fullName', form.fullName.trim());
    submissionForm.set('email', form.email.trim());
    submissionForm.set('phone', `${form.countryCode} ${form.phoneNumber.trim()}`);
    submissionForm.set('facebookAccount', form.facebookAccount.trim());
    submissionForm.set('subject', `Event Booking Downpayment (${activeBookingRef})`);
    submissionForm.set('eventInterest', form.eventType);
    if (!isVenueOnlySelected && form.eventTheme) {
      submissionForm.set('eventTheme', form.eventTheme);
    }
    submissionForm.set('guestCount', String(form.guestCount));
    submissionForm.set('eventDate', form.eventDate);
    submissionForm.set('eventDateReadable', eventDateReadable);
    submissionForm.set(
      'packageInterest',
      selectedRecommendation
        ? isVenueOnlySelected
          ? `Venue Only (${venueOnlyRateLabel})`
          : selectedRecommendation.pkg.name
        : form.packageTier,
    );
    if (selectedRecommendation) {
      submissionForm.set('estimatedTotalLabel', formatPhp(selectedRecommendation.estimatedTotal));
      submissionForm.set(
        'downpaymentLabel',
        `${formatPhp(selectedRecommendation.downpaymentAmount)} (${selectedRecommendation.pkg.downpaymentPercent}%)`,
      );
      submissionForm.set(
        'remainingBalanceLabel',
        formatPhp(selectedRecommendation.remainingBalance),
      );
    }
    submissionForm.set('clientNotes', form.notes.trim());
    submissionForm.set('message', summaryLines);
    submissionForm.set('bookingReference', activeBookingRef);
    submissionForm.set('paymentChannel', activeChannel.label);
    submissionForm.set('paymentMode', downpayment.paymentMode);
    submissionForm.set('paymentModeLabel', paymentModeLabel);
    submissionForm.set('paymentSenderName', downpayment.senderName.trim());
    submissionForm.set('paymentReferenceNumber', downpayment.referenceNumber.trim());
    submissionForm.set('paymentAmountPhp', String(selectedRecommendation?.downpaymentAmount ?? 0));
    submissionForm.set('paymentTargetAccountName', activeChannel.accountName);
    submissionForm.set('paymentTargetAccountNumber', activeChannel.accountNumber);
    if (activeChannel.accountType) {
      submissionForm.set('paymentTargetAccountType', activeChannel.accountType);
    }
    submissionForm.set('paymentProof', downpayment.receiptFile, downpayment.receiptFile.name);

    try {
      const response = await fetch('/api/client/inquiries', {
        method: 'POST',
        body: submissionForm,
      });

      const payload = (await response.json().catch(() => null)) as {
        inquiryReference?: string;
        emailSent?: boolean;
        emailQueued?: boolean;
        message?: string;
        error?: string;
      } | null;

      if (!response.ok) {
        setBookingEmailDelivery({ emailSent: false, emailQueued: false });
        setInquiryFeedback({
          type: 'error',
          text:
            payload?.error ??
            payload?.message ??
            'Unable to submit your booking right now. Please tap Retry or contact Zion Events Place directly with your reference code.',
        });
      } else {
        const emailSent = Boolean(payload?.emailSent);
        const emailQueued = Boolean(payload?.emailQueued);
        setBookingEmailDelivery({ emailSent, emailQueued });
        setInquiryFeedback({
          type: 'success',
          text: emailSent
            ? `Your event booking and payment screenshot have been delivered to Zion Events Place, and Zeni automatically emailed your official summary to ${form.email.trim()} (Ref: ${activeBookingRef}).`
            : payload?.inquiryReference
              ? `Your event booking and payment screenshot have been submitted to Zion Events Place for admin verification (Confirmation Ref: ${payload.inquiryReference}).`
              : 'Your event booking and payment screenshot have been submitted to Zion Events Place for admin verification.',
        });
      }
    } catch {
      setBookingEmailDelivery({ emailSent: false, emailQueued: false });
      setInquiryFeedback({
        type: 'error',
        text: 'Network error while submitting your booking. You can retry below or save this PDF receipt and reach us via the Contact page.',
      });
    } finally {
      setIsSendingInquiry(false);
    }
  };

  const ocularProgressPercent =
    ocularPhase === 'summary'
      ? 100
      : Math.round(((ocularStep - 1) / (OCULAR_VISIT_STEPS.length - 1)) * 100);
  const inquiryProgressPercent =
    inquiryPhase === 'summary'
      ? 100
      : Math.round(((inquiryStep - 1) / (INQUIRY_JOURNEY_STEPS.length - 1)) * 100);

  const headerCopy =
    journeyMode === 'ocular'
      ? {
          kicker: 'Zion Ocular Visit',
          title: 'Schedule an Ocular Visit at Zion',
          subtitle: 'Book a guided walkthrough of Zion Events Place.',
        }
      : journeyMode === 'inquiry'
        ? {
            kicker: 'Zion Event Inquiries',
            title: 'Inquire About Your Celebration',
            subtitle: 'Share your event details to receive a tailored quote.',
          }
        : {
            kicker: 'Zion Celebration Journey',
            title: 'Plan Your Event at Zion',
            subtitle: 'Complete your booking details to reserve your date.',
          };

  const renderSidebarColumn = () => (
    <div className="space-y-5 lg:col-span-3">
      {/* Right Live Journey Summary Sidebar (Adapts seamlessly to Active Mode) */}
      <aside
        aria-label="Live selections overview"
        className="rounded-[2rem] border border-[var(--palette-gold)]/25 bg-[var(--palette-paper)]/90 p-6 shadow-sm"
      >
        <div className="flex items-center justify-between border-b border-[var(--palette-gold)]/20 pb-4">
          <div>
            <p className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
              Live Overview
            </p>
            <h3 className="mt-0.5 font-serif text-xl text-ink">
              {journeyMode === 'ocular'
                ? 'Your Ocular Visit'
                : journeyMode === 'inquiry'
                  ? 'Your Event Inquiry'
                  : isVenueOnlySelected
                    ? 'Venue Only Rental'
                    : 'Your Celebration'}
            </h3>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--palette-cream)] text-[var(--palette-gold-ink)]">
            {journeyMode === 'ocular' ? (
              <CalendarCheck2 className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            ) : journeyMode === 'inquiry' ? (
              <MessageSquareText className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Sparkles className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            )}
          </span>
        </div>

        {journeyMode === 'ocular' ? (
          <dl className="mt-5 space-y-4 font-sans text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Visit Date</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {ocularForm.visitDate ? formatReadableDate(ocularForm.visitDate) : 'Not selected'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Clock
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Time Slot</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {ocularForm.timeSlot || 'Not selected'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <User
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Visitor</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {ocularForm.fullName.trim() || 'Not entered yet'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Camera
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>ID Photo</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {ocularForm.visitorPhotoName ? 'Attached' : 'Optional'}
              </dd>
            </div>
          </dl>
        ) : journeyMode === 'inquiry' ? (
          <dl className="mt-5 space-y-4 font-sans text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <User
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Client</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {inquiryFlowForm.fullName.trim() || 'Not entered yet'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <PartyPopper
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Event</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {inquiryFlowForm.eventType || 'Not selected yet'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Award
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Package</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {inquiryFlowForm.packageName || 'Not selected yet'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Users
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Guests</span>
              </dt>
              <dd className="text-right font-medium text-ink">{inquiryFlowForm.guestCount} pax</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Target Date</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {inquiryFlowForm.eventDate
                  ? formatReadableDate(inquiryFlowForm.eventDate)
                  : 'Not selected yet'}
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="mt-5 space-y-4 font-sans text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <PartyPopper
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>{isVenueOnlySelected ? 'Reservation' : 'Occasion'}</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {form.eventType || 'Not selected yet'}
              </dd>
            </div>

            {!isVenueOnlySelected ? (
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-2 text-ink/65">
                  <Award
                    className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                    aria-hidden="true"
                  />
                  <span>Theme</span>
                </dt>
                <dd className="text-right font-medium text-ink">
                  {form.eventTheme || 'Not selected yet'}
                </dd>
              </div>
            ) : null}

            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Users
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Guests</span>
              </dt>
              <dd className="text-right font-medium text-ink">{form.guestCount} pax</dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink/65">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <span>Event Date</span>
              </dt>
              <dd className="text-right font-medium text-ink">
                {form.eventDate ? formatReadableDate(form.eventDate) : 'Not selected yet'}
              </dd>
            </div>

            {isVenueOnlySelected ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-2 text-ink/65">
                    <Wallet
                      className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                      aria-hidden="true"
                    />
                    <span>Fixed Total</span>
                  </dt>
                  <dd className="text-right font-semibold text-ink">
                    {form.eventDate
                      ? `${formatPhp(venueOnlyQuote.estimatedTotal)} (${isVenueOnlyPeakDate ? 'Peak' : 'Non-Peak'})`
                      : '₱99,000 / ₱115,000'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-2 text-ink/65">
                    <Lock
                      className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                      aria-hidden="true"
                    />
                    <span>50% Down</span>
                  </dt>
                  <dd className="text-right font-semibold text-[var(--palette-gold-ink)]">
                    {formatPhp(venueOnlyQuote.downpaymentAmount)}
                  </dd>
                </div>
              </>
            ) : (
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-2 text-ink/65">
                  <Wallet
                    className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                    aria-hidden="true"
                  />
                  <span>Budget</span>
                </dt>
                <dd className="text-right font-medium text-ink">
                  {form.budgetRange || 'Not selected yet'}
                </dd>
              </div>
            )}
          </dl>
        )}

        <div className="mt-6 rounded-2xl bg-[var(--palette-cream)]/55 p-4 font-sans text-xs leading-relaxed text-ink/75">
          {journeyMode === 'ocular'
            ? 'Choose your preferred date and time to schedule your visit.'
            : journeyMode === 'inquiry'
              ? 'Share your event details to request a quote.'
              : isVenueOnlySelected
                ? 'Complete your booking details to reserve your venue date.'
                : 'Complete your booking details to reserve your date.'}
        </div>
      </aside>

      {/* Dedicated Mode Switcher Buttons Directly Below Live Overview */}
      <nav
        aria-label="Switch between Event Booking, Ocular Visit, and Inquiries"
        className="rounded-[2rem] border border-[var(--palette-gold)]/25 bg-[var(--palette-paper)]/90 p-5 shadow-sm"
      >
        <p className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
          {journeyMode === 'booking' ? 'Other Ways to Begin' : 'Switch Journey'}
        </p>

        <div className="mt-4 space-y-2.5">
          {journeyMode !== 'booking' ? (
            <button
              type="button"
              onClick={() => handleSwitchJourneyMode('booking')}
              className="group flex min-h-14 w-full items-center gap-3 rounded-2xl border border-[var(--palette-gold)]/35 bg-[var(--palette-white)] px-4 py-3 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--palette-booklet-cover)] hover:bg-[var(--palette-cream)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/55 text-ink">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-base font-medium text-ink">
                  Book an Event
                </span>
                <span className="block font-sans text-xs text-ink/65">Reserve your event date</span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)] transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          ) : null}

          <button
            type="button"
            aria-pressed={journeyMode === 'ocular'}
            onClick={() => handleSwitchJourneyMode('ocular')}
            className={`group flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
              journeyMode === 'ocular'
                ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/90 ring-2 ring-[var(--palette-booklet-cover)]/45'
                : 'border-[var(--palette-gold)]/35 bg-[var(--palette-white)] hover:-translate-y-0.5 hover:border-[var(--palette-booklet-cover)] hover:bg-[var(--palette-cream)]/60'
            }`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/55 text-ink">
              <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-base font-medium text-ink">Ocular Visit</span>
              <span className="block font-sans text-xs text-ink/65">Schedule a venue tour</span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)] transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            aria-pressed={journeyMode === 'inquiry'}
            onClick={() => handleSwitchJourneyMode('inquiry')}
            className={`group flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] ${
              journeyMode === 'inquiry'
                ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/90 ring-2 ring-[var(--palette-booklet-cover)]/45'
                : 'border-[var(--palette-gold)]/35 bg-[var(--palette-white)] hover:-translate-y-0.5 hover:border-[var(--palette-booklet-cover)] hover:bg-[var(--palette-cream)]/60'
            }`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/55 text-ink">
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-base font-medium text-ink">Inquiries</span>
              <span className="block font-sans text-xs text-ink/65">Request an event quote</span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)] transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <div
      ref={stageTopRef}
      className="mx-auto w-full max-w-[96rem] scroll-mt-24 px-4 pt-28 pb-20 sm:px-6 lg:px-10 xl:px-12 md:pt-32 print:p-0"
    >
      {/* Editorial Header */}
      <header data-booking-no-print="true" className="mb-8 text-center md:mb-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/90 px-4 py-1.5 font-sans text-xs font-semibold uppercase tracking-[0.22em] text-[var(--palette-gold-ink)] shadow-xs">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          {headerCopy.kicker}
        </span>

        <h1 className="mt-4 font-serif text-3xl tracking-tight text-ink sm:text-4xl md:text-5xl">
          {headerCopy.title}
        </h1>

        <p className="mx-auto mt-3 max-w-2xl font-sans text-sm leading-relaxed text-ink/75 sm:text-base">
          {headerCopy.subtitle}
        </p>
      </header>

      {/* Flowing Liquid Wave Step Progress Bar (Adapts seamlessly across Booking, Ocular Visit, and Inquiries) */}
      <div data-booking-no-print="true">
        {journeyMode === 'ocular' ? (
          <JourneyMountainMap
            phase={ocularPhase === 'summary' ? 'summary' : 'journey'}
            currentStep={ocularStep}
            highestUnlocked={ocularHighestUnlocked}
            progressPercent={ocularProgressPercent}
            selectedEventType=""
            customSteps={OCULAR_VISIT_STEPS}
            customEmotes={OCULAR_VISIT_EMOTES}
            modeLabel="Ocular Visit"
            onSelectStep={(target) => {
              if (ocularPhase === 'journey' && target <= ocularHighestUnlocked && target <= 3) {
                setOcularError('');
                setOcularStep(target as 1 | 2 | 3);
                scrollToTopOfJourney();
              }
            }}
          />
        ) : journeyMode === 'inquiry' ? (
          <JourneyMountainMap
            phase={inquiryPhase === 'summary' ? 'summary' : 'journey'}
            currentStep={inquiryStep}
            highestUnlocked={inquiryHighestUnlocked}
            progressPercent={inquiryProgressPercent}
            selectedEventType={inquiryFlowForm.eventType}
            customSteps={INQUIRY_JOURNEY_STEPS}
            customEmotes={INQUIRY_JOURNEY_EMOTES}
            modeLabel="Event Inquiry"
            onSelectStep={(target) => {
              if (inquiryPhase === 'journey' && target <= inquiryHighestUnlocked) {
                setInquiryFlowError('');
                setInquiryStep(target);
                scrollToTopOfJourney();
              }
            }}
          />
        ) : (
          <JourneyMountainMap
            phase={phase === 'journey' ? 'journey' : phase === 'loading' ? 'loading' : 'summary'}
            currentStep={currentStep}
            highestUnlocked={highestUnlocked}
            progressPercent={progressPercent}
            selectedEventType={form.eventType}
            onSelectStep={jumpToStep}
          />
        )}
      </div>

      {/* MODE A: OCULAR VISIT */}
      {journeyMode === 'ocular' ? (
        ocularPhase === 'journey' ? (
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 xl:gap-9">
            <OcularVisitStepPanel
              step={ocularStep}
              form={ocularForm}
              stepError={ocularError}
              isSubmitting={isSubmittingOcular}
              onChangeForm={(patch) => {
                setOcularForm((prev) => ({ ...prev, ...patch }));
                setOcularError('');
              }}
              onSelectVisitorPhoto={handleSelectVisitorPhoto}
              onPrevStep={handleOcularPrevStep}
              onNextStep={handleOcularNextStep}
              onSubmitVisit={() => void handleSubmitOcularVisit()}
            />
            {renderSidebarColumn()}
          </div>
        ) : ocularResult ? (
          <OcularVisitSummaryView
            form={ocularForm}
            result={ocularResult}
            onProceedToBooking={() => handleSwitchJourneyMode('booking')}
            onSwitchToInquiry={() => handleSwitchJourneyMode('inquiry')}
            onReset={handleResetOcularVisit}
          />
        ) : null
      ) : null}

      {/* MODE B: EVENT INQUIRIES */}
      {journeyMode === 'inquiry' ? (
        inquiryPhase === 'journey' ? (
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 xl:gap-9">
            <InquiryStepPanel
              step={inquiryStep}
              form={inquiryFlowForm}
              stepError={inquiryFlowError}
              isSubmitting={isSubmittingInquiryFlow}
              onChangeForm={(patch) => {
                setInquiryFlowForm((prev) => ({ ...prev, ...patch }));
                setInquiryFlowError('');
              }}
              onPrevStep={handleInquiryPrevStep}
              onNextStep={handleInquiryNextStep}
              onSubmitInquiry={() => void handleSubmitInquiryFlow()}
            />
            {renderSidebarColumn()}
          </div>
        ) : inquiryFlowResult ? (
          <InquirySummaryView
            form={inquiryFlowForm}
            result={inquiryFlowResult}
            onProceedToBookThisEvent={handleProceedFromInquiryToBooking}
            onSwitchToOcular={() => handleSwitchJourneyMode('ocular')}
            onReset={handleResetInquiryFlow}
          />
        ) : null
      ) : null}

      {/* MODE C: EVENT BOOKING — PHASE 1: Interactive 5-Step Journey */}
      {journeyMode === 'booking' && phase === 'journey' ? (
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 xl:gap-9">
          {/* Active Step Process Container */}
          <section
            key={currentStep}
            aria-labelledby="journey-step-heading"
            className={`${styles.stepEnter} rounded-[2rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 p-6 shadow-[0_26px_64px_-32px_color-mix(in_srgb,var(--palette-ink)_24%,transparent)] backdrop-blur-md sm:p-8 lg:col-span-9 lg:p-10`}
          >
            <div className="mb-7 flex flex-col gap-1.5 border-b border-[var(--palette-gold)]/20 pb-6">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="block h-px w-8 bg-[var(--palette-booklet-cover)]"
                />
                <p className="font-sans text-xs font-bold uppercase tracking-[0.22em] text-[var(--palette-gold-ink)]">
                  {currentMeta.code}
                </p>
              </div>
              <h2
                id="journey-step-heading"
                className="font-serif text-2xl tracking-tight text-ink sm:text-3xl lg:text-[2.15rem]"
              >
                {currentMeta.title}
              </h2>
              <p className="font-sans text-sm text-ink/75 sm:text-base">{currentMeta.subtitle}</p>
              {conciergePrefillNotice ? (
                <div
                  role="status"
                  className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--palette-gold)]/35 bg-[var(--palette-cream)]/70 px-4 py-2.5 text-xs text-ink"
                >
                  <span className="inline-flex items-center gap-2 font-sans font-medium">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                      aria-hidden="true"
                    />
                    <span>
                      Your primary details from Zeni are pre-filled on this booking form
                      {conciergePrefillNotice.ticketNumber
                        ? ` (${conciergePrefillNotice.ticketNumber})`
                        : ''}
                      . You may review or edit any field freely.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleResetJourney}
                    className="inline-flex min-h-8 items-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] px-3 py-1 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-paper)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
                  >
                    Clear Prefill
                  </button>
                </div>
              ) : null}
            </div>

            {/* STEP 1: What are we Celebrating? */}
            {currentStep === 1 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {EVENT_TYPES.map((eventOption) => {
                  const selected = form.eventType === eventOption.id;
                  return (
                    <button
                      key={eventOption.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleSelectEventType(eventOption.id)}
                      className={`group flex flex-col overflow-hidden rounded-[1.5rem] border text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] focus-visible:ring-offset-2 ${
                        selected
                          ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/85 shadow-[0_18px_40px_-18px_color-mix(in_srgb,var(--palette-ink)_30%,transparent)] ring-2 ring-[var(--palette-booklet-cover)]/50'
                          : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)]/90 shadow-xs hover:-translate-y-1 hover:border-[var(--palette-booklet-cover)] hover:shadow-md'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--palette-cream)]">
                        <Image
                          src={eventOption.imageSrc}
                          alt={eventOption.imageAlt}
                          fill
                          sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent"
                        />

                        <span
                          aria-hidden="true"
                          className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--palette-white)]/60 bg-[var(--palette-paper)]/92 text-lg shadow-sm backdrop-blur-xs"
                        >
                          {eventOption.emoji}
                        </span>

                        {selected ? (
                          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-3 py-1 font-sans text-xs font-bold uppercase tracking-[0.12em] text-ink shadow-sm">
                            <Check className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                            Selected
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <h3 className="font-serif text-xl font-medium text-ink">
                            {eventOption.label}
                          </h3>
                          <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink/75 sm:text-sm">
                            {eventOption.tagline}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* STEP 2: Event Theme (hidden for Venue Only) & Modern Guest Count */}
            {currentStep === 2 ? (
              <div className="space-y-8">
                {!isVenueOnlySelected ? (
                  <div>
                    <h3 className="mb-3.5 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
                      Select Event Theme
                    </h3>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      {EVENT_THEMES.map((theme) => {
                        const selected = form.eventTheme === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setForm((prev) => ({ ...prev, eventTheme: theme.id }));
                              setStepError('');
                            }}
                            className={`group flex flex-col overflow-hidden rounded-[1.5rem] border text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] focus-visible:ring-offset-2 ${
                              selected
                                ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/85 shadow-md ring-2 ring-[var(--palette-booklet-cover)]/50'
                                : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)]/90 hover:-translate-y-0.5 hover:border-[var(--palette-booklet-cover)] hover:shadow-md'
                            }`}
                          >
                            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--palette-cream)]">
                              <Image
                                src={theme.imageSrc}
                                alt={theme.imageAlt}
                                fill
                                sizes="(max-width: 639px) 100vw, 440px"
                                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent"
                              />
                              {selected ? (
                                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[var(--palette-booklet-cover)] px-3 py-1 font-sans text-xs font-bold uppercase tracking-[0.12em] text-ink shadow-sm">
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                                  Selected
                                </span>
                              ) : null}
                            </div>
                            <div className="flex flex-1 flex-col p-5">
                              <p className="font-serif text-xl font-medium text-ink">
                                {theme.label}
                              </p>
                              <p className="mt-1 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                                {theme.microTagline}
                              </p>
                              <p className="mt-2 font-sans text-xs leading-relaxed text-ink/75 sm:text-sm">
                                {theme.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Rebuilt Modern, Interactive, Luxury Guest Count Card */}
                <div className="overflow-hidden rounded-[1.75rem] border border-[var(--palette-gold)]/25 bg-gradient-to-br from-[var(--palette-white)] via-[var(--palette-paper)] to-[var(--palette-cream)]/60 p-6 shadow-sm sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/40 text-ink">
                          <Users className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <label
                          htmlFor="booking-guest-count-input"
                          className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]"
                        >
                          Estimated Guest Count
                        </label>
                      </div>
                      <p className="mt-2 font-sans text-xs text-ink/70 sm:text-sm">
                        {isVenueOnlySelected
                          ? 'Fixed Venue Only rate includes wooden tables & cushioned Tiffany chairs for up to 100 guests (+₱100/head in excess).'
                          : 'Adjust with the controls, type your exact count, or select a quick preset.'}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--palette-booklet-cover)]/60 bg-[var(--palette-booklet-cover)]/25 px-3.5 py-1.5 font-sans text-xs font-semibold text-ink">
                      <Sparkles
                        className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]"
                        aria-hidden="true"
                      />
                      {getGuestScaleLabel(form.guestCount)}
                    </span>
                  </div>

                  {/* Interactive Center Stepper + Borderless Direct Number Entry */}
                  <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 rounded-full border border-[var(--palette-gold)]/30 bg-[var(--palette-white)] p-2 shadow-xs transition-shadow focus-within:border-[var(--palette-booklet-cover)] focus-within:ring-2 focus-within:ring-[var(--palette-booklet-cover)]/45">
                      <button
                        type="button"
                        onClick={() => adjustGuestCount(-1)}
                        disabled={form.guestCount <= 1}
                        aria-label="Decrease guest count by 1"
                        className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--palette-booklet-cover)]/70 bg-[var(--palette-booklet-cover)]/35 text-ink shadow-xs transition-all hover:bg-[var(--palette-booklet-cover)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-5 w-5" strokeWidth={2.4} />
                      </button>

                      <div className="flex items-baseline gap-1.5 px-4">
                        <input
                          id="booking-guest-count-input"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          aria-label="Estimated guest count"
                          value={form.guestCount === 0 ? '' : String(form.guestCount)}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/\D/g, '');
                            if (digits === '') {
                              setForm((prev) => ({ ...prev, guestCount: 0 }));
                              return;
                            }
                            const parsed = Number.parseInt(digits, 10);
                            if (!Number.isNaN(parsed)) {
                              setForm((prev) => ({
                                ...prev,
                                guestCount: Math.max(0, Math.min(500, parsed)),
                              }));
                              setStepError('');
                            }
                          }}
                          className={`${styles.guestCountInput} w-16 border-0 bg-transparent text-center font-serif text-3xl font-semibold text-ink`}
                        />
                        <span className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]">
                          Guests
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => adjustGuestCount(1)}
                        disabled={form.guestCount >= 500}
                        aria-label="Increase guest count by 1"
                        className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--palette-booklet-cover)]/70 bg-[var(--palette-booklet-cover)]/35 text-ink shadow-xs transition-all hover:bg-[var(--palette-booklet-cover)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-5 w-5" strokeWidth={2.4} />
                      </button>
                    </div>

                    {/* Quick Preset Pills */}
                    <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
                      {GUEST_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, guestCount: preset }));
                            setStepError('');
                          }}
                          className={`min-h-10 rounded-full border px-4 py-1.5 font-sans text-xs font-semibold transition-all ${
                            form.guestCount === preset
                              ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink shadow-xs'
                              : 'border-[var(--palette-gold)]/30 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-booklet-cover)] hover:bg-[var(--palette-cream)]/60'
                          }`}
                        >
                          {preset} pax
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Smooth Range Slider with Scale Markers */}
                  <div className="mt-6">
                    <input
                      id="booking-guest-count"
                      aria-label="Estimated guest count slider"
                      type="range"
                      min={20}
                      max={200}
                      step={5}
                      value={Math.min(200, Math.max(20, form.guestCount || 20))}
                      onChange={(event) => {
                        setForm((prev) => ({ ...prev, guestCount: Number(event.target.value) }));
                        setStepError('');
                      }}
                      className="h-2 w-full cursor-pointer accent-[var(--palette-gold-ink)]"
                    />
                    <div className="mt-2 flex justify-between font-sans text-xs text-ink/55">
                      <span>20 pax</span>
                      <span>65 pax</span>
                      <span>110 pax</span>
                      <span>155 pax</span>
                      <span>200+ pax</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 3: Target Date With Strict Availability Status, Package Tier & Add-ons */}
            {currentStep === 3 ? (
              <div className="space-y-7">
                <div className="rounded-[1.75rem] border-2 border-[var(--palette-gold)]/45 bg-gradient-to-br from-[var(--palette-white)] via-[var(--palette-paper)] to-[var(--palette-cream)]/65 p-5 shadow-sm sm:p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/60 text-ink shadow-2xs"
                    >
                      <Calendar className="h-5 w-5" strokeWidth={2} />
                    </span>
                    <div>
                      <label
                        htmlFor="booking-event-date"
                        className="block font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]"
                      >
                        Target Celebration Date
                      </label>
                      <p className="mt-0.5 font-sans text-xs text-ink/75 sm:text-sm">
                        Select an available date for your event.
                      </p>
                    </div>
                  </div>

                  <ZionDatePicker
                    id="booking-event-date"
                    value={form.eventDate}
                    minDate={todayIso}
                    getDateStatus={getDateStatus}
                    placeholder="Select an available celebration date"
                    onChange={(dateIso) => {
                      setForm((prev) => ({ ...prev, eventDate: dateIso }));
                      setStepError('');
                    }}
                  />

                  {/* Live Date Availability & High-Demand Reminder Banner */}
                  {form.eventDate && selectedDateStatus ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`mt-3.5 flex items-start gap-3 rounded-2xl border p-4 font-sans text-sm ${
                        selectedDateStatus === 'inquired'
                          ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/80 text-ink'
                          : selectedDateStatus === 'available'
                            ? 'border-[var(--palette-success)]/35 bg-[var(--palette-success-soft)] text-[var(--palette-success)]'
                            : 'border-[var(--palette-danger)]/35 bg-[var(--palette-danger-soft)] text-[var(--palette-danger)]'
                      }`}
                    >
                      {selectedDateStatus === 'inquired' ? (
                        <AlertTriangle
                          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--palette-gold-ink)]"
                          aria-hidden="true"
                        />
                      ) : selectedDateStatus === 'available' ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      )}
                      <div>
                        {selectedDateStatus === 'inquired' ? (
                          <>
                            <p className="font-semibold text-ink">
                              High Demand — {formatReadableDate(form.eventDate)}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-ink/80 sm:text-sm">
                              Another client is also inquiring about this date. Complete your
                              booking to lock it in.
                            </p>
                          </>
                        ) : selectedDateStatus === 'available' ? (
                          <p className="font-semibold">
                            Available — {formatReadableDate(form.eventDate)}
                          </p>
                        ) : selectedDateStatus === 'booked' ? (
                          <p className="font-semibold">
                            Already Booked — {formatReadableDate(form.eventDate)} is reserved.
                            Please pick another open date.
                          </p>
                        ) : (
                          <p className="font-semibold">
                            Not Available — {formatReadableDate(form.eventDate)} is currently
                            blocked. Please select an available date.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {isIntimateWeekendConflict ? (
                    <div
                      role="status"
                      className="mt-3 flex items-start gap-2.5 rounded-2xl border border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/85 p-3.5 font-sans text-xs leading-relaxed text-ink sm:text-sm"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Weekday Schedule Notice:</strong> The Intimate Wedding package
                        (₱170,000 for 30 pax) is available{' '}
                        <strong>Mondays to Thursdays only</strong>. Choose a Monday–Thursday date or
                        explore Zion Classic, Zion Premium, or Zion Ultimate for weekend
                        celebrations.
                      </span>
                    </div>
                  ) : null}
                </div>

                {isVenueOnlySelected ? (
                  <>
                    {/* Dedicated Fixed Official Venue Only Pricing Card (₱99k Non-Peak / ₱115k Peak) */}
                    <div className="space-y-4 rounded-[1.5rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-cream)]/45 p-5 sm:p-6">
                      <div>
                        <h3 className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
                          Fixed Venue Only Official Rate
                        </h3>
                        <p className="mt-1 font-sans text-xs text-ink/75 sm:text-sm">
                          Pricing is fixed by season (up to 100 pax, +₱100/head in excess).
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div
                          className={`rounded-2xl border p-4 transition-all ${
                            form.eventDate && !isVenueOnlyPeakDate
                              ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-white)] shadow-sm ring-1 ring-[var(--palette-booklet-cover)]/50'
                              : 'border-[var(--palette-gold)]/20 bg-[var(--palette-white)]/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-[var(--palette-gold-ink)]">
                              Non-Peak Months
                            </span>
                            {form.eventDate && !isVenueOnlyPeakDate ? (
                              <span className="rounded-full bg-[var(--palette-booklet-cover)] px-2.5 py-0.5 font-sans text-xs font-bold text-ink">
                                Applied
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 font-serif text-2xl font-semibold text-ink">
                            ₱99,000
                          </p>
                          <p className="mt-1 font-sans text-xs text-ink/70">
                            Jan, Mar–May, Jul–Nov · Up to 100 pax
                          </p>
                        </div>

                        <div
                          className={`rounded-2xl border p-4 transition-all ${
                            form.eventDate && isVenueOnlyPeakDate
                              ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-white)] shadow-sm ring-1 ring-[var(--palette-booklet-cover)]/50'
                              : 'border-[var(--palette-gold)]/20 bg-[var(--palette-white)]/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-[var(--palette-gold-ink)]">
                              Peak Season Months
                            </span>
                            {form.eventDate && isVenueOnlyPeakDate ? (
                              <span className="rounded-full bg-[var(--palette-booklet-cover)] px-2.5 py-0.5 font-sans text-xs font-bold text-ink">
                                Applied
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 font-serif text-2xl font-semibold text-ink">
                            ₱115,000
                          </p>
                          <p className="mt-1 font-sans text-xs text-ink/70">
                            February, June &amp; December · Up to 100 pax
                          </p>
                        </div>
                      </div>

                      {/* Transparent Live Venue Only Breakdown */}
                      <dl className="space-y-1.5 rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)]/90 p-4 font-sans text-xs sm:text-sm">
                        <div className="flex justify-between gap-3">
                          <dt className="text-ink/70">
                            {form.eventDate
                              ? isVenueOnlyPeakDate
                                ? 'Fixed Peak Season Base (100 pax)'
                                : 'Fixed Non-Peak Base (100 pax)'
                              : 'Standard Non-Peak Base (100 pax)'}
                          </dt>
                          <dd className="font-semibold text-ink">
                            {formatPhp(venueOnlyQuote.pkg.price)}
                          </dd>
                        </div>
                        {venueOnlyQuote.excessGuests > 0 ? (
                          <div className="flex justify-between gap-3">
                            <dt className="text-ink/70">
                              Excess Guests ({venueOnlyQuote.excessGuests} pax × ₱100)
                            </dt>
                            <dd className="font-semibold text-ink">
                              {formatPhp(venueOnlyQuote.excessGuests * 100)}
                            </dd>
                          </div>
                        ) : null}
                        {venueOnlyQuote.venueCartCount > 0 ? (
                          <div className="flex justify-between gap-3">
                            <dt className="text-ink/70">
                              Outside Food / Mobile Cart Electricity (
                              {venueOnlyQuote.venueCartCount} ×{' '}
                              {formatPhp(VENUE_ONLY_CART_ELECTRICITY_FEE)})
                            </dt>
                            <dd className="font-semibold text-ink">
                              {formatPhp(venueOnlyQuote.venueCartFee)}
                            </dd>
                          </div>
                        ) : null}
                        <div className="flex justify-between gap-3 border-t border-[var(--palette-gold)]/15 pt-2">
                          <dt className="font-semibold text-ink">Fixed Total</dt>
                          <dd className="font-serif text-base font-bold text-ink">
                            {formatPhp(venueOnlyQuote.estimatedTotal)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 text-xs text-[var(--palette-gold-ink)]">
                          <dt className="font-semibold">50% Downpayment to Reserve Date</dt>
                          <dd className="font-bold">
                            {formatPhp(venueOnlyQuote.downpaymentAmount)}
                          </dd>
                        </div>
                        <p className="pt-1 font-sans text-xs text-ink/65">
                          Full payment due 30 days prior to the event · Credit card payments
                          accepted.
                        </p>
                      </dl>

                      <details className="group/venue rounded-2xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)]/85">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 font-sans text-xs font-semibold text-ink hover:text-[var(--palette-gold-ink)]">
                          <span>View Official Venue Only Inclusions</span>
                          <ChevronDown
                            className="h-4 w-4 shrink-0 text-[var(--palette-gold-ink)] transition-transform duration-200 group-open/venue:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <ul className="space-y-1.5 border-t border-[var(--palette-gold)]/15 px-4 py-3 font-sans text-xs leading-relaxed text-ink/80">
                          {VENUE_ONLY_PDF_INCLUSIONS.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <Check
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--palette-gold-ink)]"
                                strokeWidth={2.5}
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>

                    {/* PDF-Curated Venue Only Add-Ons & Exclusions */}
                    <div>
                      <h3 className="mb-1.5 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
                        Optional Venue Only Add-Ons &amp; Setup Notes
                      </h3>
                      <p className="mb-3 font-sans text-xs text-ink/70">
                        Select any outside carts or custom venue setups you plan to bring in.
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {VENUE_ONLY_CURATED_ADDONS.map((addon) => {
                          const active = form.addOns.includes(addon);
                          return (
                            <button
                              key={addon}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleAddOn(addon)}
                              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 font-sans text-xs font-semibold transition-all ${
                                active
                                  ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink shadow-xs'
                                  : 'border-[var(--palette-gold)]/30 bg-[var(--palette-white)] text-ink/80 hover:bg-[var(--palette-cream)]/60'
                              }`}
                            >
                              {active ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                              <span>{addon}</span>
                            </button>
                          );
                        })}
                      </div>

                      {form.addOns.includes(VENUE_ONLY_CART_ADDON) ? (
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--palette-booklet-cover)]/65 bg-[var(--palette-cream)]/55 px-4 py-3">
                          <div>
                            <p className="font-sans text-xs font-bold text-ink">
                              Number of Outside Food / Mobile Carts
                            </p>
                            <p className="font-sans text-xs text-ink/70">
                              Electricity fee: ₱1,500 per cart (added to your fixed total)
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label="Decrease food cart count"
                              disabled={form.venueCartCount <= 1}
                              onClick={() => adjustVenueCartCount(-1)}
                              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] text-ink hover:bg-[var(--palette-cream)] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span className="min-w-16 text-center font-sans text-sm font-bold text-ink">
                              {form.venueCartCount} {form.venueCartCount === 1 ? 'cart' : 'carts'}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase food cart count"
                              disabled={form.venueCartCount >= 10}
                              onClick={() => adjustVenueCartCount(1)}
                              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <h3 className="mb-3 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
                        Select Budget Range
                      </h3>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        {activeBudgetRanges.map((budget) => {
                          const selected = form.budgetRange === budget.id;
                          return (
                            <button
                              key={budget.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                setForm((prev) => ({ ...prev, budgetRange: budget.id }));
                                setStepError('');
                              }}
                              className={`rounded-2xl border p-4 text-left transition-all ${
                                selected
                                  ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-cream)]/85 shadow-sm ring-1 ring-[var(--palette-booklet-cover)]/50'
                                  : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)]/85 hover:border-[var(--palette-booklet-cover)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-serif text-lg font-medium text-ink">
                                  {budget.label}
                                </span>
                                {selected ? (
                                  <Check className="h-4 w-4 shrink-0 text-ink" strokeWidth={2.5} />
                                ) : null}
                              </div>
                              <p className="mt-1 font-sans text-xs leading-relaxed text-ink/70">
                                {budget.detail}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--palette-gold-ink)]">
                        Optional Curated Add-Ons
                      </h3>
                      <div className="flex flex-wrap gap-2.5">
                        {CURATED_ADDONS.map((addon) => {
                          const active = form.addOns.includes(addon);
                          return (
                            <button
                              key={addon}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleAddOn(addon)}
                              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 font-sans text-xs font-semibold transition-all ${
                                active
                                  ? 'border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink shadow-xs'
                                  : 'border-[var(--palette-gold)]/30 bg-[var(--palette-white)] text-ink/80 hover:bg-[var(--palette-cream)]/60'
                              }`}
                            >
                              {active ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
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

            {/* STEP 4: Client Information (Minimalist) */}
            {currentStep === 4 ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {/* Client Full Name */}
                  <div>
                    <label
                      htmlFor="booking-full-name"
                      className="mb-2 flex items-center justify-between font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]"
                    >
                      <span>
                        Client Full Name{' '}
                        <span className="text-[var(--palette-danger)]" aria-hidden="true">
                          *
                        </span>
                      </span>
                      {!step4FieldErrors.fullName ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--palette-success)]"
                          aria-label="Valid"
                        />
                      ) : null}
                    </label>
                    <div className="relative">
                      <User
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-[var(--palette-gold-ink)]"
                      />
                      <input
                        id="booking-full-name"
                        type="text"
                        required
                        autoComplete="name"
                        aria-invalid={touchedStep4.fullName && Boolean(step4FieldErrors.fullName)}
                        aria-describedby={
                          touchedStep4.fullName && step4FieldErrors.fullName
                            ? 'booking-full-name-error'
                            : undefined
                        }
                        value={form.fullName}
                        onBlur={() => setTouchedStep4((prev) => ({ ...prev, fullName: true }))}
                        onChange={(event) => {
                          setForm((prev) => ({ ...prev, fullName: event.target.value }));
                          setStepError('');
                        }}
                        placeholder="Maria Clara Santos"
                        className={`w-full rounded-2xl border bg-[var(--palette-white)] py-3.5 pr-4 pl-11 font-sans text-sm text-ink shadow-2xs transition-all placeholder:text-ink/40 focus:shadow-sm focus:outline-none ${
                          touchedStep4.fullName && step4FieldErrors.fullName
                            ? 'border-[var(--palette-danger)] focus:border-[var(--palette-danger)]'
                            : 'border-[var(--palette-gold)]/30 hover:border-[var(--palette-gold)]/55 focus:border-[var(--palette-gold-ink)]'
                        }`}
                      />
                    </div>
                    {touchedStep4.fullName && step4FieldErrors.fullName ? (
                      <p
                        id="booking-full-name-error"
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 font-sans text-xs text-[var(--palette-danger)]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{step4FieldErrors.fullName}</span>
                      </p>
                    ) : null}
                  </div>

                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="booking-email"
                      className="mb-2 flex items-center justify-between font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]"
                    >
                      <span>
                        Email Address{' '}
                        <span className="text-[var(--palette-danger)]" aria-hidden="true">
                          *
                        </span>
                      </span>
                      {!step4FieldErrors.email ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--palette-success)]"
                          aria-label="Valid"
                        />
                      ) : null}
                    </label>
                    <div className="relative">
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-[var(--palette-gold-ink)]"
                      />
                      <input
                        id="booking-email"
                        type="email"
                        required
                        autoComplete="email"
                        aria-invalid={touchedStep4.email && Boolean(step4FieldErrors.email)}
                        aria-describedby={
                          touchedStep4.email && step4FieldErrors.email
                            ? 'booking-email-error'
                            : undefined
                        }
                        value={form.email}
                        onBlur={() => setTouchedStep4((prev) => ({ ...prev, email: true }))}
                        onChange={(event) => {
                          setForm((prev) => ({ ...prev, email: event.target.value }));
                          setStepError('');
                        }}
                        placeholder="maria.santos@email.com"
                        className={`w-full rounded-2xl border bg-[var(--palette-white)] py-3.5 pr-4 pl-11 font-sans text-sm text-ink shadow-2xs transition-all placeholder:text-ink/40 focus:shadow-sm focus:outline-none ${
                          touchedStep4.email && step4FieldErrors.email
                            ? 'border-[var(--palette-danger)] focus:border-[var(--palette-danger)]'
                            : 'border-[var(--palette-gold)]/30 hover:border-[var(--palette-gold)]/55 focus:border-[var(--palette-gold-ink)]'
                        }`}
                      />
                    </div>
                    {touchedStep4.email && step4FieldErrors.email ? (
                      <p
                        id="booking-email-error"
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 font-sans text-xs text-[var(--palette-danger)]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{step4FieldErrors.email}</span>
                      </p>
                    ) : null}
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label
                      htmlFor="booking-phone"
                      className="mb-2 flex items-center justify-between font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]"
                    >
                      <span>
                        Mobile Number{' '}
                        <span className="text-[var(--palette-danger)]" aria-hidden="true">
                          *
                        </span>
                      </span>
                      {!step4FieldErrors.phoneNumber ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--palette-success)]"
                          aria-label="Valid"
                        />
                      ) : null}
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="sm:w-44">
                        <ZionSelectPopover
                          ariaLabel="Country calling code"
                          value={form.countryCode}
                          options={COUNTRY_CODES}
                          onChange={(value) => {
                            setForm((prev) => ({
                              ...prev,
                              countryCode: value,
                              phoneNumber: formatPhoneForCountry(value, prev.phoneNumber),
                            }));
                            setStepError('');
                          }}
                        />
                      </div>
                      <div className="relative flex-1">
                        <Phone
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-[var(--palette-gold-ink)]"
                        />
                        <input
                          id="booking-phone"
                          type="tel"
                          required
                          inputMode="numeric"
                          autoComplete="tel-national"
                          maxLength={getPhoneRule(form.countryCode).placeholder.length}
                          aria-invalid={
                            touchedStep4.phoneNumber && Boolean(step4FieldErrors.phoneNumber)
                          }
                          aria-describedby={
                            touchedStep4.phoneNumber && step4FieldErrors.phoneNumber
                              ? 'booking-phone-error'
                              : undefined
                          }
                          value={form.phoneNumber}
                          onBlur={() => setTouchedStep4((prev) => ({ ...prev, phoneNumber: true }))}
                          onChange={(event) => {
                            const formatted = formatPhoneForCountry(
                              form.countryCode,
                              event.target.value,
                            );
                            setForm((prev) => ({ ...prev, phoneNumber: formatted }));
                            setStepError('');
                          }}
                          placeholder={getPhoneRule(form.countryCode).placeholder}
                          className={`w-full rounded-2xl border bg-[var(--palette-white)] py-3.5 pr-4 pl-11 font-sans text-sm text-ink shadow-2xs transition-all placeholder:text-ink/40 focus:shadow-sm focus:outline-none ${
                            touchedStep4.phoneNumber && step4FieldErrors.phoneNumber
                              ? 'border-[var(--palette-danger)] focus:border-[var(--palette-danger)]'
                              : 'border-[var(--palette-gold)]/30 hover:border-[var(--palette-gold)]/55 focus:border-[var(--palette-gold-ink)]'
                          }`}
                        />
                      </div>
                    </div>
                    {touchedStep4.phoneNumber && step4FieldErrors.phoneNumber ? (
                      <p
                        id="booking-phone-error"
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 font-sans text-xs text-[var(--palette-danger)]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{step4FieldErrors.phoneNumber}</span>
                      </p>
                    ) : null}
                  </div>

                  {/* Facebook Account */}
                  <div>
                    <label
                      htmlFor="booking-facebook"
                      className="mb-2 flex items-center justify-between font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]"
                    >
                      <span>
                        Facebook Account{' '}
                        <span className="text-[var(--palette-danger)]" aria-hidden="true">
                          *
                        </span>
                      </span>
                      {!step4FieldErrors.facebookAccount ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--palette-success)]"
                          aria-label="Valid"
                        />
                      ) : null}
                    </label>
                    <div className="relative">
                      <AtSign
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-[var(--palette-gold-ink)]"
                      />
                      <input
                        id="booking-facebook"
                        type="text"
                        required
                        aria-invalid={
                          touchedStep4.facebookAccount && Boolean(step4FieldErrors.facebookAccount)
                        }
                        aria-describedby={
                          touchedStep4.facebookAccount && step4FieldErrors.facebookAccount
                            ? 'booking-facebook-error'
                            : undefined
                        }
                        value={form.facebookAccount}
                        onBlur={() =>
                          setTouchedStep4((prev) => ({ ...prev, facebookAccount: true }))
                        }
                        onChange={(event) => {
                          setForm((prev) => ({ ...prev, facebookAccount: event.target.value }));
                          setStepError('');
                        }}
                        placeholder="facebook.com/yourprofile or FB name"
                        className={`w-full rounded-2xl border bg-[var(--palette-white)] py-3.5 pr-4 pl-11 font-sans text-sm text-ink shadow-2xs transition-all placeholder:text-ink/40 focus:shadow-sm focus:outline-none ${
                          touchedStep4.facebookAccount && step4FieldErrors.facebookAccount
                            ? 'border-[var(--palette-danger)] focus:border-[var(--palette-danger)]'
                            : 'border-[var(--palette-gold)]/30 hover:border-[var(--palette-gold)]/55 focus:border-[var(--palette-gold-ink)]'
                        }`}
                      />
                    </div>
                    {touchedStep4.facebookAccount && step4FieldErrors.facebookAccount ? (
                      <p
                        id="booking-facebook-error"
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 font-sans text-xs text-[var(--palette-danger)]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{step4FieldErrors.facebookAccount}</span>
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Optional Special Requests */}
                <div>
                  <label
                    htmlFor="booking-notes"
                    className="mb-2 block font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]"
                  >
                    Special Requests <span className="font-normal text-ink/50">(Optional)</span>
                  </label>
                  <textarea
                    id="booking-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, notes: event.target.value }))
                    }
                    placeholder="Color motif, setup preferences, or special instructions…"
                    className="w-full rounded-2xl border border-[var(--palette-gold)]/30 bg-[var(--palette-white)] p-4 font-sans text-sm text-ink shadow-2xs transition-all placeholder:text-ink/40 hover:border-[var(--palette-gold)]/55 focus:border-[var(--palette-gold-ink)] focus:shadow-sm focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            {/* STEP 5: Final Review with Direct Inline Editing */}
            {currentStep === 5 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Step 1 Review / Inline Edit Card */}
                  <div
                    className={`rounded-2xl border p-4 transition-all ${
                      editingReviewStep === 1
                        ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                        : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]">
                        Step 1 · Celebration
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleReviewEdit(1)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors ${
                          editingReviewStep === 1
                            ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                            : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                        }`}
                      >
                        {editingReviewStep === 1 ? (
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

                    {editingReviewStep === 1 ? (
                      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {EVENT_TYPES.map((eventItem) => {
                          const selected = form.eventType === eventItem.id;
                          return (
                            <button
                              key={eventItem.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => handleSelectEventType(eventItem.id)}
                              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left font-sans text-xs font-semibold transition-all ${
                                selected
                                  ? 'border-[var(--palette-gold)] bg-[var(--palette-cream)] text-ink shadow-xs'
                                  : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-gold)]/60'
                              }`}
                            >
                              <span aria-hidden="true" className="text-base leading-none">
                                {eventItem.emoji}
                              </span>
                              <span className="flex-1">{eventItem.label}</span>
                              {selected ? (
                                <Check
                                  className="h-3.5 w-3.5 text-[var(--palette-gold-ink)]"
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

                  {/* Step 2 Review / Inline Edit Card */}
                  <div
                    className={`rounded-2xl border p-4 transition-all ${
                      editingReviewStep === 2
                        ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                        : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]">
                        {isVenueOnlySelected ? 'Step 2 · Guest Scale' : 'Step 2 · Theme & Guests'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleReviewEdit(2)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors ${
                          editingReviewStep === 2
                            ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                            : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                        }`}
                      >
                        {editingReviewStep === 2 ? (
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

                    {editingReviewStep === 2 ? (
                      <div className="mt-4 space-y-4">
                        {!isVenueOnlySelected ? (
                          <div>
                            <p className="mb-2 font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
                              Event Theme
                            </p>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                              {EVENT_THEMES.map((theme) => {
                                const selected = form.eventTheme === theme.id;
                                return (
                                  <button
                                    key={theme.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => {
                                      setForm((prev) => ({ ...prev, eventTheme: theme.id }));
                                      setStepError('');
                                    }}
                                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left font-sans text-xs font-semibold transition-all ${
                                      selected
                                        ? 'border-[var(--palette-gold)] bg-[var(--palette-cream)] text-ink shadow-xs'
                                        : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-gold)]/60'
                                    }`}
                                  >
                                    <span>{theme.label}</span>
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
                          </div>
                        ) : null}

                        <div className="rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <label
                                htmlFor="review-guest-count"
                                className="block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/70"
                              >
                                Estimated Guests
                              </label>
                              <p className="font-sans text-xs text-ink/65">
                                {getGuestScaleLabel(form.guestCount)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label="Decrease guest count by 1"
                                onClick={() => adjustGuestCount(-1)}
                                disabled={form.guestCount <= 1}
                                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] text-ink transition-colors hover:bg-[var(--palette-cream)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Minus className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <input
                                id="review-guest-count"
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                aria-label="Estimated guest count"
                                value={form.guestCount === 0 ? '' : String(form.guestCount)}
                                onChange={(event) => {
                                  const raw = event.target.value.replace(/\D/g, '');
                                  const parsed = raw === '' ? 0 : Number.parseInt(raw, 10);
                                  setForm((prev) => ({
                                    ...prev,
                                    guestCount: Math.min(500, Math.max(0, parsed)),
                                  }));
                                  setStepError('');
                                }}
                                onBlur={() => {
                                  if (form.guestCount < 1) {
                                    setForm((prev) => ({ ...prev, guestCount: 1 }));
                                  }
                                }}
                                className={`${styles.guestCountInput} w-16 bg-transparent text-center font-serif text-2xl font-bold text-ink`}
                              />
                              <button
                                type="button"
                                aria-label="Increase guest count by 1"
                                onClick={() => adjustGuestCount(1)}
                                disabled={form.guestCount >= 500}
                                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink transition-colors hover:bg-[var(--palette-client-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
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
                                  setForm((prev) => ({ ...prev, guestCount: preset }));
                                  setStepError('');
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
                      </div>
                    ) : isVenueOnlySelected ? (
                      <>
                        <p className="mt-2 font-serif text-lg text-ink">{form.guestCount} guests</p>
                        <p className="mt-0.5 font-sans text-xs text-ink/75">
                          {venueOnlyQuote.excessGuests > 0
                            ? `100 pax base + ${venueOnlyQuote.excessGuests} excess (+${formatPhp(venueOnlyQuote.excessGuests * 100)})`
                            : 'Covered by base Venue Only capacity (up to 100 pax)'}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-2 font-serif text-lg text-ink">{form.eventTheme}</p>
                        <p className="mt-0.5 font-sans text-xs text-ink/75">
                          {form.guestCount} guests · Exclusive full-day booking
                        </p>
                      </>
                    )}
                  </div>

                  {/* Step 3 Review / Inline Edit Card */}
                  <div
                    className={`rounded-2xl border p-4 transition-all ${
                      editingReviewStep === 3
                        ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                        : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]">
                        {isVenueOnlySelected
                          ? 'Step 3 · Date & Fixed Rate'
                          : 'Step 3 · Date & Budget'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleReviewEdit(3)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors ${
                          editingReviewStep === 3
                            ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                            : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                        }`}
                      >
                        {editingReviewStep === 3 ? (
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

                    {editingReviewStep === 3 ? (
                      <div className="mt-4 space-y-4">
                        <div>
                          <label
                            htmlFor="review-event-date"
                            className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/70"
                          >
                            Celebration Date
                          </label>
                          <ZionDatePicker
                            id="review-event-date"
                            value={form.eventDate}
                            minDate={todayIso}
                            getDateStatus={getDateStatus}
                            onChange={(nextDate) => {
                              setForm((prev) => ({ ...prev, eventDate: nextDate }));
                              setStepError('');
                            }}
                          />
                          {selectedDateStatus === 'inquired' ? (
                            <p className="mt-2 flex items-start gap-2 rounded-xl border border-[var(--palette-warning)]/40 bg-[var(--palette-warning-soft)] px-3 py-2 font-sans text-xs text-ink">
                              <AlertTriangle
                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-warning)]"
                                aria-hidden="true"
                              />
                              <span>
                                Available, but another client is currently inquiring for this date —
                                complete your booking to secure it right away.
                              </span>
                            </p>
                          ) : null}
                        </div>

                        {isVenueOnlySelected ? (
                          <div className="rounded-xl border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/45 px-3.5 py-3 font-sans text-xs text-ink">
                            <p className="font-bold text-[var(--palette-gold-ink)]">
                              Fixed Venue Only Rate Applied
                            </p>
                            <p className="mt-0.5 font-semibold">
                              {venueOnlyRateLabel} · Fixed Total:{' '}
                              {formatPhp(venueOnlyQuote.estimatedTotal)} (50% Down:{' '}
                              {formatPhp(venueOnlyQuote.downpaymentAmount)})
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="mb-2 font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
                              Budget Range
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {activeBudgetRanges.map((budget) => {
                                const selected = form.budgetRange === budget.id;
                                return (
                                  <button
                                    key={budget.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => {
                                      setForm((prev) => ({ ...prev, budgetRange: budget.id }));
                                      setStepError('');
                                    }}
                                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left font-sans text-xs font-semibold transition-all ${
                                      selected
                                        ? 'border-[var(--palette-gold)] bg-[var(--palette-cream)] text-ink shadow-xs'
                                        : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-gold)]/60'
                                    }`}
                                  >
                                    <span>{budget.label}</span>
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
                          </div>
                        )}

                        <div>
                          <p className="mb-2 font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
                            {isVenueOnlySelected ? 'Venue Only Add-Ons' : 'Curated Add-Ons'}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(isVenueOnlySelected ? VENUE_ONLY_CURATED_ADDONS : CURATED_ADDONS).map(
                              (addon) => {
                                const active = form.addOns.includes(addon);
                                return (
                                  <button
                                    key={addon}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => toggleAddOn(addon)}
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs font-medium transition-all ${
                                      active
                                        ? 'border-[var(--palette-gold)] bg-[var(--palette-gold)] text-[var(--palette-white)]'
                                        : 'border-[var(--palette-gold)]/25 bg-[var(--palette-white)] text-ink/80 hover:border-[var(--palette-gold)]'
                                    }`}
                                  >
                                    {active ? (
                                      <Check className="h-3 w-3" strokeWidth={2.5} />
                                    ) : null}
                                    <span>{addon}</span>
                                  </button>
                                );
                              },
                            )}
                          </div>

                          {isVenueOnlySelected && form.addOns.includes(VENUE_ONLY_CART_ADDON) ? (
                            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[var(--palette-gold)]/25 bg-[var(--palette-cream)]/45 px-3 py-2 font-sans text-xs">
                              <span className="font-semibold text-ink">
                                Outside Food / Mobile Carts (₱1,500/cart)
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label="Decrease food cart count"
                                  disabled={form.venueCartCount <= 1}
                                  onClick={() => adjustVenueCartCount(-1)}
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] text-ink disabled:opacity-40"
                                >
                                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <span className="min-w-12 text-center font-bold text-ink">
                                  {form.venueCartCount}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Increase food cart count"
                                  disabled={form.venueCartCount >= 10}
                                  onClick={() => adjustVenueCartCount(1)}
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] text-ink disabled:opacity-40"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="mt-2 font-serif text-lg text-ink">
                          {formatReadableDate(form.eventDate)}
                        </p>
                        <p className="mt-0.5 font-sans text-xs text-ink/75">
                          {isVenueOnlySelected
                            ? `${isVenueOnlyPeakDate ? 'Peak ₱115,000' : 'Non-Peak ₱99,000'} · Total ${formatPhp(venueOnlyQuote.estimatedTotal)}`
                            : form.budgetRange}
                          {form.addOns.length > 0 ? ` · ${form.addOns.length} add-on(s)` : ''}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Step 4 Review / Inline Edit Card */}
                  <div
                    className={`rounded-2xl border p-4 transition-all ${
                      editingReviewStep === 4
                        ? 'border-[var(--palette-gold)] bg-[var(--palette-white)] shadow-md sm:col-span-2'
                        : 'border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[var(--palette-gold-ink)]">
                        Step 4 · Client Details
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleReviewEdit(4)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-semibold transition-colors ${
                          editingReviewStep === 4
                            ? 'bg-[var(--palette-booklet-cover)] text-ink hover:bg-[var(--palette-client-button-hover)]'
                            : 'text-ink underline underline-offset-4 hover:text-[var(--palette-gold-ink)]'
                        }`}
                      >
                        {editingReviewStep === 4 ? (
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

                    {editingReviewStep === 4 ? (
                      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                          <label
                            htmlFor="review-full-name"
                            className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/75"
                          >
                            Client Full Name <span className="text-[var(--palette-danger)]">*</span>
                          </label>
                          <input
                            id="review-full-name"
                            type="text"
                            required
                            aria-invalid={Boolean(step4FieldErrors.fullName)}
                            value={form.fullName}
                            onChange={(event) => {
                              setForm((prev) => ({ ...prev, fullName: event.target.value }));
                              setStepError('');
                            }}
                            className={`w-full rounded-xl border bg-[var(--palette-white)] px-3.5 py-2.5 font-sans text-sm text-ink focus:outline-none ${
                              step4FieldErrors.fullName
                                ? 'border-[var(--palette-danger)]'
                                : 'border-[var(--palette-gold)]/30 focus:border-[var(--palette-gold-ink)]'
                            }`}
                          />
                          {step4FieldErrors.fullName ? (
                            <p
                              role="alert"
                              className="mt-1 font-sans text-xs text-[var(--palette-danger)]"
                            >
                              {step4FieldErrors.fullName}
                            </p>
                          ) : null}
                        </div>

                        <div>
                          <label
                            htmlFor="review-email"
                            className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/75"
                          >
                            Email Address <span className="text-[var(--palette-danger)]">*</span>
                          </label>
                          <input
                            id="review-email"
                            type="email"
                            required
                            aria-invalid={Boolean(step4FieldErrors.email)}
                            value={form.email}
                            onChange={(event) => {
                              setForm((prev) => ({ ...prev, email: event.target.value }));
                              setStepError('');
                            }}
                            className={`w-full rounded-xl border bg-[var(--palette-white)] px-3.5 py-2.5 font-sans text-sm text-ink focus:outline-none ${
                              step4FieldErrors.email
                                ? 'border-[var(--palette-danger)]'
                                : 'border-[var(--palette-gold)]/30 focus:border-[var(--palette-gold-ink)]'
                            }`}
                          />
                          {step4FieldErrors.email ? (
                            <p
                              role="alert"
                              className="mt-1 font-sans text-xs text-[var(--palette-danger)]"
                            >
                              {step4FieldErrors.email}
                            </p>
                          ) : null}
                        </div>

                        <div>
                          <label
                            htmlFor="review-phone"
                            className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/75"
                          >
                            Mobile Number <span className="text-[var(--palette-danger)]">*</span>
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <div className="sm:w-40">
                              <ZionSelectPopover
                                ariaLabel="Country calling code"
                                value={form.countryCode}
                                options={COUNTRY_CODES}
                                onChange={(value) => {
                                  setForm((prev) => ({
                                    ...prev,
                                    countryCode: value,
                                    phoneNumber: formatPhoneForCountry(value, prev.phoneNumber),
                                  }));
                                  setStepError('');
                                }}
                              />
                            </div>
                            <input
                              id="review-phone"
                              type="tel"
                              required
                              inputMode="numeric"
                              maxLength={getPhoneRule(form.countryCode).placeholder.length}
                              placeholder={getPhoneRule(form.countryCode).placeholder}
                              aria-invalid={Boolean(step4FieldErrors.phoneNumber)}
                              value={form.phoneNumber}
                              onChange={(event) => {
                                const formatted = formatPhoneForCountry(
                                  form.countryCode,
                                  event.target.value,
                                );
                                setForm((prev) => ({ ...prev, phoneNumber: formatted }));
                                setStepError('');
                              }}
                              className={`flex-1 rounded-xl border bg-[var(--palette-white)] px-3.5 py-2.5 font-sans text-sm text-ink focus:outline-none ${
                                step4FieldErrors.phoneNumber
                                  ? 'border-[var(--palette-danger)]'
                                  : 'border-[var(--palette-gold)]/30 focus:border-[var(--palette-gold-ink)]'
                              }`}
                            />
                          </div>
                          {step4FieldErrors.phoneNumber ? (
                            <p
                              role="alert"
                              className="mt-1 font-sans text-xs text-[var(--palette-danger)]"
                            >
                              {step4FieldErrors.phoneNumber}
                            </p>
                          ) : null}
                        </div>

                        <div>
                          <label
                            htmlFor="review-facebook"
                            className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/75"
                          >
                            Facebook Account <span className="text-[var(--palette-danger)]">*</span>
                          </label>
                          <input
                            id="review-facebook"
                            type="text"
                            required
                            aria-invalid={Boolean(step4FieldErrors.facebookAccount)}
                            value={form.facebookAccount}
                            onChange={(event) => {
                              setForm((prev) => ({ ...prev, facebookAccount: event.target.value }));
                              setStepError('');
                            }}
                            className={`w-full rounded-xl border bg-[var(--palette-white)] px-3.5 py-2.5 font-sans text-sm text-ink focus:outline-none ${
                              step4FieldErrors.facebookAccount
                                ? 'border-[var(--palette-danger)]'
                                : 'border-[var(--palette-gold)]/30 focus:border-[var(--palette-gold-ink)]'
                            }`}
                          />
                          {step4FieldErrors.facebookAccount ? (
                            <p
                              role="alert"
                              className="mt-1 font-sans text-xs text-[var(--palette-danger)]"
                            >
                              {step4FieldErrors.facebookAccount}
                            </p>
                          ) : null}
                        </div>

                        <div className="md:col-span-2">
                          <label
                            htmlFor="review-notes"
                            className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink/75"
                          >
                            Booking Requests &amp; Styling Notes (Optional)
                          </label>
                          <textarea
                            id="review-notes"
                            rows={2}
                            value={form.notes}
                            onChange={(event) =>
                              setForm((prev) => ({ ...prev, notes: event.target.value }))
                            }
                            className="w-full rounded-xl border border-[var(--palette-gold)]/30 bg-[var(--palette-white)] p-3 font-sans text-sm text-ink focus:border-[var(--palette-gold-ink)] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="mt-2 font-serif text-lg text-ink">{form.fullName}</p>
                        <p className="mt-0.5 font-sans text-xs text-ink/75">
                          {form.email} · {form.countryCode} {form.phoneNumber}
                        </p>
                        <p className="mt-0.5 font-sans text-xs text-ink/75">
                          Facebook: {form.facebookAccount}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Validation feedback */}
            {stepError ? (
              <div
                role="alert"
                className="mt-5 flex items-center gap-2.5 rounded-2xl border border-[var(--palette-danger)]/30 bg-[var(--palette-danger-soft)] px-4 py-3 font-sans text-sm text-[var(--palette-danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{stepError}</span>
              </div>
            ) : null}

            {/* Step Navigation Footer */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--palette-gold)]/20 pt-6">
              <button
                type="button"
                onClick={handlePrevStep}
                disabled={currentStep === 1}
                className={`inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-gold)]/35 px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-[0.16em] text-ink transition-colors ${
                  currentStep === 1
                    ? 'cursor-not-allowed opacity-40'
                    : 'hover:bg-[var(--palette-cream)]'
                }`}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-8 py-3 font-sans text-xs font-bold uppercase tracking-[0.18em] text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--palette-client-button-hover)] hover:shadow-md"
              >
                <span>
                  {currentStep === 5
                    ? isVenueOnlySelected
                      ? 'Proceed to Downpayment'
                      : 'View Suggested Packages'
                    : 'Next'}
                </span>
                {currentStep === 5 ? (
                  isVenueOnlySelected ? (
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </section>

          {/* Right Live Overview + Mode Switcher Buttons */}
          {renderSidebarColumn()}
        </div>
      ) : null}

      {/* PHASE 2: Zion Center-Logo Loading Screen */}
      {journeyMode === 'booking' && phase === 'loading' ? (
        <section
          aria-live="polite"
          aria-label="Preparing your booking summary"
          className="flex min-h-[26rem] flex-col items-center justify-center rounded-[2rem] border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/95 px-6 py-16 text-center shadow-[0_24px_60px_-30px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)]"
        >
          <div className={styles.zionLoaderRing} role="status">
            <span className={styles.zionLoaderTrack} aria-hidden="true" />
            <span className={styles.zionLoaderArcOuter} aria-hidden="true" />
            <span className={styles.zionLoaderArcInner} aria-hidden="true" />
            <span className={styles.zionLoaderCore}>
              <Image
                src={BRAND.logo.src}
                alt={BRAND.logo.alt}
                width={180}
                height={100}
                priority
                className="h-auto w-full object-contain"
              />
            </span>
          </div>

          <h2 className="mt-8 font-serif text-2xl text-ink sm:text-3xl">
            {isVenueOnlySelected
              ? 'Preparing Your Venue Only Reservation'
              : 'Curating Your Best-Match Packages'}
          </h2>
          <p className="mt-2 font-sans text-sm text-ink/70">
            {
              (isVenueOnlySelected ? VENUE_ONLY_LOADING_MESSAGES : LOADING_MESSAGES)[
                loadingStepIndex
              ]
            }
          </p>
        </section>
      ) : null}

      {/* PHASE 2B: Relevant Package Suggestions Ranked by Relevancy (Excluded for Venue Only) */}
      {journeyMode === 'booking' && phase === 'suggestions' && !isVenueOnlySelected ? (
        <PackageSuggestionsView
          eventType={form.eventType}
          eventTheme={form.eventTheme}
          guestCount={form.guestCount}
          eventDateLabel={formatReadableDate(form.eventDate)}
          budgetRange={form.budgetRange}
          recommendations={recommendations}
          selectedPackageId={selectedRecommendation?.pkg.id ?? ''}
          onSelectPackage={(pkgId) => setSelectedPackageId(pkgId)}
          onBackToReview={() => {
            setPhase('journey');
            setCurrentStep(5);
            scrollToTopOfJourney();
          }}
          onProceedToDownpayment={() => {
            setPhase('downpayment');
            scrollToTopOfJourney();
          }}
        />
      ) : null}

      {/* PHASE 2C: Required Downpayment to Secure Exclusive Date */}
      {journeyMode === 'booking' && phase === 'downpayment' && selectedRecommendation ? (
        <DownpaymentView
          eventType={form.eventType}
          eventTheme={form.eventTheme}
          isVenueOnly={isVenueOnlySelected}
          guestCount={form.guestCount}
          eventDateLabel={formatReadableDate(form.eventDate)}
          selectedRecommendation={selectedRecommendation}
          downpayment={downpayment}
          onChangeDownpayment={setDownpayment}
          onBackToSuggestions={() => {
            if (isVenueOnlySelected) {
              setPhase('journey');
              setCurrentStep(5);
            } else {
              setPhase('suggestions');
            }
            scrollToTopOfJourney();
          }}
          onSubmitDownpayment={() => {
            const generatedRef = generateBookingReference();
            setBookingRef(generatedRef);
            setPhase('summary');
            scrollToTopOfJourney();
            void handleSendToZion(generatedRef);
          }}
        />
      ) : null}

      {/* PHASE 3: Official Booking & Downpayment Receipt (PDF / Print Ready) */}
      {journeyMode === 'booking' && phase === 'summary' ? (
        <OfficialBookingReceipt
          bookingRef={bookingRef}
          eventType={form.eventType}
          eventTheme={form.eventTheme}
          isVenueOnly={isVenueOnlySelected}
          packageTier={form.packageTier}
          guestCount={form.guestCount}
          eventDateLabel={formatReadableDate(form.eventDate)}
          budgetRange={isVenueOnlySelected ? venueOnlyRateLabel : form.budgetRange}
          addOns={form.addOns}
          fullName={form.fullName}
          email={form.email}
          countryCode={form.countryCode}
          phoneNumber={form.phoneNumber}
          facebookAccount={form.facebookAccount}
          notes={form.notes}
          selectedRecommendation={selectedRecommendation}
          downpayment={downpayment}
          isSendingInquiry={isSendingInquiry}
          inquiryFeedback={inquiryFeedback}
          emailSent={bookingEmailDelivery.emailSent}
          emailQueued={bookingEmailDelivery.emailQueued}
          onSendToZion={() => void handleSendToZion()}
          onResetJourney={handleResetJourney}
        />
      ) : null}
    </div>
  );
}
