/* Supabase Edge Function: send-reschedule-email tells a student their pick-up appointment is unavailable
 and clears the saved schedule so the student can choose a new date themselves. */

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Change date format to MM/DD/YYYY, e.g. "12/05/2026"
const formatDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : iso;
};

// Hide Email
const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "You must be signed in." }, 401);

    /* Acts as the signed-in user, so the database functions can check their role.
     No service-role key is needed. */
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return json({ error: "You must be signed in." }, 401);
    }

    // Validate input. Only the request id and an optional note come from the browser.
    const body = await req.json().catch(() => ({}));
    const requestId =
      typeof body.requestId === "string" ? body.requestId.trim() : "";
    const note =
      typeof body.note === "string" ? body.note.trim().slice(0, 200) : "";
    if (!requestId || requestId.length > 64) {
      return json({ error: "A valid request id is required." }, 400);
    }

    /* RPC: checks the caller is Registrar/Admin, validates the request, clears the
     appointment and returns the details for the email. */
    const { data: notice, error: noticeError } = await supabase.rpc(
      "begin_unavailable_notice",
      { p_request_id: requestId },
    );
    if (noticeError) {
      const status =
        noticeError.code === "42501"
          ? 403 // not allowed
          : noticeError.code === "P0002"
            ? 404 // request not found
            : noticeError.code === "P0001"
              ? 400 // validation message
              : 500;
      if (status === 500) console.error(noticeError);
      return json(
        {
          error:
            status === 500
              ? "Could not clear the appointment."
              : noticeError.message,
        },
        status,
      );
    }

    // Send through EmailJS. The template shows the date that is no longer available
    const privateKey = Deno.env.get("EMAILJS_PRIVATE_KEY");
    let emailOk = false;
    let failure = "";
    try {
      const emailResponse = await fetch(
        "https://api.emailjs.com/api/v1.0/email/send",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            service_id: Deno.env.get("EMAILJS_SERVICE_ID"),
            template_id: Deno.env.get("EMAILJS_TEMPLATE_ID"),
            user_id: Deno.env.get("EMAILJS_PUBLIC_KEY"),
            ...(privateKey ? { accessToken: privateKey } : {}),
            template_params: {
              recipient_email: notice.studentEmail,
              recipient_name: notice.studentName,
              request_id: notice.requestId,
              document_type: notice.documentType,
              pickup_date: formatDate(notice.pickupDate),
              time_slot: notice.pickupTimeSlot,
              note: note ? `Note from the Registrar: ${note}` : "",
            },
          }),
        },
      );
      emailOk = emailResponse.ok;
      if (!emailOk)
        failure = `(${emailResponse.status}): ${await emailResponse.text()}`;
    } catch (err) {
      failure = String(err);
    }

    if (!emailOk) {
      // The student wasn't told, so put the appointment back (unless a new one was set meanwhile)
      console.error("EmailJS error", failure);
      const { error: restoreError } = await supabase.rpc(
        "restore_pickup_schedule",
        {
          p_request_id: notice.requestId,
          p_date: notice.pickupDate,
          p_slot: notice.pickupTimeSlot,
        },
      );
      if (restoreError) console.error("Restore failed", restoreError);
      return json(
        {
          error: restoreError
            ? `Email service error ${failure}. The appointment could not be restored, so please set it again.`
            : `Email service error ${failure}. The appointment was not changed.`,
        },
        502,
      );
    }

    return json({ sent: true, to: maskEmail(notice.studentEmail) });
  } catch (err) {
    console.error(err);
    return json({ error: "Unexpected error while sending the email." }, 500);
  }
});
