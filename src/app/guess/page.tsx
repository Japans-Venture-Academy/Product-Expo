"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { getMyGuesses, getQuizResults, submitGuess, type QuizResults } from "@/actions/guess";
import { getMyRecallResults, submitRecallAnswer, type RecallRoundResult } from "@/actions/recall";
import { StampOffice, type OfficeCrate } from "@/components/stampoffice/StampOffice";
import { StampDisc } from "@/components/Stamps";
import { Notice } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { screeningIdsFor } from "@/lib/screening";
import { hasScreenerStamp, STAMPS } from "@/lib/stamps";
import { ok, type EventState } from "@/lib/types";
import { useEventState } from "@/lib/useEventState";

// If the astronaut's stamp never lands (the tab was in the background), the
// card shows the stamp anyway after this long.
const STAMP_FALLBACK_MS = 6000;

const SCREENER = STAMPS.find((s) => s.id === "screener")!;

type Startup = (typeof STARTUPS)[number];
// A startup's two Deal Screening questions: its description pick (id = the
// startup id) and its "Guess the number" question.
const idsOf = (s: Startup) => [s.id, s.number.id];

// While the room loads: a line on the wall screen in its own style (blinking
// dots), not the app's plain loading skeleton.
function ScreenLoading() {
  return (
    <p className="so-wait" role="status">
      Loading
      <span className="so-wait-dots" aria-hidden="true">
        <span>.</span>
        <span>.</span>
        <span>.</span>
      </span>
    </p>
  );
}

