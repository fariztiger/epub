/**
 * Minimal, dependency-free HTML -> Markdown converter used for "rich text paste"
 * (Word, Google Docs, web pages) and for importing .html manuscripts.
 */

const BLOCK = new Set([
  "P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "BLOCKQUOTE", "HR", "PRE",
  "TABLE", "SECTION", "ARTICLE", "HEADER", "FOOTER", "FIGURE", "BODY",
]);

function wrapInline(inner: string, mark: string): string {
  if (!inner.trim()) return inner;
  const lead = inner.match(/^\s*/)?.[0] ?? "";
  const trail = inner.match(/\s*$/)?.[0] ?? "";
  return `${lead}${mark}${inner.trim()}${mark}${trail}`;
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? "").replace(/[\u00A0\s]+/g, " ").replace(/([*_])/g, "\\$1");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName;
  const kids = () => Array.from(el.childNodes).map(inline).join("");
  const style = (el.getAttribute("style") || "").toLowerCase();

  switch (tag) {
    case "BR":
      return "  \n";
    case "B":
    case "STRONG":
      return /font-weight:\s*(normal|400)/.test(style) ? kids() : wrapInline(kids(), "**");
    case "I":
    case "EM":
    case "CITE":
      return wrapInline(kids(), "*");
    case "CODE":
      return wrapInline(el.textContent ?? "", "`");
    case "A": {
      const href = el.getAttribute("href");
      const text = kids();
      return href && /^(https?:|mailto:)/i.test(href) && text.trim() ? `[${text.trim()}](${href})` : text;
    }
    case "SPAN": {
      let out = kids();
      if (/font-style:\s*italic/.test(style)) out = wrapInline(out, "*");
      if (/font-weight:\s*(bold|[6-9]00)/.test(style)) out = wrapInline(out, "**");
      return out;
    }
    case "SCRIPT":
    case "STYLE":
    case "IMG":
      return "";
    default:
      return kids();
  }
}

function blocks(parent: Node, listDepth = 0): string[] {
  const out: string[] = [];
  let buf = "";
  const flush = () => {
    const t = buf.replace(/[ \t]+\n/g, "\n").replace(/ {2,}/g, " ").trim();
    if (t) out.push(t);
    buf = "";
  };

  parent.childNodes.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE && BLOCK.has((node as HTMLElement).tagName)) {
      flush();
      const el = node as HTMLElement;
      const tag = el.tagName;
      if (/^H[1-6]$/.test(tag)) {
        const text = inline(el).replace(/\*\*/g, "").trim();
        if (text) out.push(`${"#".repeat(Number(tag[1]))} ${text}`);
      } else if (tag === "HR") {
        out.push("* * *");
      } else if (tag === "BLOCKQUOTE") {
        const inner = blocks(el).join("\n\n");
        if (inner) out.push(inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n"));
      } else if (tag === "UL" || tag === "OL") {
        const items: string[] = [];
        let n = 1;
        el.childNodes.forEach((li) => {
          if ((li as HTMLElement).tagName !== "LI") return;
          const text = blocks(li, listDepth + 1).join(" ").trim();
          if (text) items.push(`${"  ".repeat(listDepth)}${tag === "OL" ? `${n++}.` : "-"} ${text}`);
        });
        if (items.length) out.push(items.join("\n"));
      } else if (tag === "PRE") {
        out.push("```\n" + (el.textContent ?? "").replace(/\n$/, "") + "\n```");
      } else if (tag === "P" || tag === "LI") {
        const t = inline(el).replace(/ {2,}/g, " ").trim();
        if (t) out.push(t);
      } else {
        // DIV / SECTION / etc: recurse so nested blocks are preserved
        out.push(...blocks(el, listDepth));
      }
    } else {
      buf += inline(node);
    }
  });
  flush();
  return out;
}

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("style,script,head,meta,title,link,xml").forEach((n) => n.remove());
  return blocks(doc.body).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}
