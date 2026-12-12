// Pixel-art pieces for the sign-up clipboard (src/app/register/page.tsx):
// the metal clip, the hand that flips the pages, the pen tick and the
// "next page" corner triangle. Each sprite is a grid of letters, one per pixel;
// the palette maps a letter to a colour and "." is see-through.
// Styles: the rg- classes in globals.css.

export type Palette = Record<string, string>;

export function PixelArt({ grid, palette, scale, className }: { grid: readonly string[]; palette: Palette; scale: number; className?: string }) {
  const w = grid[0].length;
  const h = grid.length;
  const rects: React.ReactNode[] = [];
  grid.forEach((row, y) => {
    // One rect per run of the same colour keeps the SVG small.
    let x = 0;
    while (x < w) {
      const c = row[x];
      let end = x + 1;
      while (end < w && row[end] === c) end++;
      if (c !== "." && palette[c]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={palette[c]} />);
      x = end;
    }
  });
  return (
    <svg
      className={className}
      width={w * scale}
      height={h * scale}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {rects}
    </svg>
  );
}

// The clipboard's metal clip: a ring on top, the plate, and the lip that
// presses on the paper (its bottom three rows sit on the page).
const CLIP = [
  "...........oooooooo...........",
  "..........ohhhhhhhho..........",
  "..........om......Mo..........",
  "..........om......Mo..........",
  "..ooooooooom......Mooooooooo..",
  ".ohhhhhhhhhhhhhhhhhhhhhhhhhho.",
  ".ohhommmmmmmmmmmmmmmmmmmmomMo.",
  ".ohmmmmmmmmmmmmmmmmmmmmmmmMMo.",
  ".oMMMMMMMMMMMMMMMMMMMMMMMMMMo.",
  "..oooooooooooooooooooooooooo..",
  "....ohhhhhhhhhhhhhhhhhhhho....",
  "....oMMMMMMMMMMMMMMMMMMMMo....",
  ".....oooooooooooooooooooo.....",
];
const METAL: Palette = { o: "#1b1722", h: "#eef0f4", m: "#b3b8c4", M: "#727886" };

export function Clip({ className }: { className?: string }) {
  return <PixelArt grid={CLIP} palette={METAL} scale={4} className={className} />;
}

// The astronaut's right hand seen from behind, fingertips curled over the
// bottom edge of the page, thumb on the left, a short white suit cuff (red
// stripe) at the wrist. Four skin tones (highlight, base, mid, shadow) with a
// dark brown outline.
const HAND = [
  ".....oo...oo...oo.....",
  "....oHHo.oHHo.oHHo....",
  "...oHHsmoHHsmoHHsmo...",
  "...osssmosssmosssmo...",
  "...osssmosssmosssmooo.",
  "...ommddommddommddoHmo",
  "...oHssmoHssmoHssmosmo",
  ".ooosssmosssmosssmosmo",
  "oHHosssmosssmosssmosmo",
  "ossosssdosssdosssdodmo",
  "osmoHHssmHHssmHHssmsmo",
  "osmosHsssssssssssssmmo",
  "osmsssssssssssssssmmdo",
  ".osmssssssssssssssmmdo",
  "..osssssssssssssssmddo",
  "...omssssssssssssmddo.",
  "....ommsssssssssmmddo.",
  "....oooooooooooooooo..",
  "....owwwwwwwwwwwwwWo..",
  "....orrrrrrrrrrrrrro..",
  "....owwwwwwwwwwwwwWo..",
  "....oooooooooooooooo..",
];
const SKIN: Palette = { o: "#4a2a1c", H: "#f8d6ae", s: "#e8b07a", m: "#cc8a58", d: "#9e5f39", w: "#f4f6ff", W: "#b6bad6", r: "#e91d1d" };

// The same hand turned a quarter: it reaches in from the right edge of the
// screen, fingers pointing left, cuff on the right (cut off by the screen edge).
const HAND_FROM_RIGHT = HAND[0].split("").map((_, r) => HAND.map((row) => row[row.length - 1 - r]).join(""));

export function Hand({ className }: { className?: string }) {
  return <PixelArt grid={HAND_FROM_RIGHT} palette={SKIN} scale={4} className={className} />;
}

// The pixel arrow on the startup dropdown.
const ARROW = ["kkkkk", ".kkk.", "..k.."];

export function Arrow({ className }: { className?: string }) {
  return <PixelArt grid={ARROW} palette={{ k: "#26222b" }} scale={2} className={className} />;
}

// A quick tick in blue pen, drawn over a printed box.
const TICK = ["........b", ".......bb", "......bb.", "b....bb..", "bb..bb...", ".bbbb....", "..bb....."];

export function Tick({ className }: { className?: string }) {
  return <PixelArt grid={TICK} palette={{ b: "#1f3c9e" }} scale={2} className={className} />;
}

// The black right-angle triangle in the page's bottom-right corner.
const CORNER = ["......k", ".....kk", "....kkk", "...kkkk", "..kkkkk", ".kkkkkk", "kkkkkkk"];

export function Corner({ className, color = "#000" }: { className?: string; color?: string }) {
  return <PixelArt grid={CORNER} palette={{ k: color }} scale={4} className={className} />;
}
