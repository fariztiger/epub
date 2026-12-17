import { applyPlaceholders, escapeXml, markdownToXhtml, stripInvalidXmlChars } from "./markdown";
import { TEMPLATES, buildStylesheet } from "./templates";
import { ZONE_OF_KIND, ZONE_ORDER, type Book, type Section } from "./types";

/**
 * Shared rendering layer. The exact same section markup is used for
 * (a) the EPUB content documents, (b) the live device preview, (c) the print view.
 */

export interface PlannedSection {
  section: Section;
  /** File name inside OEBPS/, e.g. chapter3.xhtml */
  href: string;
  /** Manifest / spine id */
  id: string;
  /** 1-based chapter index for kind === "chapter" */
  chapterNumber?: number;
  /** Label for nav/ncx */
  tocLabel: string;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

export function numberToWords(n: number): string {
  if (n <= 0 || n >= 100) return String(n);
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10].toLowerCase() : "");
}

/** Front matter first, chapters next, back matter last – regardless of array order. */
export function orderedSections(book: Book): Section[] {
  return ZONE_ORDER.flatMap((z) => book.sections.filter((s) => ZONE_OF_KIND[s.kind] === z));
}

export function planSections(book: Book): PlannedSection[] {
  let chapterNo = 0;
  return orderedSections(book).map((section) => {
    if (section.kind === "chapter") {
      chapterNo++;
      return {
        section,
        href: `chapter${chapterNo}.xhtml`,
        id: `chapter${chapterNo}`,
        chapterNumber: chapterNo,
        tocLabel: section.title.trim() || `Chapter ${chapterNo}`,
      };
    }
    return {
      section,
      href: `${section.kind}.xhtml`,
      id: section.kind,
      tocLabel: section.title.trim() || section.kind,
    };
  });
}

function placeholderValues(book: Book): Record<string, string> {
  const m = book.metadata;
  const year = /^\d{4}/.test(m.publicationDate) ? m.publicationDate.slice(0, 4) : String(new Date().getFullYear());
  return { title: m.title, subtitle: m.subtitle, author: m.author, publisher: m.publisher, isbn: m.isbn, year };
}

function md(book: Book, source: string): string {
  const t = TEMPLATES[book.templateId];
  const withValues = applyPlaceholders(source, placeholderValues(book));
  return markdownToXhtml(withValues, { sceneBreak: t.sceneBreak, smart: book.options.smartTypography });
}

/** Typographic text transforms for titles/metadata shown outside of markdown. */
function plain(book: Book, s: string): string {
  return escapeXml(stripInvalidXmlChars(s));
}

/** The XHTML that goes inside <body> for one section. */
export function renderSectionInner(book: Book, p: PlannedSection): string {
  const { section } = p;
  const m = book.metadata;

  switch (section.kind) {
    case "titlepage":
      return `<section epub:type="titlepage" class="titlepage" id="${p.id}">
  <h1 class="book-title">${plain(book, m.title || "Untitled")}</h1>${m.subtitle ? `\n  <p class="book-subtitle">${plain(book, m.subtitle)}</p>` : ""}
  <p class="book-author">${plain(book, m.author || "Anonymous")}</p>${m.publisher ? `\n  <p class="book-publisher">${plain(book, m.publisher)}</p>` : ""}
</section>`;

    case "copyright":
      return `<section epub:type="copyright-page" class="copyright" id="${p.id}">\n${md(book, section.content)}\n</section>`;

    case "dedication":
      return `<section epub:type="dedication" class="dedication" id="${p.id}">\n${md(book, section.content)}\n</section>`;

    case "chapter": {
      const label = book.options.chapterLabels && p.chapterNumber ? `Chapter ${numberToWords(p.chapterNumber)}` : "";
      const title = section.title.trim();
      const spans = [
        label ? `<span class="chapter-label">${escapeXml(label)}</span>` : "",
        title ? `<span class="chapter-title">${plain(book, title)}</span>` : "",
      ]
        .filter(Boolean)
        .join("");
      const heading = spans ? `<h1 class="chapter-heading">${spans}</h1>\n` : "";
      return `<section epub:type="bodymatter chapter" class="chapter" id="${p.id}">\n${heading}${md(book, section.content)}\n</section>`;
    }

    default: {
      const type = section.kind === "acknowledgments" ? "backmatter acknowledgments" : "backmatter";
      return `<section epub:type="${type}" class="backmatter" id="${p.id}">
<h1 class="matter-title">${plain(book, section.title || section.kind)}</h1>
${md(book, section.content)}
</section>`;
    }
  }
}

export interface XhtmlDocOptions {
  lang: string;
  title: string;
  body: string;
  stylesheetHref?: string;
}

