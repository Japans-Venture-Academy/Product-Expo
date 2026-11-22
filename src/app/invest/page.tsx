"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";

import { getMyInvestments, submitInvestments } from "@/actions/invest";
import { buttonClass, Card, inputClass, Loading, Notice, Page } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { BUDGET, DEMAND_POLL_MS, formatYen } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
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

export default function InvestPage() {
  const { token, result, reload } = useAttendeeQuery(getMyInvestments);
  const { state } = useEventState();
  const handle = useResultHandler();
  const demand = useDemand(!!state?.investing_open);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  if (!result || !state) return <Page title="Invest"><Loading /></Page>;
  if (!result.ok) return <Page title="Invest"><Notice tone="error">{result.message}</Notice></Page>;

  const { allocations, ownStartupId } = result.data;
  const values: Record<string, string> =
    draft ?? Object.fromEntries(STARTUPS.map((s) => [s.id, allocations[s.id] ? String(allocations[s.id]) : ""]));
  const amounts = Object.fromEntries(STARTUPS.map((s) => [s.id, Number(values[s.id] || 0)]));
  const total = Object.values(amounts).reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
  const remaining = BUDGET - total;
  const maxDemand = Math.max(1, ...Object.values(demand).map((d) => d.total));
  const open = state.investing_open;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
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
    <Page title="Invest">
      {open ? (
        <Notice>Split up to {formatYen(BUDGET)} across the startups you believe in.</Notice>
      ) : state.investing_revealed ? (
        <Notice tone="success">
          Investing is closed and the ranking is out! <Link href="/results" className="font-semibold underline">See results</Link>
        </Notice>
      ) : (
        <Notice>Investing is closed right now.</Notice>
      )}

      <form onSubmit={onSubmit}>
        {STARTUPS.map((startup) => {
          const own = startup.id === ownStartupId;
          const d = demand[startup.id];
          return (
            <Card key={startup.id}>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={`amount-${startup.id}`} className="text-lg font-semibold">
                  {startup.name}
                </label>
                {own && <span className="text-xs font-medium text-gray-500">Your startup</span>}
              </div>
              {own ? (
                <p className="mt-2 text-sm text-gray-600">You can&apos;t invest in your own startup.</p>
              ) : (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-gray-500">¥</span>
                  <input
                    id={`amount-${startup.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={10000}
                    disabled={!open}
                    className={inputClass}
                    value={values[startup.id]}
                    onChange={(e) => setDraft({ ...values, [startup.id]: e.target.value })}
                  />
                </div>
              )}
              {open && (
                <div className="mt-3" aria-label={`Demand for ${startup.name}`}>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${((d?.total ?? 0) / maxDemand) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-gray-600" data-testid={`demand-${startup.id}`}>
                    {formatYen(d?.total ?? 0)} raised · {d?.investorCount ?? 0} investor{d?.investorCount === 1 ? "" : "s"}
                  </p>
                </div>
              )}
            </Card>
          );
        })}

        {open && (
          <div className="sticky bottom-16 rounded-2xl border border-gray-200 bg-white p-4 shadow-lg">
            <p className={`mb-3 text-sm ${remaining < 0 ? "font-semibold text-red-600" : "text-gray-700"}`}>
              Total {formatYen(total)} · {remaining < 0 ? `${formatYen(-remaining)} over budget` : `${formatYen(remaining)} left`}
            </p>
            {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
            <button type="submit" className={buttonClass} disabled={saving}>
              {saving ? "Saving…" : "Save investments"}
            </button>
          </div>
        )}
      </form>
    </Page>
  );
}
