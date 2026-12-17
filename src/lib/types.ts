/**
 * OpenVellum – core data model.
 * Everything in here is JSON-serialisable so the whole project can live in localStorage.
 */

export type TemplateId = "classic" | "modern" | "fantasy";
export type Zone = "front" | "body" | "back";
export type SectionKind =
  | "titlepage"
  | "copyright"
  | "dedication"
  | "chapter"
  | "about"
  | "alsoby"
  | "acknowledgments";

export type TrimSize = "5x8" | "5.5x8.5" | "6x9";

/** Book-level metadata (Dublin Core + a few extras). */
export interface Metadata {
  title: string;
  subtitle: string;
  author: string;
  isbn: string;
  publisher: string;
  /** BCP-47 language tag, e.g. "en", "en-GB", "fr". */
  language: string;
  description: string;
  /** ISO date YYYY-MM-DD. */
  publicationDate: string;
}

export interface Section {
  id: string;
  kind: SectionKind;
  /** Heading shown in the book + label in the TOC. */
  title: string;
  /** Markdown source. Ignored for the title page (auto-generated). */
  content: string;
  /** Whether the section is listed in nav.xhtml / toc.ncx. */
  inToc: boolean;
}

export interface BookOptions {
  /** Show "Chapter One" labels above chapter titles. */
  chapterLabels: boolean;
  dropCaps: boolean;
  /** Curly quotes, em dashes, ellipses. */
  smartTypography: boolean;
  trim: TrimSize;
}

export interface Book {
  version: 1;
  /** Stable UUID used as the EPUB identifier when no ISBN is set. */
  uuid: string;
  metadata: Metadata;
  /** data:image/jpeg;base64,… (already cropped 5:8) or null. */
  cover: string | null;
  templateId: TemplateId;
  options: BookOptions;
  sections: Section[];
}

export const ZONE_OF_KIND: Record<SectionKind, Zone> = {
  titlepage: "front",
  copyright: "front",
  dedication: "front",
  chapter: "body",
  about: "back",
  alsoby: "back",
  acknowledgments: "back",
};

export const KIND_LABEL: Record<SectionKind, string> = {
  titlepage: "Title Page",
  copyright: "Copyright Page",
  dedication: "Dedication",
  chapter: "Chapter",
  about: "About the Author",
  alsoby: "Also By",
  acknowledgments: "Acknowledgments",
};

export const ZONE_LABEL: Record<Zone, string> = {
  front: "Front Matter",
  body: "Chapters",
  back: "Back Matter",
};

export const ZONE_KINDS: Record<Zone, SectionKind[]> = {
  front: ["titlepage", "copyright", "dedication"],
  body: ["chapter"],
  back: ["about", "alsoby", "acknowledgments"],
};

export const ZONE_ORDER: Zone[] = ["front", "body", "back"];
