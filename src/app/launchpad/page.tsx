"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe } from "@/actions/attendee";
import { GeneralTalk } from "@/components/launchpad/GeneralTalk";
import { LaunchTour, TOUR_KEY } from "@/components/launchpad/LaunchTour";
import { QrMark, QrSheet } from "@/components/launchpad/QrSheet";
import { startRedSky } from "@/components/launchpad/redSky";
import { createScene, type LaunchBeat, type Scene, type SceneStart, type TargetId, type TourSpot } from "@/components/launchpad/scene";
import { useAttendeeQuery } from "@/lib/identity";
import { INTERN_TYPE_KEY, isArchetypeId } from "@/lib/interntype";
import { investedKey, launchedKey, readStored, useStoredValue, writeStored } from "@/lib/storage";
import { useEventState } from "@/lib/useEventState";

const PATHS = ["/invest", "/pitch", "/guess", "/dashboard", "/timeline", "/internships"];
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
  const sceneRef = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [talking, setTalking] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const qrChipRef = useRef<HTMLButtonElement>(null);
  // Back to the chip that opened it, so keyboard and screen-reader users don't lose their place.
  const closeQr = useCallback(() => {
    setQrOpen(false);
    qrChipRef.current?.focus();
  }, []);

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

  // Doors light up as the evening reaches each part (whole room, not per phone):
  // Screening, Pitch and Invest.
  const revealed = !!state?.investing_revealed;
  const screeningLit = !!state && (state.guessing_open || state.quiz_revealed || state.current_pitch !== null || state.recall_closed.length > 0 || state.investing_open || revealed);
  const pitchLit = !!state && (state.current_pitch !== null || state.recall_closed.length > 0 || state.investing_open || revealed);
  const investLit = !!state && (state.investing_open || revealed);
  const lit = useMemo(() => {
    const ids = new Set<TargetId>();
    if (screeningLit) ids.add("quiz");
    if (pitchLit) ids.add("pitch");
    if (investLit) ids.add("invest");
    return ids;
  }, [screeningLit, pitchLit, investLit]);
  const litRef = useRef(lit);
  useEffect(() => {
    litRef.current = lit;
    sceneRef.current?.setLit(lit);
  }, [lit]);

  // Lift-off at the investing reveal (2026-12-15): the astronaut boards through
  // the Dashboard door, 3, 2, 1, lift-off and fireworks (`gone`: the rocket
  // has left). Then the phone moves into the Dashboard, the cockpit in flight,
  // and stays there: the General calls in on its screen with his farewell.
  const [beat, setBeat] = useState<LaunchBeat | null>(null);
  const [gone, setGone] = useState(false);
  const launching = beat !== null || gone;
  const epoch = state?.event_epoch;
  const launchStarted = useRef(false);
  const launched = useStoredValue(epoch !== undefined ? launchedKey(epoch) : null) === "1";
  useEffect(() => {
    // `ready` = the astronaut is on the pad, so the scene exists and can fly.
    // Not while the QR card is up.
    if (!ready || !revealed || qrOpen || epoch === undefined || launchStarted.current || readStored(launchedKey(epoch))) return;
    const scene = sceneRef.current;
    if (!scene) return;
    launchStarted.current = true;
    // No cleanup cancel: launching hides the doors, which flips `ready` and
    // re-runs this effect. A scene that was torn down meanwhile is skipped.
    void scene.launch(setBeat).then(async () => {
      if (sceneRef.current !== scene) {
        launchStarted.current = false; // left mid-launch: it plays again next time
        return;
      }
      setBeat(null);
      setGone(true);
      // a moment of fireworks over the empty pad, then into the cockpit
      await new Promise((r) => setTimeout(r, 1800));
      writeStored(launchedKey(epoch), "1");
    });
  }, [ready, revealed, qrOpen, epoch]);
  // Once lifted off, the launch pad is gone for this phone: straight to the
  // Dashboard (this also catches every room's Exit and the tab bar's Home).
  useEffect(() => {
    if (revealed && launched) router.replace("/dashboard#results");
  }, [revealed, launched, router]);
  // First visit on this phone: once the astronaut stands on the pad, the
  // General gives a short tour while the camera pans to each part.
  const [touring, setTouring] = useState(false);
  useEffect(() => {
    if (!ready || launching || qrOpen || talking || readStored(TOUR_KEY)) return;
    if (sceneRef.current?.tourStart()) setTouring(true);
  }, [ready, launching, qrOpen, talking]);
  const [tourSpot, setTourSpot] = useState<TourSpot | null>(null);
  const tourLook = useCallback((spot: TourSpot) => {
    setTourSpot(spot);
    sceneRef.current?.tourLook(spot);
  }, []);
  const endTour = useCallback(() => {
    writeStored(TOUR_KEY, "1");
    setTouring(false);
    setTourSpot(null);
    sceneRef.current?.tourEnd();
  }, []);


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
      onReady: (on) => {
        if (on) markIntroSeen();
        setReady(on);
      },
      // Once this phone has its intern card, the General skips the talk and opens it.
      onTalk: () => {
        if (isArchetypeId(readStored(INTERN_TYPE_KEY))) void sceneRef.current?.endTalk(true);
        else setTalking(true);
      },
      onEnter: ({ id, path }) => {
        lastRoom = id;
        router.push(path);
      },
    });
    scene.setLive(liveRef.current);
    scene.setLit(litRef.current);
    sceneRef.current = scene;
    return () => {
      scene.destroy();
      stopSky();
      sceneRef.current = null;
      setReady(false);
      setTalking(false);
      setQrOpen(false);
      setBeat(null);
      setGone(false);
      setTouring(false);
    };
  }, [router]);

  const me = result?.ok ? result.data : null;

  return (
    <div className="lp-scene">
      <h1 className="sr-only">Launch pad</h1>
      {/* JVA red sky: a CSS gradient, with the animated WebGL swirl on top when available */}
      <div ref={skyRef} className="lp-sky" aria-hidden="true">
        <i />
      </div>
      <canvas
        ref={canvasRef}
        className="lp-canvas"
        aria-label="Pixel launch pad with a rocket. Tap a part of the rocket, or its label, to visit that section. A general in green stands beside the rocket: tap him to hear about the Internship Board."
      />
      <nav ref={tagsRef} aria-label="Rocket sections" className="lp-tags lp-tags-off" />

      {/* the tour's QR step shows the chip again, pulsing, with an arrow at it */}
      <header
        className={`lp-hud${launching || (touring && tourSpot !== "qr") ? " lp-hud-off" : ""}${touring && tourSpot === "qr" ? " lp-hud-tour" : ""}`}
      >
        {/* The name chip is also the QR card button: always on the pad, one tap away. */}
        {me && (
          <button ref={qrChipRef} type="button" className="lp-chip lp-px lp-chip-qr" aria-haspopup="dialog" onClick={() => setQrOpen(true)}>
            {/* only the name is cut short (…); the role always shows */}
            <span className="lp-chip-who">
              <span className="lp-chip-name">{me.name}</span>
              <span className="lp-chip-role">
                · <b>{me.role}</b>
              </span>
            </span>
            <span className="lp-chip-qrtag">
              <QrMark />
              My QR
            </span>
          </button>
        )}
        {me && touring && tourSpot === "qr" && <i className="lp-qr-point" aria-hidden="true" />}
      </header>

      {qrOpen && me && <QrSheet name={me.name} onClose={closeQr} />}

      {beat !== null && (
        <div className="lp-count" role="status">
          <small>Investing closed · results are in</small>
          <p key={beat} className={beat === "liftoff" ? "lp-count-go" : undefined}>
            {beat === "liftoff" ? "Liftoff!" : beat}
          </p>
        </div>
      )}

      {touring && <LaunchTour onLook={tourLook} onDone={endTour} />}

      {talking && (
        <GeneralTalk
          onDone={(open) => {
            setTalking(false);
            void sceneRef.current?.endTalk(open);
          }}
        />
      )}
    </div>
  );
}

