import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpenVellum – free browser-based book formatter & EPUB maker",
  description:
    "Format your manuscript, pick a typography template, preview it on Kindle, iPhone and iPad, and export a valid EPUB 3 file — 100% in your browser, no account, no upload.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
