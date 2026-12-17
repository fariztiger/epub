import { TEMPLATES } from "./templates";
import type { Book } from "./types";

export const COVER_W = 1200;
export const COVER_H = 1920; // 5:8 – Kindle/KDP friendly ratio (1:1.6)

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a clean typographic cover that matches the chosen template and returns a JPEG data URL. */
export function generateTypographicCover(book: Book): string {
  const t = TEMPLATES[book.templateId];
  const canvas = document.createElement("canvas");
  canvas.width = COVER_W;
  canvas.height = COVER_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  ctx.fillStyle = t.cover.bg;
  ctx.fillRect(0, 0, COVER_W, COVER_H);

  // inner frame
  ctx.strokeStyle = t.cover.accent;
  ctx.lineWidth = book.templateId === "modern" ? 0 : 6;
  if (ctx.lineWidth) ctx.strokeRect(70, 70, COVER_W - 140, COVER_H - 140);
  if (book.templateId === "modern") {
    ctx.fillStyle = t.cover.accent;
    ctx.fillRect(110, 260, 160, 16);
  }

  const align = book.templateId === "modern" ? "left" : "center";
  const x = align === "left" ? 110 : COVER_W / 2;
  const maxW = COVER_W - 220;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";

  const heading = t.headingStack.split(",")[0].replace(/"/g, "").trim();
  const title = (book.metadata.title || "Untitled").toUpperCase();
  let size = 150;
  let lines: string[] = [];
  do {
    ctx.font = `${book.templateId === "modern" ? "300" : "bold"} ${size}px ${t.headingStack}`;
    lines = wrap(ctx, title, maxW);
    size -= 8;
  } while ((lines.length > 5 || lines.some((l) => ctx.measureText(l).width > maxW)) && size > 50);
  void heading;

  ctx.fillStyle = t.cover.fg;
  let y = book.templateId === "modern" ? 420 : 520;
  for (const l of lines) {
    ctx.fillText(l, x, y);
    y += size * 1.35;
  }

  if (book.metadata.subtitle) {
    ctx.fillStyle = t.cover.accent;
    ctx.font = `italic 56px ${t.bodyStack}`;
    for (const l of wrap(ctx, book.metadata.subtitle, maxW)) {
      y += 30;
      ctx.fillText(l, x, y + 30);
      y += 40;
    }
  }

  ctx.fillStyle = t.cover.fg;
  ctx.font = `600 72px ${t.headingStack}`;
  ctx.fillText((book.metadata.author || "Author Name").toUpperCase(), x, COVER_H - 220, maxW);

  return canvas.toDataURL("image/jpeg", 0.9);
}
