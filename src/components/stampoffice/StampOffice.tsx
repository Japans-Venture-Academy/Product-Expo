"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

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
};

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
}: Props) {
  const roomRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const officeRef = useRef<Office | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<OfficeGeometry | null>(null);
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
                  onClick={() => onSelect(c.id)}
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
