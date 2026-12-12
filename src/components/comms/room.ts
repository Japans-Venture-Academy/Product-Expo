// The Pitch Meeting is the comms deck, a room inside the rocket, drawn the
// way the badge cockpit and the fuel bay are: dark pixel art lit only by its
// screens. Unlike those rooms the page here scrolls like a normal page (so a
// phone keyboard can bring the text box and Send into view), so this canvas
// lies behind the whole page and paints the room around the DOM: the screens
// are found by their data-cd-screen attribute (bezel + cool light), red
// lights by data-cd-light (the ON AIR sign, the recall alert), and the desk
// starts where the desk element does.
//
// Cheap on purpose (100 to 200 phones at once): the lit room is computed only
// when the layout or the lights change. After that only small things are
// drawn: LEDs, little monitors and meters a few times a second, and the
// astronaut's corner while he moves (he types when you type, reaches for the
// mic, cheers after a send).

import { MAT, MID, rgb, seeded, SIDE_RIM, type RGB } from "@/components/cockpit/pixel";

/** CSS pixels per art pixel, as in the other rooms. */
const PX = 3;
const BEZ = 4; // bezel around a screen

const AMB: RGB = [0.07, 0.075, 0.1];
const COOL: RGB = [1.0, 1.18, 1.3]; // screen light
const RED: RGB = [1.7, 0.34, 0.3]; // ON AIR sign, red alert
/** The astronaut never goes fully black: light bouncing off the desk. */
const PILOT_LIGHT = 0.3;

// his materials, plus headphones (9) and their red rings (10)
const PMAT: Record<number, readonly [string, string]> = { ...MAT, 9: ["#555c69", "#e1e6ef"], 10: ["#8a1c25", "#ff6a6a"] };
const mix = (a: string, b: string) => "#" + rgb(a).map((v, i) => Math.round((v + rgb(b)[i]) / 2).toString(16).padStart(2, "0")).join("");
const PMID: Record<number, string> = { ...MID, 9: mix(...PMAT[9]), 10: mix(...PMAT[10]) };
const PRIM = new Set([...SIDE_RIM, 9]);
/** The buttons on his mixing desk, lit. */
const BTN_COLS = ["#ffb000", "#3dff7a", "#ff3b30", "#59c8ff", "#3dff7a"];

const LED_COLS = ["#ff3b30", "#ffb000", "#3dff7a", "#3dff7a", "#59c8ff"];
const MON_TINTS = [
  { bg: "#03160b", hi: "#4dff96", lo: "#1d8a4c" },
  { bg: "#051231", hi: "#8fcbff", lo: "#2e5c9c" },
];
export type CommsState = { onAir: boolean; alert: boolean };
export type Comms = {
  /** The lamps changed (ON AIR, red alert): relight the room. */
  set(state: CommsState): void;
  /** A key was typed in the question box: he types too. */
  typing(): void;
  /** The mic was tapped: he reaches for it. */
  toMic(): void;
  /** A question was sent: a fist pump. */
  cheer(): void;
  stop(): void;
};
export type CommsOptions = {
  /** The whole page; the canvas covers it. */
  room: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Over the page: only the astronaut, so his hands go over the desk and its sign. */
  pilot: HTMLCanvasElement;
  /** The desk zone at the bottom of the page. */
  desk: HTMLElement;
  reduceMotion: boolean;
  state: CommsState;
};

type Box = { x0: number; y0: number; x1: number; y1: number };
type Lamp = Box & { c: RGB; k: number; r1: number; r2: number };
type Led = { x: number; y: number; c: string; period: number; phase: number };
type Mon = { x: number; y: number; w: number; h: number; tint: number; rows: number[]; next: number };
type Amber = { x: number; y: number; w: number; h: number; dots: number[]; next: number };
type Vu = { x: number; y: number; w: number; h: number; level: number };

const rand = Math.random;
const NOOP: Comms = { set() {}, typing() {}, toMic() {}, cheer() {}, stop() {} };

