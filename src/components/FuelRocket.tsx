"use client";

import { formatYen } from "@/lib/constants";

// The /invest budget gauge: a pixel-art rocket (white hull, red nose and fins,
// round porthole). As the attendee allocates their ¥1,000,000, the hull fills
// with gold fuel from the bottom up, one pixel row at a time. When they save,
// it launches.
//
// `launching` is owned by the page: set it to true after a successful save,
// and the rocket calls `onLaunched` when the flight animation ends so the page
// can set it back to false (the rocket then drops back onto its pad).

// 17 x 32 sprite, one character per pixel ("." = transparent). Light comes
// from the upper left, so every part has a lit, mid and shadow tone.
const HULL = "owWWMMMSo"; // one hull row: edge, lit, mid…, shadow, edge
const FIN_ROW = "owWWRMMSo"; // hull row with the centre fin in front
const SPRITE = [
  "........d........", // nose tip
  ".......dRd.......",
  ".......hRr.......",
  "......dhRrd......",
  "......haRrr......", // a = shine spot
  ".....dhaRRrd.....",
  ".....hhRRRrr.....",
  "....dhhRRRRrd....",
  "....hhRRRRRrr....",
  "....hRRRRRRrr....",
  "....ddddddddd....", // seam between nose and hull
  "...." + HULL + "....",
  "....owWggGMSo....", // porthole: metal rim (g/G/k/K) around glass (c/B/b/n)
  "....owgcBbkSo....",
  "....owgBBbkSo....",
  "....owGBbnkSo....",
  "....owWkkKMSo....",
  "...." + HULL + "....",
  "...." + HULL + "....",
  "...." + HULL + "....",
  "...." + HULL + "....",
  "...doSSSSSSSod...", // panel seam
  "..dh" + HULL + "rd..", // wings start
  "..hR" + HULL + "rr..",
  ".dhR" + FIN_ROW + "rrd.",
  ".hRR" + FIN_ROW + "rrr.",
  "dhRR" + FIN_ROW + "rrrd",
  "hRRd" + FIN_ROW + "drrr",
  "hRd.KgGGRGGkK.drr", // base ring
  "hd....KgRkK....dr", // nozzle
  "d....KggRkkK....d",
  ".....KKKdKKK.....",
];

// Exhaust: two frames swapped quickly during launch, drawn below the sprite.
const FLAME_A = [
  "......YYOYY......",
  "......lYOYl......",
  ".....YlYOYlY.....",
  ".....YYOOOYY.....",
  "......YOOOY......",
  "......EYOYE......",
  ".......YOY.......",
  ".......EYE.......",
  "........E........",
];
const FLAME_B = [
  "......YYOYY......",
  ".....YlYOYlY.....",
  ".....YYOOOYY.....",
  "......YOOOY......",
  "......EOOOE......",
  ".......YOY.......",
  "......E.Y.E......",
  "........E........",
  ".................",
];

const COLORS: Record<string, string> = {
  // red: shine, lit, mid, shadow, edge
  a: "#ffc2b8",
  h: "#ff5f4d",
  R: "#ec2424",
  r: "#b5141b",
  d: "#760c13",
  // hull: lit, light, mid, shadow, edge
  w: "#ffffff",
  W: "#efeef9",
  M: "#d8d7ec",
  S: "#b3b2cb",
  o: "#82819e",
  // metal (porthole rim, nozzle): light → dark
  g: "#dcdce4",
  G: "#a0a0ae",
  k: "#61616f",
  K: "#363641",
  // porthole glass: glint, light, mid, dark
  c: "#c8ecff",
  B: "#52b2ff",
  b: "#2479d0",
  n: "#164a8c",
  // flame
  l: "#fff6c0",
  Y: "#ffd23a",
  O: "#ff9a1a",
  E: "#ff5a1f",
};

// The hull's tones as gold fuel (same light → shadow order).
const FUEL: Record<string, string> = {
  w: "#fff6c8",
  W: "#ffe07a",
  M: "#ffc23a",
  S: "#e69a14",
  o: "#a8650a",
};
const SURFACE = "#fff8d6"; // the top row of fuel

