"use client";

import { useEffect, useRef } from "react";

// The animated red swirl + vignette + stars behind every page, copied from the
// JVA Product Expo website (assets/js/main.js "backdrop" in the jvaproductexpo
// repo).
//
// Kept cheap for 200 phones, like on the website:
// - drawn at 35% of the screen size and stretched by CSS (the swirl is soft);
// - capped at 30 frames a second (the motion is slow anyway);
// - browsers pause requestAnimationFrame in background tabs and locked phones;
// - phones set to "Reduce motion" get one still frame;
// - without WebGL2 (or if the phone drops the graphics context) the canvas
//   fades out and a plain CSS red glow shows instead.

const BG = {
  // Blobs blended by inverse distance (kept deep so text stays readable).
  colors: ["#000000", "#140403", "#b0151c", "#000000", "#2c0705"],
  speed: 0.25,
  distortion: 0.8,
  swirl: 0.6,
  resolution: 0.35,
  fps: 30,
};

const VS = `#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_colors[${BG.colors.length}];
uniform float u_distortion;
uniform float u_swirl;
out vec4 fragColor;
vec2 rot(vec2 p, float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)) * p; }
vec2 blob(int i, float t) {
  float a = float(i) * .37;
  float b = .6 + fract(float(i) / 3.) * .9;
  float c = .8 + fract(float(i + 1) / 4.);
  return .5 + .5 * vec2(sin(t * b + a), cos(t * c + a * 1.5));
}
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * u_res) / min(u_res.x, u_res.y) + .5;
  float t = .5 * (u_time + 41.5);
  float radius = smoothstep(0., 1., length(uv - .5));
  float center = 1. - radius;
  for (float i = 1.; i <= 2.; i++) {
    uv.x += u_distortion * center / i * sin(t + i * .4 * smoothstep(0., 1., uv.y)) * cos(.2 * t + i * 2.4 * smoothstep(0., 1., uv.y));
    uv.y += u_distortion * center / i * cos(t + i * 2. * smoothstep(0., 1., uv.x));
  }
  vec2 p = rot(uv - .5, -3. * u_swirl * radius) + .5;
  vec3 col = vec3(0.);
  float total = 0.;
  for (int i = 0; i < ${BG.colors.length}; i++) {
    float w = 1. / (pow(length(p - blob(i, t)), 3.5) + 1e-3);
    col += u_colors[i] * w;
    total += w;
  }
  fragColor = vec4(col / max(total, 1e-4), 1.);
}`;

const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);

// Starts drawing on the canvas. Returns a stop function, or null when the
// phone has no WebGL2 (the CSS fallback glow then stays visible).
function startSwirl(canvas: HTMLCanvasElement, still: boolean): (() => void) | null {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" });
  if (!gl || gl.isContextLost()) return null;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VS);
  const fs = compile(gl.FRAGMENT_SHADER, FS);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one full-screen triangle
  const loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (name: string) => gl.getUniformLocation(prog, name);
  gl.uniform3fv(u("u_colors"), new Float32Array(BG.colors.flatMap(rgb)));
  gl.uniform1f(u("u_distortion"), BG.distortion);
  gl.uniform1f(u("u_swirl"), BG.swirl);
  const uRes = u("u_res");
  const uTime = u("u_time");

  // Compare with this program's own last size, not the canvas's: after a
  // restart (context restored, or React re-running the effect) the canvas
  // already has the right size but the new program still needs u_res.
  let lastW = 0;
  let lastH = 0;
  const size = () => {
    const w = Math.max(1, Math.round(window.innerWidth * BG.resolution));
    const h = Math.max(1, Math.round(window.innerHeight * BG.resolution));
    if (w === lastW && h === lastH) return;
    lastW = w;
    lastH = h;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
  };
  let time = 0;
  const render = () => {
    size();
    gl.uniform1f(uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0;
  let last = performance.now();
  const minGap = 1000 / BG.fps - 2;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < minGap) return;
    time += Math.min(0.1, Math.max(0, now - last) / 1000) * BG.speed;
    last = now;
    render();
  };

  render();
  if (!still) raf = requestAnimationFrame(loop);
  window.addEventListener("resize", render);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", render);
  };
}

export function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let stop: (() => void) | null = null;
    const start = () => {
      stop = startSwirl(canvas, still);
      canvas.toggleAttribute("data-on", stop !== null);
    };
    const onLost = (e: Event) => {
      e.preventDefault(); // lets the browser give the context back later
      stop?.();
      stop = null;
      canvas.removeAttribute("data-on");
    };

    start();
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", start);
    return () => {
      stop?.();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", start);
    };
  }, []);

  // Full-strength swirl at the top of a page, calmer behind content once you
  // scroll, so text stays readable (same curve as the website).
  useEffect(() => {
    const dim = dimRef.current;
    if (!dim) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      dim.style.opacity = Math.min(0.4, Math.max(0, (y - window.innerHeight * 0.2) / window.innerHeight) * 0.5).toFixed(3);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div aria-hidden="true" className="backdrop">
      <canvas ref={canvasRef} className="backdrop__gl" />
      <div className="backdrop__vignette" />
      <div ref={dimRef} className="backdrop__dim" />
      <div className="backdrop__stars" />
    </div>
  );
}
