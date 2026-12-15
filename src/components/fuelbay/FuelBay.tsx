"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { Padlock, useUnlatch } from "@/components/LockArt";
import { startFuelBay, type BayGeometry, type FuelBay as Bay } from "@/components/fuelbay/bay";
import { formatYen } from "@/lib/constants";

export type BayStartup = {
  id: string;
  name: string;
  color: string;
  amount: number;
  /** The most this startup can get right now: its amount + what's left. */
  max: number;
  /** Your own startup: no fader. */
  locked: boolean;
};

/** The big red button on the console. */
export type BayInvest = {
  /** Shown only while investing is open. */
  shown: boolean;
  disabled: boolean;
  /** Not the whole fund in the tanks yet: it can be pressed (to say why) but looks locked. */
  locked?: boolean;
  /** Glows: the whole fund is in the tanks. */
  ready: boolean;
  label: string;
  ariaLabel?: string;
  onPress(): void;
};

type Props = {
  startups: BayStartup[];
  budget: number;
  step: number;
  enabled: boolean;
  onChange(id: string, amount: number): void;
  /** Tapping a tank opens that startup's info card. */
  onOpenInfo(id: string): void;
  infoId: string | null;
  /** The info card (shown over the tanks). */
  info: ReactNode;
  invest: BayInvest;
  /** Bumped after a save: a light sweeps up the tanks. */
  celebrate: number;
  /** Which startup the astronaut is reaching for. */
  activeId: string | null;
  onActive(id: string | null): void;
  hud: ReactNode;
  bar: ReactNode;
  /** Investing isn't open: a locking bar across the faders and a padlocked
   *  cover over the red button, with this tag hanging off the bar. */
  lock?: { title: string; sub: string } | null;
};

