import JSZip from "jszip";
import { hasJpegCover, bookIdentifier } from "./epubGenerator";
import { validateMetadata } from "./metadata";
import { planSections } from "./bookRenderer";
import type { Book } from "./types";

export interface ValidationIssue {
  level: "error" | "warning" | "info";
  message: string;
}

/** Checks the manuscript before compiling. */
export function preflight(book: Book): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const i of validateMetadata(book.metadata)) issues.push({ level: i.level, message: i.message });

  const planned = planSections(book);
  const chapters = planned.filter((p) => p.section.kind === "chapter");
  if (chapters.length === 0) issues.push({ level: "error", message: "Add at least one chapter." });
  if (!planned.some((p) => p.section.inToc)) {
    issues.push({ level: "error", message: "The table of contents is empty – enable “Show in table of contents” on at least one section." });
  }
  for (const p of planned) {
    if (p.section.kind === "titlepage") continue;
    if (!p.section.content.trim()) {
      issues.push({ level: "warning", message: `“${p.tocLabel}” has no content.` });
    }
  }
  for (const p of chapters) {
    if (!p.section.title.trim() && !book.options.chapterLabels) {
      issues.push({ level: "warning", message: `Chapter ${p.chapterNumber} has no title and chapter labels are off – it will have no heading.` });
    }
  }
  if (!book.cover) issues.push({ level: "warning", message: "No cover image – retailers require one. You can generate a typographic cover in Book Details." });
  else if (!hasJpegCover(book)) issues.push({ level: "error", message: "Cover must be a JPEG. Re-upload the cover image." });
  return issues;
}

function parseXml(text: string, name: string, issues: ValidationIssue[]): Document | null {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const err = doc.getElementsByTagName("parsererror")[0];
  if (err) {
    issues.push({ level: "error", message: `${name} is not well-formed XML: ${(err.textContent || "").split("\n")[0].slice(0, 140)}` });
    return null;
  }
  return doc;
}

function dirOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i + 1);
}

function resolve(base: string, href: string): string {
  const parts = (base + href.split("#")[0]).split("/");
  const out: string[] = [];
  for (const p of parts) {
    if (p === "..") out.pop();
    else if (p !== "." && p !== "") out.push(p);
  }
  return out.join("/");
}

export interface PackageReport {
  issues: ValidationIssue[];
  checks: string[];
  fileCount: number;
  sizeBytes: number;
}

/**
 * Structural validation of the produced .epub (re-opens the zip we just built).
 * Covers the OCF container rules plus the package-document integrity rules that
 * EPUBCheck reports most often. It does not replace EPUBCheck, but catches the usual breakers.
 */
