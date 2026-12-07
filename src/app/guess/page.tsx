"use client";

import Link from "next/link";
import { useState } from "react";

import { getMyGuesses, submitGuess } from "@/actions/guess";
import { getMyRecallResults, submitRecallAnswer, type RecallRoundResult } from "@/actions/recall";
import { Card, linkClass, Loading, Notice, Page, sectionTitleClass } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import type { EventState } from "@/lib/types";
import { useEventState } from "@/lib/useEventState";

const optionClass = (selected: boolean, enabled: boolean) =>
  `flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-hot ${selected ? "border-[rgb(255_60_40/0.6)] bg-linear-to-r from-brand/30 to-[rgb(8_4_6/0.62)] text-white" : "border-line-2 bg-[rgb(10_6_8/0.45)] text-fg/85"} ${enabled ? "" : "cursor-default opacity-70"}`;

// One closed round: "Round Kumo Pay: 2/3 · +¥100,000 added to your fund",
// then each question with the correct option and whether I got it.
function RoundResultCard({ round, own }: { round: RecallRoundResult; own: boolean }) {
  const startup = STARTUPS.find((s) => s.id === round.startupId);
  if (!startup) return null;
  return (
    <Card tone={round.score === 3 ? "gold" : "default"}>
      <p className="text-lg font-bold tracking-[-0.01em]" data-testid={`round-result-${round.startupId}`}>
        {own
          ? `Round ${startup.name}: your own startup, no bonus`
          : `Round ${startup.name}: ${round.score}/3 · ${round.bonus > 0 ? `+${formatYen(round.bonus)} added to your fund` : "no bonus this time"}`}
      </p>
      {round.score === 3 && <p className="mt-1 text-sm font-bold text-gold">Perfect Due Diligence</p>}
      <ul className="mt-3 space-y-3 text-sm">
        {startup.recall.map((q) => {
          const correct = round.correct[q.id];
          const mine = round.myAnswers[q.id];
          const right = mine === correct;
          return (
            <li key={q.id} className="flex gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-extrabold text-ink ${right ? "bg-ok" : "bg-warn"}`}
              >
                {right ? "✓" : "✗"}
              </span>
              <div className="min-w-0">
                <p className="font-medium">
                  <span className="sr-only">{right ? "Correct: " : "Wrong: "}</span>
                  {q.question}
                </p>
                <p className="text-muted">{q.options[correct]}</p>
                {!right && mine !== undefined && <p className="text-xs text-faint">You said: {q.options[mine]}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// Recall rounds (F3): the open round on top, then my result per closed round.
function RecallSection({ state }: { state: EventState }) {
  // Refetch whenever a round opens or closes.
  const roundKey = `${state.recall_round ?? ""}|${state.recall_closed.join(",")}`;
  const { token, result } = useAttendeeQuery(getMyRecallResults, roundKey);
  const handle = useResultHandler();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!result) return state.recall_round ? <Loading /> : null;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const { openRound, rounds, ownStartupId, totalBonus } = result.data;
  // The poll can be ahead of the last fetch: only show a round that both agree is open.
  const open = openRound && openRound.startupId === state.recall_round ? STARTUPS.find((s) => s.id === openRound.startupId) : undefined;

  async function choose(questionId: string, optionIndex: number) {
    if (!token) return;
    setSaving(questionId);
    setError(null);
    const previous = picked[questionId];
    setPicked((p) => ({ ...p, [questionId]: optionIndex }));
    try {
      const r = handle(await submitRecallAnswer(token, questionId, optionIndex));
      if (!r.ok) {
        setError(r.message);
        setPicked((p) => ({ ...p, [questionId]: previous }));
      }
    } catch {
      setError("Couldn't save. Please try again.");
      setPicked((p) => ({ ...p, [questionId]: previous }));
    }
    setSaving(null);
  }

  if (!open && rounds.length === 0) return null;

  return (
    <section aria-label="Recall rounds" className="mb-8">
      {open && (
        <Card>
          <p className={sectionTitleClass}>Recall round · earn extra capital</p>
          <h2 className="text-2xl font-black tracking-[-0.03em]">
            Round: {open.name} · 3 questions
          </h2>
          {open.id === ownStartupId ? (
            <p className="mt-3 text-sm text-muted">You can&apos;t answer your own startup&apos;s round. Sit back and enjoy!</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">Answer from memory. You can change your answers until the round closes.</p>
              {error && (
                <div className="mt-3">
                  <Notice tone="error">{error}</Notice>
                </div>
              )}
              {open.recall.map((q, n) => {
                const chosen = picked[q.id] ?? openRound!.myAnswers[q.id];
                return (
                  <fieldset key={q.id} className="mt-5">
                    <legend className="font-bold">
                      <span aria-hidden="true" className="mr-2 font-mono text-xs text-faint">
                        Q{n + 1}
                      </span>
                      {q.question}
                    </legend>
                    <div className="mt-2 space-y-2">
                      {q.options.map((option, index) => (
                        <label key={index} className={optionClass(chosen === index, true)}>
                          <input
                            type="radio"
                            name={q.id}
                            className="mt-0.5 accent-brand-hot"
                            checked={chosen === index}
                            onChange={() => choose(q.id, index)}
                          />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                    {saving === q.id && <p className="mt-2 text-xs text-muted">Saving…</p>}
                  </fieldset>
                );
              })}
            </>
          )}
        </Card>
      )}
      {rounds.length > 0 && (
        <p className="mb-3 text-center text-sm text-muted">
          Due-diligence bonus so far: <span className="font-bold text-fg">+{formatYen(totalBonus)}</span>
        </p>
      )}
      {[...rounds].reverse().map((round) => (
        <RoundResultCard key={round.startupId} round={round} own={round.startupId === ownStartupId} />
      ))}
    </section>
  );
}

export default function GuessPage() {
  const { token, result } = useAttendeeQuery(getMyGuesses);
  const { state } = useEventState();
  const handle = useResultHandler();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  if (!result || !state) return <Page title="Deal Screening"><Loading /></Page>;
  if (!result.ok) return <Page title="Deal Screening"><Notice tone="error">{result.message}</Notice></Page>;

  const guesses = { ...result.data, ...picked };
  const open = state.guessing_open;

  async function choose(startupId: string, optionIndex: number) {
    if (!token) return;
    setSaving(startupId);
    setError(null);
    const previous = picked[startupId];
    setPicked((p) => ({ ...p, [startupId]: optionIndex }));
    try {
      const r = handle(await submitGuess(token, startupId, optionIndex));
      if (!r.ok) {
        setError(r.message);
        setPicked((p) => ({ ...p, [startupId]: previous }));
      }
    } catch {
      setError("Couldn't save. Please try again.");
      setPicked((p) => ({ ...p, [startupId]: previous }));
    }
    setSaving(null);
  }

  const answered = STARTUPS.filter((s) => guesses[s.id] !== undefined).length;

  return (
    <Page title="Deal Screening">
      <RecallSection state={state} />

      {open ? (
        <Notice>
          Pick the true description for each startup. You can change your answers until Deal Screening closes. ({answered}/{STARTUPS.length} answered)
        </Notice>
      ) : state.quiz_revealed ? (
        <Notice tone="success">
          The answers are out! <Link href="/results" className={`font-semibold ${linkClass}`}>See your score</Link>
        </Notice>
      ) : (
        <Notice>Deal Screening is closed right now. Wait for the host to open it.</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {STARTUPS.map((startup, n) => (
        <Card key={startup.id}>
          <p aria-hidden="true" className="mb-1 font-mono text-xs tracking-[0.08em] text-faint">
            {String(n + 1).padStart(2, "0")} / {String(STARTUPS.length).padStart(2, "0")}
          </p>
          <fieldset disabled={!open}>
            <legend className="text-xl font-bold tracking-[-0.02em]">{startup.name}</legend>
            <div className="mt-3 space-y-2">
              {startup.quizOptions.map((option, index) => {
                const selected = guesses[startup.id] === index;
                return (
                  <label key={index} className={optionClass(selected, open)}>
                    <input
                      type="radio"
                      name={startup.id}
                      className="mt-0.5 accent-brand-hot"
                      checked={selected}
                      onChange={() => choose(startup.id, index)}
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
            {saving === startup.id && <p className="mt-2 text-xs text-muted">Saving…</p>}
          </fieldset>
        </Card>
      ))}
    </Page>
  );
}
