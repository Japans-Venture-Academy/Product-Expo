"use client";

import { useState, type CSSProperties } from "react";

import { getMyProgress } from "@/actions/attendee";
import { SCREENING_IDS } from "@/content/startups";
import { formatYen } from "@/lib/constants";
import { useAttendeeQuery } from "@/lib/identity";
import { useEventState } from "@/lib/useEventState";

// Pixel glyphs (7×7, "#" = ink) for the stamps.
const GLYPHS: Record<string, string[]> = {
  rocket: ["...#...", "..###..", "..#.#..", "..###..", ".#####.", "##.#.##", "#..#..#"],
  lens: ["..###..", ".#...#.", ".#...#.", ".#...#.", "..####.", ".....##", "......#"],
  coin: ["..###..", ".#####.", "##.####", "##.####", "##.####", ".#####.", "..###.."],
  star: ["...#...", "...#...", "#######", ".#####.", "..###..", ".##.##.", ".#...#."],
  chat: ["#######", "#.....#", "#.#.#.#", "#.....#", "#######", ".##....", ".#....."],
  chart: [".....##", "....#.#", "#..#...", "##.#...", "#.#....", "#......", "#######"],
};
const LOCK = ["..###..", ".#...#.", ".#...#.", "#######", "###.###", "###.###", "#######"];

function Glyph({ rows }: { rows: string[] }) {
  return (
    <svg viewBox="0 0 7 7" width="28" height="28" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
}

type Stamp = { id: string; glyph: string; color: string; name: string; got: boolean; note: string; how: string };

// A row of collectible stamps from things the phone has done tonight.
// Earned ones are in colour; locked ones say how to get them.
export function Stamps() {
  const { state } = useEventState();
  // Refetch when a phase changes (closing a round adds a bonus, etc.).
  const phaseKey = state ? `${state.recall_closed.length}-${state.investing_open}-${state.investing_revealed}-${state.qa_open}` : null;
  const { result } = useAttendeeQuery(getMyProgress, phaseKey);
  const [tapped, setTapped] = useState<Stamp | null>(null);
  if (!result?.ok) return null; // the dashboard still works without stamps
  const p = result.data;
  const n = SCREENING_IDS.length; // 2 questions per startup

  const stamps: Stamp[] = [
    { id: "joined", glyph: "rocket", color: "#ff1a1a", name: "Joined", got: true, note: "the Fund", how: "" },
    { id: "screener", glyph: "lens", color: "#a46bff", name: "Screener", got: p.screened >= n, note: `${p.screened}/${n} answered`, how: `Answer all ${n} in Deal Screening` },
    {
      id: "diligence",
      glyph: "coin",
      color: "#3fa9ff",
      name: "Diligent",
      got: p.recallBonus > 0,
      note: p.recallBonus > 0 ? `+${formatYen(p.recallBonus)}` : "recall bonus",
      how: "Earn a bonus in a recall round",
    },
    { id: "perfect", glyph: "star", color: "#ffd84a", name: "Perfect DD", got: p.perfectRounds > 0, note: "3/3 in a round", how: "Get 3/3 in a recall round" },
    { id: "asked", glyph: "chat", color: "#ff4d6d", name: "Asked", got: p.asked > 0, note: "a founder", how: "Ask a founder during Q&A" },
    { id: "invested", glyph: "chart", color: "#2ecc71", name: "Invested", got: p.invested, note: "term sheet", how: "Invest your fund" },
  ];
  const earned = stamps.filter((s) => s.got).length;

  return (
    <section className="panel rise mb-4 p-4" aria-labelledby="stamps-title">
      <div className="flex items-baseline justify-between">
        <h2 id="stamps-title" className="eyebrow !font-[family-name:var(--font-label)] !text-[11px]">
          Your stamps
        </h2>
        <p className="eyebrow !text-[#ffd84a]">
          {earned} / {stamps.length}
        </p>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-x-2 gap-y-3">
        {stamps.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => setTapped(s)}
              className={`px-stamp ${s.got ? "got" : ""} ${tapped?.id === s.id && s.got ? "px-stamp-in" : ""}`}
              style={{ "--c": s.color } as CSSProperties}
              aria-label={`${s.name}: ${s.got ? `earned, ${s.note}` : `locked. ${s.how}`}`}
            >
              <span className="px-stamp-disc">
                <Glyph rows={s.got ? GLYPHS[s.glyph] : LOCK} />
              </span>
              <b>{s.name}</b>
              <small>{s.got ? s.note : "locked"}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 min-h-5 text-center text-sm text-white/60" aria-live="polite">
        {tapped ? (tapped.got ? `${tapped.name}: ${tapped.note}` : tapped.how) : "Tap a stamp"}
      </p>
    </section>
  );
}
