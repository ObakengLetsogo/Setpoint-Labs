import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./SiteHeader";

/** The frame for account, pricing and admin pages: logo, links, a centred column and the footer. */
export function SiteShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#f1f3f3]">
      <SiteHeader />
      <main className={`mx-auto w-full flex-1 px-4 pb-24 pt-10 sm:px-6 ${wide ? "max-w-[1320px]" : "max-w-[640px]"}`}>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function Card({ title, kicker, children }: { title?: string; kicker?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e4e6e9] bg-white p-5 sm:p-6">
      {kicker && <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#d9591a]">{kicker}</p>}
      {title && <h1 className="mt-1 font-display text-[26px] font-bold text-ink">{title}</h1>}
      <div className={title || kicker ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-2xl border border-[#e4e6e9] bg-white p-6">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="mb-3 h-4 animate-pulse rounded bg-[#eef0f2]" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export const buttonClass = "inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#2c3644] disabled:opacity-50";
export const accentButtonClass = "inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-[14px] font-semibold text-white transition hover:brightness-95 disabled:opacity-50";
export const ghostButtonClass = "inline-flex items-center justify-center gap-2 rounded-xl border border-[#dfe2e6] bg-white px-4 py-2.5 text-[14px] font-semibold text-ink transition hover:border-ink/30 disabled:opacity-50";
