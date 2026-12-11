"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties } from "react";

import { getMyGuesses, getQuizResults, submitGuess, type QuizResults } from "@/actions/guess";
import { getMyRecallResults, submitRecallAnswer, type RecallRoundResult } from "@/actions/recall";
import { StampOffice, type OfficeCrate } from "@/components/stampoffice/StampOffice";
import { Glyph, hasScreenerStamp, SCREENER } from "@/components/Stamps";
import { Loading, Notice } from "@/components/ui";
import { STARTUPS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery, useResultHandler } from "@/lib/identity";
import { ok, type EventState } from "@/lib/types";
import { useEventState } from "@/lib/useEventState";

// If the astronaut's stamp never lands (the tab was in the background), the
// card shows the stamp anyway after this long.
const STAMP_FALLBACK_MS = 6000;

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

// Recall rounds (F3) on the scanner: the open round's three questions, or
// my result for each closed round.
function RecallScreen({ state }: { state: EventState }) {
  // Refetch whenever a round opens or closes.
  const roundKey = `${state.recall_round ?? ""}|${state.recall_closed.join(",")}`;
  const { token, result } = useAttendeeQuery(getMyRecallResults, roundKey);
  const handle = useResultHandler();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!result) return <Loading />;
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
// crate on the scanner and its three descriptions as paper slips. Filing a
// slip for all four earns the Screener stamp on the card (right or wrong).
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

  // Picks saved during this visit, and the ones being saved right now.
  const [saved, setSaved] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [recallView, setRecallView] = useState(false);
  const [seenRound, setSeenRound] = useState<string | null | undefined>(undefined);
  const [seenFiled, setSeenFiled] = useState<number | null>(null);
  const [filing, setFiling] = useState<{ id: string; n: number } | null>(null);
  const [stampCue, setStampCue] = useState(0);
  const [stampWaiting, setStampWaiting] = useState(false);
  const [stampFresh, setStampFresh] = useState(false);
  // The crate sitting on the scanner. Its slips show only once he has set it down there.
  const [bedId, setBedId] = useState<string | null>(null);

  const server = result?.ok ? result.data : null;
  const picks: Record<string, number> = { ...server, ...saved };
  const shown: Record<string, number> = { ...picks, ...pending };
  const filedCount = STARTUPS.filter((s) => picks[s.id] !== undefined).length;
  const stamped = hasScreenerStamp(filedCount);
  const showImprint = stamped && !stampWaiting;
  // The crate on the scanner: the one tapped last, else the first empty one.
  const firstEmpty = server
    ? (STARTUPS.find((s) => server[s.id] === undefined) ?? STARTUPS[0]).id
    : null;
  const crateId = chosen ?? firstEmpty;

  // A recall round opening switches the scanner to it.
  const round = state ? state.recall_round : undefined;
  if (state && round !== seenRound) {
    setSeenRound(round);
    if (round) setRecallView(true);
  }
  // The fourth slip filed during this visit: the astronaut slams the stamp
  // (once). Arriving with four already filed shows the card stamped.
  if (server && filedCount !== seenFiled) {
    if (seenFiled !== null && !hasScreenerStamp(seenFiled) && stamped) {
      setStampCue((n) => n + 1);
      setStampWaiting(true);
    }
    setSeenFiled(filedCount);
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
        : later || filedCount > 0
          ? "closed"
          : "soon";

  const crates: OfficeCrate[] = STARTUPS.map((s) => {
    const filed = picks[s.id] !== undefined;
    const mark = !quiz
      ? "none"
      : filed && quiz.myGuesses[s.id] === quiz.answers[s.id]
        ? "correct"
        : "missed";
    return {
      id: s.id,
      name: s.name,
      color: s.color,
      filed,
      mark,
      status:
        mark === "correct" ? "Correct" : mark === "missed" ? "Missed" : filed ? "Filed" : "Empty",
    };
  });

  function openCrate(id: string) {
    setChosen(id);
    setRecallView(false);
    setError(null);
  }

  async function choose(startupId: string, optionIndex: number) {
    if (!token) return;
    setSaving(startupId);
    setError(null);
    setPending((p) => ({ ...p, [startupId]: optionIndex }));
    let done = false;
    try {
      const r = handle(await submitGuess(token, startupId, optionIndex));
      if (r.ok) done = true;
      else setError(r.message);
    } catch {
      setError("Couldn't save. Please try again.");
    }
    setPending((p) => {
      const rest = { ...p };
      delete rest[startupId];
      return rest;
    });
    if (done) {
      setSaved((s) => ({ ...s, [startupId]: optionIndex }));
      // he drops a slip into the crate
      setFiling((f) => ({ id: startupId, n: (f?.n ?? 0) + 1 }));
    }
    setSaving((s) => (s === startupId ? null : s));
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
          // the badge page's stamp, same disc, glyph and colour
          <span
            className={`px-stamp got so-imprint${stampFresh ? " so-imprint-in" : ""}`}
            style={{ "--c": SCREENER.color } as CSSProperties}
            role="img"
            aria-label={`${SCREENER.name} stamp`}
            data-testid="screener-stamp"
          >
            <span className="px-stamp-disc">
              <Glyph rows={SCREENER.glyph} size={26} />
            </span>
          </span>
        )}
      </div>
      <div
        className="so-card-text"
        style={{ paddingLeft: Number(slot.left) + Number(slot.width) + 9 }}
      >
        <p className="so-card-eyebrow">{SCREENER.name} card</p>
        <p className="so-card-count" data-testid="filed-count">
          {filedCount} of {STARTUPS.length} filed
        </p>
        <p className="so-card-show" aria-live="polite">
          {showImprint
            ? "Show this at the photobooth"
            : stamped
              ? "Stamping…"
              : "File all 4 for the stamp"}
        </p>
      </div>
    </>
  );

  let screen;
  if (!result || !state) screen = <Loading />;
  else if (!result.ok) screen = <Notice tone="error">{result.message}</Notice>;
  else if (recallView && hasRounds) screen = <RecallScreen state={state} />;
  else {
    const n = Math.max(
      0,
      STARTUPS.findIndex((s) => s.id === crateId),
    );
    const s = STARTUPS[n];
    const filed = picks[s.id] !== undefined;
    const nextEmpty = [...STARTUPS.slice(n + 1), ...STARTUPS.slice(0, n)].find(
      (x) => picks[x.id] === undefined,
    );
    const onScanner = bedId === s.id;
    const hint =
      phase === "open" ? (
        "Tap the true description to file it. You can change it until screening closes."
      ) : phase === "revealed" ? (
        <>
          The answers are out!{" "}
          <Link href="/results" className="fb-link">
            See your score
          </Link>
        </>
      ) : phase === "soon" ? (
        "Not open yet. Deal Screening opens when the host starts it."
      ) : filedCount === STARTUPS.length ? (
        "Screening is closed. All 4 crates are filed."
      ) : (
        `Screening closed before your card was filled: ${filedCount} of ${STARTUPS.length} filed.`
      );
    screen = (
      <div key={`${s.id}-${onScanner}`} className="so-scan-in">
        <p className="so-hint so-hint-top" data-testid="screening-status">
          {hint}
        </p>
        {error && <Notice tone="error">{error}</Notice>}
        {!onScanner ? (
          <p className="so-wait" role="status">
            Scanner waiting for next crate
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
                  Crate {n + 1} of {STARTUPS.length}
                </span>
                {s.name}
              </legend>
              <div className="so-slips">
                {s.quizOptions.map((option, index) => {
                  const selected = shown[s.id] === index;
                  const truth = !!quiz && quiz.answers[s.id] === index;
                  return (
                    <label
                      key={index}
                      className={`so-slip${selected ? " so-slip-on" : ""}${truth ? " so-slip-true" : ""}`}
                    >
                      <input
                        type="radio"
                        name={s.id}
                        className="so-radio"
                        checked={selected}
                        onChange={() => choose(s.id, index)}
                      />
                      <span className="so-slip-text">{option}</span>
                      {truth && <span className="so-slip-tag so-slip-tag-true">True</span>}
                      {quiz && selected && !truth && <span className="so-slip-tag">Your pick</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <p className="so-foot" aria-live="polite">
              {saving === s.id ? "Saving…" : filed && open ? "Filed. You can still change it." : ""}
            </p>
            {open && filed && nextEmpty && (
              <button type="button" className="so-next" onClick={() => openCrate(nextEmpty.id)}>
                Next crate: {nextEmpty.name} <span aria-hidden="true">›</span>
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
          <Link href="/results" className="so-results-link">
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
    />
  );
}
