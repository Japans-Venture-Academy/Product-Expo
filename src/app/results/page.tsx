"use client";

import { useEffect, useState } from "react";

import { getQuizResults } from "@/actions/guess";
import { getInvestingResults, type InvestingResults } from "@/actions/invest";
import { Card, Loading, Notice, Page } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

function QuizSection({ revealed }: { revealed: boolean }) {
  // Refetch when the admin reveals the quiz.
  const { result } = useAttendeeQuery(getQuizResults, revealed);
  if (!result) return <Loading />;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const quiz = result.data;
  if (!quiz.revealed) return <Notice>Quiz answers are revealed after guessing closes.</Notice>;

  return (
    <>
      <Card className="text-center">
        <p className="text-sm text-gray-600">Your quiz score</p>
        <p className="text-4xl font-bold" data-testid="quiz-score">
          {quiz.myScore}/{STARTUPS.length}
        </p>
        {quiz.myRank && (
          <p className="mt-1 text-sm text-gray-600">
            Rank {quiz.myRank} of {quiz.entrants}
          </p>
        )}
      </Card>
      <Card>
        <h3 className="font-semibold">The real answers</h3>
        <ul className="mt-2 space-y-3 text-sm">
          {STARTUPS.map((s) => {
            const correct = quiz.answers[s.id];
            const mine = quiz.myGuesses[s.id];
            return (
              <li key={s.id}>
                <p className="font-medium">
                  {mine === correct ? "✅" : "❌"} {s.name}
                </p>
                <p className="text-gray-700">{s.quizOptions[correct]}</p>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <h3 className="font-semibold">Leaderboard</h3>
        <ol className="mt-2 space-y-1 text-sm">
          {quiz.leaderboard.map((row) => (
            <li key={row.rank} className={`flex justify-between rounded px-2 py-1 ${row.isMe ? "bg-indigo-50 font-semibold" : ""}`}>
              <span>
                {row.rank}. {row.name}
              </span>
              <span>{row.score} pts</span>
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
      <Card className="bg-gradient-to-br from-amber-50 to-white text-center">
        <p className="text-sm font-medium text-amber-700">🏆 Audience Award</p>
        <p className="mt-1 text-3xl font-bold" data-testid="audience-award">
          {winner.name}
        </p>
        <p className="mt-1 text-sm text-gray-600">
          {formatYen(winner.total)} from {winner.investorCount} investors
        </p>
      </Card>
      <Card>
        <h3 className="font-semibold">Ranking</h3>
        <ol className="mt-3 space-y-3">
          {results.ranking.map((row, i) => (
            <li key={row.startupId}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">
                  {i + 1}. {row.name}
                </span>
                <span>
                  {formatYen(row.total)} · {row.investorCount}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-amber-500" style={{ width: `${(row.total / max) * 100}%` }} />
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
  if (!state) return <Page title="Results"><Loading /></Page>;
  return (
    <Page title="Results">
      <h2 className="mb-2 text-lg font-semibold">Quiz</h2>
      <QuizSection revealed={state.quiz_revealed} />
      <h2 className="mb-2 mt-6 text-lg font-semibold">Investing</h2>
      <InvestingSection revealed={state.investing_revealed} />
    </Page>
  );
}
