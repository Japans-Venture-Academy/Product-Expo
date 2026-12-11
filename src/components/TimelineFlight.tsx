"use client";

import { useEffect, useRef, useState } from "react";

import { PLANETS, PlanetArt } from "@/components/timeline/planets";
import { EVENT_DATE, EVENT_TZ, TIMELINE } from "@/content/timeline";
import { type Flight, flightLive, flightProgress, formatCountdown, venueClock } from "@/lib/upnext";
import { useEventState } from "@/lib/useEventState";

// The /timeline list inside the hologram: each item is a planet on the
// rocket's trajectory, a dotted path that swings from planet to planet. A
// hologram rocket flies along it, nose first, to where the evening is right
// now, as the organizers move it (Host remote → event_state.timeline_now):
// parked at the top before the event, then at the planet of the item happening
// now. Each time the page opens it flies there from the top; the path behind
// it turns solid and the planets it passes light up.
//
// `/timeline?at=19:30` shows the flight by the clock at that time on event
// day instead (rehearsals).

type Clock = { date: string; seconds: number; preview: boolean };

function readClock(): Clock {
  const at = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(
    new URLSearchParams(window.location.search).get("at") ?? "",
  );
  return at
    ? { date: EVENT_DATE, seconds: +at[1] * 3600 + +at[2] * 60, preview: true }
    : { ...venueClock(new Date(), EVENT_TZ), preview: false };
}

const EVENT_DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
}).format(new Date(`${EVENT_DATE}T00:00:00Z`));

// 9 x 13 sprite, nose up ("." = transparent). Drawn on its side, nose to the
// right, so CSS motion along the path (offset-rotate: auto) points it where it flies.
const SPRITE = [
  "....d....",
  "...hRr...",
  "...hRr...",
  "..hRRRr..",
  "..ddddd..",
  "..owWMo..",
  "..owBMo..",
  "..owWMo..",
  "..owWMo..",
  ".howWMor.",
  "hRowWMorr",
  "hR.KGK.rr",
  "...KkK...",
];
// two flame frames, swapped by CSS, behind the nozzle
const FLAMES = [
  ["...YOY...", "...lOl...", "....Y....", "....E...."],
  ["...YOY...", "....O....", "...lYl...", "........."],
];
// the hologram's greens and white (the rocket on the pad is red and white)
const COLORS: Record<string, string> = {
  d: "#2ee07a",
  h: "#d4ffe6",
  R: "#5dffa0",
  r: "#16a052",
  o: "#2a8f57",
  w: "#ffffff",
  W: "#e6fff0",
  M: "#a8f5c9",
  B: "#0b5c30",
  K: "#1d7444",
  G: "#8fdcb0",
  k: "#2a8f57",
  l: "#ffffff",
  Y: "#d4ffe6",
  O: "#7dffb5",
  E: "#2ee07a",
};
const PX = 2; // screen pixels per sprite pixel
const ROWS = SPRITE.length + FLAMES[0].length;
const LEN = ROWS * PX; // 34: nose to flame tip
const WIDE = SPRITE[0].length * PX; // 18
const FLY_MS = 2200; // the flight when the page opens

// The trajectory, in the track's own pixels.
const COL = 64; // the column left of the text where the planets sit
const START = LEN + 4; // the parked nose, above the first planet
const SWING = 22; // how far the path swings out between two planets
const GAP = 3; // the nose stops this far short of a planet's edge

// One row of the sprite as rects; `row` counts from the nose, drawn nose right.
function pixels(rows: string[], firstRow: number) {
  return rows.flatMap((line, r) =>
    [...line].flatMap((ch, y) =>
      ch === "."
        ? []
        : [
            <rect
              key={`${r}-${y}`}
              x={(ROWS - 1 - (firstRow + r)) * PX}
              y={y * PX}
              width={PX}
              height={PX}
              fill={COLORS[ch]}
            />,
          ],
    ),
  );
}

function RocketSprite() {
  return (
    <svg viewBox={`0 0 ${LEN} ${WIDE}`} width={LEN} height={WIDE} shapeRendering="crispEdges">
      <g className="tlf-flame">{pixels(FLAMES[0], SPRITE.length)}</g>
      <g className="tlf-flame tlf-flame-b">{pixels(FLAMES[1], SPRITE.length)}</g>
      {pixels(SPRITE, 0)}
    </svg>
  );
}

type Pt = { x: number; y: number };
// The path through the planets, its length, and how far along it the nose
// stops for each planet (just short of its edge).
type Course = { d: string; total: number; stops: number[] };

const round = (n: number) => Math.round(n * 10) / 10;

