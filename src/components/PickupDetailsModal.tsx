import React, { useEffect, useRef, useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import type { DocumentRequest } from "../types";
import { StatusBadge } from "./StatusBadge";
import { downloadElementAsImage, printElement } from "../utils/slipExport";

interface Props {
  isOpen: boolean;
  request: DocumentRequest | null;
  onClose: () => void;
}

// "2026-12-05" -> "12/05/2026"
const formatDisplayDate = (iso?: string | null): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[2]}/${m[3]}/${m[1]}` : (iso ?? "");
};

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex justify-between gap-4 py-2 border-b border-slate-100 text-sm">
    <dt className="text-slate-500">{label}</dt>
    <dd className="font-medium text-slate-800 text-right">{children}</dd>
  </div>
);

// Payment slip / pick-up details for one document request.
export const PickupDetailsModal: React.FC<Props> = ({
  isOpen,
  request,
  onClose,
}) => {
  const slipRef = useRef<HTMLDivElement>(null); // the part that is printed / saved as an image
  const [isSaving, setIsSaving] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Escape closes the dialog
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  // Clear any old error when a different slip is opened
  useEffect(() => {
    setExportError(null);
  }, [isOpen, request?.id]);

  if (!isOpen || !request) return null;

  const hasSchedule = Boolean(request.pickupDate && request.pickupTimeSlot);

  const handlePrint = () => {
    if (slipRef.current) {
      printElement(slipRef.current, `Payment Slip - ${request.id}`);
    }
  };

  const handleDownload = async () => {
    if (!slipRef.current) return;
    try {
      setIsSaving(true);
      setExportError(null);
      await downloadElementAsImage(
        slipRef.current,
        `PaymentSlip-${request.id}`,
      );
    } catch {
      setExportError(
        "Couldn't create the image. Please try Print Slip instead.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pickup-details-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden max-h-[90vh] overflow-y-auto"
      >
        {/* Everything inside this block is what gets printed / saved as an image */}
        <div ref={slipRef} className="bg-white">
          <div className="bg-[#002d62] text-white px-6 py-4 border-b-2 border-[#fec810]">
            <h3 id="pickup-details-title" className="font-bold text-lg">
              Document Pick-up Slip
            </h3>
            <p className="text-[11px] text-blue-200">
              Unified Clearance Information System
            </p>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex justify-between items-center gap-3">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">
                  Request Reference
                </div>
                <div className="text-lg font-bold text-[#002d62]">
                  {request.id}
                </div>
              </div>
              <StatusBadge status={request.status} />
            </div>

            <dl>
              <Row label="Student">{request.studentName}</Row>
              <Row label="Student ID">{request.studentId}</Row>
              <Row label="Document">{request.documentType}</Row>
              <Row label="Date Submitted">{request.submittedAt}</Row>
            </dl>

            <div className="border-l-4 border-[#002d62] bg-blue-50 p-3 text-sm">
              <div className="text-[11px] font-bold text-[#002d62] uppercase mb-1">
                Pick-up Schedule
              </div>
              {hasSchedule ? (
                <div className="text-[#002d62] font-semibold">
                  {formatDisplayDate(request.pickupDate)} &bull;{" "}
                  {request.pickupTimeSlot}
                </div>
              ) : (
                <div className="text-slate-500">Not yet scheduled</div>
              )}
            </div>

            <p className="text-xs text-slate-500">
              Please present this slip at the Registrar&apos;s Office on your
              pick-up date.
            </p>
          </div>
        </div>

        {exportError && (
          <p role="alert" className="px-6 pt-3 text-xs text-red-600">
            {exportError}
          </p>
        )}

        <div className="px-6 pb-6 pt-4 flex flex-wrap justify-end gap-3 border-t">
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 border border-[#002d62] text-[#002d62] hover:bg-blue-50 rounded-lg text-sm font-semibold inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Print Slip</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={isSaving}
            className="px-4 py-2 border border-[#002d62] text-[#002d62] hover:bg-blue-50 disabled:opacity-50 rounded-lg text-sm font-semibold inline-flex items-center gap-2"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Download className="w-4 h-4 shrink-0" />
            )}
            <span className="whitespace-nowrap">
              {isSaving ? "Saving..." : "Download as Image"}
            </span>
          </button>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="px-5 py-2 bg-[#002d62] text-[#fec810] font-bold rounded-lg text-sm hover:bg-[#001f44] transition shadow"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default PickupDetailsModal;