export function startComms({ room, canvas, pilot, desk, reduceMotion, state: initial }: CommsOptions): Comms {
  const ctx = canvas.getContext("2d"),
    pctx = pilot.getContext("2d");
  if (!ctx || !pctx) return NOOP;
  let state = initial;

  let W = 0,
    H = 0,
    cx = 0,
    dz = 0, // top of the desk zone
    D = 0, // top of the desk
    mx = 0; // the microphone's stem
  let sign = { x: 0, y: 0, w: 0, h: 0 }; // the lit sign at the back of his desk
  let screens: Box[] = [];
  let term: Box | null = null;
  let lamps: Lamp[] = [];
  let plain = new Uint8ClampedArray(0); // the room in plain colours, without him
  let buf = plain; // where P / R draw
  let LR = new Float32Array(0),
    LG = LR,
    LB = LR;
  let lit = new Uint8ClampedArray(0); // the room, lit (RGBA)
  let img: ImageData | null = null;
  let pimg: ImageData | null = null; // the astronaut alone, see-through around him
  let mask = new Uint8Array(0);
  let leds: Led[] = [];
  let mons: Mon[] = [];
  let ambers: Amber[] = [];
  let vus: Vu[] = [];

  // ---------- drawing into the plain-colour buffer ----------
  function P(x: number, y: number, hex: string) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const c = rgb(hex),
      i = (y * W + x) * 3;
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
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r * 0.8) P(x0 + dx, y0 + dy, hex);
  }
  // Acoustic foam on the walls: egg-crate wedges, alternating per tile.
  function foam(x0: number, y0: number, w: number, h: number) {
    const T = 6;
    const hi = rgb("#454956"),
      md = rgb("#353844"),
      lo = rgb("#25272e");
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++)
      for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) {
        const u = x % T,
          v = y % T,
          a = (Math.floor(x / T) + Math.floor(y / T)) % 2 ? u + v : T - 1 - u + v,
          c = a < 4 ? hi : a < 7 ? md : lo,
          i = (y * W + x) * 3;
        buf[i] = c[0];
        buf[i + 1] = c[1];
        buf[i + 2] = c[2];
      }
  }

  // A plain cabinet under the desk: one row of gear at the top (a radio or a
  // little monitor, a meter, two lights), a closed door below with a vent.
  function cabinet(x: number, y: number, w: number, h: number, kind: 0 | 1) {
    if (w < 16 || h < 12) return;
    R(x, y, w, h, "#0d0e11");
    R(x + 1, y + 1, w - 2, h - 2, "#33363e");
    R(x + 1, y + 1, w - 2, 1, "#4f535c");
    // the gear row
    const gy = y + 3;
    R(x + 2, gy - 1, w - 4, 7, "#2a2c33");
    if (kind === 0) {
      ambers.push({ x: x + 4, y: gy + 1, w: Math.min(14, w - 20), h: 3, dots: [1, 4, 7, 9, 15, 18, 22, 30, 33], next: 0 });
      disc(x + w - 15, gy + 2, 1, "#16171b");
      P(x + w - 15, gy + 1, "#c9ccd3");
    } else {
      mons.push({ x: x + 4, y: gy, w: Math.min(16, w - 20), h: 5, tint: 0, rows: [9, 5], next: 0 });
    }
    vus.push({ x: x + w - 12, y: gy, w: 9, h: 5, level: 0 });
    // the door: a seam, a handle, a vent near the bottom
    const dy = gy + 8;
    R(x + 2, dy, w - 4, 1, "#24262c");
    R(x + w - 6, dy + 4, 1, 5, "#8f939b");
    for (let v = 0; v < 3; v++) R(x + 5, y + h - 8 + v * 2, Math.min(16, w - 14), 1, "#1d1f24");
    leds.push({ x: x + 4, y: dy + 3, c: "#3dff7a", period: 0, phase: 0 });
    leds.push({ x: x + 7, y: dy + 3, c: kind ? "#59c8ff" : "#ffb000", period: 2600, phase: kind * 900 });
  }

  function bezel(b: Box) {
    const sx = b.x0,
      sy = b.y0,
      sw = b.x1 - b.x0,
      sh = b.y1 - b.y0,
      x0 = sx - BEZ,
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
    for (const [x, y] of [
      [x0 + 2, y0 + 2],
      [x0 + w - 3, y0 + 2],
      [x0 + 2, y0 + h - 3],
      [x0 + w - 3, y0 + h - 3],
    ])
      P(x, y, "#2c2e34");
  }

  function build() {
    const rnd = seeded(1215);
    leds = [];
    mons = [];
    ambers = [];
    vus = [];
    buf = plain;
    // walls: acoustic foam, down to the desk
    foam(0, 0, W, D);
    // ceiling: a fat pipe with clamps
    R(0, 0, W, 6, "#1b1c21");
    R(0, 1, W, 1, "#a2a7b0");
    R(0, 2, W, 2, "#737882");
    R(0, 4, W, 1, "#3e4149");
    for (let x = 3 + Math.floor(rnd() * 6); x < W; x += 14 + Math.floor(rnd() * 10)) R(x, 0, 2, 6, "#50545d");
    for (const s of screens) bezel(s);
    if (term) {
      // the monitor's stand, down to the desk
      const top = term.y1 + BEZ;
      R(cx - 3, top, 7, D - top, "#2a2d33");
      R(cx - 3, top, 1, D - top, "#4a4e57");
      // a webcam on its top edge (its light is red while on air)
      const wy = term.y0 - BEZ - 3;
      R(cx - 4, wy, 9, 3, "#17181c");
      R(cx - 3, wy, 7, 1, "#33353c");
      P(cx, wy + 1, "#2d6a8a");
      R(cx - 1, wy + 3, 3, 1, "#17181c");
    }
    // the console behind the desk, with a row of LEDs
    R(0, D - 4, W, 4, "#4b4f58");
    R(0, D - 4, W, 1, "#2b2d33");
    for (let x = 2 + Math.floor(rnd() * 4); x < W - 2; x += 9 + Math.floor(rnd() * 6))
      if (Math.abs(x - cx) > 5 && Math.abs(x - mx) > 7 ) leds.push({ x, y: D - 2, c: LED_COLS[Math.floor(rnd() * 5)], period: rnd() < 0.5 ? 0 : 600 + rnd() * 2400, phase: rnd() * 3000 });
    // the desk top faces the screens, so it catches a lot of light
    R(0, D, W, 10, "#8e939c");
    R(0, D, W, 1, "#b6bbc4");
    // the monitor stand's foot
    if (term) {
      R(cx - 9, D, 19, 2, "#25272c");
      R(cx - 9, D, 19, 1, "#3c3f46");
    }
    // the desk's front panel (the sign is set into it), then the dark under it
    R(0, D + 10, W, 9, "#4a4e57");
    R(0, D + 10, W, 1, "#33363d");
    R(0, D + 11, W, 1, "#5d616b");
    R(0, D + 18, W, 1, "#2e3137");
    R(0, D + 19, W, 1, "#1b1c21");
    R(0, D + 20, W, H - D - 20, "#16171b");
    // his mixing desk: a fader bank on the left, buttons and knobs on the
    // right (the caps and lights are drawn per frame: he moves them)
    R(cx - 39, D + 1, 25, 9, "#2a2c33");
    R(cx - 39, D + 1, 25, 1, "#1d1f24");
    for (const fx of FADERS()) R(fx, D + 2, 1, 8, "#0b0c0e");
    R(cx + 15, D + 1, 25, 9, "#2a2c33");
    R(cx + 15, D + 1, 25, 1, "#1d1f24");
    for (const kx of [cx + 45, cx + 51]) if (kx + 3 < W) {
      disc(kx, D + 5, 2, "#16171b");
      P(kx, D + 3, "#c9ccd3");
    }
    // the microphone on its stand, left of him (the tap area is a DOM button)
    R(mx - 5, D + 5, 11, 3, "#1c1d22");
    R(mx - 5, D + 5, 11, 1, "#3a3c43");
    R(mx, D - 4, 2, 9, "#8f939b");
    R(mx + 1, D - 4, 1, 9, "#62666e");
    R(mx - 5, D - 13, 1, 9, "#4e525b");
    R(mx + 6, D - 13, 1, 9, "#4e525b");
    R(mx - 5, D - 4, 12, 1, "#4e525b");
    R(mx - 2, D - 15, 6, 1, "#dde0e6");
    R(mx - 3, D - 14, 8, 10, "#b7bbc3");
    for (const y of [D - 13, D - 11, D - 9]) R(mx - 2, y, 6, 1, "#6c7079");
    R(mx - 3, D - 7, 8, 1, "#33363d");
    R(mx - 2, D - 14, 1, 3, "#eef0f4");
    R(mx - 2, D - 5, 6, 1, "#8d919a");
    // the sign's plate in the desk's front edge, right under the mic (the
    // sign itself is DOM)
    R(sign.x - 2, sign.y - 1, sign.w + 4, sign.h + 3, "#0d0e11");
    R(sign.x - 1, sign.y - 1, sign.w + 2, 1, "#6c707a");
    R(sign.x - 1, sign.y + sign.h, sign.w + 2, 1, "#3b3e45");
    // a cabinet under the desk on each side of his chair, above a bare floor
    // (so the Exit at the bottom left reads clearly)
    const floor = H - 15,
      low = D + 22,
      ch = Math.min(40, floor - low - 2);
    cabinet(3, low, cx - 25, ch, 0);
    cabinet(cx + 22, low, W - cx - 25, ch, 1);
    R(0, floor, W, H - floor, "#101114");
    R(0, floor, W, 1, "#2c2e35");
    for (let y = floor + 3; y < H; y += 4) R(0, y, W, 1, "#0a0b0d");
  }

  // ---------- light ----------
  function relight() {
    const n = W * H;
    if (LR.length !== n) {
      LR = new Float32Array(n);
      LG = new Float32Array(n);
      LB = new Float32Array(n);
    }
    for (let y = 0; y < H; y++) {
      const deskTop = y >= D && y < D + 10 ? 1.3 : 1;
      for (let x = 0; x < W; x++) {
        let r = 0,
          g = 0,
          b = 0;
        for (const l of lamps) {
          const dx = x < l.x0 ? l.x0 - x : x >= l.x1 ? x - l.x1 + 1 : 0,
            dy = y < l.y0 ? l.y0 - y : y >= l.y1 ? y - l.y1 + 1 : 0,
            d = Math.hypot(dx, dy),
            f = l.k * (0.85 * Math.exp(-d / l.r1) + 0.3 * Math.exp(-d / l.r2));
          r += l.c[0] * f;
          g += l.c[1] * f;
          b += l.c[2] * f;
        }
        const i = y * W + x;
        LR[i] = AMB[0] + r * deskTop;
        LG[i] = AMB[1] + g * deskTop;
        LB[i] = AMB[2] + b * deskTop;
      }
    }
    for (let i = 0, j = 0, k = 0; i < n; i++, j += 3, k += 4) {
      lit[k] = plain[j] * LR[i];
      lit[k + 1] = plain[j + 1] * LG[i];
      lit[k + 2] = plain[j + 2] * LB[i];
      lit[k + 3] = 255;
    }
  }

  // ---------- size ----------
  function measure() {
    const rr = room.getBoundingClientRect();
    const box = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return {
        x0: Math.floor((r.left - rr.left) / PX),
        y0: Math.floor((r.top - rr.top) / PX),
        x1: Math.ceil((r.right - rr.left) / PX),
        y1: Math.ceil((r.bottom - rr.top) / PX),
      };
    };
    screens = Array.from(room.querySelectorAll("[data-cd-screen]"), box);
    const t = room.querySelector("[data-cd-screen='term']");
    term = t ? box(t) : null;
    lamps = [
      ...screens.map((s) => ({ ...s, c: COOL, k: 1, r1: 11, r2: 40 })),
      ...Array.from(room.querySelectorAll("[data-cd-light]"), (el) => ({ ...box(el), c: RED, k: 0.85, r1: 7, r2: 26 })),
    ];
    dz = Math.round((desk.getBoundingClientRect().top - rr.top) / PX);
  }

  function layout() {
    const cw = room.clientWidth,
      ch = room.clientHeight;
    if (!cw || !ch) return;
    const w = Math.ceil(cw / PX),
      h = Math.ceil(ch / PX);
    if (w !== W || h !== H || !img) {
      W = w;
      H = h;
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * PX}px`;
      canvas.style.height = `${H * PX}px`;
      pilot.width = W;
      pilot.height = H;
      pilot.style.width = canvas.style.width;
      pilot.style.height = canvas.style.height;
      pimg = pctx!.createImageData(W, H);
      plain = new Uint8ClampedArray(W * H * 3);
      lit = new Uint8ClampedArray(W * H * 4);
      mask = new Uint8Array(W * H);
      img = ctx!.createImageData(W, H);
    }
    measure();
    cx = Math.floor(cw / 2 / PX);
    D = dz + 15;
    mx = cx - 46;
    sign = { x: Math.max(2, mx - 15), y: D + 12, w: 30, h: 5 };
    // the mic's tap area, and the sign in its housing
    const css = (k: string, v: number) => room.style.setProperty(k, `${v * PX}px`);
    css("--cd-mic-x", mx - 7);
    css("--cd-mic-y", D - 16);
    css("--cd-mic-w", 15);
    css("--cd-mic-h", 25);
    css("--cd-sign-x", sign.x);
    css("--cd-sign-y", sign.y);
    css("--cd-sign-w", sign.w);
    css("--cd-sign-h", sign.h);
    build();
    relight();
    resetPilot();
    render(performance.now(), true);
  }

  // ---------- the astronaut ----------
  type Act = "rest" | "type" | "mic" | "cheer" | "look" | "fader" | "buttons" | "phones";
  let act: Act = "rest",
    actStart = 0,
    actEnd = 0,
    nextLook = performance.now() + 2500,
    side = 1, // phones: which ear cup
    fSeq: { i: number; from: number; to: number }[] = [], // fader moves, in turn
    btnSeq: number[] = [],
    btnDone = -1,
    headTurn = 0,
    tapAt = 0,
    tapHand = 0;
  const hands = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  const typeX = [0, 0];
  /** Hands in front of his head and the desk (the mic, a fist pump, the headphones). */
  const front = [false, false];
  const faders = [0.6, 0.35, 0.75, 0.3, 0.55, 0.8];
  const btns = [true, false, false, true, false, false, true, false, false, true];
  // the fader slots and the buttons, left to right
  function FADERS() {
    return [0, 1, 2, 3, 4, 5].map((i) => cx - 37 + i * 4);
  }
  const btnAt = (j: number) => ({ x: cx + 17 + (j % 5) * 4, y: D + 2 + Math.floor(j / 5) * 4 });
  const capY = (v: number) => D + 2 + Math.round((1 - v) * 6);
  let pressed: { x: number; y: number; until: number }[] = [];

  function resetPilot() {
    hands[0] = { x: cx - 11, y: D + 4 };
    hands[1] = { x: cx + 11, y: D + 4 };
    typeX[0] = cx - 11;
    typeX[1] = cx + 11;
  }

  function update(t: number, dt: number) {
    if (act !== "rest" && t >= actEnd) {
      act = "rest";
      headTurn = 0;
    }
    // every few seconds he fiddles with something: a fader, some buttons,
    // his headphones, or he just looks around
    if (act === "rest" && t >= nextLook) {
      const r = rand();
      actStart = t;
      nextLook = t + 2200 + rand() * 2800;
      if (r < 0.32) {
        // one fader up or down, then its neighbour the other way
        act = "fader";
        const a = Math.floor(rand() * (faders.length - 1)),
          dir = faders[a] > 0.5 ? -1 : 1;
        fSeq = [a, a + 1].map((i, k) => ({ i, from: 0, to: (k ? -dir : dir) > 0 ? 0.85 + rand() * 0.15 : rand() * 0.15 }));
        actEnd = t + 2 * 950 + 150;
      } else if (r < 0.62) {
        act = "buttons";
        btnSeq = [0, 1, 2, 3].map(() => Math.floor(rand() * btns.length));
        btnDone = -1;
        actEnd = t + 4 * 380 + 200;
      } else if (r < 0.85) {
        act = "phones";
        side = rand() < 0.5 ? -1 : 1;
        headTurn = side;
        actEnd = t + 1700;
      } else {
        act = "look";
        actEnd = t + 1300;
        headTurn = rand() < 0.5 ? -1 : 1;
      }
    }
    front[0] = front[1] = false;
    let tl = { x: cx - 11, y: D + 4 },
      tr = { x: cx + 11, y: D + 4 };
    if (act === "type") {
      if (t >= tapAt) {
        tapHand ^= 1;
        tapAt = t + 70 + rand() * 90;
        typeX[tapHand] = (tapHand ? cx + 4 : cx - 13) + Math.floor(rand() * 9);
        pressed.push({ x: typeX[tapHand] + Math.floor(rand() * 3) - 1, y: D + 3 + Math.floor(rand() * 3), until: t + 110 });
      }
      tl = { x: typeX[0], y: D + (tapHand === 0 ? 4 : 3) };
      tr = { x: typeX[1], y: D + (tapHand === 1 ? 4 : 3) };
    } else if (act === "mic") {
      tl = { x: mx + 5, y: D - 8 };
      front[0] = true;
    } else if (act === "fader") {
      // reach for a cap, then slide it; then the next one
      const k = Math.min(1, Math.floor((t - actStart) / 950)),
        m = fSeq[k],
        p = Math.min(1, Math.max(0, ((t - actStart) % 950 - 300) / 550)),
        e = p * p * (3 - 2 * p);
      if (t - actStart >= 2 * 950) faders[m.i] = m.to;
      else if (p === 0) m.from = faders[m.i];
      else faders[m.i] = m.from + (m.to - m.from) * e;
      tl = { x: FADERS()[m.i], y: capY(faders[m.i]) - 1 };
    } else if (act === "buttons") {
      const k = Math.min(3, Math.floor((t - actStart) / 380)),
        b = btnAt(btnSeq[k]),
        down = (t - actStart) % 380 > 220 && t - actStart < 4 * 380;
      if (down && btnDone < k) {
        btnDone = k;
        btns[btnSeq[k]] = !btns[btnSeq[k]];
      }
      tr = { x: b.x + 1, y: b.y - (down ? 0 : 2) };
    } else if (act === "phones") {
      // a hand on one ear cup, nudging it
      const h = { x: cx + side * 11, y: D + 9 + (Math.floor((t - actStart) / 160) % 2) };
      if (side < 0) tl = h;
      else tr = h;
      front[side < 0 ? 0 : 1] = true;
    } else if (act === "cheer") {
      front[1] = true;
      tr = { x: cx + 19, y: D + (Math.floor(t / 180) % 2 ? -10 : -5) };
    }
    const k = 1 - Math.exp(-dt / 70);
    hands[0].x += (tl.x - hands[0].x) * k;
    hands[0].y += (tl.y - hands[0].y) * k;
    hands[1].x += (tr.x - hands[1].x) * k;
    hands[1].y += (tr.y - hands[1].y) * k;
    pressed = pressed.filter((p) => p.until > t);
    const moving = Math.abs(tl.x - hands[0].x) + Math.abs(tl.y - hands[0].y) + Math.abs(tr.x - hands[1].x) + Math.abs(tr.y - hands[1].y) > 0.3;
    return (act !== "rest" && act !== "look" && act !== "mic") || moving;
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

  /** A lit pixel straight into the frame (the keyboard, keys going down). */
  function LP(d: Uint8ClampedArray, x: number, y: number, hex: string) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const c = rgb(hex),
      i = y * W + x,
      q = i * 4;
    d[q] = c[0] * LR[i];
    d[q + 1] = c[1] * LG[i];
    d[q + 2] = c[2] * LB[i];
  }

  function drawKeyboard(d: Uint8ClampedArray) {
    const kx = cx - 18,
      ky = D + 2;
    for (let r = 0; r < 5; r++) {
      const ins = r === 0 ? 2 : r === 1 ? 1 : 0, // narrower at the back: perspective
        y = ky + r,
        x0 = kx + ins,
        x1 = kx + 36 - ins;
      for (let x = x0; x < x1; x++) {
        let c = r === 0 ? "#2b2e35" : r === 4 ? "#1e2026" : "#3d4048";
        if (r > 0 && r < 4 && x > x0 && x < x1 - 1 && ((x + r) % 2 === 0 || (r === 3 && Math.abs(x - cx) < 7))) c = "#aeb4be";
        LP(d, x, y, c);
      }
    }
    for (const p of pressed) if (p.y > ky && p.y < ky + 4) LP(d, p.x, p.y, "#ffffff");
  }

  /** A glowing pixel straight into the frame (a lit button): no shading. */
  function EP(d: Uint8ClampedArray, x: number, y: number, hex: string) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const c = rgb(hex),
      q = (y * W + x) * 4;
    d[q] = c[0];
    d[q + 1] = c[1];
    d[q + 2] = c[2];
  }

  function drawConsole(d: Uint8ClampedArray) {
    FADERS().forEach((fx, i) => {
      const y = capY(faders[i]);
      for (let k = -1; k <= 1; k++) {
        LP(d, fx + k, y, i === 2 ? "#ff6a55" : "#e3e6ec");
        LP(d, fx + k, y + 1, i === 2 ? "#a8322a" : "#8f949d");
      }
    });
    btns.forEach((on, j) => {
      const b = btnAt(j);
      for (let k = 0; k < 3; k++) {
        if (on) EP(d, b.x + k, b.y, BTN_COLS[j % 5]);
        else LP(d, b.x + k, b.y, "#5a5e67");
        LP(d, b.x + k, b.y + 1, "#1b1c21");
      }
    });
  }

  function drawPilot(d: Uint8ClampedArray, top: number) {
    mask.fill(0, top * W);
    const x = cx,
      ty = D + 20, // top of the torso
      hy = D + 4, // top of the head
      hx = cx + headTurn;
    // arms first: the torso hides where they pass behind it
    for (const s of [-1, 1]) {
      const h = hands[s < 0 ? 0 : 1],
        px = Math.round(h.x),
        py = Math.round(h.y),
        shx = x + s * 14,
        shy = ty + 3,
        // at the desk the elbows stay tucked in against his sides (as in the
        // cockpit); raised (the mic, a fist pump) the elbow bends out and down
        reach = Math.hypot(px - shx, py - shy),
        bend = Math.max(2, 9 - reach / 6),
        up = py < D || front[s < 0 ? 0 : 1] || Math.abs(px - (x + s * 11)) > 6,
        ex = up ? Math.round((shx + px) / 2 + s * bend) : x + s * 18,
        ey = up ? Math.round((shy + py) / 2 + bend * 0.6) : ty + 11;
      limb(ex, ey, px, py + 2, 5, 2);
      limb(shx, shy, ex, ey, 6, 2);
      M(px - 2, py, 4, 3, 8);
    }
    const prof = [10, 14, 16, 17, 18, 18, 18];
    // the torso ends just below the top of the chair back, which hides the rest
    for (let r = 0; r < 11 && ty + r < H; r++) {
      const hw = prof[Math.min(r, prof.length - 1)];
      M(x - hw, ty + r, hw * 2 + 1, 1, 1);
    }
    M(x - 14, ty + 3, 4, 3, 7); // JVA patch on the shoulder
    M(hx - 5, hy + 11, 11, 3, 4); // neck
    M(x - 8, ty - 2, 17, 1, 5); // suit neck ring
    M(x - 9, ty - 1, 19, 1, 5);
    const hp = [4, 6, 7, 7, 8, 8, 8, 8, 8, 8, 7, 7];
    hp.forEach((hw, r) => M(hx - hw, hy - 1 + r, hw * 2 + 1, 1, 3));
    M(hx - 5, hy + 11, 11, 1, 4); // nape
    // headphones: a band over the top of his head, a cup over each ear
    M(hx - 3, hy - 3, 7, 1, 9);
    hp.slice(0, 5).forEach((hw, r) => {
      M(hx - hw - 1, hy - 2 + r, 2, 1, 9);
      M(hx + hw, hy - 2 + r, 2, 1, 9);
    });
    for (const s of [-1, 1]) {
      const ux = s < 0 ? hx - 12 : hx + 9;
      M(ux, hy + 3, 4, 7, 9);
      M(s < 0 ? ux + 3 : ux, hy + 4, 1, 5, 10);
    }
    // the chair, in front of him: a padded back with rounded corners, the
    // seat edge showing either side, then the post and a five-wheel base on
    // the floor (the floor starts 15 pixels above the bottom of the room)
    const cy0 = ty + 8,
      base = H - 17,
      backH = Math.max(8, Math.min(14, base - cy0 - 6));
    for (let r = 0; r < backH; r++) {
      const hw = r === 0 ? 13 : r === 1 ? 14 : r === backH - 1 ? 13 : r === backH - 2 ? 14 : 15;
      M(x - hw, cy0 + r, hw * 2 + 1, 1, 6);
    }
    const seat = cy0 + backH;
    M(x - 18, seat - 2, 37, 2, 6); // seat edge, wider than the back
    M(x - 16, seat, 33, 1, 6);
    M(x - 1, seat + 1, 3, Math.max(1, base - seat - 1), 6); // gas post
    M(x - 4, seat + 1, 9, 1, 6);
    M(x - 14, base, 29, 1, 6); // the legs of the base, splayed
    M(x - 10, base - 1, 21, 1, 6);
    for (const wx of [x - 15, x - 7, x + 6, x + 14]) M(wx, base + 1, 2, 2, 6); // wheels
    // gloves up off the desk (on the mic, a fist pump) go in front of everything
    hands.forEach((h, i) => {
      if (front[i] || h.y < D + 2) M(Math.round(h.x) - 2, Math.round(h.y), 4, 3, 8);
    });
    for (let y = Math.max(1, top); y < H; y++)
      for (let xx = 1; xx < W - 1; xx++) {
        const i = y * W + xx,
          id = mask[i];
        if (!id) continue;
        // lit edges: anything open above, and the sides of his head and shoulders
        const rim =
          mask[i - W] === 0 ||
          mask[i - W - 1] === 0 ||
          mask[i - W + 1] === 0 ||
          (PRIM.has(id) && (mask[i - 1] === 0 || mask[i + 1] === 0));
        const mid = !rim && PRIM.has(id) && y > 1 && mask[i - 2 * W] === 0;
        let c = rim ? PMAT[id][1] : mid ? PMID[id] : PMAT[id][0];
        if (id === 6 && !rim && y < cy0 + backH - 2 && (y - cy0) % 6 === 3) c = "#08090b"; // chair seams
        if (id === 3 && !rim && (xx * 3 + y * 5) % 7 === 0) c = "#1d1e24"; // hair strands
        const col = rgb(c),
          q = i * 4,
          f = rim ? 1.25 : 1;
        d[q] = col[0] * Math.max(LR[i] * f, PILOT_LIGHT);
        d[q + 1] = col[1] * Math.max(LG[i] * f, PILOT_LIGHT);
        d[q + 2] = col[2] * Math.max(LB[i] * f, PILOT_LIGHT);
        d[q + 3] = 255;
      }
  }

  // ---------- glowing bits (drawn after the lighting) ----------
  function drawEmissive(t: number) {
    const c = ctx!;
    for (const m of mons) {
      const tint = MON_TINTS[m.tint];
      if (!reduceMotion && t >= m.next) {
        m.rows.shift();
        m.rows.push(rand() < 0.2 ? 0 : 1 + Math.floor(rand() * (m.w - 2)));
        m.next = t + 300 + rand() * 2500;
      }
      c.fillStyle = tint.bg;
      c.fillRect(m.x, m.y, m.w, m.h);
      m.rows.forEach((len, r) => {
        if (!len) return;
        c.fillStyle = r === m.rows.length - 1 || len % 3 === 0 ? tint.hi : tint.lo;
        c.fillRect(m.x + 1, m.y + 1 + r * 2, Math.min(len, m.w - 2), 1);
      });
    }
    for (const a of ambers) {
      if (!reduceMotion && t >= a.next) {
        a.dots = a.dots.map((i) => (rand() < 0.3 ? Math.floor(rand() * a.w * a.h) : i));
        a.next = t + 800 + rand() * 3000;
      }
      c.fillStyle = "#ff9d2e";
      c.fillRect(a.x, a.y, a.w, a.h);
      c.fillStyle = "#6a3000";
      for (const i of a.dots) c.fillRect(a.x + (i % a.w), a.y + Math.floor(i / a.w), 1, 1);
    }
    for (const v of vus) {
      // on air the needles dance; harder while you type
      const target = !state.onAir || reduceMotion ? 0 : (act === "type" ? 0.55 : 0.2) + rand() * 0.4;
      v.level += (target - v.level) * 0.5;
      c.fillStyle = "#f1e3a6";
      c.fillRect(v.x, v.y, v.w, v.h);
      c.fillStyle = "#d23a2a";
      c.fillRect(v.x + v.w - 3, v.y, 2, 1);
      const a = Math.PI * (0.83 - 0.66 * Math.min(1, v.level)), // 150° (rest) to 30° (loud)
        px = v.x + (v.w >> 1),
        py = v.y + v.h;
      c.fillStyle = "#2a1a0a";
      for (let k = 1; k < v.h + 1; k++) c.fillRect(Math.round(px + Math.cos(a) * k), Math.round(py - Math.sin(a) * k), 1, 1);
    }
    for (const l of leds) {
      const on = reduceMotion || l.period === 0 || (t + l.phase) % l.period < l.period * 0.55;
      c.fillStyle = on ? l.c : "#26181a";
      c.fillRect(l.x, l.y, 1, 1);
    }
    // the mic's ring and the webcam's tally light: red while on air
    if (state.onAir) {
      c.fillStyle = "#ff3b4a";
      c.fillRect(mx - 2, D - 7, 6, 1);
      if (term) c.fillRect(cx + 2, term.y0 - BEZ - 2, 1, 1);
    }
  }

  function render(t: number, full: boolean) {
    if (!img || !pimg) return;
    const d = img.data,
      top = full ? 0 : Math.max(0, D - 14);
    d.set(top ? lit.subarray(top * W * 4) : lit, top * W * 4);
    drawKeyboard(d);
    drawConsole(d);
    if (full) ctx!.putImageData(img, 0, 0);
    else ctx!.putImageData(img, 0, 0, 0, top, W, H - top);
    drawEmissive(t);
    // he goes on his own canvas above the page, so nothing on the desk
    // (lights, the sign) is ever drawn over his hands
    const pt = Math.max(0, D - 14);
    pimg.data.fill(0, pt * W * 4);
    drawPilot(pimg.data, pt);
    pctx!.putImageData(pimg, 0, 0, 0, pt, W, H - pt);
  }

  // ---------- the clock: slow when idle, quick while he moves ----------
  let timer = 0,
    last = performance.now(),
    shown = "";
  function tick() {
    const now = performance.now(),
      dt = Math.min(100, now - last);
    last = now;
    const busy = update(now, dt);
    const sig = `${hands.map((h) => `${Math.round(h.x)},${Math.round(h.y)}`).join()}|${headTurn}|${pressed.map((p) => p.x + p.y * W).join()}|${faders.map((v) => capY(v)).join()}|${btns.map(Number).join("")}`;
    if (sig !== shown) {
      render(now, false);
      shown = sig;
    } else drawEmissive(now);
    timer = window.setTimeout(tick, busy ? 40 : 160);
  }
  function wake() {
    if (reduceMotion) return;
    window.clearTimeout(timer);
    tick();
  }

  layout();
  // the room, and the parts the room is drawn around (a box can move or
  // change size while the page keeps its height: an error, a closed screen)
  const ro = new ResizeObserver(() => layout());
  ro.observe(room);
  room.querySelectorAll(".cd-hud, [data-cd-screen]").forEach((el) => ro.observe(el));
  if (!reduceMotion) timer = window.setTimeout(tick, 160);

  return {
    set(s) {
      state = s;
      layout();
    },
    typing() {
      if (reduceMotion) return;
      if (act !== "type") {
        act = "type";
        tapAt = 0;
      }
      actEnd = performance.now() + 650;
      wake();
    },
    toMic() {
      if (reduceMotion) return;
      act = "mic";
      headTurn = -1;
      actEnd = performance.now() + 1100;
      wake();
    },
    cheer() {
      if (reduceMotion) return;
      act = "cheer";
      headTurn = 0;
      actEnd = performance.now() + 1500;
      wake();
    },
    stop() {
      window.clearTimeout(timer);
      ro.disconnect();
    },
  };
}
