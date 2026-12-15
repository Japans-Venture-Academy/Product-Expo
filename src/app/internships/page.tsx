"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { Box, GeneralPortrait, More, Said, useTypewriter, type PortraitHandle } from "@/components/internships/General";
import { Backdrop } from "@/components/internships/Backdrop";
import { BoardLink } from "@/components/internships/NextSteps";
import { Tablet } from "@/components/internships/Tablet";
import { Icon, TypeIcon } from "@/components/internships/sprites";
import { mouthOpenAt } from "@/components/launchpad/generalFace";
import { ARCHETYPE_IDS, ARCHETYPES, STATEMENTS, type Archetype, type ArchetypeId } from "@/content/interntype";
import { INTERN_TYPE_KEY, isArchetypeId, scoreInternType } from "@/lib/interntype";
import { useStoredValue, writeStored } from "@/lib/storage";

// Internship Board: a 1-minute intern-type quiz ("Intern Decode") that ends in
// a flip card and a link to the JVA Internship Board. Runs only in the browser:
// no server action, nothing is sent anywhere. The result is remembered on this
// phone so coming back shows the card again.
//
// The page is the talk with the General carried on from the launch pad: his
// portrait on an RPG dialogue box, over the pad's red space sky with a steel
// platform at the bottom (Backdrop.tsx). He offers the
// quiz, asks each question (you answer in your own box under his), then holds
// out an iPad with your card on it and hands it over (Tablet.tsx). No tab bar: the rooms' Exit, bottom left.
// Styles are the ib- (room, dialogue) and it- (card, scale) classes in globals.css.

const RESULT_KEY = INTERN_TYPE_KEY;
// he skips to his question once this phone has heard his intro
const HEARD_KEY = "jva:board-heard";

// 7-point scale, big squares at the ends (like the original quiz).
const SCALE = [
  { value: 1, label: "Strongly agree", side: "agree", size: 40 },
  { value: 2, label: "Agree", side: "agree", size: 32 },
  { value: 3, label: "Slightly agree", side: "agree", size: 25 },
  { value: 4, label: "Neutral", side: "neutral", size: 18 },
  { value: 5, label: "Slightly disagree", side: "disagree", size: 25 },
  { value: 6, label: "Disagree", side: "disagree", size: 32 },
  { value: 7, label: "Strongly disagree", side: "disagree", size: 40 },
] as const;

const color = (c: string) => ({ "--c": c }) as CSSProperties;

export default function InternshipsPage() {
  const saved = useStoredValue(RESULT_KEY);
  // Kept in state too, so the result still shows when storage is blocked.
  const [finished, setFinished] = useState<ArchetypeId | null>(null);
  const [quizzing, setQuizzing] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);

  const [warping, setWarping] = useState(false);
  const warpTimers = useRef<number[]>([]);
  useEffect(() => () => warpTimers.current.forEach(clearTimeout), []);

  const resultId = finished ?? (isArchetypeId(saved) ? saved : null);

  const begin = () => {
    writeStored(RESULT_KEY, null);
    setFinished(null);
    setAnswers([]);
    setPicked(null);
    setQuizzing(true);
    window.scrollTo({ top: 0 });
  };
  // Into the quiz: steel shutters slam shut over the scene with the
  // "Intern Decode" card on them, the quiz is set up behind them, then they
  // slide away and he asks the first question.
  const start = () => {
    if (warping) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return begin();
    setWarping(true);
    warpTimers.current = [window.setTimeout(begin, WARP_SWAP), window.setTimeout(() => setWarping(false), WARP_END)];
  };

  const choose = (value: number) => {
    if (picked !== null) return; // already moving on
    setPicked(value);
    window.setTimeout(() => {
      const next = [...answers, value];
      setPicked(null);
      if (next.length < STATEMENTS.length) {
        setAnswers(next);
        return;
      }
      const id = scoreInternType(next);
      writeStored(RESULT_KEY, id);
      setFinished(id);
      setQuizzing(false);
      setAnswers([]);
      window.scrollTo({ top: 0 });
    }, 320);
  };

  const back = () => {
    if (picked !== null) return;
    if (answers.length === 0) setQuizzing(false);
    else setAnswers(answers.slice(0, -1));
  };

  return (
    <div className="ib-room">
      <Backdrop />
      <header className="ib-hud">
        <h1 className="ib-chip">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jva-logo-white.png" alt="" width={22} height={18} />
          Internship Board
        </h1>
      </header>

      {saved === undefined ? null : resultId && !quizzing ? (
        <Result type={ARCHETYPES[resultId]} fresh={finished !== null} onRetake={start} />
      ) : quizzing ? (
        <Quiz step={answers.length} picked={picked} onChoose={choose} onBack={back} />
      ) : (
        <Intro onStart={start} />
      )}

      {warping && <Warp />}

      {/* The way out: back to the launch pad, where the astronaut steps out by the General. */}
      <Link href="/launchpad" className="fb-exit ib-exit">
        <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
          <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
        </svg>
        Exit
      </Link>
    </div>
  );
}