// The Term Sheet as a room in the rocket: a glass fuel tank per startup over a
// console of faders and a big red button, the astronaut working them from
// behind (canvas: bay.ts). The tank tap areas, name plates, faders and button
// are DOM, laid over the art where bay.ts says. Styles: the fb- classes in
// globals.css.
export function FuelBay({ startups, budget, step, enabled, onChange, onOpenInfo, infoId, info, invest, celebrate, activeId, onActive, hud, bar, lock }: Props) {
  const roomRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const bayRef = useRef<Bay | null>(null);
  const [geo, setGeo] = useState<BayGeometry | null>(null);
  const dragRef = useRef<{ id: string; pointer: number } | null>(null);
  const [hits, setHits] = useState(0);
  // the lock stays a moment after investing opens, to spring open and fall away
  const latch = useUnlatch(!!lock);
  const [lockText, setLockText] = useState(lock);
  if (lock && (lock.title !== lockText?.title || lock.sub !== lockText?.sub)) setLockText(lock);

  const colors = startups.map((s) => `${s.color}:${s.locked}`).join(",");
  useEffect(() => {
    const room = roomRef.current,
      canvas = canvasRef.current,
      hudEl = hudRef.current,
      barEl = barRef.current;
    if (!room || !canvas || !hudEl || !barEl) return;
    const bay = startFuelBay({
      room,
      canvas,
      hud: hudEl,
      bar: barEl,
      tanks: colors.split(",").map((s) => {
        const [color, locked] = s.split(":");
        return { color, locked: locked === "true" };
      }),
      reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      onLayout: setGeo,
    });
    bayRef.current = bay;
    return () => {
      bay.stop();
      bayRef.current = null;
    };
  }, [colors]);

  const targets = startups.map((s) => (budget > 0 ? s.amount / budget : 0)).join(",");
  const limits = startups.map((s) => (budget > 0 ? s.max / budget : 0)).join(",");
  useEffect(() => {
    bayRef.current?.setTargets(targets.split(",").map(Number));
  }, [targets, colors]);
  useEffect(() => {
    bayRef.current?.setLimits(limits.split(",").map(Number));
  }, [limits, colors]);
  useEffect(() => {
    bayRef.current?.setEnabled(enabled);
  }, [enabled, colors]);
  useEffect(() => {
    bayRef.current?.setReady(invest.shown && invest.ready);
  }, [invest.shown, invest.ready, colors]);
  const activeIndex = startups.findIndex((s) => s.id === activeId);
  useEffect(() => {
    bayRef.current?.setActive(activeIndex < 0 ? null : activeIndex);
  }, [activeIndex, colors]);
  useEffect(() => {
    if (celebrate) bayRef.current?.celebrate();
  }, [celebrate]);

  // Lets go of the knob a moment after the last touch.
  const releaseRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function touch(id: string) {
    clearTimeout(releaseRef.current);
    onActive(id);
  }
  function release() {
    clearTimeout(releaseRef.current);
    releaseRef.current = setTimeout(() => onActive(null), 900);
  }
  useEffect(() => () => clearTimeout(releaseRef.current), []);

  function setFromPointer(s: BayStartup, clientY: number) {
    if (!geo || !roomRef.current) return;
    const y = clientY - roomRef.current.getBoundingClientRect().top;
    const frac = (geo.faderBottom - y) / (geo.faderBottom - geo.faderTop);
    const amount = Math.max(0, Math.min(s.max, Math.round((frac * budget) / step) * step));
    if (amount !== s.amount) onChange(s.id, amount);
  }

  function onPointerDown(s: BayStartup, e: PointerEvent<HTMLDivElement>) {
    if (!enabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: s.id, pointer: e.pointerId };
    touch(s.id);
    setFromPointer(s, e.clientY);
  }
  function onPointerMove(s: BayStartup, e: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.id !== s.id || dragRef.current.pointer !== e.pointerId) return;
    setFromPointer(s, e.clientY);
  }
  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointer !== e.pointerId) return;
    dragRef.current = null;
    release();
  }
  function onKeyDown(s: BayStartup, e: KeyboardEvent<HTMLDivElement>) {
    if (!enabled) return;
    const by: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 4, PageDown: -step * 4 };
    let next: number | null = null;
    if (e.key in by) next = s.amount + by[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = s.max;
    if (next === null) return;
    e.preventDefault();
    touch(s.id);
    release();
    next = Math.max(0, Math.min(s.max, next));
    if (next !== s.amount) onChange(s.id, next);
  }

  const place = (b: { left: number; top: number; width: number; height: number }) => ({ left: b.left, top: b.top, width: b.width, height: b.height });

  return (
    <div ref={roomRef} className="fb-room">
      <canvas ref={canvasRef} className="fb-canvas" aria-hidden="true" />
      <div ref={hudRef} className="fb-hud" style={geo ? { left: geo.content.left, width: geo.content.width } : undefined}>
        {hud}
      </div>
      {geo &&
        startups.map((s, i) => {
          const lit = s.id === activeId || s.id === infoId;
          return (
            <div key={s.id}>
              {/* the whole tank (glass and plate) opens its startup's info */}
              <button
                type="button"
                className="fb-tank"
                style={place(geo.tanks[i])}
                aria-label={s.locked ? `About ${s.name} (your startup)` : `About ${s.name}`}
                aria-haspopup="dialog"
                aria-expanded={s.id === infoId}
                onClick={() => onOpenInfo(s.id)}
              />
              <div className={`fb-plate${lit ? " fb-plate-on" : ""}`} style={{ ...place(geo.plates[i]), "--c": s.color } as CSSProperties}>
                <span className="fb-plate-name">{s.name}</span>
                {s.locked ? (
                  <span className="fb-plate-amount fb-plate-own">Your startup</span>
                ) : (
                  <output className={`fb-plate-amount${s.amount > 0 ? "" : " fb-plate-zero"}${s.amount >= 1_000_000 ? " fb-plate-long" : ""}`} data-testid={`amount-${s.id}`}>
                    {formatYen(s.amount)}
                  </output>
                )}
              </div>
              {!s.locked && (
                <div
                  role="slider"
                  tabIndex={enabled ? 0 : -1}
                  aria-label={s.name}
                  aria-valuemin={0}
                  aria-valuemax={budget}
                  aria-valuenow={s.amount}
                  aria-valuetext={formatYen(s.amount)}
                  aria-disabled={!enabled}
                  className="fb-fader"
                  style={place(geo.faders[i])}
                  onPointerDown={(e) => onPointerDown(s, e)}
                  onPointerMove={(e) => onPointerMove(s, e)}
                  onPointerUp={onPointerEnd}
                  onPointerCancel={onPointerEnd}
                  onKeyDown={(e) => onKeyDown(s, e)}
                />
              )}
            </div>
          );
        })}
      {geo && invest.shown && (
        <button
          type="button"
          // remounts on every press, so the label's dip under his glove replays
          key={hits}
          className={`fb-redbtn${invest.ready ? " fb-redbtn-ready" : ""}${invest.locked ? " fb-redbtn-locked" : ""}${hits ? " fb-redbtn-hit" : ""}`}
          style={place(geo.button)}
          disabled={invest.disabled}
          aria-disabled={invest.locked || undefined}
          aria-label={invest.ariaLabel}
          onClick={() => {
            bayRef.current?.press();
            setHits((n) => n + 1);
            invest.onPress();
          }}
        >
          <span className="fb-redbtn-label">{invest.label}</span>
        </button>
      )}
      {geo && latch && lockText && (
        <LockOverlay geo={geo} text={lockText} opening={latch === "opening"} />
      )}
      {geo && info && (
        <div className="fb-info-wrap" style={{ left: geo.content.left, width: geo.content.width, top: geo.tanks[0].top - 6 }}>
          {info}
        </div>
      )}
      <div ref={barRef} className="fb-bar" style={geo ? { left: geo.content.left, width: geo.content.width } : undefined}>
        {bar}
      </div>
    </div>
  );
}

// Investing isn't open: a steel locking bar is clamped across the faders
// with a padlock and a tag hanging off it, and a hinged cover with its own
// padlock sits over the red button. When investing opens, the padlocks spring
// open, the bar drops away and the cover flips up.
function LockOverlay({ geo, text, opening }: { geo: BayGeometry; text: { title: string; sub: string }; opening: boolean }) {
  const f = geo.faders;
  if (!f.length) return null;
  const left = Math.min(...f.map((b) => b.left)) - 10,
    right = Math.max(...f.map((b) => b.left + b.width)) + 10,
    mid = (geo.faderTop + geo.faderBottom) / 2;
  const b = geo.button;
  return (
    <div className={`fb-lock${opening ? " fb-lock-opening" : ""}`} aria-hidden="true">
      <div className="fb-lockbar" style={{ left, width: right - left, top: mid - 9 }}>
        <span className="fb-lockbar-clamp fb-lockbar-clamp-l" />
        <span className="fb-lockbar-clamp fb-lockbar-clamp-r" />
        <div className="fb-lockbar-hang">
          <Padlock className="fb-padlock" />
          <p className="fb-locktag">
            <b>{text.title}</b>
            <span>{text.sub}</span>
          </p>
        </div>
      </div>
      <div className="fb-cover" style={{ left: b.left - 4, top: b.top - 4, width: b.width + 8, height: b.height + 8 }}>
        <Padlock className="fb-padlock fb-cover-lock" />
      </div>
    </div>
  );
}
