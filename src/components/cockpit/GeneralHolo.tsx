"use client";

import { useEffect, useRef, useState } from "react";

import { FACE_H, FACE_W, drawFace, mouthOpenAt } from "@/components/launchpad/generalFace";
import { FAREWELL_LINES, FAREWELL_LINKS } from "@/content/farewell";

// The General's farewell (2026-12-15), at the end of the evening only: once
// the rocket has lifted off, he calls in on the Dashboard's screen as a
// hologram, like the Command Center officer on the Pitch room's feed. His
// lines type out one after another (his mouth moving), then the links light up.
// Styles: the ck-holo classes in globals.css.
export function GeneralHolo() {
  const faceRef = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState(0); // letters typed so far, over all lines
  const total = FAREWELL_LINES.reduce((sum, l) => sum + l.length, 0);
  const done = n >= total;

  // which line is typing, and how far into it
  let left = n,
    lineIdx = 0;
  while (lineIdx < FAREWELL_LINES.length - 1 && left >= FAREWELL_LINES[lineIdx].length) {
    left -= FAREWELL_LINES[lineIdx].length;
    lineIdx++;
  }
  const line = FAREWELL_LINES[lineIdx];
  const mouthOpen = !done && mouthOpenAt(line, left);

  useEffect(() => {
    if (done) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = left > 0 ? line[left - 1] : "";
    // a beat before he starts and between lines, a short pause after punctuation
    const wait = n === 0 ? 900 : left === 0 ? 500 : ".!?,:".includes(prev) ? 180 : 32;
    const id = setTimeout(() => setN(reduce ? total : n + 1), wait);
    return () => clearTimeout(id);
  }, [n, done, left, line, total]);

  useEffect(() => drawFace(faceRef.current, mouthOpen), [mouthOpen]);

  return (
    <section className="ck-holo" aria-label="Transmission from General Rockie J">
      <p className="ck-holo-top">
        <span className="ck-holo-rec" aria-hidden="true" />
        Incoming transmission
        <span className="ck-holo-dim">· General Rockie J</span>
      </p>
      <div className="ck-holo-body">
        <div className="ck-holo-face" aria-hidden="true">
          <canvas ref={faceRef} width={FACE_W} height={FACE_H} />
          <i className="ck-holo-beam" />
        </div>
        <div className="ck-holo-lines">
          {/* the whole message for screen readers at once; the typing is visual only */}
          <p className="sr-only">{FAREWELL_LINES.join(" ")}</p>
          {FAREWELL_LINES.map((l, i) => {
            const shown = i < lineIdx || done ? l.length : i === lineIdx ? left : 0;
            if (shown === 0 && i > lineIdx) return null;
            return (
              <p key={l} className="ck-holo-line" aria-hidden="true">
                {l.slice(0, shown)}
                {i === lineIdx && !done && <span className="ck-cursor" />}
              </p>
            );
          })}
        </div>
      </div>
      <div className={`ck-holo-links${done ? " is-on" : ""}`}>
        {FAREWELL_LINKS.filter((l) => l.href).map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" tabIndex={done ? 0 : -1}>
            {l.label}
          </a>
        ))}
      </div>
    </section>
  );
}
