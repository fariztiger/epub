import { htmlToMarkdown } from "./htmlToMarkdown";

export interface ImportedChapter {
  title: string;
  content: string;
}

export async function readManuscriptFile(file: File): Promise<string> {
  const text = await file.text();
  if (/\.(html?|xhtml)$/i.test(file.name) || /^\s*<(!doctype|html)/i.test(text)) return htmlToMarkdown(text);
  return text;
}

/**
 * Split a manuscript into chapters on top-level "# Heading" lines.
 * Without any "# " headings the whole file becomes one chapter.
 */
export function splitManuscript(text: string, fallbackTitle: string): ImportedChapter[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const chapters: ImportedChapter[] = [];
  let current: { title: string; lines: string[] } | null = null;
  let inFence = false;

  for (const line of lines) {
    if (/^```/.test(line)) inFence = !inFence;
    const h = !inFence ? line.match(/^#\s+(.+?)\s*#*\s*$/) : null;
    if (h) {
      if (current) chapters.push({ title: current.title, content: current.lines.join("\n").trim() });
      current = { title: h[1], lines: [] };
    } else {
      if (!current) current = { title: fallbackTitle, lines: [] };
      current.lines.push(line);
    }
  }
  if (current) chapters.push({ title: current.title, content: current.lines.join("\n").trim() });
  return chapters.filter((c) => c.content || c.title !== fallbackTitle);
}
