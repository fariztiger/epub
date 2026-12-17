"use client";

import Link from "next/link";
import { useMemo, useRef } from "react";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { useBook } from "@/lib/useBook";
import { buildPrintDocument } from "@/lib/bookRenderer";
import type { TrimSize } from "@/lib/types";

const TRIMS: { id: TrimSize; label: string }[] = [
  { id: "5x8", label: "5 × 8 in" },
  { id: "5.5x8.5", label: "5.5 × 8.5 in" },
  { id: "6x9", label: "6 × 9 in" },
];

export default function PrintPage() {
  const api = useBook();
  const frame = useRef<HTMLIFrameElement>(null);
  const doc = useMemo(() => (api.book ? buildPrintDocument(api.book) : ""), [api.book]);

  if (!api.book) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        <Loader2 className="mr-2 animate-spin" /> Loading…
      </div>
    );
  }

  const book = api.book;

  return (
    <div className="flex h-screen flex-col bg-slate-200">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-300 bg-white px-4 py-2.5">
        <Link href="/" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
          <ArrowLeft size={16} /> Back to editor
        </Link>
        <h1 className="text-sm font-semibold">Print view · {book.metadata.title || "Untitled"}</h1>
        <div className="ml-auto flex items-center gap-3">
          <div className="flex rounded-lg bg-slate-100 p-0.5">
            {TRIMS.map((t) => (
              <button
                key={t.id}
                onClick={() => api.updateOptions({ trim: t.id })}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${book.options.trim === t.id ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => frame.current?.contentWindow?.print()}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Printer size={15} /> Print / Save as PDF
          </button>
        </div>
      </header>
      <p className="shrink-0 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
        Tip: in the print dialog choose “Save as PDF”, set margins to <b>Default</b> (the page size comes from the trim size) and turn off headers/footers. Chrome gives the best result.
      </p>
      <iframe ref={frame} title="Print preview" srcDoc={doc} className="min-h-0 flex-1 border-0" />
    </div>
  );
}
