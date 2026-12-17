"use client";

import { useRef, useState } from "react";
import { AlertTriangle, ImagePlus, Sparkles, Trash2, Upload } from "lucide-react";
import type { BookApi } from "@/lib/useBook";
import { LANGUAGES, METADATA_FIELDS, validateMetadata } from "@/lib/metadata";
import { generateTypographicCover } from "@/lib/cover";
import type { Book } from "@/lib/types";
import CoverCropper from "./CoverCropper";

export default function MetadataPanel({ book, api }: { book: Book; api: BookApi }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const issues = validateMetadata(book.metadata);
  const m = book.metadata;

  return (
    <div className="mx-auto max-w-2xl space-y-8 p-6 md:p-8">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">Book Details</h2>
        <p className="mt-1 text-sm text-slate-500">This metadata is written into the EPUB package (Dublin Core) and the title page.</p>
      </header>

      <div className="grid gap-5 sm:grid-cols-2">
        {METADATA_FIELDS.map((f) => {
          const fieldIssues = issues.filter((i) => i.field === f.key);
          const wide = f.key === "title" || f.key === "subtitle" || f.type === "textarea";
          const common =
            "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
          return (
            <div key={f.key} className={wide ? "sm:col-span-2" : ""}>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor={`f-${f.key}`}>
                {f.label} {f.required && <span className="text-red-500">*</span>}
              </label>
              {f.type === "textarea" ? (
                <textarea id={`f-${f.key}`} rows={3} value={m[f.key]} placeholder={f.placeholder} onChange={(e) => api.updateMeta({ [f.key]: e.target.value })} className={common} />
              ) : f.type === "language" ? (
                <select id={`f-${f.key}`} value={m.language} onChange={(e) => api.updateMeta({ language: e.target.value })} className={common}>
                  {!LANGUAGES.some((l) => l.code === m.language) && <option value={m.language}>{m.language}</option>}
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                  ))}
                </select>
              ) : (
                <input id={`f-${f.key}`} type={f.type === "date" ? "date" : "text"} value={m[f.key]} placeholder={f.placeholder} onChange={(e) => api.updateMeta({ [f.key]: e.target.value })} className={common} />
              )}
              {f.help && fieldIssues.length === 0 && <p className="mt-1 text-xs text-slate-400">{f.help}</p>}
              {fieldIssues
                .filter((i) => i.level === "error" || f.key === "isbn")
                .map((i) => (
                  <p key={i.message} className={`mt-1 flex items-start gap-1 text-xs ${i.level === "error" ? "text-red-600" : "text-amber-600"}`}>
                    <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {i.message}
                  </p>
                ))}
            </div>
          );
        })}
      </div>

      <section>
        <h3 className="mb-3 text-lg font-semibold">Cover Image</h3>
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="flex h-[240px] w-[150px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-sm">
            {book.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={book.cover} alt="Cover preview" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="text-slate-300" size={36} />
            )}
          </div>
          <div className="space-y-3 text-sm">
            <p className="text-slate-500">Upload a JPG or PNG. You’ll crop it to the 5:8 ratio and it is bundled as <code className="rounded bg-slate-100 px-1">images/cover.jpg</code>.</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setCropFile(f);
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700">
                <Upload size={15} /> {book.cover ? "Replace cover" : "Upload cover"}
              </button>
              <button onClick={() => api.setCover(generateTypographicCover(book))} className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-medium hover:bg-slate-50">
                <Sparkles size={15} /> Generate typographic cover
              </button>
              {book.cover && (
                <button onClick={() => api.setCover(null)} className="flex items-center gap-2 rounded-lg px-3 py-2 font-medium text-red-600 hover:bg-red-50">
                  <Trash2 size={15} /> Remove
                </button>
              )}
            </div>
            {book.cover && <p className="text-xs text-slate-400">Stored locally in your browser · ~{Math.round((book.cover.length * 0.75) / 1024)} KB</p>}
          </div>
        </div>
      </section>

      {cropFile && (
        <CoverCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onSave={(url) => {
            api.setCover(url);
            setCropFile(null);
          }}
        />
      )}
    </div>
  );
}
