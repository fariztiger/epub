import JSZip from "jszip";
import { saveAs } from "file-saver";
import { escapeXml } from "./markdown";
import { cleanIsbn, isValidIsbn } from "./metadata";
import {
  coverInner,
  planSections,
  renderSectionInner,
  wrapXhtmlDocument,
  type PlannedSection,
} from "./bookRenderer";
import { buildStylesheet } from "./templates";
import type { Book } from "./types";

/**
 * OpenVellum EPUB 3.0 compiler – 100% client-side, powered by JSZip.
 *
 * Output layout (IDPF / W3C EPUB 3.x OCF + Packages):
 *
 *   mimetype                     (first entry, STORED / uncompressed, no extra field)
 *   META-INF/container.xml
 *   OEBPS/content.opf            (metadata, manifest, spine)
 *   OEBPS/nav.xhtml              (EPUB 3 navigation document: toc + landmarks)
 *   OEBPS/toc.ncx                (EPUB 2 NCX for older Kindles)
 *   OEBPS/stylesheet.css
 *   OEBPS/cover.xhtml            (only when a cover exists)
 *   OEBPS/titlepage.xhtml … chapterN.xhtml … about.xhtml
 *   OEBPS/images/cover.jpg
 */

export interface EpubFile {
  path: string;
  data: string | Uint8Array;
}

export const EPUB_MIMETYPE = "application/epub+zip";

const XML_DECL = `<?xml version="1.0" encoding="UTF-8"?>\n`;

/** Unique publication identifier: valid ISBN → urn:isbn, otherwise urn:uuid. */
export function bookIdentifier(book: Book): string {
  const isbn = book.metadata.isbn.trim();
  if (isbn && isValidIsbn(isbn)) return `urn:isbn:${cleanIsbn(isbn)}`;
  return `urn:uuid:${book.uuid}`;
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "book"
  );
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function hasJpegCover(book: Book): boolean {
  return !!book.cover && /^data:image\/jpe?g;base64,/i.test(book.cover);
}

/* ---------------------------- XML documents ---------------------------- */

function containerXml(): string {
  return `${XML_DECL}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;
}

function opfXml(book: Book, planned: PlannedSection[], withCover: boolean, modified: string): string {
  const m = book.metadata;
  const lang = escapeXml(m.language.trim() || "en");
  const meta: string[] = [];

  meta.push(`    <dc:identifier id="bookid">${escapeXml(bookIdentifier(book))}</dc:identifier>`);
  meta.push(`    <dc:title id="title-main">${escapeXml(m.title.trim() || "Untitled")}</dc:title>`);
  meta.push(`    <meta refines="#title-main" property="title-type">main</meta>`);
  meta.push(`    <meta refines="#title-main" property="display-seq">1</meta>`);
  if (m.subtitle.trim()) {
    meta.push(`    <dc:title id="title-sub">${escapeXml(m.subtitle.trim())}</dc:title>`);
    meta.push(`    <meta refines="#title-sub" property="title-type">subtitle</meta>`);
    meta.push(`    <meta refines="#title-sub" property="display-seq">2</meta>`);
  }
  meta.push(`    <dc:creator id="creator">${escapeXml(m.author.trim() || "Anonymous")}</dc:creator>`);
  meta.push(`    <meta refines="#creator" property="role" scheme="marc:relators">aut</meta>`);
  const parts = m.author.trim().split(/\s+/);
  if (parts.length > 1) {
    meta.push(`    <meta refines="#creator" property="file-as">${escapeXml(`${parts[parts.length - 1]}, ${parts.slice(0, -1).join(" ")}`)}</meta>`);
  }
  meta.push(`    <dc:language>${lang}</dc:language>`);
  if (m.publisher.trim()) meta.push(`    <dc:publisher>${escapeXml(m.publisher.trim())}</dc:publisher>`);
  if (m.publicationDate) meta.push(`    <dc:date>${escapeXml(m.publicationDate)}</dc:date>`);
  if (m.description.trim()) meta.push(`    <dc:description>${escapeXml(m.description.trim())}</dc:description>`);
  meta.push(`    <meta property="dcterms:modified">${modified}</meta>`);
  if (withCover) meta.push(`    <meta name="cover" content="cover-image"/>`);

  const manifest: string[] = [
    `    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `    <item id="css" href="stylesheet.css" media-type="text/css"/>`,
  ];
  if (withCover) {
    manifest.push(`    <item id="cover-image" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>`);
    manifest.push(`    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`);
  }
  for (const p of planned) {
    manifest.push(`    <item id="${p.id}" href="${p.href}" media-type="application/xhtml+xml"/>`);
  }

  const spine: string[] = [];
  if (withCover) spine.push(`    <itemref idref="cover"/>`);
  for (const p of planned) spine.push(`    <itemref idref="${p.id}"/>`);
  // The navigation document is reachable from reading systems' TOC UI; keep it out of linear reading order.
  spine.push(`    <itemref idref="nav" linear="no"/>`);

  return `${XML_DECL}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
${meta.join("\n")}
  </metadata>
  <manifest>
${manifest.join("\n")}
  </manifest>
  <spine toc="ncx">
${spine.join("\n")}
  </spine>
</package>
`;
}

