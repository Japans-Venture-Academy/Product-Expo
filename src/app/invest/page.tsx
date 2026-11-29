"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";

import { getMyInvestments, submitInvestments } from "@/actions/invest";
import { FuelRocket } from "@/components/FuelRocket";
import { buttonClass, Card, faintClass, linkClass, Loading, mutedClass, Notice, Page } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { BUDGET, DEMAND_POLL_MS, formatYen } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { investedKey, writeStored } from "@/lib/storage";
import { browserClient } from "@/lib/supabase/browser";
import { useEventState, useVisiblePolling } from "@/lib/useEventState";

type Demand = Record<string, { total: number; investorCount: number }>;

// Live demand bars (D14): read straight from the anon-readable
// investment_totals view every ~5s while investing is open (D20).
function useDemand(enabled: boolean): Demand {
  const [demand, setDemand] = useState<Demand>({});
  const load = useCallback(async () => {
    const { data, error } = await browserClient().from("investment_totals").select("*");
    if (error) return;
    setDemand(
      Object.fromEntries(data.map((row) => [row.startup_id!, { total: row.total ?? 0, investorCount: row.investor_count ?? 0 }])),
    );
  }, []);
  useVisiblePolling(load, DEMAND_POLL_MS, enabled);
  return demand;
}

const pct = (amount: number) => `${(amount / BUDGET) * 100}%`;

// How long the "saved" toast stays up. Matches the .toast-pop animation.
const TOAST_MS = 2600;

export default function InvestPage() {
  const { token, result, reload } = useAttendeeQuery(getMyInvestments);
  const { state } = useEventState();
  const handle = useResultHandler();
  const demand = useDemand(!!state?.investing_open);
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

  if (!result || !state) return <Page title="Invest"><Loading /></Page>;
  if (!result.ok) return <Page title="Invest"><Notice tone="error">{result.message}</Notice></Page>;

  const { allocations, ownStartupId } = result.data;
  const amounts: Record<string, number> = draft ?? Object.fromEntries(STARTUPS.map((s) => [s.id, allocations[s.id] ?? 0]));
  const total = STARTUPS.reduce((sum, s) => sum + (amounts[s.id] ?? 0), 0);
  const remaining = BUDGET - total;
  const open = state.investing_open;

  // Sliders move in ¥1 steps but can never push the total past the budget:
  // each one stops at what's left. (The server checks the total again.)
  function setAmount(startupId: string, requested: number) {
    const others = total - (amounts[startupId] ?? 0);
    const next = Math.max(0, Math.min(Math.round(requested), BUDGET - others));
    setDraft({ ...amounts, [startupId]: next });
    setNotice(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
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
      title="Invest"
      subtitle={
        open ? (
          // kept short so it fits one line on a phone
          <span className="whitespace-nowrap">
            Slide to invest your <span className="font-bold text-white">{formatYen(BUDGET)}</span>.
          </span>
        ) : state.investing_revealed ? (
          <>
            Investing is closed and the ranking is out! <Link href="/results" className={linkClass}>See results</Link>
          </>
        ) : (
          "Investing is closed right now."
        )
      }
    >
      <form onSubmit={onSubmit}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            {STARTUPS.map((startup) => {
              const own = startup.id === ownStartupId;
              const d = demand[startup.id];
              const amount = amounts[startup.id] ?? 0;
              const cap = amount + Math.max(0, remaining);
              return (
                <Card key={startup.id} className="!px-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor={`amount-${startup.id}`} className="min-w-0 truncate text-lg font-bold tracking-tight">
                      {startup.name}
                    </label>
                    {own ? (
                      <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[11px] font-medium text-white/60">Your startup</span>
                    ) : (
                      <span className={`shrink-0 text-sm font-bold tabular-nums ${amount > 0 ? "text-jva-text" : "text-white/40"}`}>
                        {formatYen(amount)}
                      </span>
                    )}
                  </div>
                  {own ? (
                    <p className={`mt-2 text-sm ${mutedClass}`}>You can&apos;t invest in your own startup.</p>
                  ) : (
                    <input
                      id={`amount-${startup.id}`}
                      type="range"
                      min={0}
                      max={BUDGET}
                      step={1}
                      disabled={!open}
                      className="fuel-range mt-1.5"
                      style={{ "--fill": pct(amount), "--cap": pct(cap) } as CSSProperties}
                      value={amount}
                      aria-valuetext={formatYen(amount)}
                      onChange={(e) => setAmount(startup.id, Number(e.target.value))}
                    />
                  )}
                  {open && (
                    <div className="mt-1" aria-label={`Demand for ${startup.name}`}>
                      <p className={`text-xs tabular-nums ${faintClass}`} data-testid={`demand-${startup.id}`}>
                        {formatYen(d?.total ?? 0)} raised · {d?.investorCount ?? 0} investor{d?.investorCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* the budget gauge rides along the side while you scroll */}
          <aside className="sticky top-5 w-[68px] shrink-0 pt-1">
            <FuelRocket used={total} budget={BUDGET} launching={launching} onLaunched={() => setLaunching(false)} />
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
            <button type="submit" className={`${buttonClass} shadow-[0_12px_30px_-8px_rgba(0,0,0,0.9)]`} disabled={saving}>
              {saving ? "Saving…" : "Save investments"}
            </button>
          </div>
        )}
      </form>
    </Page>
  );
}
