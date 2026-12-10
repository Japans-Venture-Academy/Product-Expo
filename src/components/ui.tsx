import type { ReactNode } from "react";

import { PageTopBar } from "./PageTopBar";
import { PixelAstronaut } from "./PixelAstronaut";

// Small shared building blocks so pages look consistent on phones.
// Pixel edition: the launch pad's look (pixel frames from globals.css, Pixelify
// Sans titles, Silkscreen labels) with Satoshi kept for body text.

export const buttonClass =
  "btn-cta inline-flex min-h-12 w-full items-center justify-center px-4 py-2 text-white disabled:opacity-45";

export const secondaryButtonClass =
  "btn-ghost inline-flex shrink-0 items-center justify-center px-2.5 py-1.5 text-sm font-medium text-white/85 disabled:opacity-40";

export const inputClass =
  "px-field w-full px-2.5 py-2 text-base text-white placeholder:text-white/30 focus:outline-none disabled:opacity-50";

// Text helpers so pages stay consistent.
export const mutedClass = "text-white/60";
export const faintClass = "text-white/45";
export const linkClass = "font-medium text-jva-text underline decoration-jva-text/30 underline-offset-4";
export const errorTextClass = "mt-1.5 text-sm text-jva-text";
export const labelClass = "block text-sm font-medium text-white/80";

export function Page({
  title,
  eyebrow,
  lead,
  subtitle,
  children,
}: {
  title: string;
  eyebrow?: string;
  /** Italic tagline under the title (brand voice). */
  lead?: ReactNode;
  /** Plain one-line explanation under the title (what to do on this page). */
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="app-page mx-auto max-w-md px-4 pb-32 pt-4">
      <header className="rise mb-5">
        <PageTopBar />
        <p className="eyebrow mt-5">
          {eyebrow ?? (
            <>
              Product Expo <span className="text-jva">·</span> 8th cohort
            </>
          )}
        </p>
        <h1 className="px-title title-dot mt-2 text-[2.15rem] leading-[1.05]">{title}</h1>
        {lead && <p className="mt-2 text-lg font-medium italic leading-snug text-white/90">{lead}</p>}
        {subtitle && (
          <p role="status" className="mt-2 text-[15px] leading-relaxed text-white/60">
            {subtitle}
          </p>
        )}
      </header>
      {children}
    </main>
  );
}

export function Card({ children, className = "", live = false }: { children: ReactNode; className?: string; live?: boolean }) {
  return <section className={`panel rise mb-4 p-4 ${live ? "panel--live" : ""} ${className}`}>{children}</section>;
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "success" }) {
  const tones = {
    info: "border-navy-hi/30 bg-navy/15 text-white/85",
    error: "border-jva-hi/45 bg-jva/15 text-white",
    success: "border-emerald-400/35 bg-emerald-500/12 text-emerald-50",
  };
  const bars = { info: "bg-navy-hi", error: "bg-jva-hi", success: "bg-emerald-400" };
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`relative mb-4 overflow-hidden border-2 py-3 pl-5 pr-4 text-sm leading-relaxed ${tones[tone]}`}
    >
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${bars[tone]}`} />
      {children}
    </p>
  );
}

export function Loading() {
  return (
    <div className="flex items-center gap-3.5 py-2" role="status">
      <PixelAstronaut pose="walk" size={33} />
      <span className="flex flex-1 flex-col gap-2" aria-hidden="true">
        <i className="px-skel w-3/4" />
        <i className="px-skel w-full" />
        <i className="px-skel w-1/2" />
      </span>
      <span className="eyebrow shrink-0 text-[10px]">Loading…</span>
    </div>
  );
}

/** Friendly "not yet" state: the floating astronaut, a pixel title and a line of help. */
export function Waiting({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <section className="panel rise mb-4 flex flex-col items-center px-4 pb-5 pt-6 text-center">
      <span className="px-float">
        <PixelAstronaut size={55} />
      </span>
      <span className="px-float-shadow" aria-hidden="true" />
      <p className="px-title mt-4 text-xl leading-snug">{title}</p>
      {children && <div className="mt-2 text-sm leading-relaxed text-white/65">{children}</div>}
    </section>
  );
}

// Thin progress bar used by the investing demand bars and the results ranking.
export function Bar({ percent, tone = "red" }: { percent: number; tone?: "red" | "gold" }) {
  const fill =
    tone === "gold"
      ? "bg-gradient-to-r from-amber-300 to-orange"
      : "bg-gradient-to-r from-orange via-jva to-ember shadow-[0_0_12px_rgba(255,60,40,0.55)]";
  return (
    <div className="h-2.5 overflow-hidden bg-white/[0.07]">
      <div className={`h-full transition-all duration-700 ${fill}`} style={{ width: `${percent}%` }} />
    </div>
  );
}
