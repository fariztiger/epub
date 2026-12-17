"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Smartphone, Tablet, Minus, Plus } from "lucide-react";
import { COVER_PREVIEW_ID, buildPreviewDocument, planSections } from "@/lib/bookRenderer";
import { TEMPLATE_LIST } from "@/lib/templates";
import type { BookApi } from "@/lib/useBook";
import type { Book } from "@/lib/types";

type DeviceId = "kindle" | "iphone" | "ipad";

interface Device {
  id: DeviceId;
  label: string;
  w: number; // logical CSS px of the reading viewport
  h: number;
  scale: number; // visual scale applied to fit the column
  fontScale: number;
  grayscale: boolean;
}

const DEVICES: Device[] = [
  { id: "kindle", label: "Kindle Paperwhite", w: 330, h: 440, scale: 1, fontScale: 112, grayscale: true },
  { id: "iphone", label: "iPhone", w: 390, h: 700, scale: 0.62, fontScale: 100, grayscale: false },
  { id: "ipad", label: "iPad", w: 744, h: 1000, scale: 0.5, fontScale: 100, grayscale: false },
];

const ICONS = { kindle: BookOpen, iphone: Smartphone, ipad: Tablet } as const;

interface Props {
  book: Book;
  api: BookApi;
  previewId: string;
  onPreviewId: (id: string) => void;
}

