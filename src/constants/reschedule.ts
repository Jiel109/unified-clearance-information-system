// Rules for students rescheduling their own pick-up appointment.
export const MAX_STUDENT_RESCHEDULES = 3;
export const REASON_DETAILS_MAX = 200;

export const RESCHEDULE_REASONS = [
  "Emergency",
  "Illness",
  "Schedule Conflict",
  "Transportation Problem",
  "Other",
] as const;

export type RescheduleReasonCategory = (typeof RESCHEDULE_REASONS)[number];

export interface RescheduleReason {
  category: RescheduleReasonCategory;
  details?: string;
}