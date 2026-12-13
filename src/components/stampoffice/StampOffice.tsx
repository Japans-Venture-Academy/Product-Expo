"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Padlock, useUnlatch } from "@/components/LockArt";
import { EVENT_TZ } from "@/content/timeline";
import { useStoredValue, writeStored } from "@/lib/storage";
import { venueClock } from "@/lib/upnext";
import {
  startOffice,
  type CrateMark,
  type Office,
  type OfficeGeometry,
} from "@/components/stampoffice/office";

export type OfficeCrate = {
  id: string;
  name: string;
  color: string;
  /** A pick is saved for it (its answers are written on the cassette). */
  filed: boolean;
  /** After the answers are out. */
  mark: CrateMark;
  /** The plate's second line: "Filed", "Empty", "Correct", "Missed". */
  status: string;
};

type Props = {
  crates: OfficeCrate[];
  /** The cassette for the reader (null while loading). */
  selectedId: string | null;
  onSelect(id: string): void;
  /** The cassette he has punched into the reader (null while it is empty or he is carrying one). */
  onBed(id: string | null): void;
  /** Bumped (with the cassette) when a pick is saved: he presses WRITE on the reader. */
  filing: { id: string; n: number } | null;
  /** Bumped when the stamp should go onto the card (he types it in). */
  stampCue: number;
  onStampImpact(): void;
  /** A recall round is open: the red warning light. */
  alarm: boolean;
  hud: ReactNode;
  /** The stamp card; gets the slot's box inside the card. */
  card(slot: CSSProperties): ReactNode;
  screen: ReactNode;
  /** Changes when the screen shows something else: it scrolls back to the top. */
  screenKey: string;
  bar: ReactNode;
  /** Deal Screening isn't open: the screen is logged out, and he's on a coffee break. */
  lock?: { tone: "soon" | "closed"; title: string; sub: string } | null;
  /** The cassette to point at, to show the cassettes can be tapped (until this phone has tapped one). */
  hint?: string | null;
};

const TAPPED_KEY = "jva:cassette-tapped";

const place = (b: { left: number; top: number; width: number; height: number }): CSSProperties => ({
  left: b.left,
  top: b.top,
  width: b.width,
  height: b.height,
});

