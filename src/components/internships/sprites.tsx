// Pixel art for the Internship Board (/internships): one icon per intern type
// (in place of the emoji, so nothing on the page is smooth), the General's fist
// that holds out your card, and the small icons used as bullets and arrows.
// Each sprite is a grid of letters, one per pixel; "." is see-through.

import type { ArchetypeId } from "@/content/interntype";
import { PixelArt, type Palette } from "@/components/register/sprites";

const K = "#16161d";

const TYPE_ICONS: Record<ArchetypeId, { grid: readonly string[]; palette: Palette }> = {
  // The Catalyst: a flame
  catalyst: {
    grid: [
      "......R......",
      ".....RR......",
      ".....RrR..R..",
      "....RrrR.RR..",
      "...RrrorRrR..",
      "..RrrooorrrR.",
      "..RroooyorrR.",
      ".RrooyyyoorR.",
      ".RroyywyyorR.",
      ".RroyyyyyorR.",
      ".RrooyyyoorR.",
      "..RrrooorrR..",
      "...RRRRRRR...",
    ],
    palette: { R: "#a8201a", r: "#ff5a3a", o: "#ff9f1c", y: "#ffe066", w: "#fff6c8" },
  },
  // The Architect: a tower crane with a load on its hook
  architect: {
    grid: [
      "....D........",
      "YYYYYYYYYYYYY",
      "ggD.Y.D.Y.Dk.",
      "gg..D......k.",
      "....Y......k.",
      "....D.....bbb",
      "....Y.....bBb",
      "....D.....bbb",
      "....Y........",
      "....D........",
      "....Y........",
      "...YDY.......",
      "..kkkkk......",
    ],
    palette: { Y: "#ffd84a", D: "#b8860b", g: "#8a8fa8", k: "#c9cede", b: "#3fa9ff", B: "#1f5f99" },
  },
  // The Hustler: a die showing five
  hustler: {
    grid: [
      ".kkkkkkkkkkk.",
      "kwwwwwwwwwwgk",
      "kwppwwwwppwgk",
      "kwppwwwwppwgk",
      "kwwwwwwwwwwgk",
      "kwwwwwwwwwwgk",
      "kwwwwppwwwwgk",
      "kwwwwppwwwwgk",
      "kwwwwwwwwwwgk",
      "kwppwwwwppwgk",
      "kwppwwwwppwgk",
      "kgggggggggggk",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: K, w: "#f4efe6", g: "#b9b3a6", p: "#e91d1d" },
  },
  // The Glue: a puzzle piece
  glue: {
    grid: [
      "....kkkk......",
      "...kHHggk.....",
      "...kHgggk.....",
      "...kgggGk.....",
      "kkkkkgGkkkkk..",
      "kHgggggggggk..",
      "kHggggggggGkk.",
      "..kgggggggggGk",
      "..kgggggggggGk",
      "kgggggggggGkk.",
      "kgggggggggGk..",
      "kGGGGGGGGGGk..",
      "kkkkkkkkkkkk..",
    ],
    palette: { k: K, g: "#2ecc71", G: "#1e8a4c", H: "#8af0b4" },
  },
  // The Explorer: a telescope on its tripod
  explorer: {
    grid: [
      "..........kk.",
      "........kkHk.",
      ".......kHppk.",
      ".....kkHpPk..",
      "....kHppPk...",
      "..kkHpPPk....",
      ".kwkpPPk.....",
      ".kkkkkk......",
      ".....l.......",
      "....lll......",
      "...l.l.l.....",
      "..l..l..l....",
      ".l...l...l...",
    ],
    palette: { k: K, p: "#a46bff", P: "#6b3fc4", H: "#d8c2ff", w: "#ffffff", l: "#8a8fa8" },
  },
  // The Builder: a gear with 8 teeth
  builder: {
    grid: [
      "......kkk......",
      "...kkkHHHkkk...",
      "..kHHkHHHkook..",
      ".kHHHHHHoooook.",
      ".kHHHHHooooook.",
      ".kkHHHokooookk.",
      "kHHHHok.koooOOk",
      "kHHHok...koOOOk",
      "kHHoook.koOOOOk",
      ".kkooookoOOOkk.",
      ".kooooooOOOOOk.",
      ".koooooOOOOOOk.",
      "..kookOOOkOOk..",
      "...kkkOOOkkk...",
      "......kkk......",
    ],
    palette: { k: K, o: "#ff9f1c", O: "#c46a00", H: "#ffd08a" } },
  // The Strategist: a chess pawn
  strategist: {
    grid: [
      ".....kkk.....",
      "....kwccK....",
      "....kwccC....",
      "....kcccC....",
      ".....kcK.....",
      "....kkkkK....",
      ".....wcC.....",
      ".....wcC.....",
      "....kwccC....",
      "...kwcccCC...",
      "..kwccccccC..",
      "..kCCCCCCCC..",
      "..kkkkkkkkk..",
    ],
    palette: { k: K, K: K, w: "#eafcfc", c: "#5ee6e6", C: "#2a9a9a" },
  },
};