export default function DevicePreview({ book, api, previewId, onPreviewId }: Props) {
  const [deviceId, setDeviceId] = useState<DeviceId>("kindle");
  const dev = DEVICES.find((d) => d.id === deviceId)!;
  const [fontAdjust, setFontAdjust] = useState(0); // percentage points
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const iframe = useRef<HTMLIFrameElement>(null);
  const targetPage = useRef<number | "last">(0);
  const navigating = useRef(false);

  const deferred = useDeferredValue(book);
  const targets = useMemo(() => {
    const planned = planSections(deferred);
    const list = planned.map((p) => ({ id: p.section.id, label: p.tocLabel }));
    return deferred.cover ? [{ id: COVER_PREVIEW_ID, label: "Cover" }, ...list] : list;
  }, [deferred]);

  const effectiveId = targets.some((t) => t.id === previewId) ? previewId : (targets[0]?.id ?? previewId);
  const idx = targets.findIndex((t) => t.id === effectiveId);

  const srcDoc = useMemo(
    () =>
      buildPreviewDocument(deferred, effectiveId, {
        width: dev.w,
        height: dev.h,
        fontScale: Math.max(70, dev.fontScale + fontAdjust),
        grayscale: dev.grayscale,
      }),
    [deferred, effectiveId, dev, fontAdjust],
  );

  // Selecting a different section from outside restarts at page 1.
  useEffect(() => {
    if (!navigating.current) targetPage.current = 0;
    navigating.current = false;
  }, [effectiveId]);

  // Switching device keeps you roughly where you were.
  useEffect(() => {
    targetPage.current = 0;
  }, [deviceId]);

  const scrollTo = useCallback(
    (p: number) => {
      iframe.current?.contentWindow?.scrollTo(p * dev.w, 0);
    },
    [dev.w],
  );

  const onLoad = useCallback(() => {
    const doc = iframe.current?.contentDocument;
    if (!doc) return;
    const total = Math.max(1, Math.ceil((doc.documentElement.scrollWidth - 2) / dev.w));
    const t = targetPage.current;
    const p = t === "last" ? total - 1 : Math.min(t, total - 1);
    targetPage.current = p;
    setPages(total);
    setPage(p);
    scrollTo(p);
  }, [dev.w, scrollTo]);

  const go = useCallback(
    (delta: 1 | -1) => {
      const next = page + delta;
      if (next >= 0 && next < pages) {
        targetPage.current = next;
        setPage(next);
        scrollTo(next);
        return;
      }
      const neighbour = targets[idx + delta];
      if (neighbour) {
        navigating.current = true;
        targetPage.current = delta === 1 ? 0 : "last";
        onPreviewId(neighbour.id);
      }
    },
    [page, pages, scrollTo, targets, idx, onPreviewId],
  );

  const frame = {
    kindle: "rounded-[22px] bg-gradient-to-b from-neutral-800 to-neutral-900 px-[22px] pb-[44px] pt-[22px] shadow-2xl ring-1 ring-black/40",
    iphone: "rounded-[46px] bg-neutral-900 p-[11px] shadow-2xl ring-2 ring-neutral-700",
    ipad: "rounded-[26px] bg-neutral-300 p-[16px] shadow-2xl ring-1 ring-neutral-400",
  }[deviceId];
  const screenRadius = { kindle: "rounded-[3px]", iphone: "rounded-[36px]", ipad: "rounded-[12px]" }[deviceId];
  const screenW = dev.w * dev.scale;
  const screenH = dev.h * dev.scale;
  const progress = Math.round(((page + 1) / pages) * 100);

  return (
    <div className="flex h-full flex-col bg-slate-50">
      <div className="space-y-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5" role="tablist" aria-label="Device">
            {DEVICES.map((d) => {
              const Icon = ICONS[d.id];
              return (
                <button
                  key={d.id}
                  role="tab"
                  aria-selected={d.id === deviceId}
                  onClick={() => setDeviceId(d.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${d.id === deviceId ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                  title={d.label}
                >
                  <Icon size={14} /> <span className="hidden xl:inline">{d.id === "kindle" ? "Kindle" : d.id === "iphone" ? "iPhone" : "iPad"}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 text-slate-600" aria-label="Text size">
            <button onClick={() => setFontAdjust((f) => Math.max(-30, f - 10))} className="rounded-md p-1.5 hover:bg-slate-100" aria-label="Smaller text"><Minus size={14} /></button>
            <span className="text-xs font-semibold">Aa</span>
            <button onClick={() => setFontAdjust((f) => Math.min(60, f + 10))} className="rounded-md p-1.5 hover:bg-slate-100" aria-label="Larger text"><Plus size={14} /></button>
          </div>
        </div>
        <div className="flex gap-2">
          <select
            value={effectiveId}
            onChange={(e) => onPreviewId(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
            aria-label="Preview section"
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          <select
            value={book.templateId}
            onChange={(e) => api.setTemplate(e.target.value as Book["templateId"])}
            className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
            aria-label="Template"
          >
            {TEMPLATE_LIST.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-1 items-start justify-center overflow-auto p-5">
        <div className={`relative shrink-0 ${frame}`}>
          {deviceId === "iphone" && <div className="absolute left-1/2 top-[19px] z-10 h-[18px] w-[64px] -translate-x-1/2 rounded-full bg-black" />}
          <div className={`relative overflow-hidden bg-white ${screenRadius}`} style={{ width: screenW, height: screenH }}>
            <iframe
              ref={iframe}
              title="E-reader preview"
              srcDoc={srcDoc}
              sandbox="allow-same-origin"
              onLoad={onLoad}
              scrolling="no"
              style={{
                width: dev.w,
                height: dev.h,
                border: 0,
                transform: `scale(${dev.scale})`,
                transformOrigin: "0 0",
                filter: dev.grayscale ? "grayscale(1) contrast(1.05)" : undefined,
                pointerEvents: "none",
              }}
            />
            {/* tap zones, like a real e-reader */}
            <button className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize" onClick={() => go(-1)} aria-label="Previous page" />
            <button className="absolute inset-y-0 right-0 w-1/3 cursor-e-resize" onClick={() => go(1)} aria-label="Next page" />
          </div>
          {deviceId === "kindle" && <span className="absolute bottom-[14px] left-1/2 -translate-x-1/2 text-[10px] font-semibold tracking-[0.2em] text-neutral-500">kindle</span>}
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-200 bg-white px-4 py-2.5">
        <button onClick={() => go(-1)} disabled={idx <= 0 && page === 0} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30" aria-label="Previous page"><ChevronLeft size={18} /></button>
        <div className="flex-1 text-center">
          <p className="text-xs font-medium text-slate-600">Page {page + 1} of {pages} · {progress}%</p>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-indigo-500 transition-all" style={{ width: `${progress}%` }} /></div>
        </div>
        <button onClick={() => go(1)} disabled={idx >= targets.length - 1 && page >= pages - 1} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30" aria-label="Next page"><ChevronRight size={18} /></button>
      </div>
    </div>
  );
}
