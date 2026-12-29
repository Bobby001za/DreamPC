// Cable styling: colours per wire, sleeving, light-up cables, combs and plug colour. Works on any model whose cables sit under a Cable_ node.
import * as T from '../vendor/three/three.module.js'; import { glsl } from './lights.js';
export const COLOURS = [['black', 'Black', 0x0b0b0d], ['white', 'White', 0xe4e4e6], ['grey', 'Grey', 0x5c5f66], ['red', 'Red', 0xc3121c], ['orange', 'Orange', 0xe5630b], ['yellow', 'Yellow', 0xe6b800], ['green', 'Green', 0x14893b], ['teal', 'Teal', 0x0aa5a0], ['blue', 'Blue', 0x1550d0], ['purple', 'Purple', 0x6426c4], ['pink', 'Pink', 0xe85aa6], ['sand', 'Sand', 0xb08d62]];
export const OPTIONS = { style: [['plain', 'Standard'], ['sleeved', 'Sleeved'], ['light', 'Light-up']], pattern: [['one', 'One colour'], ['stripes', 'Stripes'], ['half', 'Half and half'], ['middle', 'Centre band'], ['edges', 'Edge lines'], ['fade', 'Fade']], comb: [['none', 'None'], ['clear', 'Clear'], ['black', 'Black'], ['white', 'White']], plug: [['black', 'Black'], ['white', 'White']] };
export const PLAIN = { style: 'plain', pattern: 'one', a: 'black', b: 'white', comb: 'none', plug: 'black' };
const KEYS = ['style', 'pattern', 'a', 'b', 'comb', 'plug'], tone = Object.fromEntries(COLOURS.map(c => [c[0], new T.Color(c[2])]));
export const pack = l => KEYS.every(k => l[k] === PLAIN[k]) ? '' : KEYS.map(k => l[k]).join('-');
export const unpack = s => { const v = (s || '').split('-'), l = { ...PLAIN }; KEYS.forEach((k, i) => { if ((k === 'a' || k === 'b' ? COLOURS : OPTIONS[k]).some(o => o[0] === v[i])) l[k] = v[i]; }); return l; };
// which colour wire number `i` of `n` gets
export function mix(l, i, n) { const A = tone[l.a], B = tone[l.b], t = n < 2 ? 0 : i / (n - 1); return l.pattern === 'fade' ? A.clone().lerp(B, t) : { one: false, stripes: i % 2 === 1, half: i >= n / 2, middle: Math.abs(t - .5) < .2, edges: i === 0 || i === n - 1 }[l.pattern] ? B : A; }
const COMBS = { Cable_board: [17], Cable_cpu: [15], Cable_gpu: [24], Cable_own: [26, 74] };     // mm from the plug
const owner = (o, g) => { for (let c = o; c && c !== g; c = c.parent) if (/^Cable_[a-z]+$/.test(c.name)) return c.name; return ''; };
// splits one cable mesh into its wires, each as rings running from the plug to the far end
function wires(o, toCase, mm) {
  const P = o.userData.home || o.geometry.attributes.position.array, N = o.geometry.attributes.normal.array, ix = o.geometry.index.array, n = P.length / 3, id = new Int32Array(n), seen = new Map(), at = []; const g = 50 / mm;
  for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * g) + '_' + Math.round(P[i * 3 + 1] * g) + '_' + Math.round(P[i * 3 + 2] * g); let here = seen.get(k); if (!here) seen.set(k, here = []); let j = here.find(j => N[at[j] * 3] * N[i * 3] + N[at[j] * 3 + 1] * N[i * 3 + 1] + N[at[j] * 3 + 2] * N[i * 3 + 2] > .5); if (j === undefined) { here.push(j = at.length); at.push(i); } id[i] = j; }     // two wires that touch face opposite ways, so they stay apart
  const near = at.map(() => new Set()); for (let i = 0; i < ix.length; i += 3) { const a = id[ix[i]], b = id[ix[i + 1]], c = id[ix[i + 2]]; near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
  const flood = s => { const d = new Map([[s, 0]]), q = [s]; for (const v of q) for (const w of near[v]) if (!d.has(w)) { d.set(w, d.get(v) + 1); q.push(w); } return [d, q]; };
  const done = new Uint8Array(at.length), out = [], caps = [], of = new Int32Array(at.length), v = new T.Vector3();
  for (let s = 0; s < at.length; s++) {
    if (done[s]) continue; const all = flood(s)[1]; if (all.length < 24) { for (const k of all) { done[k] = 1; of[k] = -1; } caps.push(all); continue; } let [d, q] = flood(all.at(-1)); const far = q.at(-1), z = k => v.set(P[at[k] * 3], P[at[k] * 3 + 1], P[at[k] * 3 + 2]).applyMatrix4(toCase).z; if (z(far) > z(q[0])) [d, q] = flood(far);     // start at the end nearest the glass
    const rings = []; for (const [k, l] of d) (rings[l] ||= []).push(at[k]); for (const k of q) { done[k] = 1; of[k] = out.length; } out.push({ rings });
  }
  // the flat end caps are separate pieces: each belongs to the tube it shares the most points with
  const spot = new Map(); for (const here of seen.values()) for (const j of here) spot.set(j, here); for (const cap of caps) { const votes = {}; for (const k of cap) for (const j of spot.get(k)) if (of[j] >= 0) votes[of[j]] = (votes[of[j]] || 0) + 1; const best = +(Object.entries(votes).sort((a, b) => b[1] - a[1])[0] || [0])[0]; cap.own = best; } for (const cap of caps) for (const k of cap) of[k] = cap.own;
  const wire = new Int32Array(n); for (let i = 0; i < n; i++) wire[i] = of[id[i]]; return { list: out, wire };
}
const centre = (A, ring, out) => { out.set(0, 0, 0); for (const i of ring) { out.x += A[i * 3]; out.y += A[i * 3 + 1]; out.z += A[i * 3 + 2]; } return out.multiplyScalar(1 / ring.length); };
// the direction a row of wires is widest in
function across(C) { const m = C.reduce((a, c) => a.add(c), new T.Vector3()).multiplyScalar(1 / C.length); let u = new T.Vector3(.61, .53, .59); for (let k = 0; k < 24; k++) { const w = new T.Vector3(); for (const c of C) { const e = c.clone().sub(m); w.addScaledVector(e, e.dot(u)); } if (w.lengthSq() < 1e-20) break; u = w.normalize(); } return [m, u]; }
function study(o, own, toCase) {
  const mm = .001 / toCase.getMaxScaleOnAxis(), { list, wire } = wires(o, toCase, mm), P = o.userData.home || o.geometry.attributes.position.array, V = () => new T.Vector3();
  list.forEach(w => { w.mid = w.rings.map(r => centre(P, r, V())); w.end = w.mid[2] || w.mid[0]; });
  const groups = []; for (const w of list) { const hit = groups.filter(g => g.some(q => q.end.distanceTo(w.end) < 7 * mm)); const g = [w, ...hit.flat()]; for (const h of hit) groups.splice(groups.indexOf(h), 1); groups.push(g); }
  for (const g of groups) { const [m, u] = across(g.map(w => w.end)); g.sort((a, b) => a.end.dot(u) - b.end.dot(u)); let col = 0; g.forEach((w, i) => { if (i && w.end.dot(u) - g[i - 1].end.dot(u) > 1.2 * mm) col++; w.col = col; }); g.forEach(w => w.cols = col + 1); }
  const combs = []; for (const d of COMBS[own] || []) for (const g of groups) {
    const w = g[g.length >> 1]; let run = 0, k = 1; while (k < w.mid.length - 3 && run < d * mm) run += w.mid[k].distanceTo(w.mid[++k]);
    const t = w.mid[k + 1].clone().sub(w.mid[k - 1]).normalize(), rings = g.map(q => q.rings[q.mid.reduce((b, c, i) => { const e = c.clone().sub(w.mid[k]), s = Math.abs(e.dot(t)) + (e.length() > 32 * mm ? 1e6 : 0); return s < b[0] ? [s, i] : b; }, [Infinity, 0])[1]]);
    combs.push({ rings, next: g.map((q, i) => q.rings[Math.min(q.rings.length - 1, q.rings.indexOf(rings[i]) + 2)]) });
  }
  return { list, wire, combs, mm, ao: null };
}
const HOLD = { clear: [0xdfe6ee, .38], black: [0x0c0c0e, 1], white: [0xe2e2e4, 1] };
export class Cables {
  constructor(lights) { this.look = { ...PLAIN }; this.lights = lights; this.fades = new Set(); this.used = false; }
  // dresses the cables of one part. `toCase` turns a mesh's own points into the case's space
  dress(g, toCase, now) {
    if (!this.used && !pack(this.look)) return; this.used = true;
    const jobs = []; g.traverse(o => { if (o.isMesh && !o.userData.comb) { const own = owner(o, g); if (own) jobs.push([o, own]); } });
    for (const [o, own] of jobs) { if (o.material.name === 'CableBlack') this.paint(o, own, toCase(o), now); else if (o.material.name === 'Plastic') { if (!o.userData.mine) { o.material = o.material.clone(); o.userData.mine = true; } o.material.color.setHex(this.look.plug === 'white' ? 0xd2d2d5 : 0x1d1d20); } }
  }
  paint(o, own, toCase, now) {
    const S = o.userData.wires ||= study(o, own, toCase), G = o.geometry, n = G.attributes.position.count;
    if (!S.ao) { const c = G.attributes.color; S.ao = new Float32Array(n).map((_, i) => c ? c.getX(i) : 1); const first = new Float32Array(n * 3), k = o.material.color; for (let i = 0; i < n; i++) { first[i * 3] = k.r * S.ao[i]; first[i * 3 + 1] = k.g * S.ao[i]; first[i * 3 + 2] = k.b * S.ao[i]; } G.setAttribute('color', new T.BufferAttribute(first, 3)); o.material = this.cloth(1 / S.mm); }
    const look = this.look, tint = S.list.map(w => mix(look, w.col, w.cols)), to = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const c = tint[S.wire[i]], a = S.ao[i]; to[i * 3] = c.r * a; to[i * 3 + 1] = c.g * a; to[i * 3 + 2] = c.b * a; }
    const at = G.attributes.color, U = o.material.userData.u, goal = [look.style === 'sleeved' ? 1 : 0, look.style === 'light' ? 1 : 0]; if (now) { at.array.set(to); at.needsUpdate = true; U.sleeve.value = goal[0]; U.lit.value = goal[1]; this.fades.delete(o); } else { o.userData.fade = { from: at.array.slice(), to, t: 0, u0: [U.sleeve.value, U.lit.value], u1: goal }; this.fades.add(o); }
    this.combs(o, S);
  }
  cloth(unit) {
    const m = new T.MeshStandardMaterial({ name: 'CableBlack', vertexColors: true, roughness: .62 }), u = m.userData.u = { sleeve: { value: 0 }, lit: { value: 0 }, perMm: { value: unit } }; m.customProgramCacheKey = () => 'cable';
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); this.lights.hook(s, 'pc');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float sleeve,lit,perMm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position*perMm; transformed+=normalize(normal)*(sleeve*.32+lit*.3)/perMm;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float sleeve,lit;\nfloat weave(vec3 p){ return sin((p.x+p.y+p.z)*5.2)*sin((p.x-p.y+p.z*.6)*5.2); }\n' + glsl('vec3 spec(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return c*c*(3.-2.*c); }', 2))
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fine=1.-smoothstep(.12,.55,length(fwidth(vP))); float knit=weave(vP)*fine*sleeve; diffuseColor.rgb*=1.+knit*.42;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,sleeve);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lit*(paint((vP.x+vP.y*.7+vP.z)*.009)*.95+.04);'); }; return m;
  }
  combs(o, S) {
    const h = HOLD[this.look.comb]; for (const c of S.combs) {
      if (!h) { if (c.mesh) c.mesh.visible = false; continue; }
      if (!c.mesh) { const C = this.frame(o, c, o.userData.home || o.geometry.attributes.position.array), w = C.wide + 3.6 * S.mm, t = C.tall + 3.6 * S.mm, r = Math.min(1.6 * S.mm, t / 2.2), q = new T.Shape(); q.moveTo(-w / 2 + r, -t / 2); q.lineTo(w / 2 - r, -t / 2); q.quadraticCurveTo(w / 2, -t / 2, w / 2, -t / 2 + r); q.lineTo(w / 2, t / 2 - r); q.quadraticCurveTo(w / 2, t / 2, w / 2 - r, t / 2); q.lineTo(-w / 2 + r, t / 2); q.quadraticCurveTo(-w / 2, t / 2, -w / 2, t / 2 - r); q.lineTo(-w / 2, -t / 2 + r); q.quadraticCurveTo(-w / 2, -t / 2, -w / 2 + r, -t / 2);
        const e = new T.ExtrudeGeometry(q, { depth: 2.6 * S.mm, bevelEnabled: true, bevelSize: .3 * S.mm, bevelThickness: .3 * S.mm, bevelSegments: 2, curveSegments: 6 }); e.translate(0, 0, -1.3 * S.mm); c.wide = C.wide; c.mesh = new T.Mesh(e, new T.MeshStandardMaterial({ roughness: .3 })); c.mesh.userData.comb = true; c.mesh.matrixAutoUpdate = false; c.mesh.castShadow = c.mesh.receiveShadow = true; o.add(c.mesh); }
      const m = c.mesh.material; m.color.setHex(h[0]); m.opacity = h[1]; if (m.transparent !== h[1] < 1) { m.transparent = h[1] < 1; m.needsUpdate = true; } this.place(o, c);
    }
  }
  frame(o, c, A) { const V = () => new T.Vector3(), C = c.rings.map(r => centre(A, r, V())), [m, u] = across(C), t = c.next.reduce((s, r) => s.add(centre(A, r, V())), V()).multiplyScalar(1 / C.length).sub(m); t.addScaledVector(u, -t.dot(u)).normalize(); const v = V().crossVectors(t, u); const span = d => { const s = C.map(p => p.dot(d)); return Math.max(...s) - Math.min(...s); }; return { m, u, v, t, wide: span(u), tall: span(v) }; }
  place(o, c) { const F = this.frame(o, c, o.geometry.attributes.position.array); c.mesh.matrix.makeBasis(F.u, F.v, F.t).setPosition(F.m); c.mesh.visible = !!HOLD[this.look.comb] && F.wide > c.wide * .5; c.mesh.matrixWorldNeedsUpdate = true; }     // a spare lead that is folded away needs no comb
  step(dt) { for (const o of this.fades) { const f = o.userData.fade, at = o.geometry.attributes.color, U = o.material.userData.u; f.t = Math.min(1, f.t + dt / .45); const w = f.t * f.t * (3 - 2 * f.t); for (let i = 0; i < f.to.length; i++) at.array[i] = f.from[i] + (f.to[i] - f.from[i]) * w; at.needsUpdate = true; U.sleeve.value = f.u0[0] + (f.u1[0] - f.u0[0]) * w; U.lit.value = f.u0[1] + (f.u1[1] - f.u0[1]) * w; if (f.t === 1) { this.fades.delete(o); o.userData.fade = null; } } }
}
