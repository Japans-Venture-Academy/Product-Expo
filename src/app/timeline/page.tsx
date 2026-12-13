"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { TimelineFlight } from "@/components/TimelineFlight";
import { Backdrop } from "@/components/internships/Backdrop";
import { TowerEdge } from "@/components/timeline/TowerEdge";
import { EVENT_TZ } from "@/content/timeline";
import { venueClock } from "@/lib/upnext";

// The Timeline is the green hologram beside the rocket, seen up close: a
// see-through green and white panel beamed up from a projector. Behind it the
// launch pad at night: the red sky, stars and moon, the steel deck you stand
// on (the same backdrop as the Internship Board), and the edge of the launch
// tower peeking in on the left, since the hologram stands right by its ladder.
// At the bottom, the projector sits on a small steel console with a clock and
// three keys that scroll the hologram (up, down, and Now: back to where the
// rocket is). No tab bar: the Exit at the bottom left goes back to the pad,
// where the astronaut steps out by the hologram.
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

// The venue clock on the console's little screen, ticking once a second.
function useVenueTime() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => {
      const s = venueClock(new Date(), EVENT_TZ).seconds;
      setT(`${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return t;
}

export default function TimelinePage() {
  const holoRef = useRef<HTMLElement>(null);
  const time = useVenueTime();
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const list = () => holoRef.current?.querySelector<HTMLElement>(".tlf-scroll") ?? null;
  const nudge = (dir: 1 | -1) => {
    const el = list();
    el?.scrollBy({ top: dir * el.clientHeight * 0.6, behavior: reduce() ? "auto" : "smooth" });
  };
  // Back to the item the rocket is at (the first one before the event).
  const toNow = () => {
    const holo = holoRef.current;
    const item = holo?.querySelector<HTMLElement>(".tlf-item[aria-current]") ?? holo?.querySelector<HTMLElement>(".tlf-item");
    item?.scrollIntoView({ block: "center", behavior: reduce() ? "auto" : "smooth" });
  };

  return (
    <div className="tl-scene">
      {/* the pad at night: red sky, stars and moon, the deck (internships/Backdrop.tsx) */}
      <Backdrop />
      <TowerEdge />
      <div className="tl-beam" aria-hidden="true" />

      <main ref={holoRef} className="tl-holo">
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

      {/* The console the projector stands on */}
      <div className="tl-desk">
        <svg className="tl-projector" viewBox="0 0 14 7" aria-hidden="true" shapeRendering="crispEdges">
          {PROJECTOR.map(([x, y, w, h, c], i) => (
            <rect key={i} x={x} y={y} width={w} height={h} fill={c} />
          ))}
        </svg>
        <div className="tl-panel">
          <p className="tl-lcd" aria-label={time ? `Venue time ${time}` : undefined}>
            <span className="tl-lcd-label" aria-hidden="true">
              Venue
            </span>
            <span className="tl-lcd-time">{time ?? "--:--"}</span>
          </p>
          <div className="tl-keys" role="group" aria-label="Hologram controls">
            <button type="button" className="tl-key" aria-label="Scroll up" onClick={() => nudge(-1)}>
              <svg viewBox="0 0 7 4" aria-hidden="true" shapeRendering="crispEdges">
                <path d="M3 0h1v1H3zM2 1h3v1H2zM1 2h5v1H1zM0 3h7v1H0z" />
              </svg>
            </button>
            <button type="button" className="tl-key" aria-label="Scroll down" onClick={() => nudge(1)}>
              <svg viewBox="0 0 7 4" aria-hidden="true" shapeRendering="crispEdges">
                <path d="M0 0h7v1H0zM1 1h5v1H1zM2 2h3v1H2zM3 3h1v1H3z" />
              </svg>
            </button>
            <button type="button" className="tl-key tl-key-now" onClick={toNow}>
              Now
            </button>
          </div>
        </div>
      </div>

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
