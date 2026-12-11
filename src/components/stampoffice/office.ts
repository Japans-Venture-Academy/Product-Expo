// Deal Screening (/guess) is the rocket's stamp office. On the wall, one
// stamp card; under it, the big scanner screen; on the floor, a conveyor belt
// with four crates, one per startup, and the astronaut: an inspector who
// checks each startup before it is cleared for launch. He walks to a crate,
// lifts it onto the scan bed under the screen, drops a slip into it once both
// of its answers are in (what it does, and its number) and, once every crate
// is filed, flies up on his jetpack and slams the Screener stamp onto the card.
//
// Two canvases: `back` holds the room (drawn once per size, lit by the
// screen) under the page's DOM (card, screen, plates); `front` sits above the
// DOM, never takes taps, and holds everything that moves: the astronaut, the
// crates, the belt in front of him, slips, the stamp and the warning light.
// The page (React) owns the quiz; this file only animates what it is told.

import { MAT, rgb, seeded, type RGB } from "@/components/cockpit/pixel";

/** CSS pixels per art pixel (same as the cockpit and the fuel bay). */
export const PX = 3;
const FPS = 30;
const MAX_CONTENT_W = 140; // art px; wider windows show more wall
const CARD_H = 24; // the stamp card on the wall (the card itself is DOM)
const BEACON_W = 22; // wall to the right of the card, for the warning light
const PLATE = 12; // name plate rows under each crate (DOM)
const CRATE_W = 14;
const CRATE_H = 11;
const BED_HALF = 9; // the scan bed, each side of its centre
const REST = 14; // he waits this far from the bed's centre
const PICK = 8; // ...and stands this far from a crate to lift it
const WALK = 72; // art px per second
const HANDLE_MS = 280; // lifting or setting down a crate
const SLIP_MS = 1100;
// the stamp: take it out, fly up, raise, slam, hold, fly down
const ST = { out: 200, up: 1000, raise: 1150, slam: 1270, hold: 1650, end: 2450 };