/** The pixel icon of an intern type, `scale` screen pixels per art pixel. */
export function TypeIcon({ id, scale = 4, className }: { id: ArchetypeId; scale?: number; className?: string }) {
  const icon = TYPE_ICONS[id];
  return <PixelArt grid={icon.grid} palette={icon.palette} scale={scale} className={className} />;
}

// The General's right hand holding the card up from below: his thumb presses
// on the front of the card (top left), his palm and thick wrist underneath.
// His skin and outline colours from generalFace.ts; his gold cuff and green sleeve below.
const FIST = [
  "..KKK...........",
  ".KHsK...........",
  ".KHsK...........",
  ".KssK...........",
  ".KssKKKKKKKKKK..",
  "KHssSHsssHsssSK.",
  "KsssSssssssssSSK",
  "KssssSsssSsssSSK",
  "KHsssssssssssSSK",
  ".KsssssssssssSK.",
  "..KssssssssSSK..",
  "...KsvssssSSK...",
  "...KssvsssSSK...",
  "...KyyyyyyyYK...",
  "...KuuuuuuuUK...",
];
const FIST_PAL: Palette = { K, s: "#e8b48a", S: "#c48a63", H: "#f6d3b0", v: "#9c4a3a", y: "#ffd84a", Y: "#b8860b", u: "#3c5a33", U: "#24361f" };
/** Where his thumb meets the card, in screen pixels from the sprite's top left (scale 4). */
export const FIST_GRIP = { x: 12, y: 18 };
const FIST_W = Math.max(...FIST.map((r) => r.length));
const FIST_GRID = FIST.map((r) => r.padEnd(FIST_W, "."));

export function GeneralFist({ className }: { className?: string }) {
  return <PixelArt grid={FIST_GRID} palette={FIST_PAL} scale={4} className={className} />;
}

// Small icons, drawn in the text colour (currentColor) unless they have their own.
const ICONS = {
  // ↗ opens in a new tab
  out: { grid: ["..kkkkk", "....kkk", "...kkkk", "..kkk.k", ".kkk...", "kkk....", "kk....."], palette: { k: "currentColor" } },
  // ▶ the RPG menu cursor
  play: { grid: ["k...", "kk..", "kkk.", "kkkk", "kkk.", "kk..", "k..."], palette: { k: "currentColor" } },
  // ‹ back
  back: { grid: ["..k", ".kk", "kk.", ".kk", "..k"], palette: { k: "currentColor" } },
  // › next
  next: { grid: ["k..", "kk.", ".kk", "kk.", "k.."], palette: { k: "currentColor" } },
  // ✓ done
  tick: { grid: ["......k", ".....kk", "k...kk.", "kk.kk..", ".kkk...", "..k...."], palette: { k: "currentColor" } },
  // ✦ strengths
  star: { grid: ["...k...", "...k...", "..kkk..", "kkkkkkk", "..kkk..", "...k...", "...k..."], palette: { k: "#ffd84a" } },
  // ⚡ blind spots
  bolt: { grid: ["..kkk", ".kkk.", ".kk..", "kkkkk", "..kk.", ".kk..", ".k...", "k...."], palette: { k: "#ffd84a" } },
  // 🎯 top internship match
  target: {
    grid: [".rrrrr.", "rwwwwwr", "rwrrrwr", "rwrwrwr", "rwrrrwr", "rwwwwwr", ".rrrrr."],
    palette: { r: "#e91d1d", w: "#f4efe6" },
  },
  // ↻ flip
  flip: { grid: ["..kkkkk...", ".k.....k..", "k.......k.", "k......kkk", "k.......k.", ".k........", "..kkkkk..."], palette: { k: "currentColor" } },
} satisfies Record<string, { grid: readonly string[]; palette: Palette }>;

// A little rocket for the tablet's stage map (red nose, white hull, blue porthole).
const ROCKET = ["..r..", ".rrr.", ".www.", ".wbw.", ".www.", "rwwwr", "r.y.r", "..o.."];
export function Rocket({ className }: { className?: string }) {
  return <PixelArt grid={ROCKET} palette={{ r: "#e91d1d", w: "#f4f6ff", b: "#3fa9ff", y: "#ffd84a", o: "#ff9f1c" }} scale={3} className={className} />;
}

// The Hall of Fame trophy.
const TROPHY = [
  ".kkkkkkkkk.",
  "kkYyyyyyDkk",
  "kYkyyyyyDkD",
  "kYkyyyyyDkD",
  ".kkYyyyDDk.",
  "...kYyDk...",
  "....kYk....",
  "....kDk....",
  "...kYyDk...",
  "..kkkkkkk..",
  "..kwwwwwk..",
  "..kkkkkkk..",
];
export function Trophy({ className }: { className?: string }) {
  return <PixelArt grid={TROPHY} palette={{ k: K, Y: "#fff1a8", y: "#ffd84a", D: "#b8860b", w: "#8a8fa8" }} scale={3} className={className} />;
}

export type IconName = keyof typeof ICONS;

export function Icon({ name, scale = 2, className }: { name: IconName; scale?: number; className?: string }) {
  const icon = ICONS[name];
  return <PixelArt grid={icon.grid} palette={icon.palette} scale={scale} className={className} />;
}
