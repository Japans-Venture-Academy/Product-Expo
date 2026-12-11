// Pixel planets for the Timeline hologram (/timeline): one per timeline item,
// each a different kind of world, all in the hologram's greens and white.
// Each is built once from a few shapes (a shaded disc, craters, rings, bands,
// land, a flag), lit from the top left, with a bright rim so it reads as light.

// darkest to brightest; 5 is white
const TONES = ["#0b5c30", "#16a052", "#2ee07a", "#7dffb5", "#d4ffe6", "#ffffff"];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** CSS pixels per planet pixel. */
export const PLANET_PX = 2;

export type Planet = {
  /** Radius of the round body in CSS px: the rocket stops at its edge. */
  radius: number;
  /** Bounding box in planet pixels, around the body's centre (0, 0). */
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** One path per tone (empty when that tone isn't used). */
  paths: string[];
};

type Pixels = Map<string, [number, number, number]>;
const clamp = (t: number) => Math.max(0, Math.min(5, t));
const put = (px: Pixels, x: number, y: number, t: number) => px.set(`${x},${y}`, [x, y, clamp(t)]);

// A shaded ball of radius r at (cx, cy); `mark` changes the tone of a pixel (x, y relative to its centre).
function ball(px: Pixels, cx: number, cy: number, r: number, mark: (x: number, y: number, t: number) => number = (_x, _y, t) => t) {
  const rr = r + 0.5;
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d2 = x * x + y * y;
      if (d2 > rr * rr) continue;
      const nx = x / rr,
        ny = y / rr,
        nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lit = -0.55 * nx - 0.6 * ny + 0.58 * nz;
      const dither = (BAYER[((y + 32) & 3) * 4 + ((x + 32) & 3)] + 0.5) / 16 - 0.5;
      let t = Math.round((lit + 0.25) * 3.6 + dither * 0.6);
      t = Math.max(0, Math.min(4, t));
      if (d2 > (rr - 1.2) * (rr - 1.2)) t = Math.max(t, 2); // the glowing rim
      put(px, cx + x, cy + y, mark(x, y, t));
    }
}

const inBall = (x: number, y: number, r: number) => x * x + y * y <= (r + 0.5) * (r + 0.5);

// Craters: a dark dip with a bright lower-right lip.
function craters(list: [number, number, number][]) {
  return (x: number, y: number, t: number) => {
    for (const [cx, cy, cr] of list) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < cr) return t - 1;
      if (d < cr + 1 && x - cx + (y - cy) > 0) return t + 1;
    }
    return t;
  };
}

// A tilted ellipse band; `front` = the half in front of the planet.
function ring(px: Pixels, body: number, rx: number, ry: number, inner: number, tilt: number, tone: (e: number, x: number) => number | null, dotted = false) {
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  for (let y = -Math.ceil(rx); y <= Math.ceil(rx); y++)
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      const u = x * c + y * s,
        v = -x * s + y * c;
      const e = (u / rx) ** 2 + (v / ry) ** 2;
      const ei = (u / (rx * inner)) ** 2 + (v / (ry * inner)) ** 2;
      if (e > 1 || ei < 1) continue;
      if (inBall(x, y, body) && v < 0) continue; // behind the planet
      if (dotted && (x + y) % 2) continue;
      const t = tone(e, x);
      if (t !== null) put(px, x, y, t);
    }
}

function build(r: number, draw: (px: Pixels) => void): Planet {
  const px: Pixels = new Map();
  draw(px);
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  const paths = TONES.map(() => "");
  for (const [x, y, t] of px.values()) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
    paths[t] += `M${x} ${y}h1v1h-1z`;
  }
  return { radius: (r + 0.5) * PLANET_PX, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1, paths };
}

// In timeline order: a small cratered moon, a ringed giant, a banded gas
// giant with a storm, a planet with its own moon, a world with continents,
// and the destination with a flag on top.
export const PLANETS: readonly Planet[] = [
  build(6, (px) =>
    ball(
      px,
      0,
      0,
      6,
      craters([
        [-2, -2, 1.6],
        [2, 2, 2.1],
        [3, -3, 1],
        [-3, 3, 1],
      ]),
    ),
  ),
  build(6, (px) => {
    ball(px, 0, 0, 6, (x, y, t) => (y === -2 || y === 3 ? t + 1 : t));
    ring(px, 6, 11.5, 3.4, 0.68, -0.32, (e) => (e > 0.82 ? 3 : e > 0.7 ? 5 : 4));
  }),
  build(8, (px) =>
    ball(px, 0, 0, 8, (x, y, t) => {
      const sx = x - 3,
        sy = y - 3;
      const spot = (sx / 2.4) ** 2 + (sy / 1.3) ** 2;
      if (spot <= 1) return spot < 0.4 ? 5 : 4;
      if (spot <= 1.8) return t - 1;
      // light and dark stripes, gently wavy
      const band: Record<number, number> = { [-6]: 2, [-5]: 2, [-3]: -1, [-2]: -1, 0: 1, 1: 1, 4: -1, 5: -1, 7: 1 };
      return t + (band[y + Math.round(Math.sin(x * 0.7) * 0.6)] ?? 0);
    }),
  ),
  build(6, (px) => {
    ball(px, 0, 0, 6);
    ring(px, 6, 10, 3.6, 0.84, -0.4, () => 3, true);
    ball(px, 8, -6, 2);
  }),
  build(7, (px) => {
    const land: [number, number, number][] = [
      [-3, -2, 2.8],
      [-1, -4, 2],
      [3, 2, 2.6],
      [4, 4, 1.6],
      [-4, 4, 1.4],
    ];
    ball(px, 0, 0, 7, (x, y, t) => {
      if ((y === -1 && x >= 1 && x <= 4) || (y === 5 && x >= -2 && x <= 0)) return 5; // clouds
      return land.some(([cx, cy, cr]) => Math.hypot(x - cx, y - cy) < cr) ? t + 2 : t - 1;
    });
  }),
  build(6, (px) => {
    ball(px, 0, 0, 6, craters([[2, 2, 1.6], [-3, 1, 1]]));
    for (let y = -13; y <= -6; y++) put(px, 0, y, 5); // the pole
    for (let y = -13; y <= -10; y++)
      for (let x = 1; x <= 6; x++) if (!(x === 6 && (y === -12 || y === -11))) put(px, x, y, y === -13 ? 5 : 4);
  }),
];

export function PlanetArt({ planet }: { planet: Planet }) {
  const { x0, y0, w, h, paths } = planet;
  return (
    <svg
      className="tlf-planet-art"
      viewBox={`${x0} ${y0} ${w} ${h}`}
      width={w * PLANET_PX}
      height={h * PLANET_PX}
      style={{ left: x0 * PLANET_PX, top: y0 * PLANET_PX }}
      shapeRendering="crispEdges"
    >
      {paths.map((d, t) => d && <path key={t} d={d} fill={TONES[t]} />)}
    </svg>
  );
}
