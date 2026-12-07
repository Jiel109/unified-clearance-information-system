import React, { useEffect } from "react";
import { Loader2 } from "lucide-react";

interface Props {
  isOpen: boolean;
  title: string;
  children: React.ReactNode; // the message shown in the body
  confirmLabel?: string;
  processingLabel?: string;
  cancelLabel?: string;
  isProcessing?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<Props> = ({
  isOpen,
  title,
  children,
  confirmLabel = "Confirm",
  processingLabel = "Please wait...",
  cancelLabel = "Cancel",
  isProcessing = false,
  onConfirm,
  onCancel,
}) => {
  // Escape closes the dialog (unless it is busy)
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isProcessing) onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, isProcessing, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={() => {
        if (!isProcessing) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden"
      >
        <div className="bg-[#002d62] text-white px-6 py-4 flex justify-between items-center border-b-2 border-[#fec810]">
          <h3 id="confirm-action-title" className="font-bold text-lg">
            {title}
          </h3>
        </div>

        <div className="p-6 text-sm text-slate-700 leading-relaxed">
          {children}
        </div>

        <div className="px-6 pb-6 pt-4 flex justify-end gap-3 border-t">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            disabled={isProcessing}
            className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className="px-5 py-2 bg-[#002d62] text-[#fec810] font-bold rounded-lg text-sm hover:bg-[#001f44] transition shadow disabled:opacity-50 flex items-center gap-2"
          >
            {isProcessing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span className="whitespace-nowrap">
              {isProcessing ? processingLabel : confirmLabel}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmActionModal;