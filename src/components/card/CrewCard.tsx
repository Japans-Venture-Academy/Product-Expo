"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { CardView } from "@/actions/attendee";
import { PixelAstronaut } from "@/components/PixelAstronaut";
import { instagramUrl } from "@/lib/validation";

// The public QR card (/card), 2026-12-14: the attendee's crew record on a
// glass terminal: see-through smoked glass held by a pixel-art metal bar at
// the top and the bottom (end blocks with drilled holes stepping into a slim
// rail), standing on a red planet (landscape and angled on wide screens,
// straight-on on phones). The page itself never scrolls: the device fills
// the screen and only the glass scrolls, with a "Scroll" hint while there is
// more below. The fields type themselves in when the page opens (a filled-in
// form: name on a line, role ticked, details on underlined fields, personal
// log on ruled lines, links under Socials); registered scanners then get the
// questions to ask, and strangers the "Join here" line, on the same glass. Only public card fields; the name is the page's h1;
// the links are named "LinkedIn" / "Instagram @handle". Styles: cc- and xb-
// classes in globals.css.

export type Brief = { title: string; questions: string[] };

type Props = {
  card: CardView;
  cardId: string;
  /** Questions for registered scanners, if any. */
  briefing?: Brief | null;
  /** Anything to show at the very end (the "Join here" line). */
  extra?: ReactNode;
};

const ROLES = ["founder", "investor", "student"] as const;
const ROLE: Record<CardView["role"], string> = {
  student: "Student",
  investor: "Investor",
  founder: "Founder",
};

/** A short file number from the card id (it is already in the card's link), e.g. 3AE7-1CB9. */
export function fileNumber(cardId: string) {
  return cardId
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase()
    .replace(/^(.{4})/, "$1-");
}

