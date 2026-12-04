import { supabase } from "./auth_service";
import type { DepartmentName, ClearanceStatus } from "../types";

export const clearanceService = {
  /* Record one department's decision on a request.
   The database function checks that the caller belongs to that department
   (or is an Admin) and updates the overall status only when appropriate. */
  async updateClearanceStatus(
    requestId: string,
    department: DepartmentName,
    status: ClearanceStatus,
    remarks: string,
  ): Promise<void> {
    const { error } = await supabase.rpc("update_department_clearance", {
      p_request_id: requestId,
      p_department: department,
      p_status: status,
      p_remarks: remarks.trim(),
    });

    if (error) {
      throw new Error(
        error.message || `Failed to record ${department} clearance.`,
      );
    }
  },
};
