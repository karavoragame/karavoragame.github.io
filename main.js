import { VERT, FRAG } from './sea.js';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// How far a pinned section has been scrolled, 0 to 1.
const through = el => {
  const r = el.getBoundingClientRect(), len = r.height - innerHeight;
  return len > 8 ? clamp(-r.top / len) : 0;
};

const mouse = { x: innerWidth * 0.6, y: innerHeight * 0.5, at: -9999, touch: false };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = performance.now(); mouse.touch = e.pointerType !== 'mouse'; }, { passive: true });
addEventListener('pointerdown', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = performance.now(); mouse.touch = e.pointerType !== 'mouse'; }, { passive: true });

// Scenes draw only while they are on screen.
const scenes = [];
const watcher = new IntersectionObserver(es => es.forEach(e => { const s = scenes.find(q => q.el === e.target); s.seen = e.isIntersecting; }), { rootMargin: '60px' });
const scene = (el, draw) => { scenes.push({ el, draw, seen: false }); watcher.observe(el); };
let last = performance.now();
const tick = now => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const s of scenes) if (s.seen) s.draw(now / 1000, dt);
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const memo = {};
  return n => memo[n] ??= gl.getUniformLocation(p, n);
}
function texture(gl, unit, img) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}

// ------------------------------------------------------------------ title screen
async function sea() {
  const cv = $('sea'), gl = cv.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return;
  const [logo, ship] = await Promise.all([load('a/logo.png'), load('a/ship.png')]);
  const u = program(gl, VERT, FRAG);
  texture(gl, 0, logo); texture(gl, 1, ship);
  gl.uniform1i(u('logo_tex'), 0); gl.uniform1i(u('gemi_tex'), 1);
  gl.uniform2f(u('logo_yer'), 50, 6); gl.uniform2f(u('ay'), 411, 51);
  gl.uniform1f(u('yayil'), 999); gl.uniform1f(u('kal'), 1);
  const EYE = [411, 284];
  // root x, root y, length, thickness, bend, phase
  const ARMS = [[322, 262, 180, 15, -1, 0], [512, 262, 190, 16, 1, 1.7], [276, 300, 205, 12, -1, 3.1], [560, 300, 215, 13, 1, 4.4]];
  const arm = new Float32Array(72 * 4), box = new Float32Array(16), bolt = new Float32Array(28);
  const eye = { x: 0, y: 0, dx: 0, dy: 0, idle: 0, blink: 5, blinkT: 9, wide: 0.35 };
  let W = 0, X = 0, flash = 9, next = 7, look = 0;
  const fit = () => {
    const w = Math.round(clamp(360 * innerWidth / innerHeight, 180, 960));
    const tall = w < 556;
    document.documentElement.classList.toggle('tall', tall);
    X = tall ? Math.round(clamp(411 - w / 2, 0, 640 - w)) : Math.round((640 - w) / 2);
    if (!tall && w < 640) X = Math.round(clamp(320 - w / 2, 0, 640 - w));
    if (w !== W) { W = w; cv.width = w; cv.height = 360; gl.viewport(0, 0, w, 360); }
    gl.uniform1f(u('logo_gor'), tall ? 0 : 1);
  };
  fit(); addEventListener('resize', fit);
  const t0 = performance.now() / 1000 - 5;
  const host = $('top');
  let odd = 0, held = 0;
  scene(host, (now, dt) => {
    held += dt;
    if (++odd % 2) return;                     // the game's sea is calm enough at half rate
    dt = held; held = 0;
    const z = still ? 9 : now - t0;
    const dive = through(host);
    // gaze
    const r = cv.getBoundingClientRect(), mx = X + (mouse.x - r.left) / r.width * W, my = (mouse.y - r.top) / r.height * 360;
    look += ((mouse.x / innerWidth * 2 - 1) - look) * Math.min(1, dt * 3);
    if ((eye.idle -= dt) < 0) { eye.idle = 1.2 + Math.random() * 2.8; eye.dx = Math.random() * 44 - 22; eye.dy = Math.random() * 11 - 6; }
    let gx = eye.dx, gy = eye.dy;
    if (performance.now() - mouse.at < 3000) { gx = clamp((mx - EYE[0]) / 11, -24, 24); gy = clamp((my - EYE[1]) / 16, -9, 6); }
    const k = 1 - smooth(0.02, 0.25, dive);
    const e = 1 - Math.exp(-dt * 7);
    eye.x += (gx * k - eye.x) * e; eye.y += (gy * k - eye.y) * e;
    eye.blinkT += dt;
    if ((eye.blink -= dt) < 0) { eye.blink = 3.5 + Math.random() * 5.5; eye.blinkT = dive > 0.05 ? 9 : 0; }
    const lid = eye.blinkT < 0.42 ? 1 - smooth(0, 0.1, eye.blinkT) + smooth(0.16, 0.42, eye.blinkT) : 1;
    // lightning
    flash += dt;
    if ((next -= dt) < 0) {
      next = 9 + Math.random() * 11; flash = 0;
      let x = X + (Math.random() < 0.5 ? 0.06 : 0.94) * W;
      for (let i = 0; i < 14; i++) { bolt[i * 2] = x; bolt[i * 2 + 1] = i * 11; x += Math.random() * 18 - 9; }
      gl.uniform2fv(u('yildirim'), bolt);
    }
    const g = still ? 0 : clamp(Math.exp(-flash * 9) + 0.7 * Math.exp(-Math.abs(flash - 0.16) * 22));
    eye.wide += (clamp(0.3 + 0.1 * Math.sin(z * 0.9) + dive * 3 - 0.3 * g) - eye.wide) * (1 - Math.exp(-dt * 10));
    // tentacles: a chain whose angle builds up from root to tip
    ARMS.forEach((q, n) => {
      const out = smooth(-0.75, 0.35, Math.sin(z * 0.17 + q[5])) * smooth(2, 6, z + q[5] * 0.5), len = q[2] * (0.42 + 0.58 * out);
      let x = q[0] - Math.round(look * 4), y = q[1], a = -Math.PI / 2 + q[4] * 0.1, x0 = x, y0 = y, x1 = x, y1 = y;
      for (let i = 0; i < 18; i++) {
        const s = i / 17, rad = q[3] * (1 - s) ** 0.8 + 0.9;
        arm.set([x, y, rad, s * 0.999], (n * 18 + i) * 4);
        x0 = Math.min(x0, x - rad - 3); y0 = Math.min(y0, y - rad - 3); x1 = Math.max(x1, x + rad + 3); y1 = Math.max(y1, y + rad + 3);
        a += q[4] * (0.03 + 0.5 * s * s * s) + 0.085 * Math.sin(z * 0.9 + q[5] * 2 - s * 5) * (0.3 + s);
        x += Math.cos(a) * len / 17; y += Math.sin(a) * len / 17;
      }
      box.set([x0, y0, x1, y1], n * 4);
    });
    gl.uniform4fv(u('kol'), arm); gl.uniform4fv(u('kol_kutu'), box);
    gl.uniform1f(u('zaman'), z); gl.uniform1f(u('bak'), look);
    gl.uniform2f(u('goz_yon'), Math.round(eye.x), Math.round(eye.y));
    gl.uniform1f(u('goz_ac'), Math.max(0.02, lid * (0.93 + 0.07 * Math.sin(z * 0.5))));
    gl.uniform1f(u('bebek'), eye.wide);
    gl.uniform1f(u('simsek'), Math.floor(g * 5) / 5); gl.uniform1f(u('yildirim_g'), g);
    // the dive: straight through the pupil
    const zoom = Math.exp(smooth(0.06, 0.92, dive) * Math.log(90));
    const c = smooth(0.02, 0.5, dive);
    gl.uniform4f(u('kadraj'), mix(X, 407 - W / 2, c), mix(0, 110, c), 360, zoom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const o = 1 - smooth(0.04, 0.2, dive);
    document.documentElement.classList.toggle('in', dive > 0.12);
    host.querySelector('.under').style.opacity = o; host.querySelector('h1').style.opacity = o;
  });
}

// ------------------------------------------------------------------ the fight opens up
{
  const host = $('table'), v = $('battle'), h = host.querySelector('h2');
  let on = false;
  const seen = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !still) v.play().catch(() => {}); else v.pause(); });
  seen.observe(host);
  if (still) v.controls = true;
  scene(host, () => {
    const p = still ? 1 : smooth(0.12, 0.62, through(host));
    const narrow = innerWidth < innerHeight;
    v.style.setProperty('--t', mix(narrow ? 45 : 44, 0, p) + '%'); v.style.setProperty('--b', mix(10, 0, p) + '%');
    v.style.setProperty('--s', mix(narrow ? 8 : 26, 0, p) + '%');
    h.style.opacity = still ? 0 : 1 - smooth(0.3, 0.55, p);
  });
}

