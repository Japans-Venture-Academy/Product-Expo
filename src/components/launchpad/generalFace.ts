// The General's portrait, 24 × 26 pixels, drawn on a small canvas and scaled up by CSS:
// a huge square head under a small cap, an angry brow, a thick veiny neck,
// traps up to his ears and bare shoulders either side of a green tank top.
// Used by the talk on the launch pad (GeneralTalk.tsx) and by the Internship
// Board (/internships), where the talk carries on.
// K outline, c/h/C cap, V brim, y/Y gold, v veins, s/S/T skin and muscle shading, n brows and shut eye,
// w/e open eye, x scar, b/B beard, m mouth, t teeth, u/U tank top, r medal ribbon.
export const FACE = [
  "........KKKKKKKK........",
  "......KKcchhhhccKK......",
  ".....KcccccyycccccK.....",
  "....KcccccyYYycccccK....",
  "....KCCCCCCyyCCCCCCK....",
  "..KVVVVVVVVVVVVVVVVVVK..",
  "..KSvSSSSSSSSSSSSSSvSK..",
  "..KsvsnnnnnSSnnxnnsvsK..",
  "..KsvsswesnssnnxnssvsK..",
  "..KsssSssssSTsxssSsssK..",
  "..KbbssSsssTTsxsSssbbK..",
  "..KbbbsBbbbbbbbbBsbbbK..",
  "..KbbbbbBmmmmmmBbbbbbK..",
  "..KbbbbbbbbbbbbbbbbbbK..",
  "..KbbbBbbbbbbbbbbBbbbK..",
  "...KbbbbbbBbbBbbbbbbK...",
  "..KsvKbbbbbbbbbbbbKvsK..",
  ".KSsvsKbbbbbbbbbbKsvsSK.",
  "KSssvssKBbbbbbbBKssvssSK",
  "KSssuuuuKBbbbbBKuuuussSK",
  "KSsvuuuuuuKBBKuuuuuuvsSK",
  "KSssuuuuuuuUUuuuuuuussSK",
  "KSssurryuuuUUuuuyuuussSK",
  "KSssuUUUUUuUUuUUUUUussSK",
  "KSssuuuuuuuUUuuuuuuussSK",
  "KSssuuuuuuuUUuuuuuuussSK",
];
export const FACE_W = 24;
export const FACE_H = 26;

// talking: he grits his teeth, then the mouth opens below them
const MOUTH_ROW = 12;
const MOUTH_OPEN = ["..KbbbbbBttttttBbbbbbK..", "..KbbbbbBmmmmmmBbbbbbK.."];
// blinking: his one open eye (row 8, columns 7-8) shuts like the scarred one
const EYE_ROW = 8;

export const FACE_COL: Record<string, string> = {
  K: "#16161d",
  c: "#2f5528",
  h: "#4f8a3f",
  V: "#0d0b18",
  C: "#1f3f1c",
  y: "#ffd84a",
  Y: "#b8860b",
  s: "#e8b48a",
  S: "#c48a63",
  T: "#a8704c",
  n: "#4a2a12",
  w: "#ffffff",
  e: "#16161d",
  x: "#d9474a",
  b: "#7a4a24",
  B: "#4f2c12",
  m: "#2a0f08",
  t: "#f4efe6",
  u: "#4a7a3d",
  U: "#2f5528",
  r: "#e91d1d",
};

export function drawFace(cv: HTMLCanvasElement | null, mouthOpen: boolean, blink = false) {
  const c = cv?.getContext("2d");
  if (!c) return;
  c.clearRect(0, 0, FACE_W, FACE_H);
  FACE.forEach((rowStr, y) => {
    let row = mouthOpen && y >= MOUTH_ROW && y < MOUTH_ROW + 2 ? MOUTH_OPEN[y - MOUTH_ROW] : rowStr;
    if (blink && y === EYE_ROW) row = row.slice(0, 7) + "nn" + row.slice(9);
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
