"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { PixelAstronaut } from "@/components/PixelAstronaut";
import { secondaryButtonClass } from "@/components/ui";
import type { StartupId } from "@/content/startups";
import { formatYen, INVEST_STEP } from "@/lib/constants";

import { REASONS, SUMMARIES, SUMMARY_PARTS, type DemoStartup, type Reason } from "../_lib/data";
import { draftTotal, FINAL_STEP, reactionOf, STEPS, useDemo } from "../_lib/store";

// DEMO ONLY: shared pieces for the feedback demo pages.

/* ---------- page frame ---------- */

export function DemoPage({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="app-page mx-auto max-w-md px-4 pb-48 pt-4">
      <header className="rise mb-5">
        <div className="px-topbar">
          <Link href="/demo" className="px-pill">
            <svg aria-hidden="true" viewBox="0 0 6 10" width="6" height="10" shapeRendering="crispEdges" fill="currentColor">
              <path d="M4 0h2v2H4zM2 2h2v2H2zM0 4h2v2H0zM2 6h2v2H2zM4 8h2v2H4z" />
            </svg>
            Demo
          </Link>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jva-logo-white.png" alt="JVA" width={34} height={28} className="px-logo logo-glow" />
          <span className="px-pill px-pill-sec" style={{ "--c": "#ffd84a" } as CSSProperties}>
            Preview
          </span>
        </div>
        <p className="eyebrow mt-5">
          Product Expo <span className="text-jva">·</span> feedback demo
        </p>
        <h1 className="px-title title-dot mt-2 text-[2.15rem] leading-[1.05]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-white/60">{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}

/** A label on demo pages saying what kind of change a block is. */
export function Tag({ kind }: { kind: "new" | "better" | "ok" | "have" }) {
  const look = {
    new: ["NEW", "#3dff8a"],
    better: ["IMPROVED", "#3fa9ff"],
    ok: ["NEEDS OWNER OK", "#ffd84a"],
    have: ["ALREADY IN ROCKET", "rgba(255,255,255,0.55)"],
  }[kind];
  return (
    <span
      className="inline-block border-2 px-1.5 py-px font-[family-name:var(--font-label)] text-[9px] uppercase tracking-[0.05em]"
      style={{ color: look[1], borderColor: look[1] }}
    >
      {look[0]}
    </span>
  );
}

export function Chip({
  on,
  onClick,
  children,
  disabled = false,
  small = false,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`px-choice select-none ${small ? "px-2 py-1 text-[13px]" : "px-2.5 py-1.5 text-sm"} disabled:opacity-40 ${
        on ? "px-choice-on font-medium text-white" : "text-white/75"
      }`}
    >
      {children}
    </button>
  );
}

export function Pills({ items, tone = "plain" }: { items: readonly string[]; tone?: "plain" | "help" | "look" }) {
  const color = tone === "help" ? "border-emerald-400/40 text-emerald-200" : tone === "look" ? "border-amber-300/45 text-amber-100" : "border-white/12 text-white/70";
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((s) => (
        <li key={s} className={`border bg-white/[0.04] px-2 py-0.5 text-xs ${color}`}>
          {s}
        </li>
      ))}
    </ul>
  );
}

export function WaitingBox({ title, children }: { title: ReactNode; children?: ReactNode }) {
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

/* ---------- startup summary card (P1 #1) ---------- */

export function StartupHeader({ startup, right }: { startup: DemoStartup; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: startup.color }}>
          {startup.tag}
        </p>
        <h2 className="mt-1 truncate text-xl">{startup.name}</h2>
      </div>
      {right}
    </div>
  );
}

/** The same 6 parts for every team. Locked until the team's Q&A starts. */
export function SummaryCard({ startup, open }: { startup: DemoStartup; open: boolean }) {
  const s = SUMMARIES[startup.id];
  if (!open) {
    return (
      <div className="mt-3 space-y-2">
        <p className="text-sm text-white/85">{startup.hook}</p>
        <Pills items={startup.sectors} />
        <p className="text-sm text-white/45">🔒 The full card (problem, solution, customer, evidence, money plan) opens when the pitch ends.</p>
      </div>
    );
  }
  return (
    <dl className="mt-3 space-y-2.5">
      {SUMMARY_PARTS.map((p) => (
        <div key={p.key} className="border-l-2 pl-2.5" style={{ borderColor: `${startup.color}88` }}>
          <dt className="eyebrow text-[10px]" style={{ color: startup.color }}>
            {p.label}
          </dt>
          <dd className="mt-0.5 text-[15px] leading-snug text-white/85">{s[p.key]}</dd>
        </div>
      ))}
      <p className="text-xs text-white/40">
        {s.source === "poster" ? "From the team's expo poster." : "Draft text: the team still has to confirm it."}
      </p>
    </dl>
  );
}

