"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";

import { getMyInvestments, submitInvestments } from "@/actions/invest";
import { buttonClass, Card, linkClass, Loading, Notice, Page, sectionTitleClass } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen, INVEST_STEP, PROGRESS_POLL_MS } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { browserClient } from "@/lib/supabase/browser";
import { useEventState, useVisiblePolling } from "@/lib/useEventState";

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

export default function InvestPage() {
  const { state } = useEventState();
  // Refetch when a recall round closes: the personal budget grows (F3).
  const { token, result, reload } = useAttendeeQuery(getMyInvestments, state?.recall_closed.join(",") ?? null);
  const handle = useResultHandler();
  const investors = useInvestorCount(!!state?.investing_open);
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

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
        setNotice({ tone: "success", text: "Investments saved. You can change them until investing closes." });
        setDraft(null);
        reload();
      } else {
        setNotice({ tone: "error", text: r.message });
      }
    } catch {
      setNotice({ tone: "error", text: "Couldn't save. Please try again." });
    }
    setSaving(false);
  }

  return (
    <Page title="Term Sheet">
      {open ? (
        <Notice>Allocate your whole fund in steps of {formatYen(INVEST_STEP)}, then press Invest. You can change it until investing closes.</Notice>
      ) : state.investing_revealed ? (
        <Notice tone="success">
          Investing is closed and the ranking is out! <Link href="/results" className={`font-semibold ${linkClass}`}>See results</Link>
        </Notice>
      ) : (
        <Notice>Investing is closed right now.</Notice>
      )}

      <Card className="text-center">
        <p className={sectionTitleClass}>Your fund</p>
        <p className="text-5xl font-black tabular-nums tracking-[-0.04em]" data-testid="fund-total">
          {formatYen(budget)}
        </p>
        <p className="mt-2 text-sm text-muted" data-testid="fund-breakdown">
          {bonus > 0 ? `${shortYen(baseBudget)} + ${shortYen(bonus)} due-diligence bonus` : `${shortYen(baseBudget)} starting capital`}
        </p>
        {open && investors !== null && (
          <p className="mt-3 text-sm font-semibold" data-testid="investor-count">
            {investors === 1 ? "1 person has invested" : `${investors} people have invested`}
          </p>
        )}
      </Card>

      <form onSubmit={onSubmit}>
        {STARTUPS.map((startup) => {
          const own = startup.id === ownStartupId;
          const amount = amounts[startup.id] ?? 0;
          return (
            <Card key={startup.id}>
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: startup.color }} />
              <div role="group" aria-label={startup.name} className="pl-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.3em]" style={{ color: startup.color }}>
                      {startup.tag}
                    </p>
                    <h2 className="mt-1 text-xl font-bold tracking-[-0.02em]">{startup.name}</h2>
                  </div>
                  {own && <span className="rounded-lg border border-dashed border-line-2 px-2.5 py-1 text-xs font-medium text-muted">Your startup</span>}
                </div>
                {showDetails && (
                  <>
                    <p className="mt-2 font-medium text-fg/90">{startup.hook}</p>
                    <ul className="mt-2 space-y-1 text-sm text-muted">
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
                  <p className="mt-3 text-sm text-muted">You can&apos;t invest in your own startup.</p>
                ) : (
                  <>
                    <div className="mt-4 flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={`Remove ${formatYen(INVEST_STEP)} from ${startup.name}`}
                        className="ghost size-12 shrink-0 p-0 text-xl"
                        disabled={!open || amount <= 0}
                        onClick={() => change(startup.id, -INVEST_STEP)}
                      >
                        −
                      </button>
                      <output
                        className="flex-1 text-center text-2xl font-black tabular-nums tracking-[-0.02em]"
                        data-testid={`amount-${startup.id}`}
                        aria-live="polite"
                      >
                        {formatYen(amount)}
                      </output>
                      <button
                        type="button"
                        aria-label={`Add ${formatYen(INVEST_STEP)} to ${startup.name}`}
                        className="ghost size-12 shrink-0 p-0 text-xl"
                        disabled={!open || remaining < INVEST_STEP}
                        onClick={() => change(startup.id, INVEST_STEP)}
                      >
                        +
                      </button>
                    </div>
                    <div className="mt-3 h-[3px] rounded-full bg-white/8" aria-hidden="true">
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

        {open && (
          // Solid panel, sitting just above the bottom menu (and the iPhone home bar).
          <div className="gborder sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] bg-panel p-4 shadow-[0_-8px_32px_rgb(0_0_0/0.5)]">
            <div className="mb-2 h-[3px] rounded-full bg-white/8" aria-hidden="true">
              <div
                className="h-full rounded-full bg-linear-to-r from-flare to-brand-hot shadow-[0_0_12px_rgb(255_40_30/0.8)] transition-all duration-300"
                style={{ width: `${budget > 0 ? Math.min(100, (total / budget) * 100) : 0}%` }}
              />
            </div>
            <p className="mb-3 text-sm tabular-nums text-muted" data-testid="left-to-invest">
              Left to invest <span className="font-bold text-fg">{formatYen(remaining)}</span>
            </p>
            {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
            <button type="submit" className={buttonClass} disabled={saving || remaining !== 0}>
              {saving ? "Saving…" : remaining !== 0 ? "Allocate your whole fund to invest" : "Invest"}
            </button>
          </div>
        )}
      </form>
    </Page>
  );
}
