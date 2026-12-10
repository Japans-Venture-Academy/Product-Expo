// The badge page is a room inside the rocket: a dark cockpit in pixel art,
// lit only by the big screen in the middle. The screen itself is the real
// page (DOM, scrollable); this canvas draws everything around it: the bezel,
// panels, small monitors, cables, the desk with keyboard and mouse, and the
// astronaut seen from behind, sitting in his chair.
//
// Lighting: each frame the plain-colour picture is multiplied by a light map
// that fades with distance from the screen, times the screen's brightness.
// When the screen flickers, the whole room flickers with it.

type RGB = readonly [number, number, number];

/** CSS pixels per art pixel. */
const PX = 3;
const BEZ = 4; // bezel around the screen
const TOP = 12; // ceiling strip above the bezel
const MAX_SCREEN_W = 160; // art px (480 CSS px); wider windows show more room
const FPS = 30;

const colors = new Map<string, RGB>();
function rgb(hex: string): RGB {
  let c = colors.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    colors.set(hex, c);
  }
  return c;
}

// Same room every visit: panels come from a seeded random sequence.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = Math.random;

type Monitor = { x: number; y: number; w: number; h: number; tint: number; rows: number[]; next: number };
type Led = { x: number; y: number; c: string; period: number; phase: number };
type Amber = { x: number; y: number; w: number; h: number; dots: number[] };

const MON_TINTS = [
  { bg: "#03160b", hi: "#4dff96", lo: "#1d8a4c" }, // green, like the reference
  { bg: "#051231", hi: "#8fcbff", lo: "#2e5c9c" }, // blue
  { bg: "#1c0d00", hi: "#ffbb55", lo: "#8a5310" }, // amber
];
const LED_COLS = ["#ff3b30", "#ffb000", "#3dff7a", "#3dff7a", "#59c8ff"];
// [plate, top highlight]: beige and grey hardware
const PLATES: [string, string][] = [
  ["#a89e89", "#cbc2ac"],
  ["#8b8f98", "#b0b4bc"],
  ["#6c7079", "#8d919a"],
  ["#565a62", "#727680"],
  ["#b3a68a", "#d4c7a8"],
];

// Astronaut materials: [in shadow, rim lit by the screen]. His back faces
// away from the light, so only his edges catch it.
const MAT: Record<number, readonly [string, string]> = {
  1: ["#394050", "#e9eef9"], // suit
  2: ["#333a4a", "#c9d1e2"], // sleeves
  3: ["#24180f", "#a07e60"], // hair
  4: ["#3a241d", "#d99f80"], // skin
  5: ["#3d414b", "#c3c8d2"], // suit neck ring
  6: ["#0f1013", "#3a3e47"], // chair
  7: ["#4a0c0c", "#ff4a3a"], // JVA patch
  8: ["#3b3f4d", "#f4f6ff"], // gloves
};
const SIDE_RIM = new Set([1, 3]);
// Halfway between shadow and rim: a second, softer row of light on top edges.
const MID: Record<number, string> = {};
for (const [id, [a, b]] of Object.entries(MAT)) {
  const x = rgb(a),
    y = rgb(b);
  MID[Number(id)] = "#" + x.map((v, i) => Math.round((v + y[i]) / 2).toString(16).padStart(2, "0")).join("");
}
/** The astronaut never goes fully black: light bouncing off the desk. */
const PILOT_LIGHT = 0.32;

const AMB: RGB = [0.07, 0.075, 0.1];
const GLOW: RGB = [1.0, 1.18, 1.3]; // cool CRT light

export type CockpitOptions = {
  /** Fixed box the room fills. */
  room: HTMLElement;
  canvas: HTMLCanvasElement;
  /** The big screen (DOM). Positioned here so it lines up with the bezel. */
  screen: HTMLElement;
  /** Black layer over the screen; its opacity dims the screen on a flicker. */
  flicker: HTMLElement;
  reduceMotion: boolean;
};