// ------------------------------------------------------------------ ten tokens
async function chips() {
  const host = $('tokens'), cv = $('chips'), c = cv.getContext('2d'), says = [...host.querySelectorAll('h2')];
  const [bowl, table] = await Promise.all([load('a/bowl.png'), load('a/table.png')]);
  const chip = document.createElement('canvas'); chip.width = 22; chip.height = 17;
  { // a square bone token seen from the table: top face, front edge, dark mark
    const q = chip.getContext('2d'), R = (f, x, y, w, h) => { q.fillStyle = f; q.fillRect(x, y, w, h); };
    R('#050406', 1, 0, 20, 17); R('#050406', 0, 1, 22, 15);
    R('#cec8be', 1, 1, 20, 9); R('#f0ece2', 2, 2, 18, 7); R('#463c3e', 8, 4, 6, 3);
    R('#8b7c68', 1, 10, 20, 3); R('#5e5145', 1, 13, 20, 3);
  }
  const at = {
    bowl: (i, w, h) => [w / 2 - 11 + [-15, 0, 15, -22, -8, 8, 22, -14, 0, 14][i], h * 0.60 - [0, 0, 0, 5, 6, 6, 5, 12, 13, 12][i]],
    rival: (i, w, h) => [w / 2 - Math.min(110, w * 0.34) - 11 + (i % 2) * 24 - 12, h * 0.44 - Math.floor(i / 2) * 6],
    you: (i, w, h) => [w / 2 + Math.min(110, w * 0.34) - 11 + (i % 2) * 24 - 12, h * 0.78 - Math.floor(i / 2) * 6],
  };
  const HOP = 0.09;
  // [token, from, slot, to, slot, moment]
  const moves = [];
  for (let i = 0; i < 4; i++) moves.push([9 - i, 'bowl', 9 - i, 'rival', i, 0.34 + i * 0.05]);
  // as in the game: the rival's tokens go back to the bowl first, then you take from the bowl
  for (let i = 0; i < 4; i++) moves.push([6 + i, 'rival', 3 - i, 'bowl', 6 + i, 0.64 + i * 0.02]);
  for (let i = 0; i < 10; i++) moves.push([9 - i, 'bowl', 9 - i, 'you', i, 0.79 + i * 0.012]);
  scene(host, () => {
    const s = Math.max(2, Math.round(Math.min(innerWidth / 300, innerHeight / 230) * devicePixelRatio) / devicePixelRatio);
    const box = cv.getBoundingClientRect(), w = Math.ceil(box.width / s), h = Math.ceil(box.height / s);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const p = still ? 1 : through(host), beat = p < 0.32 ? 0 : p < 0.63 ? 1 : 2;
    says.forEach((x, i) => x.classList.toggle('on', i === beat));
    c.fillStyle = '#08070a'; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.42; c.drawImage(table, Math.round(w / 2 - 320), Math.round(h * 0.34 - 132)); c.globalAlpha = 1;
    const shade = (x, y, rx, ry, f) => { c.fillStyle = f; for (let j = -ry; j < ry; j++) { const q = Math.round(rx * Math.sqrt(1 - ((j + .5) / ry) ** 2)); c.fillRect(Math.round(x - q), Math.round(y + j), q * 2, 1); } };
    // pools of lamplight where tokens can lie
    for (const [k, on] of [['rival', beat === 1], ['bowl', beat === 0], ['you', beat === 2]]) {
      const [x, y] = at[k](1, w, h);
      shade(x + (k === 'bowl' ? 11 : -1), y + 14, 58, 20, on ? '#e8a45a22' : '#00000055'); shade(x + (k === 'bowl' ? 11 : -1), y + 14, 40, 13, on ? '#e8a45a2e' : '#00000033');
    }
    const [bx, by] = [Math.round(w / 2), Math.round(h * 0.60)];
    c.imageSmoothingEnabled = false;
    c.drawImage(bowl, bx - 51, by - 14, 102, 48);
    const list = Array.from({ length: 10 }, (_, i) => ({ i, pos: at.bowl(i, w, h), z: i, fly: 0 }));
    for (const [i, a, sa, b, sb, t] of moves) {
      const q = smooth(t, t + HOP, p); if (!q) continue;
      const A = at[a](sa, w, h), B = at[b](sb, w, h);
      list[i].pos = [mix(A[0], B[0], q), mix(A[1], B[1], q) - Math.sin(q * Math.PI) * 46];
      list[i].z = q < 1 ? 50 + sb : sb; list[i].fly = q < 1;
    }
    list.sort((a, b) => a.z - b.z).forEach(o => c.drawImage(chip, Math.round(o.pos[0]), Math.round(o.pos[1])));
    c.fillStyle = '#9c8863'; c.font = '10px Pixel, monospace'; c.textAlign = 'center';
    const L = at.rival(1, w, h), Y = at.you(1, w, h), n = k => moves.filter(m => m[3] === k && p > m[5] + HOP * .6).length - moves.filter(m => m[1] === k && p > m[5] + HOP * .4).length;
    c.fillText('Rival ' + Math.max(0, n('rival')), Math.round(L[0] - 1), Math.round(L[1] + 34)); c.fillText('You ' + n('you'), Math.round(Y[0] - 1), Math.round(Y[1] + 34));
  });
}