function curveLength(a: Pt, b: Pt, c: Pt, d: Pt): number {
  let len = 0,
    prev = a;
  for (let i = 1; i <= 32; i++) {
    const t = i / 32,
      u = 1 - t;
    const p = {
      x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    };
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}

// From the parking spot, a curve to each planet in turn, swinging out to
// alternate sides, like a rocket slinging from world to world.
function plot(planets: Pt[]): Course {
  const start = { x: planets[0].x, y: START };
  let d = `M${round(start.x)} ${round(start.y)}`,
    total = 0,
    from = start;
  const stops: number[] = [];
  planets.forEach((to, i) => {
    const dy = to.y - from.y;
    const b = Math.min(SWING, dy * 0.6) * (i % 2 ? -1 : 1);
    const c1 = { x: from.x + b, y: from.y + dy * 0.35 },
      c2 = { x: to.x + b, y: to.y - dy * 0.35 };
    d += ` C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${round(to.x)} ${round(to.y)}`;
    total += curveLength(from, c1, c2, to);
    stops.push(Math.max(stops.at(-1) ?? 0, total - PLANETS[i % PLANETS.length].radius - GAP));
    from = to;
  });
  return { d, total, stops };
}

function statusText(flight: Flight | null): string {
  if (!flight) return " ";
  if (flight.kind === "before")
    return flight.seconds === null
      ? `Lift-off ${EVENT_DAY} · ${TIMELINE[0].time}`
      : `Lift-off in ${formatCountdown(flight.seconds)}`;
  if (flight.kind === "live") return `Now · ${TIMELINE[flight.index].title}`;
  return "Landed · thanks for flying with JVA";
}

export function TimelineFlight() {
  const { state } = useEventState();
  const trackRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const scrolledRef = useRef(-1); // the item last scrolled into view
  // The clock only starts after mount, so the server and the phone render the same thing first.
  const [clock, setClock] = useState<Clock | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [flying, setFlying] = useState(false);

  useEffect(() => {
    const tick = () => setClock(readClock());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      // Hidden while another page shows (Next keeps visited pages mounted):
      // back to the start, so it flies in again when the page comes back.
      if (track.offsetHeight === 0) return setFlying(false);
      const box = track.getBoundingClientRect();
      const planets = [...track.querySelectorAll<HTMLElement>("[data-planet]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top };
      });
      if (planets.length) setCourse(plot(planets));
      // two frames: the parked position is painted first, then the flight starts
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setFlying(true))));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const flight = !clock
    ? null
    : clock.preview
      ? flightProgress(TIMELINE, EVENT_DATE, clock)
      : state && flightLive(TIMELINE, state.timeline_now, EVENT_DATE, clock);
  const ready = !!flight && course?.stops.length === TIMELINE.length;
  const stops = course?.stops ?? [];
  let nose = 0; // how far along the path the nose is
  if (ready && flying && flight?.kind === "live") {
    const from = stops[flight.index],
      to = stops[flight.index + 1] ?? from;
    nose = from + (to - from) * flight.fraction;
  } else if (ready && flying && flight?.kind === "done") nose = stops[stops.length - 1];
  // items that have started (their planet is lit) and the one under way now
  const started =
    !flight || flight.kind === "before"
      ? 0
      : flight.kind === "done"
        ? TIMELINE.length
        : flight.index + 1;
  const current = flight?.kind === "live" ? flight.index : -1;
  const focus = flight?.kind === "done" ? TIMELINE.length - 1 : current;
  const total = course?.total ?? 1;
  const travel = Math.max(1, nose);

  // Once the rocket sets off, and whenever it moves on to another item,
  // bring the item it flies to into view.
  useEffect(() => {
    if (!flying) {
      scrolledRef.current = -1;
      return;
    }
    if (focus < 0 || scrolledRef.current === focus) return;
    scrolledRef.current = focus;
    const item = listRef.current?.children[focus];
    if (!(item instanceof HTMLElement)) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    item.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [flying, focus]);

  return (
    <>
      <p className={`tlf-status ${flight && flight.kind !== "before" ? "is-on" : ""}`}>{statusText(flight)}</p>
      <div className="tlf-scroll">
        <div ref={trackRef} className="tlf-track" style={{ paddingTop: START + 26 }}>
          {course && (
            <svg aria-hidden="true" className="tlf-path">
              <path className="tlf-path-ahead" d={course.d} />
              <path
                className={`tlf-path-trail ${flying ? "is-flying" : ""}`}
                d={course.d}
                pathLength={course.total}
                strokeDasharray={`${course.total} ${course.total}`}
                strokeDashoffset={course.total - (started > 0 ? nose : 0)}
              />
            </svg>
          )}
          <span
            aria-hidden="true"
            className={`tlf-rocket ${flying ? "is-flying" : ""}`}
            style={{
              offsetPath: course ? `path("${course.d}")` : undefined,
              offsetDistance: `${(nose / total) * 100}%`,
              opacity: ready ? 1 : 0,
            }}
          >
            <RocketSprite />
          </span>
          <ol ref={listRef} className="tlf-list" style={{ paddingLeft: COL }}>
            {TIMELINE.map((item, i) => {
              const lit = flying && i < started;
              return (
                <li
                  key={`${item.time}-${item.title}`}
                  aria-current={i === current ? "step" : undefined}
                  className={`tlf-item ${current > i ? "is-past" : ""}`}
                >
                  <span
                    aria-hidden="true"
                    data-planet
                    className={`tlf-planet ${lit ? "is-lit" : ""} ${lit && i === current ? "is-now" : ""}`}
                    style={{
                      left: -COL / 2,
                      // light up roughly when the flying rocket reaches this planet
                      transitionDelay: lit ? `${Math.round(((stops[i] ?? 0) / travel) * FLY_MS * 0.75)}ms` : "0ms",
                    }}
                  >
                    <PlanetArt planet={PLANETS[i % PLANETS.length]} />
                  </span>
                  <p className="tlf-time">
                    {item.time}
                    {i === current && <span className="tlf-now">Now</span>}
                  </p>
                  <p className="tlf-title">{item.title}</p>
                  {item.description && <p className="tlf-desc">{item.description}</p>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </>
  );
}
