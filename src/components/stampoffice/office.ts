// Deal Screening (/guess) is the rocket's stamp office, seen from behind the
// astronaut like the badge cockpit, the fuel bay and the comms deck. On the
// wall: the stamp card and, under it, the big screen. Under that is his desk:
// the cassette reader in front of him (a chunky beige machine with a door in
// its front) and, beside it, a little upright holder where the cassettes lie
// flat on top of each other, one per startup. Only their edges show: each in
// its startup's colour, with a paper label carrying the name (the label's
// text is DOM, so it stays sharp).
//
// He pulls the wanted cassette out of the holder and punches it into the
// reader's door; only once it is in does the screen show that startup's
// questions. Once both of its answers are in he presses WRITE: the reader
// writes the cassette and it gets a sticker on its end (amber; after the
// reveal green, yellow-green or grey). Another cassette wanted: he ejects the
// one in the reader, slides it back into its place in the holder and takes the
// next. Once every cassette is written he types the stamp in on his keyboard
// (tuk tuk tuk, then a hard press of Enter) and the Screener stamp appears on
// the card by itself, in a puff of sparkles. Between jobs he types a little.
//
// Two canvases: `back` holds the room (drawn once per size, lit by the screen)
// under the page's DOM (card, screen, labels); `front` sits above the DOM,
// never takes taps, and holds everything that moves: the cassettes, the
// reader's door and lights, the keyboard, the astronaut and the warning light.
// The page (React) owns the quiz; this file only animates what it is told.
//
// His hands, his lean and how far he rises onto his toes are springs, so every
// reach eases in and out.

import { MAT, rgb, seeded, type RGB } from "@/components/cockpit/pixel";

/** CSS pixels per art pixel (same as the cockpit and the fuel bay). */
export const PX = 3;
const FPS = 30;
const MAX_CONTENT_W = 140; // art px; wider windows show more wall
const CARD_H = 24; // the stamp card on the wall (the card itself is DOM)
const BEACON_W = 22; // wall to the right of the card, for the warning light
// a cassette seen edge on: its spine, with a paper label between the plastic ends
const CAS_W = 26;
const CAS_H = 5;
const CAS_END = 3; // the plastic at each end of the spine (the label is between)
const PITCH = CAS_H + 1; // a cassette and the thin shelf under it, in the holder
const HOLDER_W = CAS_W + 2;
const DOOR_W = CAS_W + 2; // the reader's door, in its front
const DOOR_H = CAS_H + 2;
const DRIVE_HALF = 20; // the reader, each side of its centre
const DRIVE_H = 24;
const REACH = 38; // past this he rises onto his toes to reach
const MAX_RISE = 14;
const POP_MS = 170;
const PUNCH_MS = 110; // a cassette going in through the door
const READ_MS = 600;
const WRITE_MS = 650;
const HAND_W = 20; // his hands' springs (rad/s): higher is snappier
const BODY_W = 13;
const TYPE_W = 55; // his hands' springs while he types: quick taps
// the stamp: type it in, raise his right hand, hit Enter (it lands on the card), done
const ST = { typed: 850, hit: 980, end: 1250 };
const BREAK_SLOUCH = 3; // how far he sinks back in his chair on a break
const KEYS_HALF = 21; // the keyboard, each side of its centre

const AMB: RGB = [0.13, 0.14, 0.19];
/** The astronaut never goes fully dark. */
const PILOT_LIGHT = 0.34;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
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
  /** Inside the reader screen's frame: the page's screen. */
  screen: Box;
  /** Each cassette's place in the holder: one tap area. */
  crates: Box[];
  /** Each cassette's paper label (its name). */
  plates: Box[];
  /** The warning light's centre (the red wash spreads from here). */
  beacon: { x: number; y: number };
  content: { left: number; width: number };
};

export type Office = {
  /** Take this cassette out of the holder and put it in the reader (the first call loads it at once). */
  select(index: number): void;
  /** Cassettes that are already written (saved picks), without animation. */
  setFiled(filed: boolean[]): void;
  /** Both of a cassette's picks were saved: he writes it. */
  file(index: number): void;
  setMarks(marks: CrateMark[]): void;
  /** The red warning light (a recall round is open). */
  setAlarm(on: boolean): void;
  /** Deal Screening isn't open: he's on a break (leans back with a coffee) until it is. */
  setBreak(on: boolean): void;
  /** Type the stamp in on the keyboard; `onImpact` fires as he hits Enter (it appears on the card). */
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
  /** One colour per cassette (the startup's). */
  colors: string[];
  reduceMotion: boolean;
  onLayout(geometry: OfficeGeometry): void;
  /** The cassette now in the reader (null while it is empty). The screen shows a startup only once its cassette is in. */
  onBed(index: number | null): void;
};

type Pt = { x: number; y: number };
type Spring = { x: number; y: number; vx: number; vy: number };
/** A critically damped spring towards (tx, ty): eases in and out, never overshoots. */
function springTo(p: Spring, tx: number, ty: number, w: number, dt: number) {
  for (let t = dt / 1000; t > 1e-6; t -= 1 / 120) {
    const h = Math.min(t, 1 / 120);
    p.vx += (w * w * (tx - p.x) - 2 * w * p.vx) * h;
    p.vy += (w * w * (ty - p.y) - 2 * w * p.vy) * h;
    p.x += p.vx * h;
    p.y += p.vy * h;
  }
}

/** One move of one hand; the next starts once it is there (and held, and waited for). */
type Step = {
  hand: 0 | 1;
  to(): Pt;
  /** How close counts as there: a loose one is a waypoint he flows through. */
  tol: number;
  hold?: number;
  start?(): void;
  done?(now: number): void;
  wait?(now: number): boolean;
  /** Checked every frame: once false, the rest of these steps are dropped and he plans again. */
  valid?(): boolean;
};
type StampAct = { t0: number; hit: boolean; onImpact: () => void };
/** `over`: gloves drawn over his head (a hand behind his head, on a break). */
type Posture = { body: { x: number; top: number; s: number }; hands: Pt[]; turn: number; over?: boolean[] };
type Dust = { x: number; y: number; vx: number; vy: number; born: number; c: RGB };
type Led = { x: number; y: number; c: RGB; period: number; phase: number };

