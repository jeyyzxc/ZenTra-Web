export const MAX_OCULAR_CLIENTS_PER_HOUR = 2;
export const OCULAR_SHARED_DURATION_MINUTES = 30;

/**
 * Official hourly ocular visit slots derived strictly from Contact Us visiting hours:
 * - Tuesdays to Saturdays: 10:00 AM to 6:00 PM (10:00 AM – 5:00 PM hourly start blocks)
 * - Sundays: 2:00 PM to 6:00 PM (2:00 PM – 5:00 PM hourly start blocks)
 * - Mondays: Closed for venue maintenance
 */
export const OCULAR_WEEKDAY_SLOTS = [
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '1:00 PM',
  '2:00 PM',
  '3:00 PM',
  '4:00 PM',
  '5:00 PM',
] as const;

export const OCULAR_SUNDAY_SLOTS = ['2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'] as const;

const OCULAR_WINDOW_LABELS: Record<string, string> = {
  '10:00 AM': '10:00 AM – 11:00 AM',
  '11:00 AM': '11:00 AM – 12:00 PM',
  '12:00 PM': '12:00 PM – 1:00 PM',
  '1:00 PM': '1:00 PM – 2:00 PM',
  '2:00 PM': '2:00 PM – 3:00 PM',
  '3:00 PM': '3:00 PM – 4:00 PM',
  '4:00 PM': '4:00 PM – 5:00 PM',
  '5:00 PM': '5:00 PM – 6:00 PM',
};

export function getOcularSlotsForWeekday(weekday: number): readonly string[] {
  if (weekday === 1) return [];
  if (weekday === 0) return OCULAR_SUNDAY_SLOTS;
  return OCULAR_WEEKDAY_SLOTS;
}

export function getOcularWindowLabel(slot: string): string {
  return OCULAR_WINDOW_LABELS[slot] ?? slot;
}

export interface OcularTimeSlotAvailability {
  readonly slot: string;
  readonly windowLabel: string;
  readonly bookedCount: number;
  readonly maxClients: number;
  readonly remainingSpots: number;
  readonly isShared: boolean;
  readonly isFull: boolean;
  readonly durationNote: string;
}

export interface OcularDateSlotsResponse {
  readonly date: string;
  readonly isClosed: boolean;
  readonly closedReason?: string;
  readonly hoursLabel: string;
  readonly maxClientsPerHour: number;
  readonly sharedDurationMinutes: number;
  readonly slots: readonly OcularTimeSlotAvailability[];
  readonly availableSlots: readonly OcularTimeSlotAvailability[];
  readonly fullSlotCount: number;
}
