import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { adminService } from "../services/admin_service";
import {
  MAX_UPLOAD_ROWS,
  buildTemplateCsv,
  downloadTextFile,
  parseStudentCsv,
  type ParsedStudentCsv,
} from "../utils/studentCsv";

/* The database hashes a password for every new account, which is slow, so the file is sent
 in small batches (this also gives the progress bar something to show). */
const BATCH_SIZE = 25;
const MAX_FILE_BYTES = 1024 * 1024; // 1 MB is far more than 500 students need

interface Props {
  // Called when an upload has finished so the account list can refresh
  onUploaded: () => void | Promise<void>;
}

interface FailedRow {
  row: number | null;
  username: string | null;
  message: string;
}

const readFileText = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsText(file);
  });

export const BulkStudentUpload: React.FC<Props> = ({ onUploaded }) => {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedStudentCsv | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summary, setSummary] = useState<{
    created: number;
    failed: FailedRow[];
  } | null>(null);

  const clear = () => {
    setFileName(null);
    setParsed(null);
    setSummary(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setSummary(null);
    if (!file) {
      clear();
      return;
    }

    setFileName(file.name);
    if (file.size > MAX_FILE_BYTES) {
      setParsed({
        rows: [],
        problems: [],
        fatal: "The file is too large (maximum 1 MB).",
      });
      return;
    }
    if (/\.xlsx?$/i.test(file.name)) {
      setParsed({
        rows: [],
        problems: [],
        fatal:
          'Excel files (.xls / .xlsx) are not supported. In Excel choose File > Save As > "CSV UTF-8 (Comma delimited)" and upload that file.',
      });
      return;
    }

    try {
      setParsed(parseStudentCsv(await readFileText(file)));
    } catch (err: any) {
      setParsed({
        rows: [],
        problems: [],
        fatal: err.message || "The file could not be read.",
      });
    }
  };

  const handleUpload = async () => {
    if (!parsed || parsed.rows.length === 0 || isUploading) return;

    const rows = parsed.rows;
    const failed: FailedRow[] = [];
    let created = 0;

    setIsUploading(true);
    setSummary(null);
    setProgress({ done: 0, total: rows.length });

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      try {
        const res = await adminService.bulkCreateStudents(batch);
        for (const r of res) {
          if (r.ok) created += 1;
          else
            failed.push({
              row: r.row,
              username: r.username,
              message: r.error || "Failed.",
            });
        }
        setProgress({
          done: Math.min(i + BATCH_SIZE, rows.length),
          total: rows.length,
        });
      } catch (err: any) {
        // The whole request failed (no permission, network, etc.) and stops and reports what is left
        for (const r of rows.slice(i)) {
          failed.push({
            row: r.row,
            username: r.username,
            message: `Not uploaded: ${err.message || "the upload was interrupted."}`,
          });
        }
        break;
      }
    }

    failed.sort((a, b) => (a.row ?? 0) - (b.row ?? 0));
    setSummary({ created, failed });
    setParsed(null);
    setFileName(null);
    if (fileInput.current) fileInput.current.value = "";
    setIsUploading(false);

    if (created > 0) await onUploaded();
  };

  const readyCount = parsed?.rows.length ?? 0;
  const problemCount = parsed?.problems.length ?? 0;

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <h3 className="text-sm font-bold text-slate-800 uppercase flex items-center gap-2 border-b pb-2">
        <Upload size={16} className="text-[#002d62]" />
        Bulk Upload Students
      </h3>

      <p className="text-xs text-slate-500">
        Add up to {MAX_UPLOAD_ROWS} {""} student accounts at once from a CSV
        file. Download the template, change the mock values of the first entry
        then fill up the fields. Save it as <strong>CSV</strong>, then upload it
        here. Leave <em>password</em> blank to use the student number as the
        default password.
      </p>

      <button
        type="button"
        onClick={() =>
          downloadTextFile("student-accounts-template.csv", buildTemplateCsv())
        }
        className="w-full py-2 border border-[#002d62] text-[#002d62] hover:bg-blue-50 font-semibold rounded-lg text-xs transition flex items-center justify-center gap-2"
      >
        <Download size={14} className="shrink-0" />
        <span>Download CSV Template</span>
      </button>

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
          CSV File
        </label>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          aria-label="Student CSV file"
          disabled={isUploading}
          onChange={handleFile}
          className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-[#002d62] file:font-semibold hover:file:bg-slate-200 disabled:opacity-50"
        />
      </div>

      {/* Result of checking the file */}
      {parsed?.fatal && (
        <div
          role="alert"
          className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-start gap-2"
        >
          <ShieldAlert size={16} className="shrink-0 mt-0.5" />
          <span>{parsed.fatal}</span>
        </div>
      )}

      {parsed && !parsed.fatal && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 break-all">{fileName}</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
              {readyCount} ready
            </span>
            {problemCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                {problemCount} with problems
              </span>
            )}
          </div>

          {problemCount > 0 && (
            <div>
              <p className="text-slate-500 mb-1">
                These rows will be skipped. Fix them in your file and upload
                again.
              </p>
              <ul
                aria-label="Rows with problems"
                className="max-h-40 overflow-y-auto border border-rose-100 bg-rose-50/50 rounded-lg divide-y divide-rose-100"
              >
                {parsed.problems.map((p) => (
                  <li key={p.row} className="px-3 py-1.5 text-rose-800">
                    <span className="font-bold">Row {p.row}:</span> {p.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleUpload}
              disabled={readyCount === 0 || isUploading}
              className="flex-1 py-2.5 bg-[#002d62] hover:bg-[#001f44] disabled:opacity-50 disabled:cursor-not-allowed text-[#fec810] font-bold rounded-lg text-sm transition flex items-center justify-center gap-2 shadow"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <FileUp className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isUploading
                  ? `Uploading ${progress.done} of ${progress.total}...`
                  : `Upload ${readyCount} Student${readyCount === 1 ? "" : "s"}`}
              </span>
            </button>
            <button
              type="button"
              onClick={clear}
              disabled={isUploading}
              className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50 font-semibold disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Result of the upload */}
      {summary && (
        <div role="status" className="space-y-2 text-xs">
          {summary.created > 0 && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>
                {summary.created} student account
                {summary.created === 1 ? "" : "s"} created.
              </span>
            </div>
          )}
          {summary.failed.length > 0 && (
            <div>
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
                <ShieldAlert size={16} className="shrink-0" />
                <span>
                  {summary.failed.length} row
                  {summary.failed.length === 1 ? "" : "s"} could not be created.
                </span>
              </div>
              <ul
                aria-label="Rows that failed"
                className="mt-2 max-h-40 overflow-y-auto border border-rose-100 bg-rose-50/50 rounded-lg divide-y divide-rose-100"
              >
                {summary.failed.map((f, i) => (
                  <li
                    key={`${f.row}-${i}`}
                    className="px-3 py-1.5 text-rose-800"
                  >
                    <span className="font-bold">
                      {f.row ? `Row ${f.row}` : "Row ?"}
                      {f.username ? ` (${f.username})` : ""}:
                    </span>{" "}
                    {f.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BulkStudentUpload;
