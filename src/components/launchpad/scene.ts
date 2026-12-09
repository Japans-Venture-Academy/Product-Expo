// The pixel-art launch pad: an astronaut walks to a rocket on its tower, climbs
// to a section, goes through its door, and the camera zooms in and dissolves.
// When the dissolve is complete, onEnter(path) opens the real page.
// Plain canvas drawing (no libraries); ported from the demo in
// demo/rocket-launchpad.html, with the visual rework from the static
// public/rocket.html (cloud message, section signs, equal sections, lit JVA
// logos, JVA red sky and red rocket trim).

export type TargetId = "results" | "invest" | "pitch" | "quiz" | "badge" | "timeline";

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
  /** The top bar holding the .lp-chip labels: the sky message keeps clear of
   *  them, or fades them out (lp-chip-off) on phones too small for that. */
  hud?: HTMLElement | null;
};

export type Scene = {
  setLive: (ids: ReadonlySet<TargetId>) => void;
  destroy: () => void;
};

const SECTIONS: Target[] = [
  // Top to bottom; read from the bottom up it follows the evening: your badge,
  // Deal Screening, Pitch Meeting, Term Sheet, Exit Day. Labels match the tab bar.
  { id: "results", top: 40, bot: 76, floor: 74, label: "Exit", path: "/results" },
  { id: "invest", top: 78, bot: 114, floor: 112, label: "Invest", path: "/invest" },
  { id: "pitch", top: 116, bot: 152, floor: 150, label: "Pitch", path: "/pitch" },
  { id: "quiz", top: 154, bot: 190, floor: 188, label: "Screening", path: "/guess" },
  { id: "badge", top: 192, bot: 228, floor: 226, label: "Badge", path: "/dashboard" },
];
const SIGN: Target = { id: "timeline", ground: true, label: "Timeline", path: "/timeline", top: 0, bot: 0, floor: 0 };
const TARGETS = [...SECTIONS, SIGN];
// Section colours for the sign arrows and underlines.
const SIGN_COL: Record<TargetId, string> = {
  results: "#ff9f1c",
  pitch: "#ff4d6d",
  quiz: "#a46bff",
  invest: "#2ecc71",
  badge: "#3fa9ff",
  timeline: "#3dff8a",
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
const CLIMB = ["w.www..", "wwwwww.", ".wwwww.", ".kkkkk.", ".kkkkkw", ".kkkkkw", ".wwwww.", ".ww.ww.", ".ww.ww.", ".gg.ww.", "....gg."];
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
  Y: "c.cc.c.c..c..c.",
  Z: "ccc..c.c.c..ccc",
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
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
    // stars
    stars = [];
    for (let i = 0; i < (W * hz) / 260; i++)
      stars.push({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * (hz - 40)), p: rnd() * 6.3, s: 0.6 + rnd() * 2, big: rnd() < 0.12 });
    clouds = [0, 1, 2].map((i) => ({ x: rnd() * W, y: oy + 30 + i * 55 + rnd() * 20, v: 1.5 + rnd() * 2.5, w: 16 + Math.floor(rnd() * 14) }));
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
  let hovered: Target | null = null;
  function drawDoor(s: Target) {
    const y0 = s.floor - 11,
      k = doorK[s.id] ?? 0;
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
      if (r <= top) R(ia, y0 + r, ib - ia + 1, 1, r === top ? "#8f8886" : "#e6e2e0");
      else if (r >= 10 - bot) R(ia, y0 + r, ib - ia + 1, 1, r === 10 - bot ? "#8f8886" : "#d3cdcb");
      else {
        R(ia, y0 + r, ib - ia + 1, 1, "#d6f3ff");
        if (ib - ia > 1) R(ia + 1, y0 + r, ib - ia - 1, 1, "#ffffff");
      }
    }
    R(DOOR_X + 2, y0 - 3, 4, 1, k > 0 ? "#4dff9a" : "#ff1a1a");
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
    for (const s of SECTIONS) {
      const hw = coreHW(s.bot);
      R(CX - hw + 1, s.bot, hw * 2 - 2, 1, "#ddd6d3");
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
  type Puff = { x: number; y: number; vx: number; vy: number; r: number; life: number; t: number };
  let puffs: Puff[] = [],
    puffT = 0;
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
  };
  function drawPilot() {
    if (!P.vis) return;
    const sp = P.mode === "climb" ? CLIMB : P.mode === "walk" && Math.floor(P.dist / 4) % 2 === 0 ? WALK : STAND;
    const flip = P.mode === "climb" ? (Math.floor(P.dist / 4) % 2 ? -1 : 1) : P.dir;
    const h = sp.length,
      w = 7,
      X = Math.round(P.x) - 3,
      Y = Math.round(P.y) - h;
    const ch = (r: number, c: number) => sp[r][flip > 0 ? c : w - 1 - c];
    const at = (r: number, c: number) => r >= 0 && r < h && c >= 0 && c < w && ch(r, c) !== ".";
    for (let r = -1; r < h; r++)
      for (let c = -1; c <= w; c++) {
        if (at(r, c)) R(X + c, Y + r, 1, 1, COL[ch(r, c)]);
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
  const focusOf = (t: Target): Cam => (t.ground ? { x: HOLO.cx, y: HOLO.y + HOLO.h / 2, z: 5 } : { x: DOOR_X + 4, y: t.floor - 6, z: 6 });

  /* ---------- sky message: one puffy cloud spelling a hint ---------- */
  // Drifts in during the walk-in; tapping the sky blows it apart from the left.
  const MSG_LAYOUTS = [["TAP THE SKY TO HURRY HIM UP"], ["TAP THE SKY", "TO HURRY HIM UP"], ["TAP THE SKY", "TO HURRY", "HIM UP"]];
  const CL = { cx: 3, cy: 3, adv: 10, space: 5, lineH: 16, speed: 30, strip: 12 };
  const LW = 2 * CL.cx + 5;
  const lineW = (ln: string) => [...ln].reduce((a, c) => a + (c === " " ? CL.space : CL.adv), 0) - CL.adv + LW;
  type Puffy = [number, number, number];
  // puffs for one letter of the 3x5 font; (x0,y0) = centre of its top-left cell
  function letterPuffs(ch: string, x0: number, y0: number): Puffy[] {
    const f = FONT[ch],
      on = (c: number, r: number) => c >= 0 && c < 3 && r >= 0 && r < 5 && f[r * 3 + c] === "c",
      out: Puffy[] = [];
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 3; c++) {
        if (!on(c, r)) continue;
        const x = x0 + c * CL.cx,
          y = y0 + r * CL.cy;
        out.push([x, y, 1.9]);
        if (on(c + 1, r)) out.push([x + CL.cx / 2, y, 1.5]);
        if (on(c, r + 1)) out.push([x, y + CL.cy / 2, 1.5]);
        // diagonal strokes get a joining puff so they don't break apart
        for (const dc of [-1, 1]) if (on(c + dc, r + 1) && !on(c + dc, r) && !on(c, r + 1)) out.push([x + (dc * CL.cx) / 2, y + CL.cy / 2, 1.5]);
      }
    return out;
  }
  const CLOUD_EDGE = "#3a0707"; // outline round the whole cloud
  type SkyPx = [number, number, string];
  type Strip = {
    x: number;
    y: number;
    w: number;
    cv: HTMLCanvasElement;
    px: SkyPx[];
    delay: number;
    off: number;
    vx: number;
    n: number;
    rel: number[];
    order: number[];
    ptr: number;
    dead: Uint8Array;
  };
  const sky = { state: "off" as "off" | "in" | "rest" | "gone", t: 0, dur: 1, dx0: 0, dx: 0, g: 0, letters: [] as Strip[], hideChip: false };
  type Wisp = { x: number; y: number; vx: number; vy: number; life: number; t: number; ph: number };
  let wisps: Wisp[] = [];
  const chipEls = () => [...(opts.hud?.querySelectorAll<HTMLElement>(".lp-chip") ?? [])];
  // Lays the message out as one cloud bank with letters set into it, cut into
  // vertical strips so the wind can tear it apart strip by strip.
  function layoutSky() {
    // Lines level with the chips at the top fit between them (the JVA Expo chip
    // on the left, your name on the right), and a layout must keep its top on
    // screen. Sizes are in CSS px; k turns them into scene pixels.
    const k = scale / dpr,
      mid = window.innerWidth / 2;
    let chipR = -1e9,
      chipL = 1e9,
      chipB = -1e9;
    for (const el of chipEls()) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      if (r.left + r.width / 2 < mid) chipR = Math.max(chipR, r.right / k - ox + 4);
      else chipL = Math.min(chipL, r.left / k - ox - 4);
      chipB = Math.max(chipB, r.bottom / k - oy + 2);
    }
    const ytopOf = (L: string[], i: number) => 22 - (L.length - 1 - i) * CL.lineH;
    const level = (L: string[], i: number) => ytopOf(L, i) - 3 < chipB;
    const minXOf = (L: string[], i: number) => (level(L, i) ? Math.max(-ox + 8, chipR) : -ox + 8);
    const maxXOf = (L: string[], i: number) => (level(L, i) ? Math.min(W - ox - 8, chipL) : W - ox - 8);
    const clear = (L: string[]) => ytopOf(L, 0) - 9 >= -oy && L.every((ln, i) => lineW(ln) <= maxXOf(L, i) - minXOf(L, i));
    // Prefer a layout that fits right of the tower; narrow phones fall back to
    // three lines above the nose. When none clears the chips (small phones),
    // the chips fade out while the message is up.
    const right = (L: string[]) => Math.max(...L.map(lineW)) <= W - ox - 52;
    const lines =
      MSG_LAYOUTS.find((L) => right(L) && clear(L)) ?? MSG_LAYOUTS.find(clear) ?? MSG_LAYOUTS.find(right) ?? MSG_LAYOUTS[MSG_LAYOUTS.length - 1];
    sky.hideChip = !clear(lines);
    let seed = 97;
    const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lp: Puffy[] = [],
      bank: Puffy[] = [],
      rects: [number, number, number, number][] = [];
    lines.forEach((ln, i) => {
      const w = lineW(ln),
        ytop = 22 - (lines.length - 1 - i) * CL.lineH;
      let x = Math.max(-ox + 8, Math.min(W - ox - 8 - w, CX - Math.floor(w / 2)));
      x = Math.max(x, Math.min(48, W - ox - 8 - w)); // keep clear of the tower top when there is room
      if (!sky.hideChip) x = Math.min(Math.max(x, minXOf(lines, i)), maxXOf(lines, i) - w); // and of the chips
      let cx = x + 3;
      for (const ch of ln) {
        if (ch === " ") {
          cx += CL.space;
          continue;
        }
        lp.push(...letterPuffs(ch, cx, ytop));
        cx += CL.adv;
      }
      const x0 = x - 2,
        x1 = x + w + 1,
        y0 = ytop - 3,
        y1 = ytop + 4 * CL.cy + 3;
      rects.push([x0, y0, x1, y1]);
      for (let bx = x0 + 2; bx <= x1 - 2; bx += 5 + Math.floor(rr() * 3)) bank.push([bx, y0 + 1, 3 + rr() * 3]); // bumpy top
      for (let bx = x0; bx <= x1; bx += 4) bank.push([bx, y1 - 1, 2.6]); // flatter bottom
      bank.push([x0, (y0 + y1) / 2, (y1 - y0) / 2 + 1], [x1, (y0 + y1) / 2, (y1 - y0) / 2 + 1]); // rounded ends
    });
    const all = [...lp, ...bank];
    const bx0 = Math.floor(Math.min(...all.map((c) => c[0] - c[2]), ...rects.map((r) => r[0]))) - 2,
      by0 = Math.floor(Math.min(...all.map((c) => c[1] - c[2]), ...rects.map((r) => r[1]))) - 2;
    const bx1 = Math.ceil(Math.max(...all.map((c) => c[0] + c[2]), ...rects.map((r) => r[2]))) + 2,
      by1 = Math.ceil(Math.max(...all.map((c) => c[1] + c[2]), ...rects.map((r) => r[3]))) + 2;
    const gw = bx1 - bx0 + 1,
      gh = by1 - by0 + 1,
      Lm = new Uint8Array(gw * gh),
      Bm = new Uint8Array(gw * gh);
    const stamp = (m: Uint8Array, [cx, cy, r]: Puffy) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) m[(y - by0) * gw + (x - bx0)] = 1;
    };
    lp.forEach((c) => {
      stamp(Lm, c);
      stamp(Bm, c);
    });
    bank.forEach((c) => stamp(Bm, c));
    for (const [x0, y0, x1, y1] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) Bm[(y - by0) * gw + (x - bx0)] = 1;
    const inL = (x: number, y: number) => x >= 0 && y >= 0 && x < gw && y < gh && !!Lm[y * gw + x],
      inB = (x: number, y: number) => x >= 0 && y >= 0 && x < gw && y < gh && !!Bm[y * gw + x];
    const n4 = (f: (x: number, y: number) => boolean, x: number, y: number) => f(x - 1, y) || f(x + 1, y) || f(x, y - 1) || f(x, y + 1);
    const strips: SkyPx[][] = [];
    for (let sx = 0; sx < gw; sx += CL.strip) strips.push([]);
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        let c: string | null = null;
        if (inL(x, y)) c = inL(x, y + 1) ? "#ffffff" : "#ffd2c4";
        else if (inB(x, y)) c = n4(inL, x, y) ? "#b23a2e" : !inB(x, y + 1) || !inB(x, y + 2) ? "#f0b8ab" : !inB(x, y - 1) ? "#ffffff" : "#fff0ea";
        else if (n4(inB, x, y)) c = CLOUD_EDGE;
        if (c) strips[Math.floor(x / CL.strip)].push([x % CL.strip, y, c]);
      }
    sky.letters = strips.map((px, i) => {
      const c2 = document.createElement("canvas");
      c2.width = CL.strip;
      c2.height = gh;
      const g2 = c2.getContext("2d")!;
      for (const [x, y, c] of px) {
        g2.fillStyle = c;
        g2.fillRect(x, y, 1, 1);
      }
      return { x: bx0 + i * CL.strip, y: by0, w: CL.strip, cv: c2, px, delay: 0, off: 0, vx: 0, n: 0, rel: [], order: [], ptr: 0, dead: new Uint8Array(0) };
    });
    sky.dx0 = W - ox + 2 - bx0; // the cloud starts just past the right edge
  }
  function skyIn() {
    layoutSky();
    sky.state = "in";
    sky.t = 0;
    sky.dx = sky.dx0;
    sky.dur = reduce ? 0.01 : Math.min(9, Math.max(5, sky.dx0 / CL.speed));
  }
  // A gust from the left: each strip drifts right, speeding up, while the wind
  // frays it; torn-off bits become soft puffs that rise a little and fade.
  function skyAway() {
    if (sky.state !== "in" && sky.state !== "rest") return;
    sky.state = "gone";
    sky.g = 0;
    const xs = sky.letters.map((L) => L.x),
      x0 = Math.min(...xs),
      span = Math.max(1, Math.max(...xs) - x0);
    for (const L of sky.letters) {
      L.delay = reduce ? 0 : ((L.x - x0) / span) * 0.9;
      L.off = 0;
      L.vx = 0;
      L.n = 0;
      L.rel = L.px.map(([px, , c]) =>
        reduce ? Math.random() * 0.35 : 0.15 + (px / L.w) * 0.6 + Math.random() * 0.6 + (c === CLOUD_EDGE ? -0.08 : 0),
      );
      L.order = L.rel.map((_, i) => i).sort((a, b) => L.rel[a] - L.rel[b]);
      L.ptr = 0;
      L.dead = new Uint8Array(L.px.length);
    }
  }
  function updateSky(dt: number) {
    if (sky.state === "in") {
      sky.t += dt;
      const k = Math.min(1, sky.t / sky.dur);
      sky.dx = Math.round(sky.dx0 * (1 - Math.sin((k * Math.PI) / 2)));
      if (k >= 1) sky.state = "rest";
    } else if (sky.state === "gone") {
      sky.g += dt;
      let left = 0;
      for (const L of sky.letters) {
        const t = sky.g - L.delay;
        if (t < 0) {
          left++;
          continue;
        }
        if (!reduce) {
          L.vx = Math.min(45, L.vx + 30 * dt);
          L.off += L.vx * dt;
        }
        while (L.ptr < L.order.length && L.rel[L.order[L.ptr]] <= t) {
          const i = L.order[L.ptr++],
            [px, py, c] = L.px[i];
          L.dead[i] = 1;
          if (!reduce && c !== CLOUD_EDGE && ++L.n % 5 === 0)
            wisps.push({
              x: L.x + sky.dx + L.off + px,
              y: L.y + py,
              vx: L.vx + 8 + Math.random() * 22,
              vy: -2 - Math.random() * 5,
              life: 1.1 + Math.random() * 0.9,
              t: 0,
              ph: Math.random() * 6.3,
            });
        }
        if (L.ptr < L.order.length) left++;
      }
      for (const w of wisps) {
        w.t += dt;
        w.vx += 12 * dt;
        w.x += w.vx * dt;
        w.y += (w.vy + Math.sin(w.t * 3 + w.ph) * 3) * dt;
      }
      wisps = wisps.filter((w) => w.t < w.life);
      if (!left && !wisps.length) sky.state = "off";
    }
  }
  function drawSky() {
    if (sky.state === "off") return;
    for (const L of sky.letters) {
      const x = L.x + sky.dx + (sky.state === "gone" ? Math.round(L.off) : 0);
      if (x > W - ox || x + L.w < -ox) continue;
      if (sky.state !== "gone" || !L.ptr) {
        o.drawImage(L.cv, ox + x, oy + L.y);
        continue;
      }
      L.px.forEach(([px, py, c], i) => {
        if (!L.dead[i]) R(x + px, L.y + py, 1, 1, c);
      });
    }
    for (const w of wisps) {
      const k = w.t / w.life;
      o.globalAlpha = Math.max(0, (1 - k) * (1 - k)) * 0.75;
      disc(Math.round(w.x), Math.round(w.y), Math.round(0.6 + k * 2.6), k < 0.35 ? "#f3f1ff" : "#d9d3f4");
    }
    o.globalAlpha = 1;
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
        el.style.left = (ox + HOLO.cx) * k + "px";
        el.style.top = (oy + HOLO.y + 11) * k + "px";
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
    scale = Math.max(1, Math.min(dw / SW, dh / (SH + 36)));
    W = Math.ceil(dw / scale);
    H = Math.ceil(dh / scale);
    off.width = W;
    off.height = H;
    ox = Math.floor((W - SW) / 2);
    // sit the scene a little low so the cloud message has sky above the rocket,
    // but keep the pad clear of the buttons at the bottom
    oy = Math.max(0, Math.min(Math.floor((H - SH) * 0.75), H - 310 - Math.ceil((62 * dpr) / scale)));
    buildBg();
    placeTags();
    if (sky.state === "in" || sky.state === "rest") {
      const t = sky.t;
      layoutSky();
      sky.t = t;
      sky.dx = sky.state === "rest" ? 0 : sky.dx0;
    }
  }

  /* ---------- flow ---------- */
  let locked = true,
    goId = 0;
  async function go(t: Target) {
    if (locked || !atHome || destroyed) return;
    const id = ++goId;
    fast = false;
    tagEls.forEach((el, i) => el.classList.toggle("lp-tag-on", TARGETS[i] === t));
    const dest = t.ground ? { x: 43, y: GROUND } : { x: DOOR_X + 4, y: t.floor };
    await walkTo(pathFrom(dest));
    if (id !== goId) return;
    locked = true;
    showTags(false);
    hovered = null;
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
    await camTo(camHome(), focusOf(t));
    await tween(0.5, (k) => {
      fadeP = k;
    });
    if (!destroyed) opts.onEnter({ id: t.id, path: t.path });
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
      P.x = 43;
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
    await camTo(focusOf(t), camHome());
    atHome = true;
    locked = false;
    tagEls.forEach((el) => el.classList.remove("lp-tag-on"));
    showTags(true);
    if (!t.ground)
      void tween(0.2, (k) => {
        doorK[t.id] = 1 - k;
      });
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
    const px = P.x,
      py = P.y - 6;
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
    introZ = reduce ? 1 : Math.max(1, Math.min(16, (H * 0.36) / 11)); // he is 11 px tall
    introCam = true;
    introFrame();
    await tween(0.7, (k) => {
      fadeP = 1 - k;
    });
    await tween(0.9, () => {}); // a beat to take him in
    const id = ++goId;
    await walkTo([{ x: IDLE, y: GROUND }], 0.42);
    if (id !== goId) return;
    introCam = false;
    atHome = true;
    cam = camHome();
    skyIn();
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
    return null;
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || locked) return;
    hovered = hit(e.clientX, e.clientY);
    cv.style.cursor = hovered ? "pointer" : "default";
  };
  const onClick = (e: MouseEvent) => {
    const t = locked ? null : hit(e.clientX, e.clientY);
    if (t) {
      void go(t);
      return;
    }
    if (P.path.length || tweens.length) fast = true;
    skyAway();
  };
  cv.addEventListener("pointermove", onMove);
  cv.addEventListener("click", onClick);
  addEventListener("resize", resize);

  /* ---------- loop ---------- */
  let last = performance.now(),
    raf = 0;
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
    updateSky(dt);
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r = 1.5 + p.t * 1.6;
    }
    puffs = puffs.filter((p) => p.t < p.life);
    if (introCam) introFrame();
    else if (atHome) cam = camHome();
    const chipsOff = sky.hideChip && (sky.state === "in" || sky.state === "rest");
    for (const el of chipEls()) el.classList.toggle("lp-chip-off", chipsOff);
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
    drawRocket();
    for (const s of SECTIONS) drawArm(s);
    drawSky();
    drawPuffs();
    drawPilot();
    drawTowerLogo();
    // blit with camera
    const vw = W / cam.z,
      vh = H / cam.z;
    let sx = ox + cam.x - vw / 2,
      sy = oy + cam.y - vh / 2;
    sx = Math.max(0, Math.min(W - vw, sx));
    sy = Math.max(0, Math.min(H - vh, sy));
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
    setLive(ids) {
      live = ids;
      labelTags();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("click", onClick);
      removeEventListener("resize", resize);
      tagsEl.replaceChildren();
      tweens.length = 0;
    },
  };
}

function makeRnd(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