// Deal Screening as a room in the rocket: the stamp office (canvas:
// office.ts). The card, the screen, the cassettes' tap areas and their name
// labels in the holder are DOM, laid over the art where office.ts says. Styles: the so-
// classes in globals.css (the HUD, bar and Exit reuse the fuel bay's fb-
// classes, so the rooms match).
export function StampOffice({
  crates,
  selectedId,
  onSelect,
  onBed,
  filing,
  stampCue,
  onStampImpact,
  alarm,
  hud,
  card,
  screen,
  screenKey,
  bar,
  lock,
  hint,
}: Props) {
  const roomRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const officeRef = useRef<Office | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<OfficeGeometry | null>(null);
  // the lock screen stays a moment after the office opens: "Access granted", then it clears
  const latch = useUnlatch(!!lock, 1300);
  const [sign, setSign] = useState(lock);
  if (lock && (lock.title !== sign?.title || lock.sub !== sign?.sub || lock.tone !== sign?.tone)) setSign(lock);
  const time = useVenueTime();
  // the "Tap" hint shows until this phone has tapped a cassette once
  const tappedStored = useStoredValue(TAPPED_KEY);
  const tapped = tappedStored === undefined || tappedStored === "1"; // undefined: not read yet
  const markTapped = () => {
    if (!tapped) writeStored(TAPPED_KEY, "1");
  };
  const impactRef = useRef(onStampImpact);
  useEffect(() => {
    impactRef.current = onStampImpact;
  }, [onStampImpact]);
  const bedRef = useRef(onBed);
  useEffect(() => {
    bedRef.current = onBed;
  }, [onBed]);
  const idsRef = useRef<string[]>([]);
  useEffect(() => {
    idsRef.current = crates.map((c) => c.id);
  });

  const colors = crates.map((c) => c.color).join(",");
  useEffect(() => {
    const room = roomRef.current,
      back = backRef.current,
      front = frontRef.current,
      hudEl = hudRef.current,
      barEl = barRef.current;
    if (!room || !back || !front || !hudEl || !barEl) return;
    const office = startOffice({
      room,
      back,
      front,
      hud: hudEl,
      bar: barEl,
      colors: colors.split(","),
      reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      onLayout: setGeo,
      onBed: (i) => bedRef.current(i === null ? null : (idsRef.current[i] ?? null)),
    });
    officeRef.current = office;
    return () => {
      office.stop();
      officeRef.current = null;
    };
  }, [colors]);

  const selectedIndex = crates.findIndex((c) => c.id === selectedId);
  useEffect(() => {
    if (selectedIndex >= 0) officeRef.current?.select(selectedIndex);
  }, [selectedIndex, colors]);
  // A saved pick: he writes it onto that cassette (handled once per cue).
  // This effect must come before setFiled below: both change in the same
  // render, and if setFiled ran first the cassette would show "Filed" at once,
  // before he has pressed WRITE.
  const fileIndex = filing ? crates.findIndex((c) => c.id === filing.id) : -1;
  const fileN = filing?.n ?? 0;
  const filedCue = useRef(0);
  useEffect(() => {
    if (!fileN || fileN === filedCue.current || fileIndex < 0) return;
    filedCue.current = fileN;
    officeRef.current?.file(fileIndex);
  }, [fileN, fileIndex]);
  const filed = crates.map((c) => (c.filed ? 1 : 0)).join("");
  useEffect(() => {
    officeRef.current?.setFiled([...filed].map((c) => c === "1"));
  }, [filed, colors]);
  const marks = crates.map((c) => c.mark).join(",");
  useEffect(() => {
    officeRef.current?.setMarks(marks.split(",") as CrateMark[]);
  }, [marks, colors]);
  useEffect(() => {
    officeRef.current?.setAlarm(alarm);
  }, [alarm, colors]);
  const onBreak = !!lock;
  useEffect(() => {
    officeRef.current?.setBreak(onBreak);
  }, [onBreak, colors]);

  // One-off cues: the stamp to type in (the cassette to write is above). Effects run
  // again when the page comes back into view (Cache Components hides visited
  // pages), so each cue is handled once.
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [screenKey]);
  const stampedCue = useRef(0);
  useEffect(() => {
    if (!stampCue || stampCue === stampedCue.current) return;
    stampedCue.current = stampCue;
    const office = officeRef.current;
    if (office) office.stamp(() => impactRef.current());
    else impactRef.current();
  }, [stampCue]);

  return (
    <div ref={roomRef} className="so-room">
      <canvas ref={backRef} className="so-canvas" aria-hidden="true" />
      {geo && alarm && (
        <div
          className="so-alarm"
          style={{ "--bx": `${geo.beacon.x}px`, "--by": `${geo.beacon.y}px` } as CSSProperties}
          aria-hidden="true"
        />
      )}
      <div
        ref={hudRef}
        className="fb-hud so-hud"
        style={geo ? { left: geo.content.left, width: geo.content.width } : undefined}
      >
        {hud}
      </div>
      {geo && (
        <div className="so-card" style={place(geo.card)}>
          {card({
            left: geo.slot.left - geo.card.left,
            top: geo.slot.top - geo.card.top,
            width: geo.slot.width,
            height: geo.slot.height,
          })}
        </div>
      )}
      {geo && (
        <div className="so-screen" style={place(geo.screen)}>
          <div ref={scrollRef} className="so-scroll">
            {screen}
          </div>
          <div className="so-glass" aria-hidden="true" />
          {latch && sign && (
            // Logged out: the terminal's lock screen. The words are in the screen under it too, for screen readers.
            <div className={`so-lock so-lock-${sign.tone}${latch === "opening" ? " so-lock-open" : ""}`} aria-hidden="true">
              <p className="so-lock-top">
                <span>JVA·OS</span>
                <span>{time ?? "--:--"}</span>
              </p>
              <div className="so-lock-mid">
                <svg className="so-lock-avatar" viewBox="0 0 11 11" shapeRendering="crispEdges">
                  <path d="M3 0h5v1H3zM2 1h7v1H2zM1 2h9v5H1zM2 7h7v1H2zM3 8h5v1H3zM1 9h9v2H1z" fill="#2a4d5a" />
                  <path d="M2 3h7v3H2z" fill="#0b1d24" />
                  <path d="M3 3h2v1H3z" fill="#7fe9ff" />
                </svg>
                <p className="so-lock-user">Screener terminal</p>
                <p className="so-lock-field">
                  {latch === "opening" ? "Access granted" : "••••••"}
                  <i className="so-lock-caret" />
                </p>
                <p className="so-lock-state">
                  <Padlock className="so-lock-pad" />
                  {latch === "opening" ? "Logging in" : sign.title}
                </p>
                <p className="so-lock-sub">{sign.sub}</p>
              </div>
              <p className="so-lock-foot">Session locked by Command</p>
            </div>
          )}
        </div>
      )}
      {geo && (
        <ul className="so-crates" aria-label="Cassettes">
          {crates.map((c, i) => {
            const on = c.id === selectedId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className="so-crate"
                  style={place(geo.crates[i])}
                  aria-label={`${c.name} cassette: ${c.status.toLowerCase()}`}
                  aria-pressed={on}
                  onClick={() => {
                    markTapped();
                    onSelect(c.id);
                  }}
                />
                <div
                  className={`so-plate${on ? " so-plate-on" : ""}`}
                  style={{ ...place(geo.plates[i]), "--c": c.color } as CSSProperties}
                  aria-hidden="true"
                >
                  <span className="so-plate-name">{c.name}</span>
                  <span
                    className={`so-plate-status so-st-${c.mark !== "none" ? c.mark : c.filed ? "filed" : "empty"}`}
                    data-testid={`crate-status-${c.id}`}
                  >
                    {c.status}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <canvas ref={frontRef} className="so-canvas so-front" aria-hidden="true" />
      {geo && <CassetteHint geo={geo} index={crates.findIndex((c) => c.id === hint)} shown={!!hint && !tapped} />}
      <div
        ref={barRef}
        className="fb-bar so-bar"
        style={geo ? { left: geo.content.left, width: geo.content.width } : undefined}
      >
        {bar}
      </div>
    </div>
  );
}

function useVenueTime() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => {
      const sec = venueClock(new Date(), EVENT_TZ).seconds;
      setT(`${String(Math.floor(sec / 3600)).padStart(2, "0")}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return t;
}

// Showing that the cassettes can be tapped to change the startup: the next
// cassette's label blinks cyan, with a "Tap" tag beside it on the right that
// nudges toward it. It pops in, and after this phone's first tap on a
// cassette it bursts and is gone for good (jva:cassette-tapped).
function CassetteHint({ geo, index, shown }: { geo: OfficeGeometry; index: number; shown: boolean }) {
  const phase = useUnlatch(shown, 500);
  const [last, setLast] = useState(index);
  if (shown && index >= 0 && index !== last) setLast(index);
  const plate = geo.plates[last];
  if (!phase || !plate) return null;
  const out = phase === "opening" ? " so-hint-out" : "";
  return (
    <>
      <div
        className={`so-hint-glow${out}`}
        style={{ left: plate.left - 2, top: plate.top - 2, width: plate.width + 4, height: plate.height + 4 }}
        aria-hidden="true"
      />
      <p
        className={`so-hint-tag${out}`}
        // right of the label, kept on the screen
        style={{ left: `min(${plate.left + plate.width + 5}px, calc(100% - 40px))`, top: plate.top + plate.height / 2 }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 4 7" shapeRendering="crispEdges">
          <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
        </svg>
        Tap
      </p>
    </>
  );
}