// Astronaut materials beyond the shared ones: [in shadow, lit].
const MATS: Record<number, readonly [string, string]> = {
  ...MAT,
  9: ["#121317", "#5a5e68"], // boots, straps, jet nozzles
  10: ["#2a2d34", "#9aa0aa"], // jetpack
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
/** Materials that also catch light on their sides (head, shoulders, the pack). */
const SIDE_RIM = new Set([1, 3, 10]);
// From behind: his head row by row (half widths), and his back.
const HEAD = [4, 6, 7, 7, 8, 8, 8, 8, 8, 8, 7, 7];
const BACK = [10, 14, 16, 17, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 17, 17, 16, 16];

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
const EDGE = rgb("#17181c");
const LABEL = rgb("#e6dfcb"); // the paper label (in the holder the label is DOM, same colour)
const PEN = rgb("#3a3340"); // the name, scribbled, once it's out of the holder
const SLOT_BACK = rgb("#0b0c0f"); // an empty place in the holder
const SLOT_TOP = rgb("#17191d");
const FLAP = rgb("#3a332b"); // the reader's door: smoked plastic
const FLAP_HI = rgb("#6d6354");
const FLAP_LO = rgb("#221e19");
const MOUTH = rgb("#07080a");
const LABEL_SHADE: RGB = [16, 24, 40];
const LAMP: Record<CrateMark | "filed", RGB> = {
  none: rgb("#2a2d33"),
  filed: rgb("#ffb020"),
  correct: rgb("#3dff7a"),
  half: rgb("#c6f24a"),
  missed: rgb("#6b707a"),
};
const LED_COLS = ["#ff3b30", "#ffb000", "#3dff7a", "#3dff7a", "#59c8ff"];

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
  // no canvas: nothing to animate, so a picked cassette is in the reader at once
  const noop: Office = {
    select: (i) => onBed(i),
    setFiled() {},
    file() {},
    setMarks() {},
    setAlarm() {},
    setBreak() {},
    stamp: (cb) => cb(),
    stop() {},
  };
  if (!bctx || !fctx) return noop;

  const N = colors.length;
  const HOLDER_H = 1 + PITCH * N + 1; // top cap, a place per startup, base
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
    scrTop = 0, // the big screen's frame, outside edge
    scrBot = 0,
    consoleTop = 0,
    driveTop = 0,
    doorX = 0, // the reader's door (its opening)
    doorY = 0,
    deskY = 0, // the desk top: the reader, the holder and the clutter stand on it
    hy = 0, // the top of his head, standing
    holderX = 0, // the cassette holder, right of the reader
    holderTop = 0,
    beaconX = 0,
    beaconY = 0,
    slotCX = 0,
    slotCY = 0,
    stampX = 0; // the rubber stamp on its ink pad, on the desk
  let mug: Pt | null = null;

  let L = { r: new Float32Array(0), g: new Float32Array(0), b: new Float32Array(0) };
  let img: ImageData | null = null;
  let d = new Uint8ClampedArray(0);
  let mask = new Uint8Array(0);
  let leds: Led[] = [];

  // ---------- what's where ----------
  const onRack = colors.map(() => true); // in its place in the holder
  let bedCrate: number | null = null; // the cassette in the reader
  function setBed(i: number | null) {
    if (i === bedCrate) return;
    bedCrate = i;
    onBed(i);
  }
  let popped: number | null = null; // ejected, sticking out of the door
  let popAt = 0;
  let carry: number | null = null; // in his right hand
  let punch: { i: number; t0: number } | null = null; // going in through the door
  let wanted: number | null = null;
  const filedShown = colors.map(() => false);
  const slipPending = new Set<number>();
  let marks: CrateMark[] = colors.map(() => "none");
  let alarm = false;
  let stampReq: (() => void) | null = null;
  let placed = false;
  let readAt = -1e9,
    writeAt = -1e9,
    writing: number | null = null;

  // the astronaut
  const hands: Spring[] = [
    { x: 0, y: 0, vx: 0, vy: 0 },
    { x: 0, y: 0, vx: 0, vy: 0 },
  ];
  const body: Spring = { x: 0, y: 0, vx: 0, vy: 0 }; // x: lean, y: how far he rises
  let steps: Step[] = [],
    stepOn = false,
    arrived = 0;
  let act: StampAct | null = null,
    headTurn = 0,
    turnUntil = 0,
    typeUntil = 0, // he types a little burst now and then
    typeNext = 0;
  let dust: Dust[] = [];
  let clock = 0; // this frame's time, for the steps' targets
  // On a break (Deal Screening not open): he slouches back in his chair, one
  // hand behind his head, a takeaway coffee in the other. Now and then he
  // sips it or stretches. The cup lives on a shelf under the desk (out of
  // view): he fetches it when the break starts and puts it back after.
  let onBreak = false,
    cupInHand = false,
    sipUntil = 0,
    stretchUntil = 0,
    nextSip = 0;
  const cupShelf = (): Pt => ({ x: cx + 22, y: hy + 26 });
  const cupRest = (): Pt => ({ x: cx + 19, y: hy + 12 });
  const behindHead = (): Pt => ({ x: cx - 4, y: hy + 1 });

  const casLeft = () => holderX + 1;
  const casTop = (i: number) => holderTop + 1 + PITCH * i;
  /** A cassette in the reader's door, when it is all the way out. */
  const doorCas = (): Pt => ({ x: doorX + 1, y: doorY + 1 });
  /** Where his right hand holds a cassette: by its right end. */
  const grip = (left: number, top: number): Pt => ({ x: left + CAS_W - 2, y: top + 2 });
  /** The same, pulled a little out towards us (in front of a place or the door). */
  const gripOut = (left: number, top: number): Pt => ({ x: left + CAS_W - 4, y: top + 5 });
  /** His hands at rest: on the keyboard, either side of his head. */
  const restHand = (k: number): Pt => ({ x: cx + (k ? 15 : -15), y: deskY - 4 });
  const enterKey = (): Pt => ({ x: cx + 17, y: deskY - 5 });
  /** Where hand k is while he types: a key every beat, up between taps (tuk tuk tuk). */
  function typeAt(k: number, now: number, fast: boolean): Pt {
    const beat = fast ? 80 : 115,
      t = now + k * (beat * 0.45),
      n = Math.floor(t / beat),
      h = ((n * 2654435761) ^ (k * 40503)) >>> 0;
    return { x: cx + (k ? 1 : -1) * (9 + (h % 9)), y: deskY - (t % beat < beat * 0.45 ? 4 : 6) };
  }
  const ejectBtn = (): Pt => ({ x: cx + 10, y: driveTop + 13 });
  const writeBtn = (): Pt => ({ x: cx + 16, y: driveTop + 13 });
  /** How far an ejected cassette has come out of the door (0 in, 1 out), with a little overshoot. */
  function popK(now: number) {
    const t = clamp((now - popAt) / POP_MS, 0, 1);
    return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  }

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
    leds = [];
    // wall: riveted steel plates, like the fuel bay
    R(0, 0, W, H, "#262930");
    for (let x = (cx % 18) - 18; x < W; x += 18) R(x, 0, 1, consoleTop, "#1c1e23");
    for (let y = hudRows + 12; y < consoleTop; y += 24) R(0, y, W, 1, "#1c1e23");
    for (let x = (cx % 18) - 18; x < W; x += 18)
      for (let y = hudRows + 12; y < consoleTop; y += 24) {
        P(x - 2, y - 2, "#4a4e57");
        P(x + 2, y - 2, "#4a4e57");
        P(x - 2, y + 2, "#3a3e46");
        P(x + 2, y + 2, "#3a3e46");
      }
    R(0, 0, W, hudRows, "#141519"); // ceiling behind the HUD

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

    // the big screen: a thick steel frame, rivets in the corners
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
    // the data cables from the reader: down from two ports in the frame's bottom edge
    G(cx - 4, scrBot - 2, 2, 1, "#3dff7a");
    G(cx + 3, scrBot - 2, 2, 1, "#7fe9ff");
    for (const [x, hex] of [
      [cx - 4, "#15161a"],
      [cx + 4, "#1b1c21"],
    ] as const) {
      R(x, scrBot, 1, consoleTop - scrBot, hex);
      R(x + 1, scrBot, 1, consoleTop - scrBot, "#3a3e46");
    }

    // the console: a thick lip, a back panel, then the desk top
    R(0, consoleTop, W, 1, "#a2a7b0");
    R(0, consoleTop + 1, W, 1, "#7d828c");
    R(0, consoleTop + 2, W, 1, "#565b64");
    R(0, consoleTop + 3, W, 1, "#1f2126");
    R(0, consoleTop + 4, W, deskY - 2 - consoleTop - 4, "#2c2f36");
    for (let x = (cx % 16) - 16; x < W; x += 16) {
      R(x, consoleTop + 4, 1, deskY - 6 - consoleTop, "#24272d");
      P(x + 2, consoleTop + 6, "#4a4e57");
    }
    // the desk top faces the screen, so it catches the light
    R(0, deskY - 2, W, 3, "#7d828c");
    R(0, deskY - 2, W, 1, "#b6bbc4");
    R(0, deskY + 1, W, 1, "#2a2c31");
    // the console's front: hazard stripes, a row of lights, vent grilles
    R(0, deskY + 2, W, H - deskY - 2, "#1b1c20");
    for (let x = 0; x < W; x++) R(x, deskY + 2, 1, 2, ((x >> 2) & 1) === 0 ? "#b8901f" : "#1b1b1d");
    for (let y = deskY + 9; y < H; y += 2) {
      R(x0 + 2, y, Math.max(0, cx - 24 - x0 - 2), 1, "#2a2d33");
      R(cx + 24, y, Math.max(0, x0 + CW - cx - 26), 1, "#2a2d33");
    }
    for (let x = 2 + Math.floor(rnd() * 4); x < W - 2; x += 4 + Math.floor(rnd() * 5)) {
      if (Math.abs(x - cx) < 22) continue; // behind him
      leds.push({
        x,
        y: deskY + 6,
        c: rgb(LED_COLS[Math.floor(rnd() * LED_COLS.length)]),
        period: rnd() < 0.5 ? 0 : 600 + rnd() * 2400,
        phase: rnd() * 3000,
      });
    }

    buildReader();
    buildHolder();
    buildDesk();
  }

  /** The cassette reader: a chunky beige box on the desk, a door in its front. */
  function buildReader() {
    const dl = cx - DRIVE_HALF,
      dw = 2 * DRIVE_HALF,
      bot = deskY;
    R(dl - 1, driveTop - 1, dw + 2, bot - driveTop + 1, "#121317");
    R(dl, bot, dw + 1, 1, "#3b3e45"); // its shadow on the desk
    // the top face, with a vent
    R(dl, driveTop, dw, 3, "#cfc8b3");
    R(dl, driveTop, dw, 1, "#ece6d2");
    for (let x = cx - 8; x < cx + 8; x += 2) P(x, driveTop + 1, "#9e9680");
    // the front
    R(dl, driveTop + 3, dw, bot - driveTop - 3, "#a89e89");
    R(dl, driveTop + 3, dw, 1, "#7d7563");
    R(dl, driveTop + 3, 1, bot - driveTop - 3, "#c4b9a0");
    R(dl + dw - 1, driveTop + 3, 1, bot - driveTop - 3, "#857c69");
    R(dl, bot - 1, dw, 1, "#6e6655");
    R(dl + 1, bot - 3, dw - 2, 1, "#b3271f"); // a red stripe: JVA hardware
    // the door: a recess round it, lit along its bottom lip (its flap is drawn every frame)
    R(doorX - 1, doorY - 1, DOOR_W + 2, DOOR_H + 2, "#6e6655");
    R(doorX - 1, doorY + DOOR_H, DOOR_W + 2, 1, "#cbc0a6");
    R(doorX, doorY, DOOR_W, DOOR_H, "#07080a");
    // under it, on the left: the little screen (its contents are drawn every frame)
    R(cx - 18, driveTop + 13, 11, 5, "#1b1d21");
    R(cx - 17, driveTop + 14, 9, 3, "#071a0e");
    // on the right: EJECT, WRITE and two lights
    R(cx + 9, driveTop + 13, 4, 2, "#5d626b");
    R(cx + 9, driveTop + 13, 4, 1, "#a2a7b0");
    P(cx + 10, driveTop + 14, "#2b2e35");
    R(cx + 14, driveTop + 13, 5, 3, "#3a1a10");
    R(cx + 14, driveTop + 13, 5, 2, "#c2461f");
    R(cx + 14, driveTop + 13, 5, 1, "#ff7a45");
    R(cx + 9, driveTop + 17, 2, 1, "#2a2d33");
    R(cx + 14, driveTop + 17, 2, 1, "#2a2d33");
  }

  /** The cassette holder: a little upright stand on the desk, a shelf for each cassette. */
  function buildHolder() {
    const l = holderX,
      t = holderTop,
      w = HOLDER_W,
      bot = deskY;
    R(l - 1, t - 1, w + 2, bot - t + 1, "#0d0e11");
    R(l, bot, w + 1, 1, "#3b3e45"); // its shadow on the desk
    // thin sides and a dark back, matte like the console
    R(l, t, w, bot - t, "#24262c");
    R(l, t, 1, bot - t, "#3a3d44");
    R(l + w - 1, t, 1, bot - t, "#1c1e22");
    // the top cap and the base
    R(l, t, w, 1, "#3f434b");
    R(l, bot - 1, w, 1, "#34373e");
    for (let i = 0; i < N; i++) {
      // each place: dark inside (the cassette in it is drawn every frame), a thin shelf under it
      const y = casTop(i);
      R(casLeft(), y, CAS_W, CAS_H, "#0b0c0f");
      R(casLeft(), y, CAS_W, 1, "#17191d");
      R(l + 1, y + CAS_H, w - 2, 1, "#3a3d44");
    }
  }

  /** Everything else, a bit of a mess: on the desk, on the reader, on the holder and on the console's panel. */
  function buildDesk() {
    const b = deskY,
      fits = (x: number) => x >= x0;
    const note = (x: number, y: number, w: number, h: number, hex: string, hi: string, ink: string) => {
      R(x + 1, y + 1, w, h, "#1b1c20");
      R(x, y, w, h, hex);
      R(x, y, w, 1, hi);
      for (let yy = y + 2; yy < y + h - 1; yy += 2) R(x + 1, yy, Math.max(1, w - 3 - ((yy * 5) % 3)), 1, ink);
    };

    // --- the console's back panel ---
    // sticky notes, overlapping, one with a red tick
    note(stampX - 4, consoleTop + 7, 8, 7, "#d9c34a", "#f0dc6a", "#8a7a2a");
    P(stampX + 2, consoleTop + 11, "#c21a1a");
    note(stampX + 3, consoleTop + 11, 6, 6, "#e48aa6", "#f4b0c4", "#8c3a55");
    if (fits(cx - 49)) note(cx - 49, consoleTop + 6, 6, 6, "#7fc8e8", "#a8dcf2", "#2f6a86");
    // a little round gauge, its needle leaning right
    const gx = cx - 41;
    if (fits(gx - 3)) {
      R(gx - 2, consoleTop + 6, 5, 5, "#121317");
      R(gx - 1, consoleTop + 7, 3, 3, "#d8d4c8");
      P(gx, consoleTop + 8, "#121317");
      P(gx + 1, consoleTop + 7, "#c21a1a");
    }
    // three toggle switches, two up and one down, with their lights
    for (let k = 0; k < 3; k++) {
      const x = cx - 45 + k * 4;
      if (!fits(x)) continue;
      R(x, consoleTop + 15, 3, 3, "#1b1c20");
      P(x + 1, k === 1 ? consoleTop + 17 : consoleTop + 15, "#b6bbc4");
      G(x + 1, consoleTop + 13, 1, 1, k === 1 ? "#ff3b30" : "#3dff7a");
    }
    // a loose cable looping down the panel
    for (let k = 0; k < 9; k++) P(cx - 24 + Math.round(Math.sin(k / 2) * 1.5), consoleTop + 5 + k * 2, "#15161a");

    // --- on the reader: two spare cassettes, crooked, a mug and a little cactus ---
    R(cx - 10, driveTop - 3, 13, 3, "#2b2e35");
    R(cx - 9, driveTop - 2, 11, 1, "#a9a497");
    R(cx - 7, driveTop - 5, 12, 2, "#4a3f63");
    R(cx - 6, driveTop - 5, 10, 1, "#6b5a8a");
    // the mug (it steams)
    const mx = cx - 19,
      mt = driveTop - 7;
    R(mx, mt, 6, 7, "#b3271f");
    R(mx, mt, 6, 1, "#e0594f");
    R(mx + 1, mt, 4, 1, "#3b2416");
    R(mx, mt + 3, 6, 2, "#f0ece4");
    P(mx + 2, mt + 3, "#d6161c");
    R(mx + 6, mt + 2, 2, 1, "#b3271f");
    R(mx + 7, mt + 2, 1, 3, "#b3271f");
    R(mx + 6, mt + 4, 2, 1, "#b3271f");
    P(mx + 3, mt + 7, "#5a3b22"); // a coffee drip down the reader
    P(mx + 3, mt + 8, "#6b4a2c");
    mug = { x: mx + 2, y: mt - 1 };
    // the cactus in its pot
    R(cx + 11, driveTop - 3, 5, 3, "#a0522d");
    R(cx + 11, driveTop - 3, 5, 1, "#c46a3a");
    R(cx + 13, driveTop - 8, 2, 5, "#3f8a3a");
    P(cx + 12, driveTop - 6, "#3f8a3a");
    P(cx + 15, driveTop - 7, "#3f8a3a");
    P(cx + 13, driveTop - 8, "#6fc060");
    // a sticky note on the reader's corner and one on the holder
    note(cx + 15, driveTop + 3, 5, 5, "#e48aa6", "#f4b0c4", "#8c3a55");
    note(holderX + HOLDER_W - 8, holderTop - 4, 6, 5, "#d9c34a", "#f0dc6a", "#8a7a2a");

    // --- on the desk ---
    // the ink pad the rubber stamp stands on (the stamp itself: front canvas)
    R(stampX - 4, b - 3, 9, 3, "#2b2e35");
    R(stampX - 4, b - 3, 9, 1, "#6b707a");
    R(stampX - 3, b - 2, 7, 1, "#6d3fb8");
    R(stampX - 4, b, 10, 1, "#1d1f24");
    // a pencil cup, squeezed in beside the keyboard
    R(cx - 26, b - 5, 4, 5, "#3a3e46");
    R(cx - 26, b - 5, 4, 1, "#6b707a");
    R(cx - 26, b - 8, 1, 3, "#e8c13a");
    R(cx - 24, b - 9, 1, 4, "#c21a1a");
    R(cx - 23, b - 7, 1, 2, "#3355cc");
    // papers, if there is room: a stack, a crumpled ball on top, a sheet sliding off the edge
    const px = stampX - 18;
    if (fits(px)) {
      R(px + 1, b - 9, 11, 9, "#a9a497");
      R(px, b - 8, 11, 8, "#d8d4c8");
      for (let y = b - 6; y < b - 1; y += 2) R(px + 2, y, 4 + ((y * 7) % 5), 1, "#9a968c");
      P(px + 8, b - 7, "#c21a1a");
      R(px + 6, b - 11, 3, 2, "#e6e2d6");
      P(px + 7, b - 11, "#a9a497");
      R(px + 3, b + 1, 9, 2, "#cfcabb");
      R(px + 5, b + 3, 7, 1, "#bdb8a8");
      P(px + 5, b + 1, "#9a968c");
    }
    // another crumpled ball on the desk and a coffee ring by the stamp
    R(stampX + 6, b - 2, 2, 2, "#e6e2d6");
    P(stampX + 6, b - 2, "#a9a497");
    for (const [x, y] of [
      [stampX - 8, b - 1],
      [stampX - 7, b - 2],
      [stampX - 6, b - 2],
      [stampX - 5, b - 1],
    ])
      P(x, y, "#5a4632");
    // the reader's cable, trailing across the desk and over its edge
    for (let k = 0; k <= 10; k++) P(cx - 20 - k, b - (k % 4 === 0 ? 1 : 0), "#15161a");
    for (let k = 0; k < 6; k++) P(cx - 31 + (k % 2), b + 1 + k, "#15161a");
  }

  // ---------- light ----------
  function buildLight() {
    const n = W * H;
    L = { r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n) };
    const sl = x0 + 3,
      sr = x0 + CW - 4,
      st = scrTop + 3,
      sb = scrBot - 4,
      lcdX = cx - 13,
      lcdY = driveTop + 15;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x < sl ? sl - x : x > sr ? x - sr : 0,
          dy = y < st ? st - y : y > sb ? y - sb : 0,
          dd = Math.hypot(dx * 1.2, dy),
          s = 0.7 * Math.exp(-dd / 9) + 0.55 * Math.exp(-dd / 40),
          // the reader's little green screen lights the desk and his hair
          lcd = 0.4 * Math.exp(-Math.hypot(x - lcdX, (y - lcdY) * 1.3) / 9),
          ceil = 0.18 * Math.exp(-Math.max(0, y - hudRows) / 26),
          desk = y >= deskY - 2 && y <= deskY ? 0.22 : 0,
          p = y * W + x;
        L.r[p] = AMB[0] + s * 0.55 + lcd * 0.35 + ceil * 0.9 + desk * 0.9;
        L.g[p] = AMB[1] + s * 0.85 + lcd * 0.95 + ceil * 0.95 + desk * 0.95;
        L.b[p] = AMB[2] + s * 1.0 + lcd * 0.55 + ceil * 1.1 + desk * 1.1;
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
  function Lp(x: number, y: number, c: RGB, floor = 0.5) {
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
  function LR(x: number, y: number, w: number, h: number, c: RGB, floor?: number) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) Lp(x + xx, y + yy, c, floor);
  }
  function ER(x: number, y: number, w: number, h: number, c: RGB) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) E(x + xx, y + yy, c);
  }

  // ---------- cassettes ----------
  /**
   * Cassette i edge on, its top left at (left, top). `w`/`h` shrink it as it
   * goes in through the reader's door (and `dim` darkens it in there). In the
   * holder the label is left clear: its name is DOM, under this canvas.
   */
  function drawCas(
    i: number,
    left: number,
    top: number,
    o: { w?: number; h?: number; dim?: number; labelled?: boolean } = {},
  ) {
    const l = Math.round(left),
      t = Math.round(top),
      w = o.w ?? CAS_W,
      h = o.h ?? CAS_H,
      dim = o.dim ?? 0,
      tone = tones[i],
      f = (c: RGB): RGB => (dim ? mix(c, BLACK, dim) : c);
    for (let r = 0; r < h; r++)
      for (let c = 0; c < w; c++) {
        const edge = c === 0 || c === w - 1;
        let col: RGB,
          floor = 0.55; // lit like everything else on the desk
        if (r === 0) col = edge ? EDGE : tone.hi;
        else if (r === h - 1) col = edge ? EDGE : tone.deep;
        else if (edge) col = EDGE;
        else if (c < CAS_END) col = tone.c;
        else if (c >= w - CAS_END) col = c === w - 2 ? tone.deep : tone.c;
        else {
          if (o.labelled) continue;
          col = LABEL;
          floor = 0.55;
        }
        Lp(l + c, t + r, f(col), floor);
      }
    // out of the holder: its name is a scribble of pen on the label
    if (!o.labelled && h >= 5 && w > 2 * CAS_END + 6) {
      const y = t + (h >> 1),
        n = w - 2 * CAS_END - 4 - ((i * 5) % 7);
      for (let k = 0; k < n; k++) if ((k * 7 + i) % 5 !== 0) Lp(l + CAS_END + 2 + k, y, f(PEN), 0.55);
    }
    // the sticker on its left end once it's written: amber, after the reveal its result
    const m = marks[i],
      lamp = m !== "none" ? LAMP[m] : filedShown[i] ? LAMP.filed : null;
    if (!lamp || h < 5) return;
    const lit = !dim && (m === "correct" || m === "half" || (m === "none" && filedShown[i]));
    for (const [x, y] of [
      [l + 1, t + 2],
      [l + 2, t + 2],
      [l + 1, t + 3],
      [l + 2, t + 3],
    ]) {
      if (lit) E(x, y, lamp);
      else Lp(x, y, f(lamp), 0.55);
    }
    if (lit) {
      A(l, t + 2, lamp, 0.3);
      A(l + 1, t + 1, lamp, 0.3);
      A(l + 2, t + 1, lamp, 0.25);
      A(l + 1, t + 4, lamp, 0.25);
    }
  }

  /** The holder's places: each cassette in its own, or the dark place it left (over its DOM label). */
  function drawHolder() {
    for (let i = 0; i < N; i++) {
      const l = casLeft(),
        t = casTop(i);
      if (onRack[i]) {
        drawCas(i, l, t, { labelled: true });
        // the label (DOM, under this canvas) in the room's light: a see-through shade over it
        for (let r = 1; r < CAS_H - 1; r++)
          for (let c = CAS_END; c < CAS_W - CAS_END; c++) A(l + c, t + r, LABEL_SHADE, 0.38);
        continue;
      }
      for (let r = 0; r < CAS_H; r++)
        for (let c = 0; c < CAS_W; c++) Lp(l + c, t + r, r === 0 ? SLOT_TOP : SLOT_BACK, 0);
    }
  }

  /** The reader's door: a closed flap (with a window onto the cassette in it), or open while one goes in or out. */
  function drawDoor(now: number) {
    if (punch !== null || popped !== null) {
      ER(doorX, doorY, DOOR_W, DOOR_H, MOUTH);
      return;
    }
    LR(doorX, doorY, DOOR_W, DOOR_H, FLAP, 0.55);
    LR(doorX, doorY, DOOR_W, 1, FLAP_HI, 0.55);
    LR(doorX, doorY + DOOR_H - 1, DOOR_W, 1, FLAP_LO, 0.55);
    // its window: the loaded cassette's colour shows through the smoked plastic
    const wx = doorX + (DOOR_W >> 1) - 7,
      wy = doorY + 2;
    LR(wx - 1, wy - 1, 16, 5, FLAP_LO, 0.55);
    if (bedCrate !== null) {
      const tone = tones[bedCrate];
      LR(wx, wy, 14, 3, mix(tone.c, BLACK, 0.45), 0.8);
      LR(wx + 2, wy + 1, 10, 1, mix(LABEL, BLACK, 0.4), 0.8);
      // the reels turn while it reads or writes
      const busy = now - readAt < READ_MS || (writing !== null && now - writeAt < WRITE_MS);
      const spin = reduceMotion || !busy ? 0 : Math.floor(now / 90) % 2;
      Lp(wx + 3 + spin, wy + 1, PEN, 0.8);
      Lp(wx + 9 + spin, wy + 1, PEN, 0.8);
    } else LR(wx, wy, 14, 3, rgb("#141210"), 0.55);
  }

  // ---------- the reader's lights, the desk's moving bits ----------
  const GREEN = rgb("#4dff96"),
    GREEN_DIM = rgb("#11402a"),
    AMBER = rgb("#ffb020"),
    AMBER_DIM = rgb("#4a3008"),
    RED_LED = rgb("#ff3b30");
  function drawReader(now: number) {
    const LW = 9, // the little screen's width
      lx = cx - 17,
      ly = driveTop + 14,
      reading = bedCrate !== null && now - readAt < READ_MS,
      writingNow = writing !== null && now - writeAt < WRITE_MS;
    // the little screen: a progress bar while it reads (green) or writes (amber)
    if (reading || writingNow) {
      const k = writingNow ? (now - writeAt) / WRITE_MS : (now - readAt) / READ_MS,
        on = writingNow ? AMBER : GREEN,
        off = writingNow ? AMBER_DIM : GREEN_DIM,
        n = Math.round(LW * clamp(k, 0, 1));
      for (let x = 0; x < LW; x++) {
        E(lx + x, ly, off);
        E(lx + x, ly + 1, x < n ? on : off);
        E(lx + x, ly + 2, off);
      }
    } else if (bedCrate !== null) {
      // a cassette is in: its data scrolls by
      const shift = reduceMotion ? 0 : Math.floor(now / 160);
      for (let x = 0; x < LW; x++) {
        E(lx + x, ly, (x + shift) % 5 < 3 ? GREEN : GREEN_DIM);
        E(lx + x, ly + 1, GREEN_DIM);
        E(lx + x, ly + 2, (x * 7 + shift) % 6 < 2 ? GREEN : GREEN_DIM);
      }
      E(lx, ly + 1, GREEN);
      E(lx + 1, ly + 1, GREEN);
    } else {
      // empty: a blinking cursor
      for (let x = 0; x < LW; x++) for (let y = 0; y < 3; y++) E(lx + x, ly + y, GREEN_DIM);
      if (reduceMotion || Math.floor(now / 500) % 2 === 0) {
        E(lx + 1, ly + 1, GREEN);
        E(lx + 2, ly + 1, GREEN);
      }
    }
    // the lights: green while a cassette is in (fast while it reads), red while it writes
    const g = bedCrate !== null && (!reading || Math.floor(now / 70) % 2 === 0);
    ER(cx + 9, driveTop + 17, 2, 1, g ? GREEN : GREEN_DIM);
    const r = writingNow && Math.floor(now / 90) % 2 === 0;
    ER(cx + 14, driveTop + 17, 2, 1, r ? RED_LED : rgb("#3a1010"));
    if (g) A(cx + 9, driveTop + 16, GREEN, 0.3);
    if (r) A(cx + 14, driveTop + 16, RED_LED, 0.35);
    drawDoor(now);
  }

  function drawDesk(now: number) {
    for (const l of leds) {
      const on = l.period === 0 || (now + l.phase) % l.period < l.period * 0.55;
      E(l.x, l.y, on ? l.c : [38, 24, 26]);
    }
    drawStamp({ x: stampX, y: deskY - 6 }, 1);
    if (mug && !reduceMotion)
      for (let k = 0; k < 3; k++) {
        const ph = (now / 1100 + k / 3) % 1,
          x = mug.x + Math.round(Math.sin(ph * 7 + k * 2) * 1.2) + (k % 2),
          y = Math.round(mug.y - ph * 9);
        A(x, y, [230, 230, 235], 0.35 * (1 - ph));
      }
  }

  /** The big rubber stamp: a red knob, a wooden handle, a purple pad. `h` is the handle. */
  function drawStamp(h: Pt, s: number) {
    const x = Math.round(h.x),
      y = Math.round(h.y),
      u = (v: number) => Math.max(1, Math.round(v * s));
    LR(x - u(1), y - u(3), u(3), u(2), rgb("#c21a1a"), 0.7);
    Lp(x - u(1), y - u(3), rgb("#ff6b5a"), 0.7);
    LR(x, y - u(1), 1, u(3), rgb("#a07e60"), 0.6);
    LR(x - u(4), y + u(2), u(9), u(2), rgb("#2b2e35"), 0.5);
    LR(x - u(4), y + u(2), u(9), 1, rgb("#6b707a"), 0.5);
  }

  /** His keyboard, on the desk in front of the reader: its gaps glow, and Enter flashes when he hits it. */
  const KEY_TOP = rgb("#b9bcc4"),
    KEY = rgb("#8d919a"),
    KEY_GAP = rgb("#15161a"),
    GLOWS = ["#ff3b6b", "#ffb020", "#3dff7a", "#59c8ff", "#a46bff"].map(rgb);
  function drawKeys(now: number) {
    const w = 2 * KEYS_HALF,
      l = cx - KEYS_HALF,
      t = deskY - 6,
      shift = reduceMotion ? 0 : now / 140;
    LR(l - 1, t - 1, w + 2, 7, EDGE, 0.5);
    LR(l, t, w, 1, rgb("#4d525b"), 0.5); // its back edge
    for (let r = 1; r <= 3; r++) {
      const y = t + r,
        off = r === 2 ? 1 : r === 3 ? 2 : 0;
      for (let c = 0; c < w; c++) {
        const x = l + c,
          space = r === 3 && Math.abs(x - cx) < 9;
        if (!space && (c + off) % 3 === 2) {
          Lp(x, y, KEY_GAP, 0.5);
          A(x, y, GLOWS[Math.floor((c + shift) / 6) % GLOWS.length], 0.4);
        } else Lp(x, y, r === 1 ? KEY_TOP : KEY, 0.5);
      }
    }
    LR(l, t + 4, w, 1, rgb("#1d1f24"), 0.5); // its front edge
    // Enter: orange, and lit for a moment once the stamp is typed in
    const e = enterKey(),
      lit = act !== null && now - act.t0 >= ST.hit && now - act.t0 < ST.hit + 350;
    for (const [x, y] of [
      [e.x - 1, t + 1],
      [e.x, t + 1],
      [e.x + 1, t + 1],
      [e.x, t + 2],
      [e.x + 1, t + 2],
    ]) {
      if (lit) E(x, y, rgb("#ffb27a"));
      else Lp(x, y, rgb("#d2551f"), 0.55);
    }
    if (lit) for (let k = -2; k <= 3; k++) A(e.x + k, t, rgb("#ff7a45"), 0.35);
  }

  // ---------- the astronaut, from behind ----------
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

  function drawPilot(p: Posture) {
    mask.fill(0);
    const s = p.body.s,
      X = Math.round(p.body.x),
      T = Math.round(p.body.top),
      sc = (v: number) => Math.round(v * s),
      sz = (v: number) => Math.max(1, Math.round(v * s)),
      m = (dx: number, dy: number, w: number, h: number, id: number) =>
        M(X + sc(dx), T + sc(dy), sz(w), sz(h), id),
      glove = (h: Pt) => M(Math.round(h.x) - sc(2), Math.round(h.y), Math.max(2, sz(4)), Math.max(2, sz(3)), 8),
      ty = 13, // the top of his back, from the top of his head
      tn = p.turn;
    // arms first: his back and head hide where they pass behind them
    for (const side of [-1, 1]) {
      const h = p.hands[side < 0 ? 0 : 1],
        hx = Math.round(h.x),
        hyy = Math.round(h.y),
        shx = X + sc(side * 14),
        shy = T + sc(ty + 3),
        // the elbow bends out and down, less as the arm stretches
        reach = Math.hypot(hx - shx, hyy - shy),
        bend = Math.max(2 * s, 9 * s - reach / 6),
        ex = Math.round((shx + hx) / 2 + side * bend),
        ey = Math.round((shy + hyy) / 2 + bend * 0.6);
      limb(ex, ey, hx, hyy + sc(2), Math.max(3, sz(5)), 2);
      limb(shx, shy, ex, ey, Math.max(3, sz(6)), 2);
      glove(h);
    }
    // legs and boots: under the bar at the console, seen when he rises onto his toes
    m(-9, ty + 24, 7, 13, 1);
    m(2, ty + 24, 7, 13, 1);
    m(-10, ty + 37, 8, 3, 9);
    m(2, ty + 37, 8, 3, 9);
    // his back, his belt
    BACK.forEach((hw, r) => m(-hw, ty + r, hw * 2 + 1, 1, 1));
    m(-15, ty + 22, 31, 2, 5);
    // the jetpack on his back, its straps over his shoulders
    m(-6, ty, 2, 6, 9);
    m(5, ty, 2, 6, 9);
    m(-7, ty + 6, 15, 13, 10);
    m(-6, ty + 19, 3, 2, 9);
    m(4, ty + 19, 3, 2, 9);
    m(-14, ty + 3, 4, 3, 7); // JVA patch on the shoulder
    // gloves up in front of him go over his back (not his head)
    for (const h of p.hands) if (h.y < T + sc(ty + 6)) glove(h);
    // neck, suit ring, head
    m(tn - 5, 11, 11, 3, 4);
    m(-8, ty - 2, 17, 1, 5);
    m(-9, ty - 1, 19, 1, 5);
    HEAD.forEach((hw, r) => m(tn - hw, r - 1, hw * 2 + 1, 1, 3));
    m(tn - 5, 11, 11, 1, 4); // nape
    m(tn - 9, 4, 1, 3, 4); // ears
    m(tn + 9, 4, 1, 3, 4);
    // a hand cupping the back of his head (lounging on his break)
    p.hands.forEach((h, k) => {
      if (p.over?.[k]) glove(h);
    });

    // shade: lit from the screen above, so only his edges catch the light
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x,
          id = mask[i];
        if (!id) continue;
        const rim =
          mask[i - W] === 0 ||
          mask[i - W - 1] === 0 ||
          mask[i - W + 1] === 0 ||
          (SIDE_RIM.has(id) && (mask[i - 1] === 0 || mask[i + 1] === 0));
        const mid = !rim && SIDE_RIM.has(id) && y > 1 && mask[i - 2 * W] === 0;
        let hex = rim ? MATS[id][1] : mid ? MIDS[id] : MATS[id][0];
        if (id === 3 && !rim && (x * 3 + y * 5) % 7 === 0) hex = "#1d1e24"; // hair strands
        const c = rgb(hex),
          f = rim ? 1.3 : 1,
          q = i * 4;
        d[q] = Math.min(255, c[0] * (Math.max(L.r[i] * f, PILOT_LIGHT) + alarmK));
        d[q + 1] = c[1] * Math.max(L.g[i] * f, PILOT_LIGHT) * (1 - alarmK * 0.4);
        d[q + 2] = c[2] * Math.max(L.b[i] * f, PILOT_LIGHT) * (1 - alarmK * 0.4);
        d[q + 3] = 255;
      }

  }

  // ---------- what he does next ----------
  function plan(now: number) {
    steps = [];
    stepOn = false;
    // back from his break: the cup goes back on its shelf under the desk first
    if (cupInHand) {
      steps = [{ hand: 1, to: cupShelf, tol: 2.5, done: () => (cupInHand = false) }];
      return;
    }
    // a cassette the reader pushed out: he takes it by its end and pulls it out towards him
    if (popped !== null) {
      const i = popped;
      steps = [
        {
          hand: 1,
          to: () => grip(doorCas().x, doorCas().y),
          tol: 0.8,
          wait: (t) => t - popAt >= POP_MS,
          done: () => {
            popped = null;
            carry = i;
          },
        },
        { hand: 1, to: () => gripOut(doorCas().x, doorCas().y), tol: 2.5 },
      ];
      return;
    }
    // a cassette in his hand goes somewhere first: the reader if it's the one
    // wanted (lined up with the door, then punched in), else back into its place
    if (carry !== null) {
      const i = carry;
      if (i === wanted && bedCrate === null) {
        steps = [
          {
            hand: 1,
            to: () => gripOut(doorCas().x, doorCas().y),
            tol: 2.5,
            valid: () => wanted === i,
          },
          {
            hand: 1,
            to: () => grip(doorCas().x, doorCas().y),
            tol: 0.8,
            valid: () => wanted === i,
          },
          {
            // the punch: his hand follows it in through the door
            hand: 1,
            to: () => ({ x: doorCas().x + CAS_W - 7, y: doorCas().y + 1 }),
            tol: 1.5,
            start: () => (punch = { i, t0: clock }),
            wait: (t) => t - (punch?.t0 ?? t) >= PUNCH_MS,
            done: (t) => {
              punch = null;
              carry = null;
              readAt = t;
              setBed(i);
            },
          },
        ];
      } else {
        steps = [
          { hand: 1, to: () => gripOut(casLeft(), casTop(i)), tol: 2.5 },
          {
            hand: 1,
            to: () => grip(casLeft(), casTop(i)),
            tol: 0.7,
            done: () => {
              carry = null;
              onRack[i] = true;
            },
          },
        ];
      }
      return;
    }
    // the cassette in the reader has both answers: write it
    if (bedCrate !== null && slipPending.has(bedCrate)) {
      const i = bedCrate;
      steps = [
        {
          hand: 1,
          to: writeBtn,
          tol: 0.8,
          hold: 80,
          done: (t) => {
            writeAt = t;
            writing = i;
          },
        },
        {
          hand: 1,
          to: () => restHand(1),
          tol: 2.5,
          wait: (t) => t - writeAt >= WRITE_MS,
          done: () => {
            slipPending.delete(i);
            filedShown[i] = true;
            writing = null;
          },
        },
      ];
      return;
    }
    // cassettes he isn't about to handle: just show them written
    for (const i of [...slipPending])
      if (i !== bedCrate && i !== wanted) {
        slipPending.delete(i);
        filedShown[i] = true;
      }
    if (stampReq && !(wanted !== null && slipPending.has(wanted))) {
      const onImpact = stampReq;
      stampReq = null;
      act = { t0: now, hit: false, onImpact };
      return;
    }
    if (wanted !== null && bedCrate !== wanted) {
      // another cassette is in the reader: eject it first
      if (bedCrate !== null) {
        const i = bedCrate;
        steps = [
          {
            hand: 1,
            to: ejectBtn,
            tol: 0.8,
            hold: 50,
            done: (t) => {
              popped = i;
              popAt = t;
              setBed(null);
            },
          },
        ];
        return;
      }
      // reach over to the holder and pull the wanted cassette out of its place
      const i = wanted;
      steps = [
        {
          hand: 1,
          to: () => grip(casLeft(), casTop(i)),
          tol: 0.7,
          hold: 30,
          valid: () => wanted === i && onRack[i],
          done: () => {
            onRack[i] = false;
            carry = i;
          },
        },
        { hand: 1, to: () => gripOut(casLeft(), casTop(i)), tol: 2.5 },
      ];
    }
  }

  /** Puts everything where it ends up, with no animation (reduced motion). */
  function settle() {
    if (popped !== null) {
      onRack[popped] = true;
      popped = null;
    }
    if (carry !== null) {
      onRack[carry] = true;
      carry = null;
    }
    punch = null;
    if (wanted !== null && bedCrate !== wanted) {
      if (bedCrate !== null) onRack[bedCrate] = true;
      onRack[wanted] = false;
      setBed(wanted);
    }
    for (const i of slipPending) filedShown[i] = true;
    slipPending.clear();
    writing = null;
    if (stampReq) {
      const cb = stampReq;
      stampReq = null;
      cb();
    }
    steps = [];
    stepOn = false;
    act = null;
    restPose();
  }

  function restPose() {
    if (onBreak) {
      cupInHand = true;
      Object.assign(hands[0], behindHead(), { vx: 0, vy: 0 });
      Object.assign(hands[1], cupRest(), { vx: 0, vy: 0 });
      Object.assign(body, { x: 0, y: -BREAK_SLOUCH, vx: 0, vy: 0 });
      return;
    }
    cupInHand = false;
    for (const k of [0, 1]) Object.assign(hands[k], restHand(k), { vx: 0, vy: 0 });
    Object.assign(body, { x: 0, y: 0, vx: 0, vy: 0 });
  }

  /** One frame of his break: leaning back, coffee, the odd stretch. */
  function breakTime(now: number, dt: number) {
    const goal = [behindHead(), cupRest()];
    let rise = -BREAK_SLOUCH;
    if (!cupInHand) {
      // first he reaches down for his cup
      goal[1] = cupShelf();
      if (Math.hypot(hands[1].x - goal[1].x, hands[1].y - goal[1].y) < 2.5) {
        cupInHand = true;
        nextSip = now + 1500 + Math.random() * 1500;
      }
    } else {
      if (now > nextSip && now > sipUntil && now > stretchUntil) {
        if (Math.random() < 0.28) stretchUntil = now + 1700;
        else sipUntil = now + 1200;
        nextSip = now + 3800 + Math.random() * 4200;
      }
      if (now < sipUntil) {
        // the cup to his mouth (behind his head, from here), head tipped back
        goal[1] = { x: cx + 4, y: hy + 6 };
        rise += 1;
        headTurn = 0;
      } else if (now < stretchUntil) {
        // arms up high, a big stretch, then back to lounging
        goal[0] = { x: cx - 13, y: hy - 11 };
        goal[1] = { x: cx + 13, y: hy - 11 };
        rise += 2;
        headTurn = 0;
      } else if (now > turnUntil) {
        headTurn = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1;
        turnUntil = now + 1500 + Math.random() * 3000;
      }
    }
    springTo(body, 0, rise, BODY_W * 0.6, dt);
    springTo(hands[0], goal[0].x, goal[0].y, HAND_W * 0.7, dt);
    springTo(hands[1], goal[1].x, goal[1].y, HAND_W * 0.7, dt);
  }

  /** His takeaway cup, held in his right hand (drawn before him: his head hides it when he sips). */
  const CUP_LID = rgb("#e9e4da"),
    CUP = rgb("#f4f1ea"),
    SLEEVE = rgb("#8a5a33");
  function drawCup(now: number) {
    const h = hands[1],
      x = Math.round(h.x) - 2,
      y = Math.round(h.y) - 5;
    LR(x - 1, y, 6, 1, CUP_LID, 0.55);
    LR(x, y + 1, 4, 5, CUP, 0.55);
    LR(x, y + 3, 4, 2, SLEEVE, 0.55);
    Lp(x + 1, y + 1, WHITE, 0.6);
    if (reduceMotion || now < sipUntil || now < stretchUntil) return;
    for (let k = 0; k < 3; k++) {
      const ph = (now / 1100 + k / 3) % 1;
      A(x + 1 + Math.round(Math.sin(ph * 7 + k * 2) * 1.2) + (k % 2), Math.round(y - 1 - ph * 8), [230, 230, 235], 0.35 * (1 - ph));
    }
  }

  // ---------- one step of time ----------
  function update(now: number, dt: number) {
    clock = now;
    if (reduceMotion) {
      settle();
      return;
    }
    if (act) {
      // the stamp: he types it in, raises his right hand and hits Enter
      const ms = now - act.t0,
        goal = [restHand(0), restHand(1)];
      if (ms < ST.typed) goal.splice(0, 2, typeAt(0, now, true), typeAt(1, now, true));
      else if (ms < ST.hit) goal[1] = { x: enterKey().x + 1, y: enterKey().y - 8 };
      else goal[1] = enterKey();
      headTurn = 0;
      springTo(body, 0, ms >= ST.typed && ms < ST.hit ? 1 : 0, BODY_W, dt);
      for (const k of [0, 1]) springTo(hands[k], goal[k].x, goal[k].y, TYPE_W, dt);
      if (ms >= ST.hit && !act.hit) {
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
      if (ms >= ST.end) act = null;
      return;
    }
    // on a break once his hands are free; a tapped cassette waits until it's over
    if (onBreak && !steps.length && carry === null && popped === null && punch === null) {
      breakTime(now, dt);
      return;
    }
    if (!steps.length) plan(now);
    if (act) return;
    const goal = [restHand(0), restHand(1)];
    let st: Step | undefined = steps[0];
    if (st?.valid && !st.valid()) {
      steps = [];
      stepOn = false;
      st = undefined;
    }
    if (st) {
      if (!stepOn) {
        stepOn = true;
        arrived = 0;
        st.start?.();
      }
      goal[st.hand] = st.to();
    }
    // he leans towards what he reaches for, and rises onto his toes when it's high
    let lean = 0,
      rise = 0;
    if (st) {
      const g = goal[st.hand],
        shx = cx + (st.hand ? 14 : -14),
        shy = hy + 16,
        need = Math.hypot(g.x - shx, shy - g.y);
      rise = clamp(need - REACH, 0, MAX_RISE);
      lean = clamp((g.x - cx) * 0.18, -8, 8);
      headTurn = 0;
    } else if (now > turnUntil && now > typeUntil) {
      // idle: he glances around now and then
      headTurn = Math.random() < 0.45 ? 0 : Math.random() < 0.5 ? -1 : 1;
      turnUntil = now + 1200 + Math.random() * 2600;
    }
    // nothing to do: now and then a little burst of typing
    if (!st && now > typeNext) {
      typeUntil = now + 500 + Math.random() * 900;
      typeNext = typeUntil + 2500 + Math.random() * 5000;
    }
    const typing = !st && now < typeUntil;
    if (typing) {
      goal[0] = typeAt(0, now, false);
      goal[1] = typeAt(1, now, false);
      headTurn = 0;
    }
    springTo(body, lean, rise, BODY_W, dt);
    for (const k of [0, 1]) springTo(hands[k], goal[k].x, goal[k].y, typing ? TYPE_W : HAND_W, dt);

    if (st && stepOn) {
      const h = hands[st.hand],
        g = goal[st.hand],
        dist = Math.hypot(h.x - g.x, h.y - g.y),
        speed = Math.hypot(h.vx, h.vy);
      if (!arrived && dist < st.tol && (st.tol > 1.5 || speed < 30)) arrived = now;
      if (arrived && now - arrived >= (st.hold ?? 0) && (!st.wait || st.wait(now))) {
        st.done?.(now);
        steps.shift();
        stepOn = false;
      }
    }
  }

  function posture(now: number): Posture {
    const breath = !reduceMotion && !steps.length && !act && Math.sin(now / (onBreak ? 900 : 600)) > 0.4 ? 1 : 0;
    // a hand up by the back of his head is behind it, from where we stand
    const over = [0, 1].map((k) => onBreak && hands[k].y < hy + 5 && Math.abs(hands[k].x - cx) < 9 && !(k === 1 && now < sipUntil));
    return {
      body: { x: cx + body.x, top: hy - body.y + breath, s: 1 },
      hands: [hands[0], hands[1]],
      turn: headTurn,
      over,
    };
  }

  // ---------- frame ----------
  function render(now: number) {
    if (!img) return;
    d.fill(0);
    alarmK = alarm ? (reduceMotion ? 0.12 : 0.06 + 0.12 * Math.max(0, Math.sin(now / 160))) : 0;
    const p = posture(now);

    drawHolder();
    drawReader(now);
    const dc = doorCas();
    if (popped !== null) {
      // it comes out of the door towards us: bigger and lighter as it comes
      const k = popK(now),
        g = clamp(k, 0, 1),
        w = CAS_W - 2 * Math.round((1 - g) * 4),
        h = CAS_H - Math.round((1 - g) * 3);
      drawCas(popped, dc.x + ((CAS_W - w) >> 1), dc.y + ((CAS_H - h) >> 1) + (k > 1.04 ? 1 : 0), {
        w,
        h,
        dim: (1 - g) * 0.6,
      });
    }
    if (punch !== null) {
      // punched in: smaller and darker as it goes into the reader
      const k = clamp((now - punch.t0) / PUNCH_MS, 0, 1),
        w = CAS_W - 2 * Math.round(k * 4),
        h = CAS_H - Math.round(k * 3);
      if (k < 1) drawCas(punch.i, dc.x + ((CAS_W - w) >> 1), dc.y + ((CAS_H - h) >> 1), { w, h, dim: k * 0.6 });
    }
    drawDesk(now);
    drawKeys(now);
    if (carry !== null && punch?.i !== carry) {
      const h = p.hands[1];
      drawCas(carry, Math.round(h.x) - (CAS_W - 2), Math.round(h.y) - 2);
    }
    if (cupInHand) drawCup(now);
    drawPilot(p);
    // sparkles round the stamp as it appears on the card
    dust = dust.filter((q) => now - q.born < 420);
    for (const q of dust) {
      const t = (now - q.born) / 1000;
      A(q.x + q.vx * t, q.y + q.vy * t, q.c, 1 - (now - q.born) / 420);
    }
    drawBeacon(now);
    fctx!.putImageData(img, 0, 0);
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

    // from the bottom up: his shoulders just above the bar, the desk at his
    // jaw with the reader and the holder on it, the console, then the screen
    hudRows = Math.ceil(hud.offsetHeight / PX);
    const barTop = rows - Math.ceil(bar.offsetHeight / PX);
    hy = barTop - 6 - 13;
    deskY = hy + 7;
    driveTop = deskY - DRIVE_H;
    consoleTop = driveTop - 4;
    holderTop = deskY - HOLDER_H;
    scrBot = Math.min(consoleTop, holderTop) - 3;
    cardY = hudRows + 2;
    scrTop = cardY + CARD_H + 3;

    CW = Math.min(cols - 4, MAX_CONTENT_W);
    x0 = Math.floor((cols - CW) / 2);
    cx = x0 + Math.floor(CW / 2);
    doorX = cx - (DOOR_W >> 1);
    doorY = driveTop + 5;
    // the holder stands right of the reader (on a very narrow phone it tucks in front of its edge)
    holderX = Math.min(cx + DRIVE_HALF + 2, W - HOLDER_W - 1);
    cardX = x0;
    cardW = CW - BEACON_W;
    beaconX = x0 + CW - Math.floor(BEACON_W / 2);
    beaconY = cardY + 5;
    stampX = cx - 31;
    const slot = { x: cardX + 3, y: cardY + 3, s: CARD_H - 6 };
    slotCX = slot.x + slot.s / 2;
    slotCY = slot.y + slot.s / 2;

    bg = new Uint8ClampedArray(W * H * 3);
    mask = new Uint8Array(W * H);
    img = fctx!.createImageData(W, H);
    d = img.data;
    buildRoom();
    buildLight();
    paintBack();
    // a new size: whatever was in his hands goes back to its place, and he
    // stands at rest (he plans again from there)
    if (popped !== null) {
      onRack[popped] = true;
      popped = null;
    }
    if (carry !== null) {
      onRack[carry] = true;
      carry = null;
    }
    punch = null;
    if (act) {
      if (!act.hit) act.onImpact();
      act = null;
    }
    writing = null;
    steps = [];
    stepOn = false;
    restPose();

    const box = (x: number, y: number, w: number, h: number): Box => ({
      left: x * PX,
      top: y * PX,
      width: w * PX,
      height: h * PX,
    });
    // each place in the holder is a tap area, out to the edge of the content
    const tapW = Math.max(HOLDER_W, x0 + CW + 2 - holderX);
    onLayout({
      card: box(cardX, cardY, cardW, CARD_H),
      slot: box(slot.x, slot.y, slot.s, slot.s),
      screen: box(x0 + 3, scrTop + 3, CW - 6, scrBot - scrTop - 6),
      crates: colors.map((_, i) => {
        const top = i === 0 ? holderTop : casTop(i),
          bot = i === N - 1 ? deskY : casTop(i) + PITCH;
        return box(holderX, top, tapW, bot - top);
      }),
      plates: colors.map((_, i) =>
        box(casLeft() + CAS_END, casTop(i) + 1, CAS_W - 2 * CAS_END, CAS_H - 2),
      ),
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
        // the first cassette is already in the reader when the page opens
        placed = true;
        onRack[i] = false;
        setBed(i);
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
    setBreak(on) {
      if (on === onBreak) return;
      onBreak = on;
      sipUntil = stretchUntil = 0;
      // already on his break when the page opens (before the first frame): no fetching the cup
      if (reduceMotion || last === 0) restPose();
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
      if (act && !act.hit) act.onImpact();
      stampReq?.();
      stampReq = null;
    },
  };
}
