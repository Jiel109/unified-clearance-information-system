import React, { useEffect, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import type { DocumentRequest, UserSession } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmationModal } from "../components/ConfirmationModal";
import { ConfirmActionModal } from "../components/ConfirmActionModal";
import { PickupDetailsModal } from "../components/PickupDetailsModal";
import { RescheduleHistory } from "../components/RescheduleHistory";
import {
  MAX_STUDENT_RESCHEDULES,
  REASON_DETAILS_MAX,
  RESCHEDULE_REASONS,
  type RescheduleReason,
  type RescheduleReasonCategory,
} from "../constants/reschedule";
import { FileText, Loader2, Mail } from "lucide-react";

// Date helpers. Dates are stored and sent to the database as YYYY-MM-DD
const pad = (n: number) => String(n).padStart(2, "0");

// Change date format to MM/DD/YYYY, e.g. "12/05/2026" (falls back to the raw value if it isn't a date)
const formatDisplayDate = (iso?: string | null): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[2]}/${m[3]}/${m[1]}` : (iso ?? "");
};

const toISODate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const fromISODate = (iso: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

// Monday to Friday only
const isWeekday = (d: Date): boolean => d.getDay() !== 0 && d.getDay() !== 6;

interface Props {
  session: UserSession;
  requests: DocumentRequest[];
  /* `reason` is sent only when a student changes an existing appointment. */
  onReschedule: (
    id: string,
    date: string,
    slot: string,
    reason?: RescheduleReason,
  ) => Promise<void>;
  onCloseCollection: (id: string) => Promise<void>;
  /* Emails the student that the appointment is unavailable and clears it.
   Resolves with the masked address the email was sent to. */
  onMarkUnavailable: (id: string, note: string) => Promise<string>;
}

export const SchedulingPage: React.FC<Props> = ({
  session,
  requests,
  onReschedule,
  onCloseCollection,
  onMarkUnavailable,
}) => {
  const isAuthorizedClerk =
    session.role === "Registrar" || session.role === "Admin";

  const isStudent = session.role === "Student";

  const eligibleRequests = requests.filter(
    (r) => r.status === "Ready for Pickup" || r.status === "Completed",
  );

  const [selectedId, setSelectedId] = useState<string>(
    eligibleRequests[0]?.id || "",
  );
  const [newDate, setNewDate] = useState<string>(""); // YYYY-MM-DD
  const [newSlot, setNewSlot] = useState<string>("09:00 AM - 10:00 AM");
  // Why a student is changing an existing appointment
  const [reasonCategory, setReasonCategory] = useState<
    RescheduleReasonCategory | ""
  >("");
  const [reasonDetails, setReasonDetails] = useState<string>("");
  const [rescheduleMessage, setRescheduleMessage] = useState<string | null>(
    null,
  );

  // Operation loading state trackers
  const [isRescheduling, setIsRescheduling] = useState<boolean>(false);
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<{
    id: string;
    studentName: string;
  } | null>(null);
  // The request whose payment slip / pick-up details modal is open
  const [detailsId, setDetailsId] = useState<string | null>(null);

  // Email notification state
  const [notifyNote, setNotifyNote] = useState<string>("");
  const [isNotifying, setIsNotifying] = useState<boolean>(false);
  /* The appointment the confirmation dialog is about (null = dialog closed).
   Captured when the dialog opens so its text stays put while the list refreshes. */
  const [notifyTarget, setNotifyTarget] = useState<{
    id: string;
    studentName: string;
    pickupDate: string;
    pickupTimeSlot: string;
  } | null>(null);
  const [notifyStatus, setNotifyStatus] = useState<{
    requestId: string;
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedReq =
    eligibleRequests.find((r) => r.id === selectedId) ??
    eligibleRequests[0] ??
    null;
  const hasSchedule = Boolean(selectedReq?.pickupTimeSlot);
  const detailsReq = eligibleRequests.find((r) => r.id === detailsId) ?? null;

  // A student changing an existing appointment needs a reason and uses one of their reschedules.
  const needsReason = isStudent && hasSchedule;
  const reschedulesUsed = selectedReq?.rescheduleCount ?? 0;
  const reschedulesLeft = Math.max(
    0,
    MAX_STUDENT_RESCHEDULES - reschedulesUsed,
  );
  const limitReached = needsReason && reschedulesLeft === 0;
  const reasonMissing =
    needsReason &&
    (reasonCategory === "" ||
      (reasonCategory === "Other" && reasonDetails.trim() === ""));

  // Start with a clean reason when another request is selected
  useEffect(() => {
    setReasonCategory("");
    setReasonDetails("");
  }, [selectedReq?.id]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const notifyBlockedReason =
    selectedReq && (!hasSchedule || !selectedReq.pickupDate)
      ? "No appointment is scheduled for this request."
      : selectedReq && selectedReq.status !== "Ready for Pickup"
        ? "Only requests that are Ready for Pickup can be changed."
        : null;

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq || !newDate || limitReached || reasonMissing) return;

    try {
      setIsRescheduling(true);
      const reason: RescheduleReason | undefined = needsReason
        ? {
            category: reasonCategory as RescheduleReasonCategory,
            details: reasonDetails.trim() || undefined,
          }
        : undefined;
      await onReschedule(selectedReq.id, newDate, newSlot, reason);

      const readableDate = new Date(`${newDate}T00:00:00`).toLocaleDateString(
        "en-US",
        {
          year: "numeric",
          month: "long",
          day: "numeric",
        },
      );

      setRescheduleMessage(
        `Request Reference: ${selectedReq.id}\nAssigned pick-up date: ${readableDate}\nTime slot: ${newSlot}` +
          (needsReason
            ? `\nReschedules remaining: ${Math.max(0, reschedulesLeft - 1)}`
            : ""),
      );
      setNewDate("");
      setReasonCategory("");
      setReasonDetails("");
    } catch (err: any) {
      alert(err.message || "Failed to update pick-up schedule.");
    } finally {
      setIsRescheduling(false);
    }
  };

  // Opens the confirmation dialog. Nothing is sent until the registrar confirms.
  const handleNotify = () => {
    if (
      !selectedReq ||
      !selectedReq.pickupDate ||
      !selectedReq.pickupTimeSlot
    ) {
      return;
    }
    setNotifyTarget({
      id: selectedReq.id,
      studentName: selectedReq.studentName,
      pickupDate: selectedReq.pickupDate,
      pickupTimeSlot: selectedReq.pickupTimeSlot,
    });
  };

  const handleConfirmNotify = async () => {
    if (!notifyTarget) return;
    const target = notifyTarget;

    try {
      setIsNotifying(true);
      setNotifyStatus(null);
      const sentTo = await onMarkUnavailable(target.id, notifyNote.trim());
      setNotifyNote("");
      setNotifyStatus({
        requestId: target.id,
        type: "success",
        text: `Email sent${sentTo ? ` to ${sentTo}` : ""}. The appointment was cleared.`,
      });
    } catch (err: any) {
      setNotifyStatus({
        requestId: target.id,
        type: "error",
        text: err.message || "Failed to send the email.",
      });
    } finally {
      setIsNotifying(false);
      setNotifyTarget(null);
    }
  };

  // Opens the confirmation dialog. The release happens only after confirming.
  const handleRelease = (requestId: string) => {
    const req = requests.find((r) => r.id === requestId);
    setReleaseTarget({ id: requestId, studentName: req?.studentName ?? "" });
  };

  const handleConfirmRelease = async () => {
    if (!releaseTarget) return;
    const requestId = releaseTarget.id;

    try {
      setReleasingId(requestId);
      await onCloseCollection(requestId);
    } catch (err: any) {
      alert(err.message || "Failed to release document.");
    } finally {
      setReleasingId(null);
      setReleaseTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Match the calendar popup to the app's navy theme */}
      <style>{`
        .react-datepicker__day--selected { background-color: #002d62; color: #fff; }
        .react-datepicker__day--selected:hover { background-color: #001f44; }
        .react-datepicker__day--today { font-weight: 700; }
      `}</style>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#002d62]">
            Scheduling Subsystem
          </h2>
          <p className="text-sm text-slate-500">
            Manage document release appointments, slot reservations, and final
            handover verification.
          </p>
        </div>
        <div className="bg-blue-50 border border-blue-200 text-[#002d62] px-3 py-1.5 rounded-lg text-xs font-bold">
          Queue: {eligibleRequests.length} Ready
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table & Mobile List View */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-800 flex justify-between items-center">
            <span>Document Collection Schedule</span>
            <span className="text-[11px] text-slate-500 font-normal">
              Click a record to manage appointment
            </span>
          </div>

          {/* Mobile Card Layout */}
          <div className="md:hidden divide-y divide-slate-200">
            {eligibleRequests.map((req) => (
              <div
                key={req.id}
                onClick={() => setSelectedId(req.id)}
                className={`p-4 space-y-2 cursor-pointer transition ${
                  selectedReq?.id === req.id ? "bg-blue-50/80" : ""
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="font-semibold text-sm text-[#002d62]">
                    {req.id}
                  </span>
                  <StatusBadge status={req.status} />
                </div>
                <div className="text-sm font-medium text-slate-800">
                  {req.studentName}
                </div>
                <div className="text-xs text-slate-500">
                  Date:{" "}
                  {req.pickupDate
                    ? formatDisplayDate(req.pickupDate)
                    : "Unscheduled"}{" "}
                  &bull; Time: {req.pickupTimeSlot || "N/A"}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setDetailsId(req.id);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#002d62] hover:underline"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>View Slip</span>
                </button>
                {isAuthorizedClerk && req.status === "Ready for Pickup" && (
                  <div className="pt-2">
                    <button
                      disabled={releasingId === req.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRelease(req.id);
                      }}
                      className="w-full text-xs bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-2 rounded-lg shadow-sm flex items-center justify-center gap-1.5"
                    >
                      {releasingId === req.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : null}
                      <span>
                        {releasingId === req.id
                          ? "Releasing..."
                          : "Mark Released"}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            {eligibleRequests.length === 0 && (
              <p className="p-8 text-center text-xs text-slate-400">
                No requests are eligible for collection yet.
              </p>
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto flex-1">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-3 px-4">Request Ref</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Document Type</th>
                  <th className="py-3 px-4">Assigned Pick-up</th>
                  <th className="py-3 px-4">Time Window</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Details</th>
                  {isAuthorizedClerk && <th className="py-3 px-4">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {eligibleRequests.map((req) => (
                  <tr
                    key={req.id}
                    onClick={() => setSelectedId(req.id)}
                    className={`cursor-pointer transition hover:bg-blue-50/50 ${
                      selectedReq?.id === req.id
                        ? "bg-blue-50/80 font-medium"
                        : ""
                    }`}
                  >
                    <td className="py-3 px-4 text-[#002d62] font-semibold">
                      {req.id}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">
                      {req.studentName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {req.documentType}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {req.pickupDate
                        ? formatDisplayDate(req.pickupDate)
                        : "Unscheduled"}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {req.pickupTimeSlot || "N/A"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailsId(req.id);
                        }}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#002d62] hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>View Slip</span>
                      </button>
                    </td>
                    {isAuthorizedClerk && (
                      <td className="py-3 px-2 text-right whitespace-nowrap">
                        {req.status === "Ready for Pickup" ? (
                          <button
                            disabled={releasingId === req.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRelease(req.id);
                            }}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-3 py-1.5 rounded-lg shadow-sm transition"
                          >
                            {releasingId === req.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : null}
                            <span>
                              {releasingId === req.id
                                ? "Releasing..."
                                : "Mark Released"}
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            Dispatched
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {eligibleRequests.length === 0 && (
                  <tr>
                    <td
                      colSpan={isAuthorizedClerk ? 8 : 7}
                      className="py-12 text-center text-xs text-slate-400"
                    >
                      No cleared documents ready for collection scheduling.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Reschedule Control Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-2">
            {hasSchedule
              ? "Reschedule Pick-up Appointment"
              : "Schedule Appointment"}
          </h3>

          {selectedReq ? (
            <>
              <form onSubmit={handleReschedule} className="space-y-4 text-sm">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
                  <div>
                    <span className="text-slate-500">Target Request:</span>{" "}
                    <span className="font-bold text-[#002d62]">
                      {selectedReq.id}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Student:</span>{" "}
                    <span className="font-medium text-slate-700">
                      {selectedReq.studentName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Document:</span>{" "}
                    <span className="font-medium text-slate-700">
                      {selectedReq.documentType}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Current Slot:</span>{" "}
                    <span className="font-medium text-slate-700">
                      {selectedReq.pickupDate
                        ? `${formatDisplayDate(selectedReq.pickupDate)} (${selectedReq.pickupTimeSlot})`
                        : "N/A"}
                    </span>
                  </div>
                </div>

                {needsReason && (
                  <div
                    role="status"
                    className={`p-3 rounded-lg border text-xs font-medium ${
                      limitReached
                        ? "bg-red-50 border-red-200 text-red-700"
                        : "bg-amber-50 border-amber-200 text-amber-800"
                    }`}
                  >
                    {limitReached
                      ? `You have used all ${MAX_STUDENT_RESCHEDULES} reschedules for this request. Please contact the Registrar's Office if you still need a change.`
                      : `Reschedules used: ${reschedulesUsed} of ${MAX_STUDENT_RESCHEDULES}`}
                  </div>
                )}

                <fieldset disabled={limitReached} className="space-y-4 min-w-0">
                  <div>
                    <label
                      htmlFor="pickup-date"
                      className="block text-xs font-bold text-slate-600 uppercase mb-1"
                    >
                      Pick-up Date
                    </label>
                    <DatePicker
                      id="pickup-date"
                      selected={fromISODate(newDate)}
                      onChange={(d: Date | null) =>
                        setNewDate(d ? toISODate(d) : "")
                      }
                      dateFormat="MM/dd/yyyy"
                      placeholderText="MM/DD/YYYY"
                      minDate={today}
                      filterDate={isWeekday}
                      autoComplete="off"
                      required
                      wrapperClassName="w-full"
                      className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-[#002d62] outline-none text-sm text-slate-800"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Saturdays and Sundays are not available.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Collection Time Window
                    </label>
                    <select
                      aria-label="Available Slot"
                      value={newSlot}
                      onChange={(e) => setNewSlot(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-[#002d62] outline-none text-sm font-medium text-slate-800"
                    >
                      <option value="09:00 AM - 10:00 AM">
                        09:00 AM - 10:00 AM
                      </option>
                      <option value="10:00 AM - 11:00 AM">
                        10:00 AM - 11:00 AM
                      </option>
                      <option value="01:00 PM - 02:00 PM">
                        01:00 PM - 02:00 PM
                      </option>
                      <option value="03:00 PM - 04:00 PM">
                        03:00 PM - 04:00 PM
                      </option>
                    </select>
                  </div>

                  {needsReason && (
                    <div className="space-y-2">
                      <label
                        htmlFor="reschedule-reason"
                        className="block text-xs font-bold text-slate-600 uppercase"
                      >
                        Reason for Rescheduling
                      </label>
                      <select
                        id="reschedule-reason"
                        value={reasonCategory}
                        onChange={(e) =>
                          setReasonCategory(
                            e.target.value as RescheduleReasonCategory | "",
                          )
                        }
                        required
                        className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-[#002d62] outline-none text-sm font-medium text-slate-800"
                      >
                        <option value="">Select a reason...</option>
                        {RESCHEDULE_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        aria-label="Reason details"
                        value={reasonDetails}
                        onChange={(e) => setReasonDetails(e.target.value)}
                        maxLength={REASON_DETAILS_MAX}
                        required={reasonCategory === "Other"}
                        placeholder={
                          reasonCategory === "Other"
                            ? "Please describe your reason"
                            : "Details (optional)"
                        }
                        className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-[#002d62] outline-none"
                      />
                    </div>
                  )}
                </fieldset>

                {needsReason && !limitReached && (
                  <p className="text-[11px] text-slate-500">
                    This will use 1 of your {reschedulesLeft} remaining{" "}
                    {reschedulesLeft === 1 ? "reschedule" : "reschedules"}.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isRescheduling || limitReached}
                  className="w-full py-2.5 bg-[#002d62] hover:bg-[#001f44] disabled:opacity-50 text-[#fec810] font-bold rounded-lg shadow text-sm transition flex items-center justify-center gap-2"
                >
                  {isRescheduling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  <span>
                    {isRescheduling
                      ? "Updating Calendar..."
                      : hasSchedule
                        ? "Confirm Reschedule"
                        : "Confirm Schedule"}
                  </span>
                </button>
              </form>

              {/* Email notification (Registrar / Admin only) */}
              {isAuthorizedClerk && (
                <div className="pt-4 border-t border-slate-200 space-y-2 text-sm">
                  <p className="text-xs text-slate-500">
                    If the student&apos;s appointment is unavailable, email them
                    and clear it so they can choose a new date themselves.
                  </p>
                  <input
                    type="text"
                    aria-label="Note to student"
                    value={notifyNote}
                    onChange={(e) => setNotifyNote(e.target.value)}
                    maxLength={200}
                    placeholder="Note to student (optional)"
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#002d62] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleNotify}
                    disabled={isNotifying || notifyBlockedReason !== null}
                    className="w-full py-2 border border-[#002d62] text-[#002d62] hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed font-semibold rounded-lg text-xs transition flex items-center justify-center gap-2"
                  >
                    {isNotifying ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Mail className="w-4 h-4 shrink-0" />
                    )}
                    <span className="whitespace-nowrap">
                      {isNotifying
                        ? "Sending..."
                        : "Mark Unavailable & Email Student"}
                    </span>
                  </button>
                  {notifyBlockedReason && (
                    <p className="text-[11px] text-slate-400">
                      {notifyBlockedReason}
                    </p>
                  )}
                  {notifyStatus?.requestId === selectedReq.id && (
                    <p
                      role="status"
                      className={`text-xs font-medium ${
                        notifyStatus.type === "success"
                          ? "text-emerald-700"
                          : "text-red-600"
                      }`}
                    >
                      {notifyStatus.text}
                    </p>
                  )}
                </div>
              )}

              {isAuthorizedClerk && (
                <RescheduleHistory
                  requestId={selectedReq.id}
                  refreshKey={`${selectedReq.pickupDate ?? ""}|${selectedReq.pickupTimeSlot ?? ""}`}
                />
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">
              Select an eligible request from the table to schedule or adjust
              pick-up windows.
            </p>
          )}
        </div>
      </div>

      <ConfirmActionModal
        isOpen={notifyTarget !== null}
        title="Mark Appointment Unavailable"
        confirmLabel="Send Email & Clear"
        processingLabel="Sending..."
        isProcessing={isNotifying}
        onConfirm={handleConfirmNotify}
        onCancel={() => setNotifyTarget(null)}
      >
        <p>
          Email <strong>{notifyTarget?.studentName}</strong> that their
          appointment on{" "}
          <strong>{formatDisplayDate(notifyTarget?.pickupDate)}</strong> (
          {notifyTarget?.pickupTimeSlot}) is unavailable?
        </p>
        <p className="mt-2 text-slate-500">
          The appointment will be removed so the student can choose a new date.
        </p>
      </ConfirmActionModal>

      <ConfirmActionModal
        isOpen={releaseTarget !== null}
        title="Confirm Document Release"
        confirmLabel="Mark Released"
        processingLabel="Releasing..."
        isProcessing={
          releaseTarget !== null && releasingId === releaseTarget.id
        }
        onConfirm={handleConfirmRelease}
        onCancel={() => setReleaseTarget(null)}
      >
        <p>
          Confirm document release for <strong>{releaseTarget?.id}</strong>
          {releaseTarget?.studentName ? ` (${releaseTarget.studentName})` : ""}?
        </p>
        <p className="mt-2 text-slate-500">
          This marks the clearance request as Completed.
        </p>
      </ConfirmActionModal>

      <PickupDetailsModal
        isOpen={detailsReq !== null}
        request={detailsReq}
        onClose={() => setDetailsId(null)}
      />

      <ConfirmationModal
        isOpen={rescheduleMessage !== null}
        onClose={() => setRescheduleMessage(null)}
        message={rescheduleMessage ?? ""}
      />
    </div>
  );
};