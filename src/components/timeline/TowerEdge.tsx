"use client";

import { useEffect, useRef } from "react";

// The launch tower beside the hologram, as on the launch pad: only its right
// edge peeks in at the left of the screen (the hologram stands right next to
// the ladder). Grey steel rails, the ladder up its middle and cross-braces.
// It stands on the deck a little
// in front of the platform's far edge (--hz, as on the Internship Board), and
// runs up past the top of the screen. Drawn in art pixels, 4 screen pixels
// each, like the deck (internships/Backdrop.tsx). Styles: tl-tower.

const PX = 4;
const L = "#b4b9c3",
  B = "#858b96",
  S = "#5d626d",
  D = "#22232c",
  RUNG = "#8b909a";

export function TowerEdge() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    const R = (x: number, y: number, w: number, h: number, c: string) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    const draw = () => {
      const foot = cv.getBoundingClientRect().height;
      const H = Math.max(1, Math.ceil(foot / PX)),
        W = 18;
      cv.width = W;
      cv.height = H;
      cv.style.width = `${W * PX}px`;
      // x = 0 is off the left edge of the screen; about 13 art px show
      const x0 = 0,
        x1 = 12; // the outer rail (off-screen) and the inner one
      R(x0, 0, x1 - x0 + 2, H, D);
      // cross-braces between the rails, every 13 rows
      for (let y = 0; y + 12 < H; y += 13) {
        for (let d = 0; d < 12; d++) {
          R(x0 + d, y + d, 1, 1, S);
          R(x1 - d, y + d, 1, 1, S);
        }
        R(x0, y, x1 - x0 + 2, 1, L);
      }
      // the ladder up the middle: stiles and rungs
      R(4, 0, 1, H, B);
      R(9, 0, 1, H, B);
      for (let y = 2; y < H; y += 4) R(5, y, 4, 1, RUNG);
      // the inner rail, lit from the hologram's side
      R(x1, 0, 2, H, B);
      R(x1 + 1, 0, 1, H, L);
      // a red warning lamp on the rail
      R(x1 + 1, Math.round(H * 0.12), 2, 2, "#e91d1d");
      // the footing on the deck
      R(x0, H - 4, x1 + 5, 4, D);
      R(x0, H - 4, x1 + 5, 1, L);
      R(x0, H - 3, x1 + 5, 2, B);
      R(x0, H - 1, x1 + 5, 1, S);
    };
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }, []);
  return <canvas ref={ref} className="tl-tower" aria-hidden="true" />;
}
