export type ChatSource = {
  id: string;
  title: string;
  text: string;
  href: string;
  keywords: string[];
  kind: 'faq' | 'package' | 'policy' | 'venue' | 'contact';
  revision?: string;
  offering?: {
    serviceId: string;
    category: string;
    packageName: string;
    price: number;
    currency: string;
    guests: number;
  };
};

export type ConciergeDateIndicator =
  'available' | 'inquired' | 'booked' | 'holiday' | 'admin_unavailable';

export type GuidedInquiryStepKey = 'profile' | 'event' | 'package' | 'guests' | 'date';

export type GuidedBookingStepKey = 'event' | 'package' | 'guests' | 'date' | 'confirm';

export type GuidedFlowMode = 'inquiry' | 'direct_booking';

export type SiteVisitFlowStatus =
  'prompted' | 'awaiting_timing' | 'awaiting_date' | 'scheduled' | 'declined';

export type ReceptionistAction = {
  type:
    | 'start_booking'
    | 'start_direct_booking'
    | 'submit_direct_booking'
    | 'check_availability'
    | 'select_package'
    | 'accept_terms'
    | 'confirm_handoff'
    | 'decline'
    | 'request_human'
    | 'confirm_escalation'
    | 'confirm_change'
    | 'resume'
    | 'start_inquiry'
    | 'start_inquiry_with_site_visit'
    | 'submit_inquiry_profile'
    | 'submit_complete_inquiry'
    | 'select_event_type'
    | 'select_inquiry_package'
    | 'compare_packages'
    | 'select_guests'
    | 'select_event_date'
    | 'previous_inquiry_step'
    | 'restart_inquiry'
    | 'start_site_visit'
    | 'submit_site_visit'
    | 'site_visit_decision'
    | 'site_visit_timing'
    | 'select_site_visit_date'
    | 'edit_inquiry_details'
    | 'update_inquiry_inline'
    | 'show_calendar';
  label: string;
  value?: string;
};

export type ChatReplyLink = {
  label: string;
  href: string;
  emphasis?: 'primary' | 'secondary';
  external?: boolean;
};

export type VisualPackageCardItem = {
  id: string;
  shortName: string;
  name: string;
  subtitle: string;
  badge?: string;
  eventType: string;
  imageSrc: string;
  imageAlt: string;
  tagline: string;
  priceTiers: Array<{ label: string; priceLabel: string }>;
  excessLabel: string;
  venueAccess: string;
  hoursLabel: string;
  scheduleNote?: string;
  highlights: string[];
  inclusionGroups: Array<{ category: string; items: string[] }>;
  policyNotes: string[];
  bookingHref: string;
  detailsHref: string;
};

export type VisualFacilityCardItem = {
  id: string;
  number: string;
  name: string;
  category: string;
  badge?: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  features: string[];
  detailsHref: string;
  bookingHref: string;
};