// ------------------------------------------------------------------ rivals by lantern light
const LAMP = `#version 300 es
precision highp float;
uniform sampler2D body, bump, back, felt;
uniform vec2 size; uniform vec3 lamp; uniform float who, warm, t;
out vec4 o;
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
void main(){
  vec2 p=floor(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y));
  p.x+=floor(320.-size.x*.5); p.y+=floor(300.-size.y);
  vec3 glow=vec3(1.,.72,.42);
  float d=length((p-lamp.xy)*vec2(1.,1.15));
  float fall=1.45*warm/(1.+pow(d/78.,2.2));
  vec3 c=vec3(0.);
  // harbor behind, only what the lantern reaches
  vec2 b=p-vec2(0.,18.);
  vec3 bg=texelFetch(back,ivec2(clamp(b,vec2(0.),vec2(639.,359.))),0).rgb;
  float f=floor(fall*6.+bayer(p))/6.;
  c=bg*(vec3(.10,.12,.17)+glow*f*.75);
  vec4 tb=texelFetch(felt,ivec2(clamp(p-vec2(0.,42.),vec2(0.),vec2(639.,359.))),0);
  if(p.y>42.&&tb.a>.5) c=tb.rgb*(vec3(.13,.13,.17)+glow*floor(fall*7.+bayer(p))/7.*1.7);
  // the rival, lit the way the game lights them: normal map, five hard steps
  vec2 r=p-vec2(200.,-16.);
  float nef=floor(sin(t*1.3)*.5+.5+.5);
  if(r.y<150.) r.y+=nef;
  if(r.x>=0.&&r.y>=0.&&r.x<240.&&r.y<220.){
    ivec2 i=ivec2(r)+ivec2(int(who)*240,0);
    vec4 a=texelFetch(body,i,0);
    if(a.a>.5){
      vec4 h=texelFetch(bump,i,0);
      vec3 n=vec3(h.r*2.-1.,1.-h.g*2.,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
      vec3 l=normalize(vec3(lamp.xy-p,lamp.z));
      float k=floor(max(0.,dot(n,l))*5.+.5)/5.;
      c=a.rgb*(vec3(.055,.06,.09)+glow*k*fall*2.3)+glow*step(.8,k)*fall*.05;
      if(h.b>.5) c=a.rgb*1.15*max(.35,warm);
    }
  }
  o=vec4(c,1.);
}`;
async function rivals() {
  const host = $('rivals'), cv = $('lamp'), img = $('lantern'), gl = cv.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) { img.hidden = true; return; }
  const pics = await Promise.all(['rivals', 'rivals_n', 'harbor', 'table'].map(n => load(`a/${n}.png?2`)));
  const u = program(gl, '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}', LAMP);
  pics.forEach((p, i) => { texture(gl, i, p); gl.uniform1i(u(['body', 'bump', 'back', 'felt'][i]), i); });
  let W = 0, H = 0, x = 0.62, y = 0.4;
  const N = 6;
  scene(host, (now, dt) => {
    const r = cv.getBoundingClientRect(), asp = r.width / r.height;
    const h = Math.round(Math.max(264, 196 / asp)), w = Math.min(640, Math.round(h * asp));
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(u('size'), w, h); }
    const p = through(host) * N, who = Math.min(N - 1, Math.floor(p)), q = p - who;
    // the light dies between two rivals
    const warm = (who ? smooth(0, 0.14, q) : 1) * (who < N - 1 ? 1 - smooth(0.88, 1, q) : 1);
    let gx = 0.5 + 0.2 * Math.sin(now * 0.6), gy = 0.38 + 0.1 * Math.sin(now * 0.9);
    if (still) { gx = 0.62; gy = 0.36; }
    if (performance.now() - mouse.at < (mouse.touch ? 2500 : 6000)) { gx = clamp((mouse.x - r.left) / r.width); gy = clamp((mouse.y - r.top) / r.height); }
    const e = 1 - Math.exp(-dt * 6); x += (gx - x) * e; y += (gy - y) * e;
    const flick = still ? 1 : 0.94 + 0.06 * Math.sin(now * 11) * Math.sin(now * 7.3);
    gl.uniform3f(u('lamp'), x * W + Math.floor(320 - W / 2), y * H + 300 - H, 46);
    gl.uniform1f(u('who'), who); gl.uniform1f(u('warm'), warm * flick); gl.uniform1f(u('t'), still ? 0 : now);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    img.style.transform = `translate(${Math.round(x * r.width - img.offsetWidth / 2)}px,${Math.round(y * r.height - img.offsetHeight * 0.6)}px) rotate(${still ? 0 : clamp((gx - x) * -60, -18, 18)}deg)`;
    img.style.filter = `brightness(${0.35 + 0.65 * warm})`;
  });
}

