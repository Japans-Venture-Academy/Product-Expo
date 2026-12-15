"use client";

import { useRef, useState, type CSSProperties } from "react";

import type { Archetype } from "@/content/interntype";
import { Hand } from "@/components/register/sprites";

import { Digits } from "./General";
import { Icon, TypeIcon } from "./sprites";

// Your JVA intern card, on the middle page of the iPad the General hands you
// (Tablet.tsx). Tapping it brings in the astronaut's hand from the right edge
// of the screen (the sign-up clipboard's hand): it takes the bottom corner,
// lifts it up and over (the card turns about its middle) and slides back out.
// The hand is pinned to the screen (position: fixed), so the iPad's edges
// don't cut it off. "Tap to flip" is printed on both faces, so it turns with
// the card. Both faces sit in one grid cell, so the card is as tall as the
// taller face. Styles: the it- classes in globals.css.

const PERSPECTIVE = 1200; // px, the same as .it-card's perspective
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeOut = (k: number) => 1 - (1 - k) ** 3;

export function InternCard({
  type,
  ready,
}: {
  type: Archetype;
  /** the iPad is in your hands: the hand may come in (before that, a flip just snaps) */
  ready: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const [touched, setTouched] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const angle = useRef(0); // degrees the card has turned so far (always forwards)
  const raf = useRef(0);

  // The flip: the hand comes in, turns the card about its middle by lifting
  // the bottom edge up and over, and leaves.
  const turn = () => {
    const inner = innerRef.current,
      card = cardRef.current,
      hand = handRef.current;
    cancelAnimationFrame(raf.current);
    const a0 = angle.current;
    const a1 = Math.round(a0 / 180) * 180 + 180;
    angle.current = a1;
    if (!inner || !card || !hand || reduced() || !ready) {
      if (inner) inner.style.transform = `rotateX(${a1}deg)`;
      return;
    }
    // its size on screen (on the iPad it can be scaled down to fit)
    const box = card.getBoundingClientRect();
    const W = box.width,
      H = box.height;
    const hw = hand.offsetWidth,
      hh = hand.offsetHeight;
    const gripX = W - hw * 0.6; // fingers and palm over the card's right edge, cuff off screen
    const outX = W + 40;
    const IN = 230,
      TURN = 720,
      OUT = 260;
    // where the edge being lifted is on screen, `p` degrees into the turn
    const edgeY = (p: number) => {
      const r = (p * Math.PI) / 180;
      const y = (Math.cos(r) * H) / 2;
      const z = (Math.sin(r) * H) / 2;
      return H / 2 + (y * PERSPECTIVE) / (PERSPECTIVE - z);
    };
    // x, y are in the card's own coordinates; the hand is fixed to the screen
    const place = (x: number, y: number) => {
      const r = card.getBoundingClientRect();
      hand.style.transform = `translate(${r.left + x}px, ${r.top + y - hh * 0.5}px)`;
    };
    hand.style.opacity = "1";
    const t0 = performance.now();
    const step = (now: number) => {
      const t = now - t0;
      if (t < IN) {
        const k = easeOut(t / IN);
        place(outX + (gripX - outX) * k, edgeY(0) - 10);
      } else if (t < IN + TURN) {
        const k = easeInOut((t - IN) / TURN);
        inner.style.transform = `rotateX(${a0 + 180 * k}deg)`;
        place(gripX, edgeY(180 * k) - 10);
      } else if (t < IN + TURN + OUT) {
        inner.style.transform = `rotateX(${a1}deg)`;
        const k = easeOut((t - IN - TURN) / OUT);
        place(gripX + (outX - gripX) * k, edgeY(180) - 10);
      } else {
        hand.style.opacity = "0";
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };

  const flip = () => {
    setFlipped((f) => !f);
    setTouched(true);
    turn();
  };

  return (
    <div className="it-card-wrap" style={{ "--c": type.color } as CSSProperties}>
      {/* Tap anywhere on the card to flip it; the corner button does the same for keyboards and screen readers. */}
      <div
        ref={cardRef}
        className={`it-card ${touched || !ready ? "" : "it-card-peek"} ${flipped ? "it-card-flipped" : ""}`}
        onClick={flip}
      >
        <div ref={innerRef} className="it-card-inner">
          <section className="it-face it-face-front" aria-label="Your intern card">
            <Bezel />
            <div className="it-screen">
              <div className="it-emoji it-notch" aria-hidden="true">
                <TypeIcon id={type.id} scale={5} />
              </div>
              <p className="it-code it-code-type">{type.code}</p>
              <h2 className="it-name">{type.name}</h2>
              <p className="it-tagline">
                <Digits text={type.tagline} />
              </p>
              <div className="it-stats">
                <div>
                  <p className="it-label">Best startup fit</p>
                  <p className="it-stat">{type.fits.join(" · ")}</p>
                </div>
                <div>
                  <p className="it-label">Superpower</p>
                  <p className="it-stat">{type.superpower}</p>
                </div>
              </div>
            </div>
            <div className="it-foot">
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
                <Icon name="flip" />
              </button>
            </div>
          </section>

          <section className="it-face it-face-back" aria-label="Strengths, blind spots and your match">
            <Bezel />
            <div className="it-screen">
              <p className="it-code it-code-type">Strengths &amp; blind spots</p>
              <h3 className="it-h3">
                <Icon name="star" /> Strengths
              </h3>
              <ul className="it-list">
                {type.strengths.map((s) => (
                  <li key={s}>
                    <Digits text={s} />
                  </li>
                ))}
              </ul>
              <h3 className="it-h3">
                <Icon name="bolt" /> Blind spots
              </h3>
              <ul className="it-list">
                {type.blindSpots.map((s) => (
                  <li key={s}>
                    <Digits text={s} />
                  </li>
                ))}
              </ul>
              <div className="it-match it-notch">
                <p className="it-label">
                  <Icon name="target" /> Top internship match
                </p>
                <p className="it-match-name">{type.match.company}</p>
                <p className="it-label">{type.match.industry}</p>
                <p className="it-match-desc">
                  <Digits text={type.match.description} />
                </p>
                <p className="it-match-role">{type.match.role}</p>
              </div>
            </div>
            {/* the same label, printed on this side too (tapping anywhere on the card flips it) */}
            <div className="it-foot" aria-hidden="true">
              <span className="it-flip-btn">
                Tap to flip
                <Icon name="flip" />
              </span>
            </div>
          </section>
        </div>
      </div>
      <div ref={handRef} className="it-hand" aria-hidden="true">
        <Hand />
      </div>
    </div>
  );
}

/** The top of the handheld: the JVA logo, its name and a power light. */
function Bezel() {
  return (
    <div className="it-bezel" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jva-logo-white.png" alt="" width={22} height={18} />
      <span>JVA Intern Card</span>
      <i className="it-led" />
    </div>
  );
}
