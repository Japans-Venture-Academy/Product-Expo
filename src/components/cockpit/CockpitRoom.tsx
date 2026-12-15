"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import { startCockpit } from "@/components/cockpit/room";

// The room behind a page: a pixel-art rocket cockpit (canvas) with the page
// itself on the big screen. Used by the badge page (/dashboard).
// `top` is the screen's fixed top bar (it never scrolls); `children` scroll
// under it. Change `view` (the tab on screen) to jump back to the top.
// Styles: the ck- classes in globals.css.
// `exit={false}` hides the Exit: after the rocket's lift-off the phone stays here.
export function CockpitRoom({ top, view, exit = true, children }: { top?: ReactNode; view?: string; exit?: boolean; children: ReactNode }) {
  const roomRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const flickerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Runs only while the page is on screen: Cache Components hides the page
  // after navigating away, which runs this cleanup.
  useEffect(() => {
    const room = roomRef.current,
      canvas = canvasRef.current,
      screen = screenRef.current,
      flicker = flickerRef.current;
    if (!room || !canvas || !screen || !flicker) return;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    return startCockpit({ room, canvas, screen, flicker, reduceMotion });
  }, []);

  // A new tab starts at its top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [view]);

  // "Scroll" hint: shown while the page is at the top and more of it is below
  // (the content loads in after the room, so it is re-checked when it grows).
  useEffect(() => {
    const screen = screenRef.current,
      scroller = scrollRef.current;
    if (!screen || !scroller) return;
    const update = () => {
      const below = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
      screen.toggleAttribute("data-more", below > 40 && scroller.scrollTop < 40);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={roomRef} className="ck-room">
      {/* Pixel fonts for this screen; React moves these into <head>. */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400..700&family=Space+Mono:wght@400;700&display=swap"
        precedence="default"
      />
      <canvas ref={canvasRef} className="ck-canvas" aria-hidden="true" />
      <div ref={screenRef} className="ck-screen">
        {top && <div className="ck-top">{top}</div>}
        <div ref={scrollRef} className="ck-scroll">
          <div>{children}</div>
        </div>
        <div className="ck-glass" aria-hidden="true" />
        <div ref={flickerRef} className="ck-flicker" aria-hidden="true" />
        <div className="ck-boot" aria-hidden="true" />
        <div className="ck-more" aria-hidden="true">
          Scroll
          <svg viewBox="0 0 7 4" shapeRendering="crispEdges">
            <path d="M0 0h7v1H0zM1 1h5v1H1zM2 2h3v1H2zM3 3h1v1H3z" />
          </svg>
        </div>
      </div>
      {/* The way out, the same as in the other rooms: back to the launch pad,
          where the astronaut steps out of this door. */}
      {exit && (
        <Link href="/launchpad" className="fb-exit ck-exit">
          <svg className="fb-exit-arrow" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
            <path d="M3 0h1v1H3zM2 1h2v1H2zM1 2h3v1H1zM0 3h4v1H0zM1 4h3v1H1zM2 5h2v1H2zM3 6h1v1H3z" />
          </svg>
          Exit
        </Link>
      )}
    </div>
  );
}
