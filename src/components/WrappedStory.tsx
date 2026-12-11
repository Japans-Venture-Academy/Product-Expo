"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// "Play your Wrapped": the Exit Day facts as full-screen stories, like a
// year-in-review. Bars at the top fill up and move on by themselves (the
// bar's CSS animation ending is the timer, so holding a finger down pauses
// it); tap the right side for next, the left side for back. Escape or ✕
// closes. With reduced motion the bars don't run: tap through instead.

export type Slide = {
  key: string;
  color: string;
  kicker: string;
  big: string;
  line: string;
  extra?: ReactNode;
  /** gold confetti: the full badge */
  party?: boolean;
};

const HOLD_MS = 280; // a press longer than this pauses, and doesn't count as a tap

export function WrappedStory({ slides, onClose, onShare }: { slides: Slide[]; onClose: () => void; onShare: () => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef(0);
  const ref = useRef<HTMLDivElement>(null);
  const last = slides.length; // the outro slide comes after the slides
  const slide = slides[index];

  const go = (to: number) => setIndex(Math.max(0, Math.min(last, to)));

  useEffect(() => {
    ref.current?.focus();
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIndex((i) => Math.min(last, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", keys);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", keys);
      document.body.style.overflow = overflow;
    };
  }, [last, onClose]);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Your Expo Wrapped"
      className={`ws ${paused ? "is-paused" : ""}`}
      style={{ "--c": slide?.color ?? "#e91d1d" } as CSSProperties}
    >
      <div className="ws-bars" aria-hidden="true">
        {[...slides, null].map((_, i) => (
          <span key={i} className={`ws-bar ${i < index ? "done" : i === index ? "now" : ""}`}>
            <i onAnimationEnd={i === index && index < last ? () => go(index + 1) : undefined} />
          </span>
        ))}
      </div>
      <button type="button" className="ws-close" aria-label="Close" onClick={onClose}>
        ✕
      </button>

      <div
        className="ws-stage"
        onPointerDown={() => {
          pressedAt.current = performance.now();
          setPaused(true);
        }}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        onClick={(e) => {
          if (performance.now() - pressedAt.current > HOLD_MS) return; // that was a hold
          const r = e.currentTarget.getBoundingClientRect();
          go(e.clientX - r.left < r.width * 0.3 ? index - 1 : index + 1);
        }}
      >
        {slide ? (
          <section key={slide.key} className={`ws-slide ${slide.party ? "is-party" : ""}`} aria-live="polite">
            {slide.party && <Confetti />}
            <p className="ws-kicker">{slide.kicker}</p>
            <p className={`ws-big ${slide.big.length > 7 ? "ws-big-sm" : ""}`}>{slide.big}</p>
            <p className="ws-line">{slide.line}</p>
            {slide.extra && <div className="ws-extra">{slide.extra}</div>}
          </section>
        ) : (
          <section key="outro" className="ws-slide ws-outro" aria-live="polite">
            <p className="ws-kicker">That&apos;s a wrap</p>
            <p className="ws-big ws-big-sm">Thanks for investing with JVA.</p>
            <p className="ws-line">Save your night as a story image and tag us.</p>
            <div className="ws-extra">
              <button
                type="button"
                className="ws-share"
                onClick={(e) => {
                  e.stopPropagation();
                  onShare();
                }}
              >
                Get my share image
              </button>
            </div>
          </section>
        )}
        <p className="ws-hint" aria-hidden="true">
          {index < last ? "Tap to continue · hold to pause" : "Tap left to go back"}
        </p>
      </div>
    </div>
  );
}

function Confetti() {
  return (
    <span className="ws-confetti" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}
