"use client";

import { useEffect, useState } from "react";

import { getQuizResults } from "@/actions/guess";
import { getInvestingResults, type InvestingResults } from "@/actions/invest";
import { Card, Divider, Loading, Notice, Page, SectionTitle, sectionTitleClass } from "@/components/ui";
import { RECALL_QUESTIONS, STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

// Starburst badge borrowed from the Fall 2026 poster, for the Audience Award.
const BURST_POINTS = Array.from({ length: 28 }, (_, k) => {
  const r = k % 2 ? 40 : 49;
  const a = (Math.PI * k) / 14 - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

function Starburst() {
  return (
    <div aria-hidden="true" className="relative grid size-24 shrink-0 -rotate-8 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        <polygon points={BURST_POINTS} className="fill-gold" />
      </svg>
      <p className="relative text-center font-extrabold leading-none text-[#1d1405]">
        <span className="block text-[11px] tracking-wide">No.</span>
        <span className="text-[26px]">1</span>
      </p>
    </div>
  );
}

function QuizSection({ revealed }: { revealed: boolean }) {
  // Refetch when the admin reveals the quiz.
  const { result } = useAttendeeQuery(getQuizResults, revealed);
  if (!result) return <Loading />;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const quiz = result.data;
  if (!quiz.revealed) return <Notice>Deal Screening answers are revealed after screening closes.</Notice>;

  return (
    <>
      <Card className="text-center">
        <p className={sectionTitleClass}>Your score</p>
        <p className="text-6xl font-black tabular-nums tracking-[-0.03em]" data-testid="quiz-score">
          {quiz.myScore}/{quiz.maxScore}
        </p>
        <p className="mt-2 text-sm tabular-nums text-muted">
          Deal Screening {quiz.myScreeningScore}/{STARTUPS.length} · Recall {quiz.myRecallScore}/{RECALL_QUESTIONS.length}
        </p>
        {quiz.myRank && (
          <p className="mt-2 text-sm tabular-nums text-muted">
            Rank {quiz.myRank} of {quiz.entrants}
          </p>
        )}
      </Card>
      <Card>
        <h3 className={sectionTitleClass}>What they really do</h3>
        <ul className="space-y-3 text-sm">
          {STARTUPS.map((s) => {
            const correct = quiz.answers[s.id];
            const mine = quiz.myGuesses[s.id];
            return (
              <li key={s.id} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-extrabold text-ink ${mine === correct ? "bg-ok" : "bg-warn"}`}
                >
                  {mine === correct ? "✓" : "✗"}
                </span>
                <div className="min-w-0">
                  <p className="font-medium">
                    <span className="sr-only">{mine === correct ? "Correct: " : "Wrong: "}</span>
                    {s.name}
                  </p>
                  <p className="text-muted">{s.quizOptions[correct]}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <h3 className={sectionTitleClass}>Leaderboard</h3>
        <ol className="-mx-2 text-sm tabular-nums">
          {quiz.leaderboard.map((row) => (
            <li key={row.rank} className={`flex justify-between gap-3 rounded-xl px-2 py-2 ${row.isMe ? "bg-brand/15 font-semibold" : ""}`}>
              <span>
                <span className={`mr-2 font-mono font-bold ${row.isMe ? "text-brand-text" : "text-faint"}`}>{row.rank}</span>
                {row.name}
                {row.rank === 1 && (
                  <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-[#1d1405]">Top Deal Screener</span>
                )}
              </span>
              <span className="text-muted">{row.score} pts</span>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function InvestingSection({ revealed }: { revealed: boolean }) {
  const [results, setResults] = useState<InvestingResults | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getInvestingResults()
      .then((r) => {
        if (cancelled) return;
        if (r.ok) setResults(r.data);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [revealed]);

  if (failed) return <Notice tone="error">Couldn&apos;t load the ranking. Please refresh.</Notice>;
  if (!results) return <Loading />;
  if (!results.revealed) return <Notice>The investment ranking is revealed after investing closes.</Notice>;

  const [winner] = results.ranking;
  const max = Math.max(1, winner.total);
  return (
    <>
      <Card tone="gold" className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -right-20 size-64 rounded-full bg-[radial-gradient(circle,rgb(243_211_107/0.22),transparent_65%)]"
        />
        <div className="relative min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-gold">Audience Award</p>
          <p className="mt-2 text-3xl font-black leading-none tracking-[-0.035em]" data-testid="audience-award">
            {winner.name}
          </p>
          <p className="mt-1 text-sm tabular-nums text-muted">
            {formatYen(winner.total)} from {winner.investorCount} investors
          </p>
        </div>
        <Starburst />
      </Card>
      <Card>
        <h3 className={sectionTitleClass}>Ranking</h3>
        <ol className="space-y-3">
          {results.ranking.map((row, i) => (
            <li key={row.startupId}>
              <div className="flex justify-between gap-3 text-sm tabular-nums">
                <span className="font-medium">
                  <span className="mr-2 font-mono font-bold text-faint">{i + 1}</span>
                  {row.name}
                </span>
                <span className="text-muted">
                  {formatYen(row.total)} · {row.investorCount}
                </span>
              </div>
              <div className="mt-2 h-[3px] rounded-full bg-white/8">
                <div
                  className={`h-full rounded-full ${i === 0 ? "bg-gold shadow-[0_0_12px_rgb(243_211_107/0.7)]" : "bg-linear-to-r from-flare to-brand-hot shadow-[0_0_12px_rgb(255_40_30/0.8)]"}`}
                  style={{ width: `${(row.total / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

export default function ResultsPage() {
  const { state } = useEventState();
  if (!state) return <Page title="Exit Day"><Loading /></Page>;
  return (
    <Page title="Exit Day">
      <SectionTitle>Deal Screening</SectionTitle>
      <QuizSection revealed={state.quiz_revealed} />
      <Divider />
      <SectionTitle>Investing</SectionTitle>
      <InvestingSection revealed={state.investing_revealed} />
    </Page>
  );
}
