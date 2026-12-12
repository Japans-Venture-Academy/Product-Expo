"use client";

import { useEffect, useRef } from "react";

import { startRedSky } from "@/components/launchpad/redSky";
import { startStars } from "@/components/timeline/stars";

// The Internship Board's background: the launch pad's red space sky with its
// twinkling stars and moon, and at the bottom of the screen the ground you
// stand on: dark red hills on the horizon and the steel deck of a launch
// platform (the launch pad's colours) coming towards you, its far edge marked
// with hazard stripes and two blinking lamps. Drawn in art pixels and scaled
// up, like the pad. Styles: lp-sky, lp-canvas, ib-ground.

export function Backdrop() {
  const skyRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);
  const groundRef = useRef<HTMLCanvasElement>(null);
  // Runs only while this page is on screen: Next keeps it mounted (hidden)
  // after you leave, which runs the cleanup, and runs this again on return.
  useEffect(() => {
    const skyHost = skyRef.current,
      starsCv = starsRef.current,
      groundCv = groundRef.current;
    if (!skyHost || !starsCv || !groundCv) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stopSky = startRedSky(skyHost, reduce);
    const stopStars = startStars(starsCv, reduce);
    const stopGround = startGround(groundCv, reduce);
    return () => {
      stopSky();
      stopStars();
      stopGround();
    };
  }, []);
  return (
    <>
      <div ref={skyRef} className="lp-sky" aria-hidden="true">
        <i />
      </div>
      <canvas ref={starsRef} className="lp-canvas ib-stars" aria-hidden="true" />
      <canvas ref={groundRef} className="ib-ground" aria-hidden="true" />
    </>
  );
}

const PX = 4; // one art pixel = 4 screen pixels
const HILLS = 14; // art rows above the horizon, for the hills
const LIP = 7; // the platform's far edge, this many rows below the horizon

// The canvas starts HILLS rows above the horizon; CSS puts the horizon just
// behind the General's shoulders on each screen (--hz, in globals.css), so he
// stands on the deck. Below the horizon: a strip of red ground, then the
// platform's far edge (hazard stripes, lamp posts) and its steel deck plates
// coming towards you in perspective, lighter as they get closer.
function startGround(cv: HTMLCanvasElement, reduce: boolean) {
  const g = cv.getContext("2d");
  if (!g) return () => {};
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  let lamps: number[] = [];
  const y0 = HILLS,
    yF = y0 + LIP;

  const draw = () => {
    const W = Math.ceil(window.innerWidth / PX),
      H = Math.ceil(window.innerHeight / PX) + HILLS;
    cv.width = W;
    cv.height = H;
    cv.style.width = `${W * PX}px`;
    cv.style.height = `${H * PX}px`;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

    // far hills with glowing specks, then near hills (as on the launch pad)
    for (let x = 0; x < W; x++) {
      const h1 = Math.round(8 + 3 * Math.sin(x * 0.09) + 3 * Math.sin(x * 0.035 + 1.3));
      R(x, y0 - h1, 1, h1, "#2a0808");
      if (rnd() < 0.06) R(x, y0 - h1 + 2 + Math.floor(rnd() * 3), 1, 1, "#ff9a6a");
    }
    for (let x = 0; x < W; x++) {
      const h2 = Math.round(3 + 2 * Math.sin(x * 0.14 + 2) + Math.sin(x * 0.4));
      R(x, y0 - h2, 1, h2, "#170405");
    }
    // the red ground out to the platform's edge
    R(0, y0, W, yF - y0, "#1a0707");
    R(0, y0, W, 1, "#4a1414");

    // the deck: plates in perspective, vanishing at the horizon's middle
    const cx = W / 2;
    const plate = (x: number, y: number) => {
      const d = y - y0;
      return [Math.floor(((x + 0.5 - cx) / d) * 2.2), Math.floor(60 / d)] as const;
    };
    for (let y = yF + 2; y < H; y++) {
      const t = Math.min(1, (y - yF) / (H - yF) / 0.7); // 0 far .. 1 near
      for (let x = 0; x < W; x++) {
        const [px, pz] = plate(x, y);
        const [rx] = plate(x + 1, y);
        const [, dz] = plate(x, y + 1);
        let c: number[];
        if (dz !== pz) c = [34, 36, 44]; // seam across
        else if (rx !== px) c = [46, 49, 58]; // seam along
        else {
          const alt = (px + pz) % 2 ? 0.93 : 1;
          // far plates pick up the red sky, near ones are plain steel
          c = [lerp(84, 132, t) * alt, lerp(58, 137, t) * alt, lerp(66, 148, t) * alt];
        }
        R(x, y, 1, 1, `rgb(${c.map(Math.round).join(",")})`);
      }
    }
    // the far edge: outline, hazard stripes
    R(0, yF - 1, W, 1, "#16161d");
    for (let x = 0; x < W; x++) {
      R(x, yF, 1, 1, x % 6 < 3 ? "#f2c230" : "#1b1c22");
      R(x, yF + 1, 1, 1, (x + 1) % 6 < 3 ? "#f2c230" : "#1b1c22");
    }
    // lamp posts at both ends of the edge
    lamps = [3, W - 5];
    for (const x of lamps) R(x, yF - 4, 2, 3, "#30333d");
    lamp(true);
  };

  const lamp = (on: boolean) => {
    for (const x of lamps) {
      R(x - 1, yF - 7, 4, 3, "#16161d");
      R(x, yF - 6, 2, 2, on ? "#ff5a4a" : "#5a1414");
      if (on) R(x, yF - 6, 1, 1, "#ffd0c8");
    }
  };

  draw();
  window.addEventListener("resize", draw);
  let on = true;
  const id = reduce
    ? 0
    : window.setInterval(() => {
        on = !on;
        lamp(on);
      }, 700);
  return () => {
    window.removeEventListener("resize", draw);
    window.clearInterval(id);
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
