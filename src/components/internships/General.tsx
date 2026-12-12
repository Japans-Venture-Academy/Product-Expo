"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";

import { drawFace, FACE_H, FACE_W } from "@/components/launchpad/generalFace";

// The General on the Internship Board (/internships): the talk from the launch
// pad carries on here, so the whole page is a conversation with him. His
// portrait stands on an RPG dialogue box (the launch pad's lp-talk look), his
// lines type out letter by letter and his mouth flaps while they do.
// Styles are the ib- classes in globals.css.

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Types `line` out a few letters at a time, with a short pause after punctuation.
 *  A new line starts again from nothing. `finish` shows the rest at once.
 *  `fast` (the quiz): 3 letters every 12 ms, so a question is out in about half a second. */
export function useTypewriter(line: string, fast = false) {
  const [state, setState] = useState({ line, n: 0 });
  const n = state.line === line ? state.n : 0;
  const typing = n < line.length;
  useEffect(() => {
    if (!typing) return;
    const prev = n > 0 ? line[n - 1] : "";
    const wait = n === 0 ? (fast ? 60 : 220) : ".!?,:".includes(prev) ? (fast ? 40 : 170) : fast ? 12 : 28;
    const next = reduced() ? line.length : Math.min(line.length, n + (fast ? 3 : 1));
    const id = setTimeout(() => setState({ line, n: next }), wait);
    return () => clearTimeout(id);
  }, [n, typing, line, fast]);
  return { n, typing, finish: () => setState({ line, n: line.length }) };
}

export type PortraitHandle = { el: HTMLCanvasElement | null; nod: () => void };

/** His face, 24 × 26 art pixels on a canvas scaled up by CSS. He blinks now and then. */
export const GeneralPortrait = forwardRef<PortraitHandle, { mouthOpen: boolean; className?: string }>(function GeneralPortrait(
  { mouthOpen, className = "" },
  ref,
) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [blink, setBlink] = useState(false);

  useImperativeHandle(ref, () => ({
    get el() {
      return cvRef.current;
    },
    // a quick nod: "noted"
    nod() {
      if (reduced()) return;
      cvRef.current?.animate([{ translate: "0 0" }, { translate: "0 7px" }, { translate: "0 0" }], { duration: 260, easing: "steps(4, end)" });
    },
  }));

  useEffect(() => drawFace(cvRef.current, mouthOpen, blink), [mouthOpen, blink]);

  useEffect(() => {
    if (reduced()) return;
    let t = 0;
    const next = () => {
      t = window.setTimeout(
        () => {
          setBlink(true);
          t = window.setTimeout(() => {
            setBlink(false);
            next();
          }, 140);
        },
        2200 + Math.random() * 2600,
      );
    };
    next();
    return () => clearTimeout(t);
  }, []);

  return (
    <canvas
      ref={cvRef}
      className={`ib-face ${mouthOpen ? "ib-face-up" : ""} ${className}`}
      width={FACE_W}
      height={FACE_H}
      aria-hidden="true"
    />
  );
});

/** What he is saying: the letters still to come keep their space, so the box never jumps. */
export function Said({ line, n, id }: { line: string; n: number; id?: string }) {
  return (
    <>
      <p id={id} className="sr-only" aria-live="polite">
        {line}
      </p>
      <p className="ib-say" aria-hidden="true">
        {line.slice(0, n)}
        <span>{line.slice(n)}</span>
      </p>
    </>
  );
}

/** The dialogue box: his (green name tag) or yours (blue). */
export function Box({
  who,
  tag,
  children,
  className = "",
  onClick,
}: {
  who: "general" | "you";
  tag?: ReactNode;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div className={`ib-box ib-box-${who} ${className}`} onClick={onClick}>
      <span className={`ib-tag ib-tag-${who}`}>{tag ?? (who === "general" ? "General" : "You")}</span>
      {children}
    </div>
  );
}

/** Text with its numbers set in Silkscreen: Pixelify's 5 reads as an S and its B as an 8. */
export function Digits({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\d+)/).map((part, i) =>
        i % 2 ? (
          <span key={i} className="ib-num">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** The blinking arrow: tap for his next line. */
export function More() {
  return <i className="ib-more" aria-hidden="true" />;
}
