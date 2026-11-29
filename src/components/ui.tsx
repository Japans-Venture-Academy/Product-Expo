import type { ReactNode } from "react";

// Small shared building blocks so pages look consistent on phones.
// Styling follows the JVA event site; the classes they use live in globals.css.

export const buttonClass =
  "btn-cta inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 py-3 font-bold tracking-tight text-white disabled:opacity-45";

export const secondaryButtonClass =
  "inline-flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-sm font-medium text-white/85 transition-colors active:border-jva-hi/60 active:bg-jva/15 disabled:opacity-40";

export const inputClass =
  "w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-base text-white placeholder:text-white/30 transition-colors focus:border-jva-hi/70 focus:bg-white/[0.06] focus:outline-none disabled:opacity-50";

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
    <main className="mx-auto max-w-md px-4 pb-32 pt-5">
      <header className="rise mb-5">
        <div className="flex items-center gap-2.5">
          {/* Plain <img>: one small static logo doesn't need next/image's loader. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jva-logo-white.png" alt="JVA" width={34} height={28} className="logo-glow h-7 w-auto" />
          <p className="eyebrow">
            {eyebrow ?? (
              <>
                Product Expo <span className="text-jva">·</span> 8th cohort
              </>
            )}
          </p>
        </div>
        <h1 className="title-dot mt-4 text-[2.15rem] font-black leading-[1.02] tracking-[-0.04em]">{title}</h1>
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
      className={`relative mb-4 overflow-hidden rounded-2xl border py-3 pl-5 pr-4 text-sm leading-relaxed ${tones[tone]}`}
    >
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${bars[tone]}`} />
      {children}
    </p>
  );
}

export function Loading() {
  return (
    <p className="flex items-center gap-2.5 text-sm text-white/55">
      <span className="live-dot" aria-hidden="true" />
      Loading…
    </p>
  );
}

// Thin progress bar used by the investing demand bars and the results ranking.
export function Bar({ percent, tone = "red" }: { percent: number; tone?: "red" | "gold" }) {
  const fill =
    tone === "gold"
      ? "bg-gradient-to-r from-amber-300 to-orange"
      : "bg-gradient-to-r from-orange via-jva to-ember shadow-[0_0_12px_rgba(255,60,40,0.55)]";
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
      <div className={`h-full rounded-full transition-all duration-700 ${fill}`} style={{ width: `${percent}%` }} />
    </div>
  );
}
