"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { getMe } from "@/actions/attendee";
import { startRedSky } from "@/components/launchpad/redSky";
import { createScene, type Scene, type SceneStart, type TargetId } from "@/components/launchpad/scene";
import { useAttendeeQuery } from "@/lib/identity";
import { investedKey, useStoredValue } from "@/lib/storage";
import { useEventState } from "@/lib/useEventState";

const PATHS = ["/results", "/invest", "/pitch", "/guess", "/dashboard", "/timeline"];
const INTRO_SEEN_KEY = "jva:launchpad-intro";

// The section the astronaut walked into last. When the phone comes back here,
// the astronaut steps out of that door instead of walking in from the edge.
let lastRoom: TargetId | null = null;

function startFor(): SceneStart {
  if (lastRoom) return { kind: "return", id: lastRoom };
  try {
    if (sessionStorage.getItem(INTRO_SEEN_KEY)) return { kind: "stand" };
  } catch {
    // private mode etc.: just play the walk-in
  }
  return { kind: "intro" };
}

// Marked once the astronaut has finished walking in, so a reload in the same
// visit skips the walk-in.
function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // ignore
  }
}

// Home screen after registration: tap a part of the rocket and the astronaut
// walks there, goes in, and the real page for that section opens.
export default function LaunchpadPage() {
  const router = useRouter();
  const { result } = useAttendeeQuery(getMe);
  const { state } = useEventState();
  const invested = useStoredValue(state ? investedKey(state.event_epoch) : null) === "1";

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagsRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);

  // Same "live now" cues as the tab bar's red dots.
  // Booleans first, so the set only changes when a phase does (not every poll).
  const screeningLive = !!state && (state.guessing_open || state.recall_round !== null);
  const pitchLive = !!state?.qa_open;
  const investLive = !!state?.investing_open && !invested;
  const live = useMemo(() => {
    const ids = new Set<TargetId>();
    if (screeningLive) ids.add("quiz");
    if (pitchLive) ids.add("pitch");
    if (investLive) ids.add("invest");
    return ids;
  }, [screeningLive, pitchLive, investLive]);
  const liveRef = useRef(live);

  useEffect(() => {
    liveRef.current = live;
    sceneRef.current?.setLive(live);
  }, [live]);

  // The scene runs only while this page is on screen. Cache Components keeps
  // the page around (hidden) after navigating away, which runs this cleanup,
  // and runs the effect again when the phone comes back.
  useEffect(() => {
    const canvas = canvasRef.current,
      tags = tagsRef.current,
      skyHost = skyRef.current;
    if (!canvas || !tags || !skyHost) return;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stopSky = startRedSky(skyHost, reduceMotion);
    PATHS.forEach((p) => router.prefetch(p));
    const scene = createScene({
      canvas,
      tags,
      start: startFor(),
      reduceMotion,
      hud: hudRef.current,
      onReady: (on) => {
        if (on) markIntroSeen();
        setReady(on);
      },
      onEnter: ({ id, path }) => {
        lastRoom = id;
        router.push(path);
      },
    });
    scene.setLive(liveRef.current);
    sceneRef.current = scene;
    return () => {
      scene.destroy();
      stopSky();
      sceneRef.current = null;
      setReady(false);
    };
  }, [router]);

  const me = result?.ok ? result.data : null;

  return (
    <div className="lp-scene">
      {/* Pixel fonts for this screen only; React moves these into <head>.
          The rest of the app uses Satoshi, so they don't belong in the layout. */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600&family=Silkscreen:wght@400;700&display=swap"
        precedence="default"
      />

      <h1 className="sr-only">Launch pad</h1>
      {/* JVA red sky: a CSS gradient, with the animated WebGL swirl on top when available */}
      <div ref={skyRef} className="lp-sky" aria-hidden="true">
        <i />
      </div>
      <canvas
        ref={canvasRef}
        className="lp-canvas"
        aria-label="Pixel launch pad with a rocket. A cloud says: tap the sky to make your astronaut hurry. Tap a part of the rocket, or its label, to visit that section."
      />
      <nav ref={tagsRef} aria-label="Rocket sections" className="lp-tags lp-tags-off" />

      <header ref={hudRef} className="lp-hud">
        <div className="lp-chip lp-px">
          <b>JVA</b> Expo
        </div>
        {me && (
          <div className="lp-chip lp-px">
            {me.name} · <b>{me.role}</b>
          </div>
        )}
      </header>

      <div className={`lp-foot ${ready ? "" : "lp-foot-off"}`}>
        <div className="lp-hint lp-px">Tap a part of the rocket</div>
        <Link href="/dashboard" className="lp-btn" tabIndex={ready ? undefined : -1}>
          My badge
        </Link>
      </div>
    </div>
  );
}
