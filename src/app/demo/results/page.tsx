"use client";

import Link from "next/link";

import { Bar, buttonClass, Card, Notice } from "@/components/ui";
import { formatYen } from "@/lib/constants";

import { DemoPage, Tag, WaitingBox } from "../_components/kit";
import { ROOM_INVESTORS, ROOM_UNINVESTED } from "../_lib/data";
import { myPortfolio, pct, ranking, reasonsFor } from "../_lib/recap";
import { useDemo } from "../_lib/store";

// DEMO ONLY: Exit Day with the award rule written out, capital and backers
// side by side, a "Most Backers" award and what convinced the room (brief §3D).

function Title({ children }: { children: string }) {
  return (
    <h2 className="mb-3 mt-8 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.32em] text-white/55">
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-jva/60 to-transparent" />
    </h2>
  );
}

export default function DemoResults() {
  const { state, phase, budget } = useDemo();

  if (!phase.revealed) {
    return (
      <DemoPage title="Exit Day">
        <WaitingBox title="The ranking is coming">Press ▶ on the host remote until “Results revealed”.</WaitingBox>
      </DemoPage>
    );
  }

  const rows = ranking(state);
  const winner = rows[0];
  const mostBackers = [...rows].sort((a, b) => b.backers - a.backers)[0];
  const max = Math.max(1, winner.total);
  const mine = myPortfolio(state);
  const kept = state.submitted ? budget - mine.total : 0;

  return (
    <DemoPage title="Exit Day">
      <p className="mb-3 flex flex-wrap gap-1.5">
        <Tag kind="better" />
        <Tag kind="ok" />
      </p>

      <Card live className="bg-gradient-to-b from-amber-400/[0.14] to-transparent py-7 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">🏆 Audience Award</p>
        <p className="mt-3 text-4xl font-black tracking-[-0.04em]">{winner.startup.name}</p>
        <p className="mt-2 text-sm tabular-nums text-white/60">
          {formatYen(winner.total)} from {winner.backers} backers
        </p>
        <p className="mx-auto mt-3 max-w-[18rem] text-xs leading-snug text-white/45">Won by the most pretend capital invested by the room.</p>
      </Card>

      <Card className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-sky-300">🙌 Most Backers</p>
        <p className="mt-2 text-2xl font-black">{mostBackers.startup.name}</p>
        <p className="mt-1 text-sm text-white/60">
          backed by {mostBackers.backers} of {ROOM_INVESTORS + (state.submitted ? 1 : 0)} investors
        </p>
        <p className="mt-2 text-xs text-white/40">Optional second award: counts people, not yen.</p>
      </Card>

      <Title>Ranking</Title>
      <Card>
        <ol className="space-y-3.5">
          {rows.map((row, i) => (
            <li key={row.startup.id}>
              <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
                <span className="font-bold">
                  <span className={i === 0 ? "text-amber-300" : "text-white/45"}>{i + 1}.</span> {row.startup.name}
                </span>
                <span className="text-right">
                  <span className="block text-white/85">{formatYen(row.total)}</span>
                  <span className="block text-xs text-white/50">{row.backers} backers</span>
                </span>
              </div>
              <div className="mt-1.5">
                <Bar percent={(row.total / max) * 100} tone={i === 0 ? "gold" : "red"} />
              </div>
            </li>
          ))}
        </ol>
        {!state.mustUseAll && (
          <p className="mt-4 text-xs text-white/45">{formatYen(ROOM_UNINVESTED + kept)} was kept by investors and doesn&apos;t count.</p>
        )}
      </Card>

      <Title>What convinced the room</Title>
      <Card>
        <ul className="space-y-3.5">
          {rows.map((row) => (
            <li key={row.startup.id}>
              <p className="text-sm font-bold" style={{ color: row.startup.color }}>
                {row.startup.name}
              </p>
              <p className="mt-0.5 text-sm text-white/75">
                {reasonsFor(state, row.startup.id)
                  .map((r) => `${r.reason} ${r.share}%`)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-white/40">From the one-tap reasons. Founders get this, plus the anonymous feedback, after the event.</p>
      </Card>

      <Title>Your portfolio</Title>
      <Card>
        {mine.rows.length === 0 ? (
          <Notice>You didn&apos;t send a portfolio. (Demo: go back to step 9 on the host remote and press Invest.)</Notice>
        ) : (
          <>
            <ul className="space-y-2.5">
              {mine.rows.map((r) => (
                <li key={r.startup.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span>
                    <b style={{ color: r.startup.color }}>{r.startup.name}</b>
                    {r.reasons.length > 0 && <span className="block text-xs text-white/50">because: {r.reasons.join(", ")}</span>}
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {formatYen(r.amount)}
                    <span className="block text-xs text-white/45">{pct(r.amount, budget)}% of your fund</span>
                  </span>
                </li>
              ))}
            </ul>
            {kept > 0 && <p className="mt-3 text-sm text-white/55">Kept: {formatYen(kept)}</p>}
          </>
        )}
      </Card>

      <Title>Deal Screening</Title>
      <Card className="text-center">
        <p className="eyebrow">Your score (pretend)</p>
        <p className="mt-2 text-5xl font-black tabular-nums">
          <span className="grad-text">11</span>
          <span className="text-white/35">/16</span>
        </p>
        <p className="mt-1 text-sm text-white/55">Rank 14 of {ROOM_INVESTORS + 1} · same as today&apos;s Exit Day</p>
      </Card>

      <Link href="/demo/replay" className={`${buttonClass} mt-2`}>
        Open my Expo Replay
      </Link>
    </DemoPage>
  );
}