// ------------------------------------------------------------------ the hourglass, one minute of falling sand
{
  const cv = $('sand'), c = cv.getContext('2d'), W = 60, H = 100, MID = 50, secs = $('secs');
  const half = y => { const d = Math.abs(y + 0.5 - MID); return d > 41 ? 0 : d < 1.5 ? 1 : Math.min(21, 1 + 21 * Math.sin(Math.min(1, d / 30) * Math.PI / 2) ** 1.5); };
  const open = (x, y) => Math.abs(x + 0.5 - W / 2) < half(y);
  let g = new Uint8Array(W * H), up = 0, left = 60, spin = 0, acc = 0, N = 0;
  for (let y = MID - 2; y > 17; y--) for (let x = 0; x < W; x++) if (open(x, y)) { g[y * W + x] = 1 + (x * 7 + y * 13) % 3; N++; }
  const count = () => { up = 0; for (let i = 0; i < MID * W; i++) if (g[i]) up++; };
  count();
  const step = () => {
    for (let y = H - 2; y >= 0; y--) for (let n = 0; n < W; n++) {
      const x = (n * 37 + y * 11) % W, i = y * W + x;
      if (!g[i] || (y === MID - 1 || y === MID - 2) && y === MID - 1) continue;      // the neck lets grains through on the clock
      const s = Math.random() < 0.5 ? -1 : 1;
      for (const d of [0, s, -s]) { const j = i + W + d; if (open(x + d, y + 1) && !g[j]) { g[j] = g[i]; g[i] = 0; break; } }
    }
  };
  const paint = () => {
    const im = c.createImageData(W, H), px = (x, y, r, gg, b, a = 255) => { if (x >= 0 && x < W && y >= 0 && y < H) im.data.set([r, gg, b, a], (y * W + x) * 4); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = g[y * W + x], a = Math.abs(x + 0.5 - W / 2), h = half(y);
      if (v) px(x, y, ...[[217, 164, 92], [190, 132, 68], [232, 190, 122]][v - 1]);
      else if (a < h) { const lit = x < W / 2 && h - a < 4 && h - a > 2 && y % 50 > 14 && y % 50 < 34; px(x, y, ...(lit ? [120, 108, 98] : [30, 25, 28])); }
      else if (h && a < h + 1.6) px(x, y, 156, 136, 99);
      const cap = y < 9 || y > 90;
      if (cap && a < 26) { const e = y < 9 ? y : 99 - y; px(x, y, ...(e === 0 || e === 8 || a > 25 ? [5, 4, 6] : e < 3 ? [118, 74, 44] : e < 6 ? [84, 50, 34] : [54, 32, 26])); }
      if (!cap && a > 22.6 && a < 25.6) px(x, y, ...(a > 24.6 || a < 23.6 ? [5, 4, 6] : [118, 74, 44]));
    }
    c.putImageData(im, 0, 0);
  };
  const flip = () => {
    if (spin) return;
    spin = 1; cv.classList.add('spin');
    setTimeout(() => {
      const n = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) n[g.length - 1 - i] = g[i];
      g = n; cv.classList.remove('spin'); spin = 0; acc = 0; count(); paint();
    }, still ? 0 : 710);
  };
  $('turn').onclick = flip;
  paint();
  scene($('glass'), (now, dt) => {
    if (spin) return;
    acc += dt * N / 60;
    while (acc >= 1) {
      acc--;
      const i = (MID - 1) * W; let from = -1;
      for (let y = MID - 1; y > MID - 4 && from < 0; y--) for (const x of [29, 30]) if (g[y * W + x]) { from = y * W + x; break; }
      if (from >= 0) { let y = MID; const x = from % W; if (!g[y * W + x]) { g[y * W + x] = g[from]; g[from] = 0; up--; } }
    }
    step(); step(); paint();
    left = Math.ceil(Math.max(0, up) / N * 60);
    if (secs.textContent !== String(left)) { secs.textContent = left; secs.classList.toggle('low', left <= 10); }
  });
}

