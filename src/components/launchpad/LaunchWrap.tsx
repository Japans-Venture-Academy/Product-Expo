"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useWrap, type WrapView } from "@/components/Wrapped";
import { WrappedStory } from "@/components/WrappedStory";

// The launch pad's Wrapped (2026-12-14): mounted when the rocket starts its
// countdown at the investing reveal, so the facts load while it flies. Every
// phone on the pad reaches the reveal within a few seconds, so each waits a
// random 0–3 s before asking (getMyWrap reads the whole room). Once the rocket
// is gone (`show`), a card says the Wrapped is ready; the stories open only
// when it is tapped (asked for on 2026-12-14: no pop-up out of nowhere).
// "Later", closing the stories, or nothing to show (not revealed, or the call
// failed) all call onDone, which lands the rocket.

type Props = { quizRevealed: boolean; show: boolean; onDone: () => void; onShare: () => void };
type View = WrapView | "none" | null;

export function LaunchWrap({ quizRevealed, show, onDone, onShare }: Props) {
  const [asked, setAsked] = useState(false);
  const [view, setView] = useState<View>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAsked(true), Math.random() * 3000);
    return () => clearTimeout(t);
  }, []);
  const none = view === "none";
  useEffect(() => {
    if (show && none) onDone();
  }, [show, none, onDone]);

  const ready = view && view !== "none" ? view : null;
  return (
    <>
      {asked && <LoadWrap quizRevealed={quizRevealed} onView={setView} />}
      {show &&
        !none &&
        (ready && playing ? (
          createPortal(<WrappedStory slides={ready.slides} onClose={onDone} onShare={onShare} />, document.body)
        ) : (
          <ReadyCard loaded={!!ready} onPlay={() => setPlaying(true)} onLater={onDone} />
        ))}
    </>
  );
}

// Asks for the Wrapped on mount and hands it up.
function LoadWrap({ quizRevealed, onView }: { quizRevealed: boolean; onView: (view: View) => void }) {
  const view = useWrap(quizRevealed);
  useEffect(() => {
    onView(view);
  }, [view, onView]);
  return null;
}

function ReadyCard({ loaded, onPlay, onLater }: { loaded: boolean; onPlay: () => void; onLater: () => void }) {
  const playRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (loaded) playRef.current?.focus();
  }, [loaded]);
  return (
    <div className="lp-ready" role="dialog" aria-modal="false" aria-labelledby="lp-ready-title">
      <p className="lp-ready-kick">Mission complete</p>
      <h2 id="lp-ready-title">Your Expo Wrapped is ready</h2>
      <p className="lp-ready-text">Your night as an investor, in a few stories.</p>
      <button ref={playRef} type="button" className="lp-btn lp-ready-play" onClick={onPlay} disabled={!loaded}>
        <span aria-hidden="true">▶</span> {loaded ? "Play my Wrapped" : "Loading…"}
      </button>
      <button type="button" className="lp-ready-later" onClick={onLater}>
        Later
      </button>
    </div>
  );
}
