"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { startCockpit } from "@/components/cockpit/room";

// The room behind a page: a pixel-art rocket cockpit (canvas) with the page
// itself on the big screen. Used by the badge page (/dashboard).
// Styles: the ck- classes in globals.css.
export function CockpitRoom({ children }: { children: ReactNode }) {
  const roomRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const flickerRef = useRef<HTMLDivElement>(null);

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

  return (
    <div ref={roomRef} className="ck-room">
      {/* Pixel fonts for this screen; React moves these into <head>. */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400..700&family=Silkscreen:wght@400;700&display=swap"
        precedence="default"
      />
      <canvas ref={canvasRef} className="ck-canvas" aria-hidden="true" />
      <div ref={screenRef} className="ck-screen">
        <div className="ck-scroll">{children}</div>
        <div className="ck-glass" aria-hidden="true" />
        <div ref={flickerRef} className="ck-flicker" aria-hidden="true" />
        <div className="ck-boot" aria-hidden="true" />
      </div>
    </div>
  );
}
