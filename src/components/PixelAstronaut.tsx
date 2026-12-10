// The launch pad's astronaut as a tiny SVG, for loading and waiting states.
// Same sprite and colours as src/components/launchpad/scene.ts (STAND / WALK).

const COL: Record<string, string> = { w: "#f4f6ff", S: "#b6bad6", k: "#8a8fae", v: "#1d2a5e", V: "#7ff6ff", r: "#e91d1d", g: "#5a5f7a" };
const STAND = ["..www..", ".wwwww.", ".wwvvv.", ".wwvvV.", "kwwwww.", "kwwrww.", "kwwwSw.", "..ww...", "..ww...", "..wS...", "..gg..."];
const WALK = ["..www..", ".wwwww.", ".wwvvv.", ".wwvvV.", "kwwwww.", "kwwrww.", "kSwwww.", "..www..", ".ww.ww.", ".w...S.", "gg...gg"];

function rects(rows: string[]) {
  return rows.flatMap((row, y) =>
    [...row].map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={COL[c]} />)),
  );
}

/** `pose="walk"` swaps between the two frames (CSS, .px-astro-walk). */
export function PixelAstronaut({ size = 44, pose = "stand", className = "" }: { size?: number; pose?: "stand" | "walk"; className?: string }) {
  const h = size,
    w = Math.round((size * 7) / 11);
  if (pose === "walk")
    return (
      <span className={`px-astro-walk relative inline-block ${className}`} style={{ width: w, height: h }} aria-hidden="true">
        <svg viewBox="0 0 7 11" width={w} height={h} shapeRendering="crispEdges" className="absolute inset-0">
          {rects(STAND)}
        </svg>
        <svg viewBox="0 0 7 11" width={w} height={h} shapeRendering="crispEdges" className="absolute inset-0">
          {rects(WALK)}
        </svg>
      </span>
    );
  return (
    <svg viewBox="0 0 7 11" width={w} height={h} shapeRendering="crispEdges" className={className} aria-hidden="true">
      {rects(STAND)}
    </svg>
  );
}
