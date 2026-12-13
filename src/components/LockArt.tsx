"use client";

import { useEffect, useState } from "react";

// Pieces for a room that can't be used yet (the fuel bay before investing
// opens, the stamp office before or after Deal Screening): a pixel padlock,
// and a hook that keeps a lock on screen a moment after it opens, so it can
// play its unlocking animation instead of vanishing.

/** A pixel padlock (7 x 9). The shackle is its own group, so CSS can lift it. */
export function Padlock({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 7 9" aria-hidden="true" shapeRendering="crispEdges">
      <path className="lk-shackle" d="M2 0h3v1H2zM1 1h1v3H1zM5 1h1v3H5z" fill="#c9ccd3" />
      <path d="M0 4h7v5H0z" fill="#f2c230" />
      <path d="M0 4h7v1H0z" fill="#ffe07a" />
      <path d="M0 8h7v1H0z" fill="#b8860b" />
      <path d="M3 5h1v2H3z" fill="#3a2a06" />
    </svg>
  );
}

/**
 * "on" while locked, "opening" for `ms` after it unlocks (play the unlock
 * animation), then null (take the lock away).
 */
export function useUnlatch(locked: boolean, ms = 900): "on" | "opening" | null {
  const [phase, setPhase] = useState<"on" | "opening" | null>(locked ? "on" : null);
  if (locked && phase !== "on") setPhase("on");
  if (!locked && phase === "on") setPhase("opening");
  useEffect(() => {
    if (phase !== "opening") return;
    const id = setTimeout(() => setPhase(null), ms);
    return () => clearTimeout(id);
  }, [phase, ms]);
  return phase;
}