// the shutters are shut from 0.55 s to 0.95 s (keep in step with ib-band in globals.css)
const WARP_SWAP = 600;
const WARP_END = 1500;

function Warp() {
  return (
    <div className="ib-warp" role="presentation">
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={i % 2 ? "ib-band ib-band-r" : "ib-band"} style={{ "--i": i } as CSSProperties} />
      ))}
      <div className="ib-warp-card" aria-hidden="true">
        <span className="ib-warp-tag">Incoming</span>
        <b>Intern Decode</b>
        <ol className="ib-warp-pips">
          {STATEMENTS.map((s, i) => (
            <li key={s.text} style={{ "--i": i } as CSSProperties} />
          ))}
        </ol>
        <span className="ib-warp-sub">{STATEMENTS.length} scenarios · 1 min</span>
      </div>
      <p className="sr-only" role="status">
        Starting the quiz
      </p>
    </div>
  );
}

function readHeard() {
  try {
    return localStorage.getItem(HEARD_KEY) === "1";
  } catch {
    return false;
  }
}

// His intro. Each line moves on by itself after a beat (or on a tap); the
// last one waits for your answer.
const INTRO = [
  "At ease, cadet. Welcome to the Internship Board.",
  "Answer 10 quick questions, about 1 minute, and I'll decode what kind of intern you are.",
  "You get your own JVA intern card and a startup match. So, what'll it be?",
];

