import { supabase } from "./auth_service";
import type { RescheduleReason } from "../constants/reschedule";

export interface RescheduleHistoryEntry {
  id: string;
  changedAt: string;
  changedByRole: string;
  changedByName: string | null;
  oldDate: string | null;
  oldSlot: string | null;
  newDate: string;
  newSlot: string;
  reasonCategory: string | null;
  reasonDetails: string | null;
  counted: boolean;
}

export const scheduleService = {
  /* Reschedule or set a collection date and time window.
   `reason` is required by the database when a student changes an existing appointment. */
  async reschedulePickup(
    requestId: string,
    date: string,
    timeSlot: string,
    reason?: RescheduleReason
  ): Promise<void> {
    const { error } = await supabase.rpc("reschedule_pickup", {
      p_request_id: requestId,
      p_date: date,
      p_slot: timeSlot,
      p_reason_category: reason?.category ?? null,
      p_reason_details: reason?.details?.trim() || null,
    });

    if (error) {
      throw new Error(error.message || "Failed to update appointment slot.");
    }
  },

  // Who changed this appointment, when, and why (Registrar / Admin / the currently logged-in student).
  async getRescheduleHistory(requestId: string): Promise<RescheduleHistoryEntry[]> {
    const { data, error } = await supabase.rpc("get_reschedule_history", {
      p_request_id: requestId,
    });

    if (error) {
      throw new Error(error.message || "Failed to load the change history.");
    }
    return (data ?? []) as RescheduleHistoryEntry[];
  },

  // Mark a document collection request as completed.
  async closeCollection(requestId: string): Promise<void> {
    const { error } = await supabase.rpc("close_document_collection", {
      p_request_id: requestId,
    });

    if (error) {
      throw new Error(error.message || "Failed to confirm document release.");
    }
  },
};