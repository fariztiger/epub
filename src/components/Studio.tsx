"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { saveAs } from "file-saver";
import {
  AlertTriangle,
  BookMarked,
  Check,
  Download,
  FilePlus2,
  Loader2,
  Printer,
  Save,
  Upload,
} from "lucide-react";
import { useBook, normalizeBook } from "@/lib/useBook";
import { buildEpubBlob, downloadBlob, epubFileName, slugify } from "@/lib/epubGenerator";
import { preflight, validateEpubBlob } from "@/lib/epubValidator";
import Sidebar, { type View } from "./Sidebar";
import ChapterEditor from "./ChapterEditor";
import MetadataPanel from "./MetadataPanel";
import DesignPanel from "./DesignPanel";
import DevicePreview from "./DevicePreview";
import ReportModal, { type Report } from "./ReportModal";

type Pane = "structure" | "editor" | "preview";

export default function Studio() {
  const api = useBook();
  const { book, saveState } = api;
  const [view, setView] = useState<View | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>("editor");
  const [report, setReport] = useState<Report | null>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  if (!book) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        <Loader2 className="mr-2 animate-spin" /> Loading your manuscript…
      </div>
    );
  }

  const firstChapter = book.sections.find((s) => s.kind === "chapter") ?? book.sections.find((s) => s.kind !== "titlepage");
  const currentView: View = view ?? firstChapter?.id ?? "meta";
  const section = book.sections.find((s) => s.id === currentView);
  const currentPreview = previewId ?? firstChapter?.id ?? book.sections[0]?.id ?? "";

  function select(v: View) {
    setView(v);
    if (book!.sections.some((s) => s.id === v)) setPreviewId(v);
    setPane("editor");
  }

  async function exportEpub() {
    if (!book) return;
    const issues = preflight(book);
    if (issues.some((i) => i.level === "error")) {
      setReport({ status: "blocked", issues });
      return;
    }
    setReport({ status: "running", issues });
    try {
      // Let the modal paint before the (CPU-heavy) zip work.
      await new Promise((r) => setTimeout(r, 50));
      const blob = await buildEpubBlob(book);
      const pkg = await validateEpubBlob(blob, book);
      const all = [...issues, ...pkg.issues];
      if (pkg.issues.some((i) => i.level === "error")) {
        setReport({ status: "failed", issues: all, pkg });
        return;
      }
      const fileName = epubFileName(book);
      downloadBlob(blob, fileName);
      setReport({ status: "done", issues: all, pkg, fileName, blob });
    } catch (e) {
      setReport({ status: "failed", issues: [{ level: "error", message: `Unexpected error: ${(e as Error).message}` }] });
    }
  }

  function backup() {
    if (!book) return;
    saveAs(new Blob([JSON.stringify(book)], { type: "application/json" }), `${slugify(book.metadata.title || "book")}.openvellum.json`);
  }

  async function restore(file: File | undefined) {
    if (!file) return;
    try {
      const b = normalizeBook(JSON.parse(await file.text()));
      if (!b) throw new Error("bad file");
      if (window.confirm("Replace the current project with this backup?")) {
        api.replaceBook(b);
        setView(null);
        setPreviewId(null);
      }
    } catch {
      window.alert("That file is not a valid OpenVellum project backup.");
    }
    if (restoreRef.current) restoreRef.current.value = "";
  }

  const paneCls = (p: Pane) => `${pane === p ? "flex" : "hidden"} min-h-0 flex-col lg:flex`;

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><BookMarked size={18} /></span>
          <span className="text-lg font-semibold tracking-tight">OpenVellum</span>
        </div>
        <span className="mx-2 hidden h-5 w-px bg-slate-200 md:block" />
        <p className="hidden min-w-0 truncate text-sm text-slate-500 md:block">{book.metadata.title || "Untitled book"}</p>

        <div className="ml-auto flex items-center gap-1.5">
          <SaveBadge state={saveState} />
          <input ref={restoreRef} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
          <IconBtn label="New blank book" onClick={() => window.confirm("Start a new blank book? Download a backup first if you want to keep the current one.") && (api.resetToBlank(), setView(null), setPreviewId(null))}><FilePlus2 size={16} /></IconBtn>
          <IconBtn label="Backup project (.json)" onClick={backup}><Save size={16} /></IconBtn>
          <IconBtn label="Restore project backup" onClick={() => restoreRef.current?.click()}><Upload size={16} /></IconBtn>
          <Link href="/print" className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
            <Printer size={15} /> <span className="hidden sm:inline">Print view</span>
          </Link>
          <button onClick={exportEpub} className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700">
            <Download size={15} /> <span className="hidden sm:inline">Download Validated .EPUB</span><span className="sm:hidden">.EPUB</span>
          </button>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_450px] lg:divide-x lg:divide-slate-200">
        <div className={paneCls("structure")}>
          <Sidebar book={book} api={api} view={currentView} onSelect={select} />
        </div>

        <div className={`${paneCls("editor")} overflow-y-auto bg-slate-50`}>
          {currentView === "meta" || (!section && currentView !== "design") ? (
            <MetadataPanel book={book} api={api} />
          ) : currentView === "design" ? (
            <DesignPanel book={book} api={api} />
          ) : section ? (
            <ChapterEditor key={section.id} book={book} section={section} api={api} onSelect={select} />
          ) : null}
        </div>

        <div className={paneCls("preview")}>
          <DevicePreview book={book} api={api} previewId={currentPreview} onPreviewId={setPreviewId} />
        </div>
      </main>

      <nav className="grid shrink-0 grid-cols-3 border-t border-slate-200 bg-white lg:hidden" aria-label="Panels">
        {(["structure", "editor", "preview"] as Pane[]).map((p) => (
          <button key={p} onClick={() => setPane(p)} className={`py-3 text-sm font-medium capitalize ${pane === p ? "text-indigo-600" : "text-slate-500"}`}>
            {p}
          </button>
        ))}
      </nav>

      {report && (
        <ReportModal
          report={report}
          onClose={() => setReport(null)}
          onDownloadAgain={() => report.blob && report.fileName && downloadBlob(report.blob, report.fileName)}
        />
      )}
    </div>
  );
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:block">
      {children}
    </button>
  );
}

function SaveBadge({ state }: { state: string }) {
  if (state === "error")
    return (
      <span className="mr-1 flex items-center gap-1 text-xs font-medium text-red-600" title="localStorage is full – download a backup and use a smaller cover image.">
        <AlertTriangle size={13} /> Not saved
      </span>
    );
  return (
    <span className="mr-1 hidden items-center gap-1 text-xs text-slate-400 sm:flex">
      {state === "saving" ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
      {state === "saving" ? "Saving…" : "Saved locally"}
    </span>
  );
}