const WIDTH = 17;
const HEIGHT = SPRITE.length; // 32; the flame hangs below it
const PX = 4; // screen pixels per sprite pixel → 68 x 128
const TANK_TOP = 11;
const TANK_BOTTOM = 27; // inclusive: hull rows 11-27 hold fuel
const TANK_ROWS = TANK_BOTTOM - TANK_TOP + 1; // 17

function draw(rows: string[], top: number, prefix: string) {
  return rows.flatMap((row, y) =>
    [...row].flatMap((ch, x) => (COLORS[ch] ? [<rect key={`${prefix}${x}-${y}`} x={x} y={top + y} width="1" height="1" fill={COLORS[ch]} />] : [])),
  );
}
const FLAME_FRAME_A = draw(FLAME_A, HEIGHT, "a");
const FLAME_FRAME_B = draw(FLAME_B, HEIGHT, "b");

export function FuelRocket({
  used,
  budget,
  launching,
  onLaunched,
}: {
  used: number;
  budget: number;
  launching: boolean;
  onLaunched: () => void;
}) {
  const fraction = Math.min(1, Math.max(0, used / budget));
  const remaining = Math.max(0, budget - used);
  const full = remaining === 0;
  const percent = Math.round(fraction * 100);
  // Whole pixel rows only. Any fuel shows at least one row; the top row only
  // fills when the tank is truly full.
  const fuelRows = fraction >= 1 ? TANK_ROWS : fraction > 0 ? Math.min(TANK_ROWS - 1, Math.ceil(fraction * TANK_ROWS)) : 0;
  const surfaceRow = TANK_BOTTOM + 1 - fuelRows;

  const rocket = SPRITE.flatMap((row, y) =>
    [...row].flatMap((ch, x) => {
      if (!COLORS[ch]) return [];
      const fuelled = y >= surfaceRow && y <= TANK_BOTTOM && ch in FUEL;
      // the surface row is a bright line, except at the tank's edges
      const fill = fuelled ? (y === surfaceRow && !full && ch !== "o" ? SURFACE : FUEL[ch]) : COLORS[ch];
      return [<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fill} />];
    }),
  );

  return (
    <div
      role="meter"
      aria-label="Budget used"
      aria-valuemin={0}
      aria-valuemax={budget}
      aria-valuenow={used}
      aria-valuetext={`${formatYen(remaining)} left of ${formatYen(budget)}`}
      className="flex flex-col items-center"
    >
      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-white/45">Fuel</p>

      <div className="relative mt-2.5" style={{ width: WIDTH * PX, height: HEIGHT * PX }}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full overflow-visible ${launching ? "rocket-launch" : "rocket-dock"} ${full ? "rocket-full" : ""}`}
          onAnimationEnd={(e) => {
            // The svg's own animation (flight, or a glow under reduced motion);
            // child animations like the flame flicker bubble up here too.
            if (launching && e.target === e.currentTarget) onLaunched();
          }}
        >
          <g className="rocket-flame">
            <g className="pixel-flame-a">{FLAME_FRAME_A}</g>
            <g className="pixel-flame-b">{FLAME_FRAME_B}</g>
          </g>
          {rocket}
        </svg>
      </div>

      {/* launch pad: a row of pixel blocks */}
      <div aria-hidden="true" className="mt-1.5 flex gap-[2px]">
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} className={`h-1 w-1 ${i === 0 || i === 10 ? "bg-white/20" : "bg-white/45"}`} />
        ))}
      </div>

      <p className={`mt-3.5 font-mono font-bold tabular-nums leading-none ${full ? "text-amber-300" : "text-white"}`}>
        <span className="text-lg">{percent}</span>
        <span className="text-xs">%</span>
      </p>
      <p className="mt-1 font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-white/45">Fuelled</p>
      <div aria-hidden="true" className="my-2.5 h-px w-7 bg-white/15" />
      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-white/45">Left</p>
      <p className="mt-0.5 text-center font-mono text-[10.5px] font-bold tabular-nums leading-tight text-white/85" data-testid="budget-left">
        {formatYen(remaining)}
      </p>
    </div>
  );
}
