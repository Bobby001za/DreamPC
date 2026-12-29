// Smoke that shows how air moves through the PC. It follows the real places of the fans, the cooler, the graphics card and the power supply of this build.
// Lengths are in case mm (x rear to front, y glass to back, z up), turned into metres at the end. It is a picture of the likely path, not a measurement.
import * as T from '../vendor/three/three.module.js';
import { LITE } from './void.js';
const mm = (x, y, z) => new T.Vector3(x / 1000, z / 1000, -y / 1000), N = 96, add = (a, d, k) => a.map((v, i) => v + d[i] * k);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// what each fan does, from where it sits and which way it faces
export function role(f, deep, top) {
  const [x, , z] = f.at, ax = f.ax.map(Math.abs), way = ax.indexOf(Math.max(...ax));
  if (way === 0) return x < deep / 2 ? ['out', [-1, 0, 0], 'rear'] : ['in', [-1, 0, 0], 'front']; if (way === 1) return ['in', [0, Math.sign(-f.at[1]) || -1, 0], 'side']; return z > top / 2 ? ['out', [0, 0, 1], 'roof'] : ['in', [0, 0, 1], 'floor'];
}
// the places where air enters and leaves, and every route between them. P = [point, spread, heat]
export function routes({ fans, room, gpu, tower, psu, rad }) {
  const deep = room.deep || 470, top = room.top || 485, low = room.low || 0, wide = -92, ins = [], outs = [], R = [];
  for (const f of fans) { const [w, d, side] = role(f, deep, top), o = { ...f, d, side, r: f.size * .4 }; const L = w === 'in' ? ins : outs; if (!L.some(p => Math.hypot(...p.at.map((v, i) => v - o.at[i])) < 50)) L.push(o); }
  const count = { in: ins.length, out: outs.length, sides: [...new Set(ins.map(f => f.side))], exits: [...new Set(outs.map(f => f.side))], rad: !!rad };
  if (!ins.length) for (const k of [.32, .62]) ins.push({ at: [deep - 28, -20, low + (top - low) * k], d: [-1, 0, 0], side: 'front', r: 55, still: true });      // nothing pushes air in, so the other fans pull it through the vents
  if (!outs.some(o => o.side === 'rear')) outs.push({ at: [12, -20, Math.min(top - 90, 382)], d: [-1, 0, 0], side: 'rear', r: 42, still: true }); if (!outs.some(o => o.side === 'roof') && ins.length > 2) outs.push({ at: [Math.min(230, deep * .5), -30, top - 14], d: [0, 0, 1], side: 'roof', r: 60, still: true });
  const enter = f => { const s = f.r, a = f.at; if (f.side === 'floor') { const under = a[2] - low < 60, y = under ? low + 7 : a[2] - 48; return under ? [[[a[0] + 10, -230, y + 14], s * .7, 0], [[a[0], -120, y], s * .45, 0], [[a[0], a[1] - 12, Math.min(y + 8, a[2] - 20)], s * .5, 0], [a, s, 0]] : [[[deep - 30, a[1], y - 25], s * .5, 0], [[a[0] + 30, a[1], y - 8], s * .5, 0], [a, s, 0]]; } const far = f.side === 'side' ? 120 : 190; return [[add(a, f.d, -far), s * 1.35, 0], [add(a, f.d, -far * .42), s * 1.1, 0], [a, s, 0]]; };
  const leave = (o, h) => { const s = o.r, a = o.at, hot = Math.min(1, h + (rad && o.rad ? .35 : 0)); return [[add(a, o.d, -45), s * .9, h], [a, s * .9, h + (hot - h) * .6], [add(a, o.d, 70), s * 1.05, hot], [add(add(a, o.d, 170), [0, 0, 1], o.side === 'rear' ? 35 : 0), s * 1.7, hot * .85], [add(add(a, o.d, 270), [0, 0, 1], o.side === 'rear' ? 95 : 0), s * 2.4, hot * .6]]; };
  const near = p => [...outs].sort((a, b) => Math.hypot(...a.at.map((v, i) => v - p[i])) * (a.still ? 1.5 : 1) - Math.hypot(...b.at.map((v, i) => v - p[i])) * (b.still ? 1.5 : 1)), push = (P, w, name) => R.push({ P, w, name });
  const G = gpu, block = z => G && z > G.lo[2] - 30 && z < G.hi[2] + 25;
  // round the graphics card, either in front of it or past its glass side
  const past = (from, to) => { if (!G || (from[2] - G.lo[2] > 0) === (to[2] - G.hi[2] > 0) && !block(from[2])) return []; const front = deep - 60 > G.hi[0] + 40, z = (G.lo[2] + G.hi[2]) / 2; return from[2] > G.hi[2] ? [] : [[front ? [G.hi[0] + 42, -10, z] : [Math.min(G.hi[0], deep - 70) - 60, Math.max(wide, G.lo[1] - 16), z], front ? 26 : 9, .12]]; };
  ins.forEach((f, i) => {
    const s = f.r, I = enter(f), a = add(f.at, f.d, 60), w = f.still ? .6 : 1; let used = false;
    if (tower && (!G || a[2] > G.lo[2] - 140)) { const c = tower, m = [c.hi[0] + 34, (c.lo[1] + c.hi[1]) / 2, (c.lo[2] + c.hi[2]) / 2], e = [c.lo[0] - 22, m[1], m[2]], o = outs.filter(q => q.side === 'rear')[0] || near(e)[0]; push([...I, [a, s, .02], ...past(a, m), [m, 46, .1], [[(m[0] + e[0]) / 2, m[1], m[2]], 44, .55], [e, 44, .8], ...leave(o, .72)], w, 'cooler'); used = true; }
    if (G && G.fans.length && (a[2] < G.hi[2] || i === 0 || f.side !== 'front')) { const g = G.fans[i % G.fans.length], b = [g[0], g[1], G.lo[2] - 34], drop = a[2] > G.hi[2] ? [[[Math.min(deep - 55, G.hi[0] + 45), -20, (G.lo[2] + G.hi[2]) / 2], 24, .05]] : []; const u = [g[0] + (i % 2 ? 25 : -25), Math.max(wide, G.lo[1] - 14), (G.lo[2] + G.hi[2]) / 2 + 8], v = [g[0] - 12, -45, G.hi[2] + 52], o = near(v)[i % Math.min(2, outs.length)]; push([...I, [a, s * .9, .02], ...drop, [b, 38, .1], [[g[0], g[1], G.lo[2] + 12], 38, .4], [u, 11, .95], [v, 34, .9], ...leave(o, .75)], w, 'card'); used = true; }
    const o = near(a)[(i + 1) % Math.min(3, outs.length)], c = [Math.min(a[0], deep * .55), -35, Math.min(top - 110, Math.max(a[2], G ? G.hi[2] + 60 : low + 170))]; if (!used || i % 2 || o.rad) push([...I, [a, s, .02], ...past(a, c), [c, s * .85, .12], ...leave(o, .2)], w * (used ? .55 : 1), 'sweep');
  });
  outs.filter(o => o.rad && !R.some(r => r.P.some(p => p[0] === o.at))).forEach((o, i) => { const f = ins[i % ins.length], a = add(f.at, f.d, 60), c = [o.at[0] + 20, -30, Math.max(G ? G.hi[2] + 55 : 200, o.at[2] - 150)]; push([...enter(f), [a, f.r, .02], ...past(a, c), [c, 40, .15], ...leave(o, .3)], .8, 'radiator'); });
  if (psu) { const c = psu.lo.map((v, i) => (v + psu.hi[i]) / 2), back = !!room.psu; push(back ? [[[c[0], psu.hi[1] + 150, c[2]], 50, 0], [[c[0], psu.hi[1] + 25, c[2]], 42, 0], [c, 30, .3], [[12, c[1], c[2]], 26, .5], [[-90, c[1], c[2]], 34, .5], [[-190, c[1], c[2] + 30], 60, .3]] : [[[c[0] + 10, -230, low + 18], 30, 0], [[c[0], -120, low + 8], 14, 0], [[c[0], c[1], low + 10], 20, 0], [c, 28, .3], [[12, c[1], c[2]], 28, .5], [[-90, c[1], c[2] + 5], 36, .5], [[-190, c[1], c[2] + 35], 60, .3]], .55, 'psu'); }
  return { R, count };
}
// soft uneven puffs, four on one picture
function puffs() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 2; const x = c.getContext('2d'); let n = 7; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 4; k++) for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * S * .27, r = S * (.04 + rnd() * .13), X = (k % 2 + .5) * S + Math.cos(a) * d, Y = ((k >> 1) + .5) * S + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, r), v = .06 + rnd() * .16; g.addColorStop(0, `rgba(255,255,255,${v})`); g.addColorStop(.5, `rgba(255,255,255,${v * .45})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); }
  const t = new T.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}
const HEAT = `vec3 heat(float h){ vec3 c=mix(vec3(.45,.86,1.),vec3(.72,.62,1.),smoothstep(.12,.45,h)); c=mix(c,vec3(1.,.42,.30),smoothstep(.45,.9,h)); vec3 d=mix(vec3(.08,.45,.74),vec3(.42,.24,.80),smoothstep(.12,.45,h)); d=mix(d,vec3(.86,.18,.08),smoothstep(.45,.9,h)); return mix(c,d,lite); }`;
export class Airflow {
  constructor(small) {
    const n = this.n = small ? 1700 : 3800; this.g = new T.Group(); this.g.visible = false; this.on = false; this.a = 0; this.key = ''; this.t = { value: 0 }; this.show = { value: 0 }; this.px = { value: 1 }; this.lines = [];
    const G = this.geo = new T.BufferGeometry(); this.at = new Float32Array(n * 3); this.d = new Float32Array(n * 4); G.setAttribute('position', new T.BufferAttribute(this.at, 3).setUsage(T.DynamicDrawUsage)); G.setAttribute('d', new T.BufferAttribute(this.d, 4).setUsage(T.DynamicDrawUsage)); const seed = new Float32Array(n); for (let i = 0; i < n; i++) seed[i] = Math.random(); G.setAttribute('seed', new T.BufferAttribute(seed, 1));
    this.p = Array.from({ length: n }, () => ({ r: 0, s: -1, a: Math.random() * 6.283, d: Math.sqrt(Math.random()), v: .8 + Math.random() * .4, w: Math.random() * 6.283 }));
    const M = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: puffs() }, px: this.px, show: this.show, lite: LITE, t: this.t }, vertexShader: `attribute vec4 d; attribute float seed; varying float h,a,s; uniform float px; void main(){ h=d.x; a=d.y; s=seed; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; a*=smoothstep(.06,.22,-p.z); gl_PointSize=min(420.,d.z*px*projectionMatrix[1][1]/-p.z); if(d.y<=.002) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform sampler2D map; uniform float show,lite,t; varying float h,a,s; ${HEAT} void main(){ float r=s*6.283+t*(s-.5)*.7,c=cos(r),e=sin(r); vec2 q=gl_PointCoord-.5; q=mat2(c,-e,e,c)*q*1.05; if(max(abs(q.x),abs(q.y))>.5) discard; vec2 cell=vec2(mod(floor(s*16.),2.),mod(floor(s*8.),2.)); float m=texture2D(map,(q+.5+cell)*.5).a; gl_FragColor=vec4(heat(h),m*a*show*mix(1.,.72,lite));
      #include <colorspace_fragment>
      }` });
    const P = new T.Points(G, M); P.frustumCulled = false; P.renderOrder = 7; this.g.add(P);
    this.line = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.t, show: this.show, lite: LITE }, vertexShader: 'attribute vec2 k; varying vec2 v; varying float u; void main(){ v=k; u=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; varying float u; uniform float t,show,lite; ${HEAT} void main(){ float w=fract(v.y*3.2-t*.95), a=smoothstep(0.,.75,w)*smoothstep(1.,.93,w); gl_FragColor=vec4(heat(v.x)*mix(1.25,1.,lite),a*show*smoothstep(0.,.1,u)*smoothstep(1.,.75,u)*.75);
      #include <colorspace_fragment>
      }` });
  }
  // a new build: work out the routes and share the smoke between them
  set(info) {
    for (const l of this.lines) { this.g.remove(l); l.geometry.dispose(); } this.lines = []; const { R, count } = routes(info); this.count = count; this.R = R.map(({ P, w, name }, q) => {
      const c = new T.CatmullRomCurve3(P.map(p => mm(...p[0])), false, 'centripetal'); c.arcLengthDivisions = 400; const F = c.computeFrenetFrames(N), len = c.getLength(), o = { w: w * len, len, name, p: new Float32Array((N + 1) * 3), n: new Float32Array((N + 1) * 3), b: new Float32Array((N + 1) * 3), r: new Float32Array(N + 1), h: new Float32Array(N + 1) };
      for (let i = 0; i <= N; i++) { const t = c.getUtoTmapping(i / N) * (P.length - 1), j = Math.min(P.length - 2, Math.floor(t)), f = t - j, e = f * f * (3 - 2 * f); c.getPointAt(i / N).toArray(o.p, i * 3); F.normals[i].toArray(o.n, i * 3); F.binormals[i].toArray(o.b, i * 3); o.r[i] = (P[j][1] + (P[j + 1][1] - P[j][1]) * e) / 1000; o.h[i] = P[j][2] + (P[j + 1][2] - P[j][2]) * e; }
      for (const a of [q * 1.3, q * 1.3 + 3.14]) { const L = []; for (let i = 0; i <= N; i += 2) L.push(this.spot(o, i / N, a, .55, new T.Vector3())); const C = new T.CatmullRomCurve3(L, false, 'centripetal'), g = new T.TubeGeometry(C, 160, .0011, 5), uv = g.attributes.uv, k = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); k[i * 2] = o.h[Math.round(u * N)]; k[i * 2 + 1] = u * len + q * .37; } g.setAttribute('k', new T.BufferAttribute(k, 2)); const m = new T.Mesh(g, this.line); m.renderOrder = 8; m.frustumCulled = false; this.g.add(m); this.lines.push(m); }
      return o;
    });
    const all = this.R.reduce((a, r) => a + r.w, 0); this.thin = Math.min(1, all / 4.5);
    let q = 0, sum = this.R[0]?.w || 0; this.p.forEach((p, i) => { while (q < this.R.length - 1 && (i + .5) / this.n > sum / all) sum += this.R[++q].w; p.r = q; p.s = calm ? Math.random() : -Math.random() * 1.1; });      // below zero: still waiting outside, so the smoke pours in
  }
  spot(o, u, a, d, v) { const x = Math.min(N - 1e-4, Math.max(0, u * N)), i = x | 0, f = x - i, A = i * 3, r = (o.r[i] + (o.r[i + 1] - o.r[i]) * f) * d, c = Math.cos(a) * r, s = Math.sin(a) * r, m = (L, k) => L[A + k] + (L[A + 3 + k] - L[A + k]) * f; return v.set(m(o.p, 0) + m(o.n, 0) * c + m(o.b, 0) * s, m(o.p, 1) + m(o.n, 1) * c + m(o.b, 1) * s, m(o.p, 2) + m(o.n, 2) * c + m(o.b, 2) * s); }
  step(dt, on, blow, px) {
    this.a += ((on ? 1 : 0) - this.a) * (1 - Math.exp(-dt * (on ? 2.2 : 5))); this.show.value = this.a; this.g.visible = this.a > .01; if (!this.g.visible || !this.R) return; if (calm) blow = 0; this.px.value = px; this.t.value += dt * blow; const v = this.v ||= new T.Vector3(), t = this.t.value;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i], o = this.R[p.r]; p.s += dt * blow * p.v * .3 / o.len; if (p.s > 1) { p.s -= 1; p.a = Math.random() * 6.283; p.d = Math.sqrt(Math.random()); } const D = i * 4; if (p.s <= 0) { this.d[D + 1] = 0; continue; }
      const u = p.s, k = u * N | 0, r = o.r[k], h = o.h[k]; this.spot(o, u, p.a + u * o.len * 3.2, p.d, v); const w = Math.min(.007, r * .16); v.x += Math.sin(t * 1.1 + p.w + v.y * 31) * w; v.y += Math.sin(t * .9 + p.w * 2 + v.x * 27) * w; v.z += Math.cos(t + p.w * 3 + v.y * 23) * w; v.toArray(this.at, i * 3);
      this.d[D] = h; this.d[D + 1] = Math.min(1, u / .07) * Math.min(1, (1 - u) / .22) * Math.min(1, .034 / (r + .008)) * .36 * this.thin; this.d[D + 2] = .02 + r * .8;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.d.needsUpdate = true;
  }
}
