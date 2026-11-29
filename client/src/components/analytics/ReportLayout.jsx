import React from 'react';
import { Download, Printer, FileSpreadsheet, FileText, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Enterprise Report Presentation Shell
 * Includes: Title, institution accreditation metadata, summary badges,
 * filter tags, print-ready styling, and export action bar (PDF, Excel, CSV, Print).
 */
export const ReportLayout = ({
  title,
  subtitle,
  reportCode = 'REP-ACAD-2026',
  generatedAt = new Date().toLocaleString('en-IN'),
  generatedBy = 'College Principal Portal',
  filtersApplied = [],
  summaryItems = [],
  onExportPdf,
  onExportExcel,
  onExportCsv,
  onPrint,
  children,
  className = '',
}) => {
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6 print:border-none print:shadow-none print:p-0 ${className}`}
    >
      {/* Official Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            Official Academic Report
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-2">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>

        {/* Export / Print Action Bar */}
        <div className="flex flex-wrap items-center gap-2 print:hidden self-start sm:self-auto">
          <Button
            size="xs"
            variant="secondary"
            icon={Printer}
            onClick={onPrint || (() => window.print())}
          >
            Print
          </Button>
          <Button
            size="xs"
            variant="secondary"
            icon={Download}
            onClick={onExportPdf}
            title="Export as PDF"
          >
            PDF
          </Button>
          <Button
            size="xs"
            variant="secondary"
            icon={FileSpreadsheet}
            onClick={onExportExcel}
            title="Export to Excel Spreadsheet"
          >
            Excel
          </Button>
          <Button
            size="xs"
            variant="secondary"
            icon={FileText}
            onClick={onExportCsv}
            title="Export raw CSV data"
          >
            CSV
          </Button>
        </div>
      </div>

      {/* Metadata Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-100 text-xs">
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Report Reference</span>
          <span className="font-mono font-bold text-slate-800">{reportCode}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Generated Timestamp</span>
          <span className="text-slate-700 font-medium">{generatedAt}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Origin Authority</span>
          <span className="text-slate-700 font-medium">{generatedBy}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Integrity Status</span>
          <span className="text-emerald-700 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Verified Record
          </span>
        </div>
      </div>

      {/* Active Filter Criteria Summary */}
      {filtersApplied.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-slate-500 font-medium">Applied Scope:</span>
          {filtersApplied.map((f, i) => (
            <span
              key={`rep-filter-${i}`}
              className="bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded text-[11px]"
            >
              <strong>{f.label}:</strong> {f.value}
            </span>
          ))}
        </div>
      )}

      {/* Summary KPI Cards inside report */}
      {summaryItems.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {summaryItems.map((item, idx) => (
            <div
              key={`sum-item-${idx}`}
              className="p-3 bg-white rounded-lg border border-slate-200 text-center"
            >
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                {item.label}
              </span>
              <span className="text-lg font-bold text-slate-900 font-mono mt-0.5 block">
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Main Report Body (Charts & Tables) */}
      <div className="space-y-6 pt-2">{children}</div>

      {/* Report Footer / Signature Area */}
      <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-4">
        <span>Confidential & Proprietary — For Internal Academic Administration Only.</span>
        <div className="flex items-center gap-8 text-slate-600">
          <div className="text-center">
            <div className="w-32 border-b border-slate-300 pb-8 mb-1" />
            <span>Prepared By</span>
          </div>
          <div className="text-center">
            <div className="w-32 border-b border-slate-300 pb-8 mb-1" />
            <span>Principal Approval</span>
          </div>
        </div>
      </div>
    </div>
  );
};
