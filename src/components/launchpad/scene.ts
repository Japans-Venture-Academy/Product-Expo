// The pixel-art launch pad: an astronaut walks to a rocket on its tower, climbs
// to a section, goes through its door, and the camera zooms in and dissolves.
// When the dissolve is complete, onEnter(path) opens the real page.
// Plain canvas drawing (no libraries); ported from the demo in
// demo/rocket-launchpad.html, with the visual rework from the static
// public/rocket.html (section signs, equal sections, lit JVA logos, JVA red
// sky and red rocket trim, the welcome bubble and jump in the intro, and the
// lavender cloud message, removed 2026-12-13).

import { GEN_LOOK_H, GENERAL_LOOK } from "./generalLooks";

export type TargetId = "invest" | "pitch" | "quiz" | "badge" | "timeline" | "internships";

type Target = {
  id: TargetId;
  label: string;
  path: string;
  ground?: boolean;
  top: number;
  bot: number;
  floor: number;
};

/** Where the scene starts: a fresh walk-in, standing still, or stepping out of a door. */
export type SceneStart = { kind: "intro" } | { kind: "stand" } | { kind: "return"; id: TargetId };

export type SceneOptions = {
  canvas: HTMLCanvasElement;
  /** Container for the section signs (buttons) beside the rocket; styled by the lp-tag* classes in globals.css. */
  tags: HTMLElement;
  start: SceneStart;
  reduceMotion: boolean;
  /** Called once the screen has dissolved to dark after entering a door. */
  onEnter: (target: { id: TargetId; path: string }) => void;
  /** The astronaut is standing on the pad and sections can be tapped. */
  onReady: (ready: boolean) => void;
  /** The astronaut has walked up to the General: show the dialogue, then call endTalk. */
  onTalk: () => void;
};

/** The launch's beats, for the page's countdown text. */
export type LaunchBeat = 3 | 2 | 1 | "liftoff";

export type Scene = {
  /** Doors whose windows glow in their section colour (phases the evening has reached). */
  setLit: (ids: ReadonlySet<TargetId>) => void;
  /**
   * The launch at the investing reveal: waits until the astronaut is on the pad,
   * counts down (onBeat), lifts off and sets off fireworks where the rocket left
   * the sky. Resolves after the first fireworks; they keep going until land().
   */
  launch: (onBeat?: (beat: LaunchBeat) => void) => Promise<void>;
  /** Stops the fireworks, brings a launched rocket back down onto the pad and re-enables the doors. */
  land: () => Promise<void>;
  setLive: (ids: ReadonlySet<TargetId>) => void;
  /** The dialogue with the General closed: open = go to the Internship Board, else back to the pad. */
  endTalk: (open: boolean) => Promise<void>;
  /** Starts the first-visit tour if the astronaut is standing on the pad: locks the doors. False if it can't start now. */
  tourStart: () => boolean;
  /** Pans and zooms the camera to what the General is talking about. */
  tourLook: (spot: TourSpot) => void;
  /** Pulls the camera back to the whole pad and unlocks the doors. */
  tourEnd: () => void;
  destroy: () => void;
};

/** What the camera looks at during the tour. */
export type TourSpot = "general" | "pad" | "quiz" | "pitch" | "invest" | "badge" | "timeline" | "sky" | "qr";

const SECTIONS: Target[] = [
  // Top to bottom; read from the bottom up, the order of the evening as you
  // climb (2026-12-14): Dashboard, Deal Screening, Pitch Meeting, Invest. The
  // top section (40–76) has no door: Exit Day used to be there and is now the
  // dashboard's Results tab (removed 2026-12-12).
  { id: "invest", top: 78, bot: 114, floor: 112, label: "Invest", path: "/invest" },
  { id: "pitch", top: 116, bot: 152, floor: 150, label: "Pitch", path: "/pitch" },
  { id: "quiz", top: 154, bot: 190, floor: 188, label: "Screening", path: "/guess" },
  { id: "badge", top: 192, bot: 228, floor: 226, label: "Dashboard", path: "/dashboard" },
];
const SIGN: Target = { id: "timeline", ground: true, label: "Timeline", path: "/timeline", top: 0, bot: 0, floor: 0 };
// The General standing on the pad, right of the rocket: talking to him opens the Internship Board.
const GENERAL: Target = { id: "internships", ground: true, label: "Internship Board", path: "/internships", top: 0, bot: 0, floor: 0 };
const TARGETS = [...SECTIONS, SIGN, GENERAL];
// Section colours for the sign arrows and underlines.
const SIGN_COL: Record<TargetId, string> = {
  pitch: "#ff4d6d",
  quiz: "#a46bff",
  invest: "#2ecc71",
  badge: "#3fa9ff",
  timeline: "#3dff8a",
  internships: "#ffd84a",
};

const SW = 180,
  SH = 320,
  GROUND = 288,
  LADDER = 25,
  IDLE = 65,
  CX = 110,
  TOWER_R = 35;
const DOOR_X = CX - 15,
  STAY_X = 86,
  WALK_SPEED = 75,
  CLIMB_SPEED = 115;