export function startCockpit({ room, canvas, screen, flicker, reduceMotion }: CockpitOptions): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let W = 0,
    H = 0,
    sx = 0,
    sy = 0,
    sw = 0,
    sh = 0,
    sb = 0,
    cx = 0;
  let bg = new Uint8ClampedArray(0); // the room without the astronaut, plain colours
  let fr = new Uint8ClampedArray(0); // this frame, plain colours
  let buf = bg;
  let mask = new Uint8Array(0); // astronaut materials
  let lightMap = new Float32Array(0);
  let img: ImageData | null = null;
  let mons: Monitor[] = [];
  let leds: Led[] = [];
  let ambers: Amber[] = [];

  // ---------- drawing into the plain-colour buffer ----------
  function P(x: number, y: number, c: RGB) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    buf[i] = c[0];
    buf[i + 1] = c[1];
    buf[i + 2] = c[2];
  }
  function R(x: number, y: number, w: number, h: number, hex: string) {
    const c = rgb(hex);
    const x0 = Math.max(0, x),
      y0 = Math.max(0, y),
      x1 = Math.min(W, x + w),
      y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++)
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * W + xx) * 3;
        buf[i] = c[0];
        buf[i + 1] = c[1];
        buf[i + 2] = c[2];
      }
  }
  function disc(x0: number, y0: number, r: number, hex: string) {
    const c = rgb(hex);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r * 0.8) P(x0 + dx, y0 + dy, c);
  }
  function cable(x0: number, y0: number, x1: number, y1: number, sag: number, hex: string, hi: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0) + sag) * 2 + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = Math.round(x0 + (x1 - x0) * t),
        y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
      P(x, y, rgb(hi));
      P(x, y + 1, rgb(hex));
    }
  }

  // ---------- the room (built once per size) ----------
  function panel(x: number, y: number, w: number, h: number, rnd: () => number) {
    const [plate, top] = PLATES[Math.floor(rnd() * PLATES.length)];
    R(x, y, w, h, "#17181c");
    if (w < 3 || h < 3) return;
    R(x + 1, y + 1, w - 2, h - 2, plate);
    R(x + 1, y + 1, w - 2, 1, top);
    const r = rnd(),
      iw = w - 4,
      ih = h - 4;
    if (iw >= 6 && ih >= 4 && r < 0.42) {
      const m: Monitor = { x: x + 2, y: y + 2, w: iw, h: ih, tint: rnd() < 0.62 ? 0 : rnd() < 0.6 ? 1 : 2, rows: [], next: 0 };
      for (let i = 0; i < Math.floor((ih - 1) / 2); i++) m.rows.push(rnd() < 0.2 ? 0 : 1 + Math.floor(rnd() * (iw - 2)));
      mons.push(m);
    } else if (iw >= 3 && ih >= 4 && r < 0.62) {
      // toggle switches, an LED under each
      for (let i = x + 2; i < x + w - 2; i += 3) {
        R(i, y + 2, 1, 2, "#e4e4e4");
        P(i, y + 4, rgb("#1c1c1c"));
        if (rnd() < 0.7) leds.push({ x: i, y: y + h - 3, c: LED_COLS[Math.floor(rnd() * LED_COLS.length)], period: rnd() < 0.5 ? 0 : 500 + rnd() * 2200, phase: rnd() * 3000 });
      }
    } else if (Math.min(iw, ih) >= 5 && r < 0.74) {
      const rr = Math.floor(Math.min(iw, ih) / 2),
        gx = x + 2 + rr,
        gy = y + 2 + rr;
      disc(gx, gy, rr, "#1a1b1f");
      disc(gx, gy, rr - 1, "#e9e4d6");
      const a = rnd() * Math.PI * 1.5 + Math.PI * 0.75;
      for (let k = 0; k < rr; k++) P(Math.round(gx + Math.cos(a) * k), Math.round(gy + Math.sin(a) * k), rgb("#c21a1a"));
    } else if (iw >= 4 && r < 0.86) {
      const a: Amber = { x: x + 2, y: y + 2, w: Math.min(iw, 12), h: Math.max(1, Math.min(ih, 4)), dots: [] };
      for (let i = 0; i < a.w * a.h; i++) if (rnd() < 0.3) a.dots.push(i);
      ambers.push(a);
    } else {
      for (let yy = y + 2; yy < y + h - 2; yy += 2) R(x + 2, yy, w - 4, 1, "#2a2c31");
    }
    if (h < 7 && w >= 5)
      for (let i = x + 2; i < x + w - 2; i += 3)
        if (rnd() < 0.5) leds.push({ x: i, y: y + (h >> 1), c: LED_COLS[Math.floor(rnd() * LED_COLS.length)], period: rnd() < 0.4 ? 0 : 400 + rnd() * 2000, phase: rnd() * 3000 });
    if (w >= 8 && h >= 7) {
      P(x + 1, y + h - 2, rgb("#3a3c42"));
      P(x + w - 2, y + h - 2, rgb("#3a3c42"));
    }
  }

  // Fills a box with a patchwork of panels, like the walls in the reference.
  function panels(x0: number, y0: number, w: number, h: number, rnd: () => number) {
    if (w < 4 || h < 3) return;
    for (let y = y0; y < y0 + h; ) {
      let rh = Math.min(y0 + h - y, h < 9 ? h : 6 + Math.floor(rnd() * 12));
      if (y0 + h - (y + rh) < 5) rh = y0 + h - y;
      for (let x = x0; x < x0 + w; ) {
        let pw = Math.min(x0 + w - x, 5 + Math.floor(rnd() * 20));
        if (x0 + w - (x + pw) < 5) pw = x0 + w - x;
        panel(x, y, pw, rh, rnd);
        x += pw + 1;
      }
      y += rh + 1;
    }
  }

  function bezel() {
    const x0 = sx - BEZ,
      y0 = sy - BEZ,
      w = sw + 2 * BEZ,
      h = sh + 2 * BEZ;
    R(x0, y0, w, h, "#111216");
    R(x0 + 1, y0 + 1, w - 2, h - 2, "#757a84");
    R(x0 + 1, y0 + 1, w - 2, 1, "#a7acb5");
    R(x0 + 1, y0 + 1, 1, h - 2, "#959aa3");
    R(x0 + 1, y0 + h - 2, w - 2, 1, "#4d5159");
    R(x0 + w - 2, y0 + 1, 1, h - 2, "#5d616a");
    R(sx - 1, sy - 1, sw + 2, sh + 2, "#08090b");
    R(sx, sy, sw, sh, "#05080a");
    // the screen's corners are cut by one pixel (matches .ck-screen's clip-path)
    for (const [x, y] of [
      [sx, sy],
      [sx + sw - 1, sy],
      [sx, sy + sh - 1],
      [sx + sw - 1, sy + sh - 1],
    ])
      P(x, y, rgb("#08090b"));
    for (const [x, y] of [
      [x0 + 2, y0 + 2],
      [x0 + w - 3, y0 + 2],
      [x0 + 2, y0 + h - 3],
      [x0 + w - 3, y0 + h - 3],
    ])
      P(x, y, rgb("#2c2e34"));
  }

  function desk(rnd: () => number) {
    // console front under the screen, with a row of status LEDs
    R(0, sb, W, 4, "#4b4f58");
    R(0, sb, W, 1, "#2b2d33");
    for (let x = 2 + Math.floor(rnd() * 4); x < W - 2; x += 4 + Math.floor(rnd() * 6))
      leds.push({ x, y: sb + 2, c: LED_COLS[Math.floor(rnd() * LED_COLS.length)], period: rnd() < 0.5 ? 0 : 600 + rnd() * 2400, phase: rnd() * 3000 });
    // desk top (faces the screen, so it catches a lot of light), then the dark space under it
    R(0, sb + 4, W, 9, "#8e939c");
    R(0, sb + 4, W, 1, "#b6bbc4");
    R(0, sb + 13, W, 1, "#3b3e45");
    R(0, sb + 14, W, H - sb - 14, "#16171b");
    // papers and a mug on the left, mouse pad on the right
    R(cx - 42, sb + 6, 10, 5, "#d8d4c8");
    for (let y = sb + 7; y < sb + 10; y += 1) R(cx - 41, y, 4 + ((y * 7) % 5), 1, y % 2 ? "#9a968c" : "#d8d4c8");
    R(cx - 29, sb + 5, 3, 4, "#b9452f");
    P(cx - 26, sb + 6, rgb("#b9452f"));
    P(cx - 29, sb + 5, rgb("#e0735a"));
    R(cx + 21, sb + 5, 11, 7, "#23252b");
    // equipment under the desk, either side of the chair
    const low = sb + 16,
      lh = H - low - 1;
    panels(1, low, cx - 31, lh, rnd);
    panels(cx + 31, low, W - cx - 32, lh, rnd);
    for (let i = 0; i < 3; i++) {
      const xa = Math.floor(rnd() * (cx - 30)),
        xb = W - 1 - Math.floor(rnd() * (W - cx - 30));
      cable(xa, sb + 14, xa + 6 + Math.floor(rnd() * 10), H, 4 + rnd() * 6, "#121317", "#3a3d45");
      cable(xb, sb + 14, xb - 6 - Math.floor(rnd() * 10), H, 4 + rnd() * 6, "#121317", "#3a3d45");
    }
  }

  function build() {
    const rnd = seeded(2026);
    mons = [];
    leds = [];
    ambers = [];
    buf = bg;
    R(0, 0, W, H, "#34373e");
    for (let y = 7; y < sb; y += 19) R(0, y, W, 1, "#282a30");
    // ceiling: a fat pipe with clamps, then a strip of small panels
    R(0, 1, W, 1, "#a2a7b0");
    R(0, 2, W, 2, "#737882");
    R(0, 4, W, 1, "#3e4149");
    for (let x = 3 + Math.floor(rnd() * 6); x < W; x += 14 + Math.floor(rnd() * 10)) R(x, 0, 2, 6, "#50545d");
    panels(0, 6, W, TOP - 7, rnd);
    // walls beside the screen (only visible on wide windows)
    const side = sx - BEZ;
    if (side >= 9) {
      panels(1, TOP, side - 2, sb - TOP - 1, rnd);
      panels(sx + sw + BEZ + 1, TOP, side - 2, sb - TOP - 1, rnd);
      for (let i = 0; i < 4; i++) {
        const xa = 2 + Math.floor(rnd() * (side - 6)),
          xb = W - 3 - Math.floor(rnd() * (side - 6));
        cable(xa, TOP, xa + 4, TOP + 20 + Math.floor(rnd() * 60), 6 + rnd() * 10, "#121317", "#3a3d45");
        cable(xb, TOP, xb - 4, TOP + 20 + Math.floor(rnd() * 60), 6 + rnd() * 10, "#121317", "#3a3d45");
      }
    }
    bezel();
    desk(rnd);
  }

  function buildLight() {
    lightMap = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x < sx ? sx - x : x >= sx + sw ? x - sx - sw + 1 : 0,
          dy = y < sy ? sy - y : y >= sy + sh ? y - sy - sh + 1 : 0,
          d = Math.hypot(dx, dy);
        let f = 0.85 * Math.exp(-d / 11) + 0.3 * Math.exp(-d / 40);
        if (y >= sb + 4 && y < sb + 13) f *= 1.3; // the desk top faces the screen
        lightMap[y * W + x] = f;
      }
  }

  // ---------- astronaut, keyboard, mouse (every frame) ----------
  const hands = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  const typeX = [0, 0];
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, next: 0, click: 0 };
  const pressed: { x: number; y: number; until: number }[] = [];
  let act = "rest",
    actEnd = 0,
    tapAt = 0,
    tapHand = 0,
    headTurn = 0;

  function resetPilot() {
    hands[0] = { x: cx - 11, y: sb + 8 };
    hands[1] = { x: cx + 11, y: sb + 8 };
    typeX[0] = cx - 11;
    typeX[1] = cx + 11;
    Object.assign(mouse, { x: cx + 24, y: sb + 7, tx: cx + 24, ty: sb + 7 });
  }

  function update(t: number, dt: number) {
    if (t >= actEnd) {
      const r = rand();
      act = r < 0.42 ? "type" : r < 0.64 ? "mouse" : r < 0.8 ? "look" : "rest";
      actEnd = t + (act === "type" ? 1200 + rand() * 2200 : act === "mouse" ? 1500 + rand() * 2000 : 900 + rand() * 1600);
      headTurn = act === "look" ? (rand() < 0.5 ? -1 : 1) : act === "mouse" && rand() < 0.4 ? 1 : 0;
    }
    let tl = { x: cx - 11, y: sb + 8 },
      tr = { x: cx + 11, y: sb + 8 };
    if (act === "type") {
      if (t >= tapAt) {
        tapHand ^= 1;
        tapAt = t + 70 + rand() * 90;
        typeX[tapHand] = (tapHand ? cx + 4 : cx - 13) + Math.floor(rand() * 9);
        pressed.push({ x: typeX[tapHand] + Math.floor(rand() * 3) - 1, y: sb + 7 + Math.floor(rand() * 3), until: t + 110 });
      }
      tl = { x: typeX[0], y: sb + (tapHand === 0 ? 8 : 7) };
      tr = { x: typeX[1], y: sb + (tapHand === 1 ? 8 : 7) };
    }
    if (act === "mouse") {
      if (t >= mouse.next) {
        mouse.tx = cx + 22 + Math.floor(rand() * 7);
        mouse.ty = sb + 5 + Math.floor(rand() * 4);
        mouse.next = t + 250 + rand() * 600;
        if (rand() < 0.4) mouse.click = t + 140;
      }
      const near = Math.abs(hands[1].x - (mouse.x + 1)) < 2;
      if (near) {
        const k = 1 - Math.exp(-dt / 120);
        mouse.x += (mouse.tx - mouse.x) * k;
        mouse.y += (mouse.ty - mouse.y) * k;
      }
      tr = { x: mouse.x + 1, y: mouse.y };
    }
    const k = 1 - Math.exp(-dt / 70);
    hands[0].x += (tl.x - hands[0].x) * k;
    hands[0].y += (tl.y - hands[0].y) * k;
    hands[1].x += (tr.x - hands[1].x) * k;
    hands[1].y += (tr.y - hands[1].y) * k;
    while (pressed.length && pressed[0].until < t) pressed.shift();
  }

  function drawDesktop(t: number) {
    const kx = cx - 18,
      ky = sb + 6;
    for (let r = 0; r < 5; r++) {
      const ins = r === 0 ? 2 : r === 1 ? 1 : 0, // narrower at the back: perspective
        y = ky + r,
        x0 = kx + ins,
        x1 = kx + 36 - ins;
      if (r === 0 || r === 4) {
        R(x0, y, x1 - x0, 1, r === 0 ? "#2b2e35" : "#1e2026");
        continue;
      }
      R(x0, y, x1 - x0, 1, "#3d4048");
      for (let x = x0 + 1; x < x1 - 1; x++) if ((x + r) % 2 === 0 || (r === 3 && Math.abs(x - cx) < 7)) P(x, y, rgb("#aeb4be"));
    }
    for (const p of pressed) if (p.y > ky && p.y < ky + 4) P(p.x, p.y, rgb("#ffffff"));
    const mx = Math.round(mouse.x),
      my = Math.round(mouse.y);
    P(mx + 1, my - 1, rgb("#2b2d33"));
    R(mx, my, 3, 4, "#c4c9d2");
    R(mx, my + 3, 3, 1, "#7d828b");
    P(mx + 1, my, rgb("#5a5e67"));
    if (t < mouse.click && t > mouse.click - 140) P(mx, my, rgb("#ffffff"));
  }

  function M(x: number, y: number, w: number, h: number, id: number) {
    const x0 = Math.max(0, x),
      y0 = Math.max(0, y),
      x1 = Math.min(W, x + w),
      y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) mask.fill(id, yy * W + x0, yy * W + x1);
  }
  function limb(x0: number, y0: number, x1: number, y1: number, th: number, id: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1),
      o = th >> 1;
    for (let i = 0; i <= n; i++) M(Math.round(x0 + ((x1 - x0) * i) / n) - o, Math.round(y0 + ((y1 - y0) * i) / n) - o, th, th, id);
  }

  function drawPilot(t: number) {
    mask.fill(0, Math.max(0, sb) * W);
    const breath = !reduceMotion && Math.sin(t / 520) > 0.2 ? 1 : 0;
    const hy = sb + 8 + breath,
      ty = sb + 24 + breath,
      hx = cx + headTurn;
    // arms first: the torso hides where they pass behind it
    for (const s of [-1, 1]) {
      const h = hands[s < 0 ? 0 : 1],
        ex = cx + s * 18, // elbows tucked in against his sides
        ey = ty + 11,
        hxr = Math.round(h.x),
        hyr = Math.round(h.y);
      limb(ex, ey, hxr, hyr + 2, 5, 2);
      M(hxr - 2, hyr, 4, 3, 8);
      limb(cx + s * 14, ty + 3, ex, ey, 6, 2);
    }
    const prof = [10, 14, 16, 17, 18, 18, 18];
    for (let r = 0; ty + r < H; r++) {
      const hw = prof[Math.min(r, prof.length - 1)];
      M(cx - hw, ty + r, hw * 2 + 1, 1, 1);
    }
    M(cx - 14, ty + 3, 4, 3, 7); // JVA patch on the shoulder
    M(hx - 5, hy + 11, 11, 3, 4); // neck
    M(cx - 8, ty - 2, 17, 1, 5); // suit neck ring
    M(cx - 9, ty - 1, 19, 1, 5);
    const hp = [4, 6, 7, 7, 8, 8, 8, 8, 8, 8, 7, 7];
    hp.forEach((hw, r) => M(hx - hw, hy - 1 + r, hw * 2 + 1, 1, 3));
    M(hx - 5, hy + 11, 11, 1, 4); // nape
    M(hx - 9, hy + 4, 1, 3, 4); // ears
    M(hx + 9, hy + 4, 1, 3, 4);
    const cy0 = ty + 8; // chair back, in front of him
    for (let r = 0; cy0 + r < H; r++) {
      const hw = r === 0 ? 13 : r === 1 ? 14 : 15;
      M(cx - hw, cy0 + r, hw * 2 + 1, 1, 6);
    }
    for (let y = Math.max(1, sb); y < H; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x,
          id = mask[i];
        if (!id) continue;
        // lit edges: anything open above (diagonals too, so arms get a solid
        // line of light, not dots), and the sides of his head and shoulders
        const rim =
          mask[i - W] === 0 ||
          mask[i - W - 1] === 0 ||
          mask[i - W + 1] === 0 ||
          (SIDE_RIM.has(id) && (mask[i - 1] === 0 || mask[i + 1] === 0));
        const mid = !rim && SIDE_RIM.has(id) && y > 1 && mask[i - 2 * W] === 0;
        let c = rim ? MAT[id][1] : mid ? MID[id] : MAT[id][0];
        if (id === 6 && !rim && (y - cy0) % 6 === 3) c = "#08090b"; // chair seams
        if (id === 3 && !rim && (x * 3 + y * 5) % 7 === 0) c = "#3a2818"; // hair strands
        P(x, y, rgb(c));
      }
  }

  // ---------- glowing bits (drawn after the lighting) ----------
  function drawEmissive(t: number) {
    for (const m of mons) {
      const c = MON_TINTS[m.tint];
      if (!reduceMotion && t >= m.next) {
        m.rows.shift();
        m.rows.push(rand() < 0.2 ? 0 : 1 + Math.floor(rand() * (m.w - 2)));
        m.next = t + 300 + rand() * 2500;
      }
      ctx!.fillStyle = c.bg;
      ctx!.fillRect(m.x, m.y, m.w, m.h);
      m.rows.forEach((len, r) => {
        if (!len) return;
        ctx!.fillStyle = r === m.rows.length - 1 || len % 3 === 0 ? c.hi : c.lo;
        ctx!.fillRect(m.x + 1, m.y + 1 + r * 2, Math.min(len, m.w - 2), 1);
      });
      if (Math.floor(t / 500) % 2 === 0) {
        ctx!.fillStyle = c.hi;
        ctx!.fillRect(m.x + 1, m.y + 1 + m.rows.length * 2, 1, 1);
      }
    }
    for (const a of ambers) {
      ctx!.fillStyle = "#ff9d2e";
      ctx!.fillRect(a.x, a.y, a.w, a.h);
      ctx!.fillStyle = "#6a3000";
      for (const i of a.dots) ctx!.fillRect(a.x + (i % a.w), a.y + Math.floor(i / a.w), 1, 1);
    }
    for (const l of leds) {
      const on = l.period === 0 || (t + l.phase) % l.period < l.period * 0.55;
      ctx!.fillStyle = on ? l.c : "#26181a";
      ctx!.fillRect(l.x, l.y, 1, 1);
    }
  }

  function render(t: number, L: number) {
    if (!img) return;
    fr.set(bg);
    buf = fr;
    drawDesktop(t);
    drawPilot(t);
    const d = img.data,
      n = W * H;
    for (let i = 0, j = 0, k = 0; i < n; i++, j += 3, k += 4) {
      const f = (mask[i] ? Math.max(lightMap[i], PILOT_LIGHT) : lightMap[i]) * L;
      d[k] = fr[j] * (AMB[0] + GLOW[0] * f);
      d[k + 1] = fr[j + 1] * (AMB[1] + GLOW[1] * f);
      d[k + 2] = fr[j + 2] * (AMB[2] + GLOW[2] * f);
    }
    ctx!.putImageData(img, 0, 0);
    drawEmissive(t);
  }

  // ---------- size ----------
  function layout() {
    const cw = room.clientWidth,
      ch = room.clientHeight;
    if (!cw || !ch) return;
    const cols = Math.floor(cw / PX),
      rows = Math.floor(ch / PX);
    W = Math.ceil(cw / PX);
    H = Math.ceil(ch / PX);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * PX}px`;
    canvas.style.height = `${H * PX}px`;
    // The screen gets as much of the phone as it can: one pixel of wall each
    // side, the ceiling strip above, the astronaut's corner below.
    sw = Math.min(cols - 2 * (BEZ + 1), MAX_SCREEN_W);
    sx = Math.floor((cols - sw) / 2);
    sy = TOP + BEZ;
    const zone = Math.max(30, Math.min(60, Math.round(rows * 0.21)));
    sh = Math.max(40, rows - zone - BEZ - sy);
    sb = sy + sh + BEZ;
    cx = sx + Math.floor(sw / 2);
    Object.assign(screen.style, {
      left: `${sx * PX}px`,
      top: `${sy * PX}px`,
      width: `${sw * PX}px`,
      height: `${sh * PX}px`,
      right: "auto",
      bottom: "auto",
    });
    bg = new Uint8ClampedArray(W * H * 3);
    fr = new Uint8ClampedArray(W * H * 3);
    mask = new Uint8Array(W * H);
    img = ctx!.createImageData(W, H);
    for (let k = 3; k < img.data.length; k += 4) img.data[k] = 255;
    build();
    buildLight();
    resetPilot();
  }

  // ---------- screen flicker ----------
  const seq: { end: number; level: number }[] = [];
  let nextFlick = performance.now() + 2500,
    noiseAt = 0,
    noise = 1;
  function light(t: number) {
    if (t >= noiseAt) {
      noise = 0.93 + rand() * 0.07;
      noiseAt = t + 60 + rand() * 120;
    }
    while (seq.length && t >= seq[0].end) seq.shift();
    if (!seq.length && t >= nextFlick) {
      let at = t;
      if (rand() < 0.25) seq.push({ end: (at += 380 + rand() * 300), level: 0.55 + rand() * 0.1 }); // brief brown-out
      else
        for (let i = 0, n = 2 + Math.floor(rand() * 5); i < n; i++)
          seq.push({ end: (at += 35 + rand() * 90), level: i % 2 ? 0.95 : 0.25 + rand() * 0.45 });
      nextFlick = at + 3500 + rand() * 7000;
    }
    return seq.length ? seq[0].level * noise : noise;
  }

  let raf = 0,
    last = 0,
    shown = -1;
  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return;
    const dt = Math.min(100, now - last);
    last = now;
    update(now, dt);
    const L = light(now);
    render(now, L);
    const o = Math.round((1 - L) * 85) / 100;
    if (o !== shown) {
      flicker.style.opacity = String(o);
      shown = o;
    }
    screen.classList.toggle("ck-jolt", L < 0.4);
  }

  layout();
  const ro = new ResizeObserver(() => {
    layout();
    if (reduceMotion) render(0, 1);
  });
  ro.observe(room);
  if (reduceMotion) render(0, 1);
  else raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    flicker.style.opacity = "0";
    screen.classList.remove("ck-jolt");
  };
}
