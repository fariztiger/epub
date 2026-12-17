"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X, ZoomIn } from "lucide-react";
import { COVER_H, COVER_W } from "@/lib/cover";

interface Props {
  file: File;
  onCancel: () => void;
  onSave: (dataUrl: string) => void;
}

const VW = 300;
const VH = 480; // 5:8, same ratio as COVER_W:COVER_H

/** Drag-to-pan / zoom cropper. Output is a 1200x1920 JPEG data URL. */
export default function CoverCropper({ file, onCancel, onSave }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => setError("That file could not be read as an image.");
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const clamp = useCallback(
    (o: { x: number; y: number }, z: number) => {
      if (!img) return o;
      const s = Math.max(VW / img.width, VH / img.height) * z;
      const mx = Math.max(0, (img.width * s - VW) / 2);
      const my = Math.max(0, (img.height * s - VH) / 2);
      return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
    },
    [img],
  );

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, factor: number) => {
      if (!img) return;
      const s = Math.max(VW / img.width, VH / img.height) * zoom * factor;
      const o = clamp(off, zoom);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      const dw = img.width * s;
      const dh = img.height * s;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, w / 2 + o.x * factor - dw / 2, h / 2 + o.y * factor - dh / 2, dw, dh);
    },
    [img, zoom, off, clamp],
  );

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) draw(ctx, VW, VH, 1);
  }, [draw]);

  function save() {
    const out = document.createElement("canvas");
    out.width = COVER_W;
    out.height = COVER_H;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    draw(ctx, COVER_W, COVER_H, COVER_W / VW);
    onSave(out.toDataURL("image/jpeg", 0.88));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Crop cover">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Crop cover image</h2>
          <button onClick={onCancel} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
        </div>
        {error ? (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-slate-500">Drag to reposition, use the slider to zoom. Output is 1200 × 1920 px (5:8), the standard ebook cover ratio.</p>
            <div className="flex justify-center rounded-xl bg-slate-100 p-4">
              <canvas
                ref={canvas}
                width={VW}
                height={VH}
                className="cursor-grab touch-none rounded shadow-lg active:cursor-grabbing"
                style={{ width: VW, height: VH }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (d) setOff(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }, zoom));
                }}
                onPointerUp={() => (drag.current = null)}
              />
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm text-slate-600">
              <ZoomIn size={16} />
              <input
                type="range"
                min={1}
                max={4}
                step={0.01}
                value={zoom}
                onChange={(e) => {
                  const z = Number(e.target.value);
                  setZoom(z);
                  setOff((o) => clamp(o, z));
                }}
                className="flex-1 accent-indigo-600"
                aria-label="Zoom"
              />
            </label>
          </>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Cancel</button>
          <button onClick={save} disabled={!img} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">Use this crop</button>
        </div>
      </div>
    </div>
  );
}
