"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { getMyInvestments, submitInvestments } from "@/actions/invest";
import { FuelRocket } from "@/components/FuelRocket";
import { buttonClass, Card, linkClass, Loading, mutedClass, Notice, Page, secondaryButtonClass, Waiting } from "@/components/ui";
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

export default function InvestPage() {
  const { state } = useEventState();
  // Refetch when a recall round closes: the personal budget grows (F3).
  const { token, result, reload } = useAttendeeQuery(getMyInvestments, state?.recall_closed.join(",") ?? null);
  const handle = useResultHandler();
  const investors = useInvestorCount(!!state?.investing_open);
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string; id: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState(false);

  // "Saved" is a short toast: it fades out on its own. Errors stay until the
  // next change so people can read them.
  useEffect(() => {
    if (notice?.tone !== "success") return;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!result || !state) return <Page title="Term Sheet"><Loading /></Page>;
  if (!result.ok) return <Page title="Term Sheet"><Notice tone="error">{result.message}</Notice></Page>;

  // Personal budget from the server: ¥1M + recall bonus (F3).
  const { allocations, ownStartupId, budget, baseBudget } = result.data;
  const bonus = budget - baseBudget;
  const amounts: Record<string, number> = draft ?? Object.fromEntries(STARTUPS.map((s) => [s.id, allocations[s.id] ?? 0]));
  const total = STARTUPS.reduce((sum, s) => sum + (amounts[s.id] ?? 0), 0);
  const remaining = budget - total;
  const open = state.investing_open;
  // The hook and facts would spoil Deal Screening, so they appear only once
  // investing opens.
  const showDetails = state.investing_open || state.investing_revealed;

  function change(startupId: string, delta: number) {
    const current = amounts[startupId] ?? 0;
    const next = Math.max(0, Math.min(current + delta, current + remaining));
    setDraft({ ...amounts, [startupId]: next });
    setNotice(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token || remaining !== 0) return;
    setSaving(true);
    setNotice(null);
    try {
      const r = handle(await submitInvestments(token, amounts));
      if (r.ok) {
        setNotice({ tone: "success", text: "Investments saved. Edit until investing closes.", id: Date.now() });
        setDraft(null);
        setLaunching(true);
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

  return (
    <Page
      title="Term Sheet"
      subtitle={
        open ? (
          `Allocate your whole fund in steps of ${formatYen(INVEST_STEP)}, then press Invest. You can change it until investing closes.`
        ) : state.investing_revealed ? (
          <>
            Investing is closed and the ranking is out! <Link href="/results" className={linkClass}>See results</Link>
          </>
        ) : (
          "Investing is closed right now."
        )
      }
    >
      {!open && !state.investing_revealed && (
        <Waiting
          title={
            <>
              Investing opens at <span className="text-[#3dff8a]">{INVEST_TIME}</span>, after the pitches.
            </>
          }
        >
          Your fund grows with every recall round you get right.
        </Waiting>
      )}
      <Card live={open} className="text-center">
        <p className="eyebrow">Your fund</p>
        <p className="mt-2 text-5xl font-black tabular-nums tracking-[-0.04em]" data-testid="fund-total">
          {formatYen(budget)}
        </p>
        <p className={`mt-2 text-sm ${mutedClass}`} data-testid="fund-breakdown">
          {bonus > 0 ? `${shortYen(baseBudget)} + ${shortYen(bonus)} due-diligence bonus` : `${shortYen(baseBudget)} starting capital`}
        </p>
        {open && investors !== null && (
          <p className="mt-3 flex items-center justify-center gap-2.5 text-sm font-semibold" data-testid="investor-count">
            <span className="live-dot" aria-hidden="true" />
            {investors === 1 ? "1 person has invested" : `${investors} people have invested`}
          </p>
        )}
      </Card>

      <form onSubmit={onSubmit}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            {STARTUPS.map((startup) => {
              const own = startup.id === ownStartupId;
              const amount = amounts[startup.id] ?? 0;
              return (
                <Card key={startup.id} className="!px-3.5">
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: startup.color }} />
                  <div role="group" aria-label={startup.name} className="pl-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: startup.color }}>
                          {startup.tag}
                        </p>
                        <h2 className="mt-1 truncate text-lg font-bold tracking-tight">{startup.name}</h2>
                      </div>
                      {own && (
                        <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[11px] font-medium text-white/60">Your startup</span>
                      )}
                    </div>
                    {showDetails && (
                      <>
                        <p className="mt-2 text-sm font-medium text-white/90">{startup.hook}</p>
                        <ul className={`mt-2 space-y-1 text-sm ${mutedClass}`}>
                          {startup.facts.map((fact) => (
                            <li key={fact} className="flex gap-2">
                              <span aria-hidden="true" style={{ color: startup.color }}>
                                •
                              </span>
                              {fact}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {own ? (
                      <p className={`mt-3 text-sm ${mutedClass}`}>You can&apos;t invest in your own startup.</p>
                    ) : (
                      <>
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Remove ${formatYen(INVEST_STEP)} from ${startup.name}`}
                            className={`${secondaryButtonClass} size-11 !p-0 text-xl`}
                            disabled={!open || amount <= 0}
                            onClick={() => change(startup.id, -INVEST_STEP)}
                          >
                            −
                          </button>
                          <output
                            className={`min-w-0 flex-1 text-center text-xl font-black tabular-nums tracking-[-0.02em] ${amount > 0 ? "text-white" : "text-white/40"}`}
                            data-testid={`amount-${startup.id}`}
                            aria-live="polite"
                          >
                            {formatYen(amount)}
                          </output>
                          <button
                            type="button"
                            aria-label={`Add ${formatYen(INVEST_STEP)} to ${startup.name}`}
                            className={`${secondaryButtonClass} size-11 !p-0 text-xl`}
                            disabled={!open || remaining < INVEST_STEP}
                            onClick={() => change(startup.id, INVEST_STEP)}
                          >
                            +
                          </button>
                        </div>
                        <div className="mt-3 h-[3px] rounded-full bg-white/[0.07]" aria-hidden="true">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${budget > 0 ? (amount / budget) * 100 : 0}%`, backgroundColor: startup.color }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* the budget gauge rides along the side while you scroll */}
          <aside className="sticky top-5 w-[68px] shrink-0 pt-1">
            <FuelRocket used={total} budget={budget} launching={launching} onLaunched={() => setLaunching(false)} />
          </aside>
        </div>

        {open && (
          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 pt-2">
            {/* Floats just above the button so it never pushes the button around.
                Solid backing keeps it readable over the cards behind it. */}
            {notice && (
              <div
                key={notice.id}
                className={`absolute inset-x-0 bottom-full mb-1 rounded-2xl bg-[#0c0a10] [&>p]:mb-0 ${
                  notice.tone === "success" ? "toast-pop [&>p]:truncate [&>p]:whitespace-nowrap [&>p]:text-[13px]" : ""
                }`}
              >
                <Notice tone={notice.tone}>{notice.text}</Notice>
              </div>
            )}
            <p className="mb-2 rounded-xl bg-[#0c0a10]/90 px-3 py-1.5 text-center text-sm tabular-nums text-white/70" data-testid="left-to-invest">
              Left to invest <span className="font-bold text-white">{formatYen(remaining)}</span>
            </p>
            <button type="submit" className={`${buttonClass} shadow-[0_12px_30px_-8px_rgba(0,0,0,0.9)]`} disabled={saving || remaining !== 0}>
              {saving ? "Saving…" : remaining !== 0 ? "Allocate your whole fund to invest" : "Invest"}
            </button>
          </div>
        )}
      </form>
    </Page>
  );
}
