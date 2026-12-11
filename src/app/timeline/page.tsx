"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { TimelineFlight } from "@/components/TimelineFlight";
import { startRedSky } from "@/components/launchpad/redSky";
import { startStars } from "@/components/timeline/stars";

// The Timeline is the green hologram beside the rocket, seen up close: a
// see-through green and white panel beamed up from a projector, with only the
// launch pad's red sky, twinkling stars and moon behind it (no rocket, tower
// or ground). No tab bar: the
// Exit at the bottom left goes back to the pad, where the astronaut steps out
// by the hologram.
// Styles are the tl- (room) and tlf- (flight) classes in globals.css.

// The projector, in the colours of the little one on the pad (14 x 7 pixels).
const PROJECTOR: [number, number, number, number, string][] = [
  [0, 1, 14, 6, "#16161d"],
  [1, 2, 12, 5, "#3b3f55"],
  [1, 2, 12, 1, "#6d7290"],
  [4, 1, 6, 1, "#4dff9a"],
  [2, 4, 1, 1, "#4dff9a"],
  [11, 4, 1, 1, "#ff5f4d"],
];

export default function TimelinePage() {
  const skyRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);

  // Runs only while this page is on screen: Next keeps it mounted (hidden)
  // after you leave, which runs the cleanup, and runs this again on return.
  useEffect(() => {
    const skyHost = skyRef.current,
      starsCv = starsRef.current;
    if (!skyHost || !starsCv) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stopSky = startRedSky(skyHost, reduce);
    const stopStars = startStars(starsCv, reduce);
    return () => {
      stopSky();
      stopStars();
    };
  }, []);

  return (
    <div className="tl-scene">
      <div ref={skyRef} className="lp-sky" aria-hidden="true">
        <i />
      </div>
      {/* the pad's twinkling stars and the moon, top right (stars.ts) */}
      <canvas ref={starsRef} className="lp-canvas" aria-hidden="true" />
      <div className="tl-beam" aria-hidden="true" />

      <main className="tl-holo">
        <span className="tl-scan" aria-hidden="true" />
        <span className="tl-corner tl-corner-tl" aria-hidden="true" />
        <span className="tl-corner tl-corner-tr" aria-hidden="true" />
        <span className="tl-corner tl-corner-bl" aria-hidden="true" />
        <span className="tl-corner tl-corner-br" aria-hidden="true" />
        <header className="tl-head">
          <p className="tl-eyebrow">Product Expo · 8th cohort</p>
          <h1 className="tl-title">
            Timeline<span>.</span>
          </h1>
        </header>
        <TimelineFlight />
      </main>

      <svg className="tl-projector" viewBox="0 0 14 7" aria-hidden="true" shapeRendering="crispEdges">
        {PROJECTOR.map(([x, y, w, h, c], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} fill={c} />
        ))}
      </svg>

      {/* The way out: back to the launch pad, where the astronaut steps out by the hologram. */}
      <Link href="/launchpad" className="fb-exit tl-exit">
        <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
          <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
        </svg>
        Exit
      </Link>
    </div>
  );
}