function navXhtml(book: Book, planned: PlannedSection[], withCover: boolean): string {
  const lang = book.metadata.language.trim() || "en";
  const tocItems = planned.filter((p) => p.section.inToc);
  const firstChapter = planned.find((p) => p.section.kind === "chapter") ?? planned[0];

  const landmarks: string[] = [];
  if (withCover) landmarks.push(`      <li><a epub:type="cover" href="cover.xhtml">Cover</a></li>`);
  landmarks.push(`      <li><a epub:type="toc" href="nav.xhtml#toc">Table of Contents</a></li>`);
  if (firstChapter) landmarks.push(`      <li><a epub:type="bodymatter" href="${firstChapter.href}">Start of Content</a></li>`);

  const body = `  <nav epub:type="toc" id="toc" role="doc-toc">
    <h1>Contents</h1>
    <ol>
${tocItems.map((p) => `      <li><a href="${p.href}">${escapeXml(p.tocLabel)}</a></li>`).join("\n")}
    </ol>
  </nav>
  <nav epub:type="landmarks" id="landmarks" hidden="hidden">
    <h2>Guide</h2>
    <ol>
${landmarks.join("\n")}
    </ol>
  </nav>`;
  return wrapXhtmlDocument({ lang, title: "Table of Contents", body });
}

function ncxXml(book: Book, planned: PlannedSection[]): string {
  const m = book.metadata;
  const items = planned.filter((p) => p.section.inToc);
  const points = items
    .map(
      (p, i) => `    <navPoint id="navpoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${escapeXml(p.tocLabel)}</text></navLabel>
      <content src="${p.href}"/>
    </navPoint>`,
    )
    .join("\n");
  return `${XML_DECL}<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="${escapeXml(m.language.trim() || "en")}">
  <head>
    <meta name="dtb:uid" content="${escapeXml(bookIdentifier(book))}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(m.title.trim() || "Untitled")}</text></docTitle>
  <docAuthor><text>${escapeXml(m.author.trim() || "Anonymous")}</text></docAuthor>
  <navMap>
${points}
  </navMap>
</ncx>
`;
}

/* ------------------------------ Build -------------------------------- */

/** Pure function: Book -> ordered list of files (mimetype first). */
export function buildEpubFiles(book: Book, now: Date = new Date()): EpubFile[] {
  const planned = planSections(book);
  const withCover = hasJpegCover(book);
  const modified = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  const lang = book.metadata.language.trim() || "en";

  const files: EpubFile[] = [
    { path: "mimetype", data: EPUB_MIMETYPE },
    { path: "META-INF/container.xml", data: containerXml() },
    { path: "OEBPS/content.opf", data: opfXml(book, planned, withCover, modified) },
    { path: "OEBPS/nav.xhtml", data: navXhtml(book, planned, withCover) },
    { path: "OEBPS/toc.ncx", data: ncxXml(book, planned) },
    { path: "OEBPS/stylesheet.css", data: buildStylesheet(book.templateId, book.options) },
  ];

  if (withCover) {
    files.push({
      path: "OEBPS/cover.xhtml",
      data: wrapXhtmlDocument({ lang, title: "Cover", body: coverInner(book, "images/cover.jpg") }),
    });
    files.push({ path: "OEBPS/images/cover.jpg", data: dataUrlToBytes(book.cover as string) });
  }

  for (const p of planned) {
    files.push({
      path: `OEBPS/${p.href}`,
      data: wrapXhtmlDocument({ lang, title: p.tocLabel, body: renderSectionInner(book, p) }),
    });
  }
  return files;
}

export async function buildEpubBlob(book: Book): Promise<Blob> {
  const zip = new JSZip();
  const files = buildEpubFiles(book);
  for (const f of files) {
    if (f.path === "mimetype") {
      // OCF requirement: first entry, no compression, no extra field.
      zip.file(f.path, f.data, { compression: "STORE", createFolders: false });
    } else {
      zip.file(f.path, f.data, { createFolders: false });
    }
  }
  return zip.generateAsync({
    type: "blob",
    mimeType: EPUB_MIMETYPE,
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
    streamFiles: false,
  });
}

export function epubFileName(book: Book): string {
  return `${slugify(book.metadata.title || "book")}.epub`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  saveAs(blob, fileName);
}
