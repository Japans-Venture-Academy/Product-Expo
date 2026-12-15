"use client";

import { useEffect, useState, type CSSProperties } from "react";

import { getQuizResults } from "@/actions/guess";
import { getInvestingResults, type InvestingResults } from "@/actions/invest";
import { Loading, Notice } from "@/components/ui";
import { Wrapped } from "@/components/Wrapped";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";

// Exit Day, on the badge page's Results tab: your score, the real answers and
// the leaderboard once the quiz is revealed; the Audience Award and the
// ranking once investing is revealed; and the Wrapped stories after that.
// Until a reveal, a standby line says when it comes. Styles: ck- classes.

/** A pixel tick or cross for a right or wrong answer. */
function Mark({ ok }: { ok: boolean }) {
  return (
    <svg className={`ck-mark ${ok ? "is-ok" : "is-no"}`} viewBox="0 0 5 5" shapeRendering="crispEdges" role="img" aria-label={ok ? "Right" : "Wrong"}>
      <path d={ok ? "M4 0h1v1H4zM3 1h1v1H3zM0 2h1v1H0zM2 2h1v1H2zM1 3h1v1H1z" : "M0 0h1v1H0zM4 0h1v1H4zM1 1h1v1H1zM3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM3 3h1v1H3zM0 4h1v1H0zM4 4h1v1H4z"} />
    </svg>
  );
}

function Standby({ children }: { children: string }) {
  return (
    <p className="ck-standby">
      <span className="ck-standby-dot" aria-hidden="true" />
      {children}
    </p>
  );
}

function QuizResults({ revealed }: { revealed: boolean }) {
  // Refetch when the admin reveals the quiz.
  const { result } = useAttendeeQuery(getQuizResults, revealed);
  if (!result) return <Loading />;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const quiz = result.data;
  if (!quiz.revealed) return <Standby>Your score comes online once Deal Screening answers are revealed.</Standby>;

  return (
    <>
      <div className="ck-readout">
        <div>
          <p className="ck-label">Score</p>
          <p className="ck-big" data-testid="quiz-score">
            {quiz.myScore}
            <span>/{quiz.maxScore}</span>
          </p>
        </div>
        {quiz.myRank && (
          <div className="text-right">
            <p className="ck-label">Rank</p>
            <p className="ck-big ck-big-sm">
              #{quiz.myRank}
              <span> of {quiz.entrants}</span>
            </p>
          </div>
        )}
      </div>
      <div className="ck-cells" aria-hidden="true">
        {Array.from({ length: quiz.maxScore }, (_, i) => (
          <i key={i} className={i < quiz.myScore ? "on" : ""} />
        ))}
      </div>
      <p className="ck-note">
        Deal Screening {quiz.myScreeningScore}/{quiz.screeningMax} · Recall {quiz.myRecallScore}/{quiz.recallMax}
      </p>

      <details className="ck-fold">
        <summary>The real answers</summary>
        <ul className="ck-answers">
          {STARTUPS.map((s) => {
            const correct = quiz.answers[s.id];
            const number = quiz.answers[s.number.id];
            return (
              <li key={s.id} style={{ "--c": s.color } as CSSProperties}>
                <b>{s.name}</b>
                <p>
                  <Mark ok={quiz.myGuesses[s.id] === correct} />
                  <span>{s.quizOptions[correct]}</span>
                </p>
                <p>
                  <Mark ok={quiz.myGuesses[s.number.id] === number} />
                  <span>
                    {s.number.question} <b>{s.number.options[number]}</b>
                  </span>
                </p>
              </li>
            );
          })}
        </ul>
      </details>

      <h3 className="ck-sub">Leaderboard</h3>
      <ol className="ck-board">
        {quiz.leaderboard.map((row) => (
          <li key={row.rank} className={`${row.isMe ? "is-me" : ""} ${row.rank <= 3 ? "is-podium" : ""}`}>
            <span className="ck-board-n">{String(row.rank).padStart(2, "0")}</span>
            <span className="ck-board-name">
              {row.name}
              {row.rank === 1 && <span className="ck-tag">Top Deal Screener</span>}
            </span>
            <span className="ck-board-v">{row.score} pts</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function InvestingRanking({ revealed }: { revealed: boolean }) {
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
  if (!results.revealed) return <Standby>The investment ranking is revealed after investing closes.</Standby>;

  const [winner] = results.ranking;
  const max = Math.max(1, winner.total);
  return (
    <>
      <div className="ck-award">
        <p className="ck-label">Audience Award</p>
        <p className="ck-award-name" data-testid="audience-award">
          {winner.name}
        </p>
        <p className="ck-note">
          {formatYen(winner.total)} from {winner.investorCount} {winner.investorCount === 1 ? "investor" : "investors"}
        </p>
      </div>
      <ol className="ck-rank">
        {results.ranking.map((row, i) => (
          <li key={row.startupId} className={i === 0 ? "is-top" : ""}>
            <p>
              <span className="ck-board-n">{String(i + 1).padStart(2, "0")}</span>
              <b>{row.name}</b>
              <span className="ck-board-v">
                {formatYen(row.total)} · {row.investorCount}
              </span>
            </p>
            <span className="ck-bar" aria-hidden="true">
              <i style={{ width: `${(row.total / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

export function ExitDay({ quizRevealed, investingRevealed }: { quizRevealed: boolean; investingRevealed: boolean }) {
  return (
    <>
      {investingRevealed && <Wrapped quizRevealed={quizRevealed} />}
      <h2 className="ck-sec">Deal Screening</h2>
      <QuizResults revealed={quizRevealed} />
      <h2 className="ck-sec">Investing</h2>
      <InvestingRanking revealed={investingRevealed} />
    </>
  );
}