// ------------------------------------------------------------------ cards, in the game's own words
{
  const CARDS = [
    ['halat_cambazi', 'Rope Acrobat', 'If blocked, swings to the nearest unblocked lane and attacks there.'],
    ['veba_hekimi', 'Plague Doctor', 'Adjacent cards get +1 Health.'],
    ['bogulmus_tayfa', 'Drowned Deckhand', 'When it dies or is sacrificed, it returns to its owner’s hand.'],
    ['kumarhane_sahibi', 'Gambling Den Owner', 'Swaps the Attack and Health of the enemy card it hits.'],
    ['tirpanci', 'Reaper', 'Hits the three lanes in front of it, left to right, with its full Attack.'],
    ['murekkep_baligi', 'Ink Squid', 'When it dies or is sacrificed, the card opposite it freezes for 1 turn.'],
    ['su_yansimasi', 'A card with no name', 'Takes the form of the card opposite: its Attack and ability, never its Health.'],
    ['hancerbaz', 'Knife-Fighter', 'When hit and still alive, it hits its attacker back with its own Attack.'],
    ['grevcibasi', 'Strike Leader', 'Hits for the total Attack of your other cards on the table.'],
    ['haracci', 'Racketeer', 'Hits for the number of tokens your rival holds.'],
    ['rihtim_kargasi', 'Dock Crow', 'The target it hits bleeds: 1 Health at the start of each turn, for 3 turns.'],
    ['lostromo', 'Boatswain', 'Adjacent cards get +1 Attack.'],
    ['balina_avcisi', 'Whaler', 'Damage beyond the target’s Health becomes tokens.'],
    ['agci', 'Netcaster', 'The card it hits loses 1 Attack for 3 turns.'],
  ];
  const hand = $('hand');
  hand.innerHTML = CARDS.map(([id, n]) => `<button type="button" aria-label="${n}"><img src="a/cards/${id}.png" alt="" width="88" height="120" loading="lazy"></button>`).join('');
  const all = [...hand.children];
  let now = 0;
  const pick = (i, move) => {
    now = clamp(i, 0, all.length - 1);
    all.forEach((b, k) => b.classList.toggle('on', k === now));
    $('cname').textContent = CARDS[now][1]; $('ctext').textContent = CARDS[now][2];
    if (move) { const b = all[now]; hand.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - hand.clientWidth / 2, behavior: still ? 'auto' : 'smooth' }); }
  };
  all.forEach((b, i) => {
    b.onclick = () => pick(i, true);
    b.onpointerenter = e => { if (e.pointerType === 'mouse') pick(i); };
    b.onpointermove = e => {
      if (e.pointerType !== 'mouse' || still) return;
      const r = b.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width), y = clamp((e.clientY - r.top) / r.height);
      b.style.cssText = `--ry:${(x - 0.5) * 30};--rx:${(0.5 - y) * 24};--mx:${x * 100}%;--my:${y * 100}%`;
    };
    b.onpointerleave = () => { b.style.cssText = ''; };
  });
  $('prev').onclick = () => pick(now - 1, true); $('next').onclick = () => pick(now + 1, true);
  hand.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pick(now + (e.key === 'ArrowRight' ? 1 : -1), true); } };
  pick(0);
}

