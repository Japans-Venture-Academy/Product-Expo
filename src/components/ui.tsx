import Image from "next/image";
import type { ReactNode } from "react";

export { Card, type CardTone } from "./Card";

// Small shared building blocks so pages look consistent on phones, styled
// like the JVA Product Expo website. Colors and the .cta / .ghost / .gborder
// classes live in src/app/globals.css.

// Red pill with the dark arrow chip (the website's "Register Now" button).
export const buttonClass = "cta w-full justify-center";

// Outline pill (the website's "Learn More" button), in a smaller size.
export const secondaryButtonClass = "ghost min-h-9 shrink-0 px-4 py-2 text-sm";

export const inputClass =
  "w-full rounded-xl border border-line-2 bg-[rgb(10_6_8/0.45)] px-3.5 py-2.5 text-base text-fg placeholder:text-faint focus:border-brand-hot/70 focus:outline-none focus:ring-3 focus:ring-brand/25 disabled:opacity-50";

// Small red uppercase label at the top of cards ("TODAY", "LEADERBOARD"…),
// like "WHERE" / "WHEN" on the website's venue card.
export const sectionTitleClass = "mb-3 text-[11px] font-bold uppercase tracking-[0.35em] text-brand-text";

export const linkClass = "text-brand-text underline underline-offset-3 hover:text-fg";

// Big heavy title with a red dot (like "Venue." on the website). Titles that
// already end in punctuation ("What do they do?") get no extra dot.
export function Title({ children, as: Tag = "h1", className = "" }: { children: string; as?: "h1" | "h2"; className?: string }) {
  const dot = /[\p{L}\p{N}]$/u.test(children);
  return (
    <Tag className={className}>
      {children}
      {dot && (
        <span aria-hidden="true" className="text-brand">
          .
        </span>
      )}
    </Tag>
  );
}

export function Page({ title, header, children }: { title: string; header?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-4 pb-32 pt-4">
      {header}
      <header className={`mb-8 text-center ${header ? "" : "pt-6"}`}>
        <Title className="text-[clamp(2.4rem,11vw,3rem)] font-black leading-[0.95] tracking-[-0.045em] [text-shadow:0_4px_30px_rgb(0_0_0/0.45)]">
          {title}
        </Title>
        <span aria-hidden="true" className="shimmer" />
      </header>
      {children}
    </main>
  );
}

// Section heading inside a page, centered with a red dot ("Supported by." on the website).
export function SectionTitle({ children }: { children: string }) {
  return <Title as="h2" className="mb-5 text-center text-[1.9rem] tracking-[-0.03em]">{children}</Title>;
}

export function Divider() {
  return (
    <div aria-hidden="true" className="divider my-2">
      <i />
      <b />
      <span className="divider__star" />
      <b />
      <i />
    </div>
  );
}

// Errors use the "!" badge and a dashed border, so they never look like the
// (also red) JVA brand color.
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "success" }) {
  const tones = {
    info: { box: "border-line-2 bg-[rgb(10_6_8/0.62)]", icon: "bg-fg/15 text-fg", mark: "i" },
    error: { box: "border-dashed border-warn bg-[rgb(10_6_8/0.62)]", icon: "bg-warn text-ink", mark: "!" },
    success: { box: "border-ok/45 bg-[rgb(6_20_14/0.7)]", icon: "bg-ok text-ink", mark: "✓" },
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`mb-4 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm text-fg/85 shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] ${tones.box}`}
    >
      <span aria-hidden="true" className={`mt-px grid size-5 shrink-0 place-items-center rounded-full text-xs font-black ${tones.icon}`}>
        {tones.mark}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Loading() {
  return <p className="text-center text-sm text-muted">Loading…</p>;
}

export type PillTone = "open" | "live" | "done" | "later";

// Status label. "open" (red, blinking dot) means "you can act now".
export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  const tones = {
    open: "bg-(image:--grad-red) text-white shadow-[0_6px_18px_-6px_rgb(255_60_40/0.6)]",
    live: "border border-[rgb(255_60_40/0.6)] bg-linear-to-r from-brand/30 to-[rgb(8_4_6/0.62)] text-white",
    done: "border border-line-2 bg-[rgb(8_4_6/0.62)] text-fg",
    later: "border border-line bg-raised text-faint",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${tones[tone]}`}>
      {tone === "open" && <span aria-hidden="true" className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />}
      {children}
    </span>
  );
}

// The official JVA logo with its white glow and pulsing halo, then the
// event line, like the top of the JVA Product Expo website.
export function Hero() {
  return (
    <div className="grid place-items-center gap-5 pb-4 pt-6 text-center">
      <div className="relative isolate grid place-items-center">
        <span aria-hidden="true" className="halo" />
        <Image
          src="/jva-logo-white.png"
          alt="Japan's Venture Academy"
          width={640}
          height={529}
          unoptimized
          loading="eager"
          className="relative h-auto w-[92px] [filter:var(--logo-glow)]"
        />
      </div>
      <p className="eyebrow">
        Japan&apos;s Venture Academy <span>×</span> Shibuya City · 8th Cohort
      </p>
    </div>
  );
}
