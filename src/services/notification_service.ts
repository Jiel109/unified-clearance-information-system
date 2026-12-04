import { supabase } from "./auth_service";

export const notificationService = {
  async sendRescheduleNotice(
    requestId: string,
    note?: string,
  ): Promise<string> {
    const { data, error } = await supabase.functions.invoke(
      "send-reschedule-email",
      { body: { requestId, note } },
    );

    if (error) {
      // For non-2xx replies the function's own message is in the response body
      let message = error.message || "Failed to send the notification email.";
      try {
        const body = await (error as any).context?.json();
        if (body?.error || body?.message) message = body.error || body.message;
      } catch {}
      throw new Error(message);
    }

    return (data as { to?: string } | null)?.to ?? "";
  },
};
