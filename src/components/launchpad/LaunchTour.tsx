"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import type { TourSpot } from "./scene";

// The first-visit tour (2026-12-14): the General walks a new attendee through
// the launch pad in 7 short lines while the camera pans to each part.
// Tap anywhere for the next line; Skip (or Esc) ends it.
const STEPS: { spot: TourSpot; room?: { name: string; color: string }; text: string }[] = [
  {
    spot: "general",
    text: "Welcome, recruit! Tonight you're an investor with ¥1,000,000 of play money. Five startups pitch for it.",
  },
  {
    spot: "pad",
    text: "Each part of the rocket is a room. Tap one to go in, and tap the sky to make your astronaut run faster. A red LIVE badge shows which room is open now.",
  },
  {
    spot: "quiz",
    room: { name: "Screening", color: "#c39bff" },
    text: "Guess what each startup really does. Get them right and win up to +⁠¥200,000. It closes when the pitches start.",
  },
  {
    spot: "pitch",
    room: { name: "Pitch", color: "#ff7a92" },
    text: "During a pitch, send your questions to the founder in Pitch. After each pitch, your phone flashes red: answer 3 quick questions for bonus money.",
  },
  {
    spot: "invest",
    room: { name: "Invest", color: "#2ecc71" },
    text: "Split all your money between the startups, then sign with your finger. The startup that raises the most wins the Audience Award.",
  },
  {
    spot: "badge-timeline",
    room: { name: "Dashboard · Timeline", color: "#8fd0ff" },
    text: "Your Dashboard has your stamps, people to meet and your results at the end. Lost? Timeline shows what's happening now.",
  },
  {
    spot: "general",
    room: { name: "Internship Board", color: "#ffd84a" },
    text: "Tap me for a 1-minute intern quiz. Dismissed!",
  },
];

/** Kept per phone: the tour has been seen (finished or skipped). */
export const TOUR_KEY = "jva:tour-done";

export function LaunchTour({
  onLook,
  onDone,
}: {
  onLook: (spot: TourSpot) => void;
  onDone: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [n, setN] = useState(0); // letters shown so far
  const step = STEPS[idx];
  const line = step.text;
  const typing = n < line.length;
  const last = idx === STEPS.length - 1;
  const boxRef = useRef<HTMLDivElement>(null);

  // the camera moves as each line starts
  useEffect(() => onLook(step.spot), [step.spot, onLook]);
  useEffect(() => boxRef.current?.focus(), []);

  // typewriter, a little quicker than his Internship talk
  useEffect(() => {
    if (!typing) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = n > 0 ? line[n - 1] : "";
    const wait = n === 0 ? 350 : ".!?:".includes(prev) ? 140 : 18;
    const id = setTimeout(() => setN(reduce ? line.length : n + 1), wait);
    return () => clearTimeout(id);
  }, [n, typing, line]);

  const advance = () => {
    if (typing) setN(line.length);
    else if (last) onDone();
    else {
      setIdx(idx + 1);
      setN(0);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") onDone();
    else if ((e.key === "Enter" || e.key === " ") && e.target === boxRef.current) {
      e.preventDefault();
      advance();
    }
  };

  return (
    <div
      className="lp-tour"
      role="dialog"
      aria-modal="true"
      aria-label="Launch pad tour"
      onClick={advance}
      onKeyDown={onKey}
    >
      <div ref={boxRef} className="lp-talk-box lp-tour-box" tabIndex={-1}>
        <span className="lp-talk-name">General Rockie J</span>
        <button
          type="button"
          className="lp-tour-skip"
          onClick={(e) => {
            e.stopPropagation();
            onDone();
          }}
        >
          Skip
        </button>
        {step.room && (
          <span className="lp-tour-room" style={{ color: step.room.color }}>
            {step.room.name}
          </span>
        )}
        <p className="sr-only" aria-live="polite">
          {line}
        </p>
        <p className="lp-talk-text lp-tour-text" aria-hidden="true">
          {line.slice(0, n)}
          <span>{line.slice(n)}</span>
        </p>
        <div className="lp-tour-foot">
          <span className="lp-tour-count">
            {idx + 1} / {STEPS.length}
          </span>
          {!typing && !last && <i className="lp-talk-more lp-tour-more" aria-hidden="true" />}
          {!typing && last && (
            <button
              type="button"
              className="lp-btn"
              onClick={(e) => {
                e.stopPropagation();
                onDone();
              }}
            >
              Let&apos;s go
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
