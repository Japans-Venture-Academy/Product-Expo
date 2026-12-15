// The Term Sheet (/invest) is the rocket's fuel bay: big glass tanks,
// one per startup, each filling with that startup's own colour of fuel. The
// astronaut stands at the console in front of them, seen from behind: a
// fader per tank side by side just above his head, a big red Invest button beside
// them that he slaps, and the clutter of a working desk around them (gauge,
// switches, a mug, a little screen). The page (React) owns the numbers;
// this canvas draws the room and animates the fuel towards them.
//
// Fuel: every tank's surface is a row of little springs. Fuel poured in from
// the nozzle at the top pushes the surface down where the stream lands, so
// waves run out to the glass and back, with bubbles and splashes. Taking
// money out opens the drain at the bottom: the surface sinks into a small
// whirlpool over the plug, and the fuel runs out through the drain pipe back
// to the fund. With nothing flowing the springs settle and the tank is still.
//
// Light: the room is dark. Each tank lights it in its fuel's colour, more
// brightly the fuller it is, on top of a dim cold light from the ceiling.

import { MAT, MID, rgb, seeded, SIDE_RIM, type RGB } from "@/components/cockpit/pixel";

/** CSS pixels per art pixel. */
export const PX = 3;
const FPS = 30;
const MAX_CONTENT_W = 216; // art px; wider windows show more wall
const PLATE = 13; // name plate rows under each tank (the plate itself is DOM)
const FADER_GAP = 14; // art px between the faders' slots (closer with 5+ tanks)
const BTN_R = 9; // the red button's dome

const rand = Math.random;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Liquid surface springs (per 1/60 s step).
const K = 0.028; // pull back to flat
const DAMP = 0.045;
const SPREAD = 0.2;
const STREAM_SPEED = 5; // art px per step

const AMB: RGB = [0.1, 0.11, 0.15];
/** The astronaut never goes fully black. */
const PILOT_LIGHT = 0.3;

export type BayTank = { color: string; locked: boolean };

type Box = { left: number; top: number; width: number; height: number };
/** Where the DOM parts go, in CSS px from the room's top left. */
export type BayGeometry = {
  /** Each tank, glass and name plate together (tap it for the startup's info). */
  tanks: Box[];
  plates: Box[];
  /** Each fader's touch area. */
  faders: Box[];
  /** y of a knob at 100% and at 0% (the faders' travel). */
  faderTop: number;
  faderBottom: number;
  /** The big red button, with room for its label above. */
  button: Box;
  content: { left: number; width: number };
};

export type FuelBay = {
  /** Where each tank is heading, 0..1 of the whole fund. */
  setTargets(fractions: number[]): void;
  /** The most each fader can reach (what's left of the fund), 0..1. */
  setLimits(fractions: number[]): void;
  setEnabled(enabled: boolean): void;
  /** The red button glows once the whole fund is in the tanks. */
  setReady(ready: boolean): void;
  /** Which fader the astronaut reaches for (null: hands back down). */
  setActive(index: number | null): void;
  /** He slaps the red button. */
  press(): void;
  /** A light sweep up the glass after saving. */
  celebrate(): void;
  stop(): void;
};

export type BayOptions = {
  room: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Measured to leave room above (HUD) and below (bottom bar). */
  hud: HTMLElement;
  bar: HTMLElement;
  tanks: BayTank[];
  reduceMotion: boolean;
  onLayout(geometry: BayGeometry): void;
};

type Bubble = { x: number; y: number; vy: number; down: boolean; phase: number };
type Drop = { x: number; y: number; vx: number; vy: number };
type Tank = {
  color: RGB;
  hi: RGB;
  deep: RGB;
  locked: boolean;
  /** Light colour, scaled so the brightest channel is 1. */
  glow: RGB;
  level: number;
  target: number;
  limit: number;
  h: Float32Array;
  v: Float32Array;
  ld: Float32Array;
  rd: Float32Array;
  pour: boolean;
  drain: boolean;
  /** The falling stream, top and bottom y; none when sTop >= sBot. */
  sTop: number;
  sBot: number;
  vortex: number;
  /** The whirlpool's thread: how strong (0..1) and where it starts; it sinks to the plug after the drain closes. */
  swirl: number;
  swirlTop: number;
  /** Where the thread's top was when the drain closed, and how fast it sinks from there (0: still draining). */
  swirlFrom: number;
  swirlV: number;
  bubbles: Bubble[];
  drops: Drop[];
  flow: number;
  litAt: number;
};
type Led = { x: number; y: number; c: RGB; period: number; phase: number };

