import React, { useState } from "react";
import type { DocumentRequest } from "../types";

// Fixed Mock Data for now: every document has the same fee and processing time
const FIXED_PRICE = 200; // pesos
const FIXED_PROCESSING_DAYS = "2-3 working days";

const DOCUMENTS: { value: string; price: number; processingDays: string }[] = [
  {
    value: "Transcript of Records (TOR)",
    price: FIXED_PRICE,
    processingDays: FIXED_PROCESSING_DAYS,
  },
  {
    value: "Certificate of Good Moral",
    price: FIXED_PRICE,
    processingDays: FIXED_PROCESSING_DAYS,
  },
  {
    value: "Registration Form / Cert. of Enrollment",
    price: FIXED_PRICE,
    processingDays: FIXED_PROCESSING_DAYS,
  },
  {
    value: "Diploma Reissue",
    price: FIXED_PRICE,
    processingDays: FIXED_PROCESSING_DAYS,
  },
];

// 200 -> "₱200.00"
const formatPeso = (amount: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    amount,
  );

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (docType: DocumentRequest["documentType"]) => void;
  initialDocType?: DocumentRequest["documentType"];
  title?: string;
  submitLabel?: string;
}

export const RequestModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSubmit,
  initialDocType = "Transcript of Records (TOR)",
  title = "Select Document to Request",
  submitLabel = "Request",
}) => {
  const [docType, setDocType] =
    useState<DocumentRequest["documentType"]>(initialDocType);

  if (!isOpen) return null;

  // Falls back to the first document if the stored type isn't in the list
  const selected = DOCUMENTS.find((d) => d.value === docType) ?? DOCUMENTS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(docType);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
        <div className="bg-[#002d62] text-white px-6 py-4 border-b-2 border-[#fec810]">
          <h3 className="font-bold text-lg">{title}</h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Select Document
            </label>
            <select
              aria-label="Select Document"
              value={docType}
              onChange={(e) =>
                setDocType(e.target.value as DocumentRequest["documentType"])
              }
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#002d62] outline-none text-sm font-medium"
            >
              {DOCUMENTS.map((doc) => (
                <option key={doc.value} value={doc.value}>
                  {doc.value}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="border border-slate-200 rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] font-bold text-slate-500 uppercase">
                Document Fee
              </div>
              <div className="text-sm font-bold text-[#002d62]">
                {formatPeso(selected.price)}
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] font-bold text-slate-500 uppercase">
                Processing Time
              </div>
              <div className="text-sm font-bold text-[#002d62]">
                {selected.processingDays}
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border-l-4 border-[#002d62] p-3 text-xs text-[#002d62] leading-relaxed">
            Submitting this request will automatically forward your record
            across 5 clearing departments: Library, Accounting, Guidance, MIS,
            and Student Affairs.
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#002d62] text-[#fec810] font-bold rounded-lg text-sm hover:bg-[#001f44] transition shadow"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
