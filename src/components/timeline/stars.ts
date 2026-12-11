// The launch pad's night over the red sky, for the Timeline (/timeline):
// twinkling pixel stars and the moon in the top right corner, drawn like
// scene.ts draws them (same pixel size, colours and twinkle), with nothing
// else: no rocket, tower or ground. Returns a function that stops it.

const SW = 180, // the launch pad scene's size in pixels, for the same pixel scale
  SH = 320;

function makeRnd(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function startStars(cv: HTMLCanvasElement, reduce: boolean): () => void {
  const ctx = cv.getContext("2d");
  if (!ctx) return () => {};
  type Star = { x: number; y: number; p: number; s: number; big: boolean };
  let stars: Star[] = [],
    scale = 1,
    W = 0,
    H = 0,
    raf = 0,
    last = 0;

  const R = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    cv.style.width = innerWidth + "px";
    cv.style.height = innerHeight + "px";
    scale = Math.max(1, Math.min(cv.width / SW, cv.height / (SH + 36)));
    W = Math.ceil(cv.width / scale);
    H = Math.ceil(cv.height / scale);
    const rnd = makeRnd(7);
    stars = [];
    for (let i = 0; i < (W * H) / 260; i++)
      stars.push({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * H), p: rnd() * 6.3, s: 0.6 + rnd() * 2, big: rnd() < 0.12 });
    draw(0);
  }

  function draw(time: number) {
    ctx!.clearRect(0, 0, cv.width, cv.height);
    for (const s of stars) {
      const a = reduce ? 0.8 : 0.45 + 0.55 * Math.sin(time * s.s + s.p);
      if (a < 0.15) continue;
      ctx!.globalAlpha = a;
      const c = s.big ? "#ffffff" : "#ffc4b8";
      R(s.x, s.y, 1, 1, c);
      if (s.big && a > 0.8) {
        R(s.x - 1, s.y, 3, 1, c);
        R(s.x, s.y - 1, 1, 3, c);
      }
    }
    ctx!.globalAlpha = 1;
    // the moon, top right, as on the pad
    const mx = W - 16,
      my = 14;
    for (let dy = -8; dy <= 8; dy++) {
      const dx = Math.floor(Math.sqrt(64 - dy * dy + 0.5));
      R(mx - dx, my + dy, dx * 2 + 1, 1, "#f6e7c1");
    }
    R(mx - 3, my - 2, 3, 2, "#dccb9f");
    R(mx + 2, my + 3, 2, 2, "#dccb9f");
    R(mx - 1, my + 5, 2, 1, "#dccb9f");
    R(mx + 4, my - 4, 1, 1, "#dccb9f");
  }

  // 15 frames a second is plenty for a slow twinkle
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (now - last < 66) return;
    last = now;
    draw(now / 1000);
  }

  resize();
  addEventListener("resize", resize);
  if (!reduce) raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
  };
}
