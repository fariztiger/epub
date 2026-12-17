import { Marked, type Tokens } from "marked";

/**
 * Markdown -> well-formed XHTML fragment.
 * EPUB content documents are parsed as XML, so every tag must be closed, every entity
 * must be one of the five XML entities (or numeric), and raw user HTML is escaped.
 */

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Strip characters that are illegal in XML 1.0. */
export function stripInvalidXmlChars(s: string): string {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
}

const SB_TOKEN = "@@OV_SCENE_BREAK@@";

const marked = new Marked({ gfm: true, breaks: false });
marked.use({
  renderer: {
    // Raw HTML typed by the author is shown literally – never injected into the book.
    html(token: Tokens.HTML | Tokens.Tag) {
      return escapeXml(token.text);
    },
    hr() {
      return `<p class="scenebreak">${SB_TOKEN}</p>\n`;
    },
    br() {
      return "<br/>";
    },
    image(token: Tokens.Image) {
      // Inline images are not bundled; fall back to alt text so the XHTML stays valid.
      return escapeXml(token.text || "");
    },
    heading(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, token: Tokens.Heading) {
      // The chapter title owns <h1>; headings written in the manuscript start at <h2>.
      const level = Math.min(6, token.depth + 1);
      return `<h${level}>${this.parser.parseInline(token.tokens as Tokens.Generic[])}</h${level}>\n`;
    },
    checkbox(token: Tokens.Checkbox) {
      return token.checked ? "[x] " : "[ ] ";
    },
  },
});

const NAMED_ENTITIES: Record<string, number> = {
  nbsp: 160, copy: 169, reg: 174, trade: 8482, mdash: 8212, ndash: 8211, hellip: 8230,
  lsquo: 8216, rsquo: 8217, ldquo: 8220, rdquo: 8221, laquo: 171, raquo: 187, bull: 8226,
  middot: 183, times: 215, deg: 176, para: 182, sect: 167, euro: 8364, pound: 163, cent: 162,
  eacute: 233, egrave: 232, agrave: 224, aacute: 225, uuml: 252, ouml: 246, auml: 228, ntilde: 241,
};

const XML_ENTITIES = new Set(["amp", "lt", "gt", "quot", "apos"]);

function fixEntities(html: string): string {
  return html.replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, name: string) => {
    if (XML_ENTITIES.has(name)) return m;
    const code = NAMED_ENTITIES[name];
    return code ? `&#${code};` : `&amp;${name};`;
  });
}

/** Smart quotes, dashes and ellipses applied to text nodes only (never inside tags, code or pre). */
export function smartTypography(html: string): string {
  let prev = "";
  let codeDepth = 0;
  const OPENERS = /[\s(\[{\u2014\u2013\u201C\u2018]/;
  const ELIDED_APOS = /^(tis|twas|twere|em|cause|til)\b|^\d\d/i;

  return html.replace(/(<[^>]*>)|([^<]+)/g, (_m, tag: string | undefined, text: string | undefined) => {
    if (tag) {
      if (/^<(pre|code)\b/i.test(tag)) codeDepth++;
      else if (/^<\/(pre|code)\b/i.test(tag)) codeDepth = Math.max(0, codeDepth - 1);
      else if (/^<\/?(p|h[1-6]|li|blockquote|div|section|header|td|th|tr|br)\b/i.test(tag)) prev = "";
      return tag;
    }
    if (!text || codeDepth > 0) return text ?? "";

    let s = text.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    s = s.replace(/---/g, "\u2014").replace(/--/g, "\u2014").replace(/\.\.\./g, "\u2026");

    let out = "";
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const before = out.length ? out[out.length - 1] : prev;
      if (ch === '"') {
        out += before === "" || OPENERS.test(before) ? "\u201C" : "\u201D";
      } else if (ch === "'") {
        const rest = s.slice(i + 1);
        const opening = before === "" || OPENERS.test(before);
        if (!opening) out += "\u2019";
        else if (ELIDED_APOS.test(rest)) out += "\u2019"; // 'tis, 'twas, '90s
        else out += "\u2018";
      } else out += ch;
    }
    if (out.length) prev = out[out.length - 1];
    return out;
  });
}

export interface RenderOptions {
  sceneBreak: string;
  smart: boolean;
}

/** Substitute {{title}} style placeholders; lines whose placeholder is empty are dropped. */
export function applyPlaceholders(md: string, values: Record<string, string>): string {
  return md
    .split("\n")
    .filter((line) => {
      const keys = [...line.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
      return !keys.some((k) => k in values && !values[k].trim());
    })
    .map((line) => line.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in values ? values[k] : m)))
    .join("\n");
}

export function markdownToXhtml(md: string, opts: RenderOptions): string {
  const src = stripInvalidXmlChars(md.replace(/\r\n?/g, "\n"));
  let html = marked.parse(src, { async: false }) as string;
  html = fixEntities(html);

  // Mark paragraphs that open a chapter / follow a heading / follow a scene break (drop caps, no indent).
  html = html.replace(/^(\s*)<p>/, '$1<p class="first">');
  html = html.replace(/(<p class="scenebreak">[\s\S]*?<\/p>\s*)<p>/g, '$1<p class="first">');
  html = html.replace(/(<\/h[2-6]>\s*)<p>/g, '$1<p class="first">');

  if (opts.smart) html = smartTypography(html);
  return html.split(SB_TOKEN).join(escapeXml(opts.sceneBreak)).trim();
}

export function countWords(md: string): number {
  const t = md.replace(/[#>*_`~\-\[\]()]/g, " ").trim();
  return t ? t.split(/\s+/).length : 0;
}
