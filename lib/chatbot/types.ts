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

export type SiteVisitFlowStatus =
  'prompted' | 'awaiting_timing' | 'awaiting_date' | 'scheduled' | 'declined';

export type ReceptionistAction = {
  type:
    | 'start_booking'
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
    | 'submit_inquiry_profile'
    | 'select_event_type'
    | 'select_inquiry_package'
    | 'compare_packages'
    | 'select_guests'
    | 'select_event_date'
    | 'previous_inquiry_step'
    | 'restart_inquiry'
    | 'site_visit_decision'
    | 'site_visit_timing'
    | 'select_site_visit_date'
    | 'edit_inquiry_details'
    | 'show_calendar';
  label: string;
  value?: string;
};

export type ChatReplyLink = {
  label: string;
  href: string;
  emphasis?: 'primary' | 'secondary';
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
      prefilledDate?: string;
      prefilledDateReadable?: string;
    }
  | {
      type: 'event_selector';
      firstName: string;
      selectedEvent?: string;
      canGoBack?: boolean;
      options: Array<{ id: string; label: string; tagline: string }>;
    }
  | {
      type: 'package_selector';
      firstName: string;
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
      mode: 'browse' | 'select_inquiry_date' | 'select_site_visit_date';
      canGoBack?: boolean;
      promptToInquire?: boolean;
      confirmedBookedDates: string[];
      activeInquiryDates: string[];
    }
  | {
      type: 'inquiry_summary';
      ticketNumber: string;
      fullName: string;
      firstName: string;
      email: string;
      phone: string;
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
  siteVisitStatus?: SiteVisitFlowStatus;
  siteVisitDate?: string;
  siteVisitPreference?: 'same_day' | 'other_day';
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
};

export type PublicFaq = { id: string; question: string; answer: string; tags?: string[] };
