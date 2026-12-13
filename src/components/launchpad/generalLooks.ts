// The General on the launch pad: 13 × 16 pixels (a head taller than the
// astronaut and twice as broad), facing right; scene.ts draws a dark outline
// round him. Grey buzz cut, angry brows and a hard mouth, in full uniform: a
// green tunic with long sleeves and gold cuffs, gold epaulettes, a gold collar
// pin, medals and buttons, a belt, trousers and boots. While he shouts he
// punches a fist into his palm, in turn with standing.

export type GenLook = { col: Record<string, string>; stand: string[]; walk: string[]; pose: string[] };

const W = 13;
// pad every row to the full width, so a short row can't read as filled pixels
const fix = (rows: string[]) => rows.map((r) => (r + ".".repeat(W)).slice(0, W));
const swap = (rows: string[], at: Record<number, string>) => fix(rows.map((r, i) => at[i] ?? r));

// g hair, b brows, s/S/H skin, k eyes and boots, m mouth, r open mouth and medal,
// y gold, R blue medal, u/U tunic, B belt, Y buckle, p trousers
const STAND = fix([
  "....ggggg....",
  "...ggggggg...",
  "...bbsssbb...",
  "...sbkskbs...",
  "...SsmmmsS...",
  "....SsssS....",
  "yyyuuuyuuuyyy",
  "uuuuryRuuuuuu",
  "uuUuuuyuuuUuu",
  "uuUuuuuuuuUuu",
  "yyU.uuyuu.Uyy",
  "ss..BBYBB..ss",
  "....ppppp....",
  "....pp.pp....",
  "....pp.pp....",
  "...kkk.kkk...",
]);

export const GENERAL_LOOK: GenLook = {
  col: {
    g: "#8d8a86",
    b: "#2a1e16",
    s: "#e2a679",
    S: "#b5794f",
    H: "#f6c79c",
    k: "#16131b",
    m: "#4a1c18",
    r: "#e0302a",
    y: "#ffd84a",
    R: "#4aa3ff",
    u: "#3c5a33",
    U: "#24361f",
    B: "#2a1a10",
    Y: "#ffd84a",
    p: "#2c3f27",
  },
  stand: STAND,
  walk: fix([...STAND.slice(0, 12), "....ppppp....", "...pp...pp...", "..pp.....pp..", ".kkk.....kkk."]),
  // shouting: mouth open, his fist slams into his palm in front of his chest
  pose: swap(STAND, {
    4: "...SmrrrmS...",
    8: "uuUussssuUuu.",
    9: "uuUuusssUuu..",
    10: "yyU.uuyuu.U..",
    11: "ss..BBYBB....",
  }),
};
export const GEN_LOOK_H = 16;
