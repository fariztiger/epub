"use client";

import { useRef } from "react";
import { Bold, Heading2, Italic, Minus, Quote, Info, List } from "lucide-react";
import type { BookApi } from "@/lib/useBook";
import { htmlToMarkdown } from "@/lib/htmlToMarkdown";
import { countWords } from "@/lib/markdown";
import { KIND_LABEL, type Book, type Section } from "@/lib/types";
import type { View } from "./Sidebar";

interface Props {
  book: Book;
  section: Section;
  api: BookApi;
  onSelect: (v: View) => void;
}

const HELP: Record<string, string> = {
  copyright: "Placeholders {{title}}, {{author}}, {{publisher}}, {{isbn}} and {{year}} are filled in from Book Details. Lines whose placeholder is empty are skipped.",
  dedication: "A short dedication, centered on its own page.",
  about: "Appears at the end of the book with the heading above.",
  alsoby: "List your other titles, one per paragraph.",
  acknowledgments: "Thank the people who helped you.",
};

export default function ChapterEditor({ book, section, api, onSelect }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const isTitlePage = section.kind === "titlepage";

  /** Wrap the current selection (or insert a template) and restore the caret. */
  function edit(fn: (sel: string) => { text: string; selectInner?: [number, number] }) {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const { text, selectInner } = fn(value.slice(a, b));
    api.updateSection(section.id, { content: value.slice(0, a) + text + value.slice(b) });
    requestAnimationFrame(() => {
      el.focus();
      if (selectInner) el.setSelectionRange(a + selectInner[0], a + selectInner[1]);
      else el.setSelectionRange(a + text.length, a + text.length);
    });
  }

  const wrap = (mark: string) => () =>
    edit((sel) => {
      const inner = sel || "text";
      return { text: `${mark}${inner}${mark}`, selectInner: [mark.length, mark.length + inner.length] };
    });

  const linePrefix = (prefix: string) => () =>
    edit((sel) => {
      const body = (sel || "text").split("\n").map((l) => prefix + l).join("\n");
      return { text: body };
    });

  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const html = e.clipboardData.getData("text/html");
    if (!html || !/<(p|h[1-6]|ul|ol|em|strong|b|i|br|blockquote|span)\b/i.test(html)) return; // plain text: default paste
    e.preventDefault();
    const md = htmlToMarkdown(html);
    if (md) edit(() => ({ text: md }));
  }

  if (isTitlePage) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <h2 className="text-xl font-semibold">Title Page</h2>
        <p className="mt-2 text-sm text-slate-600">
          The title page is generated automatically from your Book Details: title, subtitle, author and publisher. Edit those fields to change it.
        </p>
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-2xl font-semibold">{book.metadata.title || "Untitled"}</p>
          {book.metadata.subtitle && <p className="mt-1 italic text-slate-600">{book.metadata.subtitle}</p>}
          <p className="mt-6 text-sm uppercase tracking-widest">{book.metadata.author || "Author"}</p>
          {book.metadata.publisher && <p className="mt-8 text-xs text-slate-500">{book.metadata.publisher}</p>}
        </div>
        <button onClick={() => onSelect("meta")} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Edit Book Details
        </button>
      </div>
    );
  }

  const words = countWords(section.content);
  const isChapter = section.kind === "chapter";

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-slate-200 bg-white px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{KIND_LABEL[section.kind]}</span>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={section.inToc} onChange={(e) => api.updateSection(section.id, { inToc: e.target.checked })} className="h-3.5 w-3.5 accent-indigo-600" />
            Show in table of contents
          </label>
        </div>
        {section.kind !== "dedication" && section.kind !== "copyright" ? (
          <input
            value={section.title}
            onChange={(e) => api.updateSection(section.id, { title: e.target.value })}
            placeholder={isChapter ? "Chapter title (optional)" : KIND_LABEL[section.kind]}
            className="w-full border-0 border-b border-transparent bg-transparent px-0 text-2xl font-semibold tracking-tight outline-none placeholder:text-slate-300 focus:border-indigo-400"
            aria-label="Section title"
          />
        ) : (
          <input
            value={section.title}
            onChange={(e) => api.updateSection(section.id, { title: e.target.value })}
            placeholder={KIND_LABEL[section.kind]}
            className="w-full border-0 border-b border-transparent bg-transparent px-0 text-lg font-semibold outline-none focus:border-indigo-400"
            aria-label="Table of contents label"
          />
        )}
        {HELP[section.kind] && (
          <p className="flex items-start gap-1.5 text-xs text-slate-500">
            <Info size={13} className="mt-0.5 shrink-0" /> {HELP[section.kind]}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-4 py-1.5">
        <ToolBtn label="Bold (**text**)" onClick={wrap("**")}><Bold size={15} /></ToolBtn>
        <ToolBtn label="Italic (*text*)" onClick={wrap("*")}><Italic size={15} /></ToolBtn>
        <ToolBtn label="Subheading" onClick={linePrefix("## ")}><Heading2 size={15} /></ToolBtn>
        <ToolBtn label="Block quote" onClick={linePrefix("> ")}><Quote size={15} /></ToolBtn>
        <ToolBtn label="Bullet list" onClick={linePrefix("- ")}><List size={15} /></ToolBtn>
        <ToolBtn label="Scene break" onClick={() => edit(() => ({ text: "\n\n* * *\n\n" }))}><Minus size={15} /><span className="ml-1 text-xs">Scene break</span></ToolBtn>
        <span className="ml-auto text-xs text-slate-400">{words.toLocaleString()} words</span>
      </div>

      <textarea
        ref={ta}
        value={section.content}
        onChange={(e) => api.updateSection(section.id, { content: e.target.value })}
        onPaste={onPaste}
        spellCheck
        placeholder={"Write or paste your text here.\n\nMarkdown is supported: *italic*, **bold**, > quotes, and * * * for scene breaks.\nPasting from Word, Google Docs or a web page keeps your formatting."}
        className="min-h-0 flex-1 resize-none bg-white px-6 py-5 font-serif text-[17px] leading-relaxed text-slate-800 outline-none placeholder:text-slate-300"
      />
    </div>
  );
}

function ToolBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className="flex items-center rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-200">
      {children}
    </button>
  );
}