// ------------------------------------------------------------------ the city, frame by frame
async function city() {
  const host = $('city'), cv = $('walk'), c = cv.getContext('2d'), N = Number(cv.dataset.n || CITY);
  const got = [], asked = new Set();
  const want = i => { if (i < 0 || i >= N || asked.has(i)) return; asked.add(i); load(`a/city/${String(i).padStart(3, '0')}.webp`).then(m => { got[i] = m; }, () => asked.delete(i)); };
  let near = false, shown = -1, cur = 0;
  const ahead = new IntersectionObserver(([e]) => { if (e.isIntersecting && !near) { near = true; for (let i = 0; i < N; i++) want(i); } }, { rootMargin: '1500px' });
  ahead.observe(host);
  const fit = () => {
    const a = innerWidth / innerHeight, w = Math.min(640, Math.round(360 * a)), h = Math.min(360, Math.round(640 / a));
    cv.width = w; cv.height = h; shown = -1;
  };
  fit(); addEventListener('resize', fit);
  scene(host, (_, dt) => {
    const goal = (still ? 0.1 : through(host)) * (N - 1);
    cur += (goal - cur) * (1 - Math.exp(-dt * 9));
    let i = Math.round(cur); while (i > 0 && !got[i]) i--;
    if (i === shown || !got[i]) return;
    shown = i; c.drawImage(got[i], Math.round((cv.width - 640) / 2), Math.round((cv.height - 360) / 2));
  });
}
const CITY = 96;

