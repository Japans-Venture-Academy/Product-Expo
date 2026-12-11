// The Command Center officer on the comms deck's wall screen (/pitch): a
// 32 x 32 pixel portrait on his video feed, headset on, the Command Center
// behind him. Plain SVG rectangles, drawn once; he blinks now and then and
// talks after a send (cd-officer- classes in globals.css, off with reduced
// motion).

type Px = readonly [x: number, y: number, w: number, h: number, fill: string, className?: string];

const SKIN = "#f1c9a2";
const SKIN_SHADE = "#dda67f";
const HAIR = "#1e1712";
const SET = "#8d939e"; // headset
const SET_HI = "#c3c8d1";
const SET_LO = "#5a606b";
const COAT = "#26365a";

const OFFICER: Px[] = [
  // the Command Center behind him: monitors on the wall
  [0, 0, 32, 32, "#06161c"],
  [0, 19, 32, 1, "#0a222a"],
  [1, 4, 8, 6, "#0b2a33"],
  [2, 5, 6, 1, "#1f8a6a"],
  [2, 7, 4, 1, "#17614c"],
  [23, 3, 8, 7, "#0b2a33"],
  [24, 4, 5, 1, "#2a7fa8"],
  [24, 6, 6, 1, "#1d5878"],
  [24, 8, 3, 1, "#1d5878"],
  // uniform: shoulders, gold epaulettes, shirt, red tie, name bar, JVA patch
  [8, 22, 16, 1, "#34497a"],
  [5, 23, 22, 1, "#2c3f69"],
  [2, 24, 28, 8, COAT],
  [2, 24, 3, 8, "#1d2a47"],
  [27, 24, 3, 8, "#1d2a47"],
  [4, 24, 5, 1, "#f2c14e"],
  [23, 24, 5, 1, "#f2c14e"],
  [13, 22, 6, 1, "#dfe6ef"],
  [14, 23, 4, 1, "#dfe6ef"],
  [15, 24, 2, 1, "#dfe6ef"],
  [15, 25, 2, 4, "#b3202a"],
  [8, 27, 5, 1, SET_HI],
  [20, 27, 4, 3, "#e8262a"],
  [21, 28, 2, 1, "#ff8a8a"],
  // neck and face
  [13, 19, 6, 3, SKIN_SHADE],
  [10, 7, 12, 11, SKIN],
  [11, 18, 10, 1, SKIN],
  [10, 10, 1, 8, SKIN_SHADE],
  [21, 10, 1, 8, SKIN_SHADE],
  // hair, swept over to one side
  [11, 3, 10, 1, HAIR],
  [10, 4, 12, 3, HAIR],
  [10, 7, 1, 3, HAIR],
  [21, 7, 1, 3, HAIR],
  [11, 7, 5, 1, HAIR],
  [13, 4, 5, 1, "#3b2e24"],
  // brows, eyes (the lids close now and then), nose, cheeks, mouth
  [12, 9, 3, 1, "#2a1d15"],
  [17, 9, 3, 1, "#2a1d15"],
  [13, 11, 1, 2, "#18181f"],
  [18, 11, 1, 2, "#18181f"],
  [13, 11, 1, 2, SKIN, "cd-officer-lid"],
  [18, 11, 1, 2, SKIN, "cd-officer-lid"],
  [15, 12, 2, 2, "#e8b690"],
  [15, 14, 2, 1, "#c98d68"],
  [11, 14, 2, 1, "#f0b39a"],
  [19, 14, 2, 1, "#f0b39a"],
  [14, 16, 4, 1, "#9c4a3a", "cd-officer-mouth"],
  // headset: band over his head, ear cups (a green "linked" light), the mic boom
  [12, 2, 8, 1, SET_HI],
  [10, 3, 2, 1, SET],
  [20, 3, 2, 1, SET],
  [9, 4, 1, 6, SET],
  [22, 4, 1, 6, SET],
  [7, 10, 3, 6, SET],
  [22, 10, 3, 6, SET],
  [7, 10, 1, 6, SET_LO],
  [24, 10, 1, 6, SET_LO],
  [8, 10, 2, 1, SET_HI],
  [22, 10, 2, 1, SET_HI],
  [8, 13, 1, 1, "#3dff6a", "cd-officer-led"],
  [8, 16, 1, 1, SET_LO],
  [9, 17, 3, 1, SET_LO],
  [12, 17, 1, 1, "#2b2e35"],
];

export function Officer() {
  return (
    <svg className="cd-officer" viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges">
      {OFFICER.map(([x, y, w, h, fill, className], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} className={className} />
      ))}
    </svg>
  );
}