function mix(a: RGB, b: RGB, k: number): RGB {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function startFuelBay({ room, canvas, hud, bar, tanks: specs, reduceMotion, onLayout }: BayOptions): FuelBay {
  const ctx = canvas.getContext("2d");
  const noop: FuelBay = { setTargets() {}, setLimits() {}, setEnabled() {}, setReady() {},setActive() {}, press() {}, celebrate() {}, stop() {} };
  if (!ctx) return noop;

  const N = specs.length;
  const tanks: Tank[] = specs.map((s) => {
    const color = rgb(s.color);
    const m = Math.max(...color, 1);
    return {
      color,
      hi: mix(color, [255, 255, 255], 0.5),
      deep: mix(color, [0, 0, 0], 0.5),
      locked: s.locked,
      glow: [color[0] / m, color[1] / m, color[2] / m],
      level: 0,
      target: 0,
      limit: 1,
      h: new Float32Array(0),
      v: new Float32Array(0),
      ld: new Float32Array(0),
      rd: new Float32Array(0),
      pour: false,
      drain: false,
      sTop: 0,
      sBot: 0,
      vortex: 0,
      swirl: 0,
      swirlTop: 0,
      swirlFrom: 0,
      swirlV: 0,
      bubbles: [],
      drops: [],
      flow: 0,
      litAt: -1,
    };
  });

  // ---------- geometry (art px) ----------
  let W = 0,
    H = 0,
    cx = 0, // middle of the content
    hudRows = 0,
    headerY = 0,
    capY = 0,
    gTop = 0, // glass rows gTop..gBot-1
    gBot = 0,
    maxHalf = 0, // the glass at its widest, each side of the centre
    gw = 0, // = 2 * maxHalf: one spring per column
    plateY = 0,
    consoleTop = 0,
    fTop = 0, // knob centre at 100%
    fBot = 0, // knob centre at 0%
    sY = 0, // the astronaut's shoulders
    btnX = 0, // the red button's centre
    btnY = 0,
    left0 = 0, // the content's left and right edge
    right0 = 0;
  let colL: number[] = [],
    colR: number[] = [],
    tc: number[] = [], // tank centre: the stream is the 2 px left of it and on it
    fx: number[] = []; // fader slot (the 2 px left of it and on it)
  /** Half the glass's inside width on each row (gTop..gBot-1): round shoulders, a slight bulge. */
  let half: number[] = [];
  /** The pump housing between the header and the tanks (hsTop === hsBot: none), with a dial per tank. */
  let hsTop = 0,
    hsBot = 0,
    dialY = 0,
    dialR = 0,
    ledY = 0;

  let bg = new Uint8ClampedArray(0); // the room, plain colours (RGB)
  let litBg = new Uint8ClampedArray(0); // the room, lit (RGBA)
  let LR = new Float32Array(0),
    LG = new Float32Array(0),
    LB = new Float32Array(0);
  let fall: Float32Array[] = []; // how much light each tank throws on each pixel
  let lamp = new Float32Array(0);
  let mask = new Uint8Array(0);
  let img: ImageData | null = null;
  let d = new Uint8ClampedArray(0);
  let lightDirty = true;

  // the desk's clutter that moves or glows
  let leds: Led[] = [];
  let gauge: { x: number; y: number; r: number } | null = null;
  let meter: { x: number; y: number; w: number } | null = null;
  let steam: { x: number; y: number }[] = [];
  let screens: { x: number; y: number; w: number; h: number }[] = [];

  let enabled = true;
  let ready = false;
  let active: number | null = null;
  let sweepAt = -1;
  let pressAt = -1e9;

  const inside = (c: number, x: number, y: number) => y >= gTop && y < gBot && x >= c - half[y - gTop] && x < c + half[y - gTop];

  // ---------- drawing into the plain-colour room ----------
  function R(x: number, y: number, w: number, h: number, hex: string) {
    const c = rgb(hex);
    const x0 = Math.max(0, x),
      y0 = Math.max(0, y),
      x1 = Math.min(W, x + w),
      y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++)
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * W + xx) * 3;
        bg[i] = c[0];
        bg[i + 1] = c[1];
        bg[i + 2] = c[2];
      }
  }
  const P = (x: number, y: number, hex: string) => R(x, y, 1, 1, hex);

  function buildRoom() {
    const rnd = seeded(7);
    // wall: riveted steel plates
    R(0, 0, W, H, "#262930");
    for (let x = (cx % 18) - 18; x < W; x += 18) R(x, 0, 1, H, "#1c1e23");
    for (let y = hudRows + 14; y < H; y += 24) R(0, y, W, 1, "#1c1e23");
    for (let x = (cx % 18) - 18; x < W; x += 18)
      for (let y = hudRows + 14; y < H; y += 24) {
        P(x - 2, y - 2, "#4a4e57");
        P(x + 2, y - 2, "#4a4e57");
        P(x - 2, y + 2, "#3a3e46");
        P(x + 2, y + 2, "#3a3e46");
      }
    // ceiling behind the HUD
    R(0, 0, W, hudRows, "#141519");
    // hazard stripes on the floor line behind the console
    for (let x = 0; x < W; x++) R(x, consoleTop - 3, 1, 2, ((x >> 2) & 1) === 0 ? "#b8901f" : "#1b1b1d");
    // the fuel header along the ceiling, with clamps
    R(0, headerY, W, 4, "#6d727c");
    R(0, headerY, W, 1, "#a2a7b0");
    R(0, headerY + 3, W, 1, "#3a3e46");
    for (let x = 4 + Math.floor(rnd() * 8); x < W; x += 20 + Math.floor(rnd() * 10)) R(x, headerY - 1, 2, 6, "#4a4e57");

    for (let i = 0; i < N; i++) buildTank(i);
    if (hsBot > hsTop) buildHousing();
    buildConsole();
  }

  /** A drop pipe with a slit of sight glass down its middle. */
  function pipe(c: number, y0: number, y1: number) {
    if (y1 <= y0) return;
    R(c - 2, y0, 4, y1 - y0, "#5d626b");
    R(c - 2, y0, 1, y1 - y0, "#8b909a");
    R(c, y0, 1, y1 - y0, "#0d1418");
  }

  /** The pipe segments where poured fuel shows in the sight glass. */
  const pipeRuns = (): [number, number][] =>
    hsBot > hsTop
      ? [
          [headerY + 4, hsTop],
          [hsBot, capY],
        ]
      : [[headerY + 4, capY]];

  // The pump housing (2026-12-15): a riveted machine across all the tanks
  // that fills the wall above them, with a pressure dial per tank (its needle
  // shows how full that tank is), a status light under each and vent grilles.
  function buildHousing() {
    const l = colL[0],
      r = colR[N - 1],
      w = r - l,
      h = hsBot - hsTop;
    R(l, hsTop, w, h, "#121317");
    R(l + 1, hsTop + 1, w - 2, h - 2, "#383c44");
    R(l + 1, hsTop + 1, w - 2, 1, "#8b909a");
    R(l + 1, hsBot - 2, w - 2, 1, "#24272d");
    // hazard stripe along the top
    for (let x = l + 2; x < r - 2; x++) R(x, hsTop + 3, 1, 2, (((x + hsTop) >> 2) & 1) === 0 ? "#b8901f" : "#1b1b1d");
    // rivets in the corners
    for (const [x, y] of [
      [l + 2, hsTop + 6],
      [r - 3, hsTop + 6],
      [l + 2, hsBot - 4],
      [r - 3, hsBot - 4],
    ])
      P(x, y, "#8b909a");
    for (let i = 0; i < N; i++) {
      const c = tc[i];
      // a seam between the tanks' bays
      if (i > 0) R(colL[i], hsTop + 6, 1, h - 8, "#24272d");
      // the dial: dark ring, steel bezel, cream face, ticks with a red zone at the top end
      disc(c, dialY, dialR + 2, "#121317");
      disc(c, dialY, dialR + 1, "#7d828c");
      P(c - Math.round(dialR * 0.6), dialY - Math.round(dialR * 0.8), "#c4c9d2");
      disc(c, dialY, dialR, "#e9e4d6");
      for (let k = 0; k <= 8; k++) {
        const a = -Math.PI * 0.75 + (k / 8) * Math.PI * 1.5;
        P(Math.round(c + Math.sin(a) * (dialR - 1)), Math.round(dialY - Math.cos(a) * (dialR - 1)), k >= 7 ? "#c21a1a" : "#3a3a3a");
      }
      // the status light's dark socket
      R(c - 1, ledY - 1, 3, 3, "#121317");
      // vent grille under it, to the housing's bottom
      const vw = Math.max(4, colR[i] - colL[i] - 8);
      for (let y = ledY + 4; y < hsBot - 4; y += 2) R(c - Math.floor(vw / 2), y, vw, 1, "#22252b");
    }
  }

  function buildTank(i: number) {
    const c = tc[i],
      neckTop = half[0],
      neckBot = half[half.length - 1];
    // drop pipe from the header (through the pump housing, if there is one)
    for (const [y0, y1] of pipeRuns()) pipe(c, y0, y1);
    // a red valve wheel on the pipe between the housing and the tank
    if (hsBot > hsTop && capY - hsBot >= 8) {
      const vy = Math.round((hsBot + capY) / 2);
      R(c - 4, vy - 1, 9, 3, "#7a1f19");
      R(c - 4, vy - 1, 9, 1, "#d4463a");
      P(c, vy, "#2a2d33");
      P(c - 4, vy + 1, "#4a1410");
      P(c + 4, vy + 1, "#4a1410");
    }
    // the glass: the dim inside, a lit edge round it, then a dark outline
    for (let y = gTop - 2; y < gBot + 2; y++)
      for (let x = c - maxHalf - 3; x < c + maxHalf + 3; x++) {
        if (inside(c, x, y)) {
          const k = (y - gTop) / (gBot - gTop);
          P(x, y, x === c - half[y - gTop] || x === c + half[y - gTop] - 1 ? "#15262d" : k < 0.5 ? "#101c22" : "#0b151a");
          continue;
        }
        let ring = 9;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (inside(c, x + dx, y + dy)) ring = Math.min(ring, Math.max(Math.abs(dx), Math.abs(dy)));
        if (ring === 1) P(x, y, x < c ? "#7a929c" : "#4d616a");
        else if (ring === 2) P(x, y, "#101115");
      }
    // cap on the neck, with the nozzle poking into the glass
    const cw = 2 * neckTop + 8,
      cl = c - neckTop - 4;
    R(cl + 2, capY, cw - 4, 1, "#6d727c");
    R(cl, capY + 1, cw, 4, "#8a8f99");
    R(cl, capY + 1, cw, 1, "#b3b8c1");
    R(cl, capY + 4, cw, 1, "#3c4048");
    for (let x = cl + 2; x < cl + cw - 1; x += 4) P(x, capY + 2, "#4d515a");
    R(c - 2, gTop, 4, 2, "#4d525b");
    R(c - 1, gTop + 2, 2, 1, "#2a2d33");
    // base ring under the bottom neck, and feet
    const bw = 2 * neckBot + 8,
      bl = c - neckBot - 4;
    R(bl, gBot, bw, 1, "#3c4048");
    R(bl, gBot + 1, bw, 3, "#7d828c");
    R(bl, gBot + 1, bw, 1, "#a2a7b0");
    R(bl + 1, gBot + 4, 3, 1, "#2c2f35");
    R(bl + bw - 4, gBot + 4, 3, 1, "#2c2f35");
    // drain: out of the base, along to the gap between plates, down into the console
    const xg = colR[i] - 1;
    R(bl + bw, gBot + 2, xg - bl - bw + 1, 2, "#565b64");
    R(bl + bw, gBot + 2, xg - bl - bw + 1, 1, "#7d828c");
    R(xg - 1, gBot + 2, 2, consoleTop - gBot - 2, "#565b64");
    R(xg - 1, gBot + 4, 1, consoleTop - gBot - 4, "#7d828c");
    // drain valve wheel
    R(bl + bw, gBot + 1, 3, 4, "#9a2a22");
    P(bl + bw + 1, gBot + 2, "#d4463a");
  }

  function disc(x0: number, y0: number, r: number, hex: string) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r * 0.8) P(x0 + dx, y0 + dy, hex);
  }
  function cable(x0: number, y0: number, x1: number, y1: number, sag: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0) + sag) * 2 + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = Math.round(x0 + (x1 - x0) * t),
        y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
      P(x, y, "#3a3d45");
      P(x, y + 1, "#121317");
    }
  }
  /** A small panel plate with a top highlight, rivets in the corners. */
  function plate(x: number, y: number, w: number, h: number, face = "#2e3138") {
    R(x, y, w, h, "#16171b");
    R(x + 1, y + 1, w - 2, h - 2, face);
    R(x + 1, y + 1, w - 2, 1, "#6b707a");
    R(x + 1, y + h - 2, w - 2, 1, "#202227");
    for (const [px, py] of [
      [x + 2, y + 3],
      [x + w - 3, y + 3],
      [x + 2, y + h - 4],
      [x + w - 3, y + h - 4],
    ])
      P(px, py, "#5a5f68");
  }

  // The desk's clutter, each fitted into the free space beside the faders.
  // `y` is the desk line: things stand on it.
  const deskY = () => fBot + 6;

  /** Gauge (total fuel in the tanks), toggle switches, a fund meter, two knobs. */
  function sidePanel(x: number, w: number, rnd: () => number) {
    const top = fTop - 9,
      h = fBot + 8 - top;
    plate(x, top, w, h);
    // pressure gauge: its needle follows the fuel in all the tanks together
    const r = Math.min(6, Math.floor((w - 6) / 2)),
      gx = x + Math.floor(w / 2),
      gy = top + 3 + r;
    disc(gx, gy, r + 1, "#1a1b1f");
    disc(gx, gy, r, "#e9e4d6");
    for (let k = 0; k <= 6; k++) {
      const a = -Math.PI * 0.75 + (k / 6) * Math.PI * 1.5;
      P(Math.round(gx + Math.sin(a) * (r - 1)), Math.round(gy - Math.cos(a) * (r - 1)), k >= 5 ? "#c21a1a" : "#3a3a3a");
    }
    gauge = { x: gx, y: gy, r };
    // a row of toggle switches, a light under each
    let y = gy + r + 4;
    for (let sx = x + 3; sx < x + w - 3; sx += 4) {
      const up = rnd() < 0.6;
      R(sx - 1, y + 2, 3, 1, "#1c1c1c");
      R(sx, up ? y : y + 1, 1, 2, "#e4e4e4");
      P(sx, up ? y : y + 2, "#ffffff");
      leds.push({ x: sx, y: y + 4, c: rgb(up ? "#3dff7a" : "#ff3b30"), period: rnd() < 0.5 ? 0 : 500 + rnd() * 2000, phase: rnd() * 3000 });
    }
    // the fund meter: an amber bar of what's left to invest
    y += 8;
    if (y + 5 < top + h - 3) {
      R(x + 2, y, w - 4, 5, "#16171b");
      meter = { x: x + 3, y: y + 1, w: w - 6 };
      y += 8;
    }
    // two rotary knobs
    if (y + 5 < top + h - 2)
      for (const kx of [x + Math.floor(w / 3), x + Math.floor((2 * w) / 3)]) {
        disc(kx, y + 2, 2, "#121317");
        P(kx, y + 1, "#d8dbe0");
        P(kx, y, "#d8dbe0");
      }
  }

  /** A mug of coffee, steaming. */
  function mug(x: number) {
    const b = deskY(),
      top = b - 7;
    R(x, top, 6, 7, "#b3271f");
    R(x, top, 6, 1, "#e0594f");
    R(x + 1, top, 4, 1, "#3b2416"); // coffee
    R(x, top + 3, 6, 2, "#f0ece4"); // white band
    P(x + 2, top + 3, "#d6161c"); // a red dot: the JVA logo, more or less
    R(x + 6, top + 2, 2, 1, "#b3271f");
    R(x + 7, top + 2, 1, 3, "#b3271f");
    R(x + 6, top + 4, 2, 1, "#b3271f");
    R(x, b, 7, 1, "#1d1f24"); // shadow
    steam.push({ x: x + 2, y: top - 1 });
  }

  /** A stack of papers, the top one with lines of writing. */
  function papers(x: number) {
    const b = deskY();
    R(x + 1, b - 9, 11, 9, "#a9a497");
    R(x, b - 8, 11, 9, "#d8d4c8");
    for (let y = b - 6; y < b - 1; y += 2) R(x + 2, y, 4 + ((y * 7) % 5), 1, "#9a968c");
    P(x + 8, b - 7, "#c21a1a"); // a red tick
  }

  /** A little green screen with a trace that gets busy while fuel flows. */
  function screen(x: number) {
    const b = deskY(),
      top = b - 14;
    R(x, top, 18, 13, "#8f8570");
    R(x, top, 18, 1, "#b3a68a");
    R(x + 2, top + 2, 14, 9, "#071a0e");
    R(x + 6, b - 1, 6, 1, "#5d564a"); // stand
    screens.push({ x: x + 2, y: top + 2, w: 14, h: 9 });
  }

  /** A rubber duck, keeping an eye on things. */
  function duck(x: number) {
    const b = deskY();
    R(x + 1, b - 4, 6, 3, "#f2c230");
    R(x + 2, b - 7, 3, 3, "#f2c230");
    P(x + 3, b - 6, "#1a1a1a");
    R(x, b - 6, 2, 1, "#e0701f");
    R(x + 1, b - 1, 6, 1, "#c99a1e");
  }

  function buildConsole() {
    const rnd = seeded(11);
    leds = [];
    steam = [];
    screens = [];
    gauge = null;
    meter = null;
    // the desk: a thick lip along the top, rivets, a hazard stripe along the front
    R(0, consoleTop, W, H - consoleTop, "#3b3f47");
    R(0, consoleTop, W, 1, "#a2a7b0");
    R(0, consoleTop + 1, W, 1, "#7d828c");
    R(0, consoleTop + 2, W, 1, "#565b64");
    R(0, consoleTop + 3, W, 1, "#25282e");
    for (let x = (cx % 10) + 2; x < W; x += 10) P(x, consoleTop + 5, "#5a5f68");
    for (let x = 0; x < W; x++) R(x, fBot + 10, 1, 2, ((x >> 2) & 1) === 0 ? "#b8901f" : "#1b1b1d");
    // a vent grille either side, low on the front
    for (let y = fBot + 14; y < H; y += 2) {
      R(left0 + 2, y, Math.max(0, cx - 26 - left0 - 2), 1, "#2a2d33");
      R(cx + 26, y, Math.max(0, right0 - cx - 28), 1, "#2a2d33");
    }
    // a few loose cables hanging off the desk's ends: drawn first, so they
    // run behind the panels and the gauge instead of across them
    for (let i = 0; i < 2; i++) {
      const xa = left0 + 2 + Math.floor(rnd() * 10),
        xb = right0 - 2 - Math.floor(rnd() * 10);
      cable(xa, consoleTop + 4, xa + 4, H, 6 + rnd() * 6);
      cable(xb, consoleTop + 4, xb - 4, H, 6 + rnd() * 6);
    }
    // one panel holds the faders, side by side
    const pl = fx[0] - 9,
      pr = fx[N - 1] + 8;
    plate(pl, fTop - 10, pr - pl, fBot - fTop + 18, "#2e3138");
    for (let i = 0; i < N; i++) {
      const c = fx[i];
      // a recessed strip for each fader, the slot, scale ticks every 10%
      R(c - 6, fTop - 4, 12, fBot - fTop + 8, "#25282e");
      R(c - 1, fTop - 2, 2, fBot - fTop + 4, "#0b0c0e");
      R(c + 1, fTop - 2, 1, fBot - fTop + 4, "#2b2e34");
      for (let k = 0; k <= 10; k++) {
        const y = Math.round(fBot - ((fBot - fTop) * k) / 10);
        R(c - (k % 5 === 0 ? 5 : 4), y, k % 5 === 0 ? 3 : 2, 1, "#6b707a");
      }
    }
    // the red button beside them: a square of hazard stripes round a dark well
    const bs = 2 * BTN_R + 7,
      b0 = btnX - BTN_R - 3,
      by0 = btnY - BTN_R - 3;
    for (let y = by0; y < by0 + bs; y++)
      for (let x = b0; x < b0 + bs; x++) {
        const edge = x < b0 + 2 || x >= b0 + bs - 2 || y < by0 + 2 || y >= by0 + bs - 2;
        if (edge) P(x, y, (((x + y) >> 1) & 1) === 0 ? "#d6a521" : "#161618");
        else P(x, y, "#121317");
      }
    R(b0 - 1, by0 - 1, bs + 2, 1, "#0b0c0e");
    R(b0 - 1, by0 + bs, bs + 2, 1, "#0b0c0e");
    R(b0 - 1, by0, 1, bs, "#0b0c0e");
    R(b0 + bs, by0, 1, bs, "#0b0c0e");
    for (const [x, y] of [
      [b0 + 1, by0 + 1],
      [b0 + bs - 2, by0 + 1],
      [b0 + 1, by0 + bs - 2],
      [b0 + bs - 2, by0 + bs - 2],
    ])
      P(x, y, "#8b909a");

    // clutter: fill the free space left of the faders, then right of the button
    let lx = pl - 2;
    const putLeft = (w: number, draw: (x: number) => void) => {
      if (lx - w < left0 + 1) return;
      draw(lx - w);
      lx -= w + 2;
    };
    const side = Math.min(30, lx - left0 - 1);
    if (side >= 18) putLeft(side, (x) => sidePanel(x, side, rnd));
    putLeft(18, screen);
    putLeft(12, papers);
    putLeft(8, duck);
    let rx = b0 + bs + 3;
    const putRight = (w: number, draw: (x: number) => void) => {
      if (rx + w > right0 - 1) return;
      draw(rx);
      rx += w + 2;
    };
    putRight(8, mug);
    putRight(12, papers);
    putRight(18, screen);
  }

  /** The desk's moving and glowing bits. */
  function drawDesk(now: number) {
    for (const l of leds) {
      const on = l.period === 0 || (now + l.phase) % l.period < l.period * 0.55;
      E(l.x, l.y, on ? l.c : [38, 24, 26]);
    }
    if (gauge) {
      const total = clamp(tanks.reduce((s, t) => s + t.level, 0), 0, 1),
        a = -Math.PI * 0.75 + total * Math.PI * 1.5;
      for (let k = 0; k < gauge.r - 1; k++) Lp(Math.round(gauge.x + Math.sin(a) * k), Math.round(gauge.y - Math.cos(a) * k), [194, 26, 26], 0.6);
      Lp(gauge.x, gauge.y, [30, 30, 30], 0.6);
    }
    if (meter) {
      const left = clamp(1 - tanks.reduce((s, t) => s + t.target, 0), 0, 1),
        n = Math.round(meter.w * left);
      for (let x = 0; x < meter.w; x++)
        for (let y = 0; y < 3; y++) E(meter.x + x, meter.y + y, x < n ? ((x + y) % 3 === 0 ? [255, 190, 90] : [255, 157, 46]) : [42, 20, 0]);
    }
    for (const s of steam)
      for (let k = 0; k < 3; k++) {
        const ph = (now / 1100 + k / 3) % 1,
          x = s.x + Math.round(Math.sin(ph * 7 + k * 2) * 1.2) + (k % 2),
          y = Math.round(s.y - ph * 9);
        Eb(x, y, [230, 230, 235], 0.35 * (1 - ph));
      }
    const busy = tanks.some((t) => t.pour || t.drain);
    for (const sc of screens) {
      for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (y % 3 === 0 && x % 3 === 0) E(sc.x + x, sc.y + y, [10, 48, 24]);
      const amp = busy ? 3.5 : 1.2,
        mid = sc.y + Math.floor(sc.h / 2);
      for (let x = 0; x < sc.w; x++) {
        const y = mid + Math.round(Math.sin((x + now / (busy ? 45 : 120)) * 0.7) * amp);
        E(sc.x + x, clamp(y, sc.y, sc.y + sc.h - 1), [77, 255, 150]);
      }
    }
  }

  // ---------- light ----------
  function buildFalloff() {
    fall = tanks.map((_, i) => {
      const f = new Float32Array(W * H);
      const x0 = tc[i] - maxHalf,
        x1 = tc[i] + maxHalf - 1,
        y0 = gTop,
        y1 = gBot;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0,
            dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0,
            dd = Math.hypot(dx, dy * 1.15);
          f[y * W + x] = 0.95 * Math.exp(-dd / 9) + 0.42 * Math.exp(-dd / 36);
        }
      return f;
    });
    lamp = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        // a cold strip light under the header, and a little on the console top
        const a = Math.exp(-Math.max(0, y - headerY) / 26) * 0.32,
          b = y >= consoleTop ? 0.22 * Math.exp(-(y - consoleTop) / 30) : 0;
        lamp[y * W + x] = a + b + 0.06 * Math.exp(-Math.abs(x - cx) / 60);
      }
  }

  function intensity(t: Tank) {
    return t.locked ? 0.06 : 0.16 + 0.85 * shown(t.level);
  }

  function relight() {
    const n = W * H;
    const k = tanks.map(intensity);
    tanks.forEach((t, i) => (t.litAt = k[i]));
    for (let p = 0, j = 0, q = 0; p < n; p++, j += 3, q += 4) {
      let r = AMB[0] + lamp[p] * 0.85,
        g = AMB[1] + lamp[p] * 0.95,
        b = AMB[2] + lamp[p] * 1.15;
      for (let i = 0; i < N; i++) {
        const f = fall[i][p] * k[i];
        r += f * tanks[i].glow[0];
        g += f * tanks[i].glow[1];
        b += f * tanks[i].glow[2];
      }
      LR[p] = r;
      LG[p] = g;
      LB[p] = b;
      litBg[q] = bg[j] * r;
      litBg[q + 1] = bg[j + 1] * g;
      litBg[q + 2] = bg[j + 2] * b;
      litBg[q + 3] = 255;
    }
    lightDirty = false;
  }

  // ---------- pixels into this frame ----------
  function E(x: number, y: number, c: RGB) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const q = (y * W + x) * 4;
    d[q] = c[0];
    d[q + 1] = c[1];
    d[q + 2] = c[2];
  }
  function Eb(x: number, y: number, c: RGB, a: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const q = (y * W + x) * 4;
    d[q] += (c[0] - d[q]) * a;
    d[q + 1] += (c[1] - d[q + 1]) * a;
    d[q + 2] += (c[2] - d[q + 2]) * a;
  }
  /** A solid object in the room: its colour under the light where it stands. */
  function Lp(x: number, y: number, c: RGB, floor = 0) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const p = y * W + x,
      q = p * 4;
    d[q] = c[0] * Math.max(LR[p], floor);
    d[q + 1] = c[1] * Math.max(LG[p], floor);
    d[q + 2] = c[2] * Math.max(LB[p], floor);
  }

  // ---------- fuel ----------
  const span = () => gBot - gTop - 4; // nozzle tip to the bottom
  // How full a tank looks (2026-12-15): most people put ¥100k–¥300k in a
  // startup, 10–30% of the fund, which left the tanks mostly empty. A square
  // root fills them faster at first (10% looks a third full, 30% over half,
  // the whole fund still exactly full); the plates show the real amounts.
  const shown = (level: number) => Math.sqrt(clamp(level, 0, 1));
  const surfaceY = (t: Tank) => gBot - shown(t.level) * span();

  function resetTank(t: Tank) {
    t.h = new Float32Array(gw);
    t.v = new Float32Array(gw);
    t.ld = new Float32Array(gw);
    t.rd = new Float32Array(gw);
    t.bubbles = [];
    t.drops = [];
    t.sTop = t.sBot = 0;
    t.vortex = 0;
  }

  function stepTank(t: Tank) {
    const diff = t.target - t.level;
    t.pour = diff > 1e-4;
    t.drain = diff < -1e-4;
    // fills a little faster than it drains, so the whirlpool has time to show
    const rate = (t.drain ? Math.max(0.1, Math.abs(diff) * 1.3) : Math.max(0.14, Math.abs(diff) * 2)) / 60;
    const surf = surfaceY(t);
    const nozzle = gTop + 3,
      c0 = maxHalf - 1; // the stream's left column
    const h = t.h,
      v = t.v;

    // the stream: grows down from the nozzle while pouring, its tail falls after
    if (t.pour) {
      if (t.sTop >= t.sBot) t.sBot = nozzle;
      t.sTop = nozzle;
      t.sBot = Math.min(surf, t.sBot + STREAM_SPEED);
    } else if (t.sTop < t.sBot) {
      t.sTop += STREAM_SPEED;
      t.sBot = surf;
    }
    const hitting = t.sTop < t.sBot && t.sBot >= surf - 0.5;
    if (t.pour && hitting) t.level = Math.min(t.target, t.level + rate);
    if (hitting) {
      const push = 0.32 + rand() * 0.18;
      v[c0] += push;
      v[c0 + 1] += push;
      v[Math.max(0, c0 - 1 - Math.floor(rand() * 2))] += rand() * 0.18;
      v[Math.min(gw - 1, c0 + 2 + Math.floor(rand() * 2))] += rand() * 0.18;
      const depth = gBot - surf;
      if (depth > 3 && rand() < 0.55)
        t.bubbles.push({ x: c0 + 0.5 + (rand() - 0.5) * 5, y: surf + 2 + rand() * Math.min(14, depth - 2), vy: -(0.25 + rand() * 0.4), down: false, phase: 0 });
      if (rand() < 0.3) t.drops.push({ x: c0 + 0.5 + (rand() - 0.5), y: surf - 1, vx: (rand() - 0.5) * 1.6, vy: -(0.7 + rand() * 1.1) });
    }

    // fuel at rest still fizzes: now and then a bubble rises from the bottom
    if (!t.locked && t.level > 0.004 && gBot - surf > 6 && rand() < 0.045) {
      const w = half[half.length - 1 - Math.min(4, half.length - 1)] - 1;
      t.bubbles.push({ x: maxHalf - 0.5 + (rand() - 0.5) * 2 * w, y: gBot - 2 - rand() * 3, vy: -(0.12 + rand() * 0.2), down: false, phase: 0 });
    }

    // the drain: fuel runs out of the bottom and the surface pulls into a whirlpool
    if (t.drain) {
      t.level = Math.max(t.target, t.level - rate);
      t.vortex += (Math.min(4.5, 1.8 + Math.abs(diff) * 14) - t.vortex) * 0.1;
      t.flow += 1;
      const depth = gBot - surf;
      if (depth > 4 && rand() < 0.35) t.bubbles.push({ x: maxHalf - 0.5 + (rand() - 0.5) * 3, y: surf + 1.5, vy: 0.35 + rand() * 0.3, down: true, phase: rand() * 6 });
    } else t.vortex *= 0.82;
    if (t.level <= 0.002 && t.drain) t.vortex *= 0.5;
    // the whirlpool's thread: hangs from the dip while draining; once the drain
    // closes it sinks down into the plug, fading as it goes
    if (t.drain) {
      t.swirl = Math.min(1, t.swirl + 0.08);
      t.swirlTop = surf + t.vortex;
      t.swirlV = 0;
    } else if (t.swirl > 0) {
      // about a second to sink all the way to the plug, fading as it gets there
      if (!t.swirlV) {
        t.swirlFrom = t.swirlTop;
        t.swirlV = Math.max(0.5, (gBot - 1 - t.swirlTop) / 60);
      }
      t.flow += 1;
      t.swirlTop += t.swirlV;
      const left = (gBot - 1 - t.swirlTop) / Math.max(1, gBot - 1 - t.swirlFrom);
      t.swirl = left <= 0 ? 0 : Math.min(t.swirl, Math.sqrt(left));
    }
    if (t.vortex > 0.05) {
      const mid = maxHalf - 0.5,
        wd = Math.max(2.5, gw * 0.2);
      for (let c = 0; c < gw; c++) {
        const hv = t.vortex * Math.exp(-(((c - mid) / wd) ** 2));
        v[c] += (hv - h[c]) * 0.07;
      }
    }

    // the surface springs
    for (let c = 0; c < gw; c++) {
      v[c] += -K * h[c] - DAMP * v[c];
      h[c] += v[c];
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let c = 0; c < gw; c++) {
        if (c > 0) {
          t.ld[c] = SPREAD * (h[c] - h[c - 1]);
          v[c - 1] += t.ld[c];
        }
        if (c < gw - 1) {
          t.rd[c] = SPREAD * (h[c] - h[c + 1]);
          v[c + 1] += t.rd[c];
        }
      }
      for (let c = 0; c < gw; c++) {
        if (c > 0) h[c - 1] += t.ld[c];
        if (c < gw - 1) h[c + 1] += t.rd[c];
      }
    }
    for (let c = 0; c < gw; c++) h[c] = clamp(h[c], -6, 7);

    // bubbles rise and pop (or spin down the drain); splashes fall back in
    t.bubbles = t.bubbles.filter((b) => {
      b.y += b.vy;
      if (b.down) {
        b.phase += 0.45;
        b.x = maxHalf - 0.5 + Math.sin(b.phase) * Math.max(0.5, 3 - (b.y - surf) / 8);
        return b.y < gBot - 1;
      }
      b.x += (rand() - 0.5) * 0.3;
      const c = clamp(Math.round(b.x), 0, gw - 1);
      if (b.y <= surf + h[c] + 1) {
        v[c] += 0.12;
        return false;
      }
      return true;
    });
    t.drops = t.drops.filter((p) => {
      p.vy += 0.13;
      p.x += p.vx;
      p.y += p.vy;
      const row = clamp(Math.round(p.y) - gTop, 0, half.length - 1),
        lo = maxHalf - half[row],
        hi = maxHalf + half[row] - 1;
      if (p.x < lo || p.x > hi) {
        p.vx = -p.vx * 0.6;
        p.x = clamp(p.x, lo, hi);
      }
      const c = clamp(Math.round(p.x), 0, gw - 1);
      if (p.vy > 0 && p.y >= surf + h[c]) {
        v[c] += 0.15;
        return false;
      }
      return p.y < gBot;
    });

    // nothing flowing and nearly flat: make it exactly still
    let e = 0;
    for (let c = 0; c < gw; c++) e = Math.max(e, Math.abs(h[c]), Math.abs(v[c]) * 4);
    const still = !t.pour && !t.drain && t.sTop >= t.sBot && e < 0.06 && !t.bubbles.length && !t.drops.length && t.vortex < 0.05 && t.swirl <= 0;
    if (still) {
      h.fill(0);
      v.fill(0);
    }
  }

  function drawTank(i: number, t: Tank, now: number) {
    const c = tc[i],
      x0 = c - maxHalf;
    const surf = surfaceY(t);
    // The empty glass isn't just dark (2026-12-15): it holds a faint haze of
    // the startup's colour, thicker towards the bottom, with a slow shimmer,
    // so every tank shows its colour before anyone has put money in.
    if (!t.locked) {
      const breathe = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 1400 + i * 1.3);
      for (let y = gTop; y < Math.min(gBot, Math.ceil(surf) + 1); y++) {
        const k = (y - gTop) / (gBot - gTop),
          hw = half[y - gTop],
          a = 0.05 + 0.1 * k * k + 0.03 * breathe;
        for (let x = c - hw + 1; x < c + hw - 1; x++) Eb(x, y, t.color, a);
      }
      // and a thin film of fuel left in the bottom of an empty tank, glowing
      if (t.level <= 0.001 && !t.pour)
        for (let y = gBot - 2; y < gBot; y++) {
          const hw = half[y - gTop];
          for (let x = c - hw + 1; x < c + hw - 1; x++) Eb(x, y, y === gBot - 2 ? t.hi : t.color, 0.45 + 0.25 * breathe);
        }
    }
    // fuel, column by column: a bright meniscus, then darker with depth,
    // only where the glass is (its shoulders round off the corners)
    if (t.level > 0.001 || t.pour)
      for (let col = 0; col < gw; col++) {
        const x = x0 + col,
          top = Math.max(gTop + 3, Math.round(surf + t.h[col]));
        if (top >= gBot) continue;
        const depth = gBot - top;
        let first = true;
        for (let y = top; y < gBot; y++) {
          if (!inside(c, x, y)) continue;
          if (first) {
            E(x, y, t.hi);
            first = false;
            continue;
          }
          const k = ((y - top) / Math.max(depth, 30)) * 0.85;
          E(x, y, mix(t.color, t.deep, Math.min(1, k)));
          if (y === top + 1) Eb(x, y, t.hi, 0.35);
        }
      }
    // the whirlpool: a dark twisting thread from the dip in the surface down
    // to the plug, wide at the top and tight at the bottom; its top end fades
    if (t.swirl > 0.02) {
      const top = Math.max(Math.round(t.swirlTop), Math.ceil(surf)),
        full = Math.max(1, gBot - surf);
      for (let y = top; y < gBot; y++) {
        const k = clamp((gBot - y) / full, 0, 1),
          x = c - 0.5 + Math.sin(y * 0.7 - t.flow * 0.5) * (0.7 + 1.8 * k),
          a = 0.55 * t.swirl * Math.min(1, (y - top + 1) / 5);
        Eb(Math.round(x), y, t.deep, a);
      }
    }
    // the plug grate at the bottom
    for (let x = c - 3; x < c + 2; x++) if (inside(c, x, gBot - 1)) Eb(x, gBot - 1, [20, 22, 26], (x & 1) === 0 ? 0.7 : 0.3);
    for (const b of t.bubbles) {
      const x = x0 + Math.round(b.x),
        y = Math.round(b.y);
      if (y > surf - 1 && inside(c, x, y)) Eb(x, y, [255, 255, 255], b.down ? 0.4 : 0.55);
    }
    for (const p of t.drops) {
      const x = x0 + Math.round(p.x),
        y = Math.round(p.y);
      if (inside(c, x, y)) Eb(x, y, t.hi, 0.9);
    }
    // the stream: two pixels wide, a bright edge on the left
    if (t.sTop < t.sBot) {
      for (let y = Math.round(t.sTop); y < Math.round(t.sBot); y++) {
        E(c - 1, y, t.hi);
        E(c, y, t.color);
      }
    }
    // the sight glass in the drop pipe shows fuel coming down while pouring
    if (t.pour) for (const [y0, y1] of pipeRuns()) for (let y = y0; y < y1; y++) if ((y - Math.floor(now / 40)) % 3 !== 0) E(c, y, t.color);
    // the tank's dial on the pump housing: the needle follows the fuel, and
    // the light under it glows in the fuel's colour (blinks while it flows)
    if (hsBot > hsTop) {
      const a = -Math.PI * 0.75 + (t.locked ? 0 : shown(t.level)) * Math.PI * 1.5;
      for (let k = 0; k < dialR - 1; k++) Lp(Math.round(c + Math.sin(a) * k), Math.round(dialY - Math.cos(a) * k), [194, 26, 26], 0.6);
      Lp(c, dialY, [30, 30, 30], 0.6);
      const flowing = t.pour || t.drain,
        lit = t.locked ? Math.floor(now / 600) % 2 === 0 : flowing ? Math.floor(now / 150) % 2 === 0 : t.level > 0.001;
      const led: RGB = t.locked ? [255, 59, 48] : t.drain ? [255, 176, 0] : t.color;
      E(c, ledY, lit ? led : [40, 30, 32]);
      if (lit) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) Eb(c + dx, ledY + dy, led, 0.35);
    }
    // the drain carries fuel away while it's open
    if (t.drain) {
      const xg = colR[i] - 1,
        from = c + half[half.length - 1] + 7;
      let k = 0;
      const dash = (x: number, y: number) => {
        if ((k++ - t.flow) % 4 !== 0) E(x, y, t.color);
      };
      for (let x = from; x < xg; x++) dash(x, gBot + 3);
      for (let y = gBot + 3; y < consoleTop; y++) dash(xg - 1, y);
    }
    for (let y = gTop; y < gBot; y++) {
      const hw = half[y - gTop],
        l = c - hw,
        r = c + hw - 1;
      // glass sheen: a bright streak following the left curve, a soft one on the right
      Eb(l + 1, y, [230, 245, 255], 0.2);
      Eb(l + 2, y, [230, 245, 255], 0.08);
      Eb(r - 1, y, [230, 245, 255], 0.06);
      // after saving, a band of light sweeps up the glass
      if (sweepAt > 0 && now - sweepAt < 900) {
        const by = Math.round(gBot - ((now - sweepAt) / 900) * (gBot - gTop + 10));
        if (y >= by && y < by + 4) for (let x = l; x <= r; x++) Eb(x, y, [255, 255, 255], 0.35 - (y - by) * 0.07);
      }
    }
    // graduation marks on the front of the glass, over the fuel
    for (let k = 1; k < 10; k++) {
      const y = Math.round(gBot - (span() * k) / 10),
        r = c + half[y - gTop] - 2,
        len = k % 5 === 0 ? 4 : 2;
      for (let x = r - len; x < r; x++) Eb(x, y, [220, 235, 240], 0.28);
    }
    // cap lamp: green while pouring, amber while draining
    const lampC: RGB = sweepAt > 0 && now - sweepAt < 1500 ? [61, 255, 122] : t.pour ? [61, 255, 122] : t.drain ? [255, 176, 0] : t.locked ? [255, 59, 48] : [58, 40, 40];
    E(c + half[0] + 1, capY + 2, lampC);
    // a locked tank (your own startup): hazard tape across the glass
    if (t.locked)
      for (let y = gTop + 2; y < gBot - 2; y++) {
        const x = c - maxHalf + ((y - gTop) % (gw + 6)) - 3;
        for (let w = 0; w < 3; w++) if (inside(c, x + w, y) && ((y >> 2) & 1) === 0) Eb(x + w, y, [184, 144, 31], 0.55);
      }
  }

  // ---------- console ----------
  const knobY = (frac: number) => Math.round(fBot - frac * (fBot - fTop));

  function drawFader(i: number, t: Tank, now: number) {
    const c = fx[i];
    // a tab in the tank's colour at the top of each fader
    for (let x = c - 5; x < c + 2; x++) {
      E(x, fTop - 7, t.locked ? [60, 62, 68] : t.color);
      E(x, fTop - 6, t.locked ? [40, 42, 48] : t.deep);
    }
    // and a light: green while it pours, amber while it drains
    E(c + 3, fTop - 7, t.pour ? [61, 255, 122] : t.drain ? [255, 176, 0] : [40, 30, 32]);
    if (t.locked) {
      // a padlock on the slot
      const y = Math.round((fTop + fBot) / 2);
      for (const [dx, dy] of [
        [-2, -4],
        [-2, -3],
        [1, -4],
        [1, -3],
        [-1, -5],
        [0, -5],
      ])
        Lp(c + dx, y + dy, [200, 205, 215], 0.5);
      for (let yy = y - 2; yy < y + 3; yy++) for (let x = c - 3; x < c + 3; x++) Lp(x, yy, [201, 162, 39], 0.5);
      Lp(c - 1, y, [60, 40, 10], 0.5);
      return;
    }
    // LED segments beside the slot show the amount, in the fuel colour
    const ky = knobY(t.target);
    for (let y = fBot; y >= fTop; y--) {
      if ((fBot - y) % 2 === 1) continue;
      const lit = y >= ky;
      E(c + 3, y, lit ? (enabled ? t.color : mix(t.color, [20, 20, 24], 0.6)) : [30, 32, 38]);
      E(c + 4, y, lit ? (enabled ? t.hi : mix(t.hi, [20, 20, 24], 0.6)) : [24, 26, 30]);
    }
    // the most this fader can reach right now (the rest of the fund)
    if (enabled && t.limit < 0.999) {
      const ly = knobY(t.limit);
      for (let x = c - 4; x < c + 4; x++) E(x, ly - 1, [255, 59, 48]);
    }
    // the knob
    const k0 = c - 5,
      steel: RGB = [155, 160, 169];
    for (let x = k0; x < k0 + 10; x++) {
      Lp(x, ky - 3, [16, 17, 20], 0.3);
      Lp(x, ky - 2, [213, 217, 224], 0.45);
      Lp(x, ky - 1, steel, 0.45);
      E(x, ky, x === k0 || x === k0 + 9 ? t.deep : enabled ? t.color : mix(t.color, [40, 40, 44], 0.6));
      Lp(x, ky + 1, steel, 0.45);
      Lp(x, ky + 2, [74, 78, 86], 0.45);
      Lp(x, ky + 3, [16, 17, 20], 0.3);
    }
    if (active === i && Math.floor(now / 300) % 2 === 0) for (let x = k0 + 1; x < k0 + 9; x++) Eb(x, ky, [255, 255, 255], 0.35);
  }

  /** Is his hand on the button right now? */
  let pressed = false;

  function drawButton(now: number) {
    // ready: it glows and pulses; otherwise a dull, unlit red
    const pulse = ready ? 0.5 + 0.5 * Math.sin(now / 260) : 0;
    if (ready)
      for (let y = btnY - BTN_R - 6; y <= btnY + BTN_R + 6; y++)
        for (let x = btnX - BTN_R - 6; x <= btnX + BTN_R + 6; x++) {
          const dd = Math.hypot(x - btnX, y - btnY);
          if (dd > BTN_R + 1 && dd < BTN_R + 6) Eb(x, y, [255, 40, 40], (0.1 + 0.14 * pulse) * (1 - (dd - BTN_R - 1) / 5));
        }
    const dy = pressed ? 1 : 0,
      r = BTN_R;
    // the dome: a darker skirt first, then the cap, then the shine
    for (let y = -r; y <= r + 1; y++)
      for (let x = -r; x <= r; x++) {
        const inCap = x * x + y * y <= r * r + r * 0.8;
        const inSkirt = x * x + (y - 1) * (y - 1) <= r * r + r * 0.8;
        if (!inCap && !inSkirt) continue;
        const px = btnX + x,
          py = btnY + y + dy;
        let col: RGB;
        if (!inCap) col = ready ? [120, 8, 12] : [70, 14, 16];
        else {
          const shade = (x + y) / (2 * r); // light from the top left
          col = ready ? mix([255, 52, 52], [150, 10, 16], clamp(shade * 0.8 + 0.3, 0, 1)) : mix([140, 30, 30], [70, 14, 16], clamp(shade * 0.8 + 0.3, 0, 1));
          if (ready && pulse > 0.6 && x * x + y * y < (r - 2) * (r - 2)) col = mix(col, [255, 120, 110], (pulse - 0.6) * 0.8);
        }
        if (ready) E(px, py, col);
        else Lp(px, py, col, 0.55);
      }
    // shine, top left
    for (const [sx, sy, c] of [
      [-5, -4, [255, 220, 215]],
      [-4, -5, [255, 200, 195]],
      [-6, -3, [255, 180, 175]],
      [-3, -6, [255, 180, 175]],
    ] as [number, number, RGB][])
      E(btnX + sx, btnY + sy + dy, ready ? c : mix(c, [60, 20, 20], 0.55));
  }

  // ---------- the astronaut, from behind ----------
  const hands = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  let bx = 0;
  // How far he has risen out of his seat to reach a high fader (art px).
  let lift = 0;
  // An arm's natural reach, shoulder to glove (art px), and the most he rises.
  const REACH = 24,
    MAX_LIFT = 36;

  const rest = (up = 0) => [
    { x: cx - 13, y: sY - 1 - up },
    { x: cx + 13, y: sY - 1 - up },
  ];
  function resetPilot() {
    bx = cx;
    lift = 0;
    [hands[0], hands[1]] = rest();
  }

  function updatePilot(now: number, dt: number) {
    let targetBx = cx;
    let targetLift = 0;
    let reachGoal: { s: number; x: number; y: number } | null = null;
    const slapping = now - pressAt < 650;
    if (slapping) {
      // up to the button, a slap, and back
      reachGoal = { s: 1, x: btnX, y: btnY - 3 };
      targetBx = cx + 2;
    } else if (active !== null && tanks[active] && !tanks[active].locked) {
      const kx = fx[active] - 0.5,
        ky = knobY(tanks[active].target);
      reachGoal = { s: active < N / 2 ? 0 : 1, x: kx, y: ky + 2 };
      targetBx = cx + clamp((kx - cx) * 0.1, -2, 2);
    }
    // A knob further than an arm's length (2026-12-15): instead of his arm
    // stretching like rubber, he rises out of his seat towards it.
    if (reachGoal) {
      const shx = targetBx + (reachGoal.s === 0 ? -14 : 14),
        dx = reachGoal.x - shx,
        dy = sY + 1 - reachGoal.y,
        upright = Math.sqrt(Math.max(0, REACH * REACH - dx * dx));
      targetLift = clamp(dy - upright, 0, MAX_LIFT);
    }
    bx += (targetBx - bx) * (1 - Math.exp(-dt / 180));
    lift += (targetLift - lift) * (1 - Math.exp(-dt / (reduceMotion ? 1 : 90)));
    const goal = rest(lift);
    if (reachGoal) {
      // the glove goes no further than his arm reaches from where he is now
      const shx = bx + (reachGoal.s === 0 ? -14 : 14),
        shy = sY + 1 - lift,
        dx = reachGoal.x - shx,
        dy = reachGoal.y - shy,
        dist = Math.hypot(dx, dy),
        k = dist > REACH + 2 ? (REACH + 2) / dist : 1;
      goal[reachGoal.s] = { x: shx + dx * k, y: shy + dy * k };
    }
    const k = 1 - Math.exp(-dt / (slapping ? 40 : 70));
    for (const s of [0, 1]) {
      hands[s].x += (goal[s].x - hands[s].x) * k;
      hands[s].y += (goal[s].y - hands[s].y) * k;
    }
    pressed = slapping && Math.hypot(hands[1].x - btnX, hands[1].y - (btnY - 3)) < 2.5;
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

  function drawPilot(now: number) {
    const top = Math.max(0, Math.min(fTop, btnY, sY - 17 - Math.ceil(lift)) - 12);
    mask.fill(0, top * W);
    const breath = !reduceMotion && Math.sin(now / 560) > 0.3 ? 1 : 0;
    const x = Math.round(bx),
      ty = sY - 2 + breath - Math.round(lift), // top of the torso (higher while he rises to reach)
      hy = ty - 13; // top of the head
    // arms first: the torso hides where they pass behind it
    for (const s of [-1, 1]) {
      const h = hands[s < 0 ? 0 : 1],
        hx = Math.round(h.x),
        hyr = Math.round(h.y),
        shx = x + s * 14,
        shy = ty + 3,
        // the elbow bends out and down, less as the arm stretches
        reach = Math.hypot(hx - shx, hyr - shy),
        bend = Math.max(2, 9 - reach / 6),
        ex = Math.round((shx + hx) / 2 + s * bend),
        ey = Math.round((shy + hyr) / 2 + bend * 0.6);
      limb(ex, ey, hx, hyr + 2, 5, 2);
      limb(shx, shy, ex, ey, 6, 2);
      M(hx - 2, hyr, 4, 3, 8);
    }
    // The torso keeps its length (2026-12-15): standing up to reach a high
    // fader lifts it and shows his belt and legs, instead of stretching him.
    // Seated, the waist is down behind the bottom bar.
    const prof = [10, 14, 16, 17, 18, 18, 18],
      TORSO = 34,
      waist = ty + TORSO;
    for (let r = 0; ty + r < Math.min(H, waist); r++) {
      const hw = r >= TORSO - 3 ? 16 : prof[Math.min(r, prof.length - 1)];
      M(x - hw, ty + r, hw * 2 + 1, 1, 1);
    }
    if (waist < H) {
      M(x - 15, waist, 31, 2, 5); // belt
      M(x - 1, waist, 3, 2, 7); // buckle
      for (let y = waist + 2; y < H; y++) {
        const r = y - waist - 2,
          gap = r < 3 ? 0 : 2; // the legs part just under the hips
        M(x - 14, y, 14 - gap, 1, 1);
        M(x + 1 + gap, y, 14 - gap, 1, 1);
      }
    }
    // gloves up on the console go in front of everything
    for (const s of [0, 1]) {
      const h = hands[s];
      if (h.y < ty) M(Math.round(h.x) - 2, Math.round(h.y), 4, 3, 8);
    }
    M(x - 14, ty + 3, 4, 3, 7); // JVA patch on the shoulder
    M(x - 5, hy + 11, 11, 3, 4); // neck
    M(x - 8, ty - 2, 17, 1, 5); // suit neck ring
    M(x - 9, ty - 1, 19, 1, 5);
    const hp = [4, 6, 7, 7, 8, 8, 8, 8, 8, 8, 7, 7];
    hp.forEach((hw, r) => M(x - hw, hy - 1 + r, hw * 2 + 1, 1, 3));
    M(x - 5, hy + 11, 11, 1, 4); // nape
    M(x - 9, hy + 4, 1, 3, 4); // ears
    M(x + 9, hy + 4, 1, 3, 4);
    // the slapping glove stays on top of the button
    if (pressed) M(Math.round(hands[1].x) - 2, Math.round(hands[1].y), 4, 3, 8);
    for (let y = Math.max(1, top); y < H; y++)
      for (let xx = 1; xx < W - 1; xx++) {
        const i = y * W + xx,
          id = mask[i];
        if (!id) continue;
        const rim =
          mask[i - W] === 0 ||
          mask[i - W - 1] === 0 ||
          mask[i - W + 1] === 0 ||
          (SIDE_RIM.has(id) && (mask[i - 1] === 0 || mask[i + 1] === 0));
        const mid = !rim && SIDE_RIM.has(id) && y > 1 && mask[i - 2 * W] === 0;
        let c = rim ? MAT[id][1] : mid ? MID[id] : MAT[id][0];
        if (id === 3 && !rim && (xx * 3 + y * 5) % 7 === 0) c = "#1d1e24"; // hair strands
        const col = rgb(c),
          q = i * 4,
          // rims catch the tanks' coloured light; the rest is in his own shadow
          f = rim ? 1.25 : 1;
        d[q] = col[0] * Math.max(LR[i] * f, PILOT_LIGHT);
        d[q + 1] = col[1] * Math.max(LG[i] * f, PILOT_LIGHT);
        d[q + 2] = col[2] * Math.max(LB[i] * f, PILOT_LIGHT);
      }
  }

  // ---------- frame ----------
  function render(now: number) {
    if (!img) return;
    if (lightDirty || tanks.some((t) => Math.abs(intensity(t) - t.litAt) > 0.02)) relight();
    d.set(litBg);
    tanks.forEach((t, i) => drawTank(i, t, now));
    drawDesk(now);
    tanks.forEach((t, i) => drawFader(i, t, now));
    drawButton(now);
    drawPilot(now);
    ctx!.putImageData(img, 0, 0);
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

    hudRows = Math.ceil(hud.offsetHeight / PX);
    const barTop = rows - Math.ceil(bar.offsetHeight / PX);
    sY = barTop - 9; // his shoulders and upper back show above the bar
    const faderBottom = sY - 19; // the faders sit just above his head
    headerY = hudRows + 1;
    const gTop0 = headerY + 12; // the highest the glass may start
    // under the glass: base 5, gap 1, plate, gap 3, console edge, panel top
    const avail = faderBottom - gTop0 - (5 + 1 + PLATE + 3 + 11);
    // the red button needs ~26 rows beside the faders; past ~42 the reach gets silly
    const F = clamp(Math.round(avail * 0.33), 26, 42);
    gBot = gTop0 + Math.max(24, avail - F);
    plateY = gBot + 6;
    consoleTop = plateY + PLATE + 3;
    fTop = consoleTop + 11;
    fBot = Math.max(fTop + 26, faderBottom);

    const CW = Math.min(cols - 4, MAX_CONTENT_W),
      x0 = Math.floor((cols - CW) / 2),
      colW = CW / N;
    cx = x0 + Math.floor(CW / 2);
    left0 = x0;
    right0 = x0 + CW;
    // The glass (2026-12-15): a round-bellied bulb, as wide as the column
    // allows (its 2 px rim and a hair of wall between neighbours), with narrow
    // necks at the cap and the base. It is never more than about 4x as tall as
    // it is wide, so on a phone it isn't a long thin tube: the tank stands on
    // its base and the drop pipe from the header gets longer instead.
    const belly = clamp(Math.floor(colW / 2) - 3, 7, 18),
      neck = Math.max(3, Math.round(belly * 0.45)),
      gh = Math.min(gBot - gTop0, Math.max(30, Math.round(belly * 2 * 3.5)));
    gTop = gBot - gh;
    capY = gTop - 5;
    // the side curves all the way from neck to neck, widest in the middle,
    // like a barrel (an exponent under 1 keeps the belly full)
    half = [];
    for (let r = 0; r < gh; r++) {
      const round = Math.sin((Math.PI * (r + 0.5)) / gh) ** 0.45;
      half.push(Math.max(3, Math.round(neck + (belly - neck) * round)));
    }
    maxHalf = Math.max(...half);
    gw = 2 * maxHalf;
    // the tanks stand close together, the group centred
    const spacing = Math.min(colW, gw + 9),
      g0 = cx - (spacing * N) / 2;
    colL = [];
    colR = [];
    tc = [];
    fx = [];
    // the faders and the red button right of them must stay inside the
    // content: with five tanks on a narrow phone they stand a little closer
    const gap = clamp(Math.floor(((CW / 2 - 32) * 2) / Math.max(1, N - 1)), 12, FADER_GAP);
    for (let i = 0; i < N; i++) {
      colL.push(Math.round(g0 + spacing * i));
      colR.push(Math.round(g0 + spacing * (i + 1)));
      tc.push(Math.round(g0 + spacing * (i + 0.5)));
      // the faders side by side, centred over his head
      fx.push(cx + Math.round(gap * (i - (N - 1) / 2)) + 1);
    }
    // the pump housing fills the wall between the header and the tank caps
    // (a short pipe above it, a pipe with a valve wheel below it)
    const zTop = headerY + 4,
      zH = capY - zTop;
    if (zH >= 40) {
      hsTop = zTop + clamp(Math.round(zH * 0.1), 3, 8);
      hsBot = capY - clamp(Math.round(zH * 0.2), 9, 16);
      dialR = clamp(Math.min(belly - 1, Math.floor((hsBot - hsTop - 18) / 2)), 4, 10);
      dialY = hsTop + 9 + dialR;
      ledY = dialY + dialR + 5;
    } else hsTop = hsBot = 0;

    // the red button beside them, its bottom on the panel's bottom
    btnX = fx[N - 1] + 8 + 2 + BTN_R + 3;
    btnY = fBot + 6 - BTN_R - 3;

    bg = new Uint8ClampedArray(W * H * 3);
    litBg = new Uint8ClampedArray(W * H * 4);
    LR = new Float32Array(W * H);
    LG = new Float32Array(W * H);
    LB = new Float32Array(W * H);
    mask = new Uint8Array(W * H);
    img = ctx!.createImageData(W, H);
    d = img.data;
    buildRoom();
    buildFalloff();
    lightDirty = true;
    tanks.forEach(resetTank);
    resetPilot();

    const box = (x: number, y: number, w: number, h: number): Box => ({ left: x * PX, top: y * PX, width: w * PX, height: h * PX });
    onLayout({
      tanks: tc.map((_, i) => box(colL[i] + 1, capY, colR[i] - colL[i] - 2, plateY + PLATE - capY)),
      plates: tc.map((_, i) => box(colL[i] + 1, plateY, colR[i] - colL[i] - 2, PLATE)),
      faders: fx.map((c) => box(c - 7, fTop - 8, 14, fBot - fTop + 14)),
      faderTop: fTop * PX + PX / 2,
      faderBottom: fBot * PX + PX / 2,
      button: box(btnX - BTN_R - 3, btnY - BTN_R - 3, 2 * BTN_R + 7, 2 * BTN_R + 7),
      content: { left: x0 * PX, width: CW * PX },
    });
  }

  let raf = 0,
    last = 0,
    acc = 0;
  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return;
    const dt = Math.min(100, now - last);
    last = now;
    if (reduceMotion) {
      for (const t of tanks) {
        t.level = t.target;
        t.pour = t.drain = false;
      }
    } else {
      acc = Math.min(acc + dt, 100);
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        for (const t of tanks) stepTank(t);
      }
    }
    updatePilot(now, dt);
    render(now);
  }

  layout();
  const ro = new ResizeObserver(() => layout());
  ro.observe(room);
  ro.observe(hud);
  ro.observe(bar);
  raf = requestAnimationFrame(tick);

  let first = true;
  return {
    setTargets(fr) {
      fr.forEach((f, i) => {
        if (!tanks[i]) return;
        tanks[i].target = clamp(f, 0, 1);
        // the first numbers are what's already saved: start full, don't pour
        if (first) tanks[i].level = tanks[i].target;
      });
      first = false;
    },
    setLimits(fr) {
      fr.forEach((f, i) => tanks[i] && (tanks[i].limit = clamp(f, 0, 1)));
    },
    setEnabled(on) {
      enabled = on;
    },
    setReady(on) {
      ready = on;
    },
    setActive(i) {
      active = i;
    },
    press() {
      pressAt = performance.now();
    },
    celebrate() {
      sweepAt = performance.now();
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