function Intro({ onStart }: { onStart: () => void }) {
  const [idx, setIdx] = useState(() => (readHeard() ? INTRO.length - 1 : 0));
  const line = INTRO[idx];
  const last = idx === INTRO.length - 1;
  const { n, typing, finish } = useTypewriter(line);

  // a pause to read, then his next line
  useEffect(() => {
    if (typing || last) return;
    const id = setTimeout(() => setIdx((i) => i + 1), 1300 + line.length * 18);
    return () => clearTimeout(id);
  }, [typing, last, line]);

  useEffect(() => {
    if (!last) return;
    try {
      localStorage.setItem(HEARD_KEY, "1");
    } catch {
      // private mode: he gives the whole intro again next time
    }
  }, [last]);

  const advance = () => {
    if (typing) finish();
    else if (!last) setIdx(idx + 1);
  };

  return (
    <main className="ib-stage">
      <div className="ib-talk" onClick={advance}>
        <GeneralPortrait mouthOpen={mouthOpenAt(line, n)} />
        <Box who="general">
          <Said line={line} n={n} />
          {!typing && !last && <More />}
          {last && (
            <div className={`ib-choices ${typing ? "ib-choices-wait" : ""}`}>
              <ul className="ib-types" aria-label="The 7 intern types">
                {ARCHETYPE_IDS.map((id) => (
                  <li key={id} className="it-notch" style={color(ARCHETYPES[id].color)} title={ARCHETYPES[id].name}>
                    <TypeIcon id={id} scale={2} />
                    <span className="sr-only">{ARCHETYPES[id].name}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="ib-btn ib-btn-gold"
                onClick={(e) => {
                  e.stopPropagation();
                  onStart();
                }}
              >
                <Icon name="play" />
                Decode my type
              </button>
              <BoardLink className="ib-btn ib-btn-ghost">
                Skip to the Internship Board
                <Icon name="out" />
              </BoardLink>
            </div>
          )}
        </Box>
      </div>
    </main>
  );
}

function Quiz({
  step,
  picked,
  onChoose,
  onBack,
}: {
  step: number;
  picked: number | null;
  onChoose: (value: number) => void;
  onBack: () => void;
}) {
  const statement = STATEMENTS[step];
  const { n, finish } = useTypewriter(statement.text, true);
  const general = useRef<PortraitHandle>(null);

  // he nods at each answer
  useEffect(() => {
    if (picked !== null) general.current?.nod();
  }, [picked]);

  return (
    <main className="ib-stage ib-stage-quiz">
      <div className="ib-talk" onClick={finish}>
        <GeneralPortrait ref={general} mouthOpen={mouthOpenAt(statement.text, n)} />
        <Box who="general">
          <div className="ib-count">
            <p aria-live="polite">
              Scenario {step + 1} / {STATEMENTS.length}
            </p>
            <ol className="ib-pips" aria-hidden="true">
              {STATEMENTS.map((s, i) => (
                <li key={s.text} className={i < step ? "on" : i === step ? "now" : undefined} />
              ))}
            </ol>
          </div>
          <Said line={statement.text} n={n} id="it-statement" />
        </Box>
      </div>

      <Box who="you" className="ib-answer">
        <button type="button" className="ib-back" onClick={onBack}>
          <Icon name="back" />
          Back
        </button>
        <div role="group" aria-labelledby="it-statement">
          <div className="it-scale">
            {SCALE.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-label={o.label}
                aria-pressed={picked === o.value}
                className={`it-dot it-dot-${o.side}`}
                style={{ "--s": `${o.size}px` } as CSSProperties}
                onClick={() => onChoose(o.value)}
              >
                <span className="it-notch" />
              </button>
            ))}
          </div>
          <div className="it-scale-labels" aria-hidden="true">
            <span>Agree</span>
            <span>Disagree</span>
          </div>
        </div>
      </Box>
    </main>
  );
}

const HANDING = "Decoded! Here's your intern card, cadet.";

const BACK = "Welcome back, cadet. Your card's right there.";

// fresh: the quiz was just finished, so he hands the iPad over. Coming back
// later, the iPad is already yours: no hand-over. Either way, once the iPad is
// yours and he has said his line, he and his box fade away and the iPad
// (shown smaller under his box until then) scales up, as if brought closer.
const LEAVE_AFTER = 1400;

function Result({ type, fresh, onRetake }: { type: Archetype; fresh: boolean; onRetake: () => void }) {
  const line = fresh ? HANDING : BACK;
  const { n, typing, finish } = useTypewriter(line);
  const general = useRef<PortraitHandle>(null);
  const [held, setHeld] = useState(false);
  const [gone, setGone] = useState(false);
  const onHeld = useCallback(() => setHeld(true), []);
  const mainRef = useRef<HTMLElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!held || typing || gone) return;
    const id = window.setTimeout(() => setGone(true), LEAVE_AFTER);
    return () => window.clearTimeout(id);
  }, [held, typing, gone]);

  // While he is there, the full-size iPad is shown smaller so it stands just
  // under his box, bottom edge in place; when he leaves it scales back up.
  useLayoutEffect(() => {
    const main = mainRef.current,
      slot = slotRef.current,
      pad = main?.querySelector<HTMLElement>(".ib-pad");
    if (!main || !slot || !pad) return;
    const near = () => {
      const h = pad.offsetHeight; // its full size, before the scale
      const n = gone || !h ? 1 : Math.min(1, Math.max(0.4, (h - slot.offsetHeight - 14) / h));
      main.style.setProperty("--near", n.toFixed(4));
      main.style.setProperty("--near-y", `${((h * (1 - n)) / 2).toFixed(1)}px`);
    };
    near();
    const ro = new ResizeObserver(near);
    ro.observe(pad);
    ro.observe(slot);
    return () => ro.disconnect();
  }, [gone]);

  return (
    <main ref={mainRef} className="ib-result">
      <div ref={slotRef} className={`ib-talk-slot ${gone ? "ib-talk-gone" : ""}`} aria-hidden={gone || undefined}>
        <div className="ib-talk ib-talk-small" onClick={finish}>
          <GeneralPortrait ref={general} mouthOpen={mouthOpenAt(line, n)} />
          <Box who="general">
            <Said line={line} n={n} />
          </Box>
        </div>
      </div>

      <p className="sr-only">Your result</p>
      <Tablet type={type} general={general} handOver={!typing} held={!fresh} onHeld={onHeld} onRetake={onRetake} />
    </main>
  );
}