// ------------------------------------------------------------------ the fate die
async function die() {
  const host = $('die'), cv = $('d20'), c = cv.getContext('2d'), fate = $('fate');
  const [strip, dig] = await Promise.all([load('a/die.png'), load('a/digits.png')]);
  const HOPS = [0.34, 0.62, 0.82, 1], HIGH = [44, 22, 9, 0];
  let roll = null;
  const paint = k => {
    c.clearRect(0, 0, 160, 110);
    for (const [rx, ry, f] of [[78, 24, '#e8a45a14'], [58, 17, '#e8a45a1c'], [38, 11, '#e8a45a24']]) { c.fillStyle = f; for (let j = -ry; j < ry; j++) { const w = Math.round(rx * Math.sqrt(1 - ((j + .5) / ry) ** 2)); c.fillRect(80 - w, 84 + j, w * 2, 1); } }
    const way = 1 - (1 - k) ** 2.6, x = Math.round(mix(-30, 80, way)), y = 82;
    let h = 0, a = 0;
    for (let i = 0; i < 4; i++) { if (k < HOPS[i]) { let u = (k - a) / (HOPS[i] - a); if (!i) u = 0.4 + u * 0.6; h = HIGH[i] * 4 * u * (1 - u); break; } a = HOPS[i]; }
    c.fillStyle = '#0006';
    for (let j = -6; j < 6; j++) { const w = Math.round((17 - h * 0.12) * Math.sqrt(1 - ((j + .5) / 6) ** 2)); c.fillRect(x + 3 - w, y + 13 + j, w * 2, 1); }
    const rest = k >= 0.95, f = rest ? roll.face : 3 + Math.floor(way * 40) % 16, dx = x - 20, dy = Math.round(y - 22 - h);
    c.drawImage(strip, f * 41, 0, 41, 41, dx, dy, 41, 41);
    if (rest) { const s = String(roll.n); [...s].forEach((q, i) => c.drawImage(dig, q * 6, 0, 6, 9, dx + 21 - s.length * 3 + i * 6, dy + 17, 6, 9)); }
  };
  const go = () => {
    if (roll?.busy) return;
    roll = { n: 1 + Math.floor(Math.random() * 20), face: Math.floor(Math.random() * 3), t: still ? 9 : 0, busy: true };
    host.className = ''; fate.textContent = '';
  };
  $('roll').onclick = go; cv.onclick = go;
  roll = { n: 20, face: 0, t: 9, busy: false }; paint(1);
  scene(host, (_, dt) => {
    if (!roll.busy) return;
    roll.t += dt; const k = Math.min(1, roll.t / 1.7); paint(k);
    if (k < 1) return;
    roll.busy = false;
    const live = roll.n >= 10;
    host.className = live ? 'lives' : 'dies';
    fate.textContent = `${roll.n}. ${live ? 'You walk on.' : 'The run ends here.'}`;
  });
}

// ------------------------------------------------------------------ music
{
  const b = $('sound'); let a = null;
  b.onclick = () => {
    a ??= Object.assign(new Audio('a/menu.mp3'), { loop: true, volume: 0.6 });
    const on = b.getAttribute('aria-pressed') !== 'true';
    const say = v => { b.setAttribute('aria-pressed', v); b.textContent = v ? 'Music on' : 'Music off'; };
    if (on) a.play().then(() => say(true), () => say(false)); else { a.pause(); say(false); }
  };
  document.addEventListener('visibilitychange', () => { if (a && document.hidden) a.pause(); else if (a && b.getAttribute('aria-pressed') === 'true') a.play().catch(() => {}); });
}

for (const f of [sea, chips, rivals, city, die]) f().catch(e => console.error(f.name, e));

// E-posta kaydı: Kit formunun numarası yazılınca görünür.
const KIT_FORM = '10394225';
const mail = document.getElementById('mail');
if (KIT_FORM) {
  const says = document.getElementById('mailsays');
  mail.action = `https://app.kit.com/forms/${KIT_FORM}/subscriptions`;
  mail.hidden = false;
  mail.addEventListener('submit', async (e) => {
    e.preventDefault();
    says.textContent = 'Sending.';
    try {
      const r = await fetch(mail.action, { method: 'POST', body: new FormData(mail), headers: { Accept: 'application/json' } });
      const d = await r.json();
      if (!r.ok || d.status === 'failed') throw new Error('kit');
      if (d.status === 'quarantined' && d.url) {      // Kit bazen insan denetimi ister
        says.innerHTML = '<a target="_blank" rel="noopener">One more step: prove you are human.</a>';
        says.firstChild.href = d.url;
        return;
      }
      says.textContent = 'Check your inbox and confirm. Then you are on the list.';
      mail.reset();
    } catch {
      says.textContent = 'Finish signing up in the tab that opened.';
      mail.submit();
    }
  });
}

