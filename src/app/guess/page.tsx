"use client";

import Link from "next/link";
import { useState } from "react";

import { getMyGuesses, submitGuess } from "@/actions/guess";
import { getMyRecallResults, submitRecallAnswer, type RecallRoundResult } from "@/actions/recall";
import { Card, faintClass, linkClass, Loading, Notice, Page, Waiting } from "@/components/ui";
import { SCREENING_IDS, STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import type { EventState } from "@/lib/types";
import { useEventState } from "@/lib/useEventState";

const optionClass = (selected: boolean, enabled: boolean) =>
  `flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm leading-relaxed transition-colors ${
    selected
      ? "border-jva-hi/75 bg-jva/[0.16] text-white shadow-[0_0_22px_-10px_rgba(255,40,30,0.9)]"
      : "border-white/10 bg-white/[0.025] text-white/75"
  } ${enabled ? "" : "cursor-default opacity-60"}`;

const radioClass = "mt-1 h-4 w-4 shrink-0 accent-jva";

// One closed round: "Round CommuMate: 2/3 · +¥100,000 added to your fund",
// then each question with the correct option and whether I got it.
function RoundResultCard({ round, own }: { round: RecallRoundResult; own: boolean }) {
  const startup = STARTUPS.find((s) => s.id === round.startupId);
  if (!startup) return null;
  return (
    <Card className={round.score === 3 ? "ring-1 ring-amber-300/50" : ""}>
      <p className="text-lg font-bold tracking-[-0.01em]" data-testid={`round-result-${round.startupId}`}>
        {own
          ? `Round ${startup.name}: your own startup, no bonus`
          : `Round ${startup.name}: ${round.score}/3 · ${round.bonus > 0 ? `+${formatYen(round.bonus)} added to your fund` : "no bonus this time"}`}
      </p>
      {round.score === 3 && <p className="mt-1 text-sm font-bold text-amber-300">Perfect Due Diligence</p>}
      <ul className="mt-3 space-y-3 text-sm">
        {startup.recall.map((q) => {
          const correct = round.correct[q.id];
          const mine = round.myAnswers[q.id];
          const right = mine === correct;
          return (
            <li key={q.id} className="flex gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-extrabold text-canvas ${right ? "bg-emerald-400" : "bg-jva-hi"}`}
              >
                {right ? "✓" : "✗"}
              </span>
              <div className="min-w-0">
                <p className="font-medium">
                  <span className="sr-only">{right ? "Correct: " : "Wrong: "}</span>
                  {q.question}
                </p>
                <p className="text-white/60">{q.options[correct]}</p>
                {!right && mine !== undefined && <p className="text-xs text-white/45">You said: {q.options[mine]}</p>}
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
        <Card live>
          <p className="eyebrow flex items-center gap-2.5">
            <span className="live-dot" aria-hidden="true" /> Recall round · earn extra capital
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-[-0.03em]">
            Round: {open.name} · 3 questions
          </h2>
          {open.id === ownStartupId ? (
            <p className="mt-3 text-sm text-white/60">You can&apos;t answer your own startup&apos;s round. Sit back and enjoy!</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-white/60">Answer from memory. You can change your answers until the round closes.</p>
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
                      <span aria-hidden="true" className="mr-2 font-mono text-xs text-white/45">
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
                            className={radioClass}
                            checked={chosen === index}
                            onChange={() => choose(q.id, index)}
                          />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                    {saving === q.id && <p className="mt-2 text-xs text-white/60">Saving…</p>}
                  </fieldset>
                );
              })}
            </>
          )}
        </Card>
      )}
      {rounds.length > 0 && (
        <p className="mb-3 text-center text-sm text-white/60">
          Due-diligence bonus so far: <span className="font-bold text-white">+{formatYen(totalBonus)}</span>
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

  // questionId: a startup id (its description pick) or its number question id.
  async function choose(questionId: string, optionIndex: number) {
    if (!token) return;
    setSaving(questionId);
    setError(null);
    const previous = picked[questionId];
    setPicked((p) => ({ ...p, [questionId]: optionIndex }));
    try {
      const r = handle(await submitGuess(token, questionId, optionIndex));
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

  const answered = SCREENING_IDS.filter((id) => guesses[id] !== undefined).length;

  return (
    <Page title="Deal Screening">
      <RecallSection state={state} />

      {open ? (
        <Notice>
          Pick the true description for each startup, then guess its number. You can change your answers until Deal Screening closes. ({answered}/{SCREENING_IDS.length} answered)
        </Notice>
      ) : state.quiz_revealed ? (
        <Notice tone="success">
          The answers are out! <Link href="/results" className={linkClass}>See your score</Link>
        </Notice>
      ) : (
        <Waiting title="Not open yet">Deal Screening is closed right now. Wait for the host to open it.</Waiting>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {/* progress through the questions (2 per startup) */}
      <div className="mb-4 flex gap-1.5" aria-hidden="true">
        {SCREENING_IDS.map((id) => (
          <span
            key={id}
            className={`h-1 flex-1 rounded-full transition-colors duration-500 ${guesses[id] !== undefined ? "bg-gradient-to-r from-orange to-jva shadow-[0_0_8px_rgba(255,60,40,0.6)]" : "bg-white/10"}`}
          />
        ))}
      </div>

      {STARTUPS.map((startup, n) => (
        <Card key={startup.id}>
          <fieldset disabled={!open}>
            <legend className="flex w-full items-baseline gap-2.5 text-xl font-bold tracking-tight">
              <span aria-hidden="true" className="font-mono text-xs font-medium text-jva-text">
                {String(n + 1).padStart(2, "0")}
              </span>
              {startup.name}
            </legend>
            <p className="eyebrow mt-3">What do they do?</p>
            <div className="mt-2 space-y-2">
              {startup.quizOptions.map((option, index) => {
                const selected = guesses[startup.id] === index;
                return (
                  <label key={index} className={optionClass(selected, open)}>
                    <input
                      type="radio"
                      name={startup.id}
                      className={radioClass}
                      checked={selected}
                      onChange={() => choose(startup.id, index)}
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
            {saving === startup.id && <p className={`mt-2 text-xs ${faintClass}`}>Saving…</p>}
            {/* "Guess the number" (2026-12-11): a number from the deck, shown on stage. */}
            <fieldset className="mt-5">
              <legend className="text-sm font-bold leading-snug text-white">
                <span className="eyebrow block">Guess the number · {startup.number.lens}</span>
                <span className="mt-1 block">{startup.number.question}</span>
              </legend>
              <div className="mt-2 space-y-2">
                {startup.number.options.map((option, index) => {
                  const selected = guesses[startup.number.id] === index;
                  return (
                    <label key={index} className={optionClass(selected, open)}>
                      <input
                        type="radio"
                        name={startup.number.id}
                        className={radioClass}
                        checked={selected}
                        onChange={() => choose(startup.number.id, index)}
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
              {saving === startup.number.id && <p className={`mt-2 text-xs ${faintClass}`}>Saving…</p>}
            </fieldset>
          </fieldset>
        </Card>
      ))}
    </Page>
  );
}