export type ChatReplyWidget =
  | {
      type: 'inquiry_form';
      initialName?: string;
      initialEmail?: string;
      initialPhone?: string;
      initialFacebook?: string;
      initialEventType?: string;
      initialPackageName?: string;
      initialGuests?: number;
      prefilledDate?: string;
      prefilledDateReadable?: string;
      todayIso?: string;
      confirmedBookedDates?: string[];
      activeInquiryDates?: string[];
    }
  | {
      type: 'booking_journey';
      initialEventType?: string;
      initialPackageTier?: string;
      initialGuests?: number;
      initialDate?: string;
      initialName?: string;
      initialEmail?: string;
      initialPhone?: string;
      initialFacebook?: string;
      initialNotes?: string;
      todayIso: string;
      confirmedBookedDates: string[];
      activeInquiryDates: string[];
    }
  | {
      type: 'event_selector';
      firstName: string;
      flowMode?: GuidedFlowMode;
      selectedEvent?: string;
      canGoBack?: boolean;
      options: Array<{ id: string; label: string; tagline: string }>;
    }
  | {
      type: 'package_selector';
      firstName: string;
      flowMode?: GuidedFlowMode;
      eventType: string;
      selectedPackage?: string;
      showComparison?: boolean;
      canGoBack?: boolean;
      packages: Array<{
        id: string;
        label: string;
        priceRange: string;
        compactPrice?: string;
        compactMeta?: string;
        guests: string;
        venueAccess: string;
        highlights: string[];
      }>;
    }
  | {
      type: 'guest_selector';
      firstName: string;
      flowMode?: GuidedFlowMode;
      eventType: string;
      packageName: string;
      selectedGuests?: number;
      canGoBack?: boolean;
      presets: number[];
    }
  | {
      type: 'calendar';
      initialYear: number;
      initialMonth: number;
      selectedDate?: string;
      highlightedDate?: string;
      mode: 'browse' | 'select_inquiry_date' | 'select_booking_date' | 'select_site_visit_date';
      canGoBack?: boolean;
      promptToInquire?: boolean;
      confirmedBookedDates: string[];
      activeInquiryDates: string[];
    }
  | {
      type: 'direct_booking_form';
      eventType: string;
      packageName: string;
      guests: number;
      targetDate: string;
      targetDateReadable: string;
      venueAccess: string;
      estimatedTotal: number;
      estimatedTotalLabel: string;
      downpaymentPercent: number;
      downpaymentAmount: number;
      downpaymentLabel: string;
      remainingBalanceLabel: string;
      excessSummary?: string;
      scheduleWarning?: string;
      initialName?: string;
      initialEmail?: string;
      initialPhone?: string;
      initialPaymentMethod?: string;
      initialNotes?: string;
      canGoBack?: boolean;
    }
  | {
      type: 'booking_confirmation';
      bookingReference: string;
      inquiryReference?: string;
      fullName: string;
      firstName: string;
      email: string;
      phone: string;
      facebookAccount?: string;
      eventType: string;
      eventTheme?: string;
      isVenueOnly?: boolean;
      isPeakRate?: boolean;
      venueCartCount?: number;
      addOns?: string[];
      packageName: string;
      venue: string;
      guests: number;
      targetDate: string;
      targetDateReadable: string;
      estimatedTotalLabel: string;
      downpaymentLabel: string;
      remainingBalanceLabel: string;
      paymentMethod: string;
      paymentModeLabel?: string;
      paymentSenderName?: string;
      paymentReferenceNumber?: string;
      proofFileName?: string;
      proofUrl?: string;
      notes?: string;
      savedToBookingSystem: boolean;
      emailSent: boolean;
      emailQueued?: boolean;
      bookingAutoFillHref: string;
    }
  | {
      type: 'site_visit_form';
      purpose: 'visit_only' | 'visit_and_inquiry';
      initialName?: string;
      initialEmail?: string;
      initialPhone?: string;
      initialFacebook?: string;
      initialDate?: string;
      initialTimeSlot?: string;
      initialNotes?: string;
      initialPhotoUrl?: string;
      initialPhotoFileName?: string;
      todayIso: string;
      todayReadable: string;
      canVisitToday: boolean;
      todayClosedReason?: string;
      confirmedBookedDates: string[];
      activeInquiryDates?: string[];
      canGoBack?: boolean;
    }
  | {
      type: 'site_visit_summary';
      visitReference: string;
      purpose: 'visit_only' | 'visit_and_inquiry';
      fullName: string;
      firstName: string;
      email: string;
      phone: string;
      facebookAccount?: string;
      visitDate: string;
      visitDateReadable: string;
      timeSlot: string;
      visitingHours: string;
      spacesToTour?: string;
      notes?: string;
      visitorPhotoUrl?: string;
      visitorPhotoFileName?: string;
      todayIso?: string;
      confirmedBookedDates?: string[];
      savedToRegistry: boolean;
      emailSent?: boolean;
      emailQueued?: boolean;
    }
  | {
      type: 'inquiry_summary';
      ticketNumber: string;
      fullName: string;
      firstName: string;
      email: string;
      phone: string;
      facebookAccount?: string;
      eventType: string;
      packageName: string;
      guests: number;
      targetDate: string;
      targetDateReadable: string;
      dateIndicator: ConciergeDateIndicator;
      dateStatusLabel: string;
      savedToSheet: boolean;
      emailSent: boolean;
      emailQueued?: boolean;
      siteVisitDateReadable?: string;
      siteVisitStatus?: SiteVisitFlowStatus;
      bookingAutoFillHref: string;
    }
  | {
      type: 'package_showcase';
      title: string;
      subtitle: string;
      initialPackageId?: string;
      packages: VisualPackageCardItem[];
    }
  | {
      type: 'facility_showcase';
      title: string;
      subtitle: string;
      initialFacilityId?: string;
      facilities: VisualFacilityCardItem[];
    }
  | {
      type: 'booking_guide';
      title: string;
      subtitle: string;
      visitingHours: string;
      location: string;
      ticketNumber?: string;
      targetDateReadable?: string;
      steps: Array<{ number: string; title: string; detail: string }>;
      bookingHref: string;
      contactHref: string;
    };

export type ConversationSummary = {
  stage: string;
  revision: number;
  status: string;
  previousStatus?: string;
  statusObservedAt?: string;
  statusExpiresAt?: string;
  name?: string;
  firstName?: string;
  contact?: string;
  email?: string;
  phone?: string;
  ticketNumber?: string;
  eventType?: string;
  packageName?: string;
  bookingReference?: string;
  date?: string;
  venue?: string;
  timePreference?: string;
  guests?: number;
  awaiting?: string;
  inquiryMode?: boolean;
  inquiryFinalized?: boolean;
  inquiryStep?: GuidedInquiryStepKey;
  directBookingMode?: boolean;
  directBookingStep?: GuidedBookingStepKey;
  includeSiteVisitWithInquiry?: boolean;
  siteVisitStatus?: SiteVisitFlowStatus;
  siteVisitDate?: string;
  siteVisitTimeSlot?: string;
  siteVisitReference?: string;
  siteVisitPreference?: 'same_day' | 'other_day';
  startedAt?: string;
  expiresAt: string;
};

export type ChatReply = {
  kind:
    | 'answer'
    | 'handoff'
    | 'greeting'
    | 'discovery'
    | 'objection'
    | 'scope'
    | 'booking'
    | 'escalation';
  message: string;
  sources: Array<{ title: string; excerpt: string; href: string }>;
  suggestions: string[];
  actions?: ReceptionistAction[];
  links?: ChatReplyLink[];
  widget?: ChatReplyWidget;
  context?: ConversationSummary;
  fallbackActive?: boolean;
  degradedNotice?: string;
  sessionReset?: boolean;
  flowCompleted?: boolean;
};

export type PublicFaq = { id: string; question: string; answer: string; tags?: string[] };
