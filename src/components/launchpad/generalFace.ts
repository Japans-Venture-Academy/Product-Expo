// The General's portrait, 24 × 26 pixels, drawn on a small canvas and scaled up by CSS:
// the General from the launch pad up close. Grey buzz cut, angry V brows over a
// hard glare, a square stubbled jaw, a thick veiny neck, and his full uniform:
// green tunic with a standing collar and gold pins, gold epaulettes, medals and buttons.
// Used by the talk on the launch pad (GeneralTalk.tsx) and by the Internship
// Board (/internships), where the talk carries on.
// K outline, g/G hair, s/S/T/H skin and shading, n brows, w/e eyes, j stubble,
// m mouth, t teeth, r open mouth and medal ribbon, R blue ribbon, v veins,
// u/U tunic, y/Y gold.
export const FACE = [
  "......KKKKKKKKKKKK......",
  ".....KgGgggGggGgggK.....",
  "....KgggGgggggGggggK....",
  "....KGgggggGggggggGK....",
  "....KsHHsssssssHHssK....",
  "....KsnnnssssssnnnsK....",
  "..KSKsssnnnTTnnnsssKSK..",
  "..KSKssweSsTTsSewssKSK..",
  "..KSKsSSSssTTssSSSsKSK..",
  "....KsHssssTTssssHsK....",
  "....KjsssSTTTTSsssjK....",
  "....KjjssmmmmmmssjjK....",
  "....KjjjmSssssSmjjjK....",
  ".....KjjjjSSSSjjjjK.....",
  "......KKjjjjjjjjKK......",
  ".....KSSvSSSSSSvSSK.....",
  "...KUUuKsvssssvsKuUUK...",
  "..KuuUyUKSssssSKUyUuuK..",
  ".KyyyyuUUKSSSSKUUuyyyyK.",
  "KYyYyuuuuuUyyUuuuuuyYyYK",
  "KuuuurRrRuuUyUuuuuuuuuuK",
  "KuUuuyUyUuuUUUuuuuuuUuuK",
  "KuUuuuuuuuuUyUuuuuuuUuuK",
  "KuUuuUUUUuuUUUuuUUUUUuuK",
  "KuUuuuuuuuuUyUuuuuuuUuuK",
  "KuUuuuuuuuuUUUuuuuuuUuuK",
];
export const FACE_W = 24;
export const FACE_H = 26;

// talking: he bares gritted teeth, then the mouth opens wide below them
const MOUTH_ROW = 11;
const MOUTH_OPEN = ["....KjjsmmttttmmsjjK....", "....KjjjmrrrrrrmjjjK...."];
// blinking: both eyes (row 7, columns 7-8 and 15-16) shut into a scowl
const EYE_ROW = 7;

export const FACE_COL: Record<string, string> = {
  K: "#16161d",
  g: "#8d8a86",
  G: "#6b6864",
  s: "#e8b48a",
  S: "#c48a63",
  T: "#a8704c",
  H: "#f6d3b0",
  n: "#2a1e16",
  w: "#ffffff",
  e: "#16161d",
  j: "#b98d6c",
  m: "#2a0f08",
  t: "#f4efe6",
  r: "#c8241f",
  R: "#4aa3ff",
  u: "#3c5a33",
  U: "#24361f",
  y: "#ffd84a",
  Y: "#b8860b",
};

export function drawFace(cv: HTMLCanvasElement | null, mouthOpen: boolean, blink = false) {
  const c = cv?.getContext("2d");
  if (!c) return;
  c.clearRect(0, 0, FACE_W, FACE_H);
  FACE.forEach((rowStr, y) => {
    let row = mouthOpen && y >= MOUTH_ROW && y < MOUTH_ROW + 2 ? MOUTH_OPEN[y - MOUTH_ROW] : rowStr;
    if (blink && y === EYE_ROW) row = row.slice(0, 7) + "nn" + row.slice(9, 15) + "nn" + row.slice(17);
    for (let x = 0; x < row.length; x++) {
      // his veins pulse redder while he shouts
      const ch = row[x];
      const col = ch === "v" ? (mouthOpen ? "#b23a2c" : "#9c4a3a") : FACE_COL[ch];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(x, y, 1, 1);
    }
  });
}

/** His mouth flaps every two letters while a line types out. */
export function mouthOpenAt(line: string, n: number): boolean {
  return n < line.length && n > 0 && line[n - 1] !== " " && Math.floor(n / 2) % 2 === 0;
}