/** Strict XHTML 5 / EPUB 3 content document. */
export function wrapXhtmlDocument({ lang, title, body, stylesheetHref = "stylesheet.css" }: XhtmlDocOptions): string {
  const l = escapeXml(lang);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${l}" xml:lang="${l}">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="${stylesheetHref}"/>
</head>
<body>
${body}
</body>
</html>
`;
}

export function coverInner(book: Book, src: string): string {
  return `<section epub:type="cover" class="cover" id="cover">
  <img src="${escapeXml(src)}" alt="${escapeXml("Cover of " + (book.metadata.title || "the book"))}"/>
</section>`;
}

/* ------------------------------------------------------------------ */
/* Live preview (e-reader simulator)                                   */
/* ------------------------------------------------------------------ */

export const COVER_PREVIEW_ID = "__cover";

export interface PreviewOptions {
  width: number;
  height: number;
  fontScale: number; // percent, 100 = default
  grayscale?: boolean;
}

/**
 * A self-contained HTML document that paginates a single section into CSS columns,
 * like a reflowable e-reader. The host scrolls the iframe horizontally by `width` per page.
 */
export function buildPreviewDocument(book: Book, targetId: string, opts: PreviewOptions): string {
  const css = buildStylesheet(book.templateId, book.options);
  const planned = planSections(book);
  let inner: string;
  if (targetId === COVER_PREVIEW_ID && book.cover) {
    inner = coverInner(book, book.cover);
  } else {
    const p = planned.find((x) => x.section.id === targetId) ?? planned[0];
    inner = p ? renderSectionInner(book, p) : "<p>Add a chapter to see it here.</p>";
  }
  const M = Math.round(opts.width * 0.075);
  const T = Math.round(opts.height * 0.05);
  const colW = opts.width - 2 * M;
  const paper = opts.grayscale ? "#e8e6df" : "#fdfcf8";
  return `<!DOCTYPE html>
<html lang="${escapeXml(book.metadata.language)}"><head><meta charset="utf-8"/>
<style>${css}</style>
<style>
html { overflow: hidden; height: 100%; font-size: ${opts.fontScale}%; background: ${paper}; color: #1a1a1a; }
body { height: 100%; background: ${paper}; }
#pager { box-sizing: border-box; height: 100vh; padding: ${T}px ${M}px; column-width: ${colW}px; column-gap: ${2 * M}px; column-fill: auto; }
.cover img { max-height: calc(100vh - ${2 * T}px); width: auto; }
.chapter-heading, .titlepage { margin-top: 1.2em; }
</style></head>
<body><div id="pager">${inner}</div></body></html>`;
}

/* ------------------------------------------------------------------ */
/* Print view                                                          */
/* ------------------------------------------------------------------ */

const TRIM: Record<string, { w: string; h: string; margin: string }> = {
  "5x8": { w: "5in", h: "8in", margin: "0.7in 0.6in 0.85in 0.75in" },
  "5.5x8.5": { w: "5.5in", h: "8.5in", margin: "0.75in 0.65in 0.9in 0.8in" },
  "6x9": { w: "6in", h: "9in", margin: "0.8in 0.7in 0.95in 0.85in" },
};

export function buildPrintDocument(book: Book): string {
  const css = buildStylesheet(book.templateId, book.options);
  const planned = planSections(book);
  const trim = TRIM[book.options.trim] ?? TRIM["5x8"];
  const t = TEMPLATES[book.templateId];

  const pages: string[] = [];
  let tocInserted = false;
  for (const p of planned) {
    pages.push(`<div class="pv-page">${renderSectionInner(book, p)}</div>`);
    // Table of contents goes after front matter, right before the first chapter.
    const next = planned[planned.indexOf(p) + 1];
    if (next && next.section.kind === "chapter" && p.section.kind !== "chapter") {
      pages.push(printToc(planned));
      tocInserted = true;
    }
  }
  if (!tocInserted) pages.unshift(printToc(planned));

  return `<!DOCTYPE html>
<html lang="${escapeXml(book.metadata.language)}"><head><meta charset="utf-8"/>
<title>${escapeXml(book.metadata.title || "Book")}</title>
<style>${css}</style>
<style>
@page { size: ${trim.w} ${trim.h}; margin: ${trim.margin}; @bottom-center { content: counter(page); font-family: ${t.bodyStack}; font-size: 9pt; color: #444; } }
@page :first { @bottom-center { content: none; } }
body { font-size: 10.5pt; line-height: 1.45; color: #000; background: #fff; }
.pv-page { break-before: page; page-break-before: always; }
.pv-page:first-child { break-before: auto; page-break-before: auto; }
.toc-page ol { list-style: none; padding: 0; margin: 0; }
.toc-page li { margin: 0.55em 0; text-align: left; }
.toc-page a { text-decoration: none; }
.toc-page h1.matter-title { margin-top: 1.5em; }
h1, h2, h3 { break-after: avoid; }
p { orphans: 2; widows: 2; }
@media screen {
  html { background: #cfcfd4; }
  body { box-sizing: border-box; width: ${trim.w}; min-height: ${trim.h}; margin: 24px auto; padding: ${trim.margin}; box-shadow: 0 6px 30px rgba(0,0,0,.25); }
  .pv-page + .pv-page { margin-top: 0; border-top: 1px dashed #bbb; padding-top: 2em; margin-top: 2em; }
}
</style></head>
<body>${pages.join("\n")}</body></html>`;
}

function printToc(planned: PlannedSection[]): string {
  const items = planned.filter((p) => p.section.inToc);
  return `<div class="pv-page"><section class="toc-page"><h1 class="matter-title">Contents</h1><ol>${items
    .map((p) => `<li>${escapeXml(p.tocLabel)}</li>`)
    .join("")}</ol></section></div>`;
}
