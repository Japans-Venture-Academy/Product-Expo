// Shared by the pixel-art rooms inside the rocket (the badge cockpit and
// the fuel bay): colour parsing and the astronaut's materials.

export type RGB = readonly [number, number, number];

const colors = new Map<string, RGB>();
export function rgb(hex: string): RGB {
  let c = colors.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    colors.set(hex, c);
  }
  return c;
}

// Same room every visit: panels come from a seeded random sequence.
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Astronaut materials: [in shadow, rim lit]. He is seen from behind, facing
// the light, so only his edges catch it.
export const MAT: Record<number, readonly [string, string]> = {
  1: ["#394050", "#e9eef9"], // suit
  2: ["#333a4a", "#c9d1e2"], // sleeves
  3: ["#24180f", "#a07e60"], // hair
  4: ["#3a241d", "#d99f80"], // skin
  5: ["#3d414b", "#c3c8d2"], // suit neck ring
  6: ["#0f1013", "#3a3e47"], // chair
  7: ["#4a0c0c", "#ff4a3a"], // JVA patch
  8: ["#3b3f4d", "#f4f6ff"], // gloves
};
/** Materials that also catch light on their sides (head and shoulders). */
export const SIDE_RIM = new Set([1, 3]);
/** Halfway between shadow and rim: a second, softer row of light on top edges. */
export const MID: Record<number, string> = {};
for (const [id, [a, b]] of Object.entries(MAT)) {
  const x = rgb(a),
    y = rgb(b);
  MID[Number(id)] = "#" + x.map((v, i) => Math.round((v + y[i]) / 2).toString(16).padStart(2, "0")).join("");
}
