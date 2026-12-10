import React, { useEffect, useState } from "react";
import { scheduleService, type RescheduleHistoryEntry } from "../services/schedule_service";

const fmtDate = (iso?: string | null): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[2]}/${m[3]}/${m[1]}` : "";
};

interface Props {
  requestId: string;
  refreshKey?: string;
}

export const RescheduleHistory: React.FC<Props> = ({ requestId, refreshKey }) => {
  const [entries, setEntries] = useState<RescheduleHistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setEntries(null);
    setError(null);
    scheduleService
      .getRescheduleHistory(requestId)
      .then((rows) => {
        if (!cancelled) setEntries(rows);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || "Failed to load the change history.");
      });
    return () => {
      cancelled = true;
    };
  }, [requestId, refreshKey]);

  return (
    <div className="pt-4 border-t border-slate-200 space-y-2 text-sm">
      <h4 className="text-xs font-bold text-slate-600 uppercase">Appointment History</h4>
      {error ? (
        <p role="alert" className="text-xs text-red-600">{error}</p>
      ) : entries === null ? (
        <p className="text-xs text-slate-400">Loading...</p>
      ) : entries.length === 0 ? (
        <p className="text-xs text-slate-400">No changes recorded yet.</p>
      ) : (
        <ul className="space-y-2 max-h-64 overflow-y-auto">
          {entries.map((e) => (
            <li key={e.id} className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-0.5">
              <div className="font-semibold text-slate-700">
                {e.oldDate ? `${fmtDate(e.oldDate)} → ` : "Set to "}
                {fmtDate(e.newDate)} ({e.newSlot})
              </div>
              <div className="text-slate-500">
                {e.changedByName || e.changedByRole} ({e.changedByRole}) &bull; {e.changedAt}
              </div>
              {e.reasonCategory && (
                <div className="text-slate-600">
                  Reason: <span className="font-medium">{e.reasonCategory}</span>
                  {e.reasonDetails ? ` – ${e.reasonDetails}` : ""}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};