// palettes: outline, light, base, shadow, highlight
const PAL = {
  hull: ["#1a0d0d", "#ffffff", "#f4f1ef", "#c8bebb", "#ffffff"],
  red: ["#2a0505", "#ff6a5a", "#e91d1d", "#a8100f", "#ff9a8a"],
  steel: ["#120a0a", "#b3aeac", "#7d7776", "#4d4747", "#dedad8"],
};
// astronaut: w suit, S suit shade, k backpack, v visor, V visor glint, r JVA patch, g boots
const COL: Record<string, string> = { w: "#f4f6ff", S: "#b6bad6", k: "#8a8fae", v: "#1d2a5e", V: "#7ff6ff", r: "#e91d1d", g: "#5a5f7a" };
const STAND = ["..www..", ".wwwww.", ".wwvvv.", ".wwvvV.", "kwwwww.", "kwwrww.", "kwwwSw.", "..ww...", "..ww...", "..wS...", "..gg..."];
const WALK = ["..www..", ".wwwww.", ".wwvvv.", ".wwvvV.", "kwwwww.", "kwwrww.", "kSwwww.", "..www..", ".ww.ww.", ".w...S.", "gg...gg"];
// knees bent before and after the jump: 2 px shorter
const CROUCH = ["..www..", ".wwwww.", ".wwvvv.", ".wwvvV.", "kwwwww.", "kwwrww.", "kwwwSw.", ".ww.ww.", ".gg.gg."];
// mid-jump: fist up, one knee tucked (9 wide, 12 tall)
const JUMP = ["........S", "...www..w", "..wwwww.w", "..wwvvv.w", "..wwvvVw.", ".kwwwwww.", ".kwwrww..", ".kwwwww..", "...www...", "..ww.www.", "..ww...gg", "..gg....."];
const CLIMB = ["w.www..", "wwwwww.", ".wwwww.", ".kkkkk.", ".kkkkkw", ".kkkkkw", ".wwwww.", ".ww.ww.", ".ww.ww.", ".gg.ww.", "....gg."];
// the General: a head taller than the astronaut and twice as broad; his looks are in generalLooks.ts.
const GEN_X = 164; // where he stands, right of the rocket
const GEN_H = GEN_LOOK_H;
const GEN_Z = 3; // camera zoom when the tour looks at him
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
function setFlag(key: string) {
  try {
    localStorage.setItem(key, "1");
  } catch {
    // private mode: forgotten next visit
  }
}
const FONT: Record<string, string> = {
  A: ".c.c.ccccc.cc.c",
  C: ".ccc..c..c...cc",
  E: "cccc..cc.c..ccc",
  G: ".ccc..c.cc.c.cc",
  H: "c.cc.ccccc.cc.c",
  I: "ccc.c..c..c.ccc",
  J: "..c..c..cc.c.c.",
  K: "c.cc.ccc.c.cc.c",
  L: "c..c..c..c..ccc",
  M: "c.cccccccc.cc.c",
  N: "cc.c.cc.cc.cc.c",
  O: ".c.c.cc.cc.c.c.",
  P: "cc.c.ccc.c..c..",
  Q: ".c.c.cc.ccc..cc",
  R: "cc.c.ccc.c.cc.c",
  S: ".ccc...c...ccc.",
  T: "ccc.c..c..c..c.",
  U: "c.cc.cc.cc.cccc",
  V: "c.cc.cc.cc.c.c.",
  B: "cc.c.ccc.c.ccc.",
  D: "cc.c.cc.cc.ccc.",
  Y: "c.cc.c.c..c..c.",
  Z: "ccc..c.c.c..ccc",
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// Firework colours: the section signs' colours, JVA red and gold.
const FIREWORK_COLS = ["#ff4d6d", "#a46bff", "#2ecc71", "#3fa9ff", "#e91d1d", "#ffd84a"];
const textW = (t: string) => t.length * 4 - 1;
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function coreHW(y: number): number {
  if (y < 40) return 0;
  if (y < 84) return Math.max(1, Math.round(18 * (1 - Math.pow(1 - (y - 40) / 44, 3.5))));
  return 18;
}
const coreLeft = (y: number) => CX - coreHW(y);

type Cam = { x: number; y: number; z: number };
type Tween = { t: number; dur: number; fn: (k: number) => void; res: () => void };
type Pt = { x: number; y: number };

export function createScene(opts: SceneOptions): Scene {
  const { canvas: cv, tags: tagsEl, reduceMotion: reduce } = opts;
  const ctx = cv.getContext("2d")!;
  const off = document.createElement("canvas");
  const o = off.getContext("2d")!;
  const bg = document.createElement("canvas");
  const b = bg.getContext("2d")!;
  let dpr = 1,
    scale = 1,
    W = SW,
    H = SH,
    ox = 0,
    oy = 0,
    time = 0;
  let live: ReadonlySet<TargetId> = new Set();
  let destroyed = false;
  let rnd = makeRnd(7);

  /* ---------- pixel helpers ---------- */
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    o.fillStyle = c;
    o.fillRect(ox + x, oy + y, w, h);
  };
  function text(t: string, x: number, y: number, c: string, s = 1) {
    [...t].forEach((ch, i) => {
      const f = FONT[ch];
      if (!f) return;
      for (let j = 0; j < 15; j++) if (f[j] === "c") R(x + i * 4 * s + (j % 3) * s, y + Math.floor(j / 3) * s, s, s, c);
    });
  }
  function row(y: number, cx: number, hw: number, p: string[]) {
    const x0 = cx - hw,
      w = hw * 2;
    if (w <= 2) {
      R(x0, y, Math.max(w, 1), 1, p[0]);
      return;
    }
    const inner = w - 2,
      l = Math.max(1, Math.round(inner * 0.22)),
      s = Math.max(1, Math.round(inner * 0.28));
    R(x0, y, w, 1, p[0]);
    R(x0 + 1, y, inner, 1, p[2]);
    R(x0 + 1, y, l, 1, p[1]);
    R(x0 + w - 1 - s, y, s, 1, p[3]);
    if (inner > 8) R(x0 + 2, y, 1, 1, p[4]);
  }
  function disc(cx: number, cy: number, r: number, c: string) {
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(r * r - dy * dy + 0.5));
      R(cx - dx, cy + dy, dx * 2 + 1, 1, c);
    }
  }
  function line(x0: number, y0: number, x1: number, y1: number, c: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) R(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1, c);
  }

  /* ---------- static background (sky, moon, hills, ground) ---------- */
  type Star = { x: number; y: number; p: number; s: number; big: boolean };
  type Cloud = { x: number; y: number; v: number; w: number };
  let stars: Star[] = [],
    clouds: Cloud[] = [];
  function buildBg() {
    rnd = makeRnd(7);
    bg.width = W;
    bg.height = H;
    // The sky itself is the red WebGL swirl behind this canvas (redSky.ts),
    // so only the moon, hills and ground are drawn here.
    const hz = oy + GROUND;
    const bd = (x: number, y: number, w: number, h: number, c: string) => {
      b.fillStyle = c;
      b.fillRect(x, y, w, h);
    };
    // moon
    const mx = ox + 150,
      my = Math.max(14, oy + 14);
    for (let dy = -8; dy <= 8; dy++) {
      const dx = Math.floor(Math.sqrt(64 - dy * dy + 0.5));
      bd(mx - dx, my + dy, dx * 2 + 1, 1, "#f6e7c1");
    }
    bd(mx - 3, my - 2, 3, 2, "#dccb9f");
    bd(mx + 2, my + 3, 2, 2, "#dccb9f");
    bd(mx - 1, my + 5, 2, 1, "#dccb9f");
    bd(mx + 4, my - 4, 1, 1, "#dccb9f");
    // far hills + near hills
    for (let x = 0; x < W; x++) {
      const h1 = Math.round(18 + 7 * Math.sin(x * 0.045) + 5 * Math.sin(x * 0.017 + 1.3));
      bd(x, hz - h1, 1, h1, "#2a0808");
      if (rnd() < 0.05) bd(x, hz - h1 + 3 + Math.floor(rnd() * 6), 1, 1, "#ff9a6a");
    }
    for (let x = 0; x < W; x++) {
      const h2 = Math.round(8 + 4 * Math.sin(x * 0.07 + 2) + 2 * Math.sin(x * 0.21));
      bd(x, hz - h2, 1, h2, "#170405");
    }
    // ground
    bd(0, hz, W, H - hz, "#1a0707");
    bd(0, hz, W, 1, "#4a1414");
    bd(0, hz + 1, W, 1, "#300d0d");
    for (let i = 0; i < (W * (H - hz)) / 40; i++) bd(Math.floor(rnd() * W), hz + 3 + Math.floor(rnd() * (H - hz - 3)), 2, 1, "#260a0a");
    buildBase(bd);
    // stars
    stars = [];
    for (let i = 0; i < (W * hz) / 260; i++)
      stars.push({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * (hz - 40)), p: rnd() * 6.3, s: 0.6 + rnd() * 2, big: rnd() < 0.12 });
    clouds = [0, 1, 2].map((i) => ({ x: rnd() * W, y: oy + 30 + i * 55 + rnd() * 20, v: 1.5 + rnd() * 2.5, w: 16 + Math.floor(rnd() * 14) }));
  }

  // Under the pad, down to the bottom of the screen: the launch structure the
  // pad stands on (cross-braced steel, the flame trench under the rocket), so
  // a tall phone shows more of the pad instead of an empty strip.
  function buildBase(bd: (x: number, y: number, w: number, h: number, c: string) => void) {
    const top = oy + GROUND + 21,
      bot = H,
      L = ox + 8,
      Rt = ox + 176;
    if (bot <= top) return;
    const tx0 = ox + CX - 16,
      tx1 = ox + CX + 16; // flame trench
    // the shadowed back wall behind the beams
    bd(L, top, Rt - L, bot - top, "#1d1e26");
    // cross braces between the legs, one X per square bay
    const left = [8, 29, 50, 71, 92].map((x) => ox + x),
      right = [128, 145, 162, 176].map((x) => ox + x);
    for (const legs of [left, right])
      for (let i = 0; i < legs.length - 1; i++) {
        const a = legs[i] + 2,
          b2 = legs[i + 1],
          w = b2 - a;
        for (let y0 = top + 3; y0 < bot; y0 += w) {
          for (let d = 0; d < w; d++) {
            bd(a + d, y0 + d, 1, 1, "#3a3d48");
            bd(b2 - 1 - d, y0 + d, 1, 1, "#3a3d48");
          }
          bd(a, y0, w, 1, "#2c2e38");
        }
      }
    // the legs: lit on the left edge
    for (const x of [...left.slice(0, -1), ...right.slice(1, -1)]) {
      bd(x, top, 2, bot - top, "#4a4e5a");
      bd(x, top, 1, bot - top, "#7d828c");
    }
    // the flame trench under the rocket: a dark mouth, still warm at the top
    bd(tx0 - 2, top, tx1 - tx0 + 4, bot - top, "#3a3d48");
    bd(tx0, top, tx1 - tx0, bot - top, "#0b0709");
    ["#6b2410", "#4a1a0c", "#33120a", "#220c07", "#150806"].forEach((c, i) => bd(tx0, top + i, tx1 - tx0, 1, c));
    for (let y = top + 8; y < bot; y += 6) bd(tx0 + 2, y, tx1 - tx0 - 4, 1, "#140c0e");
    // hazard stripes along the top of the structure, just under the pad
    for (let x = L; x < Rt; x++) bd(x, top, 1, 2, Math.floor((x - L) / 3) % 2 ? "#f2c14e" : "#1d1e26");
    bd(L, top + 2, Rt - L, 1, "#0f0f14");
    // little red warning lamps on the outer legs
    bd(ox + 9, top + 6, 2, 2, "#e91d1d");
    bd(ox + 172, top + 6, 2, 2, "#e91d1d");
    // the deep end fades into the dark
    const fade = Math.min(10, Math.floor((bot - top) / 6));
    for (let i = 0; i < fade; i++) {
      b.globalAlpha = (0.7 * (i + 1)) / fade;
      b.fillStyle = "#050307";
      b.fillRect(0, bot - (fade - i) * 3, W, 3);
    }
    b.globalAlpha = 1;
  }

  /* ---------- scene pieces ---------- */
  function drawTower() {
    const L = "#b4b9c3",
      B = "#858b96",
      S = "#5d626d",
      D = "#22232c";
    R(15, 40, 21, 248, D);
    for (const x of [16, 32]) {
      R(x, 40, 1, 248, L);
      R(x + 1, 40, 1, 248, B);
      R(x + 2, 40, 1, 248, S);
    }
    R(19, 40, 13, 248, "#1c1a30");
    for (let y = 40; y + 12 < GROUND - 3; y += 13) {
      R(19, y, 13, 1, B);
      line(19, y + 1, 31, y + 12, S);
      line(31, y + 1, 19, y + 12, S);
    }
    // ladder
    R(21, 40, 1, 248, "#c9cdd5");
    R(29, 40, 1, 248, "#c9cdd5");
    for (let y = 42; y < GROUND; y += 4) R(22, y, 7, 1, "#8b909a");
    // cap + beacon
    R(13, 31, 25, 9, D);
    R(14, 32, 23, 7, B);
    R(14, 32, 23, 1, L);
    R(14, 38, 23, 1, S);
    R(19, 34, 13, 3, "#2e2c45");
    // footing where the tower stands on the pad
    R(12, GROUND - 4, 27, 4, D);
    R(13, GROUND - 4, 25, 1, L);
    R(13, GROUND - 3, 25, 2, B);
    R(13, GROUND - 1, 25, 1, S);
    R(25, 25, 1, 6, "#5d626d");
    const on = time % 1.4 < 0.7;
    if (on) {
      o.globalAlpha = 0.3;
      R(22, 20, 7, 6, "#ff3b3b");
      o.globalAlpha = 1;
    }
    R(24, 22, 3, 3, on ? "#ff3b3b" : "#5a1a24");
    if (on) R(24, 22, 1, 1, "#ffb0a8");
  }
  // JVA cover plate over the ladder, drawn after the pilot so he climbs behind it.
  function drawTowerLogo() {
    const L = "#b4b9c3",
      B = "#858b96",
      S = "#5d626d",
      D = "#22232c";
    R(18, 41, 15, 45, D);
    R(19, 42, 13, 43, B);
    R(19, 42, 13, 1, L);
    R(19, 42, 1, 43, L);
    R(31, 42, 1, 43, S);
    R(19, 84, 13, 1, S);
    for (const [x, y] of [
      [20, 43],
      [30, 43],
      [20, 83],
      [30, 83],
    ])
      R(x, y, 1, 1, S);
    litText(
      [
        ["J", 22, 44],
        ["V", 22, 58],
        ["A", 22, 72],
      ],
      2,
      (_px, py) => (py - 44) / 40,
      19,
      42,
      13,
      43,
    );
  }
  // Letters lit like a sign: a soft pulsing red halo, then the letters, with a
  // sheen sweeping across every few seconds. (wx..wh) = the panel behind them,
  // which picks up a faint red glow.
  function litText(
    chars: [string, number, number][],
    s: number,
    along: (px: number, py: number) => number,
    wx: number,
    wy: number,
    ww: number,
    wh: number,
  ) {
    const pulse = reduce ? 1 : 0.8 + 0.2 * Math.sin(time * 2.4);
    o.globalAlpha = 0.09 * pulse;
    R(wx, wy, ww, wh, "#ff2a2a");
    for (const [d, a] of [
      [2, 0.14],
      [1, 0.3],
    ]) {
      o.globalAlpha = a * pulse;
      for (const [ch, x, y] of chars)
        for (const [dx, dy] of [
          [-d, 0],
          [d, 0],
          [0, -d],
          [0, d],
        ])
          text(ch, x + dx, y + dy, "#ff2a2a", s);
    }
    o.globalAlpha = 1;
    const sweep = reduce ? -9 : ((time * 0.32) % 1.7) - 0.25;
    for (const [ch, x, y] of chars) {
      const f = FONT[ch];
      for (let j = 0; j < 15; j++) {
        if (f[j] !== "c") continue;
        const px = x + (j % 3) * s,
          py = y + Math.floor(j / 3) * s,
          hot = Math.abs(along(px, py) - sweep) < 0.07;
        R(px, py, s, s, hot ? "#fff4ef" : "#ff3a33");
        if (!hot && (j < 3 || f[j - 3] !== "c")) R(px, py, s, 1, "#ffb4a6"); // bright top edge of each stroke
      }
    }
  }
  function drawArm(s: Target) {
    const y = s.floor,
      x1 = coreLeft(y) - 1,
      w = x1 - TOWER_R + 1;
    R(TOWER_R, y - 6, w, 1, "#9aa0ac");
    for (let x = TOWER_R + 2; x < x1; x += 6) R(x, y - 5, 1, 5, "#6d7280");
    R(TOWER_R, y - 3, w, 1, "#5d626d");
    R(TOWER_R, y, w, 1, "#c9cdd5");
    R(TOWER_R, y + 1, w, 1, "#6d7280");
    for (let x = TOWER_R; x < x1 - 2; x += 4) {
      R(x, y + 2, 1, 1, "#4a4e5a");
      R(x + 1, y + 3, 1, 1, "#4a4e5a");
      R(x + 2, y + 2, 1, 1, "#4a4e5a");
    }
    R(TOWER_R, y + 4, w, 1, "#4a4e5a");
  }
  function bell(cx: number, y0: number, h0: number, h1: number, len: number) {
    for (let i = 0; i < len; i++) {
      const hw = Math.round(h0 + ((h1 - h0) * i) / (len - 1));
      row(y0 + i, cx, hw, PAL.steel);
      if (i % 5 === 3) R(cx - hw + 1, y0 + i, hw * 2 - 2, 1, "#4d4747");
    }
  }
  function drawBooster(cx: number) {
    for (let y = 96; y < 112; y++) row(y, cx, Math.max(1, Math.round(6 * (1 - Math.pow(1 - (y - 96) / 16, 2)))), PAL.red);
    for (let y = 112; y < 262; y++) row(y, cx, 6, PAL.hull);
    for (const y of [128, 244]) row(y, cx, 6, PAL.steel);
    bell(cx, 262, 3, 6, 21);
    R(cx - 4, 283, 8, 5, "#1a0d0d");
    R(cx - 3, 283, 6, 1, "#6b6463");
  }
  const doorK: Partial<Record<TargetId, number>> = {};
  // lit doors: litK eases 0 → 1 so a door warms up instead of snapping on
  let lit: ReadonlySet<TargetId> = new Set();
  const litK: Partial<Record<TargetId, number>> = {};
  let hovered: Target | null = null;
  let tourFocus: TargetId | null = null; // the door the tour is showing
  // Doors stay shut while the astronaut waits; they only open when he walks
  // through one. (The "inviting doors" that slid open one at a time were
  // removed on 2026-12-14 at the owner's request.)
  function drawDoor(s: Target) {
    const y0 = s.floor - 11,
      inv = 0,
      k = Math.max(doorK[s.id] ?? 0, inv),
      // every door looks the same (plain white); live phases show on the signs instead.
      // Only the door the tour is talking about lights up in its section colour.
      lk = tourFocus === s.id ? 1 : 0,
      lc = SIGN_COL[s.id],
      on = lk > 0.5;
    if (lk > 0) {
      // soft square halo on the hull, pulsing gently
      const pulse = reduce ? 1 : 0.85 + 0.15 * Math.sin(time * 3 + s.top);
      for (const [d, a] of [
        [6, 0.1],
        [4, 0.14],
        [2, 0.22],
        [1, 0.35],
      ]) {
        o.globalAlpha = a * lk * pulse;
        R(DOOR_X - 1 - d, y0 - 1 - d, 10 + 2 * d, 13 + 2 * d, lc);
      }
      o.globalAlpha = 1;
    }
    if (inv > 0) {
      // warm light around the frame and a pool of it on the walkway below
      const g = Math.min(1, inv / 0.5);
      for (const [d, a] of [
        [7, 0.1],
        [4, 0.18],
        [1, 0.35],
      ]) {
        o.globalAlpha = a * g;
        R(DOOR_X - 1 - d, y0 - 1 - d, 10 + 2 * d, 13 + 2 * d, "#ffe9a8");
      }
      for (let r = 0; r < 3; r++) {
        o.globalAlpha = (0.6 - r * 0.15) * g;
        R(DOOR_X - 1 - r * 2, s.floor + r, 10 + r * 4, 1, "#ffe9a8");
      }
      o.globalAlpha = 1;
    }
    const span = () => [DOOR_X, DOOR_X + 7];
    for (let r = -1; r <= 11; r++) {
      const [a, bb] = span();
      R(a - 1, y0 + r, bb - a + 3, 1, "#1a0d0d");
    }
    for (let r = 0; r < 11; r++) {
      const [a, bb] = span();
      R(a, y0 + r, bb - a + 1, 1, "#4d4747");
    }
    const top = Math.round(4 * (1 - k)),
      bot = Math.round(5 * (1 - k));
    for (let r = 1; r < 10; r++) {
      const [a, bb] = span(),
        ia = a + 1,
        ib = bb - 1;
      if (ib < ia) continue;
      // a lit door's panels glow in the section colour, with white seams
      if (r <= top) R(ia, y0 + r, ib - ia + 1, 1, r === top ? (on ? "#ffffff" : "#8f8886") : on ? (r === 1 ? "#ffffff" : lc) : "#e6e2e0");
      else if (r >= 10 - bot) R(ia, y0 + r, ib - ia + 1, 1, r === 10 - bot ? (on ? "#ffffff" : "#8f8886") : on ? lc : "#d3cdcb");
      else {
        R(ia, y0 + r, ib - ia + 1, 1, on ? lc : inv > 0 ? "#ffd36b" : "#d6f3ff");
        if (ib - ia > 1) R(ia + 1, y0 + r, ib - ia - 1, 1, on && r >= 6 ? lc : inv > 0 ? "#fff6d6" : "#ffffff");
      }
    }
    R(DOOR_X + 2, y0 - 3, 4, 1, k > 0 ? "#4dff9a" : on ? lc : "#ff1a1a");
  }
  function drawRocket() {
    drawBooster(79);
    drawBooster(141);
    for (const y of [140, 236]) {
      R(85, y, 7, 1, "#7d7776");
      R(128, y, 7, 1, "#7d7776");
    }
    // JVA-red nose and a red band near the fins
    for (let y = 40; y < 262; y++) row(y, CX, coreHW(y), y < 58 || (y >= 224 && y < 228) ? PAL.red : PAL.hull);
    // a seam under each section, the doorless top one (40–76) too
    for (const y of [76, ...SECTIONS.map((s) => s.bot)]) {
      const hw = coreHW(y);
      R(CX - hw + 1, y, hw * 2 - 2, 1, "#ddd6d3");
    }
    for (let y = 230; y < 262; y++) {
      const e = Math.min(20, Math.round((y - 230) * 1.1));
      if (e < 1) continue;
      R(CX - 18 - e, y, e, 1, y >= 258 ? "#8f0f12" : "#e91d1d");
      R(CX + 18, y, e, 1, y >= 258 ? "#6e0a0c" : "#b81414");
      R(CX - 18 - e, y, 1, 1, "#1a0d0d");
      R(CX + 17 + e, y, 1, 1, "#1a0d0d");
      if (e < 20) R(CX - 17 - e, y, 1, 1, "#ff6a5a");
    }
    R(CX - 38, 262, 76, 1, "#1a0d0d");
    for (const x of [102, 110, 118]) bell(x, 262, 2, 4, 21);
    R(CX - 12, 283, 24, 5, "#1a0d0d");
    R(CX - 11, 283, 22, 1, "#6b6463");
    for (const s of SECTIONS) drawDoor(s);
    if (hovered && !hovered.ground) {
      o.globalAlpha = 0.14 + 0.06 * Math.sin(time * 6);
      for (let y = hovered.top; y < hovered.bot; y++) {
        const hw = coreHW(y);
        R(CX - hw, y, hw * 2, 1, "#ffffff");
      }
      o.globalAlpha = 1;
    }
  }
  function drawPad() {
    const PH = 20; // pad height: room for the engraved JVA above and below
    R(5, GROUND, 174, PH + 1, "#16161d");
    R(6, GROUND, 172, PH, "#7d828c");
    R(6, GROUND, 172, 1, "#b4b9c3");
    R(6, GROUND + 1, 172, 1, "#9aa0ab");
    R(6, GROUND + PH - 1, 172, 1, "#4a4e5a");
    // vent slots, kept clear of the tower footing and mirrored around the JVA recess
    for (let x = 12; x < 176; x += 14) {
      if (x > 70 && x < 112) continue;
      R(x, GROUND + 9, 4, 2, "#4a4e5a");
      R(x, GROUND + 9, 4, 1, "#30333d");
    }
    for (const x of [76, 108]) {
      R(x, GROUND + 2, 1, PH - 4, "#5d626d");
      R(x + 1, GROUND + 2, 1, PH - 4, "#9aa0ab");
    }
    R(78, GROUND + 2, 30, PH - 4, "#5d626d");
    R(78, GROUND + 2, 30, 1, "#3e424c");
    litText(
      [
        ["J", 81, GROUND + 5],
        ["V", 89, GROUND + 5],
        ["A", 97, GROUND + 5],
      ],
      2,
      (px) => (px - 81) / 24,
      78,
      GROUND + 2,
      30,
      PH - 4,
    );
  }
  /* holographic timeline display, between the tower and the rocket */
  const HOLO = { x: 37, y: 258, w: 35, h: 18, cx: 54, glitch: 0, next: 2.5, flick: 1, offs: [] as number[] };
  function drawHolo() {
    const Q = HOLO,
      a = Q.flick * (hovered === SIGN ? 1.3 : 1);
    R(Q.cx - 7, 281, 14, 7, "#16161d");
    R(Q.cx - 6, 282, 12, 6, "#3b3f55");
    R(Q.cx - 6, 282, 12, 1, "#6d7290");
    R(Q.cx - 3, 281, 6, 1, "#4dff9a");
    for (let y = Q.y + Q.h; y < 281; y++) {
      const f = (281 - y) / (281 - Q.y - Q.h),
        hw = Math.round(3 + f * 13);
      o.globalAlpha = 0.1 * a;
      R(Q.cx - hw, y, hw * 2, 1, "#3dff8a");
    }
    const scanRow = Math.floor(time * 16) % (Q.h + 10);
    const lines: Record<number, number> = { 10: 22, 13: 17, 16: 25 };
    const tx = Q.x + Math.floor((Q.w - textW("TIMELINE")) / 2);
    for (let r = 0; r < Q.h; r++) {
      const dx = Q.glitch > 0 ? Q.offs[r] || 0 : 0,
        y = Q.y + r,
        x = Q.x + dx;
      o.globalAlpha = Math.min(1, (0.3 + (r % 2 ? 0 : 0.08) + (r === scanRow ? 0.3 : 0)) * a);
      R(x, y, Q.w, 1, "#1fff7a");
      o.globalAlpha = Math.min(1, 0.92 * a);
      if (r === 0 || r === Q.h - 1) R(x, y, Q.w, 1, "#9dffc4");
      else {
        R(x, y, 1, 1, "#9dffc4");
        R(x + Q.w - 1, y, 1, 1, "#9dffc4");
      }
      if (r >= 2 && r < 7) {
        const j = r - 2;
        [..."TIMELINE"].forEach((ch, i) => {
          const f = FONT[ch];
          for (let c = 0; c < 3; c++) if (f[j * 3 + c] === "c") R(tx + dx + i * 4 + c, y, 1, 1, "#ffffff");
        });
      }
      if (r === 8) R(x + 3, y, Q.w - 6, 1, "#9dffc4");
      if (lines[r]) {
        R(x + 3, y, 4, 1, "#ffffff");
        R(x + 9, y, lines[r], 1, "#ffffff");
      }
    }
    if (Q.glitch > 0) {
      o.globalAlpha = 0.6 * a;
      R(Q.x - 2 + Math.round(Math.random() * 4), Q.y + Math.floor(Math.random() * Q.h), Q.w, 1, "#ffffff");
    }
    o.globalAlpha = 1;
  }
  /* ---------- telling people the timeline hologram can be tapped ---------- */
  // A pixel hand taps the board, green rings spreading from it, on the pad
  // until this phone has opened the timeline once.
  const TL_SEEN_KEY = "jva:timeline-seen";
  let tlSeen = readFlag(TL_SEEN_KEY),
    hintK = 0, // 0..1, fades in a moment after the astronaut is on the pad
    hintWait = 0;
  const hintOn = () => !tlSeen && ready && atHome && !locked && !flying;
  function updateHint(dt: number) {
    if (!hintOn()) {
      hintWait = 0;
      hintK = Math.max(0, hintK - dt * 4);
      return;
    }
    hintWait += dt;
    if (hintWait > 1.2) hintK = Math.min(1, hintK + dt * 3);
  }
  const HAND = ["bbbbb..", "wwwww..", "wwwwws.", "wswsws.", "wwwwws.", ".wwws..", "..ww...", "..ww...", "..ws..."];
  const HAND_COL: Record<string, string> = { b: "#e91d1d", w: "#ffffff", s: "#c9c4d8" };
  function drawHint() {
    if (hintK <= 0) return;
    const Q = HOLO;
    // tap, tap: the finger dips onto the board's top edge every 1.2 s, and a ring spreads out
    const ph = reduce ? 0.6 : (time % 1.2) / 1.2,
      down = ph > 0.25 && ph < 0.45 ? 2 : 0;
    if (ph > 0.35 && !reduce) {
      const e = (ph - 0.35) / 0.65;
      o.globalAlpha = (1 - e) * 0.9 * hintK;
      const g = Math.round(1 + e * 7);
      R(Q.x - g, Q.y - g, Q.w + g * 2, 1, "#c6ffdd");
      R(Q.x - g, Q.y + Q.h - 1 + g, Q.w + g * 2, 1, "#c6ffdd");
      R(Q.x - g, Q.y - g, 1, Q.h + g * 2, "#c6ffdd");
      R(Q.x + Q.w - 1 + g, Q.y - g, 1, Q.h + g * 2, "#c6ffdd");
    }
    o.globalAlpha = hintK;
    const bob = reduce ? 0 : Math.round(Math.sin(time * 2.2));
    drawSprite(HAND, HAND_COL, Q.x + Q.w - 7, Q.y + 3 + down - (down ? 0 : 2 + bob), 1);
    o.globalAlpha = 1;
  }

  /* ---------- the General: opens the Internship Board ---------- */
  // He always stands on the pad, right of the rocket (his "Hey, you forgot
  // something!" entrance was removed on 2026-12-14: the first-visit tour
  // introduces him instead). Tapping him walks the astronaut over and opens
  // the dialogue (onTalk; the page draws it).
  const G = {
    x: GEN_X,
    dir: -1,
    to: null as number | null,
    res: null as null | (() => void),
    dist: 0,
    // his idle routine on the pad (updateGeneral): ox = steps off his spot, punch = fist in palm
    ox: 0,
    pacing: false,
    punch: false,
    idleT: 0,
  };
  function drawGeneral() {
    const look = GENERAL_LOOK;
    // (his punches, steps and turns come from idleGeneral, talking or not)
    const sp = G.to !== null || G.pacing ? (Math.floor(G.dist / 4) % 2 ? look.walk : look.stand) : G.punch ? look.pose : look.stand;
    const gx = G.x + G.ox;
    // a soft glow now and then says he can be tapped (not while he gives the tour)
    if (G.to === null && !genTalking) drawAura(sp, gx, GROUND, G.dir);
    drawSprite(sp, look.col, gx, GROUND, G.dir);
  }
  // A pixel halo just outside the sprite's dark outline: a white ring 2 pixels out,
  // a fainter one 3 out, swelling now and then (steady with reduced motion).
  function drawAura(sp: string[], x: number, footY: number, flip: number) {
    const h = sp.length,
      w = sp[0].length,
      X = Math.round(x) - 3 - ((w - 7) >> 1),
      Y = Math.round(footY) - h;
    const at = (r: number, c: number) => r >= 0 && r < h && c >= 0 && c < w && sp[r][flip > 0 ? c : w - 1 - c] !== ".";
    // one slow swell every 4 s, dark in between
    const ph = (time % 4) / 1.6;
    const pulse = reduce ? 0.6 : ph < 1 ? 0.85 * Math.sin(ph * Math.PI) : 0;
    if (pulse < 0.02) return;
    for (let r = -3; r < h; r++)
      for (let c = -3; c < w + 3; c++) {
        if (at(r, c)) continue;
        let d = 9;
        for (let dr = -3; dr <= 3 && d > 1; dr++)
          for (let dc = -3; dc <= 3; dc++) if (at(r + dr, c + dc)) d = Math.min(d, Math.abs(dr) + Math.abs(dc));
        if (d !== 2 && d !== 3) continue;
        o.globalAlpha = d === 2 ? pulse : pulse * 0.4;
        R(X + c, Y + r, 1, 1, "#ffffff");
      }
    o.globalAlpha = 1;
  }
  // On the pad, while nobody needs him, he walks his beat (a 12 s loop): stands,
  // marches slowly towards the rocket, stops and looks it over, glances back,
  // marches home. Every other loop he ends with two slow, heavy fist-into-palm
  // hits. While he gives the tour he talks: a step to the side now and then,
  // and a single punch every few seconds instead of a flurry.
  const GEN_LOOP = 12;
  let genTalking = false;
  function idleGeneral(dt: number) {
    const free = atHome && !locked && !flying && !P.path.length && !genTalking && !reduce;
    const talking = genTalking && !reduce;
    G.punch = false;
    let want = 0,
      face = -1; // which way he looks while standing still
    if (free) {
      G.idleT += dt;
      const ph = G.idleT % GEN_LOOP,
        punchLoop = Math.floor(G.idleT / GEN_LOOP) % 2 === 0;
      if (ph >= 2 && ph < 6.5) want = -14; // out towards the rocket, and a stop there
      if (ph >= 5 && ph < 5.8) face = 1; // glances back over his shoulder
      if (punchLoop && ph >= 9.5 && ph < 10.6) G.punch = ph < 9.85 || ph >= 10.2;
    } else {
      G.idleT = 0;
      if (talking) {
        if (time % 6 >= 2.4 && time % 6 < 4.4) want = -2; // a step to the side and back
        const p = time % 3.2;
        G.punch = p >= 1.2 && p < 1.55; // one hit every 3.2 s
      }
    }
    const d = want - G.ox,
      step = (free ? 6 : talking ? 5 : 20) * dt;
    G.pacing = Math.abs(d) > 0.01;
    if (G.pacing) {
      G.punch = false;
      G.dir = Math.sign(d);
      G.ox = Math.abs(d) <= step ? want : G.ox + Math.sign(d) * step;
      G.dist += Math.min(step, Math.abs(d));
    } else if (G.to === null) G.dir = face;
  }
  function updateGeneral(dt: number) {
    if (G.to === null) return idleGeneral(dt);
    const d = G.to - G.x,
      sp = WALK_SPEED * 0.55 * mul() * dt; // a slow, heavy march
    G.dir = Math.sign(d) || G.dir;
    if (Math.abs(d) <= sp) {
      G.x = G.to;
      G.to = null;
      G.dir = -1;
      const r = G.res;
      G.res = null;
      if (r) r();
    } else {
      G.x += Math.sign(d) * sp;
      G.dist += sp;
    }
  }
  // drag slows a puff down (the lift-off cloud), grow is how fast it swells (px/s)
  type Puff = { x: number; y: number; vx: number; vy: number; r: number; life: number; t: number; drag?: number; grow?: number };
  let puffs: Puff[] = [],
    puffT = 0,
    dustT = 0;
  function drawPuffs() {
    for (const p of puffs) {
      o.globalAlpha = Math.max(0, 0.55 * (1 - p.t / p.life));
      disc(Math.round(p.x), Math.round(p.y), Math.round(p.r), "#e2d6d2");
    }
    o.globalAlpha = 1;
  }

  /* ---------- the pilot ---------- */
  const P = {
    x: 0,
    y: GROUND,
    dir: -1,
    vis: false,
    path: [] as Pt[],
    res: null as null | (() => void),
    dist: 0,
    mode: "stand" as "stand" | "walk" | "climb",
    boost: 1,
    hop: 0, // height off the ground while jumping
    pose: null as null | "crouch" | "jump",
  };
  function drawPilot() {
    if (!P.vis) return;
    const sp =
      P.pose === "jump" ? JUMP : P.pose === "crouch" ? CROUCH : P.mode === "climb" ? CLIMB : P.mode === "walk" && Math.floor(P.dist / 4) % 2 === 0 ? WALK : STAND;
    const flip = P.mode === "climb" ? (Math.floor(P.dist / 4) % 2 ? -1 : 1) : P.dir;
    drawSprite(sp, COL, P.x, P.y - P.hop, flip);
    // hurrying: white speed lines flicker behind him
    if (fast && !reduce && P.mode !== "stand") {
      o.globalAlpha = 0.85;
      const x = Math.round(P.x),
        y = Math.round(P.y);
      for (let i = 0; i < 3; i++) {
        const len = 3 + ((i + Math.floor(time * 14)) % 2) * 2;
        if (P.mode === "walk") {
          const bx = x - P.dir * (6 + (i % 2) * 2);
          R(P.dir > 0 ? bx - len : bx, y - 9 + i * 3, len, 1, "#ffffff");
        } else R(x - 3 + i * 3, y + 2 + (i % 2) * 2, 1, len, "#ffffff");
      }
      o.globalAlpha = 1;
    }
  }
  // A character sprite with a dark 1 px outline, standing on footY, centred on x.
  function drawSprite(sp: string[], col: Record<string, string>, x: number, footY: number, flip: number) {
    const h = sp.length,
      w = sp[0].length,
      X = Math.round(x) - 3 - ((w - 7) >> 1),
      Y = Math.round(footY) - h;
    const ch = (r: number, c: number) => sp[r][flip > 0 ? c : w - 1 - c];
    const at = (r: number, c: number) => r >= 0 && r < h && c >= 0 && c < w && ch(r, c) !== ".";
    for (let r = -1; r < h; r++)
      for (let c = -1; c <= w; c++) {
        if (at(r, c)) R(X + c, Y + r, 1, 1, col[ch(r, c)]);
        else if (at(r - 1, c) || at(r + 1, c) || at(r, c - 1) || at(r, c + 1)) R(X + c, Y + r, 1, 1, "#0d0b18");
      }
  }
  let fast = false;
  const mul = () => (fast ? 2.6 : 1) * (reduce ? 2 : 1);
  function walkTo(pts: Pt[], boost = 1): Promise<void> {
    return new Promise((res) => {
      P.path = pts;
      P.res = res;
      P.boost = boost;
    });
  }
  function pathFrom(dest: Pt): Pt[] {
    const pts: Pt[] = [];
    if (dest.y !== P.y) {
      if (P.x !== LADDER) pts.push({ x: LADDER, y: P.y });
      pts.push({ x: LADDER, y: dest.y });
    }
    pts.push({ x: dest.x, y: dest.y });
    return pts;
  }
  function updatePilot(dt: number) {
    if (!P.path.length) {
      P.mode = "stand";
      return;
    }
    const t = P.path[0],
      dx = t.x - P.x,
      dy = t.y - P.y;
    if (dx) {
      P.mode = "walk";
      P.dir = Math.sign(dx);
      const sp = WALK_SPEED * P.boost * mul() * dt;
      if (Math.abs(dx) <= sp) P.x = t.x;
      else P.x += Math.sign(dx) * sp;
      P.dist += Math.min(sp, Math.abs(dx));
    } else if (dy) {
      P.mode = "climb";
      const sp = CLIMB_SPEED * mul() * dt;
      if (Math.abs(dy) <= sp) P.y = t.y;
      else P.y += Math.sign(dy) * sp;
      P.dist += Math.min(sp, Math.abs(dy));
    }
    if (P.x === t.x && P.y === t.y) {
      P.path.shift();
      if (!P.path.length) {
        P.mode = "stand";
        const r = P.res;
        P.res = null;
        if (r) r();
      }
    }
  }

  /* ---------- tweens, camera, dissolve ---------- */
  const tweens: Tween[] = [];
  const tween = (dur: number, fn: (k: number) => void) =>
    new Promise<void>((res) => tweens.push({ t: 0, dur: Math.max(0.01, dur / mul()), fn, res }));
  let cam: Cam = { x: 0, y: 0, z: 1 },
    atHome = true,
    fadeP = 0;
  const camHome = (): Cam => ({ x: W / 2 - ox, y: H / 2 - oy, z: 1 });
  const camTo = (from: Cam, to: Cam) =>
    tween(reduce ? 0.4 : 0.9, (k) => {
      const e = ease(k);
      cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z * Math.pow(to.z / from.z, e) };
    });
  // Ground signs: where the astronaut stands in front of it, and what the camera zooms to.
  const groundSpot = (t: Target): { stand: number; focus: Pt } =>
    t === GENERAL ? { stand: GEN_X - 12, focus: { x: GEN_X - 6, y: GROUND - 9 } } : { stand: 43, focus: { x: HOLO.cx, y: HOLO.y + HOLO.h / 2 } };
  const focusOf = (t: Target): Cam => (t.ground ? { ...groundSpot(t).focus, z: 5 } : { x: DOOR_X + 4, y: t.floor - 6, z: 6 });

  const host = cv.parentElement ?? document.body;

  /* ---------- the astronaut's speech bubble in the intro ---------- */
  // Letters appear one by one; it stays above his helmet and jumps with him. Styled by .lp-say.
  const sayEl = document.createElement("div");
  sayEl.className = "lp-say";
  sayEl.setAttribute("role", "status");
  const sayChars: HTMLElement[] = [];
  for (const [t, red] of [
    ["WELCOME TO ", false],
    ["JVA", true],
    ["\n", false],
    ["PRODUCT EXPO!", false],
  ] as const) {
    if (t === "\n") {
      sayEl.append(document.createElement("br"));
      continue;
    }
    const into = red ? sayEl.appendChild(document.createElement("b")) : sayEl;
    for (const ch of t) {
      const i = document.createElement("i");
      i.textContent = ch;
      into.append(i);
      sayChars.push(i);
    }
  }
  host.append(sayEl);
  let view = { x: 0, y: 0 }; // top-left of the visible part of the scene, set by each frame
  // Puts a bubble above a head at scene point (sx, sy), kept on screen, its tail aimed at the head.
  function placeBubble(el: HTMLElement, sx: number, sy: number) {
    const k = (cam.z * scale) / dpr;
    const hx = (ox + sx - view.x) * k,
      hy = (oy + sy - view.y) * k;
    const bw = el.offsetWidth,
      bh = el.offsetHeight;
    const x = Math.max(12, Math.min(innerWidth - bw - 12, hx - bw / 2)),
      y = hy - bh - 22;
    el.style.transform = `translate(${x}px,${y}px)`;
    el.style.setProperty("--tx", Math.max(16, Math.min(bw - 16, hx - x)) + "px");
  }
  function placeSay() {
    if (sayEl.classList.contains("lp-say-on")) placeBubble(sayEl, P.x + 0.5, P.y - P.hop - 11);
  }

  async function say() {
    sayChars.forEach((c) => c.classList.remove("lp-say-ch"));
    sayEl.classList.add("lp-say-on");
    placeSay();
    await tween(0.2, () => {});
    await tween(1.1, (k) => {
      const n = Math.ceil(k * sayChars.length);
      sayChars.forEach((c, i) => c.classList.toggle("lp-say-ch", i < n));
    });
  }

  /* ---------- one big jump for joy, game-style ---------- */
  // Crouch, spring up fast, hang at the top with a sparkle, drop faster, land on bent knees.
  type Spark = { x: number; y: number; vx: number; vy: number; t: number; life: number; c: string };
  let sparks: Spark[] = [];
  const dust = () => {
    if (reduce) return;
    for (const d of [-1, 1]) puffs.push({ x: P.x + d * 3, y: GROUND - 1, vx: d * 12, vy: -2, r: 1, life: 0.45, t: 0 });
  };
  function drawSparks(dt: number) {
    for (const p of sparks) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
    }
    sparks = sparks.filter((p) => p.t < p.life);
    for (const p of sparks) {
      const x = Math.round(p.x),
        y = Math.round(p.y),
        a = 1 - p.t / p.life;
      o.globalAlpha = a;
      R(x, y, 1, 1, p.c);
      if (a > 0.45) {
        R(x - 1, y, 1, 1, p.c);
        R(x + 1, y, 1, 1, p.c);
        R(x, y - 1, 1, 1, p.c);
        R(x, y + 1, 1, 1, p.c);
      }
    }
    o.globalAlpha = 1;
  }
  async function jump() {
    const HJ = reduce ? 0 : 8; // about three quarters of his height
    P.pose = "crouch";
    await tween(0.13, () => {});
    P.pose = "jump";
    dust();
    await tween(0.3, (k) => {
      P.hop = HJ * (1 - (1 - k) * (1 - k)); // fast take-off, slowing near the top
    });
    if (!reduce)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        sparks.push({
          x: P.x + 0.5 + Math.cos(a) * 8,
          y: P.y - P.hop - 6 + Math.sin(a) * 8,
          vx: Math.cos(a) * 22,
          vy: Math.sin(a) * 22,
          t: 0,
          life: 0.5,
          c: i % 2 ? "#fff" : "#ffd84a",
        });
      }
    await tween(0.08, () => {}); // hang time
    await tween(0.24, (k) => {
      P.hop = HJ * (1 - k * k); // falls faster than it rose
    });
    P.hop = 0;
    P.pose = "crouch";
    dust();
    await tween(0.12, () => {});
    P.pose = null;
  }

  /* ---------- section signs beside the rocket (real buttons) ---------- */
  // Outlined pixel text with a coloured underline and an arrow nudging at the
  // rocket. The timeline sign sits on the hologram and only shows when focused.
  tagsEl.replaceChildren();
  const tagEls = TARGETS.map((t) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "lp-tag" + (t.ground ? " lp-tag-sign" : "");
    el.dataset.target = t.id;
    el.style.setProperty("--c", SIGN_COL[t.id]);
    const arrow = document.createElement("i");
    const bd = document.createElement("span");
    bd.className = "lp-tag-bd";
    const name = document.createElement("strong");
    name.textContent = t.label;
    bd.append(name);
    const badge = document.createElement("span");
    badge.className = "lp-tag-live";
    badge.textContent = "Live";
    badge.hidden = true;
    el.append(arrow, bd, badge);
    el.addEventListener("click", () => void go(t));
    el.addEventListener("pointerenter", () => {
      hovered = t;
    });
    el.addEventListener("pointerleave", () => {
      hovered = null;
    });
    tagsEl.appendChild(el);
    return el;
  });
  function labelTags() {
    TARGETS.forEach((t, i) => {
      const on = live.has(t.id);
      tagEls[i].setAttribute("aria-label", on ? `${t.label} (live now)` : t.label);
      (tagEls[i].lastElementChild as HTMLElement).hidden = !on;
    });
    if (ready) placeTags();
  }
  function placeTags() {
    const k = scale / dpr,
      widest = Math.max(...tagEls.filter((_, i) => !TARGETS[i].ground).map((el) => el.offsetWidth));
    const left = Math.min((ox + CX + 42) * k, innerWidth - widest - 6); // one shared left edge so the labels line up
    TARGETS.forEach((t, i) => {
      const el = tagEls[i];
      if (t.ground) {
        const { focus } = groundSpot(t);
        el.style.left = (ox + focus.x) * k + "px";
        el.style.top = (oy + focus.y + 2) * k + "px";
      } else {
        el.style.left = left + "px";
        el.style.top = (oy + t.floor - 6) * k + "px";
      }
    });
  }
  let ready = false;
  const showTags = (on: boolean) => {
    if (on) placeTags();
    tagEls.forEach((el, i) => {
      el.style.setProperty("--dl", on ? i * 70 + "ms" : "0ms");
      el.disabled = !on;
    });
    tagsEl.classList.toggle("lp-tags-off", !on);
    if (ready !== on) {
      ready = on;
      opts.onReady(on);
    }
  };
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const cw = innerWidth,
      ch = innerHeight,
      dw = Math.round(cw * dpr),
      dh = Math.round(ch * dpr);
    cv.width = dw;
    cv.height = dh;
    cv.style.width = cw + "px";
    cv.style.height = ch + "px";
    // On a phone the width decides the size. The outer 7 px each side are only
    // sky and the pad's rim, so they may go off-screen to make everything bigger.
    scale = Math.max(1, Math.min(dw / (SW - 14), dh / (SH + 36)));
    W = Math.ceil(dw / scale);
    H = Math.ceil(dh / scale);
    off.width = W;
    off.height = H;
    ox = Math.floor((W - SW) / 2);
    // sit the scene a little low, but keep the pad clear of the buttons at the bottom
    oy = Math.max(0, Math.min(Math.floor((H - SH) * 0.8), H - 310 - Math.ceil((40 * dpr) / scale)));
    buildBg();
    placeTags();
  }

  /* ---------- flow ---------- */
  let locked = true,
    goId = 0;
  async function go(t: Target) {
    if (locked || !atHome || destroyed) return;
    if (t === SIGN) {
      tlSeen = true;
      setFlag(TL_SEEN_KEY);
    }
    const id = ++goId;
    fast = false;
    tagEls.forEach((el, i) => el.classList.toggle("lp-tag-on", TARGETS[i] === t));
    const dest = t.ground ? { x: groundSpot(t).stand, y: GROUND } : { x: DOOR_X + 4, y: t.floor };
    await walkTo(pathFrom(dest));
    if (id !== goId) return;
    locked = true;
    showTags(false);
    hovered = null;
    if (t === GENERAL) {
      // face each other, then the page opens the dialogue
      P.dir = 1;
      G.dir = -1;
      await tween(0.3, () => {});
      if (!destroyed && id === goId) opts.onTalk();
      return;
    }
    if (t.ground) {
      P.dir = 1;
      await tween(0.35, () => {});
    } else {
      P.dir = 1;
      await tween(0.2, (k) => {
        doorK[t.id] = k;
      });
      await tween(0.12, () => {});
      P.vis = false;
      await tween(0.2, (k) => {
        doorK[t.id] = 1 - k;
      });
    }
    atHome = false;
    await zoomIn(t);
  }
  async function zoomIn(t: Target) {
    atHome = false;
    await camTo(camHome(), focusOf(t));
    await tween(0.5, (k) => {
      fadeP = k;
    });
    if (!destroyed) opts.onEnter({ id: t.id, path: t.path });
  }
  async function endTalk(open: boolean) {
    if (destroyed) return;
    if (open) return zoomIn(GENERAL);
    locked = false;
    tagEls.forEach((el) => el.classList.remove("lp-tag-on"));
    showTags(true);
  }
  // Coming back from a section's page: start zoomed in on its door, in the dark,
  // then fade in, step out and pull the camera back to the whole pad.
  async function stepOut(t: Target) {
    atHome = false;
    locked = true;
    cam = focusOf(t);
    fadeP = 1;
    if (t.ground) {
      P.vis = true;
      P.x = groundSpot(t).stand;
      P.y = GROUND;
      P.dir = 1;
    }
    await tween(0.4, (k) => {
      fadeP = 1 - k;
    });
    const id = ++goId;
    if (!t.ground) {
      await tween(0.2, (k) => {
        doorK[t.id] = k;
      });
      P.x = DOOR_X + 4;
      P.y = t.floor;
      P.vis = true;
      void walkTo([{ x: STAY_X, y: t.floor }]).then(() => {
        if (id === goId) P.dir = 1;
      });
    }
    const closeDoor = () =>
      tween(0.2, (k) => {
        doorK[t.id] = 1 - k;
      });
    await camTo(focusOf(t), camHome());
    if (!t.ground) void closeDoor();
    atHome = true;
    locked = false;
    tagEls.forEach((el) => el.classList.remove("lp-tag-on"));
    showTags(true);
  }
  /* ---------- the first-visit tour (the page draws the General's lines) ---------- */
  // The camera pans and zooms to whatever he is talking about. The dialogue box
  // sits at the top of the screen, so each subject is framed a little below the middle.
  let touring = false,
    lookId = 0;
  function tourCam(spot: TourSpot): Cam {
    if (spot === "pad" || spot === "qr") return camHome();
    let p: Pt, z: number;
    if (spot === "general") {
      p = { x: GEN_X - 4, y: GROUND - 10 };
      z = GEN_Z;
    } else if (spot === "sky") {
      // the astronaut with a patch of sky above him, for the hurry demo
      p = { x: IDLE - 12, y: P.y - 22 };
      z = 2.4;
    } else if (spot === "badge" || spot === "timeline") {
      // the Dashboard door and the Timeline hologram together
      p = { x: 80, y: 244 };
      z = 1.9;
    } else {
      const s = SECTIONS.find((x) => x.id === spot)!;
      p = { x: DOOR_X + 12, y: (s.top + s.bot) / 2 };
      z = 2;
    }
    return { x: p.x, y: p.y - (H / z) * 0.1, z };
  }
  // Pans from wherever the camera is now; a newer look takes over from an older one.
  function look(to: Cam) {
    const id = ++lookId,
      from = { ...cam };
    return tween(reduce ? 0.4 : 0.9, (k) => {
      if (id !== lookId) return;
      const e = ease(k);
      cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z * Math.pow(to.z / from.z, e) };
    }).then(() => id === lookId);
  }
  const tagsShown = (on: boolean) => {
    if (on) placeTags();
    tagsEl.classList.toggle("lp-tags-off", !on);
  };
  function tourStart(): boolean {
    if (touring || destroyed || flying || locked || !atHome || P.path.length) return false;
    touring = true;
    genTalking = true;
    locked = true;
    fast = false;
    hovered = null;
    return true;
  }
  // The "tap the sky" step: he walks off slowly, a tap lands in the sky and
  // he runs back with speed lines, over and over until the step changes.
  let demoId = 0;
  function demoStop() {
    demoId++;
    fast = false;
    if (P.x !== IDLE && P.vis) {
      P.res = null;
      P.path = [{ x: IDLE, y: P.y }];
    }
  }
  async function hurryDemo() {
    const id = ++demoId,
      y = P.y;
    const on = () => id === demoId && touring && !destroyed;
    const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
    while (on()) {
      fast = false;
      await walkTo([{ x: IDLE - 26, y }]);
      if (!on()) return;
      await wait(0.25);
      if (!on()) return;
      const k = (cam.z * scale) / dpr;
      ripple((ox + P.x - 10 - view.x) * k, (oy + y - 24 - view.y) * k);
      fast = true;
      await walkTo([{ x: IDLE, y }]);
      if (!on()) return;
      fast = false;
      await wait(0.9);
    }
  }
  async function tourLook(spot: TourSpot) {
    if (!touring || destroyed) return;
    demoStop();
    tourFocus = spot === "quiz" || spot === "pitch" || spot === "invest" || spot === "badge" ? spot : null;
    if (spot !== "pad") {
      atHome = false;
      tagsShown(false);
    }
    const done = await look(tourCam(spot));
    if (done && spot === "sky" && touring) void hurryDemo();
    if (done && spot === "pad" && touring) {
      atHome = true;
      tagsShown(true);
    }
  }
  async function tourEnd() {
    if (!touring || destroyed) return;
    demoStop();
    touring = false;
    genTalking = false;
    tourFocus = null;
    if (await look(camHome())) {
      atHome = true;
      locked = false;
      tagsShown(true);
    }
  }
  // Intro after sign-up: the astronaut first fills about a third of the
  // screen, then walks to the rocket while the camera pulls back, so he
  // shrinks into the scene. The camera keeps him in shot the whole way.
  const INTRO_X = 168;
  let introCam = false,
    introZ = 1;
  function introFrame() {
    const p = Math.min(1, Math.max(0, (INTRO_X - P.x) / (INTRO_X - IDLE))),
      e = ease(p),
      h = camHome();
    const z = Math.pow(introZ, 1 - e); // geometric zoom, so the shrink feels even
    // while he is big, aim at his helmet so he stands in the lower half and his speech bubble fits above
    const px = P.x,
      py = P.y - 6 - 5 * (1 - e);
    cam = { x: px - ((px - h.x) * e) / z, y: py - ((py - h.y) * e) / z, z };
  }
  async function intro() {
    locked = true;
    atHome = false;
    fadeP = 1;
    P.vis = true;
    P.x = INTRO_X;
    P.y = GROUND;
    P.path = [];
    P.dir = -1;
    P.mode = "stand";
    P.hop = 0;
    P.pose = null;
    introZ = reduce ? 1 : Math.max(1, Math.min(16, (H * 0.36) / 11)); // he is 11 px tall
    introCam = true;
    introFrame();
    const id = ++goId;
    await tween(0.7, (k) => {
      fadeP = 1 - k;
    });
    if (id !== goId) return;
    await say(); // "Welcome to JVA Product Expo!"
    await tween(0.45, () => {});
    await jump(); // jumps for joy
    await tween(0.35, () => {});
    if (id !== goId) return;
    sayEl.classList.remove("lp-say-on");
    await walkTo([{ x: IDLE, y: GROUND }], 0.42);
    if (id !== goId) return;
    introCam = false;
    atHome = true;
    cam = camHome();
    fast = false;
    locked = false;
    showTags(true);
  }
  function stand() {
    P.vis = true;
    P.x = IDLE;
    P.y = GROUND;
    P.dir = -1;
    atHome = true;
    locked = false;
    showTags(true);
  }

  function hit(cx: number, cy: number): Target | null {
    if (!atHome) return null;
    const sx = (cx * dpr) / scale - ox,
      sy = (cy * dpr) / scale - oy;
    for (const s of SECTIONS) {
      if (sy >= s.top && sy < s.bot + 2) {
        const hw = coreHW(Math.floor(sy));
        if (sx >= CX - hw - 3 && sx <= CX + hw + 3) return s;
      }
    }
    if (sx >= HOLO.x - 1 && sx <= HOLO.x + HOLO.w && sy >= HOLO.y - 1 && sy <= GROUND) return SIGN;
    if (Math.abs(sx - G.x - G.ox) <= 8 && sy >= GROUND - GEN_H - 4 && sy <= GROUND + 3) return GENERAL;
    return null;
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || locked) return;
    hovered = hit(e.clientX, e.clientY);
    cv.style.cursor = hovered ? "pointer" : "default";
  };
  /* ---------- "Tap anywhere to hurry" ---------- */
  // While the astronaut walks, a small pill at the bottom says tapping speeds
  // him up, until this phone has done it once. Each tap that speeds him up
  // leaves a pixel ring where the finger landed, and he gets speed lines and
  // dust (drawPilot). Styled by .lp-hurry and .lp-ripple in globals.css.
  const HURRY_KEY = "jva:hurry-learned";
  let hurryLearned = readFlag(HURRY_KEY),
    walkT = 0;
  const hurryEl = document.createElement("div");
  hurryEl.className = "lp-hint lp-px lp-hurry";
  hurryEl.setAttribute("aria-hidden", "true");
  hurryEl.textContent = "Tap anywhere to hurry";
  host.append(hurryEl);
  let hurryOn = false;
  function placeHurry(dt: number) {
    walkT = P.path.length ? walkT + dt : 0;
    const on = !hurryLearned && !fast && walkT > 0.35;
    if (on !== hurryOn) {
      hurryOn = on;
      hurryEl.classList.toggle("lp-hurry-on", on);
    }
  }
  function ripple(x: number, y: number) {
    if (reduce) return;
    const r = document.createElement("i");
    r.className = "lp-ripple";
    r.style.left = x + "px";
    r.style.top = y + "px";
    r.addEventListener("animationend", () => r.remove());
    host.append(r);
  }
  const onClick = (e: MouseEvent) => {
    const t = locked ? null : hit(e.clientX, e.clientY);
    if (t) {
      void go(t);
      return;
    }
    if (P.path.length || tweens.length) {
      fast = true;
      ripple(e.clientX, e.clientY);
      if (P.path.length && !hurryLearned) {
        hurryLearned = true;
        setFlag(HURRY_KEY);
      }
    }
  };
  cv.addEventListener("pointermove", onMove);
  cv.addEventListener("click", onClick);
  addEventListener("resize", resize);

  /* ---------- loop ---------- */
  let last = performance.now(),
    raf = 0;
  /* ---------- lift-off (Exit Day reveal) ---------- */
  // lift = scene pixels the rocket has risen, burn = engine flame 0..1, shake = rumble 0..1.
  let lift = 0,
    shake = 0,
    burn = 0,
    flying = false;
  const LIFT_TOP = 460; // far enough to leave every screen
  async function waitHome() {
    while (!destroyed && (locked || !atHome)) await tween(0.25, () => {});
  }
  // 3, 2, 1 (the engines cough into life on "1"), lift-off with a cloud of
  // smoke rolling along the pad, the climb and fireworks in the sky it left.
  // Before that (2026-12-15) the astronaut boards: up the ladder to the
  // Dashboard door, in, door shut. Then the page moves into the Dashboard,
  // the cockpit of the rocket in flight.
  async function launch(onBeat?: (beat: LaunchBeat) => void) {
    if (flying) return;
    flying = true;
    await waitHome();
    if (destroyed) return;
    locked = true;
    fast = false;
    showTags(false);
    hovered = null;
    const door = SECTIONS[SECTIONS.length - 1]; // the Dashboard, the lowest door
    if (reduce) {
      P.vis = false;
      lift = LIFT_TOP;
      return;
    }
    if (P.vis) {
      await walkTo(pathFrom({ x: DOOR_X + 4, y: door.floor }));
      if (destroyed) return;
      P.dir = 1;
      await tween(0.2, (k) => {
        doorK[door.id] = k;
      });
      await tween(0.12, () => {});
      P.vis = false;
      await tween(0.2, (k) => {
        doorK[door.id] = 1 - k;
      });
      await tween(0.4, () => {});
    }
    for (const n of [3, 2, 1] as const) {
      onBeat?.(n);
      await tween(0.8, (k) => {
        if (n !== 1) return;
        burn = 0.25 * k;
        shake = 0.3 * k;
      });
    }
    onBeat?.("liftoff");
    billow();
    await tween(0.6, (k) => {
      burn = 0.25 + 0.75 * k;
      shake = 0.3 + 0.7 * k;
    });
    await tween(2.4, (k) => {
      lift = LIFT_TOP * k * k * k;
      shake = 1 - k;
    });
    for (let i = 0; i < 5; i++) {
      burst(i);
      await tween(0.3, () => {});
    }
    fireworksOn = !destroyed;
    await tween(0.4, () => {});
  }
  // The cloud the engines push out along the pad at lift-off.
  function billow() {
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      puffs.push({ x: CX + side * (4 + Math.random() * 30), y: 285 - Math.random() * 3, vx: side * (30 + Math.random() * 50), vy: -1 - Math.random() * 4, r: 2, life: 2.4 + Math.random(), t: 0, drag: 1.2, grow: 3 });
    }
  }
  /* ---------- fireworks after lift-off ---------- */
  // Pixel bursts that fall a little and fade, each in a section colour.
  type Ember = { x: number; y: number; vx: number; vy: number; t: number; life: number; c: string };
  let embers: Ember[] = [],
    fireworksOn = false, // one now and then while the rocket is away
    fwT = 0;
  function burst(i: number) {
    const x = 34 + ((i * 47 + Math.random() * 30) % 112),
      y = 10 + Math.random() * 60,
      c = FIREWORK_COLS[(i + Math.floor(Math.random() * 2)) % FIREWORK_COLS.length],
      n = 32;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + Math.random() * 0.2,
        v = 28 + Math.random() * 18;
      embers.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.1 + Math.random() * 0.5, c });
    }
  }
  function drawEmbers(dt: number) {
    for (const p of embers) {
      p.t += dt;
      const drag = Math.max(0, 1 - 1.8 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + 26 * dt; // gravity
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    embers = embers.filter((p) => p.t < p.life);
    if (fireworksOn && !reduce && (fwT -= dt) <= 0) {
      fwT = 0.9 + Math.random() * 0.9;
      burst(Math.floor(Math.random() * 6));
    }
    for (const p of embers) {
      const f = p.t / p.life;
      o.globalAlpha = 1 - f * f;
      R(Math.round(p.x), Math.round(p.y), 1, 1, f < 0.12 ? "#fff" : p.c);
      if (f < 0.35) R(Math.round(p.x - p.vx * 0.04), Math.round(p.y - p.vy * 0.04), 1, 1, p.c); // a short trail
    }
    o.globalAlpha = 1;
  }
  async function land() {
    if (!flying || destroyed) return;
    fireworksOn = false;
    if (reduce) lift = 0;
    else {
      burn = 0.6;
      await tween(1.6, (k) => {
        lift = LIFT_TOP * Math.pow(1 - k, 3); // fast from above, gentle at the end
        burn = 0.3 + 0.5 * (1 - k);
      });
      await tween(0.4, (k) => {
        burn = 0.3 * (1 - k);
      });
    }
    burn = 0;
    shake = 0;
    flying = false;
    locked = false;
    showTags(true);
  }
  function drawFlame(x: number, y: number, w: number, len: number) {
    for (let i = 0; i < len; i++) {
      const f = i / len,
        hw = Math.max(0, Math.round(w * (1 - f * f) + (Math.random() - 0.5) * 1.5));
      R(x - hw, y + i, hw * 2, 1, f < 0.25 ? "#fff6c2" : f < 0.55 ? "#ffd84a" : f < 0.8 ? "#ff9f1c" : "#e91d1d");
    }
  }
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(k);
      if (k >= 1) {
        tweens.splice(i, 1);
        tw.res();
      }
    }
    updatePilot(dt);
    updateGeneral(dt);
    updateHint(dt);
    dustT -= dt;
    if (fast && !reduce && P.vis && P.mode === "walk" && dustT <= 0) {
      dustT = 0.07;
      puffs.push({ x: P.x - P.dir * 4, y: P.y - 1, vx: -P.dir * (8 + Math.random() * 10), vy: -3 - Math.random() * 3, r: 1, life: 0.55, t: 0 });
    }
    puffT -= dt;
    if (puffT <= 0 && !reduce) {
      puffT = 0.28;
      const bx = [79, 102, 110, 118, 141][Math.floor(Math.random() * 5)],
        side = bx < CX ? -1 : bx > CX ? 1 : Math.random() < 0.5 ? -1 : 1;
      puffs.push({ x: bx + side * 2, y: 284, vx: side * (4 + Math.random() * 8), vy: -2 - Math.random() * 2, r: 1.5, life: 2.6, t: 0 });
    }
    if (!reduce) {
      HOLO.next -= dt;
      if (HOLO.next <= 0) {
        HOLO.glitch = 0.18 + Math.random() * 0.2;
        HOLO.next = 1.8 + Math.random() * 3.5;
      }
      if (HOLO.glitch > 0) HOLO.offs = Array.from({ length: HOLO.h }, () => (Math.random() < 0.4 ? Math.round((Math.random() - 0.5) * 8) : 0));
      HOLO.flick = Math.random() < dt * 1.5 ? 0.25 + Math.random() * 0.4 : 1;
    }
    HOLO.glitch = Math.max(0, HOLO.glitch - dt);
    for (const p of puffs) {
      p.t += dt;
      if (p.drag) p.vx *= Math.max(0, 1 - p.drag * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r = 1.5 + p.t * (p.grow ?? 1.6);
    }
    puffs = puffs.filter((p) => p.t < p.life);
    if (introCam) introFrame();
    else if (atHome) cam = camHome();
    // compose world
    o.clearRect(0, 0, W, H); // transparent: the red sky shows through
    o.drawImage(bg, 0, 0);
    for (const s of stars) {
      const a = 0.45 + 0.55 * Math.sin(time * s.s + s.p);
      if (a < 0.15) continue;
      o.globalAlpha = a;
      o.fillStyle = s.big ? "#ffffff" : "#ffc4b8";
      o.fillRect(s.x, s.y, 1, 1);
      if (s.big && a > 0.8) {
        o.fillRect(s.x - 1, s.y, 3, 1);
        o.fillRect(s.x, s.y - 1, 1, 3);
      }
    }
    o.globalAlpha = 1;
    for (const c of clouds) {
      c.x += c.v * dt * (reduce ? 0 : 1);
      if (c.x > W + 30) c.x = -c.w - 10;
      const x = Math.round(c.x),
        y = Math.round(c.y);
      o.fillStyle = "#3a0b0b";
      o.fillRect(x, y, c.w, 3);
      o.fillRect(x + 3, y - 2, c.w - 8, 2);
      o.fillRect(x + 6, y - 4, 6, 2);
      o.fillStyle = "#5a1414";
      o.fillRect(x + 3, y - 2, c.w - 10, 1);
      o.fillRect(x + 6, y - 4, 5, 1);
    }
    drawPad();
    drawTower();
    drawHolo();
    for (const s of SECTIONS) {
      const want = lit.has(s.id) ? 1 : 0,
        cur = litK[s.id] ?? 0;
      litK[s.id] = reduce ? want : cur + Math.sign(want - cur) * Math.min(Math.abs(want - cur), dt * 3);
    }
    o.save();
    o.translate(Math.round(shake * (Math.random() - 0.5) * 2), -Math.round(lift));
    if (burn > 0) {
      const len = Math.round(6 + burn * 14 + Math.min(30, lift * 0.25));
      for (const x of [79, 141]) drawFlame(x, 288, 3, len);
      for (const x of [102, 110, 118]) drawFlame(x, 288, 2, len + 4);
    }
    drawRocket();
    o.restore();
    if (burn > 0 && !reduce && lift < 200 && Math.random() < 0.7 + burn)
      puffs.push({ x: 70 + Math.random() * 80, y: 286, vx: (Math.random() - 0.5) * 60, vy: -3 - Math.random() * 6, r: 3, life: 2.2, t: 0 });
    // the access arms swing away while the rocket is off the pad
    if (!flying) for (const s of SECTIONS) drawArm(s);
    drawPuffs();
    drawSparks(dt);
    drawEmbers(dt);
    drawGeneral();
    drawPilot();
    drawHint();
    drawTowerLogo();
    // blit with camera
    const vw = W / cam.z,
      vh = H / cam.z;
    let sx = ox + cam.x - vw / 2,
      sy = oy + cam.y - vh / 2;
    sx = Math.max(0, Math.min(W - vw, sx));
    sy = Math.max(0, Math.min(H - vh, sy));
    view = { x: sx, y: sy };
    placeSay();
    placeHurry(dt);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(off, sx, sy, vw, vh, 0, 0, W * scale, H * scale);
    if (fadeP > 0) {
      ctx.fillStyle = "#050307";
      const bs = 4 * scale;
      for (let j = 0; j * bs < cv.height; j++)
        for (let i = 0; i * bs < cv.width; i++) if ((BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16 < fadeP) ctx.fillRect(i * bs, j * bs, bs, bs);
    }
    raf = requestAnimationFrame(frame);
  }

  resize();
  showTags(false);
  if (opts.start.kind === "return") {
    const id = opts.start.id;
    void stepOut(TARGETS.find((t) => t.id === id) ?? SIGN);
  } else if (opts.start.kind === "intro") void intro();
  else stand();
  raf = requestAnimationFrame(frame);

  return {
    setLit(ids) {
      lit = ids;
    },
    launch,
    land,
    setLive(ids) {
      live = ids;
      labelTags();
    },
    endTalk,
    tourStart,
    tourLook: (spot) => void tourLook(spot),
    tourEnd: () => void tourEnd(),
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("click", onClick);
      removeEventListener("resize", resize);
      tagsEl.replaceChildren();
      sayEl.remove();
      hurryEl.remove();
      tweens.length = 0;
    },
  };
}

function makeRnd(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
