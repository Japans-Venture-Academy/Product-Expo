"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import { formatYen } from "@/lib/constants";
import { readStored, writeStored } from "@/lib/storage";

export type SheetLine = { id: string; name: string; color: string; amount: number };

type Props = {
  investor: string;
  date: string;
  budget: number;
  lines: SheetLine[];
  /** Where this phone keeps the signature (localStorage), or null. */
  storageKey: string | null;
  status: "idle" | "saving" | "signed";
  error: string | null;
  onSign(): void;
  onCancel(): void;
  /** After the stamp: on to the next thing (the reasons card). */
  onContinue(): void;
};

// Screen pixels per pad pixel: a finger stroke comes out as chunky pixel ink.
const SCALE = 3;
const INK = "#1b2a4a";
// After the stamp lands, the sheet moves on by itself.
const CONTINUE_MS = 1800;

type Pt = { x: number; y: number };

// Pressing Invest brings up a paper term sheet: who, how much in each
// startup, and a pad to sign with a finger. "Sign & invest" saves. The
// signature stays on this phone (localStorage) and is never sent anywhere; it
// is filled in again the next time, so changing the split is one tap. Any
// stroke counts, and "Write my name" signs for people who can't draw (or use
// a keyboard). Styles: the fb-sheet / fb-pad / fb-stamp classes in globals.css.
export function TermSheet({
  investor,
  date,
  budget,
  lines,
  storageKey,
  status,
  error,
  onSign,
  onCancel,
  onContinue,
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<Pt | null>(null);
  const [inked, setInked] = useState(false);
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const pct = (amount: number) => (budget > 0 ? Math.round((amount / budget) * 100) : 0);

  // Size the pad's pixels to its box, and bring back this phone's signature.
  useEffect(() => {
    dialogRef.current?.focus();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth / SCALE));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight / SCALE));
    const saved = storageKey ? readStored(storageKey) : null;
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
  }, [storageKey]);

  // Move on a moment after the stamp (the latest onContinue, not the first).
  const continueRef = useRef(onContinue);
  useEffect(() => {
    continueRef.current = onContinue;
  });
  useEffect(() => {
    if (status !== "signed") return;
    const timer = setTimeout(() => continueRef.current(), CONTINUE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  // Escape: back out before signing, or skip the wait after.
  const cancelRef = useRef(onCancel);
  useEffect(() => {
    cancelRef.current = onCancel;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (status === "idle") cancelRef.current();
      else if (status === "signed") continueRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [status]);

  const locked = status !== "idle";

  function toPad(e: PointerEvent<HTMLCanvasElement>): Pt {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return {
      x: Math.min(c.width - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * c.width))),
      y: Math.min(
        c.height - 1,
        Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * c.height)),
      ),
    };
  }

  // Bresenham: whole pixels, no smoothing, like the rest of the rocket.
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
  }

  // Signs with the name in the pixel font, scaled to fit the pad.
  function writeName() {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const family = getComputedStyle(c).fontFamily;
    let size = Math.floor(c.height * 0.6);
    ctx.font = `600 ${size}px ${family}`;
    while (size > 6 && ctx.measureText(investor).width > c.width * 0.88) {
      size -= 1;
      ctx.font = `600 ${size}px ${family}`;
    }
    ctx.fillStyle = INK;
    ctx.fillText(investor, Math.round(c.width * 0.08), Math.round(c.height * 0.7));
    setInked(true);
  }

  function sign() {
    if (!inked || locked) return;
    const c = canvasRef.current;
    if (c && storageKey) writeStored(storageKey, c.toDataURL("image/png"));
    onSign();
  }

  return (
    <div className="fb-sheet-wrap">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`fb-sheet${status === "signed" ? " fb-sheet-signed" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Term sheet"
      >
        <p className="fb-sheet-kicker">JVA Fund I · Product Expo</p>
        <h2 className="fb-sheet-title">Term Sheet</h2>
        <dl className="fb-sheet-meta">
          <div>
            <dt>Investor</dt>
            <dd data-testid="sheet-investor">{investor}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{date}</dd>
          </div>
        </dl>
        <table className="fb-sheet-table">
          <thead className="sr-only">
            <tr>
              <th scope="col">Startup</th>
              <th scope="col">Amount</th>
              <th scope="col">Share of your fund</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} style={{ "--c": l.color } as CSSProperties}>
                <th scope="row">
                  <span className="fb-sheet-dot" aria-hidden="true" />
                  {l.name}
                </th>
                <td>{formatYen(l.amount)}</td>
                <td>{pct(l.amount)}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td data-testid="sheet-total">{formatYen(total)}</td>
              <td>{pct(total)}%</td>
            </tr>
          </tfoot>
        </table>
        <p className="fb-sheet-terms">
          The Investor commits the amounts above to these startups. Simulated capital, not real
          money. Open to changes until the round closes.
        </p>

        <div className="fb-sheet-sign">
          <canvas
            ref={canvasRef}
            className="fb-pad"
            role="img"
            aria-label="Signature pad: draw your signature with your finger"
            data-testid="signature-pad"
            onPointerDown={(e) => {
              if (locked) return;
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
            onPointerUp={() => (last.current = null)}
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
            <span className="fb-pad-label">Investor signature</span>
            {!locked && (
              <>
                <button type="button" onClick={writeName}>
                  Write my name
                </button>
                <button type="button" onClick={clear} disabled={!inked}>
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {error && (
          <p className="fb-sheet-error" role="alert">
            {error}
          </p>
        )}
        {status === "signed" ? (
          <div className="fb-sheet-actions">
            <p className="fb-sheet-done" role="status">
              Deal closed!
            </p>
            <button type="button" className="fb-sheet-go" onClick={onContinue}>
              Continue
            </button>
          </div>
        ) : (
          <div className="fb-sheet-actions">
            <button
              type="button"
              className="fb-sheet-cancel"
              onClick={onCancel}
              disabled={status === "saving"}
            >
              Not yet
            </button>
            <button
              type="button"
              className="fb-sheet-go"
              onClick={sign}
              disabled={!inked || status === "saving"}
            >
              {status === "saving" ? "Signing…" : "Sign & invest"}
            </button>
          </div>
        )}
        {status === "signed" && (
          <p className="fb-stamp" aria-hidden="true">
            Signed
          </p>
        )}
      </div>
    </div>
  );
}