export function CrewCard({ card, cardId, briefing, extra }: Props) {
  const no = fileNumber(cardId);
  // "Scroll" shows while the glass has more below what is on screen.
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = scroller.current;
    if (el) setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 12);
  }, []);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const watch = new ResizeObserver(check);
    watch.observe(el);
    for (const child of Array.from(el.children)) watch.observe(child);
    return () => watch.disconnect();
  }, [check, briefing, extra]);
  let step = 0;
  const typed = () => ({ "--s": step++ }) as CSSProperties;
  const links: { href: string; label: string; value: string }[] = [];
  if (card.linkedin) links.push({ href: card.linkedin, label: "LinkedIn", value: "" });
  if (card.instagram)
    links.push({
      href: instagramUrl(card.instagram),
      label: "Instagram",
      value: `@${card.instagram}`,
    });

  return (
    <div className="cc">
      <div className="cc-stage">
        <div className="cc-device">
          <PixelBar side="top" />
          <article className="cc-card" aria-labelledby="cc-name">
            <div className="cc-scroll" ref={scroller} onScroll={check}>
              <header className="cc-top">
                <span className="cc-brand">
                  <b>JVA</b> Crew registry
                </span>
                <span className="cc-live">
                  <i aria-hidden="true" /> Live
                </span>
              </header>

              <div className="cc-id">
                <div className="cc-photo" aria-hidden="true">
                  <PixelAstronaut size={66} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="cc-label">Name</p>
                  <h1 id="cc-name" className="cc-name cc-typed" style={typed()}>
                    {card.name}
                  </h1>
                  <p className="cc-status">
                    <i aria-hidden="true" /> Active crew <span>No. {no}</span>
                  </p>
                </div>
              </div>

              <div className="cc-field cc-f-role">
                <p className="cc-label">Designation</p>
                <p className="sr-only">{ROLE[card.role]}</p>
                <ul className="cc-checks" aria-hidden="true">
                  {ROLES.map((r) => (
                    <li key={r} className={r === card.role ? "is-on" : undefined}>
                      <i />
                      {ROLE[r]}
                    </li>
                  ))}
                </ul>
              </div>

              <div className={card.startupName ? "cc-row cc-f-org" : "cc-f-org"}>
                <div className="cc-field">
                  <p className="cc-label">School / Company</p>
                  <p className="cc-value cc-typed" style={typed()}>
                    {card.organization || "Independent"}
                  </p>
                </div>
                {card.startupName && (
                  <div className="cc-field">
                    <p className="cc-label">Startup</p>
                    <p className="cc-value cc-typed" style={typed()}>
                      {card.startupName}
                    </p>
                  </div>
                )}
              </div>

              {card.intro && (
                <div className="cc-field cc-f-log">
                  <p className="cc-label">Personal log</p>
                  <p className="cc-log cc-typed" style={typed()}>
                    {card.intro}
                  </p>
                </div>
              )}

              <div className="cc-field cc-f-links">
                <p className="cc-label">Socials</p>
                {links.length ? (
                  <ul className="cc-links">
                    {links.map((l) => (
                      <li key={l.label}>
                        <a href={l.href} target="_blank" rel="noopener noreferrer">
                          <span>
                            {l.label}
                            {l.value && <b> {l.value}</b>}
                          </span>
                          <i aria-hidden="true">↗</i>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="cc-none">{card.name} hasn&apos;t shared any social links.</p>
                )}
              </div>

              {briefing && (
                <section className="xb" aria-labelledby="xb-title">
                  <h2 id="xb-title" className="xb-title">
                    {briefing.title}
                  </h2>
                  <ol className="xb-list">
                    {briefing.questions.map((q, i) => (
                      <li key={q}>
                        <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                        {q}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {extra && <div className="cc-extra">{extra}</div>}

              <footer className="cc-foot" aria-hidden="true">
                <span>Issued · JVA Product Expo</span>
                <span>15.12.2026</span>
              </footer>
            </div>
            <p className={more ? "cc-more is-on" : "cc-more"} aria-hidden="true">
              Scroll
              <svg viewBox="0 0 7 4" shapeRendering="crispEdges" fill="currentColor">
                <path d="M0 0h7v1H0zM1 1h5v1H1zM2 2h3v1H2zM3 3h1v1H3z" />
              </svg>
            </p>
          </article>
          <PixelBar side="bot" />
        </div>
        <div className="cc-shadow" aria-hidden="true" />
      </div>

      <div className="cc-planet" aria-hidden="true" />
    </div>
  );
}

// --- the pixel-art bars -------------------------------------------------
// One bar = a left end block (SVG, drawn pixel by pixel), a rail that
// stretches (CSS stripes, one per pixel row, matching the block) and the
// same block mirrored on the right. The block is a 24 × 12 pixel map: a
// thick block with drilled holes and a red light that steps down, stair by
// stair, into the 5-row rail on the glass side. Shading is worked out from
// the shape (outline, top highlight, body bands, bottom shadow), so the
// bottom bar is the same shape flipped but still lit from above.

const W = 24;
const H = 12;
const RAIL = 5;
const EDGE = [15, 15, 15, 15, 17, 19, 21]; // block width per row above the rail
const C = {
  outline: "#17141a",
  hi: "#ffffff",
  light: "#e4e7eb",
  mid: "#c3c8cf",
  dark: "#9ba2ab",
  shadow: "#6a717b",
  hole: "#2b2730",
  led: "#ff3b30",
  ledHi: "#ffb0a8",
} as const;

/** The top bar's left block, rail along its bottom rows. */
function blockTop(x: number, y: number): boolean {
  if (y < 0 || y >= H || x < 0) return false;
  if (x >= W) return y >= H - RAIL; // the rail carries on
  if (y >= H - RAIL) return !(x === 0 && y === H - 1);
  if (x > EDGE[y]) return false;
  if ((y === 0 && x < 2) || (y === 1 && x < 1)) return false;
  return true;
}
const HOLES = new Set<string>();
for (const [y, start] of [
  [2, 3],
  [4, 4],
  [6, 3],
] as const)
  for (let x = start; x <= 11; x += 2) HOLES.add(`${x},${y}`);

function shade(
  mask: (x: number, y: number) => boolean,
  x: number,
  y: number,
  top: boolean,
): string | null {
  if (!mask(x, y)) return null;
  if (!mask(x - 1, y) || !mask(x + 1, y) || !mask(x, y - 1) || !mask(x, y + 1)) return C.outline;
  const ty = top ? y : H - 1 - y; // position in the top bar's own map
  if (HOLES.has(`${x},${ty}`)) return C.hole;
  if (ty === 3 && (x === 13 || x === 14)) return x === 13 ? C.ledHi : C.led;
  if (!mask(x, y - 2) || !mask(x - 2, y)) return C.hi;
  if (!mask(x, y + 2)) return C.shadow;
  return y < 4 ? C.light : y < 8 ? C.mid : C.dark;
}

function PixelBar({ side }: { side: "top" | "bot" }) {
  const top = side === "top";
  const mask = (x: number, y: number) => blockTop(x, top ? y : H - 1 - y);
  const rects: { x: number; y: number; w: number; c: string }[] = [];
  for (let y = 0; y < H; y++) {
    let run: { x: number; c: string } | null = null;
    for (let x = 0; x <= W; x++) {
      const c = x < W ? shade(mask, x, y, top) : null;
      if (run && c !== run.c) {
        rects.push({ x: run.x, y, w: x - run.x, c: run.c });
        run = null;
      }
      if (c && !run) run = { x, c };
    }
  }
  // the rail: the same rows as far from the block as can be
  const railMask = (_x: number, y: number) => (top ? y >= H - RAIL : y < RAIL) && y >= 0 && y < H;
  const stops = Array.from({ length: H }, (_, y) => {
    const c = shade(railMask, 50, y, top) ?? "transparent";
    return `${c} ${((y / H) * 100).toFixed(3)}% ${(((y + 1) / H) * 100).toFixed(3)}%`;
  });
  const block = (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges">
      {rects.map((r) => (
        <rect key={`${r.x},${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  );
  return (
    <div className={`cc-bar cc-bar-${side}`} aria-hidden="true">
      {block}
      <span
        className="cc-rail"
        style={{ backgroundImage: `linear-gradient(180deg, ${stops.join(", ")})` }}
      >
        <i style={{ top: `${((top ? H - 3 : 2) / H) * 100}%` }} />
      </span>
      <span className="cc-mirror">{block}</span>
    </div>
  );
}
