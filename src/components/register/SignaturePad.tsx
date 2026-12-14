"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

import { readStored, writeStored } from "@/lib/storage";

// Screen pixels per pad pixel: chunky pixel ink, same as the term sheet.
const SCALE = 3;
const INK = "#1b2a4a";
const KEY = "jva:register-signature";

type Pt = { x: number; y: number };

// The signature box at the end of /register, the same pad as the term sheet
// (TermSheet.tsx, fb-pad styles). Optional and only for the look: the drawing
// stays on this phone (localStorage) and is never sent anywhere.
export function SignaturePad() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<Pt | null>(null);
  const [inked, setInked] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth / SCALE));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight / SCALE));
    const saved = readStored(KEY);
    if (!saved?.startsWith("data:image/png")) return;
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setInked(true);
    };
    img.src = saved;
  }, []);

  function save() {
    const c = canvasRef.current;
    if (c) writeStored(KEY, c.toDataURL("image/png"));
  }

  function toPad(e: PointerEvent<HTMLCanvasElement>): Pt {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return {
      x: Math.min(c.width - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * c.width))),
      y: Math.min(c.height - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * c.height))),
    };
  }

  // Bresenham: whole pixels, no smoothing.
  function ink(a: Pt, b: Pt) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = INK;
    let { x, y } = a;
    const dx = Math.abs(b.x - x);
    const dy = -Math.abs(b.y - y);
    const sx = x < b.x ? 1 : -1;
    const sy = y < b.y ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      ctx.fillRect(x, y, 1, 1);
      if (x === b.x && y === b.y) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  function clear() {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setInked(false);
    writeStored(KEY, "");
  }


  return (
    <div className="fb-sheet-sign rg-sign">
      <canvas
        ref={canvasRef}
        className="fb-pad"
        role="img"
        aria-label="Signature pad: draw your signature with your finger"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = toPad(e);
          last.current = p;
          ink(p, p);
          setInked(true);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const p = toPad(e);
          ink(last.current, p);
          last.current = p;
        }}
        onPointerUp={() => {
          last.current = null;
          save();
        }}
        onPointerCancel={() => (last.current = null)}
      />
      {!inked && (
        <span className="fb-pad-hint" aria-hidden="true">
          Sign here with your finger
        </span>
      )}
      <span className="fb-pad-line" aria-hidden="true">
        <span>×</span>
      </span>
      <div className="fb-pad-tools">
        <span className="fb-pad-label rg-label">
          Your signature
        </span>
        <button type="button" onClick={clear} disabled={!inked}>
          Clear
        </button>
      </div>
    </div>
  );
}
