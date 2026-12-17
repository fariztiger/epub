import type { BookOptions, TemplateId } from "./types";

export interface TemplateDef {
  id: TemplateId;
  name: string;
  tagline: string;
  /** Scene-break glyph (written into the markup, so it works without CSS generated content). */
  sceneBreak: string;
  bodyStack: string;
  headingStack: string;
  /** Colours for the generated typographic cover. */
  cover: { bg: string; fg: string; accent: string };
}

export const TEMPLATES: Record<TemplateId, TemplateDef> = {
  classic: {
    id: "classic",
    name: "Classic Literary",
    tagline: "Baskerville-style serif, traditional drop caps, floral scene dividers.",
    sceneBreak: "\u2766", // ❦
    bodyStack: `Baskerville, "Baskerville Old Face", "Libre Baskerville", Merriweather, Palatino, Georgia, serif`,
    headingStack: `Baskerville, "Baskerville Old Face", "Libre Baskerville", Merriweather, Palatino, Georgia, serif`,
    cover: { bg: "#f3ead7", fg: "#2b2118", accent: "#8a6d3b" },
  },
  modern: {
    id: "modern",
    name: "Modern Minimalist",
    tagline: "Clean sans-serif headings, geometric scene breaks, indented paragraphs.",
    sceneBreak: "\u25C6", // ◆
    bodyStack: `Charter, "Iowan Old Style", "Bitstream Charter", Georgia, serif`,
    headingStack: `"Helvetica Neue", Helvetica, Arial, "Segoe UI", sans-serif`,
    cover: { bg: "#ffffff", fg: "#111111", accent: "#e4572e" },
  },
  fantasy: {
    id: "fantasy",
    name: "Fantasy / Epic",
    tagline: "Small-caps chapter headers, ornate drop caps, star flourish separators.",
    sceneBreak: "\u2727\u2002\u2726\u2002\u2727", // ✧ ✦ ✧
    bodyStack: `Palatino, "Palatino Linotype", "Book Antiqua", "URW Palladio L", Georgia, serif`,
    headingStack: `Palatino, "Palatino Linotype", "Book Antiqua", "URW Palladio L", Georgia, serif`,
    cover: { bg: "#1b1530", fg: "#f1e3b8", accent: "#c9a24a" },
  },
};

export const TEMPLATE_LIST = Object.values(TEMPLATES);

/** Rules shared by every template. Kept deliberately conservative so older Kindles and Kobo render it. */
function baseCss(t: TemplateDef): string {
  return `@charset "UTF-8";

/* ---- OpenVellum base ---- */
html { margin: 0; padding: 0; }
body {
  margin: 0;
  padding: 0;
  font-family: ${t.bodyStack};
  line-height: 1.5;
  orphans: 2;
  widows: 2;
}
section { margin: 0; padding: 0; }
h1, h2, h3, h4, h5, h6 {
  font-family: ${t.headingStack};
  line-height: 1.25;
  page-break-after: avoid;
  break-after: avoid;
  -webkit-hyphens: none;
  -epub-hyphens: none;
  hyphens: none;
}
h2 { font-size: 1.3em; margin: 1.6em 0 0.6em; }
h3 { font-size: 1.1em; margin: 1.4em 0 0.5em; }
h4, h5, h6 { font-size: 1em; margin: 1.2em 0 0.4em; }
p { margin: 0; }
em, i { font-style: italic; }
strong, b { font-weight: bold; }
a { color: inherit; text-decoration: underline; }
img { max-width: 100%; height: auto; }
code { font-family: "Courier New", Courier, monospace; font-size: 0.9em; }
pre { font-family: "Courier New", Courier, monospace; font-size: 0.85em; white-space: pre-wrap; margin: 1em 0; }
ul, ol { margin: 1em 0; padding-left: 1.6em; }
li { margin: 0.2em 0; }
li p { text-indent: 0; }
table { border-collapse: collapse; margin: 1em auto; }
td, th { border: 1px solid #999; padding: 0.25em 0.6em; }
blockquote {
  margin: 1.2em 1.5em;
  font-style: italic;
}
blockquote p { text-indent: 0; margin-bottom: 0.6em; }

/* Cover */
.cover { text-align: center; margin: 0; padding: 0; }
.cover img { max-width: 100%; height: auto; }

/* Title page */
.titlepage { text-align: center; margin-top: 22%; }
.titlepage h1.book-title { margin: 0 0 0.3em; font-size: 2.1em; }
.titlepage .book-subtitle { text-indent: 0; font-style: italic; font-size: 1.15em; margin: 0 0 3em; }
.titlepage .book-author { text-indent: 0; font-size: 1.25em; margin: 0 0 0.4em; letter-spacing: 0.08em; text-transform: uppercase; }
.titlepage .book-publisher { text-indent: 0; font-size: 0.85em; margin-top: 4em; }

/* Copyright */
.copyright { margin-top: 18%; font-size: 0.8em; text-align: left; }
.copyright p { text-indent: 0; margin: 0 0 0.9em; }

/* Dedication */
.dedication { margin-top: 26%; text-align: center; font-style: italic; }
.dedication p { text-indent: 0; margin-bottom: 0.8em; }

/* Back matter */
.backmatter h1.matter-title { margin-bottom: 1.2em; }

/* Scene break */
p.scenebreak { text-indent: 0; text-align: center; margin: 1.6em 0; }
`;
}