/* ---------- reasons + note (P1 #2) ---------- */

export function ReasonChips({ id }: { id: StartupId }) {
  const { state, react } = useDemo();
  const r = reactionOf(state, id);
  const toggle = (reason: Reason) =>
    react(id, { reasons: r.reasons.includes(reason) ? r.reasons.filter((x) => x !== reason) : [...r.reasons, reason] });
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Why? (optional)">
      {REASONS.map((reason) => (
        <Chip key={reason} small on={r.reasons.includes(reason)} onClick={() => toggle(reason)}>
          {reason}
        </Chip>
      ))}
    </div>
  );
}

/* ---------- amount stepper (P0 #3) ---------- */

const roundDown = (n: number, to: number) => Math.floor(n / to) * to;

export function AmountControl({ id, color, disabled }: { id: StartupId; color: string; disabled: boolean }) {
  const { state, budget, react } = useDemo();
  const amount = reactionOf(state, id).draft;
  const remaining = budget - draftTotal(state);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");

  const set = (value: number) => react(id, { draft: Math.max(0, Math.min(value, amount + remaining)) });
  const quick = [25, 50, 75, 100];

  return (
    <div className="mt-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Remove ${formatYen(INVEST_STEP)}`}
          className={`${secondaryButtonClass} size-11 !p-0 text-xl`}
          disabled={disabled || amount <= 0}
          onClick={() => set(amount - INVEST_STEP)}
        >
          −
        </button>
        {typing ? (
          <form
            className="flex min-w-0 flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              set(roundDown(Number(typed.replace(/[^0-9]/g, "")) || 0, 10_000));
              setTyping(false);
            }}
          >
            <input
              autoFocus
              inputMode="numeric"
              aria-label="Amount in yen"
              className="px-field w-full px-2 py-1.5 text-center text-lg tabular-nums text-white"
              value={typed}
              placeholder="e.g. 300000"
              onChange={(e) => setTyped(e.target.value)}
              onBlur={(e) => e.currentTarget.form?.requestSubmit()}
            />
          </form>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setTyped(amount ? String(amount) : "");
              setTyping(true);
            }}
            className={`min-w-0 flex-1 text-center text-xl font-black tabular-nums tracking-[-0.02em] underline decoration-white/15 decoration-dotted underline-offset-4 ${amount > 0 ? "text-white" : "text-white/40"}`}
            aria-label={`${formatYen(amount)}. Tap to type an amount`}
          >
            {formatYen(amount)}
          </button>
        )}
        <button
          type="button"
          aria-label={`Add ${formatYen(INVEST_STEP)}`}
          className={`${secondaryButtonClass} size-11 !p-0 text-xl`}
          disabled={disabled || remaining < INVEST_STEP}
          onClick={() => set(amount + INVEST_STEP)}
        >
          +
        </button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="Quick amounts (share of your whole fund)">
        {quick.map((pct) => {
          const value = pct === 100 ? amount + remaining : roundDown((budget * pct) / 100, 10_000);
          return (
            <button
              key={pct}
              type="button"
              disabled={disabled || value > amount + remaining}
              onClick={() => set(value)}
              className={`${secondaryButtonClass} !px-1 !py-1 text-[12px] tabular-nums ${amount === value && amount > 0 ? "!text-white" : ""}`}
            >
              {pct === 100 ? "All left" : `${pct}%`}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 h-[3px] bg-white/[0.07]" aria-hidden="true">
        <div className="h-full transition-all duration-300" style={{ width: `${budget > 0 ? (amount / budget) * 100 : 0}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

/* ---------- bottom: the host remote strip + tabs ---------- */

const ICONS: Record<string, ReactNode> = {
  star: <path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />,
  pitch: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  invest: <path d="M4 18 9.5 12.5l3.5 3.5L20 9M14.5 9H20v5.5" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.7 2.5 3 5.2" />
    </>
  ),
  results: (
    <>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.6M17 6h2.5a2.5 2.5 0 0 1-2.6 3.6" />
    </>
  ),
};

export function DemoNav() {
  const pathname = usePathname();
  const { state, phase, update } = useDemo();
  const [sheet, setSheet] = useState(false);

  // The real tab bar would sit under ours: hide it while a demo page is on
  // screen. Hidden (cached) demo pages run this cleanup, so the real app's
  // tab bar comes back on real pages.
  useEffect(() => {
    document.documentElement.classList.add("demo-mode");
    return () => document.documentElement.classList.remove("demo-mode");
  }, []);

  const links = [
    { href: "/demo", label: "Demo", icon: "star", live: false },
    { href: "/demo/pitch", label: "Pitch", icon: "pitch", live: phase.onStage !== null },
    { href: "/demo/invest", label: "Invest", icon: "invest", live: phase.finalOpen && !state.submitted },
    { href: "/demo/people", label: "People", icon: "people", live: phase.groupsOut && !phase.revealed },
    { href: "/demo/results", label: "Exit", icon: "results", live: phase.revealed },
  ];
  const go = (delta: number) => update((s) => ({ ...s, step: Math.max(0, Math.min(STEPS.length - 1, s.step + delta)) }));

  return (
    <>
      <nav aria-label="Demo" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-white/[0.09] bg-[#08060b]">
        {/* the host remote: plays the organizers' admin panel for the demo */}
        <div className="mx-auto flex max-w-md items-center gap-2 border-b-2 border-dashed border-amber-300/25 bg-amber-300/[0.06] px-2 py-1.5">
          <button type="button" className={`${secondaryButtonClass} !px-2.5 !py-1`} aria-label="Previous step" disabled={state.step === 0} onClick={() => go(-1)}>
            ◀
          </button>
          <button type="button" onClick={() => setSheet(true)} className="min-w-0 flex-1 text-left" aria-label="Open the host remote">
            <span className="block font-[family-name:var(--font-label)] text-[9px] uppercase tracking-[0.06em] text-amber-300">
              Host remote · {state.step + 1}/{STEPS.length}
            </span>
            <span className="block truncate text-[13px] font-medium text-white">{STEPS[state.step]}</span>
          </button>
          <button
            type="button"
            className={`${secondaryButtonClass} !px-2.5 !py-1`}
            aria-label="Next step"
            disabled={state.step === STEPS.length - 1}
            onClick={() => go(1)}
          >
            ▶
          </button>
        </div>
        <ul className="mx-auto flex max-w-md justify-between px-1 pb-[env(safe-area-inset-bottom)]">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <li key={link.href} className="flex-1">
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center gap-1 pb-2.5 pt-2 font-[family-name:var(--font-label)] text-[9.5px] uppercase tracking-[0.04em] ${
                    active ? "text-amber-300" : "text-white/45"
                  }`}
                >
                  <span className="relative">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[22px] w-[22px] fill-none stroke-current stroke-[2] [stroke-linecap:square]">
                      {ICONS[link.icon]}
                    </svg>
                    {link.live && <span aria-hidden="true" className="live-dot absolute -right-1.5 -top-1" />}
                  </span>
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {sheet && <HostSheet onClose={() => setSheet(false)} />}
    </>
  );
}

/** Everything the organizers would do in /admin, squeezed into one sheet. */
export function HostControls() {
  const { state, update, reset } = useDemo();
  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Where we are in the evening</p>
        <ol className="mt-2 space-y-1">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => update((s) => ({ ...s, step: i }))}
                className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm ${
                  i === state.step ? "bg-amber-300/15 font-bold text-white" : i < state.step ? "text-white/45" : "text-white/75"
                } ${i === FINAL_STEP ? "mt-2" : ""}`}
              >
                <span className="w-5 shrink-0 text-right tabular-nums text-white/35">{i + 1}.</span>
                {label}
                {i === state.step && <span className="live-dot ml-auto" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <p className="eyebrow">Rule to decide (P0 #2)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip on={state.mustUseAll} onClick={() => update((s) => ({ ...s, mustUseAll: true }))}>
            Must invest it all
          </Chip>
          <Chip on={!state.mustUseAll} onClick={() => update((s) => ({ ...s, mustUseAll: false }))}>
            Can keep some
          </Chip>
        </div>
      </div>
      <div>
        <p className="eyebrow">Recall bonus earned (pretend)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[0, 200_000, 450_000].map((b) => (
            <Chip key={b} on={state.bonus === b} onClick={() => update((s) => ({ ...s, bonus: b }))}>
              +{formatYen(b)}
            </Chip>
          ))}
        </div>
      </div>
      <button type="button" className={`${secondaryButtonClass} w-full !py-2`} onClick={reset}>
        Reset the demo (clears this phone&apos;s demo data)
      </button>
    </div>
  );
}

function HostSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Host remote"
        className="panel mx-auto max-h-[85vh] bg-[#0c0a10] bg-clip-padding w-full max-w-md overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="px-title text-xl">Host remote</p>
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Close
          </button>
        </div>
        <p className="mb-3 text-sm text-white/55">In the real app the organizers do this in /admin. Here you play both sides.</p>
        <HostControls />
      </div>
    </div>
  );
}

/** Offset for things that stick to the bottom, above the demo nav + remote strip. */
export const STICKY_BOTTOM = "bottom-[calc(7.4rem+env(safe-area-inset-bottom))]";
