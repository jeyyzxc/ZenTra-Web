export const TESTIMONY_MAX_EDITS = 3;
export const TESTIMONY_EDIT_WINDOW_HOURS = 24;
export const TESTIMONY_EDIT_COOLDOWN_SECONDS = 120;
export const TESTIMONY_IP_MAX_EDITS_PER_HOUR = 6;

export type TestimonyEditPolicy = {
  editsUsed: number;
  maxEdits: number;
  remainingEdits: number;
  editWindowEndsAt: string;
  nextEditAvailableAt: string | null;
  lockedReason: string | null;
};

export type PublicTestimony = {
  id: string;
  clientName: string;
  eventType: string;
  eventDate: string;
  packageName: string | null;
  overallRating: number;
  approachRating: number;
  foodRating: number;
  serviceRating: number;
  venueRating: number | null;
  communicationRating: number | null;
  comment: string;
  photoUrl: string | null;
  isFeatured: boolean;
  submittedAt: string;
  updatedAt?: string;
  isEdited?: boolean;
  canEdit?: boolean;
  editPolicy?: TestimonyEditPolicy;
};

export type PublicTestimoniesResponse = {
  testimonies: PublicTestimony[];
  filterOptions: {
    eventTypes: string[];
    packages: string[];
  };
  error?: string;
};