export async function validateEpubBlob(blob: Blob, book: Book): Promise<PackageReport> {
  const issues: ValidationIssue[] = [];
  const checks: string[] = [];
  const pass = (msg: string) => checks.push(msg);

  /* ---- OCF: raw bytes of first local file header ---- */
  const head = new Uint8Array(await blob.slice(0, 80).arrayBuffer());
  const dv = new DataView(head.buffer);
  const sig = dv.getUint32(0, true);
  const method = dv.getUint16(8, true);
  const nameLen = dv.getUint16(26, true);
  const extraLen = dv.getUint16(28, true);
  const name = new TextDecoder().decode(head.slice(30, 30 + nameLen));
  const content = new TextDecoder().decode(head.slice(30 + nameLen + extraLen, 30 + nameLen + extraLen + 20));
  if (sig !== 0x04034b50) issues.push({ level: "error", message: "Not a valid ZIP container." });
  else if (name !== "mimetype") issues.push({ level: "error", message: "The first ZIP entry must be “mimetype”." });
  else if (method !== 0) issues.push({ level: "error", message: "The mimetype entry must be stored uncompressed." });
  else if (extraLen !== 0) issues.push({ level: "error", message: "The mimetype entry must not have an extra field." });
  else if (content !== "application/epub+zip") issues.push({ level: "error", message: "mimetype content must be exactly application/epub+zip." });
  else pass("mimetype is the first entry, uncompressed, with the correct media type");

  const zip = await JSZip.loadAsync(blob);
  const paths = Object.keys(zip.files).filter((p) => !zip.files[p].dir);
  const read = (p: string) => zip.file(p)?.async("string");

  /* ---- container.xml ---- */
  const containerTxt = await read("META-INF/container.xml");
  if (!containerTxt) {
    issues.push({ level: "error", message: "META-INF/container.xml is missing." });
    return { issues, checks, fileCount: paths.length, sizeBytes: blob.size };
  }
  const container = parseXml(containerTxt, "container.xml", issues);
  const opfPath = container?.getElementsByTagName("rootfile")[0]?.getAttribute("full-path") ?? "";
  if (!opfPath || !zip.file(opfPath)) {
    issues.push({ level: "error", message: "container.xml does not point at an existing package document." });
    return { issues, checks, fileCount: paths.length, sizeBytes: blob.size };
  }
  pass("container.xml points to the package document");

  /* ---- Well-formedness of every XML-ish file ---- */
  const docs = new Map<string, Document>();
  let xmlOk = true;
  for (const p of paths) {
    if (/\.(xhtml|opf|ncx|xml)$/i.test(p)) {
      const txt = (await read(p)) ?? "";
      const before = issues.length;
      const d = parseXml(txt, p, issues);
      if (d) docs.set(p, d);
      if (issues.length > before) xmlOk = false;
    }
  }
  if (xmlOk) pass(`All ${docs.size} XML/XHTML documents are well-formed`);

  /* ---- Package document ---- */
  const opf = docs.get(opfPath);
  if (opf) {
    const base = dirOf(opfPath);
    const pkg = opf.documentElement;
    if (pkg.getAttribute("version") !== "3.0") issues.push({ level: "error", message: "Package version must be 3.0." });
    else pass("Package declares EPUB version 3.0");

    const uidRef = pkg.getAttribute("unique-identifier");
    const idEl = uidRef ? Array.from(opf.getElementsByTagName("dc:identifier")).find((e) => e.getAttribute("id") === uidRef) : undefined;
    if (!idEl?.textContent?.trim()) issues.push({ level: "error", message: "unique-identifier does not resolve to a dc:identifier." });
    else pass("unique-identifier resolves to a dc:identifier");

    for (const tag of ["dc:title", "dc:language", "dc:creator"]) {
      if (!opf.getElementsByTagName(tag)[0]?.textContent?.trim()) {
        issues.push({ level: tag === "dc:creator" ? "warning" : "error", message: `Missing ${tag} in metadata.` });
      }
    }
    const modified = Array.from(opf.getElementsByTagName("meta")).find((e) => e.getAttribute("property") === "dcterms:modified");
    if (!modified || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(modified.textContent || "")) {
      issues.push({ level: "error", message: "dcterms:modified is missing or not in CCYY-MM-DDThh:mm:ssZ form." });
    } else pass("dcterms:modified is present and correctly formatted");

    const items = Array.from(opf.getElementsByTagName("item"));
    const manifestIds = new Map<string, Element>();
    const manifestPaths = new Set<string>();
    let manifestOk = true;
    for (const it of items) {
      const id = it.getAttribute("id") ?? "";
      const href = it.getAttribute("href") ?? "";
      const full = resolve(base, href);
      if (manifestIds.has(id)) {
        issues.push({ level: "error", message: `Duplicate manifest id “${id}”.` });
        manifestOk = false;
      }
      manifestIds.set(id, it);
      manifestPaths.add(full);
      if (!zip.file(full)) {
        issues.push({ level: "error", message: `Manifest item “${href}” is missing from the container.` });
        manifestOk = false;
      }
      if (!it.getAttribute("media-type")) {
        issues.push({ level: "error", message: `Manifest item “${id}” has no media-type.` });
        manifestOk = false;
      }
    }
    if (manifestOk) pass(`All ${items.length} manifest items exist and declare a media-type`);

    const navItems = items.filter((i) => (i.getAttribute("properties") ?? "").split(/\s+/).includes("nav"));
    if (navItems.length !== 1) issues.push({ level: "error", message: "Exactly one manifest item must have properties=\"nav\"." });
    else pass("Exactly one EPUB 3 navigation document (nav.xhtml)");

    const undeclared = paths.filter(
      (p) => p !== "mimetype" && !p.startsWith("META-INF/") && p !== opfPath && !manifestPaths.has(p),
    );
    if (undeclared.length) issues.push({ level: "error", message: `Files not declared in the manifest: ${undeclared.join(", ")}` });
    else pass("No undeclared files in the container");

    const itemrefs = Array.from(opf.getElementsByTagName("itemref"));
    const badRef = itemrefs.filter((r) => !manifestIds.has(r.getAttribute("idref") ?? ""));
    if (badRef.length || itemrefs.length === 0) issues.push({ level: "error", message: "Spine is empty or references unknown manifest ids." });
    else pass(`Spine references ${itemrefs.length} manifest items`);

    const ncxId = opf.getElementsByTagName("spine")[0]?.getAttribute("toc");
    if (!ncxId || !manifestIds.has(ncxId)) issues.push({ level: "warning", message: "Spine has no toc attribute pointing at the NCX." });

    /* ---- nav.xhtml ---- */
    if (navItems[0]) {
      const navPath = resolve(base, navItems[0].getAttribute("href") ?? "");
      const nav = docs.get(navPath);
      const tocNav = nav ? Array.from(nav.getElementsByTagName("nav")).find((n) => (n.getAttribute("epub:type") ?? "").includes("toc")) : undefined;
      const links = tocNav ? Array.from(tocNav.getElementsByTagName("a")) : [];
      if (!tocNav || links.length === 0) issues.push({ level: "error", message: "nav.xhtml has no epub:type=\"toc\" navigation with entries." });
      else {
        const broken = links.filter((a) => !zip.file(resolve(dirOf(navPath), a.getAttribute("href") ?? "")));
        if (broken.length) issues.push({ level: "error", message: "nav.xhtml has links to files that do not exist." });
        else pass(`nav.xhtml lists ${links.length} entries, all resolving`);
      }
    }

    /* ---- toc.ncx ---- */
    const ncxItem = ncxId ? manifestIds.get(ncxId) : undefined;
    if (ncxItem) {
      const ncxPath = resolve(base, ncxItem.getAttribute("href") ?? "");
      const ncx = docs.get(ncxPath);
      const uid = Array.from(ncx?.getElementsByTagName("meta") ?? []).find((m) => m.getAttribute("name") === "dtb:uid");
      if (!uid || uid.getAttribute("content") !== bookIdentifier(book)) {
        issues.push({ level: "error", message: "toc.ncx dtb:uid does not match the package identifier." });
      } else if ((ncx?.getElementsByTagName("navPoint").length ?? 0) === 0) {
        issues.push({ level: "error", message: "toc.ncx has no navPoint entries." });
      } else pass(`toc.ncx has ${ncx?.getElementsByTagName("navPoint").length} navPoints and a matching dtb:uid`);
    }

    /* ---- Cover ---- */
    if (book.cover) {
      const cov = items.find((i) => (i.getAttribute("properties") ?? "").includes("cover-image"));
      if (!cov) issues.push({ level: "error", message: "Cover image is not declared with properties=\"cover-image\"." });
      else pass("Cover image declared with properties=\"cover-image\"");
    }
  }

  /* ---- Content documents: html root, title ---- */
  for (const [p, d] of docs) {
    if (!p.endsWith(".xhtml")) continue;
    const root = d.documentElement;
    if (root.localName !== "html" || root.namespaceURI !== "http://www.w3.org/1999/xhtml") {
      issues.push({ level: "error", message: `${p}: root element must be XHTML <html>.` });
    } else if (!d.getElementsByTagName("title")[0]?.textContent?.trim()) {
      issues.push({ level: "warning", message: `${p}: empty <title>.` });
    }
  }

  return { issues, checks, fileCount: paths.length, sizeBytes: blob.size };
}