// One closed round: "Round CommuMate: 2/3 · +¥100,000 added to your fund",
// then each question with the correct option and whether I got it.
function RoundResult({ round, own }: { round: RecallRoundResult; own: boolean }) {
  const startup = STARTUPS.find((s) => s.id === round.startupId);
  if (!startup) return null;
  return (
    <section className={`so-result${round.score === 3 ? " so-result-perfect" : ""}`}>
      <p className="so-result-title" data-testid={`round-result-${round.startupId}`}>
        {own
          ? `Round ${startup.name}: your own startup, no bonus`
          : `Round ${startup.name}: ${round.score}/3 · ${round.bonus > 0 ? `+${formatYen(round.bonus)} added to your fund` : "no bonus this time"}`}
      </p>
      {round.score === 3 && <p className="so-perfect">Perfect Due Diligence</p>}
      <ul className="so-result-list">
        {startup.recall.map((q) => {
          const correct = round.correct[q.id];
          const mine = round.myAnswers[q.id];
          const right = mine === correct;
          return (
            <li key={q.id}>
              <span
                aria-hidden="true"
                className={`so-mark ${right ? "so-mark-right" : "so-mark-wrong"}`}
              />
              <div className="min-w-0">
                <p className="so-result-q">
                  <span className="sr-only">{right ? "Correct: " : "Wrong: "}</span>
                  {q.question}
                </p>
                <p className="so-result-a">{q.options[correct]}</p>
                {!right && mine !== undefined && (
                  <p className="so-result-mine">You said: {q.options[mine]}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Recall rounds (F3) on the screen: the open round's three questions, or
// my result for each closed round.
function RecallScreen({ state }: { state: EventState }) {
  // Refetch whenever a round opens or closes.
  const roundKey = `${state.recall_round ?? ""}|${state.recall_closed.join(",")}`;
  const { token, result } = useAttendeeQuery(getMyRecallResults, roundKey);
  const handle = useResultHandler();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!result) return <ScreenLoading />;
  if (!result.ok) return <Notice tone="error">{result.message}</Notice>;
  const { openRound, rounds, ownStartupId, totalBonus } = result.data;
  // The poll can be ahead of the last fetch: only show a round that both agree is open.
  const open =
    openRound && openRound.startupId === state.recall_round
      ? STARTUPS.find((s) => s.id === openRound.startupId)
      : undefined;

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

  return (
    <div className="so-scan-in" aria-label="Recall rounds" role="region">
      {open ? (
        <>
          <p className="so-alert">
            <span className="live-dot" aria-hidden="true" /> Recall round · earn extra capital
          </p>
          <h2 className="so-heading">Round: {open.name} · 3 questions</h2>
          {open.id === ownStartupId ? (
            <p className="so-hint">
              You can&apos;t answer your own startup&apos;s round. Sit back and enjoy!
            </p>
          ) : (
            <>
              <p className="so-hint">
                Answer from memory. You can change your answers until the round closes.
              </p>
              {error && <Notice tone="error">{error}</Notice>}
              {open.recall.map((q, n) => {
                const chosen = picked[q.id] ?? openRound!.myAnswers[q.id];
                return (
                  <fieldset key={q.id} className="so-fieldset so-question">
                    <legend className="so-legend so-legend-q">
                      <span aria-hidden="true" className="so-qno">
                        Q{n + 1}
                      </span>
                      {q.question}
                    </legend>
                    <div className="so-slips">
                      {q.options.map((option, index) => (
                        <label
                          key={index}
                          className={`so-slip${chosen === index ? " so-slip-on" : ""}`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            className="so-radio"
                            checked={chosen === index}
                            onChange={() => choose(q.id, index)}
                          />
                          <span className="so-slip-text">{option}</span>
                        </label>
                      ))}
                    </div>
                    {saving === q.id && <p className="so-foot">Saving…</p>}
                  </fieldset>
                );
              })}
            </>
          )}
          {rounds.length > 0 && <p className="so-divider">Earlier rounds</p>}
        </>
      ) : (
        <>
          <p className="so-tag">Recall results</p>
          <h2 className="so-heading">Due-diligence bonus</h2>
          {rounds.length > 0 ? (
            <p className="so-hint">
              {totalBonus > 0 ? (
                <>
                  So far: <b className="so-bonus">+{formatYen(totalBonus)}</b> added to your fund.
                </>
              ) : (
                "No bonus yet. Every recall round is a new chance."
              )}
            </p>
          ) : (
            <p className="so-hint">
              No recall round has closed yet. The host opens one after each pitch.
            </p>
          )}
        </>
      )}
      {[...rounds].reverse().map((round) => (
        <RoundResult key={round.startupId} round={round} own={round.startupId === ownStartupId} />
      ))}
    </div>
  );
}

// Deal Screening is the rocket's stamp office: one startup at a time, its
// cassette in the reader and its two questions on the screen as paper slips
// (what it does, then "Guess the number"). A cassette is filed once both are
// answered; answering all of them earns the Screener stamp on the card, right
// or wrong (the badge page's rule: hasScreenerStamp in stamps.ts).
export default function GuessPage() {
  const { state } = useEventState();
  const { token, result } = useAttendeeQuery(getMyGuesses);
  const handle = useResultHandler();
  const revealed = !!state?.quiz_revealed;
  // Results (and the correct answers) are only asked for once they are out.
  const loadQuiz = useCallback(
    (t: string) =>
      revealed ? getQuizResults(t) : Promise.resolve(ok<QuizResults>({ revealed: false })),
    [revealed],
  );
  const { result: quizResult } = useAttendeeQuery(loadQuiz, revealed);

  // Picks saved during this visit (the ref is read right after a save, before
  // React re-renders), and the ones being saved right now.
  const savedRef = useRef<Record<string, number>>({});
  const [saved, setSaved] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [recallView, setRecallView] = useState(false);
  const [seenRound, setSeenRound] = useState<string | null | undefined>(undefined);
  const [seenAnswered, setSeenAnswered] = useState<number | null>(null);
  const [filing, setFiling] = useState<{ id: string; n: number } | null>(null);
  const [stampCue, setStampCue] = useState(0);
  const [stampWaiting, setStampWaiting] = useState(false);
  const [stampFresh, setStampFresh] = useState(false);
  // The cassette sitting in the reader. Its slips show only once he has punched it in.
  const [bedId, setBedId] = useState<string | null>(null);

  const server = result?.ok ? result.data.picks : null;
  // A founder's own startup isn't on their card (2026-12-14): 8 questions, not 10.
  const own = result?.ok ? result.data.ownStartupId : null;
  const myIds = screeningIdsFor(own);
  const TOTAL = myIds.length;
  const onCard = STARTUPS.filter((s) => s.id !== own);
  const picks: Record<string, number> = { ...server, ...saved };
  const shown: Record<string, number> = { ...picks, ...pending };
  const answered = myIds.filter((id) => picks[id] !== undefined).length;
  const answeredIn = (s: Startup, from: Record<string, number>) =>
    idsOf(s).filter((id) => from[id] !== undefined).length;
  const isFiled = (s: Startup, from: Record<string, number>) =>
    answeredIn(s, from) === idsOf(s).length;
  const stamped = hasScreenerStamp(answered, TOTAL);
  const showImprint = stamped && !stampWaiting;
  // The cassette for the reader: the one tapped last, else the first unfiled one.
  const firstEmpty = server ? (onCard.find((s) => !isFiled(s, server)) ?? onCard[0]).id : null;
  const crateId = chosen ?? firstEmpty;

  // A recall round opening switches the screen to it.
  const round = state ? state.recall_round : undefined;
  if (state && round !== seenRound) {
    setSeenRound(round);
    if (round) setRecallView(true);
  }
  // The last answer saved during this visit: the astronaut types the stamp in
  // (once). Arriving with everything answered shows the card stamped.
  if (server && answered !== seenAnswered) {
    if (seenAnswered !== null && !hasScreenerStamp(seenAnswered, TOTAL) && stamped) {
      setStampCue((n) => n + 1);
      setStampWaiting(true);
    }
    setSeenAnswered(answered);
  }
  useEffect(() => {
    if (!stampWaiting) return;
    const timer = setTimeout(() => setStampWaiting(false), STAMP_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [stampWaiting]);
  const onStampImpact = useCallback(() => {
    setStampWaiting(false);
    setStampFresh(true);
  }, []);

  const quiz = revealed && quizResult?.ok && quizResult.data.revealed ? quizResult.data : null;
  const open = !!state?.guessing_open && !revealed;
  // "Not open yet" until anything later in the evening has happened.
  const later =
    !!state &&
    (!!state.current_pitch ||
      !!state.recall_round ||
      state.recall_closed.length > 0 ||
      state.qa_open ||
      state.investing_open ||
      state.investing_revealed);
  const phase = !state
    ? "loading"
    : revealed
      ? "revealed"
      : state.guessing_open
        ? "open"
        : later || answered > 0
          ? "closed"
          : "soon";

  const crates: OfficeCrate[] = STARTUPS.map((s) => {
    if (s.id === own) {
      return { id: s.id, name: s.name, color: s.color, filed: false, mark: "none", status: "Yours" };
    }
    const filed = isFiled(s, picks);
    const right = quiz
      ? idsOf(s).filter(
          (id) => quiz.myGuesses[id] !== undefined && quiz.myGuesses[id] === quiz.answers[id],
        ).length
      : 0;
    const mark = !quiz ? "none" : right === 2 ? "correct" : right === 1 ? "half" : "missed";
    const count = answeredIn(s, picks);
    return {
      id: s.id,
      name: s.name,
      color: s.color,
      filed,
      mark,
      status: quiz
        ? right > 0
          ? `${right}/2 right`
          : "Missed"
        : filed
          ? "Filed"
          : count > 0
            ? `${count} of 2`
            : "Empty",
    };
  });

  function openCrate(id: string) {
    setChosen(id);
    setRecallView(false);
    setError(null);
  }

  async function choose(startup: Startup, questionId: string, optionIndex: number) {
    if (!token) return;
    setSaving(questionId);
    setError(null);
    setPending((p) => ({ ...p, [questionId]: optionIndex }));
    let done = false;
    try {
      const r = handle(await submitGuess(token, questionId, optionIndex));
      if (r.ok) done = true;
      else setError(r.message);
    } catch {
      setError("Couldn't save. Please try again.");
    }
    setPending((p) => {
      const rest = { ...p };
      delete rest[questionId];
      return rest;
    });
    if (done) {
      savedRef.current = { ...savedRef.current, [questionId]: optionIndex };
      setSaved(savedRef.current);
      // both of its answers are in: he writes them onto the cassette
      if (isFiled(startup, { ...server, ...savedRef.current })) {
        setFiling((f) => ({ id: startup.id, n: (f?.n ?? 0) + 1 }));
      }
    }
    setSaving((s) => (s === questionId ? null : s));
  }

  const roundOpen = !!state?.recall_round;
  const hasRounds = roundOpen || (state?.recall_closed.length ?? 0) > 0;

  const hud = (
    <div className="fb-panel">
      <div className="flex items-center justify-between gap-2">
        <p className="fb-eyebrow">
          JVA <span className="text-jva-text">·</span> Stamp office
        </p>
        {hasRounds && (
          <button
            type="button"
            className={`so-chip${roundOpen ? " so-chip-live" : ""}`}
            aria-pressed={recallView}
            onClick={() => setRecallView((v) => !v)}
          >
            {roundOpen && <span className="live-dot" aria-hidden="true" />}
            {roundOpen ? "Recall round" : "Recall results"}
          </button>
        )}
      </div>
      <h1 className="title-dot fb-title mt-1">Deal Screening</h1>
    </div>
  );

  const card = (slot: CSSProperties) => (
    <>
      <div className={`so-slot${showImprint ? " so-slot-stamped" : ""}`} style={slot}>
        {showImprint && (
          // the badge page's stamp: same disc, glyph and colour
          <StampDisc
            id="screener"
            got
            color={SCREENER.color}
            size={26}
            className={`so-imprint${stampFresh ? " so-imprint-in" : ""}`}
            label={`${SCREENER.name} stamp`}
          />
        )}
      </div>
      <div
        className="so-card-text"
        style={{ paddingLeft: Number(slot.left) + Number(slot.width) + 9 }}
      >
        <p className="so-card-eyebrow">{SCREENER.name} card</p>
        <p className="so-card-count" data-testid="filed-count">
          {answered} of {TOTAL} answered
        </p>
        <p className="so-card-show" aria-live="polite">
          {showImprint
            ? "Stamped on your badge"
            : stamped
              ? "Stamping…"
              : phase === "closed" || phase === "revealed"
                ? "Closed: no stamp this time"
                : `Answer all ${TOTAL} for the stamp`}
        </p>
      </div>
    </>
  );

  // The slips for one question; after the reveal the right one is tagged.
  const slips = (s: Startup, questionId: string, options: readonly string[]) => (
    <div className="so-slips">
      {options.map((option, index) => {
        const selected = shown[questionId] === index;
        const truth = !!quiz && quiz.answers[questionId] === index;
        return (
          <label
            key={index}
            className={`so-slip${selected ? " so-slip-on" : ""}${truth ? " so-slip-true" : ""}`}
          >
            <input
              type="radio"
              name={questionId}
              className="so-radio"
              checked={selected}
              onChange={() => choose(s, questionId, index)}
            />
            <span className="so-slip-text">{option}</span>
            {truth && (
              <span className="so-slip-tag so-slip-tag-true">
                {questionId === s.id ? "True" : "Right"}
              </span>
            )}
            {quiz && selected && !truth && <span className="so-slip-tag">Your pick</span>}
          </label>
        );
      })}
    </div>
  );

  let screen;
  if (!result || !state) screen = <ScreenLoading />;
  else if (!result.ok) screen = <Notice tone="error">{result.message}</Notice>;
  else if (recallView && hasRounds) screen = <RecallScreen state={state} />;
  else {
    const n = Math.max(
      0,
      STARTUPS.findIndex((s) => s.id === crateId),
    );
    const s = STARTUPS[n];
    const filed = isFiled(s, picks);
    const nextEmpty = [...STARTUPS.slice(n + 1), ...STARTUPS.slice(0, n)].find(
      (x) => x.id !== own && !isFiled(x, picks),
    );
    const onScanner = bedId === s.id;
    const hint =
      phase === "open" ? (
        "Pick the true description, then guess the number. You can change your answers until Deal Screening closes. Right answers add up to ¥200,000 to your fund."
      ) : phase === "revealed" ? (
        <>
          The answers are out!{" "}
          <Link href="/dashboard#results" className="fb-link">
            See your score
          </Link>
        </>
      ) : phase === "soon" ? (
        "Not open yet. Deal Screening opens when the host starts it."
      ) : answered === TOTAL ? (
        `Deal Screening is closed. All ${TOTAL} answers are in.`
      ) : (
        `Deal Screening closed before your card was filled: ${answered} of ${TOTAL} answered.`
      );
    screen = (
      <div key={`${s.id}-${onScanner}`} className="so-scan-in">
        <p className="so-hint so-hint-top" data-testid="screening-status">
          {hint}
        </p>
        {error && <Notice tone="error">{error}</Notice>}
        {onScanner && s.id === own ? (
          // A founder's own startup: they know its answers, so it's not on their card.
          <div className="so-own">
            <p className="so-legend">{s.name}</p>
            <p className="so-hint">
              Your own startup. You already know these answers, so founders skip this cassette.
            </p>
            {open && nextEmpty && (
              <button type="button" className="so-next" onClick={() => openCrate(nextEmpty.id)}>
                Next cassette: {nextEmpty.name} <span aria-hidden="true">›</span>
              </button>
            )}
          </div>
        ) : !onScanner ? (
          <p className="so-wait" role="status">
            Reader waiting. Tap a cassette on the desk to load it
            <span className="so-wait-dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        ) : (
          <>
            <fieldset disabled={!open} className="so-fieldset">
              <legend className="so-legend">
                <span
                  aria-hidden="true"
                  className="so-tag so-crate-no"
                  style={{ "--c": s.color } as CSSProperties}
                >
                  Cassette {n + 1} of {STARTUPS.length} · What do they do?
                </span>
                {s.name}
              </legend>
              {slips(s, s.id, s.quizOptions)}
            </fieldset>
            {saving === s.id && <p className="so-foot">Saving…</p>}
            {/* "Guess the number" (2026-12-11): a number from the deck, shown on stage. */}
            <fieldset disabled={!open} className="so-fieldset so-question">
              <legend className="so-legend so-legend-q">
                <span className="so-tag">Guess the number · {s.number.lens}</span>
                {s.number.question}
              </legend>
              {slips(s, s.number.id, s.number.options)}
            </fieldset>
            <p className="so-foot" aria-live="polite">
              {saving === s.number.id
                ? "Saving…"
                : filed && open
                  ? "Filed. You can still change your answers."
                  : ""}
            </p>
            {open && filed && nextEmpty && (
              <button type="button" className="so-next" onClick={() => openCrate(nextEmpty.id)}>
                Next cassette: {nextEmpty.name} <span aria-hidden="true">›</span>
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  const bar = (
    <div className="fb-bar-row">
      {/* The way out: back to the launch pad, where the astronaut steps out of this door. */}
      <Link href="/launchpad" className="fb-exit">
        <svg
          className="fb-exit-arrow"
          viewBox="0 0 4 7"
          aria-hidden="true"
          shapeRendering="crispEdges"
        >
          <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
        </svg>
        Exit
      </Link>
      <p className="fb-left so-phase">
        {phase === "open" ? (
          <>
            <span className="live-dot" aria-hidden="true" /> Screening open
          </>
        ) : phase === "revealed" ? (
          <Link href="/dashboard#results" className="so-results-link">
            See your score <span aria-hidden="true">›</span>
          </Link>
        ) : phase === "soon" ? (
          "Opens soon"
        ) : phase === "closed" ? (
          "Screening closed"
        ) : (
          ""
        )}
      </p>
    </div>
  );

  return (
    <StampOffice
      crates={crates}
      selectedId={server ? crateId : null}
      onSelect={openCrate}
      onBed={setBedId}
      filing={filing}
      stampCue={stampCue}
      onStampImpact={onStampImpact}
      alarm={roundOpen}
      hud={hud}
      card={card}
      screen={screen}
      screenKey={recallView && hasRounds ? "recall" : `crate-${crateId}`}
      bar={bar}
      lock={
        recallView && hasRounds
          ? null
          : phase === "soon"
            ? { tone: "soon", title: "Logged out", sub: "Deal Screening opens soon" }
            : phase === "closed"
              ? { tone: "closed", title: "Logged out", sub: `Screening closed · ${answered} of ${TOTAL} filed` }
              : null
      }
      hint={
        phase === "open" && !(recallView && hasRounds)
          ? // the next cassette to load: the first one not filed yet, else the one after this
            (onCard.find((x) => x.id !== crateId && !isFiled(x, picks)) ??
              onCard[(onCard.findIndex((x) => x.id === crateId) + 1) % onCard.length]).id
          : null
      }
    />
  );
}
