"use client";

import { useEffect, useRef, useState } from "react";

import { mutedClass } from "@/components/ui";
import { EVENT_DATE, EVENT_TZ, TIMELINE } from "@/content/timeline";
import { type Flight, flightLive, flightProgress, formatCountdown, venueClock } from "@/lib/upnext";
import { useEventState } from "@/lib/useEventState";

// The /timeline list with a pixel rocket flying down its line, nose first.
// The rocket sits where the evening is right now, as the organizers move it
// (Host remote → event_state.timeline_now): parked above the first item before
// the event, then on the dot of the item happening now.
// Each time the page opens it slides there from the top; the line behind it
// turns into a gold trail and the dots it passes light up.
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

// 9 x 13 sprite, nose up ("." = transparent); drawn upside down so it flies nose first.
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
// two flame frames, swapped by CSS, under the nozzle
const FLAMES = [
  ["...YOY...", "...lOl...", "....Y....", "....E...."],
  ["...YOY...", "....O....", "...lYl...", "........."],
];
const COLORS: Record<string, string> = {
  d: "#760c13",
  h: "#ff5f4d",
  R: "#ec2424",
  r: "#b5141b",
  o: "#82819e",
  w: "#ffffff",
  W: "#efeef9",
  M: "#d8d7ec",
  B: "#52b2ff",
  K: "#363641",
  G: "#a0a0ae",
  k: "#61616f",
  l: "#fff6c0",
  Y: "#ffd23a",
  O: "#ff9a1a",
  E: "#ff5a1f",
};
const PX = 3; // screen pixels per sprite pixel
const ROWS = SPRITE.length + FLAMES[0].length;
const W = SPRITE[0].length * PX; // 27
const H = ROWS * PX; // 51
const PARK = 6; // while parked, the nose hovers this far above the first dot
const FLY_MS = 2200; // the slide when the page opens

// One row of the sprite as rects; `row` counts from the nose-up top, drawn flipped.
function pixels(rows: string[], firstRow: number) {
  return rows.flatMap((line, r) =>
    [...line].flatMap((ch, x) =>
      ch === "."
        ? []
        : [
            <rect
              key={`${r}-${x}`}
              x={x * PX}
              y={(ROWS - 1 - (firstRow + r)) * PX}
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
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} shapeRendering="crispEdges">
      <g className="tlf-flame">{pixels(FLAMES[0], SPRITE.length)}</g>
      <g className="tlf-flame tlf-flame-b">{pixels(FLAMES[1], SPRITE.length)}</g>
      {pixels(SPRITE, 0)}
    </svg>
  );
}

function statusText(flight: Flight | null): string {
  if (!flight) return " ";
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
  // The clock only starts after mount, so the server and the phone render the same thing first.
  const [clock, setClock] = useState<Clock | null>(null);
  const [dots, setDots] = useState<number[]>([]); // y of each dot's centre in the track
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
      // back to the pad, so it slides in again when the page comes back.
      if (track.offsetHeight === 0) return setFlying(false);
      const top = track.getBoundingClientRect().top;
      setDots(
        [...track.querySelectorAll<HTMLElement>("[data-dot]")].map((dot) => {
          const r = dot.getBoundingClientRect();
          return r.top - top + r.height / 2;
        }),
      );
      // two frames: the parked position is painted first, then the slide starts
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
  const ready = !!flight && dots.length === TIMELINE.length;
  const park = ready ? dots[0] - PARK : 0;
  let nose = park;
  if (ready && flying && flight?.kind === "live") {
    const from = dots[flight.index],
      to = dots[flight.index + 1] ?? from;
    nose = from + (to - from) * flight.fraction;
  } else if (ready && flying && flight?.kind === "done") nose = dots[dots.length - 1];
  // items that have started (their dot is lit) and the one under way now
  const started =
    !flight || flight.kind === "before"
      ? 0
      : flight.kind === "done"
        ? TIMELINE.length
        : flight.index + 1;
  const current = flight?.kind === "live" ? flight.index : -1;
  const travel = Math.max(1, nose - park);

  return (
    <>
      <p className={`eyebrow mb-4 ${flight && flight.kind !== "before" ? "!text-[#ffd84a]" : ""}`}>
        {statusText(flight)}
      </p>
      <div
        ref={trackRef}
        className="relative ml-2 border-l border-transparent pt-12 [border-image:linear-gradient(to_bottom,var(--color-jva),rgba(233,29,29,0.25),rgba(255,255,255,0.08))_1]"
      >
        <span
          aria-hidden="true"
          className={`tlf-trail ${flying ? "is-flying" : ""}`}
          style={{ height: flying && started > 0 ? nose : 0 }}
        />
        <span
          aria-hidden="true"
          className={`tlf-rocket ${flying ? "is-flying" : ""}`}
          style={{ transform: `translate3d(0, ${nose - H}px, 0)`, opacity: ready ? 1 : 0 }}
        >
          <RocketSprite />
        </span>
        <ol>
          {TIMELINE.map((item, i) => {
            const lit = flying && i < started;
            return (
              <li
                key={`${item.time}-${item.title}`}
                aria-current={i === current ? "step" : undefined}
                className={`relative mb-6 ml-5 last:mb-0 ${current > i ? "opacity-60" : ""}`}
              >
                <span
                  aria-hidden="true"
                  data-dot
                  className={`tlf-dot absolute -left-[26.5px] top-1.5 h-3 w-3 rounded-full border-2 border-canvas bg-jva-hi shadow-[0_0_10px_rgba(255,40,30,0.8)] ${lit ? "is-lit" : ""} ${lit && i === current ? "is-now" : ""}`}
                  // light up roughly when the sliding rocket reaches this dot
                  style={{
                    transitionDelay: lit
                      ? `${Math.round((((dots[i] ?? park) - park) / travel) * FLY_MS * 0.75)}ms`
                      : "0ms",
                  }}
                />
                <p className="flex items-center gap-2 font-mono text-xs font-medium tracking-wide text-jva-text">
                  {item.time}
                  {i === current && <span className="tlf-now">Now</span>}
                </p>
                <p className="mt-0.5 font-bold">{item.title}</p>
                {item.description && (
                  <p className={`mt-0.5 text-sm ${mutedClass}`}>{item.description}</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
