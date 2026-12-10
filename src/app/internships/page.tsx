"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

import { buttonClass, Card, faintClass, linkClass, Loading, mutedClass, Page, secondaryButtonClass } from "@/components/ui";
import { INTERNSHIPS } from "@/content/internships";
import { ARCHETYPE_IDS, ARCHETYPES, INTERNSHIP_BOARD_URL, STATEMENTS, type Archetype, type ArchetypeId } from "@/content/interntype";
import { isArchetypeId, scoreInternType } from "@/lib/interntype";
import { useStoredValue, writeStored } from "@/lib/storage";

// Internship Board: a 1-minute intern-type quiz ("Intern Decode") that ends in
// a flip card and a link to the JVA Internship Board. Runs only in the browser:
// no server action, nothing is sent anywhere. The result is remembered on this
// phone so coming back shows the card again.

const RESULT_KEY = "jva:intern-type";
const TITLE = "Internship Board";
const LEAD = "Decode your intern type, then find your internship.";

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

function BoardLink({ className, children }: { className: string; children: ReactNode }) {
  return (
    <a href={INTERNSHIP_BOARD_URL} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export default function InternshipsPage() {
  const saved = useStoredValue(RESULT_KEY);
  // Kept in state too, so the result still shows when storage is blocked.
  const [finished, setFinished] = useState<ArchetypeId | null>(null);
  const [quizzing, setQuizzing] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);

  if (saved === undefined) {
    return (
      <Page title={TITLE} lead={LEAD}>
        <Loading />
      </Page>
    );
  }

  const resultId = finished ?? (isArchetypeId(saved) ? saved : null);

  const start = () => {
    writeStored(RESULT_KEY, null);
    setFinished(null);
    setAnswers([]);
    setPicked(null);
    setQuizzing(true);
    window.scrollTo({ top: 0 });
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
    <Page title={TITLE} lead={LEAD}>
      {resultId && !quizzing ? (
        <Result type={ARCHETYPES[resultId]} onRetake={start} />
      ) : quizzing ? (
        <Quiz step={answers.length} picked={picked} onChoose={choose} onBack={back} />
      ) : (
        <Intro onStart={start} />
      )}
    </Page>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <>
      <Card>
        <p className="eyebrow">Intern Decode · about 1 minute</p>
        <h2 className="mt-2 text-2xl leading-tight">What kind of intern are you?</h2>
        <p className={`mt-2 text-[15px] leading-relaxed ${mutedClass}`}>
          10 quick statements about how you work. Tap how much you agree. You get your own JVA intern card, a startup match and a
          shortcut to the JVA Internship Board.
        </p>
        <ul className="it-types mt-4" aria-label="The 7 intern types">
          {ARCHETYPE_IDS.map((id) => (
            <li key={id} className="it-notch" style={color(ARCHETYPES[id].color)} title={ARCHETYPES[id].name}>
              <span aria-hidden="true">{ARCHETYPES[id].emoji}</span>
              <span className="sr-only">{ARCHETYPES[id].name}</span>
            </li>
          ))}
        </ul>
        <button type="button" className={`${buttonClass} mt-5`} onClick={onStart}>
          Decode my type
        </button>
      </Card>
      <p className="mt-2 text-center text-sm">
        <BoardLink className={linkClass}>Skip to the Internship Board ↗</BoardLink>
      </p>
    </>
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
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <button type="button" className={secondaryButtonClass} onClick={onBack}>
          ‹ Back
        </button>
        <p className="eyebrow" aria-live="polite">
          Scenario {step + 1} / {STATEMENTS.length}
        </p>
      </div>
      <ol className="it-progress mb-4" aria-hidden="true">
        {STATEMENTS.map((s, i) => (
          <li key={s.text} className={i < step ? "on" : i === step ? "now" : undefined} />
        ))}
      </ol>
      <Card key={step}>
        <div role="group" aria-labelledby="it-statement">
          <p id="it-statement" className="text-[19px] font-bold leading-snug">
            {statement.text}
          </p>
          <div className="it-scale mt-6">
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
          <div className="it-scale-labels mt-1" aria-hidden="true">
            <span>Agree</span>
            <span>Disagree</span>
          </div>
        </div>
      </Card>
    </>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .filter((w) => /^[A-Z]/.test(w))
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
}

function Result({ type, onRetake }: { type: Archetype; onRetake: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const [touched, setTouched] = useState(false);
  const flip = () => {
    setFlipped((f) => !f);
    setTouched(true);
  };

  const booths = INTERNSHIPS.filter((i) => i.booth);
  const boothNames = new Intl.ListFormat("en", { style: "long", type: "conjunction" }).format(booths.map((i) => i.company));

  return (
    <>
      <p className="eyebrow mb-2">Your result</p>
      {/* Tap anywhere on the card to flip it; the corner button does the same for keyboards and screen readers. */}
      <div
        className={`it-card rise ${touched ? "" : "it-card-peek"} ${flipped ? "it-card-flipped" : ""}`}
        style={color(type.color)}
        onClick={flip}
      >
        <div className="it-card-inner">
          <section className="it-face it-face-front" aria-label="Your intern card">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/jva-logo-white.png" alt="" width={22} height={18} />
              <p className="eyebrow">JVA Intern Card</p>
            </div>
            <div className="it-emoji it-notch mt-4" aria-hidden="true">
              {type.emoji}
            </div>
            <p className="it-code mt-4">{type.code}</p>
            <h2 className="it-name">{type.name}</h2>
            <p className="it-tagline mt-2 text-[15px] leading-relaxed text-white/75">{type.tagline}</p>
            <div className="it-stats">
              <div>
                <p className="it-label">Best startup fit</p>
                <p className="mt-1 text-sm font-medium">{type.fits.join(" · ")}</p>
              </div>
              <div>
                <p className="it-label">Superpower</p>
                <p className="mt-1 text-sm font-medium">{type.superpower}</p>
              </div>
            </div>
          </section>

          <section className="it-face it-face-back" aria-label="Strengths, blind spots and your match">
            <p className="it-code">Strengths &amp; blind spots</p>
            <h3 className="mt-3 text-base">✦ Strengths</h3>
            <ul className="it-list">
              {type.strengths.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <h3 className="mt-3 text-base">⚡ Blind spots</h3>
            <ul className="it-list">
              {type.blindSpots.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <div className="it-match it-notch mt-4">
              <p className="it-label">🎯 Top internship match</p>
              <p className="it-match-name mt-1.5">{type.match.company}</p>
              <p className="it-label mt-0.5">{type.match.industry}</p>
              <p className="mt-1.5 text-[13px] leading-snug text-white/80">{type.match.description}</p>
              <p className="it-match-role mt-2 text-[13px] font-bold">{type.match.role}</p>
            </div>
          </section>
        </div>
        <button
          type="button"
          className="it-flip-btn"
          aria-pressed={flipped}
          onClick={(e) => {
            e.stopPropagation();
            flip();
          }}
        >
          Tap to flip
          <svg aria-hidden="true" viewBox="0 0 10 10" width="10" height="10" shapeRendering="crispEdges" fill="currentColor">
            <path d="M2 0h5v2H2zM7 2h2v2h1v2H7V4H6V2zM0 2h2v5H0zM2 7h5v2H2zM8 6h2v1H8z" />
          </svg>
        </button>
      </div>

      <Card live>
        <p className="eyebrow">Next step</p>
        <h2 className="mt-2 text-2xl leading-tight">Find your internship here!</h2>
        <p className={`mt-2 text-[15px] leading-relaxed ${mutedClass}`}>
          Open internships at startups in Japan, all in one place. Your type is a good place to start looking.
        </p>
        <BoardLink className={`${buttonClass} mt-4`}>Browse internships ↗</BoardLink>
        <p className={`mt-2 text-center text-xs ${faintClass}`}>jvainternshipboard.com · opens in a new tab</p>
        {booths.length > 0 && (
          <p className="mt-3 border-t border-white/10 pt-3 text-sm text-white/75">
            <span className="font-bold text-white">Also tonight:</span> {boothNames} are hiring. {booths[0].booth}.
          </p>
        )}
      </Card>

      <section className="mb-4" aria-labelledby="it-company-title">
        <h2 id="it-company-title" className="mb-3 text-xl">
          You’re in good company
        </h2>
        <ul className="it-company">
          {type.company.map((p) => (
            <li key={p.name} style={color(type.color)}>
              <span className="it-initials it-notch" aria-hidden="true">
                {initials(p.name)}
              </span>
              <p className="text-[13px] font-bold leading-tight">{p.name}</p>
              <p className="mt-1 text-[11.5px] leading-snug text-white/60">{p.why}</p>
            </li>
          ))}
        </ul>
      </section>

      <button type="button" className={`${secondaryButtonClass} w-full py-2.5`} onClick={onRetake}>
        Retake the quiz
      </button>
    </>
  );
}