function classicCss(o: BookOptions): string {
  return `
/* ---- Classic Literary ---- */
body { text-align: justify; -webkit-hyphens: auto; -epub-hyphens: auto; hyphens: auto; }
p { text-indent: 1.4em; }
p.first, h1 + p, h2 + p, h3 + p { text-indent: 0; }
h1.chapter-heading { text-align: center; margin: 3em 0 2.5em; font-weight: normal; }
h1.chapter-heading span { display: block; }
.chapter-label { font-size: 0.8em; letter-spacing: 0.25em; text-transform: uppercase; margin-bottom: 0.7em; }
.chapter-title { font-size: 1.6em; font-style: italic; }
.chapter-label + .chapter-title { margin-top: 0.1em; }
h1.matter-title { text-align: center; font-weight: normal; font-style: italic; font-size: 1.6em; margin: 3em 0 1.5em; }
h2 { text-align: center; font-style: italic; font-weight: normal; }
p.scenebreak { color: #555; font-size: 1.3em; margin: 1.4em 0; }
.titlepage h1.book-title { font-weight: normal; letter-spacing: 0.04em; }
${
  o.dropCaps
    ? `p.first:first-letter {
  float: left;
  font-size: 3.1em;
  line-height: 0.85;
  padding: 0.04em 0.09em 0 0;
  font-weight: bold;
}`
    : ""
}
`;
}

function modernCss(o: BookOptions): string {
  return `
/* ---- Modern Minimalist ---- */
body { text-align: left; }
p { text-indent: 1.1em; margin: 0; }
p.first, h1 + p, h2 + p, h3 + p { text-indent: 0; }
h1.chapter-heading { text-align: left; margin: 3em 0 2em; font-weight: 300; letter-spacing: -0.01em; }
h1.chapter-heading span { display: block; }
.chapter-label { font-size: 0.7em; font-weight: bold; letter-spacing: 0.3em; text-transform: uppercase; color: #777; margin-bottom: 0.6em; }
.chapter-title { font-size: 1.9em; font-weight: 300; }
h1.matter-title { text-align: left; font-weight: 300; font-size: 1.9em; margin: 3em 0 1.4em; }
h2, h3 { font-weight: 600; }
p.scenebreak { color: #999; font-size: 0.6em; letter-spacing: 0.9em; margin: 2.4em 0; padding-left: 0.9em; }
blockquote { font-style: normal; border-left: 2px solid #bbb; margin-left: 0; padding-left: 1em; }
.titlepage h1.book-title { font-weight: 300; font-size: 2.4em; }
.titlepage .book-subtitle { font-style: normal; color: #555; }
.titlepage .book-author { font-family: ${TEMPLATES.modern.headingStack}; font-size: 0.95em; letter-spacing: 0.3em; }
${
  o.dropCaps
    ? `p.first:first-letter {
  font-family: ${TEMPLATES.modern.headingStack};
  float: left;
  font-size: 3em;
  line-height: 0.85;
  font-weight: 300;
  padding: 0.04em 0.1em 0 0;
}`
    : ""
}
`;
}

function fantasyCss(o: BookOptions): string {
  return `
/* ---- Fantasy / Epic ---- */
body { text-align: justify; -webkit-hyphens: auto; -epub-hyphens: auto; hyphens: auto; }
p { text-indent: 1.3em; }
p.first, h1 + p, h2 + p, h3 + p { text-indent: 0; }
h1.chapter-heading { text-align: center; margin: 3em 0 2.4em; font-weight: normal; font-variant: small-caps; letter-spacing: 0.12em; }
h1.chapter-heading span { display: block; }
.chapter-label { font-size: 0.85em; letter-spacing: 0.3em; font-variant: small-caps; color: #6b1d1d; margin-bottom: 0.5em; }
.chapter-title { font-size: 1.7em; border-bottom: 1px solid #6b1d1d; padding-bottom: 0.35em; }
h1.matter-title { text-align: center; font-weight: normal; font-variant: small-caps; letter-spacing: 0.12em; font-size: 1.7em; margin: 3em 0 1.5em; }
h2 { text-align: center; font-variant: small-caps; letter-spacing: 0.08em; font-weight: normal; }
p.scenebreak { color: #6b1d1d; font-size: 1.1em; letter-spacing: 0.1em; margin: 1.6em 0; }
.titlepage h1.book-title { font-variant: small-caps; font-weight: normal; letter-spacing: 0.1em; font-size: 2.3em; }
${
  o.dropCaps
    ? `p.first:first-letter {
  float: left;
  font-size: 3.6em;
  line-height: 0.82;
  padding: 0.05em 0.08em 0 0;
  color: #6b1d1d;
  font-weight: bold;
}
p.first:first-line { font-variant: small-caps; letter-spacing: 0.04em; }`
    : `p.first:first-line { font-variant: small-caps; letter-spacing: 0.04em; }`
}
`;
}

/** The complete, e-reader-safe stylesheet that ships as OEBPS/stylesheet.css. */
export function buildStylesheet(id: TemplateId, options: BookOptions): string {
  const t = TEMPLATES[id];
  const specific = id === "classic" ? classicCss(options) : id === "modern" ? modernCss(options) : fantasyCss(options);
  return baseCss(t) + specific;
}