// ------------------------------------------------------------------ count me in: the lantern on the pier
// The server gives no number until 1,000 people are counted.
const COUNTER = 'https://count.karavoragame.workers.dev';
const PIER = `#version 300 es
precision highp float;
uniform sampler2D back; uniform vec2 size; uniform float off, lit, t; out vec4 o;
float bayer(vec2 p){ivec2 i=ivec2(p)&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[i.y*4+i.x])+.5)/16.;}
void main(){
  vec2 p=vec2(floor(gl_FragCoord.x)+off,floor(size.y-gl_FragCoord.y));
  vec3 a=texelFetch(back,ivec2(p),0).rgb;
  float window=step(a.b,a.r*.5)*step(.42,a.r)*step(p.y,132.);
  vec2 d=p-vec2(64.,71.);
  float deck=step(150.,p.y);
  if(deck>.5) d=vec2(d.x*.62,(p.y-150.)*.9+34.);
  float reach=mix(0.,310.,lit), r=length(d);
  float fall=clamp(1.-r/max(reach,1.),0.,1.); fall=pow(fall,1.35);
  fall=floor(fall*7.+bayer(p))/7.;
  vec3 c=a*vec3(.40,.43,.56);
  c+=a*vec3(2.5,1.45,.72)*fall*lit*(deck>.5?1.25:.6);
  c=mix(c,a*vec3(1.25,.95,.7),window*lit);
  vec2 g=p-vec2(64.,71.);
  if(abs(g.x)<6.&&abs(g.y)<9.&&a.r>.35){
    float core=1.-length(g*vec2(.16,.1));
    c=mix(vec3(.10,.10,.13)*(a.r*1.6),mix(vec3(.93,.45,.14),vec3(1.,.93,.66),step(.35,core+.08*sin(t*9.))),step(.04,lit));
  }
  o=vec4(c,1.);
}`;
async function pier() {
  const host = $('wait'), cv = $('pier'), btn = $('count'), says = $('waitsays'), head = $('waithead');
  host.hidden = false; document.querySelectorAll('.waitlink').forEach(a => { a.hidden = false; });
  const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let on = keep.get('counted') === '1', near = 0, lit = on ? 1 : 0;
  const crowd = n => { if (!n) return; const b = document.createElement('b'); b.textContent = n.toLocaleString('en'); head.replaceChildren(b, ' people are waiting for KARAVORA.'); };
  const done = () => { on = true; keep.set('counted', '1'); btn.hidden = true; says.textContent = 'You are counted. Your lantern is lit.'; };
  if (on) done();
  fetch(COUNTER + '/n').then(r => r.json()).then(d => crowd(d.n)).catch(() => {});

  btn.onpointerenter = btn.onfocus = () => { near = 0.16; };
  btn.onpointerleave = btn.onblur = () => { near = 0; };
  btn.onclick = async () => {
    btn.disabled = true; says.textContent = 'Striking a match.';
    try {
      const r = await fetch(COUNTER + '/say', { method: 'POST' });
      if (!r.ok) throw new Error(r.status);
      const d = await r.json(); done(); crowd(d.n);
    } catch { says.textContent = 'The match went out. Try again.'; }
    btn.disabled = false;
  };

  const gl = cv.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return;
  const u = program(gl, '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}', PIER);
  texture(gl, 0, await load('a/harbor.png?2'));
  scene(host, (now, dt) => {
    const r = cv.getBoundingClientRect(), a = r.width / r.height, w = Math.min(640, Math.round(360 * a)), h = Math.min(360, Math.round(640 / a));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const goal = on ? 1 : near; lit = still ? goal : lit + (goal - lit) * (1 - Math.exp(-dt * (on ? 1.8 : 7)));
    gl.uniform2f(u('size'), w, h); gl.uniform1f(u('off'), 0);
    gl.uniform1f(u('lit'), lit * (still ? 1 : 0.97 + 0.03 * Math.sin(now * 11) * Math.sin(now * 7.3))); gl.uniform1f(u('t'), still ? 0 : now);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
}
pier().catch(e => console.error('pier', e));
