"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { drawFace, mouthOpenAt } from "./generalFace";

// What the General says, one line per tap. The last line gets the two buttons.
const LINES = [
  "Cadet! Hold it right there.",
  "You walked straight past the Internship Board!",
  "Our startups are hiring interns. Real jobs, real missions.",
  "Take my 1-minute quiz and I'll tell you what kind of intern you are.",
  "So, ready to report for duty?",
];

// Kept per phone: they've reached his last line once ("jva:general-talked" is set
// as soon as the talk opens, so it can't tell us that).
const HEARD_KEY = "jva:general-heard";
function readHeard(): boolean {
  try {
    return localStorage.getItem(HEARD_KEY) === "1";
  } catch {
    return false;
  }
}
function saveHeard() {
  try {
    localStorage.setItem(HEARD_KEY, "1");
  } catch {
    // private mode etc.: he just repeats himself
  }
}

/** The RPG-style talk with the General over the darkened launch pad.
 *  Tap to type out / skip to the next line; the last line asks to open the board. */
export function GeneralTalk({ onDone }: { onDone: (open: boolean) => void }) {
  // once this phone has heard him out, he skips straight to his question
  const [idx, setIdx] = useState(() => (readHeard() ? LINES.length - 1 : 0));
  const [n, setN] = useState(0); // letters shown so far
  const line = LINES[idx];
  const typing = n < line.length;
  const last = idx === LINES.length - 1;
  // his mouth flaps every two letters while the line types out
  const mouthOpen = mouthOpenAt(line, n);
  const faceRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // typewriter: one letter at a time, a short pause after punctuation
  useEffect(() => {
    if (!typing) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = n > 0 ? line[n - 1] : "";
    const wait = n === 0 ? 250 : ".!?,".includes(prev) ? 180 : 30;
    const id = setTimeout(() => setN(reduce ? line.length : n + 1), wait);
    return () => clearTimeout(id);
  }, [n, typing, line]);

  useEffect(() => drawFace(faceRef.current, mouthOpen), [mouthOpen]);
  useEffect(() => boxRef.current?.focus(), []);
  useEffect(() => {
    if (last) saveHeard();
  }, [last]);

  const advance = () => {
    if (typing) setN(line.length);
    else if (!last) {
      setIdx(idx + 1);
      setN(0);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") onDone(false);
    else if ((e.key === "Enter" || e.key === " ") && e.target === boxRef.current) {
      e.preventDefault();
      advance();
    }
  };

  return (
    <div className="lp-talk" role="dialog" aria-modal="true" aria-label="General Rockie J" onClick={advance} onKeyDown={onKey}>
      <div ref={boxRef} className="lp-talk-box" tabIndex={-1}>
        <canvas ref={faceRef} className={`lp-talk-face ${mouthOpen ? "lp-talk-face-up" : ""}`} width={24} height={26} aria-hidden="true" />
        <span className="lp-talk-name">General Rockie J</span>
        <p className="sr-only" aria-live="polite">
          {line}
        </p>
        <p className="lp-talk-text" aria-hidden="true">
          {line.slice(0, n)}
          <span>{line.slice(n)}</span>
        </p>
        {!typing && !last && <i className="lp-talk-more" aria-hidden="true" />}
        {!typing && last && (
          <div className="lp-talk-btns">
            <button
              type="button"
              className="lp-btn"
              onClick={(e) => {
                e.stopPropagation();
                onDone(true);
              }}
            >
              Show me the board
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-ghost"
              onClick={(e) => {
                e.stopPropagation();
                onDone(false);
              }}
            >
              Maybe later
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
