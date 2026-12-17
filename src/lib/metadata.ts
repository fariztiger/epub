import type { Metadata } from "./types";

/**
 * Metadata schema: field definitions (used to render the form) + runtime validation.
 * No external schema library needed – this keeps the bundle small and the cost at $0.
 */

export interface MetadataField {
  key: keyof Metadata;
  label: string;
  required: boolean;
  placeholder?: string;
  help?: string;
  type?: "text" | "textarea" | "date" | "language";
}

export const METADATA_FIELDS: MetadataField[] = [
  { key: "title", label: "Book Title", required: true, placeholder: "The Lantern Keeper" },
  { key: "subtitle", label: "Subtitle", required: false, placeholder: "A Novel" },
  { key: "author", label: "Author Name", required: true, placeholder: "Jane Doe" },
  { key: "isbn", label: "ISBN", required: false, placeholder: "978-3-16-148410-0", help: "ISBN-10 or ISBN-13. Used as the book's unique identifier." },
  { key: "publisher", label: "Publisher", required: false, placeholder: "Independent Press" },
  { key: "language", label: "Language", required: true, type: "language" },
  { key: "publicationDate", label: "Publication Date", required: false, type: "date" },
  { key: "description", label: "Description / Blurb", required: false, type: "textarea", placeholder: "Back-cover copy shown in e-reader libraries." },
];

export const LANGUAGES: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "en-US", name: "English (US)" },
  { code: "en-GB", name: "English (UK)" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "pt-BR", name: "Portuguese (Brazil)" },
  { code: "nl", name: "Dutch" },
  { code: "sv", name: "Swedish" },
  { code: "da", name: "Danish" },
  { code: "nb", name: "Norwegian" },
  { code: "fi", name: "Finnish" },
  { code: "pl", name: "Polish" },
  { code: "ru", name: "Russian" },
  { code: "tr", name: "Turkish" },
  { code: "id", name: "Indonesian" },
  { code: "ja", name: "Japanese" },
  { code: "zh", name: "Chinese" },
  { code: "ko", name: "Korean" },
];

export const BCP47_RE = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/;

export function cleanIsbn(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn(raw: string): boolean {
  const s = cleanIsbn(raw);
  if (/^\d{13}$/.test(s)) {
    let sum = 0;
    for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
    return sum % 10 === 0;
  }
  if (/^\d{9}[\dX]$/.test(s)) {
    let sum = 0;
    for (let i = 0; i < 10; i++) sum += (s[i] === "X" ? 10 : Number(s[i])) * (10 - i);
    return sum % 11 === 0;
  }
  return false;
}

export interface MetadataIssue {
  field: keyof Metadata;
  level: "error" | "warning";
  message: string;
}

export function validateMetadata(m: Metadata): MetadataIssue[] {
  const issues: MetadataIssue[] = [];
  if (!m.title.trim()) issues.push({ field: "title", level: "error", message: "Book title is required." });
  if (!m.author.trim()) issues.push({ field: "author", level: "error", message: "Author name is required." });
  if (!BCP47_RE.test(m.language.trim())) {
    issues.push({ field: "language", level: "error", message: "Language must be a valid BCP-47 code (e.g. en, fr, en-GB)." });
  }
  if (m.isbn.trim() && !isValidIsbn(m.isbn)) {
    issues.push({ field: "isbn", level: "warning", message: "ISBN checksum is invalid – double-check the number. A UUID identifier will be used instead." });
  }
  if (m.publicationDate && !/^\d{4}-\d{2}-\d{2}$/.test(m.publicationDate)) {
    issues.push({ field: "publicationDate", level: "error", message: "Publication date must be YYYY-MM-DD." });
  }
  if (!m.publisher.trim()) issues.push({ field: "publisher", level: "warning", message: "No publisher set." });
  if (!m.description.trim()) issues.push({ field: "description", level: "warning", message: "No description – retailers usually require one." });
  return issues;
}
