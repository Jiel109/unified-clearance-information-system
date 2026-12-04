import React from "react";
import type { DocumentRequest } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { FileDown } from "lucide-react";

interface Props {
  requests: DocumentRequest[];
}

// Applies only while printing, and only while this dashboard is open
const printStyles = `
@media print {
  /* A zero page margin leaves no room for the browser's header and footer */
  @page { size: landscape; margin: 0; }

  /* Hide everything except the report and its parent containers */
  body *:not(:has(#registrar-report)):not(#registrar-report):not(#registrar-report *) {
    display: none !important;
  }

  /* Remove the screen layout's spacing around the report */
  *:has(#registrar-report) {
    margin: 0 !important;
    padding: 0 !important;
    max-width: none !important;
    min-height: 0 !important;
    background: white !important;
  }

  #registrar-report {
    margin: 0 !important;
    padding: 0 10mm !important;
    border: 0 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }

  /* Show all columns instead of a scrollable area */
  #registrar-report,
  #registrar-report div {
    overflow: visible !important;
  }

  #registrar-report table {
    width: 100% !important;
    min-width: 0 !important;
  }

  #registrar-report th,
  #registrar-report td {
    padding-left: 4px !important;
    padding-right: 4px !important;
    font-size: 10px !important;
  }

  #registrar-report tr { break-inside: avoid; }
  #registrar-report span { white-space: nowrap; }

  /* Keep the header and status badge colors */
  #registrar-report * {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
`;

export const RegistrarDashboard: React.FC<Props> = ({ requests }) => {
  return (
    <div className="space-y-6">
      <style>{printStyles}</style>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#002d62]">Registrar Audit</h2>
          <p className="text-sm text-slate-500">
            Consolidated clearance statuses from departments preserving record
            integrity.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="border border-[#002d62] text-[#002d62] hover:bg-blue-50 font-semibold px-4 py-1.5 rounded-lg text-xs flex items-center gap-2"
        >
          <FileDown className="shrink-0" />
          <span>Export / Print Report</span>
        </button>
      </div>

      <div
        id="registrar-report"
        className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-xs">
            <thead className="bg-[#002d62] text-white uppercase tracking-wider">
              {/* Print-only title, which also gives each page a top margin */}
              <tr className="hidden print:table-row">
                <th
                  colSpan={9}
                  className="bg-white text-[#002d62] text-center pt-8 pb-4"
                >
                  Registrar Clearance Audit Report
                </th>
              </tr>
              <tr>
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-4 text-center">Library</th>
                <th className="py-3 px-4 text-center">Accounting</th>
                <th className="py-3 px-4 text-center">Guidance</th>
                <th className="py-3 px-4 text-center">MIS</th>
                <th className="py-3 px-4 text-center">Student Affairs</th>
                <th className="py-3 px-4">Overall Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {requests.map((req) => {
                const getStatus = (dept: string) =>
                  req.clearanceItems?.find((c) => c.department?.includes(dept))
                    ?.status || "Pending";

                return (
                  <tr key={req.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 font-bold text-[#002d62]">
                      {req.id}
                    </td>
                    <td className="py-3 px-4 font-medium">{req.studentName}</td>
                    <td className="py-3 px-4">{req.documentType}</td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={getStatus("Library")} />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={getStatus("Accounting")} />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={getStatus("Guidance")} />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={getStatus("MIS")} />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={getStatus("Affairs")} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={req.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {/* Print-only space at the bottom of each page */}
            <tfoot className="hidden print:table-footer-group">
              <tr>
                <td colSpan={9} className="h-10" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};