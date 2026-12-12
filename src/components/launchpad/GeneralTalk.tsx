"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

// What the General says, one line per tap. The last line gets the two buttons.
const LINES = [
  "Cadet! Hold it right there.",
  "You walked straight past the Internship Board!",
  "Our startups are hiring interns. Real jobs, real missions.",
  "Take my 1-minute quiz and I'll tell you what kind of intern you are.",
  "So, ready to report for duty?",
];

// His portrait, 24 × 26 pixels, drawn on a small canvas and scaled up by CSS:
// a huge square head under a small cap, an angry brow, a thick veiny neck,
// traps up to his ears and bare shoulders either side of a green tank top.
// K outline, c/h/C cap, V brim, y/Y gold, v veins, s/S/T skin and muscle shading, n brows and shut eye,
// w/e open eye, x scar, b/B beard, m mouth, t teeth, u/U tank top, r medal ribbon.
const FACE = [
  "........KKKKKKKK........",
  "......KKcchhhhccKK......",
  ".....KcccccyycccccK.....",
  "....KcccccyYYycccccK....",
  "....KCCCCCCyyCCCCCCK....",
  "..KVVVVVVVVVVVVVVVVVVK..",
  "..KSvSSSSSSSSSSSSSSvSK..",
  "..KsvsnnnnnSSnnxnnsvsK..",
  "..KsvsswesnssnnxnssvsK..",
  "..KsssSssssSTsxssSsssK..",
  "..KbbssSsssTTsxsSssbbK..",
  "..KbbbsBbbbbbbbbBsbbbK..",
  "..KbbbbbBmmmmmmBbbbbbK..",
  "..KbbbbbbbbbbbbbbbbbbK..",
  "..KbbbBbbbbbbbbbbBbbbK..",
  "...KbbbbbbBbbBbbbbbbK...",
  "..KsvKbbbbbbbbbbbbKvsK..",
  ".KSsvsKbbbbbbbbbbKsvsSK.",
  "KSssvssKBbbbbbbBKssvssSK",
  "KSssuuuuKBbbbbBKuuuussSK",
  "KSsvuuuuuuKBBKuuuuuuvsSK",
  "KSssuuuuuuuUUuuuuuuussSK",
  "KSssurryuuuUUuuuyuuussSK",
  "KSssuUUUUUuUUuUUUUUussSK",
  "KSssuuuuuuuUUuuuuuuussSK",
  "KSssuuuuuuuUUuuuuuuussSK",
];
// talking: he grits his teeth, then the mouth opens below them
const MOUTH_ROW = 12;
const MOUTH_OPEN = ["..KbbbbbBttttttBbbbbbK..", "..KbbbbbBmmmmmmBbbbbbK.."];

const FACE_COL: Record<string, string> = {
  K: "#16161d",
  c: "#2f5528",
  h: "#4f8a3f",
  V: "#0d0b18",
  C: "#1f3f1c",
  y: "#ffd84a",
  Y: "#b8860b",
  s: "#e8b48a",
  S: "#c48a63",
  T: "#a8704c",
  n: "#4a2a12",
  w: "#ffffff",
  e: "#16161d",
  x: "#d9474a",
  b: "#7a4a24",
  B: "#4f2c12",
  m: "#2a0f08",
  t: "#f4efe6",
  u: "#4a7a3d",
  U: "#2f5528",
  r: "#e91d1d",
};

function drawFace(cv: HTMLCanvasElement | null, mouthOpen: boolean) {
  const c = cv?.getContext("2d");
  if (!c) return;
  c.clearRect(0, 0, 24, 26);
  FACE.forEach((rowStr, y) => {
    const row = mouthOpen && y >= MOUTH_ROW && y < MOUTH_ROW + 2 ? MOUTH_OPEN[y - MOUTH_ROW] : rowStr;
    for (let x = 0; x < row.length; x++) {
      // his veins pulse redder while he shouts
      const ch = row[x];
      const col = ch === "v" ? (mouthOpen ? "#b23a2c" : "#9c4a3a") : FACE_COL[ch];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(x, y, 1, 1);
    }
  });
}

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
  const mouthOpen = typing && n > 0 && line[n - 1] !== " " && Math.floor(n / 2) % 2 === 0;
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
    <div className="lp-talk" role="dialog" aria-modal="true" aria-label="The General" onClick={advance} onKeyDown={onKey}>
      <div ref={boxRef} className="lp-talk-box" tabIndex={-1}>
        <canvas ref={faceRef} className={`lp-talk-face ${mouthOpen ? "lp-talk-face-up" : ""}`} width={24} height={26} aria-hidden="true" />
        <span className="lp-talk-name">General</span>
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
