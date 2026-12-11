"use client";

import { useEffect, useState } from "react";

import { getQuizResults } from "@/actions/guess";
import { getInvestingResults, type InvestingResults } from "@/actions/invest";
import { Bar, Card, Loading, mutedClass, Notice, Page, Waiting } from "@/components/ui";
import { Wrapped } from "@/components/Wrapped";
import { RECALL_QUESTIONS, SCREENING_IDS, STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

function SectionTitle({ children, first = false }: { children: string; first?: boolean }) {
  return (
    <h2 className={`mb-3 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.32em] text-white/55 ${first ? "" : "mt-8"}`}>
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-jva/60 to-transparent" />
    </h2>
  );
}

function QuizSection({ revealed }: { revealed: boolean }) {
  // Refetch when the admin reveals the quiz.
  const { result } = useAttendeeQuery(getQuizResults, revealed);
  if (!result) return <Loading />;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const quiz = result.data;
  if (!quiz.revealed) return <Waiting title="Your score is coming">Deal Screening answers are revealed after screening closes.</Waiting>;

  return (
    <>
      <Card className="py-6 text-center">
        <p className="eyebrow">Your score</p>
        <p className="mt-2 text-6xl font-black tabular-nums tracking-[-0.05em]" data-testid="quiz-score">
          <span className="grad-text">{quiz.myScore}</span>
          <span className="text-white/35">/{quiz.maxScore}</span>
        </p>
        <p className={`mt-2 text-sm tabular-nums ${mutedClass}`}>
          Deal Screening {quiz.myScreeningScore}/{SCREENING_IDS.length} · Recall {quiz.myRecallScore}/{RECALL_QUESTIONS.length}
        </p>
        {quiz.myRank && (
          <p className={`mt-2 text-sm ${mutedClass}`}>
            Rank <span className="font-bold text-white">{quiz.myRank}</span> of {quiz.entrants}
          </p>
        )}
      </Card>
      <Card>
        <h3 className="text-lg font-bold">The real answers</h3>
        <ul className="mt-3 space-y-3.5 text-sm">
          {STARTUPS.map((s) => {
            const correct = quiz.answers[s.id];
            const mine = quiz.myGuesses[s.id];
            const number = quiz.answers[s.number.id];
            const myNumber = quiz.myGuesses[s.number.id];
            return (
              <li key={s.id}>
                <p className="font-bold">
                  {mine === correct ? "✅" : "❌"} {s.name}
                </p>
                <p className="mt-0.5 text-white/70">{s.quizOptions[correct]}</p>
                <p className="mt-1 text-white/70">
                  {myNumber === number ? "✅" : "❌"} {s.number.question} <b className="text-white">{s.number.options[number]}</b>
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <h3 className="text-lg font-bold">Leaderboard</h3>
        <ol className="mt-3 space-y-1 text-sm">
          {quiz.leaderboard.map((row) => (
            <li
              key={row.rank}
              className={`flex justify-between gap-3 rounded-xl px-3 py-2 tabular-nums ${row.isMe ? "border border-jva-hi/50 bg-jva/20 font-bold" : "text-white/80"}`}
            >
              <span>
                <span className={row.rank <= 3 ? "text-jva-text" : "text-white/45"}>{row.rank}.</span> {row.name}
                {row.rank === 1 && (
                  <span className="ml-2 whitespace-nowrap rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-[#1d1405]">Top Deal Screener</span>
                )}
              </span>
              <span className="shrink-0">{row.score} pts</span>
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
  if (!results.revealed) return <Waiting title="The ranking is coming">The investment ranking is revealed after investing closes.</Waiting>;

  const [winner] = results.ranking;
  const max = Math.max(1, winner.total);
  return (
    <>
      <Card live className="bg-gradient-to-b from-amber-400/[0.14] to-transparent py-7 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">🏆 Audience Award</p>
        <p className="mt-3 text-4xl font-black tracking-[-0.04em] drop-shadow-[0_0_24px_rgba(255,170,60,0.35)]" data-testid="audience-award">
          {winner.name}
        </p>
        <p className={`mt-2 text-sm tabular-nums ${mutedClass}`}>
          {formatYen(winner.total)} from {winner.investorCount} investors
        </p>
      </Card>
      <Card>
        <h3 className="text-lg font-bold">Ranking</h3>
        <ol className="mt-3 space-y-3.5">
          {results.ranking.map((row, i) => (
            <li key={row.startupId}>
              <div className="flex justify-between gap-2 text-sm tabular-nums">
                <span className="font-bold">
                  <span className={i === 0 ? "text-amber-300" : "text-white/45"}>{i + 1}.</span> {row.name}
                </span>
                <span className="text-white/70">
                  {formatYen(row.total)} · {row.investorCount}
                </span>
              </div>
              <div className="mt-1.5">
                <Bar percent={(row.total / max) * 100} tone={i === 0 ? "gold" : "red"} />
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
      {state.investing_revealed && <Wrapped quizRevealed={state.quiz_revealed} />}
      <SectionTitle first={!state.investing_revealed}>Deal Screening</SectionTitle>
      <QuizSection revealed={state.quiz_revealed} />
      <SectionTitle>Investing</SectionTitle>
      <InvestingSection revealed={state.investing_revealed} />
    </Page>
  );
}
