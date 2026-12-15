"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

import type { Archetype } from "@/content/interntype";

import { type PortraitHandle } from "./General";
import { InternCard } from "./InternCard";
import { BoardPage, CompanyPage } from "./NextSteps";
import { FIST_GRIP, GeneralFist, TypeIcon } from "./sprites";

// The result: one pixel iPad the General hands you. Three pages side by side
// that you swipe between: "Find your internship" on the left, your intern card
// in the middle (where it opens) and "You're in good company" on the right.
// No buttons on the iPad itself: the status bar (time, signal, battery) is on
// the screen, tapping either side of it turns the page too (the pages peek
// sideways until you do), and every button of the page (Browse internships, Tap to flip,
// Retake the quiz) is on the screen. A notification drops in once it is yours.
//
// The hand-over: his hand comes up from behind his dialogue box holding the
// iPad up beside his face (thumb on the front), shows it for a beat, and it
// flies to you while his hand sinks back behind the box.
// Styles: the ib-pad- classes in globals.css.

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAGES = ["Find your internship", "Your intern card", "You're in good company"];
const MIDDLE = 1;

export function Tablet({
  type,
  general,
  handOver,
  held = false,
  onHeld,
  onRetake,
}: {
  type: Archetype;
  /** his portrait: the iPad starts in his hand under it */
  general: RefObject<PortraitHandle | null>;
  /** true once he has said his line: time to hand it over */
  handOver: boolean;
  /** already yours (quiz done on an earlier visit): no hand-over */
  held?: boolean;
  /** called once the iPad is in your hands (right away when it already was) */
  onHeld?: () => void;
  onRetake: () => void;
}) {
  // waiting: not handed over yet (hidden); flying: on its way; held: yours
  const [stage, setStage] = useState<"waiting" | "flying" | "held">(held ? "held" : "waiting");
  const [page, setPage] = useState(MIDDLE);
  // "Unlocked" drops in once, on the hand-over only (not when you come back to
  // an iPad that was already yours), and is gone for good once it has played:
  // the app keeps visited pages mounted and would replay it on every return.
  const [toast, setToast] = useState(!held);
  // until someone turns a page, the pages peek sideways to show you can swipe
  const [touched, setTouched] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const padRef = useRef<HTMLElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const homeRef = useRef<HTMLElement>(null);
  const fistRef = useRef<HTMLDivElement>(null);
  const time = useClock();

  if (handOver && stage === "waiting") setStage("flying");

  useEffect(() => {
    if (stage === "held") onHeld?.();
  }, [stage, onHeld]);

  // It opens on your card, the middle page.
  useLayoutEffect(() => {
    const el = pagesRef.current;
    if (el) el.scrollLeft = el.clientWidth * MIDDLE;
  }, []);

  // While the swipe hint plays, page snapping is off, so if the screen changes
  // size (phone turned, window resized) the pages would end up between two.
  // Keep the middle page lined up until someone turns a page.
  useEffect(() => {
    const el = pagesRef.current;
    if (!el || touched) return;
    const ro = new ResizeObserver(() => {
      el.scrollLeft = el.clientWidth * MIDDLE;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [touched]);

  // The card page never scrolls: shrink the card until it and "Retake the
  // quiz" fit (the iPad grows once the General leaves, and the card with it).
  // Only on the result screen, where the page has a fixed height.
  useLayoutEffect(() => {
    const page = homeRef.current;
    const card = page?.querySelector<HTMLElement>(".it-card");
    if (!page || !card || !page.closest(".ib-result")) return;
    const retake = page.querySelector<HTMLElement>(".ib-pad-retake");
    const fit = () => {
      const ps = getComputedStyle(page);
      const room = page.clientHeight - parseFloat(ps.paddingTop) - parseFloat(ps.paddingBottom);
      const below = retake ? retake.offsetHeight + parseFloat(getComputedStyle(retake).marginTop) : 0;
      const h = card.offsetHeight; // its size before the scale
      if (!h || !room) return;
      const s = Math.min(1, Math.max(0.5, (room - below) / h));
      page.style.setProperty("--fit", s.toFixed(3));
      page.style.setProperty("--card-h", `${h}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(page);
    ro.observe(card);
    return () => ro.disconnect();
  }, []);

  const go = (p: number) => {
    setTouched(true);
    const el = pagesRef.current;
    if (el) el.scrollTo({ left: el.clientWidth * p, behavior: reduced() ? "auto" : "smooth" });
  };

  const onScroll = () => {
    const el = pagesRef.current;
    if (!el || !el.clientWidth) return;
    const at = el.scrollLeft / el.clientWidth;
    screenRef.current?.style.setProperty("--sx", at.toFixed(3)); // the wallpaper drifts along
    const p = Math.round(at);
    setPage(p);
    if (p !== MIDDLE) setTouched(true);
  };

  useLayoutEffect(() => {
    if (stage !== "flying") return;
    const wrap = wrapRef.current,
      pad = padRef.current,
      fist = fistRef.current,
      face = general.current?.el;
    if (!wrap || !pad || !fist || !face || reduced()) {
      setStage("held");
      return;
    }
    const w = wrap.getBoundingClientRect();
    const f = face.getBoundingClientRect();
    // On the result screen the iPad can be shown smaller (CSS scale) and moved
    // down (CSS translate) while he is there; the flight below is drawn inside
    // that, so turn screen pixels into the iPad's own: divide by the scale.
    const ps = getComputedStyle(pad);
    const k = ps.scale === "none" ? 1 : parseFloat(ps.scale) || 1;
    const ty = ps.translate === "none" ? 0 : parseFloat(ps.translate.split(" ")[1] ?? "0") || 0;
    const s = 52 / (w.width * k); // the iPad in his hand is 52px wide on screen
    const miniH = (w.height * 52) / w.width;
    // his hand, in the iPad's own coordinates: at his shoulder, so it is held
    // up beside his face; the wrist is hidden behind the box
    const hx = f.left - 20 - w.left;
    const hy = f.bottom - 44 - w.top;
    fist.style.left = `${hx}px`;
    fist.style.top = `${hy}px`;
    // the iPad's centre when held: its bottom-left corner under his thumb
    const cx = hx + FIST_GRIP.x - 8 + 26;
    const cy = hy + FIST_GRIP.y - miniH / 2;
    const dx = (cx - w.width / 2) / k,
      dy = (cy - w.height / 2 - ty) / k;
    const at = (y: number) => `translate(${dx}px, ${dy + y / k}px) scale(${s})`;
    const T = 1900;
    const fly = pad.animate(
      [
        { transform: at(64), zIndex: 0, offset: 0, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
        { transform: at(0), zIndex: 0, offset: 0.2, easing: "ease-in-out" },
        { transform: at(-5), zIndex: 0, offset: 0.31, easing: "ease-in-out" },
        { transform: at(0), zIndex: 0, offset: 0.42 },
        { transform: at(0), zIndex: 6, offset: 0.43, easing: "cubic-bezier(0.25, 0.85, 0.35, 1.06)" },
        { transform: "none", zIndex: 6, offset: 1 },
      ],
      { duration: T, fill: "backwards" },
    );
    const hold = fist.animate(
      [
        { transform: "translateY(64px)", offset: 0, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
        { transform: "translateY(0)", offset: 0.2, easing: "ease-in-out" },
        { transform: "translateY(-5px)", offset: 0.31, easing: "ease-in-out" },
        { transform: "translateY(0)", offset: 0.43, easing: "ease-out" },
        { transform: "translateY(10px)", offset: 0.52, easing: "ease-in" },
        { transform: "translateY(80px)", offset: 0.75 },
        { transform: "translateY(80px)", offset: 1 },
      ],
      { duration: T, fill: "both" },
    );
    fly.onfinish = () => setStage("held");
    return () => {
      fly.cancel();
      hold.cancel();
    };
  }, [stage, general]);

  return (
    <div ref={wrapRef} className={`ib-pad-wrap ib-pad-${stage}`} style={{ "--c": type.color } as CSSProperties}>
      <section ref={padRef} className="ib-pad" aria-label="Your intern iPad">
        <span className="ib-pad-cam" aria-hidden="true" />
        <span className="ib-pad-key ib-pad-key-top" aria-hidden="true" />
        <span className="ib-pad-key ib-pad-key-side" aria-hidden="true" />
        <div ref={screenRef} className="ib-pad-screen">
          <div className="ib-pad-wall" aria-hidden="true" />

          <div className="ib-pad-status" aria-hidden="true">
            <span>{time}</span>
            <span className="ib-pad-icons">
              <span className="ib-pad-signal">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="ib-pad-wifi" />
              <span className="ib-pad-batt" />
            </span>
          </div>

          {stage === "held" && toast && (
            <div className="ib-pad-toast" aria-hidden="true" onAnimationEnd={() => setToast(false)}>
              <span className="ib-pad-toast-icon">
                <TypeIcon id={type.id} scale={2} />
              </span>
              <span>
                <b>Intern card · now</b>
                Unlocked: {type.name}
              </span>
            </div>
          )}

          {/* Swipe (or scroll with the arrow keys once focused) between the three pages. */}
          <div
            ref={pagesRef}
            className={`ib-pad-pages ${stage === "held" && !touched ? "ib-pad-peek" : ""}`}
            onScroll={onScroll}
            onPointerDown={() => setTouched(true)}
            onWheel={() => setTouched(true)}
            onKeyDown={() => setTouched(true)}
            tabIndex={0}
            role="region"
            aria-label="Three pages: swipe sideways or tap the sides"
          >
            <article className="ib-pad-page" aria-label={PAGES[0]}>
              <BoardPage type={type} />
            </article>
            <article ref={homeRef} className="ib-pad-page ib-pad-home" aria-label={PAGES[1]}>
              <InternCard type={type} ready={stage === "held"} />
              <button type="button" className="ib-pad-retake" onClick={onRetake}>
                Retake the quiz
              </button>
            </article>
            <article className="ib-pad-page" aria-label={PAGES[2]}>
              <CompanyPage type={type} />
            </article>
          </div>

          <div className="ib-pad-foot" aria-hidden="true">
            <div className="ib-pad-dots">
              {PAGES.map((p, i) => (
                <i key={p} className={i === page ? "on" : undefined} />
              ))}
            </div>
            <span className="ib-pad-bar" />
          </div>
        </div>
        {/* Invisible tap zones on the sides of the iPad: tapping one turns the page. */}
        {page > 0 && (
          <button type="button" className="ib-pad-side ib-pad-side-l" aria-label={`Back: ${PAGES[page - 1]}`} onClick={() => go(page - 1)}></button>
        )}
        {page < PAGES.length - 1 && (
          <button type="button" className="ib-pad-side ib-pad-side-r" aria-label={`Next: ${PAGES[page + 1]}`} onClick={() => go(page + 1)}></button>
        )}
      </section>
      <div ref={fistRef} className="it-fist" aria-hidden="true">
        <GeneralFist />
      </div>
    </div>
  );
}

/** The time on the iPad's status bar, like a real one (24-hour, venue time on the phone). */
function useClock() {
  const fmt = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const [time, setTime] = useState(fmt);
  useEffect(() => {
    const id = window.setInterval(() => setTime(fmt()), 15000);
    return () => window.clearInterval(id);
  }, []);
  return time;
}