const AMB: RGB = [0.13, 0.14, 0.19];
/** The astronaut and the crates never go fully dark. */
const FLOOR_LIGHT = 0.5;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
function mix(a: RGB, b: RGB, k: number): RGB {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** After the answers are out: green for both right, yellow-green for one of two, grey for none. */
export type CrateMark = "none" | "correct" | "half" | "missed";

type Box = { left: number; top: number; width: number; height: number };
/** Where the DOM parts go, in CSS px from the room's top left. */
export type OfficeGeometry = {
  card: Box;
  /** The empty stamp slot on the card (where the stamp lands). */
  slot: Box;
  /** Inside the scanner's frame: the page's screen. */
  screen: Box;
  /** Each crate with its plate: one tap area. */
  crates: Box[];
  plates: Box[];
  /** The warning light's centre (the red wash spreads from here). */
  beacon: { x: number; y: number };
  content: { left: number; width: number };
};

export type Office = {
  /** Walk over and lift this crate onto the scanner (the first call places it at once). */
  select(index: number): void;
  /** Crates that already hold a slip (saved picks), without animation. */
  setFiled(filed: boolean[]): void;
  /** A pick was saved: he drops a slip into that crate. */
  file(index: number): void;
  setMarks(marks: CrateMark[]): void;
  /** The red warning light (a recall round is open). */
  setAlarm(on: boolean): void;
  /** Fly up and slam the stamp onto the card; `onImpact` fires as it lands. */
  stamp(onImpact: () => void): void;
  stop(): void;
};

export type OfficeOptions = {
  room: HTMLElement;
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  /** Measured to leave room above (HUD) and below (bottom bar). */
  hud: HTMLElement;
  bar: HTMLElement;
  /** One colour per crate (the startup's). */
  colors: string[];
  reduceMotion: boolean;
  onLayout(geometry: OfficeGeometry): void;
  /** The crate now sitting on the scanner (null while it is empty). The screen shows a crate only once it is there. */
  onBed(index: number | null): void;
};

type Act =
  | { k: "walk"; x: number }
  | { k: "pickBelt" | "putBelt"; i: number; t0: number; done: boolean }
  | { k: "pickBed" | "putBed"; i: number; t0: number; done: boolean }
  | { k: "slip"; i: number; t0: number }
  | {
      k: "stamp";
      t0: number;
      from: { x: number; y: number };
      f: number;
      hit: boolean;
      onImpact: () => void;
    };

type Dust = { x: number; y: number; vx: number; vy: number; born: number; c: RGB };

// Astronaut materials beyond the shared ones: [in shadow, lit].
const MATS: Record<number, readonly [string, string]> = {
  ...MAT,
  9: ["#121317", "#5a5e68"], // boots, jet nozzle
  10: ["#2a2d34", "#9aa0aa"], // jetpack
  11: ["#232836", "#7d8598"], // far leg and arm (in his own shadow)
  13: ["#0b0b0d", "#0b0b0d"], // eye
};
const MIDS: Record<number, string> = {};
for (const [id, [a, b]] of Object.entries(MATS)) {
  const x = rgb(a),
    y = rgb(b);
  MIDS[Number(id)] =
    "#" +
    x
      .map((v, i) =>
        Math.round((v + y[i]) / 2)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
}

// His head in profile, facing right: h hair, s skin, e eye. Column 4 is his centre.
const HEAD = [
  "..hhhhh...",
  ".hhhhhhh..",
  "hhhhhhhhh.",
  "hhhhhhhhs.",
  "hhhsssses.",
  "hhhssssss.",
  ".hhsssssss",
  "..hssssss.",
  "...sssss..",
];

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
const SLIP: RGB = rgb("#e9eef9");
const SLIP_LINE: RGB = rgb("#9aa3b5");
const LAMP: Record<CrateMark | "filed" | "off", RGB> = {
  none: rgb("#2a2d33"),
  off: rgb("#2a2d33"),
  filed: rgb("#ffb020"),
  correct: rgb("#3dff7a"),
  half: rgb("#c6f24a"),
  missed: rgb("#6b707a"),
};

export function startOffice({
  room,
  back,
  front,
  hud,
  bar,
  colors,
  reduceMotion,
  onLayout,
  onBed,
}: OfficeOptions): Office {
  const bctx = back.getContext("2d");
  const fctx = front.getContext("2d");
  // no canvas: nothing to animate, so a picked crate is on the scanner at once
  const noop: Office = {
    select: (i) => onBed(i),
    setFiled() {},
    file() {},
    setMarks() {},
    setAlarm() {},
    stamp: (cb) => cb(),
    stop() {},
  };
  if (!bctx || !fctx) return noop;

  const N = colors.length;
  const tones = colors.map((hex) => {
    const c = rgb(hex);
    return { c, hi: mix(c, WHITE, 0.45), deep: mix(c, BLACK, 0.45) };
  });

  // ---------- geometry (art px) ----------
  let W = 0,
    H = 0,
    x0 = 0, // the content's left edge
    CW = 0, // content width
    cx = 0,
    hudRows = 0,
    cardX = 0,
    cardY = 0,
    cardW = 0,
    scrTop = 0, // the scanner's frame, outside edge
    scrBot = 0,
    bedX = 0,
    bedY = 0, // top of the scan bed: a crate on it stands here
    fy = 0, // his feet (the row under them)
    beltY = 0, // top of the belt: crates stand here
    plateY = 0,
    wallBase = 0,
    printX = 0, // the slip printer's slot, in the frame's bottom edge
    beaconX = 0,
    beaconY = 0,
    slotCX = 0,
    slotCY = 0;
  let sx: number[] = []; // each crate's centre on the belt

  let L = { r: new Float32Array(0), g: new Float32Array(0), b: new Float32Array(0) };
  let img: ImageData | null = null;
  let d = new Uint8ClampedArray(0);
  let mask = new Uint8Array(0);

  // ---------- what's where ----------
  const onBelt = colors.map(() => true);
  let bedCrate: number | null = null;
  function setBed(i: number | null) {
    if (i === bedCrate) return;
    bedCrate = i;
    onBed(i);
  }
  let carry: number | null = null;
  let wanted: number | null = null;
  const filedShown = colors.map(() => false);
  const slipPending = new Set<number>();
  let marks: CrateMark[] = colors.map(() => "none");
  let alarm = false;
  let stampReq: (() => void) | null = null;
  let placed = false;

  // the astronaut
  let ax = 0,
    feet = 0, // his feet now: fy, or higher while flying
    face = -1,
    walked = 0, // distance walked, for the leg cycle
    act: Act | null = null,
    stampHeld = false;
  let dust: Dust[] = [];

  // ---------- the room (back canvas) ----------
  let bg = new Uint8ClampedArray(0);
  const glow: { x: number; y: number; c: RGB }[] = []; // lights drawn unlit, after the shading
  function R(x: number, y: number, w: number, h: number, hex: string) {
    const c = rgb(hex);
    const xa = Math.max(0, x),
      ya = Math.max(0, y),
      xb = Math.min(W, x + w),
      yb = Math.min(H, y + h);
    for (let yy = ya; yy < yb; yy++)
      for (let xx = xa; xx < xb; xx++) {
        const i = (yy * W + xx) * 3;
        bg[i] = c[0];
        bg[i + 1] = c[1];
        bg[i + 2] = c[2];
      }
  }
  const P = (x: number, y: number, hex: string) => R(x, y, 1, 1, hex);
  const G = (x: number, y: number, w: number, h: number, hex: string) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) glow.push({ x: xx, y: yy, c: rgb(hex) });
  };

  function buildRoom() {
    const rnd = seeded(11);
    glow.length = 0;
    // wall: riveted steel plates, like the fuel bay
    R(0, 0, W, H, "#262930");
    for (let x = (cx % 18) - 18; x < W; x += 18) R(x, 0, 1, wallBase, "#1c1e23");
    for (let y = hudRows + 12; y < wallBase; y += 24) R(0, y, W, 1, "#1c1e23");
    for (let x = (cx % 18) - 18; x < W; x += 18)
      for (let y = hudRows + 12; y < wallBase; y += 24) {
        P(x - 2, y - 2, "#4a4e57");
        P(x + 2, y - 2, "#4a4e57");
        P(x - 2, y + 2, "#3a3e46");
        P(x + 2, y + 2, "#3a3e46");
      }
    R(0, 0, W, hudRows, "#141519"); // ceiling behind the HUD
    // a pipe along the wall behind the floor, with clamps
    const py = bedY + 5;
    R(0, py, W, 3, "#4d525b");
    R(0, py, W, 1, "#7d828c");
    R(0, py + 2, W, 1, "#2c2f35");
    for (let x = 3 + Math.floor(rnd() * 6); x < W; x += 16 + Math.floor(rnd() * 8))
      R(x, py - 1, 2, 5, "#3a3e46");

    // the card's mount: a dark recess with a bolt in each corner
    R(cardX - 1, cardY - 1, cardW + 2, CARD_H + 2, "#0f1013");
    for (const [bx, by] of [
      [cardX - 1, cardY - 1],
      [cardX + cardW, cardY - 1],
      [cardX - 1, cardY + CARD_H],
      [cardX + cardW, cardY + CARD_H],
    ])
      P(bx, by, "#7d828c");
    // the warning light's bracket, right of the card
    R(beaconX - 5, beaconY + 3, 11, 2, "#4d525b");
    R(beaconX - 5, beaconY + 3, 11, 1, "#7d828c");
    R(beaconX - 1, beaconY + 5, 3, CARD_H / 2 - 3, "#3a3e46");

    // the scanner: a thick steel frame round the screen, rivets in the corners
    const fl = x0,
      fw = CW,
      ft = scrTop,
      fh = scrBot - scrTop;
    R(fl - 1, ft - 1, fw + 2, fh + 2, "#0d0e11");
    R(fl, ft, fw, fh, "#3a3e46");
    R(fl, ft, fw, 1, "#7d828c");
    R(fl, ft + fh - 1, fw, 1, "#202227");
    R(fl, ft, 1, fh, "#5d626b");
    R(fl + fw - 1, ft, 1, fh, "#2a2d33");
    R(fl + 3, ft + 3, fw - 6, fh - 6, "#050608"); // under the DOM screen
    for (const [rx, ry] of [
      [fl + 1, ft + 1],
      [fl + fw - 2, ft + 1],
      [fl + 1, ft + fh - 2],
      [fl + fw - 2, ft + fh - 2],
    ])
      P(rx, ry, "#9aa0aa");
    // the slip printer's slot and the scan emitter in the bottom edge
    R(printX - 3, scrBot - 2, 7, 1, "#050506");
    R(printX - 3, scrBot - 1, 7, 1, "#8a8f99");
    G(bedX - 5, scrBot - 1, 10, 1, "#7fe9ff");

    // the scan bed: a plate on a pedestal against the wall
    R(bedX - BED_HALF, bedY, 2 * BED_HALF, 3, "#5d626b");
    R(bedX - BED_HALF, bedY, 2 * BED_HALF, 1, "#a2a7b0");
    G(bedX - BED_HALF + 2, bedY + 1, 2 * BED_HALF - 4, 1, "#3fd6ff");
    R(bedX - BED_HALF + 2, bedY + 3, 2 * BED_HALF - 4, wallBase - bedY - 1, "#2e3138");
    R(bedX - BED_HALF + 2, bedY + 3, 1, wallBase - bedY - 1, "#4a4e57");
    for (let y = bedY + 6; y < wallBase - 2; y += 4)
      R(bedX - BED_HALF + 4, y, 2 * BED_HALF - 8, 1, "#24272d");
    G(bedX + BED_HALF - 5, bedY + 5, 1, 1, "#3dff7a");
    G(bedX + BED_HALF - 7, bedY + 5, 1, 1, "#ffb020");

    // floor: hazard stripes where it meets the wall, dark deck plates
    for (let x = 0; x < W; x++) R(x, wallBase, 1, 2, ((x >> 2) & 1) === 0 ? "#b8901f" : "#1b1b1d");
    R(0, wallBase + 2, W, H - wallBase - 2, "#17181c");
    for (let x = (cx % 12) - 12; x < W; x += 12) R(x, wallBase + 2, 1, H, "#121316");
  }

  // ---------- light ----------
  function buildLight() {
    const n = W * H;
    L = { r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n) };
    const sl = x0 + 3,
      sr = x0 + CW - 4,
      st = scrTop + 3,
      sb = scrBot - 4;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x < sl ? sl - x : x > sr ? x - sr : 0,
          dy = y < st ? st - y : y > sb ? y - sb : 0,
          dd = Math.hypot(dx * 1.2, dy),
          s = 0.7 * Math.exp(-dd / 9) + 0.55 * Math.exp(-dd / 40),
          bed = 0.55 * Math.exp(-Math.hypot(x - bedX, (y - bedY) * 1.4) / 8),
          ceil = 0.18 * Math.exp(-Math.max(0, y - hudRows) / 26),
          p = y * W + x;
        L.r[p] = AMB[0] + s * 0.55 + bed * 0.3 + ceil * 0.9;
        L.g[p] = AMB[1] + s * 0.85 + bed * 0.85 + ceil * 0.95;
        L.b[p] = AMB[2] + s * 1.0 + bed * 1.0 + ceil * 1.1;
      }
  }

  function paintBack() {
    const bimg = bctx!.createImageData(W, H),
      o = bimg.data;
    for (let p = 0, j = 0, q = 0; p < W * H; p++, j += 3, q += 4) {
      o[q] = bg[j] * L.r[p];
      o[q + 1] = bg[j + 1] * L.g[p];
      o[q + 2] = bg[j + 2] * L.b[p];
      o[q + 3] = 255;
    }
    for (const g of glow) {
      if (g.x < 0 || g.y < 0 || g.x >= W || g.y >= H) continue;
      const q = (g.y * W + g.x) * 4;
      o[q] = g.c[0];
      o[q + 1] = g.c[1];
      o[q + 2] = g.c[2];
    }
    bctx!.putImageData(bimg, 0, 0);
  }

  // ---------- pixels into the front layer ----------
  let alarmK = 0; // how red the room is this frame
  /** An object in the room: its colour under the light where it is. */
  function Lp(x: number, y: number, c: RGB, floor = FLOOR_LIGHT) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const p = y * W + x,
      q = p * 4;
    d[q] = Math.min(255, c[0] * (Math.max(L.r[p], floor) + alarmK));
    d[q + 1] = c[1] * Math.max(L.g[p], floor) * (1 - alarmK * 0.4);
    d[q + 2] = c[2] * Math.max(L.b[p], floor) * (1 - alarmK * 0.4);
    d[q + 3] = 255;
  }
  /** A light: its own colour. */
  function E(x: number, y: number, c: RGB) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const q = (y * W + x) * 4;
    d[q] = c[0];
    d[q + 1] = c[1];
    d[q + 2] = c[2];
    d[q + 3] = 255;
  }
  /** See-through light over whatever is under it (the DOM shows through). */
  function A(x: number, y: number, c: RGB, a: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const q = (y * W + x) * 4,
      old = d[q + 3] / 255,
      na = a + old * (1 - a);
    if (na <= 0) return;
    for (let k = 0; k < 3; k++) d[q + k] = (c[k] * a + d[q + k] * old * (1 - a)) / na;
    d[q + 3] = na * 255;
  }
  function LR(x: number, y: number, w: number, h: number, c: RGB) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) Lp(x + xx, y + yy, c);
  }

  // ---------- crates ----------
  const STEEL = rgb("#4a4f58"),
    STEEL_HI = rgb("#8a8f99"),
    STEEL_LO = rgb("#2b2e35"),
    RIB = rgb("#3a3e46"),
    EDGE = rgb("#17181c");
  /** A steel crate, centre x, standing on y (its bottom row is y - 1). */
  function drawCrate(i: number, x: number, y: number) {
    const l = Math.round(x) - CRATE_W / 2,
      t = Math.round(y) - CRATE_H,
      tone = tones[i];
    // a slip sticking out of the top once one is filed
    if (filedShown[i]) {
      LR(l + 5, t - 3, 4, 3, SLIP);
      Lp(l + 6, t - 2, SLIP_LINE);
      Lp(l + 7, t - 2, SLIP_LINE);
    }
    LR(l, t, CRATE_W, CRATE_H, STEEL);
    LR(l, t, CRATE_W, 1, EDGE);
    LR(l + 1, t + 1, CRATE_W - 2, 1, STEEL_HI);
    LR(l, t + CRATE_H - 1, CRATE_W, 1, EDGE);
    LR(l, t, 1, CRATE_H, EDGE);
    LR(l + CRATE_W - 1, t, 1, CRATE_H, EDGE);
    LR(l + 1, t + 2, 1, CRATE_H - 3, STEEL_HI);
    LR(l + CRATE_W - 2, t + 2, 1, CRATE_H - 3, STEEL_LO);
    LR(l + 4, t + 2, 1, CRATE_H - 3, RIB);
    LR(l + CRATE_W - 5, t + 2, 1, CRATE_H - 3, RIB);
    // the startup's colour: a band across the front
    // (painted bright, so it keeps its colour under the cyan light)
    for (let k = 1; k < CRATE_W - 1; k++) {
      Lp(l + k, t + 5, tone.hi, 0.95);
      Lp(l + k, t + 6, tone.c, 0.95);
      Lp(l + k, t + 7, tone.deep, 0.95);
    }
    // the lamp: amber once filed; green, yellow-green or grey after the reveal
    const m = marks[i];
    const lamp = m !== "none" ? LAMP[m] : filedShown[i] ? LAMP.filed : LAMP.off;
    const lit = m === "correct" || m === "half" || (m === "none" && filedShown[i]);
    for (const [px, py] of [
      [l + CRATE_W - 4, t + 2],
      [l + CRATE_W - 3, t + 2],
      [l + CRATE_W - 4, t + 3],
      [l + CRATE_W - 3, t + 3],
    ])
      if (lit) E(px, py, lamp);
      else Lp(px, py, lamp);
    if (lit) {
      // a little glow round a lit lamp
      for (const [px, py] of [
        [l + CRATE_W - 5, t + 2],
        [l + CRATE_W - 2, t + 3],
        [l + CRATE_W - 4, t + 1],
        [l + CRATE_W - 3, t + 4],
      ])
        A(px, py, lamp, 0.35);
    }
  }

  const BELT_TOP = rgb("#3d4047"),
    BELT = rgb("#26282d"),
    BELT_TREAD = rgb("#33363c"),
    BELT_SKIRT = rgb("#1b1c20"),
    ROLLER = rgb("#4a4e57"),
    ROLLER_BG = rgb("#111215");
  function drawBelt() {
    const l = x0 - 2,
      w = CW + 4;
    LR(l, beltY, w, 1, BELT_TOP);
    LR(l, beltY + 1, w, 2, BELT);
    for (let x = l; x < l + w; x += 4) LR(x, beltY + 1, 1, 2, BELT_TREAD);
    LR(l, beltY + 3, w, 1, BELT_SKIRT);
    LR(l, beltY + 4, w, 2, ROLLER_BG);
    for (let x = l + 2; x < l + w; x += 6) {
      Lp(x, beltY + 4, ROLLER);
      Lp(x + 1, beltY + 4, ROLLER);
      Lp(x, beltY + 5, ROLLER);
    }
  }

  // ---------- the astronaut, in profile ----------
  function M(x: number, y: number, w: number, h: number, id: number) {
    const xa = Math.max(0, Math.round(x)),
      ya = Math.max(0, Math.round(y)),
      xb = Math.min(W, Math.round(x) + w),
      yb = Math.min(H, Math.round(y) + h);
    for (let yy = ya; yy < yb; yy++) mask.fill(id, yy * W + xa, yy * W + xb);
  }
  function limb(xa: number, ya: number, xb: number, yb: number, th: number, id: number) {
    const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya), 1),
      o = th >> 1;
    for (let i = 0; i <= n; i++)
      M(
        Math.round(xa + ((xb - xa) * i) / n) - o,
        Math.round(ya + ((yb - ya) * i) / n) - o,
        th,
        th,
        id,
      );
  }
  /** A rect at his local dx (forward = positive), w wide. */
  const lx = (bx: number, dx: number, w: number, f: number) => (f > 0 ? bx + dx : bx - dx - w + 1);

  type Pose = {
    x: number;
    feet: number;
    f: number;
    crouch: number;
    walk: number; // leg cycle, radians; NaN: standing
    near: { x: number; y: number };
    far: { x: number; y: number };
    jet: boolean;
  };

  function shoulder(p: Pose) {
    return { x: p.x, y: p.feet - 20 + p.crouch };
  }
  /** Keep a hand within reach of the shoulder. */
  function reach(p: Pose, h: { x: number; y: number }) {
    const s = shoulder(p),
      dx = h.x - s.x,
      dy = h.y - s.y,
      dist = Math.hypot(dx, dy),
      max = 13;
    return dist <= max ? h : { x: s.x + (dx / dist) * max, y: s.y + (dy / dist) * max };
  }

  function drawAstronaut(p: Pose, now: number) {
    mask.fill(0);
    const x = Math.round(p.x),
      f = p.f,
      c = Math.round(p.crouch),
      breath = !reduceMotion && Number.isNaN(p.walk) && !p.jet && Math.sin(now / 600) > 0.4 ? 1 : 0,
      headTop = Math.round(p.feet) - 32 + c + breath,
      torsoTop = headTop + 10,
      hipY = Math.round(p.feet) - 11 + c,
      feetY = Math.round(p.feet);
    const sh = { x, y: torsoTop + 2 };

    function arm(h: { x: number; y: number }, id: number) {
      const hx = Math.round(h.x),
        hy = Math.round(h.y),
        len = Math.hypot(hx - sh.x, hy - sh.y),
        bend = Math.max(1, 5 - len / 4),
        ex = Math.round((sh.x + hx) / 2 - f * bend),
        ey = Math.round((sh.y + hy) / 2 + bend);
      limb(sh.x, sh.y, ex, ey, 3, id);
      limb(ex, ey, hx, hy, 3, id);
      M(hx - 1, hy - 1, 3, 3, id === 11 ? 11 : 8);
    }
    function leg(sign: number, id: number) {
      // sign: +1 the near leg, -1 the far one
      const stride = Number.isNaN(p.walk) ? 0 : Math.sin(p.walk) * sign,
        lift = Number.isNaN(p.walk) ? 0 : Math.max(0, Math.cos(p.walk) * sign) * 2,
        hx = x + f * (sign > 0 ? 1 : -1) * 0,
        fx = x + Math.round(f * 3 * stride) + (p.jet ? -f * 1 : 0),
        fyy = feetY - 2 - Math.round(lift) - (p.jet ? 1 : 0),
        kx = Math.round((hx + fx) / 2 + f * (1 + c)),
        ky = Math.round((hipY + fyy) / 2);
      limb(hx, hipY, kx, ky, 4, id);
      limb(kx, ky, fx, fyy, 4, id);
      // boot, toe forward
      M(lx(fx, -2, 5, f), fyy + 1, 5, 2, 9);
      M(lx(fx, 3, 1, f), fyy + 2, 1, 1, 9);
    }

    // far side first: arm and leg in his own shadow
    arm(reach(p, p.far), 11);
    leg(-1, 11);
    // jetpack on his back
    M(lx(x, -7, 4, f), torsoTop + 1, 4, 9, 10);
    M(lx(x, -6, 2, f), torsoTop + 10, 2, 2, 9);
    // torso, a little chest forward, a belt
    M(lx(x, -3, 7, f), torsoTop, 7, 12, 1);
    M(lx(x, 4, 1, f), torsoTop + 1, 1, 5, 1);
    M(lx(x, -3, 7, f), torsoTop + 9, 7, 1, 5);
    leg(1, 1);
    // neck ring and head
    M(lx(x, -3, 7, f), headTop + 9, 7, 1, 5);
    HEAD.forEach((row, r) => {
      for (let col = 0; col < row.length; col++) {
        const ch = row[col];
        if (ch === ".") continue;
        const dx = col - 4;
        M(f > 0 ? x + dx : x - dx, headTop + r, 1, 1, ch === "h" ? 3 : ch === "s" ? 4 : 13);
      }
    });
    // near arm over the body, the JVA patch on its shoulder
    arm(reach(p, p.near), 2);
    M(lx(x, -1, 2, f), torsoTop + 2, 2, 2, 7);

    // shade: lit from the screen above and from the side it is on
    const lightSide = x < cx ? 1 : -1;
    const top = Math.max(1, headTop - 2),
      bot = Math.min(H - 1, feetY + 2),
      left = Math.max(1, x - 18),
      right = Math.min(W - 1, x + 18);
    for (let y = top; y < bot; y++)
      for (let xx = left; xx < right; xx++) {
        const i = y * W + xx,
          id = mask[i];
        if (!id) continue;
        let hex: string;
        if (id === 13) hex = MATS[13][0];
        else {
          const lit = mask[i - W] === 0 || mask[i + lightSide] === 0,
            dark = mask[i + W] === 0 || mask[i - lightSide] === 0;
          hex = lit ? MATS[id][1] : dark ? MATS[id][0] : MIDS[id];
          if (id === 3 && !lit && (xx * 3 + y * 5) % 7 === 0) hex = "#1d1e24"; // hair strands
        }
        Lp(xx, y, rgb(hex), id === 4 ? 0.85 : 0.55); // skin keeps its warmth under the cool light
      }

    if (p.jet) {
      // jet flame under the pack
      const nx = lx(x, -6, 2, f),
        flick = Math.floor(now / 60) % 3;
      for (let k = 0; k < 4 + flick; k++)
        for (let j = 0; j < 2; j++)
          E(
            nx + j,
            torsoTop + 12 + k,
            k < 1 ? rgb("#fff3b0") : k < 3 ? rgb("#ffd84a") : rgb("#ff7a2a"),
          );
      A(nx - 1, torsoTop + 13, rgb("#ff7a2a"), 0.4);
      A(nx + 2, torsoTop + 13, rgb("#ff7a2a"), 0.4);
    }
  }

  // ---------- where things are ----------
  const carryAt = (x: number, ft: number, f: number) => ({ x: x + f * 7, y: ft - 12 });
  const bedAt = () => ({ x: bedX, y: bedY });
  const beltAt = (i: number) => ({ x: sx[i], y: beltY });
  const restX = (s: number) => bedX + s * REST;
  const sideOfBed = () => (ax >= bedX ? 1 : -1);

  /** Walk to x first, then do the next thing. */
  function walkOr(x: number, then: () => Act | null): Act | null {
    if (Math.abs(ax - x) > 0.6) return { k: "walk", x };
    ax = x;
    return then();
  }

  function plan(now: number): Act | null {
    // a crate in his hands goes somewhere first
    if (carry !== null) {
      const i = carry;
      if (i === wanted && bedCrate === null) {
        const s = sideOfBed();
        return walkOr(restX(s), () => ((face = -s), { k: "putBed", i, t0: now, done: false }));
      }
      const s = ax >= sx[i] ? 1 : -1;
      return walkOr(
        sx[i] + s * PICK,
        () => ((face = -s), { k: "putBelt", i, t0: now, done: false }),
      );
    }
    // a slip for the crate on the bed
    if (bedCrate !== null && slipPending.has(bedCrate)) {
      const i = bedCrate,
        s = sideOfBed();
      return walkOr(restX(s), () => ((face = -s), { k: "slip", i, t0: now }));
    }
    // slips for crates he isn't about to handle: just show them
    for (const i of [...slipPending])
      if (i !== bedCrate && i !== wanted) {
        slipPending.delete(i);
        filedShown[i] = true;
      }
    if (stampReq && !(wanted !== null && slipPending.has(wanted))) {
      const onImpact = stampReq;
      stampReq = null;
      stampHeld = true;
      const f = slotCX < ax ? -1 : 1;
      face = f;
      return { k: "stamp", t0: now, from: { x: ax, y: feet }, f, hit: false, onImpact };
    }
    if (wanted !== null && bedCrate !== wanted) {
      if (bedCrate !== null) {
        const i = bedCrate,
          s = sideOfBed();
        return walkOr(restX(s), () => ((face = -s), { k: "pickBed", i, t0: now, done: false }));
      }
      const i = wanted,
        s = ax >= sx[i] ? 1 : -1;
      return walkOr(
        sx[i] + s * PICK,
        () => ((face = -s), { k: "pickBelt", i, t0: now, done: false }),
      );
    }
    // wait beside the bed, facing it
    const s = sideOfBed();
    return walkOr(restX(s), () => ((face = -s), null));
  }

  /** Puts everything where it ends up, with no animation (reduced motion). */
  function settle() {
    if (carry !== null) {
      onBelt[carry] = true;
      carry = null;
    }
    if (wanted !== null && bedCrate !== wanted) {
      if (bedCrate !== null) onBelt[bedCrate] = true;
      setBed(wanted);
      onBelt[wanted] = false;
    }
    for (const i of slipPending) filedShown[i] = true;
    slipPending.clear();
    if (stampReq) {
      const cb = stampReq;
      stampReq = null;
      cb();
    }
    ax = restX(sideOfBed());
    feet = fy;
    face = -sideOfBed();
    act = null;
    stampHeld = false;
  }

  // ---------- one step of time ----------
  function update(now: number, dt: number) {
    if (reduceMotion) {
      settle();
      return;
    }
    if (!act || act.k === "walk") act = plan(now);
    if (!act) return;
    switch (act.k) {
      case "walk": {
        const dir = Math.sign(act.x - ax),
          step = Math.min(Math.abs(act.x - ax), (WALK * dt) / 1000);
        ax += dir * step;
        face = dir || face;
        walked += step;
        break;
      }
      case "pickBelt":
      case "putBelt":
      case "pickBed":
      case "putBed": {
        const t = (now - act.t0) / HANDLE_MS;
        // A crate is in one place at a time: lifting takes it off its spot at
        // once (from then on it is drawn in his hands), and setting it down
        // puts it there only as the motion ends.
        const lifting = act.k === "pickBelt" || act.k === "pickBed";
        if (!act.done && (lifting || t >= 1)) {
          act.done = true;
          const i = act.i;
          if (act.k === "pickBelt") {
            onBelt[i] = false;
            carry = i;
          } else if (act.k === "putBelt") {
            onBelt[i] = true;
            carry = null;
          } else if (act.k === "pickBed") {
            setBed(null);
            carry = i;
          } else {
            setBed(i);
            carry = null;
          }
        }
        if (t >= 1) act = null;
        break;
      }
      case "slip": {
        if (now - act.t0 >= SLIP_MS) {
          slipPending.delete(act.i);
          filedShown[act.i] = true;
          act = null;
        }
        break;
      }
      case "stamp": {
        const ms = now - act.t0;
        if (ms >= ST.slam && !act.hit) {
          act.hit = true;
          act.onImpact();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            dust.push({
              x: slotCX,
              y: slotCY,
              vx: Math.cos(a) * (14 + (k % 3) * 6),
              vy: Math.sin(a) * (10 + (k % 2) * 6),
              born: now,
              c: k % 2 ? rgb("#e9eef9") : rgb("#c9a6ff"),
            });
          }
        }
        if (ms >= ST.end) {
          ax = restX(sideOfBed());
          feet = fy;
          stampHeld = false;
          act = null;
        }
        break;
      }
    }
  }

  /** His body, hands and the crate he holds, for this frame. */
  function pose(now: number): {
    p: Pose;
    held: { i: number; x: number; y: number } | null;
    slip: { x: number; y: number } | null;
    stampAt: { x: number; y: number } | null;
  } {
    const f = face;
    let x = ax,
      ft = feet,
      crouch = 0,
      walk = NaN,
      jet = false;
    const idleNear = { x: x + f * 1, y: ft - 11 },
      idleFar = { x: x - f * 1, y: ft - 11 };
    let near = idleNear,
      far = idleFar,
      held: { i: number; x: number; y: number } | null = null,
      slip: { x: number; y: number } | null = null,
      stampAt: { x: number; y: number } | null = null;

    if (act?.k === "walk") {
      walk = walked / 2.2;
      // arms swing against the legs
      const sw = -Math.sin(walk) * 2;
      near = { x: x + f * (1 + sw), y: ft - 11 };
      far = { x: x - f * (1 + sw), y: ft - 11 };
    }
    if (carry !== null && (!act || act.k === "walk")) {
      const c = carryAt(x, ft, f);
      held = { i: carry, ...c };
    }
    if (
      act &&
      (act.k === "pickBelt" || act.k === "putBelt" || act.k === "pickBed" || act.k === "putBed")
    ) {
      const t = clamp((now - act.t0) / HANDLE_MS, 0, 1),
        rest = act.k === "pickBelt" || act.k === "putBelt" ? beltAt(act.i) : bedAt(),
        hold = carryAt(x, ft, f),
        picking = act.k === "pickBelt" || act.k === "pickBed",
        k = ease(picking ? t : 1 - t),
        cpos = { x: rest.x + (hold.x - rest.x) * k, y: rest.y + (hold.y - rest.y) * k };
      held = { i: act.i, ...cpos };
      if (act.k === "pickBelt" || act.k === "putBelt")
        crouch = Math.round(3 * Math.sin(Math.PI * t));
    }
    if (held) {
      near = { x: held.x - f * 2, y: held.y - 2 };
      far = { x: held.x + f * 3, y: held.y - 7 };
    }
    if (act?.k === "slip") {
      const ms = now - act.t0,
        out = { x: printX, y: scrBot + 3 },
        over = { x: bedX + f * -1 * 0 + (ax > bedX ? 2 : -2), y: bedY - CRATE_H - 3 };
      if (ms < 300) slip = { x: out.x, y: scrBot - 1 + (ms / 300) * 4 };
      else if (ms < 550) {
        const k = ease((ms - 300) / 250);
        slip = out;
        near = {
          x: idleNear.x + (out.x - idleNear.x) * k,
          y: idleNear.y + (out.y + 1 - idleNear.y) * k,
        };
      } else if (ms < 800) {
        const k = ease((ms - 550) / 250);
        near = { x: out.x + (over.x - out.x) * k, y: out.y + 1 + (over.y - out.y - 1) * k };
        slip = { x: near.x, y: near.y - 1 };
      } else {
        const k = (ms - 800) / 300;
        near = over;
        const top = bedY - CRATE_H;
        slip = { x: over.x, y: over.y + (top + 2 - over.y) * k * k };
        if (slip.y > top + 1) slip = null;
      }
    }
    if (act?.k === "stamp") {
      const ms = now - act.t0,
        sf = act.f,
        up = { x: slotCX - sf * 6, y: slotCY + 29 },
        home = { x: restX(act.from.x >= bedX ? 1 : -1), y: fy },
        hand = (raise: number) => ({ x: slotCX, y: slotCY - raise });
      if (ms < ST.out) {
        x = act.from.x;
        ft = act.from.y;
        near = { x: x + sf * 3, y: ft - 20 };
      } else if (ms < ST.up) {
        const k = ease((ms - ST.out) / (ST.up - ST.out));
        x = act.from.x + (up.x - act.from.x) * k;
        ft = act.from.y + (up.y - act.from.y) * k;
        jet = true;
        near = { x: x + sf * 4, y: ft - 26 };
      } else if (ms < ST.raise) {
        x = up.x;
        ft = up.y;
        jet = true;
        const k = (ms - ST.up) / (ST.raise - ST.up);
        near = {
          x: x + sf * 4 + (slotCX - x - sf * 4) * k,
          y: ft - 26 + (slotCY - 6 - ft + 26) * k,
        };
      } else if (ms < ST.slam) {
        x = up.x;
        ft = up.y;
        jet = true;
        const k = (ms - ST.raise) / (ST.slam - ST.raise);
        near = hand(6 - 6 * k * k);
      } else if (ms < ST.hold) {
        x = up.x;
        ft = up.y + (ms - ST.slam < 80 ? 1 : 0);
        jet = true;
        near = hand(ms > ST.hold - 120 ? 3 : 0);
      } else {
        const k = ease((ms - ST.hold) / (ST.end - ST.hold));
        x = up.x + (home.x - up.x) * k;
        ft = up.y + (home.y - up.y) * k;
        jet = k < 0.96;
        near = { x: x + sf * 4, y: ft - 24 + 10 * k };
      }
      stampAt = stampHeld ? near : null;
      // keep the body where the animation put it (for the leg pose and the light)
      ax = x;
      feet = ft;
    }
    return { p: { x, feet: ft, f, crouch, walk, near, far, jet }, held, slip, stampAt };
  }

  // ---------- frame ----------
  function render(now: number) {
    if (!img) return;
    d.fill(0);
    alarmK = alarm ? (reduceMotion ? 0.12 : 0.06 + 0.12 * Math.max(0, Math.sin(now / 160))) : 0;
    const { p, held, slip, stampAt } = pose(now);

    // the scan beam over the crate on the bed
    if (bedCrate !== null || held) {
      const top = scrBot,
        bot = bedY - CRATE_H - 1;
      for (let y = top; y < bot; y++)
        for (let x = bedX - 5; x < bedX + 5; x++) A(x, y, rgb("#7fe9ff"), 0.1);
      if (!reduceMotion) {
        const sweep = top + ((now / 22) % (bedY - top + 6));
        if (sweep < bedY)
          for (let x = bedX - 7; x < bedX + 7; x++) A(x, sweep, rgb("#b8f6ff"), 0.55);
      }
    }
    if (bedCrate !== null) drawCrate(bedCrate, bedX, bedY);
    // the printer pushing a slip out
    if (slip && act?.k === "slip" && now - act.t0 < 550) LR(slip.x - 1, slip.y, 3, 4, SLIP);
    drawAstronaut(p, now);
    for (let i = 0; i < N; i++) if (onBelt[i]) drawCrate(i, sx[i], beltY);
    drawBelt();
    if (held) {
      drawCrate(held.i, held.x, held.y);
      // his glove under the crate's front
      LR(Math.round(p.near.x) - 1, Math.round(p.near.y) - 1, 3, 3, rgb(MATS[8][1]));
    }
    if (slip && act?.k === "slip" && now - act.t0 >= 550) {
      LR(slip.x - 1, slip.y, 3, 4, SLIP);
      Lp(slip.x, slip.y + 1, SLIP_LINE);
    }
    if (stampAt) drawStamp(stampAt, p.f);
    // dust from the slam
    dust = dust.filter((q) => now - q.born < 420);
    for (const q of dust) {
      const t = (now - q.born) / 1000;
      A(q.x + q.vx * t, q.y + q.vy * t, q.c, 1 - (now - q.born) / 420);
    }
    drawBeacon(now);
    fctx!.putImageData(img, 0, 0);
  }

  /** The big rubber stamp: a red knob, a wooden handle, a purple pad. */
  function drawStamp(h: { x: number; y: number }, f: number) {
    const x = Math.round(h.x),
      y = Math.round(h.y);
    void f;
    LR(x - 1, y - 7, 3, 2, rgb("#c21a1a"));
    Lp(x - 1, y - 7, rgb("#ff6b5a"));
    LR(x, y - 5, 1, 3, rgb("#a07e60"));
    LR(x - 4, y - 2, 9, 2, rgb("#2b2e35"));
    LR(x - 4, y - 2, 9, 1, rgb("#6b707a"));
    for (let k = -4; k <= 4; k++) E(x + k, y, rgb("#a46bff"));
  }

  const RED = rgb("#ff3b30"),
    RED_DIM = rgb("#5a1010"),
    RED_HI = rgb("#ffd0c8");
  function drawBeacon(now: number) {
    const bx = beaconX,
      by = beaconY;
    // dome 7 wide, 5 tall, on its bracket
    const rows = [3, 5, 7, 7, 7];
    const spin = reduceMotion ? 0 : Math.floor(now / 110) % 6;
    rows.forEach((w, r) => {
      for (let k = 0; k < w; k++) {
        const x = bx - (w >> 1) + k,
          y = by - 2 + r;
        if (!alarm) Lp(x, y, r === 0 ? rgb("#7a1a1a") : RED_DIM, 0.6);
        else E(x, y, (k + r + spin) % 6 < 2 ? RED_HI : RED);
      }
    });
    if (!alarm) return;
    // two beams sweeping round
    const a = reduceMotion ? 0 : now / 260;
    for (const side of [-1, 1]) {
      const reachX = Math.cos(a) * side;
      for (let k = 4; k < 16; k++) {
        const x = bx + reachX * k,
          y = by + Math.sin(a * 0.5) * 0.3 * k;
        for (let s = -1; s <= 1; s++) A(x, y + s * (k / 6), RED, 0.3 * (1 - k / 16));
      }
    }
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
    for (const c of [back, front]) {
      c.width = W;
      c.height = H;
      c.style.width = `${W * PX}px`;
      c.style.height = `${H * PX}px`;
    }

    hudRows = Math.ceil(hud.offsetHeight / PX);
    const barTop = rows - Math.ceil(bar.offsetHeight / PX);
    plateY = barTop - PLATE - 1;
    beltY = plateY - 6;
    fy = beltY + 3; // his feet are behind the belt
    bedY = fy - 17;
    scrBot = bedY - CRATE_H - 6;
    wallBase = beltY - 3;
    cardY = hudRows + 2;
    scrTop = cardY + CARD_H + 3;

    CW = Math.min(cols - 4, MAX_CONTENT_W);
    x0 = Math.floor((cols - CW) / 2);
    cx = x0 + Math.floor(CW / 2);
    cardX = x0;
    cardW = CW - BEACON_W;
    beaconX = x0 + CW - Math.floor(BEACON_W / 2);
    beaconY = cardY + 5;
    bedX = cx;
    printX = bedX + 12;
    const slot = { x: cardX + 3, y: cardY + 3, s: CARD_H - 6 };
    slotCX = slot.x + slot.s / 2;
    slotCY = slot.y + slot.s / 2;
    sx = colors.map((_, i) => x0 + Math.round((CW * (i + 0.5)) / N));

    bg = new Uint8ClampedArray(W * H * 3);
    mask = new Uint8Array(W * H);
    img = fctx!.createImageData(W, H);
    d = img.data;
    buildRoom();
    buildLight();
    paintBack();
    // a new size: put him back by the bed, standing
    if (!act || act.k === "walk" || act.k === "stamp") {
      if (act?.k === "stamp" && !act.hit) act.onImpact();
      act = null;
      stampHeld = false;
    }
    ax = restX(ax >= bedX || !placed ? 1 : -1);
    feet = fy;
    face = ax > bedX ? -1 : 1;

    const box = (x: number, y: number, w: number, h: number): Box => ({
      left: x * PX,
      top: y * PX,
      width: w * PX,
      height: h * PX,
    });
    const slotW = CW / N;
    onLayout({
      card: box(cardX, cardY, cardW, CARD_H),
      slot: box(slot.x, slot.y, slot.s, slot.s),
      screen: box(x0 + 3, scrTop + 3, CW - 6, scrBot - scrTop - 6),
      crates: sx.map((_, i) => {
        const l = Math.round(x0 + slotW * i) + 1,
          r = Math.round(x0 + slotW * (i + 1)) - 1;
        return box(l, beltY - CRATE_H - 4, r - l, plateY + PLATE - (beltY - CRATE_H - 4));
      }),
      plates: sx.map((_, i) => {
        const l = Math.round(x0 + slotW * i) + 1,
          r = Math.round(x0 + slotW * (i + 1)) - 1;
        return box(l, plateY, r - l, PLATE);
      }),
      beacon: { x: beaconX * PX + PX / 2, y: beaconY * PX },
      content: { left: x0 * PX, width: CW * PX },
    });
    render(performance.now());
  }

  let raf = 0,
    last = 0;
  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return;
    const dt = Math.min(100, now - last);
    last = now;
    update(now, dt);
    render(now);
  }

  layout();
  const ro = new ResizeObserver(() => layout());
  ro.observe(room);
  ro.observe(hud);
  ro.observe(bar);
  raf = requestAnimationFrame(tick);

  return {
    select(i) {
      if (i < 0 || i >= N) return;
      wanted = i;
      if (!placed) {
        // the first crate is already on the scanner when the page opens
        placed = true;
        onBelt[i] = false;
        setBed(i);
        ax = restX(1);
        face = -1;
      }
    },
    setFiled(filed) {
      filed.forEach((on, i) => {
        if (on && !slipPending.has(i)) filedShown[i] = true;
      });
    },
    file(i) {
      if (i < 0 || i >= N) return;
      slipPending.add(i);
    },
    setMarks(m) {
      marks = m.slice(0, N);
    },
    setAlarm(on) {
      alarm = on;
    },
    stamp(onImpact) {
      let called = false;
      stampReq = () => {
        if (called) return;
        called = true;
        onImpact();
      };
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      // a stamp still on its way lands at once: the card must never miss it
      if (act?.k === "stamp" && !act.hit) act.onImpact();
      stampReq?.();
      stampReq = null;
    },
  };
}
