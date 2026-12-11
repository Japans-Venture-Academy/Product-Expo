"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties } from "react";

import { getMyInvestments, submitInvestments } from "@/actions/invest";
import { FuelBay } from "@/components/fuelbay/FuelBay";
import { Loading, Notice, Page } from "@/components/ui";
import { TIMELINE } from "@/content/timeline";
import { STARTUPS } from "@/content/startups";
import { formatYen, INVEST_STEP, PROGRESS_POLL_MS } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { investedKey, writeStored } from "@/lib/storage";
import { browserClient } from "@/lib/supabase/browser";
import { useEventState, useVisiblePolling } from "@/lib/useEventState";

// When the timeline says investing starts (shown while it is still closed).
const INVEST_TIME = TIMELINE.find((t) => t.title.startsWith("Invest"))?.time ?? "later";

// "¥350k" for the bonus line under the fund total.
function shortYen(amount: number): string {
  if (amount >= 1_000_000 && amount % 1_000_000 === 0) return `¥${amount / 1_000_000}M`;
  if (amount % 1_000 === 0) return `¥${(amount / 1_000).toLocaleString("en-US")}k`;
  return formatYen(amount);
}

// While investing is open, phones only see how many people have invested
// (F4): no per-startup amounts until the admin reveals the results. Read
// straight from the anon-readable investing_progress view every ~5s.
function useInvestorCount(enabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await browserClient().from("investing_progress").select("investor_count").single();
    if (!error) setCount(data.investor_count ?? 0);
  }, []);
  useVisiblePolling(load, PROGRESS_POLL_MS, enabled);
  return count;
}

// How long the "saved" toast stays up. Matches the .toast-pop animation.
const TOAST_MS = 2600;

