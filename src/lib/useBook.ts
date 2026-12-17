"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBlankBook, createDefaultBook, newSection, uid } from "./defaults";
import {
  ZONE_OF_KIND,
  ZONE_ORDER,
  type Book,
  type BookOptions,
  type Metadata,
  type Section,
  type SectionKind,
  type TemplateId,
} from "./types";

export const STORAGE_KEY = "openvellum:book:v1";

export type SaveState = "loading" | "saved" | "saving" | "error";

function sortByZone(sections: Section[]): Section[] {
  return ZONE_ORDER.flatMap((z) => sections.filter((s) => ZONE_OF_KIND[s.kind] === z));
}

/** Defensive merge so older / hand-edited / imported projects never crash the UI. */
export function normalizeBook(raw: unknown): Book | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Book>;
  if (!Array.isArray(r.sections)) return null;
  const d = createDefaultBook();
  const sections: Section[] = r.sections
    .filter((s): s is Section => !!s && typeof s === "object" && s.kind in ZONE_OF_KIND)
    .map((s) => ({
      id: typeof s.id === "string" ? s.id : uid(),
      kind: s.kind,
      title: typeof s.title === "string" ? s.title : "",
      content: typeof s.content === "string" ? s.content : "",
      inToc: typeof s.inToc === "boolean" ? s.inToc : s.kind !== "titlepage",
    }));
  return {
    version: 1,
    uuid: typeof r.uuid === "string" ? r.uuid : uid(),
    metadata: { ...d.metadata, ...(r.metadata ?? {}) },
    cover: typeof r.cover === "string" && r.cover.startsWith("data:image/jpeg") ? r.cover : null,
    templateId: r.templateId && ["classic", "modern", "fantasy"].includes(r.templateId) ? r.templateId : "classic",
    options: { ...d.options, ...(r.options ?? {}) },
    sections: sortByZone(sections),
  };
}

export function useBook() {
  const [book, setBook] = useState<Book | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const loaded = useRef(false);

  // Load once on mount.
  useEffect(() => {
    let b: Book | null = null;
    try {
      const txt = localStorage.getItem(STORAGE_KEY);
      if (txt) b = normalizeBook(JSON.parse(txt));
    } catch {
      /* corrupted – fall through to default */
    }
    setBook(b ?? createDefaultBook());
    loaded.current = true;
    setSaveState("saved");
  }, []);

  // Debounced persistence.
  useEffect(() => {
    if (!loaded.current || !book) return;
    setSaveState("saving");
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(book));
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 400);
    return () => clearTimeout(t);
  }, [book]);

  // Cross-tab sync (print view edits trim size, etc.)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const b = normalizeBook(JSON.parse(e.newValue));
          if (b) setBook(b);
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = useCallback((fn: (b: Book) => Book) => setBook((b) => (b ? fn(b) : b)), []);

  const updateMeta = useCallback((patch: Partial<Metadata>) => update((b) => ({ ...b, metadata: { ...b.metadata, ...patch } })), [update]);
  const updateOptions = useCallback((patch: Partial<BookOptions>) => update((b) => ({ ...b, options: { ...b.options, ...patch } })), [update]);
  const setTemplate = useCallback((templateId: TemplateId) => update((b) => ({ ...b, templateId })), [update]);
  const setCover = useCallback((cover: string | null) => update((b) => ({ ...b, cover })), [update]);

  const updateSection = useCallback(
    (id: string, patch: Partial<Section>) => update((b) => ({ ...b, sections: b.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
    [update],
  );

  const addSection = useCallback(
    (kind: SectionKind, overrides: Partial<Section> = {}): string => {
      const s = newSection(kind, overrides);
      update((b) => ({ ...b, sections: sortByZone([...b.sections, s]) }));
      return s.id;
    },
    [update],
  );

  const addChapters = useCallback(
    (chapters: { title: string; content: string }[]): string | null => {
      const created = chapters.map((c) => newSection("chapter", c));
      if (!created.length) return null;
      update((b) => ({ ...b, sections: sortByZone([...b.sections, ...created]) }));
      return created[0].id;
    },
    [update],
  );

  const removeSection = useCallback((id: string) => update((b) => ({ ...b, sections: b.sections.filter((s) => s.id !== id) })), [update]);

  /** Move `dragId` before/after `targetId` (same zone only). */
  const moveSection = useCallback(
    (dragId: string, targetId: string, where: "before" | "after") =>
      update((b) => {
        if (dragId === targetId) return b;
        const drag = b.sections.find((s) => s.id === dragId);
        const target = b.sections.find((s) => s.id === targetId);
        if (!drag || !target || ZONE_OF_KIND[drag.kind] !== ZONE_OF_KIND[target.kind]) return b;
        const rest = b.sections.filter((s) => s.id !== dragId);
        const idx = rest.findIndex((s) => s.id === targetId);
        rest.splice(where === "before" ? idx : idx + 1, 0, drag);
        return { ...b, sections: rest };
      }),
    [update],
  );

  /** Keyboard / touch friendly reordering. */
  const nudgeSection = useCallback(
    (id: string, dir: -1 | 1) =>
      update((b) => {
        const s = b.sections.find((x) => x.id === id);
        if (!s) return b;
        const zone = ZONE_OF_KIND[s.kind];
        const zoneItems = b.sections.filter((x) => ZONE_OF_KIND[x.kind] === zone);
        const i = zoneItems.findIndex((x) => x.id === id);
        const j = i + dir;
        if (j < 0 || j >= zoneItems.length) return b;
        const reordered = [...zoneItems];
        [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
        const others = b.sections.filter((x) => ZONE_OF_KIND[x.kind] !== zone);
        return { ...b, sections: sortByZone([...others, ...reordered]) };
      }),
    [update],
  );

  const replaceBook = useCallback((b: Book) => setBook(b), []);
  const resetToBlank = useCallback(() => setBook(createBlankBook()), []);
  const resetToSample = useCallback(() => setBook(createDefaultBook()), []);

  return {
    book,
    saveState,
    updateMeta,
    updateOptions,
    setTemplate,
    setCover,
    updateSection,
    addSection,
    addChapters,
    removeSection,
    moveSection,
    nudgeSection,
    replaceBook,
    resetToBlank,
    resetToSample,
  };
}

export type BookApi = ReturnType<typeof useBook>;
