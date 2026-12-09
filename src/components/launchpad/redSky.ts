// The animated JVA red swirl behind the launch pad, the same mesh-gradient
// shader as the JVA Startup Bootcamp site (assets/js/main.js, initBackdrop).
// Drawn at a third of the screen's resolution and 30 fps, since the motion is
// slow. If WebGL2 isn't available, the CSS gradient on .lp-sky stays instead.
// It draws into a fresh canvas inside `host` and returns a function that stops
// it, frees the GPU context and removes the canvas (a canvas whose context was
// released can't be used again, and this page stays mounted after you leave).

const BG = {
  colors: ["#000000", "#140403", "#b0151c", "#000000", "#2c0705"],
  speed: 0.25,
  distortion: 0.8,
  swirl: 0.6,
  resolution: 0.35,
  fps: 30,
};

const VS = `#version 300 es
in vec2 a_pos;
void main(){gl_Position=vec4(a_pos,0.,1.);}`;

const FS = `#version 300 es
precision highp float;
uniform vec2 u_res;uniform float u_time;uniform vec3 u_colors[${BG.colors.length}];uniform float u_distortion;uniform float u_swirl;
out vec4 fragColor;
vec2 rot(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
vec2 blob(int i,float t){float a=float(i)*.37;float b=.6+fract(float(i)/3.)*.9;float c=.8+fract(float(i+1)/4.);return .5+.5*vec2(sin(t*b+a),cos(t*c+a*1.5));}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y)+.5;
  float t=.5*(u_time+41.5);
  float radius=smoothstep(0.,1.,length(uv-.5));float center=1.-radius;
  for(float i=1.;i<=2.;i++){
    uv.x+=u_distortion*center/i*sin(t+i*.4*smoothstep(0.,1.,uv.y))*cos(.2*t+i*2.4*smoothstep(0.,1.,uv.y));
    uv.y+=u_distortion*center/i*cos(t+i*2.*smoothstep(0.,1.,uv.x));
  }
  vec2 p=rot(uv-.5,-3.*u_swirl*radius)+.5;
  vec3 col=vec3(0.);float total=0.;
  for(int i=0;i<${BG.colors.length};i++){float w=1./(pow(length(p-blob(i,t)),3.5)+1e-3);col+=u_colors[i]*w;total+=w;}
  fragColor=vec4(col/max(total,1e-4),1.);
}`;

export function startRedSky(host: HTMLElement, reduce: boolean): () => void {
  const canvas = document.createElement("canvas");
  host.prepend(canvas);
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" });
  const giveUp = () => {
    canvas.remove();
    return () => {};
  };
  if (!gl) return giveUp();
  const shader = (type: number, src: string) => {
    const x = gl.createShader(type);
    if (!x) return null;
    gl.shaderSource(x, src);
    gl.compileShader(x);
    return gl.getShaderParameter(x, gl.COMPILE_STATUS) ? x : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VS),
    fs = shader(gl.FRAGMENT_SHADER, FS);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return giveUp();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return giveUp();
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one full-screen triangle
  const loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const hex = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
  gl.uniform3fv(u("u_colors"), new Float32Array(BG.colors.flatMap(hex)));
  gl.uniform1f(u("u_distortion"), BG.distortion);
  gl.uniform1f(u("u_swirl"), BG.swirl);
  const uRes = u("u_res"),
    uTime = u("u_time");
  const size = () => {
    const w = Math.max(1, Math.round(innerWidth * BG.resolution)),
      h = Math.max(1, Math.round(innerHeight * BG.resolution));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
    }
  };
  let last = performance.now(),
    t = 0,
    first = true,
    raf = 0,
    stopped = false;
  const gap = 1000 / BG.fps - 2;
  const draw = (now: number) => {
    if (stopped) return;
    if (!reduce) raf = requestAnimationFrame(draw);
    if (!first && now - last < gap) return;
    t += Math.min(0.1, Math.max(0, now - last) / 1000) * BG.speed;
    last = now;
    first = false;
    size();
    gl.uniform1f(uTime, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const onResize = () => {
    size();
    if (reduce) draw(performance.now());
  };
  addEventListener("resize", onResize);
  draw(performance.now());
  // fade in on the next frame, over the CSS gradient
  requestAnimationFrame(() => canvas.classList.add("lp-sky-on"));

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    removeEventListener("resize", onResize);
    // Free the GPU context now rather than waiting for garbage collection:
    // browsers cap how many WebGL contexts a page may hold.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
}