// The Term Sheet is the rocket's fuel bay: each startup is a glass tank of
// its own colour of fuel. Tap a tank to read about the startup; the faders
// fill the tanks; the big red button invests.
export default function InvestPage() {
  const { state } = useEventState();
  // Refetch when a recall round closes: the personal budget grows (F3).
  const { token, result, reload } = useAttendeeQuery(getMyInvestments, state?.recall_closed.join(",") ?? null);
  const handle = useResultHandler();
  const investors = useInvestorCount(!!state?.investing_open);
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string; id: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  // "Saved" is a short toast: it fades out on its own. Errors stay until the
  // next change so people can read them.
  useEffect(() => {
    if (notice?.tone !== "success") return;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  // Escape closes the info card.
  useEffect(() => {
    if (!infoId) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setInfoId(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [infoId]);

  if (!result || !state) return <Page title="Term Sheet"><Loading /></Page>;
  if (!result.ok) return <Page title="Term Sheet"><Notice tone="error">{result.message}</Notice></Page>;

  // Personal budget from the server: ¥1M + recall bonus (F3).
  const { allocations, ownStartupId, budget, baseBudget } = result.data;
  const bonus = budget - baseBudget;
  const amounts: Record<string, number> = draft ?? Object.fromEntries(STARTUPS.map((s) => [s.id, allocations[s.id] ?? 0]));
  const total = STARTUPS.reduce((sum, s) => sum + (amounts[s.id] ?? 0), 0);
  const remaining = budget - total;
  const open = state.investing_open;
  const revealed = state.investing_revealed;
  // The hook and facts would spoil Deal Screening, so they appear only once
  // investing opens.
  const showDetails = open || revealed;

  function setAmount(startupId: string, amount: number) {
    setDraft({ ...amounts, [startupId]: amount });
    setNotice(null);
  }

  async function invest() {
    if (!token || remaining !== 0 || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const r = handle(await submitInvestments(token, amounts));
      if (r.ok) {
        setNotice({ tone: "success", text: "Investments saved. Edit until investing closes.", id: Date.now() });
        setDraft(null);
        setCelebrate((n) => n + 1);
        // tells the bottom nav to stop pulsing the Invest tab
        writeStored(investedKey(state!.event_epoch), "1");
        reload();
      } else {
        setNotice({ tone: "error", text: r.message, id: Date.now() });
      }
    } catch {
      setNotice({ tone: "error", text: "Couldn't save. Please try again.", id: Date.now() });
    }
    setSaving(false);
  }

  const hud = (
    <div className="fb-panel">
      <div className="flex items-center justify-between gap-2">
        <p className="fb-eyebrow">
          JVA <span className="text-jva-text">·</span> Fuel bay
        </p>
        {open && investors !== null && (
          <p className="fb-live" data-testid="investor-count">
            <span className="live-dot" aria-hidden="true" />
            {investors === 1 ? "1 person has invested" : `${investors} people have invested`}
          </p>
        )}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <h1 className="title-dot fb-title">Term Sheet</h1>
        <p className="fb-fund" data-testid="fund-total">
          {formatYen(budget)}
        </p>
      </div>
      <p className="fb-small text-right" data-testid="fund-breakdown">
        {bonus > 0 ? `${shortYen(baseBudget)} + ${shortYen(bonus)} due-diligence bonus` : `${shortYen(baseBudget)} starting capital`}
      </p>
      {open ? (
        <p className="fb-small">Tap a tank to read about it. Slide to fuel it.</p>
      ) : revealed ? (
        <p className="fb-small">
          Investing is closed and the ranking is out!{" "}
          <Link href="/results" className="fb-link">
            See results
          </Link>
        </p>
      ) : (
        <p className="fb-small">
          Investing opens at <span className="text-[#3dff8a]">{INVEST_TIME}</span>, after the pitches. Your fund grows with every recall round you get right.
        </p>
      )}
    </div>
  );

  const shown = STARTUPS.find((s) => s.id === infoId);
  const info = shown && (
    <div className="fb-info" role="dialog" aria-label={shown.name} style={{ "--c": shown.color } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="fb-tag">{shown.tag}</p>
          <h2 className="fb-info-name">{shown.name}</h2>
        </div>
        <button type="button" className="fb-close" aria-label="Close" onClick={() => setInfoId(null)}>
          <svg viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges">
            <path d="M0 0h1v1H0zM1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM6 0h1v1H6zM5 1h1v1H5zM4 2h1v1H4zM2 4h1v1H2zM1 5h1v1H1zM0 6h1v1H0z" />
          </svg>
        </button>
      </div>
      {showDetails ? (
        <>
          <p className="fb-info-hook">{shown.hook}</p>
          <ul className="fb-info-facts">
            {shown.facts.map((fact) => (
              <li key={fact}>
                <span aria-hidden="true" className="fb-info-bullet" />
                {fact}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="fb-info-hook">What they do is a secret until investing opens.</p>
      )}
      <p className="fb-info-foot">
        {shown.id === ownStartupId ? "You can't invest in your own startup." : `In this tank: ${formatYen(amounts[shown.id] ?? 0)}`}
      </p>
    </div>
  );

  const bar = (
    <div className="fb-bar-row">
      {notice && (
        <div key={notice.id} className={`fb-toast ${notice.tone === "success" ? "toast-pop [&>p]:truncate [&>p]:whitespace-nowrap [&>p]:text-[13px]" : ""}`}>
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </div>
      )}
      {/* The way out: back to the launch pad, where the astronaut steps out of this door. */}
      <Link href="/launchpad" className="fb-exit">
        <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
          <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
        </svg>
        Exit
      </Link>
      {open ? (
        <p className="fb-left" data-testid="left-to-invest">
          Left to invest <b>{formatYen(remaining)}</b>
        </p>
      ) : (
        <p className="fb-left">Investing is closed{revealed ? "" : " right now"}.</p>
      )}
    </div>
  );

  return (
    <FuelBay
      startups={STARTUPS.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        amount: amounts[s.id] ?? 0,
        max: (amounts[s.id] ?? 0) + Math.max(0, remaining),
        locked: s.id === ownStartupId,
      }))}
      budget={budget}
      step={INVEST_STEP}
      enabled={open}
      onChange={setAmount}
      onOpenInfo={(id) => setInfoId((cur) => (cur === id ? null : id))}
      infoId={infoId}
      info={info}
      invest={{
        shown: open,
        disabled: saving || remaining !== 0,
        ready: remaining === 0 && !saving,
        label: saving ? "Saving…" : "Invest",
        ariaLabel: !saving && remaining !== 0 ? "Allocate your whole fund to invest" : undefined,
        onPress: () => void invest(),
      }}
      celebrate={celebrate}
      activeId={activeId}
      onActive={setActiveId}
      hud={hud}
      bar={bar}
    />
  );
}
