"use client";

import { useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileUp,
  GripVertical,
  Palette,
  Plus,
  Trash2,
} from "lucide-react";
import type { BookApi } from "@/lib/useBook";
import { readManuscriptFile, splitManuscript } from "@/lib/importer";
import {
  KIND_LABEL,
  ZONE_KINDS,
  ZONE_LABEL,
  ZONE_OF_KIND,
  ZONE_ORDER,
  type Book,
  type Section,
  type SectionKind,
  type Zone,
} from "@/lib/types";
import { countWords } from "@/lib/markdown";

export type View = "meta" | "design" | string;

interface Props {
  book: Book;
  api: BookApi;
  view: View;
  onSelect: (v: View) => void;
}

export default function Sidebar({ book, api, view, onSelect }: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; where: "before" | "after" } | null>(null);
  const [menuZone, setMenuZone] = useState<Zone | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const zoneSections = (z: Zone) => book.sections.filter((s) => ZONE_OF_KIND[s.kind] === z);
  const dragSection = book.sections.find((s) => s.id === dragId);

  function add(kind: SectionKind) {
    const id = api.addSection(kind, kind === "chapter" ? { title: "", content: "" } : {});
    setMenuZone(null);
    onSelect(id);
  }

  function confirmRemove(s: Section) {
    if (window.confirm(`Delete “${s.title || KIND_LABEL[s.kind]}”? This cannot be undone.`)) {
      api.removeSection(s.id);
      if (view === s.id) onSelect("meta");
    }
  }

  async function onImport(files: FileList | null) {
    if (!files?.length) return;
    let total = 0;
    let first: string | null = null;
    for (const file of Array.from(files)) {
      const text = await readManuscriptFile(file);
      const base = file.name.replace(/\.[^.]+$/, "");
      const chapters = splitManuscript(text, base);
      const id = api.addChapters(chapters);
      if (!first) first = id;
      total += chapters.length;
    }
    setImportMsg(`Imported ${total} chapter${total === 1 ? "" : "s"}.`);
    setTimeout(() => setImportMsg(null), 3500);
    if (first) onSelect(first);
    if (fileRef.current) fileRef.current.value = "";
  }

  let chapterNo = 0;

  return (
    <aside className="flex h-full flex-col bg-white">
      <div className="space-y-1 border-b border-slate-200 p-3">
        <PinnedButton active={view === "meta"} onClick={() => onSelect("meta")} icon={<BookOpen size={16} />} label="Book Details & Cover" />
        <PinnedButton active={view === "design"} onClick={() => onSelect("design")} icon={<Palette size={16} />} label="Design & Typography" />
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        {ZONE_ORDER.map((zone) => {
          const items = zoneSections(zone);
          const available = ZONE_KINDS[zone].filter((k) => k === "chapter" || !book.sections.some((s) => s.kind === k));
          return (
            <section key={zone}>
              <div className="relative mb-1.5 flex items-center justify-between px-1">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{ZONE_LABEL[zone]}</h3>
                {available.length > 0 && (
                  <button
                    onClick={() => (zone === "body" ? add("chapter") : setMenuZone(menuZone === zone ? null : zone))}
                    className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                    aria-label={zone === "body" ? "Add chapter" : `Add ${ZONE_LABEL[zone]} page`}
                  >
                    <Plus size={13} /> {zone === "body" ? "Chapter" : "Add"}
                  </button>
                )}
                {menuZone === zone && (
                  <div className="absolute right-0 top-6 z-20 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                    {available.map((k) => (
                      <button key={k} onClick={() => add(k)} className="block w-full rounded-md px-3 py-1.5 text-left text-sm hover:bg-slate-100">
                        {KIND_LABEL[k]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <ul className="space-y-1">
                {items.length === 0 && <li className="rounded-md border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-400">Nothing here yet</li>}
                {items.map((s, idx) => {
                  if (s.kind === "chapter") chapterNo++;
                  const label = s.kind === "chapter" ? s.title || "Untitled chapter" : s.title || KIND_LABEL[s.kind];
                  const active = view === s.id;
                  const droppable = dragSection && ZONE_OF_KIND[dragSection.kind] === zone && dragSection.id !== s.id;
                  const isOver = over?.id === s.id && droppable;
                  return (
                    <li
                      key={s.id}
                      draggable
                      onDragStart={(e) => {
                        setDragId(s.id);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", s.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOver(null);
                      }}
                      onDragOver={(e) => {
                        if (!droppable) return;
                        e.preventDefault();
                        const r = e.currentTarget.getBoundingClientRect();
                        const where = e.clientY < r.top + r.height / 2 ? "before" : "after";
                        if (over?.id !== s.id || over.where !== where) setOver({ id: s.id, where });
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragId && over && droppable) api.moveSection(dragId, s.id, over.where);
                        setDragId(null);
                        setOver(null);
                      }}
                      className={`group relative flex items-center gap-1 rounded-lg border text-sm transition ${
                        active ? "border-indigo-300 bg-indigo-50 text-indigo-900" : "border-transparent hover:bg-slate-50"
                      } ${dragId === s.id ? "opacity-40" : ""}`}
                    >
                      {isOver && <span className={`pointer-events-none absolute left-2 right-2 h-0.5 rounded bg-indigo-500 ${over?.where === "before" ? "-top-1" : "-bottom-1"}`} />}
                      <span className="cursor-grab px-1 py-2 text-slate-300 group-hover:text-slate-500" aria-hidden>
                        <GripVertical size={14} />
                      </span>
                      <button onClick={() => onSelect(s.id)} className="min-w-0 flex-1 py-1.5 text-left">
                        <span className="block truncate font-medium">
                          {s.kind === "chapter" && <span className="mr-1.5 text-slate-400">{chapterNo}.</span>}
                          {label}
                        </span>
                        {s.kind !== "titlepage" && <span className="block text-[11px] text-slate-400">{countWords(s.content).toLocaleString()} words</span>}
                        {s.kind === "titlepage" && <span className="block text-[11px] text-slate-400">auto-generated</span>}
                      </button>
                      <span className="flex items-center opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                        <button onClick={() => api.nudgeSection(s.id, -1)} disabled={idx === 0} className="rounded p-1 text-slate-400 hover:bg-slate-200 disabled:opacity-20" aria-label="Move up">
                          <ChevronUp size={14} />
                        </button>
                        <button onClick={() => api.nudgeSection(s.id, 1)} disabled={idx === items.length - 1} className="rounded p-1 text-slate-400 hover:bg-slate-200 disabled:opacity-20" aria-label="Move down">
                          <ChevronDown size={14} />
                        </button>
                        <button onClick={() => confirmRemove(s)} className="rounded p-1 text-slate-400 hover:bg-red-100 hover:text-red-600" aria-label="Delete section">
                          <Trash2 size={14} />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="border-t border-slate-200 p-3">
        <input ref={fileRef} type="file" accept=".md,.markdown,.txt,.html,.htm" multiple hidden onChange={(e) => onImport(e.target.files)} />
        <button onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <FileUp size={15} /> Import manuscript (.md / .txt / .html)
        </button>
        <p className="mt-1.5 text-center text-[11px] text-slate-400">{importMsg ?? "Splits into chapters at each “# Heading”."}</p>
      </div>
    </aside>
  );
}

function PinnedButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
        active ? "bg-indigo-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-100"
      }`}
    >
      {icon} {label}
    </button>
  );
}
