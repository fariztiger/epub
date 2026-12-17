"use client";

import { AlertTriangle, CheckCircle2, Download, Info, Loader2, X, XCircle } from "lucide-react";
import type { PackageReport, ValidationIssue } from "@/lib/epubValidator";

export interface Report {
  status: "running" | "blocked" | "failed" | "done";
  issues: ValidationIssue[];
  pkg?: PackageReport;
  fileName?: string;
  blob?: Blob;
}

interface Props {
  report: Report;
  onClose: () => void;
  onDownloadAgain: () => void;
}

function fmtSize(n: number): string {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

export default function ReportModal({ report, onClose, onDownloadAgain }: Props) {
  const errors = report.issues.filter((i) => i.level === "error");
  const warnings = report.issues.filter((i) => i.level === "warning");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="EPUB validation report">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-5">
          <div className="flex items-center gap-3">
            {report.status === "running" && <Loader2 className="animate-spin text-indigo-600" />}
            {report.status === "done" && <CheckCircle2 className="text-emerald-600" />}
            {(report.status === "blocked" || report.status === "failed") && <XCircle className="text-red-600" />}
            <div>
              <h2 className="text-lg font-semibold">
                {report.status === "running" && "Building your EPUB…"}
                {report.status === "done" && "EPUB built & validated"}
                {report.status === "blocked" && "Fix these issues first"}
                {report.status === "failed" && "Validation failed"}
              </h2>
              {report.status === "done" && report.pkg && (
                <p className="text-xs text-slate-500">
                  {report.fileName} · {report.pkg.fileCount} files · {fmtSize(report.pkg.sizeBytes)}
                </p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-sm">
          {errors.length > 0 && (
            <ul className="space-y-1.5">
              {errors.map((i, n) => (
                <li key={n} className="flex gap-2 rounded-lg bg-red-50 p-2.5 text-red-800"><XCircle size={16} className="mt-0.5 shrink-0" /> {i.message}</li>
              ))}
            </ul>
          )}
          {warnings.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Warnings</p>
              <ul className="space-y-1.5">
                {warnings.map((i, n) => (
                  <li key={n} className="flex gap-2 rounded-lg bg-amber-50 p-2.5 text-amber-900"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> {i.message}</li>
                ))}
              </ul>
            </div>
          )}
          {report.pkg && report.pkg.checks.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Package checks passed ({report.pkg.checks.length})</p>
              <ul className="space-y-1">
                {report.pkg.checks.map((c) => (
                  <li key={c} className="flex gap-2 text-slate-600"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" /> {c}</li>
                ))}
              </ul>
            </div>
          )}
          {report.status === "done" && (
            <p className="flex gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
              <Info size={14} className="mt-0.5 shrink-0" />
              Your download should have started. Before uploading to a retailer, you can double-check the file with the free EPUBCheck tool or Kindle Previewer.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
          {report.status === "done" && (
            <button onClick={onDownloadAgain} className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
              <Download size={15} /> Download again
            </button>
          )}
          <button onClick={onClose} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            {report.status === "done" ? "Done" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
