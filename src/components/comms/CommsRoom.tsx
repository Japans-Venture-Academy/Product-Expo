"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

import { startComms, type Comms } from "@/components/comms/room";

// The comms deck around the Pitch Meeting page: the room canvas behind the
// whole page (room.ts), the page itself in a column on top, the desk zone at
// the bottom with the microphone's tap area and the Exit. The page scrolls
// like any other page. Styles: the cd- classes in globals.css.
export function CommsRoom({
  onAir,
  alert,
  mic,
  onMic,
  commsRef,
  children,
}: {
  onAir: boolean;
  alert: boolean;
  /** The microphone: "loading" hides its card. */
  mic: "open" | "closed" | "loading";
  /** Tapping the mic: the page focuses its text box. No recording. */
  onMic?: () => void;
  /** The room, for the page to make him type or cheer. */
  commsRef?: RefObject<Comms | null>;
  children: ReactNode;
}) {
  const roomRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pilotRef = useRef<HTMLCanvasElement>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const comms = useRef<Comms | null>(null);
  const lamps = useRef({ onAir, alert });

  // Runs only while the page is on screen: Next keeps it mounted (hidden)
  // after you leave, which runs the cleanup, and runs this again on return.
  useEffect(() => {
    const room = roomRef.current,
      canvas = canvasRef.current,
      pilot = pilotRef.current,
      desk = deskRef.current;
    if (!room || !canvas || !pilot || !desk) return;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = startComms({ room, canvas, pilot, desk, reduceMotion, state: lamps.current });
    comms.current = c;
    if (commsRef) commsRef.current = c;
    return () => {
      c.stop();
      comms.current = null;
      if (commsRef) commsRef.current = null;
    };
  }, [commsRef]);

  // the ON AIR sign or the red alert changed: relight the room
  useEffect(() => {
    const changed = lamps.current.onAir !== onAir || lamps.current.alert !== alert;
    lamps.current = { onAir, alert };
    if (changed) comms.current?.set({ onAir, alert });
  }, [onAir, alert]);

  function tapMic() {
    comms.current?.toMic();
    onMic?.();
  }

  return (
    <div ref={roomRef} className={`cd-room${onAir ? " cd-room-air" : ""}`}>
      <canvas ref={canvasRef} className="cd-canvas" aria-hidden="true" />
      {alert && <div className="cd-alarm" aria-hidden="true" />}
      <div className="cd-col">
        {children}
        <div ref={deskRef} className="cd-desk">
          {/* The way out: back to the launch pad, where the astronaut steps out of the Pitch door. */}
          <Link href="/launchpad" className="fb-exit cd-exit">
            <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
            </svg>
            Exit
          </Link>
        </div>
      </div>
      {mic !== "loading" && (
        <>
          {/* the lit sign built into his desk: the real button */}
          <button type="button" className="cd-sign" disabled={mic === "closed"} onClick={tapMic}>
            {mic === "open" ? "Tap to type" : "Closed"}
          </button>
          {/* the microphone itself can be tapped too (same thing as the sign) */}
          <button type="button" className="cd-mic" tabIndex={-1} aria-hidden="true" disabled={mic === "closed"} onClick={tapMic} />
        </>
      )}
      {/* the astronaut, over the desk and its sign (never takes taps) */}
      <canvas ref={pilotRef} className="cd-canvas cd-pilot" aria-hidden="true" />
    </div>
  );
}
