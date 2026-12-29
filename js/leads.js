// The cables of SATA drives as solid shapes: a flat data ribbon and a row of five power wires, both bent along a path.
import * as T from '../vendor/three/three.module.js';
const TAU = Math.PI * 2, round = (cx, r, n) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]);
const flat = (w, t) => [[-w / 2, -t * .3], [-w / 2, t * .3], [-w / 2 + t * .3, t / 2], [w / 2 - t * .3, t / 2], [w / 2, t * .3], [w / 2, -t * .3], [w / 2 - t * .3, -t / 2], [-w / 2 + t * .3, -t / 2]].reverse();
export const SHAPE = { data: [flat(7.4, 1.9)], power: [-8.4, -4.2, 0, 4.2, 8.4].map(x => round(x, 1.45, 7)) };
// P: points in case mm. w0 and w1: which way the wide side points at each end. The strip turns evenly from one to the other. Faces run from the first end to the last, so drawing a part of them makes the cable grow.
export function strip(P, w0, w1, loops, steps = 110) {
  const V = a => new T.Vector3(a[0] / 1000, a[2] / 1000, -a[1] / 1000), curve = new T.CatmullRomCurve3(P.map(V), false, 'centripetal'), C = curve.getSpacedPoints(steps), tan = C.map((_, i) => C[Math.min(steps, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize()), D = a => V(a).normalize();
  let w = D(w0); const W = tan.map((t, i) => { if (i) { const q = new T.Quaternion().setFromUnitVectors(tan[i - 1], t); w = w.clone().applyQuaternion(q); } w.addScaledVector(t, -w.dot(t)).normalize(); return w.clone(); });
  const end = D(w1), t1 = tan[steps]; end.addScaledVector(t1, -end.dot(t1)); let turn = 0; if (end.lengthSq() > 1e-6) { end.normalize(); turn = Math.atan2(W[steps].clone().cross(end).dot(t1), W[steps].dot(end)); if (turn > Math.PI / 2) turn -= Math.PI; if (turn < -Math.PI / 2) turn += Math.PI; }     // a flat cable looks the same after half a turn
  const pos = [], nor = [], idx = [], n = loops.reduce((a, l) => a + l.length, 0), v = new T.Vector3(), m = new T.Vector3();
  for (let i = 0; i <= steps; i++) { const u = i / steps, a = W[i].clone().applyAxisAngle(tan[i], turn * u * u * (3 - 2 * u)), b = tan[i].clone().cross(a);
    for (const l of loops) { const c = l.reduce((s, q) => s + q[0], 0) / l.length; for (const [x, y] of l) { v.copy(C[i]).addScaledVector(a, x / 1000).addScaledVector(b, y / 1000); pos.push(v.x, v.y, v.z); m.set(0, 0, 0).addScaledVector(a, l.length === 8 ? x * .12 : x - c).addScaledVector(b, y).normalize(); nor.push(m.x, m.y, m.z); } } }
  for (let i = 0; i < steps; i++) { let o = 0; for (const l of loops) { const k = l.length; for (let j = 0; j < k; j++) { const a = i * n + o + j, b = i * n + o + (j + 1) % k; idx.push(a, b, a + n, b, b + n, a + n); } o += k; } }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setIndex(idx); G.userData = { ring: idx.length / steps, steps }; return G;
}
