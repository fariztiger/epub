# OpenVellum

A free, 100% client-side book formatter. Write or paste your manuscript, pick a typography template,
preview it on a Kindle / iPhone / iPad, and export a production-ready **EPUB 3** file — all in the browser.
No account, no server, no uploads. Your manuscript lives in `localStorage`.

## Features

- **Book details** – title, subtitle, author, ISBN (checksum-validated), publisher, language (BCP-47), date, blurb.
- **Cover** – upload + drag/zoom crop to 5:8 (1200×1920 JPEG), or generate a typographic cover.
- **Structure manager** – drag-and-drop ordering (plus up/down buttons) of Front Matter (Title, Copyright, Dedication),
  Chapters, and Back Matter (About the Author, Also By, Acknowledgments).
- **Editor** – Markdown with a toolbar, rich-text paste (Word / Google Docs / web → Markdown), manuscript import
  (`.md`, `.txt`, `.html`, split into chapters at each `# Heading`).
- **3 templates** – Classic Literary, Modern Minimalist, Fantasy / Epic (drop caps, small caps, scene-break ornaments).
- **Live device simulator** – paginated Kindle Paperwhite (e-ink look), iPhone and iPad frames, text-size control.
- **EPUB 3 compiler** (`src/lib/epubGenerator.ts`, JSZip) – `mimetype` (first, stored), `META-INF/container.xml`,
  `OEBPS/content.opf`, `nav.xhtml`, `toc.ncx`, `stylesheet.css`, `chapterN.xhtml`, `images/cover.jpg`.
- **Built-in validator** (`src/lib/epubValidator.ts`) – pre-flight manuscript checks + structural checks of the generated
  zip (mimetype bytes, well-formed XML, manifest/spine integrity, nav & NCX links, identifier match).
- **Print view** (`/print`) – trim sizes 5×8, 5.5×8.5, 6×9; use *Print → Save as PDF*.
- **Backup / restore** the whole project as JSON.

## Project layout

```
src/lib/types.ts          data model (Book, Metadata, Section…)
src/lib/metadata.ts       metadata schema, ISBN + language validation
src/lib/templates.ts      the 3 templates → e-reader-safe CSS
src/lib/markdown.ts       Markdown → strict XHTML (smart typography, scene breaks)
src/lib/htmlToMarkdown.ts rich-text paste converter
src/lib/bookRenderer.ts   section XHTML, preview + print documents
src/lib/epubGenerator.ts  JSZip EPUB 3 builder
src/lib/epubValidator.ts  pre-flight + package validation
src/lib/useBook.ts        state + localStorage persistence
src/components/*          Sidebar, ChapterEditor, MetadataPanel, DesignPanel, DevicePreview, CoverCropper…
src/app/page.tsx          editor   ·   src/app/print/page.tsx   print view
```

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

## Deploy to Vercel ($0)

1. Push this folder to a GitHub repository.
2. In Vercel choose **Add New → Project**, import the repo. The framework preset is auto-detected as Next.js.
3. Click **Deploy**. No environment variables or database are needed.

## Notes

- Fonts are system font stacks (Baskerville/Palatino/Georgia/Charter) – nothing is embedded, so there are no
  licensing concerns and files stay small. E-readers let the reader choose their own font anyway.
- Ornament glyphs (❦ ◆ ✧ ✦) rely on the reader's fallback fonts; they render on Apple Books, Kobo, Kindle apps and
  current Kindles. If a device shows an empty box, switch the template or replace the glyph in `templates.ts`.
- The built-in validator is not a substitute for **EPUBCheck** (Java) – run that or Kindle Previewer before
  submitting to a store.
