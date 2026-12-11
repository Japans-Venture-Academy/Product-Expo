"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";

import { getMyProgress } from "@/actions/attendee";
import { SCREENING_IDS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import { BADGE_STAMPS, earnedStamps, STAMPS, type StampId, type StampInfo } from "@/lib/stamps";
import { useEventState } from "@/lib/useEventState";

// Pixel glyphs (7×7, "#" = ink) for the stamps.
const GLYPHS: Record<string, string[]> = {
  rocket: ["...#...", "..###..", "..#.#..", "..###..", ".#####.", "##.#.##", "#..#..#"],
  lens: ["..###..", ".#...#.", ".#...#.", ".#...#.", "..####.", ".....##", "......#"],
  coin: ["..###..", ".#####.", "##.####", "##.####", "##.####", ".#####.", "..###.."],
  star: ["...#...", "...#...", "#######", ".#####.", "..###..", ".##.##.", ".#...#."],
  chat: ["#######", "#.....#", "#.#.#.#", "#.....#", "#######", ".##....", ".#....."],
  chart: [".....##", "....#.#", "#..#...", "##.#...", "#.#....", "#......", "#######"],
  eye: [".......", "..###..", ".#...#.", "#..#..#", ".#...#.", "..###..", "......."],
};
const LOCK = ["..###..", ".#...#.", ".#...#.", "#######", "###.###", "###.###", "#######"];

const GLYPH_OF: Record<StampId, string> = {
  joined: "rocket",
  screener: "lens",
  diligence: "coin",
  perfect: "star",
  asked: "chat",
  invested: "chart",
  sharpeye: "eye",
};

/** One stamp disc on its own (Exit Day Wrapped shows the row; the Deal
 *  Screening room slams the Screener one onto its card). With a `label` it is
 *  an image for screen readers. */
export function StampDisc({
  id,
  got,
  color,
  size,
  className = "",
  label,
}: {
  id: StampId;
  got: boolean;
  color: string;
  size?: number;
  className?: string;
  label?: string;
}) {
  return (
    <span
      className={`px-stamp ${got ? "got" : ""} ${className}`}
      style={{ "--c": color } as CSSProperties}
      {...(label ? { role: "img", "aria-label": label } : {})}
    >
      <span className="px-stamp-disc">
        <Glyph rows={got ? GLYPHS[GLYPH_OF[id]] : LOCK} size={size} />
      </span>
    </span>
  );
}

function Glyph({ rows, size = 28 }: { rows: string[]; size?: number }) {
  return (
    <svg viewBox="0 0 7 7" width={size} height={size} shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
}

type Stamp = StampInfo & { glyph: string; got: boolean; note: string; open: boolean };

// A row of collectible stamps from things the phone has done tonight.
// Earned ones are in colour. Tapping one opens a box under its row: how to
// earn it (with a link to the right page), or what it was earned for.
export function Stamps() {
  const { state } = useEventState();
  // Refetch when a phase changes (closing a round adds a bonus, etc.).
  const phaseKey = state
    ? `${state.guessing_open}-${state.recall_closed.length}-${state.investing_open}-${state.investing_revealed}-${state.qa_open}`
    : null;
  const { result } = useAttendeeQuery(getMyProgress, phaseKey);
  const [tapped, setTapped] = useState<StampId | null>(null);
  if (!result?.ok) return null; // the dashboard still works without stamps
  const p = result.data;
  const n = SCREENING_IDS.length; // 2 questions per startup
  const earned = earnedStamps(p);

  // What each stamp shows under its name, and whether it can be earned right now.
  const extra: Record<StampId, { note: string; open: boolean }> = {
    joined: { note: "the Fund", open: false },
    screener: { note: `${p.screened}/${n} answered`, open: !!state?.guessing_open },
    diligence: { note: p.recallBonus > 0 ? `+${formatYen(p.recallBonus)}` : "recall bonus", open: !!state?.recall_round },
    perfect: { note: "3/3 in a round", open: !!state?.recall_round },
    asked: { note: p.asked > 0 ? `${p.asked} sent` : "a founder", open: !!state?.qa_open },
    invested: { note: "term sheet", open: !!state?.investing_open },
    sharpeye: {
      // known only once Deal Screening is closed (the count, never which ones)
      note: p.screeningCorrect !== null ? `${p.screeningCorrect}/${n} right` : "",
      open: !!state?.guessing_open,
    },
  };
  const toStamp = (s: StampInfo): Stamp => ({ ...s, glyph: GLYPH_OF[s.id], got: earned[s.id], ...extra[s.id] });
  const stamps = BADGE_STAMPS.map(toStamp);
  const bonus = STAMPS.filter((s) => s.bonus).map(toStamp);
  const count = stamps.filter((s) => s.got).length;
  // Two rows of the full badge's stamps, then the bonus stamp in the middle of its own row.
  const rows = [stamps.slice(0, 3), stamps.slice(3), bonus];

  return (
    <section className={`panel rise mb-4 p-4 ${count === stamps.length ? "px-stamps-full" : ""}`} aria-labelledby="stamps-title">
      <div className="flex items-baseline justify-between">
        <h2 id="stamps-title" className="eyebrow !font-[family-name:var(--font-label)] !text-[11px]">
          Your stamps
        </h2>
        <p className="eyebrow !text-[#ffd84a]">
          {count} / {stamps.length}
          {bonus.some((s) => s.got) && " + bonus"}
        </p>
      </div>
      {rows.map((row, r) => {
        const open = row.find((s) => s.id === tapped);
        const isBonus = r === rows.length - 1;
        return (
          <div key={r}>
            {isBonus && <p className="eyebrow mt-4 text-center !text-[10px] !text-white/45">Bonus stamp · not needed for the full badge</p>}
            <ul className={`grid grid-cols-3 gap-x-2 ${isBonus ? "mt-1" : "mt-3"}`}>
              {row.map((s) => (
                <li key={s.id} className={isBonus ? "col-start-2" : undefined}>
                  <button
                    type="button"
                    onClick={() => setTapped(tapped === s.id ? null : s.id)}
                    className={`px-stamp ${s.got ? "got" : ""} ${tapped === s.id ? "is-open" : ""} ${tapped === s.id && s.got ? "px-stamp-in" : ""}`}
                    style={{ "--c": s.color } as CSSProperties}
                    aria-expanded={tapped === s.id}
                    aria-controls={`stamp-tip-${r}`}
                    aria-label={`${s.name}: ${s.got ? "earned" : "locked"}`}
                  >
                    <span className="px-stamp-disc">
                      <Glyph rows={s.got ? GLYPHS[s.glyph] : LOCK} />
                    </span>
                    {s.open && !s.got && <span className="px-stamp-live">Open now</span>}
                    <b>{s.name}</b>
                    <small>{s.got ? s.note : "locked"}</small>
                  </button>
                </li>
              ))}
            </ul>
            <div id={`stamp-tip-${r}`} aria-live="polite">
              {open && <StampTip stamp={open} column={isBonus ? 1 : row.indexOf(open)} />}
            </div>
          </div>
        );
      })}
      {!tapped && <p className="mt-3 text-center text-sm text-white/60">{count < stamps.length ? "Tap a locked stamp to see how to get it" : "Full badge! Tap a stamp"}</p>}
    </section>
  );
}

function StampTip({ stamp: s, column }: { stamp: Stamp; column: number }) {
  return (
    <div className="px-stamp-tip" style={{ "--c": s.color, "--x": `${column * 33.333 + 16.667}%` } as CSSProperties}>
      <p className="flex items-center justify-between gap-2">
        <b>{s.name}</b>
        <span className={`px-stamp-tip-tag ${s.got ? "got" : ""}`}>{s.got ? "Earned" : s.open ? "Open now" : "Locked"}</span>
      </p>
      {s.got ? (
        <p className="mt-1.5">
          {s.id === "joined" ? "You joined the Fund. Welcome aboard!" : `Earned: ${s.note}.`} <span className="text-white/55">{s.how}</span>
        </p>
      ) : (
        <>
          <p className="mt-1.5">
            <span className="text-white/55">How to get it: </span>
            {s.how}
          </p>
          {s.id === "screener" && <p className="mt-1 text-white/55">So far: {s.note}.</p>}
          {s.id === "sharpeye" && (
            <p className="mt-1 text-white/55">{s.note ? `Deal Screening: ${s.note}.` : "You'll know once Deal Screening closes."}</p>
          )}
          {s.go && (
            <Link href={s.go.href} className="px-stamp-tip-go">
              Go to {s.go.label} ›
            </Link>
          )}
        </>
      )}
    </div>
  );
}
