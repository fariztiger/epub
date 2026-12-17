"use client";

import { Check, Printer } from "lucide-react";
import type { BookApi } from "@/lib/useBook";
import { TEMPLATE_LIST } from "@/lib/templates";
import type { Book, TrimSize } from "@/lib/types";

const TRIMS: { id: TrimSize; label: string }[] = [
  { id: "5x8", label: "5 × 8 in" },
  { id: "5.5x8.5", label: "5.5 × 8.5 in" },
  { id: "6x9", label: "6 × 9 in" },
];

export default function DesignPanel({ book, api }: { book: Book; api: BookApi }) {
  const o = book.options;
  return (
    <div className="mx-auto max-w-2xl space-y-8 p-6 md:p-8">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">Design & Typography</h2>
        <p className="mt-1 text-sm text-slate-500">Pick a template. The preview on the right and the exported EPUB update instantly.</p>
      </header>

      <div className="grid gap-4">
        {TEMPLATE_LIST.map((t) => {
          const active = book.templateId === t.id;
          return (
            <button
              key={t.id}
              onClick={() => api.setTemplate(t.id)}
              className={`relative rounded-2xl border-2 p-5 text-left transition ${active ? "border-indigo-500 bg-indigo-50/50 shadow-md" : "border-slate-200 bg-white hover:border-slate-300"}`}
            >
              {active && (
                <span className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white"><Check size={14} /></span>
              )}
              <p className="text-base font-semibold">{t.name}</p>
              <p className="mt-0.5 text-sm text-slate-500">{t.tagline}</p>
              <Specimen id={t.id} />
            </button>
          );
        })}
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Options</h3>
        <Toggle label="Chapter labels" help="Show “Chapter One” above each chapter title." checked={o.chapterLabels} onChange={(v) => api.updateOptions({ chapterLabels: v })} />
        <Toggle label="Drop caps" help="Large initial letter on the first paragraph of each chapter and scene." checked={o.dropCaps} onChange={(v) => api.updateOptions({ dropCaps: v })} />
        <Toggle label="Smart typography" help="Curly quotes, em dashes (--) and ellipses (...)." checked={o.smartTypography} onChange={(v) => api.updateOptions({ smartTypography: v })} />
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Printer size={18} /> Print trim size</h3>
        <div className="flex flex-wrap gap-2">
          {TRIMS.map((t) => (
            <button key={t.id} onClick={() => api.updateOptions({ trim: t.id })} className={`rounded-lg border px-4 py-2 text-sm font-medium ${o.trim === t.id ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-300 hover:bg-slate-50"}`}>
              {t.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function Toggle({ label, help, checked, onChange }: { label: string; help: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-slate-500">{help}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600" />
    </label>
  );
}

function Specimen({ id }: { id: "classic" | "modern" | "fantasy" }) {
  const base: React.CSSProperties = { lineHeight: 1.5, fontSize: 14 };
  if (id === "classic")
    return (
      <div className="mt-4 rounded-lg bg-[#fbf7ec] p-4 text-[#2b2118]" style={{ ...base, fontFamily: "Baskerville, 'Baskerville Old Face', Palatino, Georgia, serif" }}>
        <p className="text-center text-[10px] uppercase tracking-[0.25em]">Chapter One</p>
        <p className="mb-2 text-center text-lg italic">The Lamp on Harrow Point</p>
        <p><span className="float-left mr-1 text-4xl font-bold leading-[0.85]">T</span>he lamp had not been lit in forty years, and yet on the night the storm came in, Mara saw it burning.</p>
        <p className="mt-2 text-center text-lg text-slate-500">❦</p>
      </div>
    );
  if (id === "modern")
    return (
      <div className="mt-4 rounded-lg bg-white p-4 text-neutral-900 ring-1 ring-slate-100" style={{ ...base, fontFamily: "Charter, Georgia, serif" }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-neutral-500" style={{ fontFamily: "Helvetica, Arial, sans-serif" }}>Chapter One</p>
        <p className="mb-2 text-2xl font-light" style={{ fontFamily: "Helvetica, Arial, sans-serif" }}>The Lamp on Harrow Point</p>
        <p>The lamp had not been lit in forty years, and yet on the night the storm came in, Mara saw it burning.</p>
        <p style={{ textIndent: "1.1em" }}>She stood at the kitchen window with her hands wrapped around a cooling mug.</p>
        <p className="mt-2 text-center text-[10px] text-neutral-400">◆</p>
      </div>
    );
  return (
    <div className="mt-4 rounded-lg bg-[#f4ecd8] p-4 text-[#2a1d12]" style={{ ...base, fontFamily: "Palatino, 'Palatino Linotype', Georgia, serif" }}>
      <p className="text-center text-xs uppercase tracking-[0.3em] text-[#6b1d1d]">Chapter One</p>
      <p className="mb-2 border-b border-[#6b1d1d] pb-1 text-center text-xl tracking-wider" style={{ fontVariant: "small-caps" }}>The Lamp on Harrow Point</p>
      <p><span className="float-left mr-1 text-5xl font-bold leading-[0.82] text-[#6b1d1d]">T</span><span style={{ fontVariant: "small-caps" }}>he lamp had not been lit in forty years,</span> and yet on the night the storm came in, Mara saw it burning.</p>
      <p className="mt-2 text-center text-[#6b1d1d]">✧ ✦ ✧</p>
    </div>
  );
}
