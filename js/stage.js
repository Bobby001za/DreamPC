// The 3D side: table in a dark void, the parts gliding into place, and a monitor beside the finished PC. Assembly space is the case's own millimetre frame (x rear to front, y glass to back, z up).
import * as T from '../vendor/three/three.module.js';
import { unpack } from './pack.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { backdrop, studio, Table, LITE } from './void.js';
import { Orbit } from './orbit.js';
import { Cables, COLOURS } from './cables.js';
import { Lights, glsl, VIVID, SOFT } from './lights.js';
import { drives, kindOf, sata, mounts, plugs, port, dataPath, powerPath, cross, FACE } from './bays.js';
import { strip, SHAPE } from './leads.js';
import { Airflow } from './airflow.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, innerHeight) < 700;
const mm = (x, y, z) => new T.Vector3(x / 1000, z / 1000, -y / 1000);     // case frame to three.js
// where each kind of part sits, which way it glides in from (toward the glass side), and a close-up view of it
const CARD = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);     // graphics card: fans down, contacts into the board
export const PLACE = {
  case: { at: mm(0, 0, 0), from: mm(0, 0, 420), low: 0, view: 'side' },
  board: { at: mm(16, 69.9, 138.2), from: mm(40, -330, 40), low: .1382, view: { yaw: -.32, pitch: .16, dist: .74, x: .14, y: .3, z: -.04 } },
  gpu: { at: mm(12.2, 66.3, 264.6), turn: CARD, from: mm(30, -330, 30), low: .21, view: { yaw: .3, pitch: .1, dist: .72, x: .17, y: .25, z: .03 } },
  cpu: { at: mm(16, 69.9, 138.2), from: mm(0, -260, 30), low: .333, view: { yaw: -.22, pitch: .12, dist: .36, x: .146, y: .353, z: -.05 } },
  cooler: { at: mm(0, 0, 0), from: mm(0, -340, 0), low: .302, view: { yaw: .24, pitch: -.03, dist: .92, x: .225, y: .375, z: 0 } },
  ram: { at: mm(16, 69.9, 138.2), from: mm(0, -300, 20), low: .28, view: { yaw: -.62, pitch: .1, dist: .5, x: .222, y: .345, z: -.04 } },
  ssd: { at: mm(16, 69.9, 138.2), from: mm(0, -260, 0), low: .269, view: { yaw: -.12, pitch: .2, dist: .36, x: .113, y: .28, z: -.05 } },
  psu: { at: mm(0, 0, 0), from: mm(0, -340, 0), low: .026, view: { yaw: -.2, pitch: .16, dist: .74, x: .11, y: .1, z: .03 } }
};
// Where things sit on the board every part was first modelled on, in mm from its rear and top edges. Other boards bring their own list, and the parts move by the difference.
const HOME = { W: 243.84, H: 304.8, cpu: [129.6, 89.9], ram: [197.2, 217.6, 91.5], ssd: [57.4, 163], m2: [[57.4, 163, 0, 1, 0], [70, 202.6, 0, 2, 0], [70, 226.4, 0, 2, 0], [70, 263.5, 0, 3, 0]], sata: [[246.2, 198.8, 11.5, 1], [246.2, 198.8, 4.9, 1], [246.2, 215.4, 11.5, 1], [246.2, 215.4, 4.9, 1]], atx: [238.85, 96.75], eps: [[47.8, 6], [66.9, 6]], slot: 1 };
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// covers that open to show what is under them: the shields over the drives on a board, and the cover of the power supply
const LID = /^(M2Cover\d*|PsuCover)$/;
// a second drive of the same model shares its shapes with the first
const twin = g => { const u = g.userData; g.userData = {}; const c = g.clone(true); g.userData = u; c.userData = { fans: [], id: u.id, named: Object.fromEntries(Object.keys(u.named).map(n => [n, c.getObjectByName(n)])) }; return c; };
// behind the board, where two-room cases keep the power supply
const BACKROOM = { from: mm(0, 330, 0), view: { yaw: 2.62, pitch: .12, dist: .95, x: .17, y: .2, z: -.1 } };
const VIEWS = { cables: { yaw: .3, pitch: .1, dist: .8, x: .225, y: .33, z: 0 }, air: { yaw: .34, pitch: .06, dist: 1.5, x: .235, y: .25, z: 0 }, side: { yaw: .4, pitch: .02, dist: 1.24, x: .235, y: .24, z: 0 }, front: { yaw: 1.05, pitch: .14, dist: 1.42, x: .235, y: .235, z: 0 }, rear: { yaw: -2.0, pitch: .16, dist: 1.42, x: .235, y: .235, z: 0 } };
// how the PC stands next to a monitor: its front toward you, its glass side toward the screen
const TURN = -62 * Math.PI / 180;
const ease = t => 1 - (1 - t) ** 3;
const unzip = async u => { const r = await fetch(u); if (!r.ok) throw Error(`${u} ${r.status}`); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
const noise = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
import { bare, spot, spots as fanSpots, used } from './fans.js';
import { Hands } from './hands.js';
export class Stage {
  constructor(cv, panel) {
    this.cv = cv; this.panel = panel; this.parts = {}; this.moves = []; this.cache = new Map(); this.want = {}; this.fanList = []; this.bends = new Set(); this.spin = !calm; this.speed = 0; this.glassOn = true; this.slide = 0; this.n = 0; this.base = 0; this.lift = 0; this.look = ''; this.open = {}; this.nest = {}; this.wires = {}; this.out = {}; this.gone = []; this.pose = { x: 0, a: 0, p: .235, w: .39, d: .39, n: 2, to: { x: 0, a: 0, p: .235, w: .39, d: .39, n: 2 } };
    const R = this.R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.75)); R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    this.S = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 1, .02, 60);
  }
  async start(say) {
    const { S, R } = this; say(20); this.back = backdrop(); this.table = new Table(small); S.add(this.back, this.table.g);
    S.environment = new T.PMREMGenerator(R).fromScene(studio(), .02).texture; S.environmentIntensity = .95; say(40);
    this.spot = new T.Group(); this.spot.position.set(-.235, 0, 0); S.add(this.spot); this.seat = new T.Group(); this.spot.add(this.seat); this.rig = new T.Group(); this.seat.add(this.rig); this.wind = new Airflow(small); this.rig.add(this.wind.g);
    const light = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); l.target.position.set(.235, .2, 0); this.spot.add(l, l.target); return l; };
    const key = light(0xfff4ea, 3.2, -.25, 1.25, 1.35); key.castShadow = true; Object.assign(key.shadow.camera, { left: -.52, right: .52, top: .5, bottom: -.5, near: .4, far: 3 }); key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .001; key.shadow.radius = 4; key.shadow.autoUpdate = false; this.key = key;
    const lamp = (x, y, z, i, d) => { const l = new T.PointLight(0xf3ecff, i, d, 1.6); l.position.copy(mm(x, y, z)); this.rig.add(l); }; lamp(150, -260, 300, .5, 1); lamp(300, -170, 200, .2, .8);     // soft fill so the inside of a black case can be read
    light(0xffdcf6, .8, 1.5, .8, -1.4); light(0xdcf6ff, .9, -1.1, .8, -1.2);     // pink and cyan from behind, to trace the edges
    this.brush = noise(512, 512, x => { x.fillStyle = '#999'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const v = 90 + Math.random() * 130 | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; const a = Math.random() * 512, w = 60 + Math.random() * 240, y = Math.random() * 512; x.fillRect(a, y, w, 1); x.fillRect(a - 512, y, w, 1); } });
    this.grain = noise(256, 256, x => { const d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 110 + Math.random() * 60; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }); this.grain.repeat.set(5, 5);
    this.lights = new Lights(); this.cables = new Cables(this.lights);
    this.orb = new Orbit(this.cv, { ...this.world(VIEWS.side), yaw: .9, dist: 1.9, pmin: -.04, pmax: 1.35, min: .16, max: 1.9 }); this.hands = new Hands(this); this.blown = {}; this.puffs = [];
    addEventListener('resize', () => this.size()); this.size(); let last = performance.now(); R.setAnimationLoop(t => { const dt = Math.min(.05, (t - last) / 1000); last = t; this.step(dt); });
  }
  // light or dark surroundings. One frame is drawn straight away, so the switch never shows a mix of the two
  light(on) { LITE.value = +on; this.R.setClearColor(on ? 0xf0eef9 : 0, this.R.getClearAlpha()); this.table.dim.opacity = on ? .26 : .5; this.S.environmentIntensity = on ? 1.2 : .95; this.step(0); }
  far() { return this.cam.aspect < .8 ? 1.5 : 1; }
  room() { return this.parts.case?.p.room || {}; }
  // how far the leads may go behind the board, mm: just inside the back panel of this case
  behind() {
    const g = this.parts.case?.g; if (!g) return 90; if (g.userData.behind) return g.userData.behind; g.updateMatrixWorld(true); const m = this.frame('case', g), b = new T.Box3(); g.traverse(o => { if (!o.isMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(m.clone().multiply(o.matrixWorld))); });
    return g.userData.behind = Math.min(90, -b.min.z * 1000 - 3.5);
  }
  // roof radiators hang under this case's own roof and clear its front glass: mm to the front, to the back, up
  roof() {
    const c = this.parts.cooler?.p.fits || {}, q = this.room(); if (!(c.rad >= 240) || !q.top) return [0, 0, 0]; const end = c.rad === 240 ? 316 : c.end || 436, up = Math.max(0, q.top - 485.5);
    if (!q.r) return [Math.min(0, q.deep - 9 - end), 0, up]; const R = q.r - 6, X = q.deep - q.r, Y = -105 + q.r; let best = null;      // rounded corner: slide back a little until the tank clears it
    for (let dy = 0; dy <= 14; dy += 2) { const y = -101 + dy - Y, x = y >= 0 ? R : Math.sqrt(Math.max(0, R * R - y * y)), dx = Math.min(0, X + x - end); if (!best || dx > best[0] + .5) best = [dx, dy, up]; } return best;
  }
  get mon() { return this.out.monitor; }
  get any() { return Object.values(this.out).length > 0; }
  // where the PC, the monitor, the keyboard and the mouse stand, and how big the table must be. Lengths in metres.
  plan() {
    const t = this.pose.to, { monitor: m, keyboard: b, mouse: r } = this.out; t.p = (this.room().deep || 470) / 2000; if (!this.any) { Object.assign(t, { x: 0, a: 0, w: .39, d: .39, n: 2 }); this.sun(.52); return; }
    // the screen stands at the back, the keyboard in the middle in front of it, and the mouse to the right of the keyboard
    const pc = Object.keys(this.parts).length > 0, hand = b ? b.w / 2 + .045 : m ? .16 : -(r?.w || 0) / 2, L = Math.max(m ? m.w / 2 : 0, b ? b.w / 2 : 0, r && !b ? r.w / 2 : 0), Q = Math.max(m ? m.w / 2 : 0, b ? b.w / 2 : 0, r ? hand + r.w + .045 : 0);
    const clear = Math.hypot(t.p, .115) + .035, side = t.p * Math.cos(TURN) + .115 * -Math.sin(TURN), all = L + Q + (pc ? clear + side : 0), mid = -all / 2 + L; this.span = all; this.tall = Math.max(m?.h || .05, pc ? Math.max(.4, ((this.room().top || 480) - (this.room().low || 0)) / 1000) : 0);
    const front = Math.max(b ? b.lo + b.hi : 0, r ? r.lo + r.hi : 0), deep = (m ? m.back + m.front : 0) + (m && front ? .04 : 0) + front; let z = -deep / 2; if (m) { if (front) { m.at.set(mid, 0, z + m.back); z = m.at.z + m.front + .04; } else m.at.set(mid, 0, pc ? -.05 : 0); }
    if (b) b.at.set(mid, 0, z + b.lo); if (r) r.at.set(mid + hand + r.w / 2, 0, b ? b.at.z + Math.min(.02, b.hi - r.hi) : z + r.lo + (m ? .02 : 0)); if (r) { const x = r.at.x, q = r.at.z; r.reach = { x0: b ? x - .033 : x - .07, x1: x + (b || pc ? .045 : .07), z0: Math.max(q - .05, m ? m.at.z + m.front + .012 + r.lo : -t.d), z1: q + .045 }; } for (const o of [b, r]) o?.lead && this.unplug(o);
    t.x = pc ? all / 2 - side + .235 - t.p : 0; Object.assign(t, { w: Math.max(.39, all / 2 + .085), d: Math.max(.34, front ? deep / 2 + .07 : m ? m.d + .1 : 0, pc ? t.p + .1 : 0), n: 4.5 }); this.sun(Math.max(.52, all / 2 + .12));
  }
  sun(w) { const c = this.key.shadow.camera; if (c.right === w) return; c.left = -w; c.right = w; c.updateProjectionMatrix(); this.rest = 0; }
  // beside a monitor the PC turns on its spot, so every view of it stays clear of the screen
  world(v) {
    const p = this.spot.position, t = this.pose.to; if (v.setup) { t.a = v.near ? t.a : Object.keys(this.parts).length ? TURN : 0; return v; }
    const a = t.a = !this.mon ? 0 : v.yaw > -.7 && v.yaw < 1.6 ? 0 : Math.atan2(Math.sin(.4 - v.yaw), Math.cos(.4 - v.yaw)), x = v.x - t.p, c = Math.cos(a), s = Math.sin(a); return { ...v, yaw: v.yaw + a, x: p.x + t.p + t.x + x * c + v.z * s, y: v.y + this.base, z: p.z - x * s + v.z * c, dist: v.dist * this.far() };
  }
  // far enough back to see the whole desk beside the panel
  desk() {
    const low = !!(this.out.keyboard || this.out.mouse), up = this.mon || Object.keys(this.parts).length, tip = !low ? .13 : up ? .36 : .8, w = innerWidth, h = innerHeight, wide = w > 820, tan = Math.tan(this.cam.fov * Math.PI / 360), W = wide ? w - this.panel.offsetWidth - 60 : w - 16, H = wide ? h - 110 : h * .54 - 130, dist = Math.max(this.span * .56 * h / W, (this.tall * .66 + (low ? this.pose.to.d * tip : 0)) * h / H) / tan + .3; this.orb.max = Math.max(1.9 * this.far(), dist * 1.35);
    return { setup: true, yaw: -.13, pitch: tip, dist, x: 0, y: this.tall * (low ? .38 : .5), z: 0 };
  }
  // leaning over the desk for a close look at the keyboard or the mouse
  lean(k) { const o = this.out[k], slim = this.cam.aspect < .8, a = slim ? k === 'keyboard' ? 2.2 : 1.7 : 1.15, mouse = k === 'mouse'; return { setup: true, near: true, yaw: mouse ? -.55 : slim ? -.06 : -.2, pitch: mouse ? .62 : .8, dist: Math.max(o.w, o.lo + o.hi) * (mouse ? 2.7 : 1.75) * a + .06, x: o.at.x, y: mouse ? .015 : 0, z: o.at.z + (o.hi - o.lo) / 2 }; }
  // the whole PC in view: steps back for a tall or deep case
  whole(n) { if (n === 'setup' && this.any) return this.desk(); if (n === 'setup') n = 'side'; const v = VIEWS[n], q = this.room(); if (!q.top || n === 'cables') return v; const h = q.top - q.low, k = Math.max(1, h / 500, q.deep / 520); this.orb.max = 1.9 * k * this.far(); return { ...v, dist: v.dist * k, x: v.x + Math.max(0, q.deep - 480) / 2000, y: Math.max(v.y, (q.top + q.low) / 2000) }; }
  see(n, now) { this.look = ''; this.orb.aim = null; const v = this.whole(n); this.orb.go(this.world(v)); this.last = [v, n]; this.onview?.(n); if (now) Object.assign(this.orb, this.orb.to, { yaw: this.orb.to.yaw + .5, dist: this.orb.to.dist * 1.15 }); }
  focus(k) { this.orb.aim = null; if (k === 'monitor') return this.see('setup'); if (this.out[k]) { const v = this.lean(k), o = this.out[k]; this.orb.aim = (x, y) => this.under_(o, x, y); this.look = k; this.orb.go(this.world(v)); this.last = [v]; this.onview?.(k); return; } const seat = this.nest[k]; let v = seat?.bay ? this.bayView(seat.bay) : PLACE[kindOf(k)]?.view; if (seat?.bay) { this.look = k; this.orb.go(this.world(v)); this.last = [v]; this.onview?.(''); return; } if (!v) return; if (k === 'psu' && this.room().psu) { v = BACKROOM.view; this.look = k; this.orb.go(this.world(v)); this.last = [v]; this.onview?.(''); return; } if (v === 'side') return this.see('side'); const s = this.spots(), [dx, dz] = k === 'board' ? [(s.W - HOME.W) / 2, (HOME.H - s.H) / 2] : k === 'cooler' && !this.tower() ? [0, 0] : this.off(k); v = { ...v, x: v.x + dx / 1000, y: v.y + dz / 1000 }; this.look = k; this.orb.go(this.world(v)); this.last = [v]; this.onview?.(''); }
  // the spot on the keyboard or mouse below the pointer, so zooming in goes to the key you point at
  under_(o, x, y) { const r = (this.ray ||= new T.Raycaster()); this.cam.updateMatrixWorld(); r.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.cam); const p = r.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -.018), new T.Vector3()); return p && { x: Math.min(o.at.x + o.w / 2, Math.max(o.at.x - o.w / 2, p.x)), z: Math.min(o.at.z + o.hi, Math.max(o.at.z - o.lo, p.z)) }; }
  // smoke that shows the air moving through the case. Off again when the page closes
  air(on) { on = !!on && !!this.parts.case; if (on !== this.wind.on) { this.wind.on = on; if (on) this.wind.key = ''; } return on; }
  // the real places of everything that moves or blocks air, in case mm
  flow() {
    this.rig.updateMatrixWorld(true); const inv = this.rig.matrixWorld.clone().invert(), box = (g, skip) => { const b = new T.Box3(), m = new T.Matrix4(); g.traverse(o => { if (!o.isMesh || !o.visible) return; for (let c = o; c && c !== g; c = c.parent) if (skip?.test(c.name)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); }); return b.isEmpty() ? null : { lo: [b.min.x * 1000, -b.max.z * 1000, b.min.y * 1000], hi: [b.max.x * 1000, -b.min.z * 1000, b.max.y * 1000] }; }, mid = b => b.lo.map((v, i) => (v + b.hi[i]) / 2);
    const P = this.parts, fans = [], c = P.cooler, wet = !!c?.p.fits.rad; for (const k of ['cooler', 'case']) { if (!P[k] || k === 'cooler' && !wet) continue; for (const f of P[k].g.userData.fans) { let seen = true; for (let q = f; q && q !== P[k].g; q = q.parent) if (!q.visible) seen = false; const b = seen && box(f); if (!b) continue; const a = new T.Vector3(0, 0, 1).transformDirection(inv.clone().multiply(f.matrixWorld)); fans.push({ at: mid(b), ax: [a.x, -a.z, a.y], size: Math.max(...b.hi.map((v, i) => v - b.lo[i])), rad: k === 'cooler' }); } }
    const g = P.gpu && box(P.gpu.g, /^Cable/); if (g) g.fans = P.gpu.g.userData.fans.map(f => box(f)).filter(Boolean).map(b => mid(b)); return { fans, room: this.room(), gpu: g, tower: c && !wet ? box(c.g) : null, psu: P.psu ? box(P.psu.g, /^Cable/) : null, rad: wet };
  }
  size() { const w = innerWidth, h = innerHeight, c = this.cam; this.R.setSize(w, h, false); c.aspect = w / h; c.fov = w < h ? 40 : 34; if (w > 820) c.setViewOffset(w, h, this.panel.offsetWidth / 2, 0, w, h); else c.setViewOffset(w, h, 0, h * .2, w, h); this.orb.max = 1.9 * this.far(); c.updateProjectionMatrix(); const u = this.back.material.uniforms, wide = w > 820; u.aspect.value = w / h; u.mid.value.set(wide ? .5 - this.panel.offsetWidth / 2 / w : .5, wide ? .5 : .7); const r = this.R.getPixelRatio(); this.table.size(w * r, h * r); if (this.last) this.orb.go(this.world(this.last[1] ? this.whole(this.last[1]) : this.last[0])); }
  dress(g, kind) {
    const fans = [], covers = [], named = g.userData.named = {}; let side = null, lit = false; if (kind === 'keyboard') g.traverse(o => { lit ||= o.material?.name === 'ArgbKeys' || o.material?.name === 'ArgbBed'; });
    g.traverse(c => { if (LID.test(c.name)) c.traverse(o => { if (o.isMesh) o.material = o.material.clone(); }); });
    g.traverse(o => { if (/^(M2Cover\d*|PsuCover|SocketCover|OwnCooler|RoofFans|Cable_[a-z]+)$/.test(o.name)) named[o.name] = o; if (/^Fan_\d$/.test(o.name)) fans.push(o); if (/^Cover_\d$/.test(o.name)) covers.push(o); if (o.name === 'SidePanel') side = o; if (!o.isMesh) return; const m = o.material, n = m.name; o.castShadow = o.receiveShadow = true;
      if (n === 'Glass') { o.material = new T.MeshPhysicalMaterial({ name: 'Glass', color: 0x0b0b10, roughness: .02, metalness: 0, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: .9 }); o.castShadow = false; o.renderOrder = 5; }
      if (n === 'MirrorBlack' || n === 'CoolerBlack') { const q = new T.MeshPhysicalMaterial({ name: n, color: m.color, roughness: n[0] === 'M' ? .25 : .6, metalness: 0, vertexColors: m.vertexColors }); q.specularIntensity = n[0] === 'M' ? .12 : .3; o.material = q; }     // no hard white spots from the soft fill lights
      if (n === 'HexMesh') { m.side = T.DoubleSide; }
      if (/^Sand/.test(n)) { m.color.multiplyScalar(.5); m.metalness = .35; }     // the table lights are strong, so the sand colour starts darker
      if (n === 'Backplate') { m.roughnessMap = m.bumpMap = this.brush; m.bumpScale = .8; m.roughness = .8; m.metalness = .55; m.color.setRGB(.055, .056, .060); }
      if (n === 'Fin') { m.metalness = .55; m.color.setRGB(.55, .55, .56); } if (/^(Shroud|Frame|Heatsink|SilverPlate|CaseSteel|CasePlastic)$/.test(n)) { m.bumpMap = this.grain; m.bumpScale = .2; }
      if (lit && /^Cap[AMX]$/.test(n)) this.under(o, kind);
      if (n === 'Screen') this.picture(o); if (/^Argb/.test(n)) this.glow(o, n.slice(4), kind); });
    if (kind === 'case') { this.caseBits = { covers, side }; if (named.PsuCover) { g.updateMatrixWorld(true); g.userData.hi = new T.Box3().setFromObject(named.PsuCover).max.x * 1000; } } return fans;
  }
  // a switched-on screen: glass waves that drift through the colours of the site, with the monitor's own speed, response time and size floating in them
  picture(o) {
    const g = o.geometry; g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new T.Vector3()), up = s.y > s.z ? 'y' : 'z', at = g.attributes.position, uv = new Float32Array(at.count * 2); for (let i = 0; i < at.count; i++) { uv[i * 2] = (at.getX(i) - b.min.x) / s.x; uv[i * 2 + 1] = (at[up === 'y' ? 'getY' : 'getZ'](i) - b.min[up]) / s[up]; } g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const c = document.createElement('canvas'); c.width = 2048; c.height = 384; const note = new T.CanvasTexture(c); note.anisotropy = 8; o.userData.note = c; o.userData.tex = note; o.castShadow = o.receiveShadow = false;
    o.material = new T.ShaderMaterial({ name: 'Screen', toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6, uniforms: { time: this.table.time, wide: { value: s.x / s[up] }, note: { value: note }, born: { value: -99 }, cur: { value: new T.Vector2(.5, .5) }, arrow: { value: 0 }, ping: { value: 9 }, sheet: { value: 0 }, typed: { value: null }, talk: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n,e; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec2 u; varying vec3 n,e; uniform float time,wide,arrow,ping,sheet,talk,born; uniform vec2 cur; uniform sampler2D note,typed;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
// the four colours of the site, blended into a loop without a seam: cyan, violet, pink, blue
vec3 tint(float x){ vec4 w=max(vec4(0.),cos(6.28318*(x-vec4(0.,.25,.5,.75)))); w*=w; w/=w.x+w.y+w.z+w.w; return w.x*vec3(0.,.74,1.)+w.y*vec3(.26,.095,1.)+w.z*vec3(.92,.07,.56)+w.w*vec3(.02,.20,.95); }
void main(){ vec2 p=(u-.5)*vec2(wide,1.); float t=time*.32, roll=time*.028, up=born<-50.?1.:1.-pow(1.-clamp((time-born)/2.4,0.,1.),3.);
  vec3 c=vec3(.006,.005,.020)+tint(roll+.55+p.x*.10)*.075*smoothstep(-.7,.6,p.y+.25*sin(p.x*1.3+t*.4));
  for(int i=0;i<6;i++){ float k=float(i), x=p.x+k*.37; float y=.33-k*.135+sheet*(.25+k*.13)-(1.-up)*(1.15-k*.08); y+=sin(x*1.55+t*(.55+k*.06)+k*1.9)*.105+sin(x*2.9-t*(.42+k*.05)+k*2.7)*.042+sin(x*.7+t*.23+k)*.05;
    float slope=cos(x*1.55+t*(.55+k*.06)+k*1.9)*.163+cos(x*2.9-t*(.42+k*.05)+k*2.7)*.122, d=(y-p.y)/sqrt(1.+slope*slope), w=fwidth(d)*.9+.0012; vec3 g=tint(roll+k*.105+p.x*.13+.05*sin(t*.5+k)); float in_=smoothstep(-w,w,d), deep=exp(-max(d,0.)*5.2);
    c=mix(c,c*.36+g*(.018+.20*deep)+vec3(.6,.8,1.)*.05*deep*smoothstep(-.12,.22,slope),in_*.86); c+=mix(g,vec3(.85,.95,1.),.42)*exp(-abs(d)*(d>0.?78.:210.))*(.50+.55*smoothstep(-.2,.2,slope)); c+=g*exp(-abs(d)*15.)*.045; }
  c*=.66+.34*smoothstep(1.25,.15,length(p*vec2(.6,1.))); vec2 m=vec2(u.x*wide,u.y)/vec2(1.52,.285)-vec2(.045,.20); if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.){ vec2 q=m; q.y+=sin(p.x*5.+t*2.)*.012; float a=texture2D(note,q).a, s=texture2D(note,q,4.).a; float in2=smoothstep(.35,1.,up); c*=1.-min(1.,s*1.5)*.55*in2; vec3 ink=mix(vec3(.90,.94,1.),tint(roll+.2+p.x*.22)*1.1+vec3(.42),.30+.30*sin(p.x*2.6-t*1.6)); c=mix(c,ink,a*in2); }
  if(talk>.001){ vec2 k=(p+vec2(0.,.02))/vec2(1.2,.15)+.5; if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){ vec4 w=texture2D(typed,k); c=mix(c,pow(w.rgb,vec3(2.2)),w.a*talk); } }
  if(arrow>.5){ vec2 a=(p-(cur-.5)*vec2(wide,1.))*vec2(1.,-1.)/.062; float d=length(a), r=ping*2.6; c=mix(c,vec3(.55,.95,1.),smoothstep(.14,0.,abs(d-r))*smoothstep(1.6,.2,r)*.8); float b=max(max(-a.x,(a.x-a.y)*.707),(a.y-1.+.43*a.x)*.919); vec2 g=a-vec2(.24,.72); float s=dot(g,vec2(.42,.907)), e=dot(g,vec2(.907,-.42)); b=min(b,max(abs(e)-.085,abs(s-.2)-.3)); float w=fwidth(d)+.012; c=mix(c,vec3(.01),smoothstep(w,0.,b-.085)); c=mix(c,vec3(.97),smoothstep(w,0.,b)); }
  c*=mix(.72,1.,smoothstep(.05,.7,abs(dot(normalize(n),normalize(e))))); c+=(h(gl_FragCoord.xy)-.5)/400.; gl_FragColor=vec4(max(c,0.)*1.25,1.);
  #include <colorspace_fragment>
}` });
  }
  // writes the caption once the site's own typeface has loaded
  async caption(g, p) {
    let o = null; g.traverse(q => { if (q.userData.note) o = q; }); if (!o) return; await document.fonts?.load('600 100px Unbounded').catch(() => {}); const c = o.userData.note, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff';
    const quick = p.specs.find(s => s[0] === 'Response time')?.[1].match(/^([\d.]+) ms ?(GtG|MPRT)?/), size = p.specs.find(s => s[0] === 'Screen size')?.[1].match(/[\d.]+/)?.[0] || p.fits.inch;
    const L = [[p.fits.hz, 'Hz', 'Refresh rate'], quick && [quick[1], 'ms', 'Response' + (quick[2] ? ', ' + quick[2] : '')], [size, 'inch', p.tag.split(', ')[1]]].filter(Boolean); let at = 12;
    for (const [n, unit, word] of L) { x.font = '600 150px Unbounded, sans-serif'; x.fillText(n, at, 178); const w = x.measureText(n).width; x.font = '600 70px Unbounded, sans-serif'; x.fillText(unit, at + w + 18, 178); const all = w + 18 + x.measureText(unit).width; x.font = '700 70px Manrope, sans-serif'; x.fillText(word, at + 6, 296); at += Math.max(all, x.measureText(word).width) + 110; }
    o.userData.tex.needsUpdate = true; }
  // how many lights a part of the setup has: pc, keyboard, mouse or monitor
  lit(zone) { let n = 0; const L = zone === 'pc' ? [...Object.values(this.parts), ...Object.values(this.blown)] : this.out[zone] ? [this.out[zone]] : []; for (const x of L) x.g.traverse(o => { if (o.isMesh && o.material.name === 'Argb') n++; }); return n + (zone === 'pc' && this.cables.look.style === 'light' && (this.parts.psu || this.parts.gpu) ? 1 : 0); }
  // the light in ARGB parts stays still while the blades turn through it, like the real lamps in the hub
  under(o, zone) {      // light from below catches the sides of the keycaps
    const m = o.material; o.geometry.computeBoundingSphere(); const unit = o.geometry.boundingSphere.radius > 2 ? .001 : 1; m.customProgramCacheKey = () => 'keycap'; m.onBeforeCompile = s => { s.uniforms.unit = { value: unit }; this.lights.hook(s, zone); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position; vU=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vU; uniform float unit;\n' + glsl(VIVID)).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=paint((vL.x*3.-vL.z*2.)*unit)*smoothstep(.62,.12,normalize(vU).y)*.42;'); };
  }
  glow(o, part, zone) {
    o.userData.part = part;     let c = o.parent, fan = null; while (c && !fan) { if (/^Fan_\d$/.test(c.name)) fan = c; c = c.parent; } const turn = { value: 0 }; if (fan) (fan.userData.turns ||= []).push(turn);
    o.geometry.computeBoundingSphere(); const unit = o.geometry.boundingSphere.radius > 2 ? .001 : 1;     // some parts are stored in mm, some in metres
    const m = o.material = new T.MeshStandardMaterial({ name: 'Argb', color: part ? 0x15151a : 0x2a2830, roughness: part === 'Face' ? .25 : .5, vertexColors: o.geometry.hasAttribute('color') });
    m.customProgramCacheKey = () => 'argb' + (part || (fan ? 'fan' : 'bar')); m.onBeforeCompile = s => { s.uniforms.turn = turn; s.uniforms.unit = { value: unit }; this.lights.hook(s, zone); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float turn,unit;\n' + glsl(part || fan ? VIVID : SOFT))
        .replace('#include <emissivemap_fragment>', part ? { Keys: 'totalEmissiveRadiance+=paint((vL.x*3.-vL.z*2.)*unit)*3.2;', Bed: 'totalEmissiveRadiance+=paint((vL.x*3.-vL.z*2.)*unit)*1.7;', Line: 'totalEmissiveRadiance+=paint((vL.x*5.+vL.y*3.)*unit)*1.15;', Ring: 'totalEmissiveRadiance+=paint(atan(vL.y*2.6,vL.x)/6.28318)*1.5;', Dim: 'totalEmissiveRadiance+=paint(atan(vL.y*2.6,vL.x)/6.28318)*.4;', Face: 'totalEmissiveRadiance+=paint(atan(vL.y,vL.x)/6.28318)*.8;' }[part] : fan
        ? 'float ang=atan(vL.y,vL.x)+turn, rad=length(vL.xy)*1000.; totalEmissiveRadiance+=paint(ang/6.28318)*mix(1.25,.5,smoothstep(16.,56.,rad));'
        : 'totalEmissiveRadiance+=paint(vL.y*6.)*1.3;'); };
  }
  load(p) { if (!this.cache.has(p.model)) { const j = unzip(p.model).then(b => new GLTFLoader().parseAsync(unpack(b), '')).then(g => { const s = g.scene; s.userData.fans = this.dress(s, p.kind); if (bare(p)) this.vent(s, p); s.userData.bits = this.caseBits; s.userData.id = p.id; if (p.kind === 'cooler') s.userData.low = new T.Box3().setFromObject(s).min.y; return s; }); j.catch(() => this.cache.delete(p.model)); this.cache.set(p.model, j); } const j = this.cache.get(p.model); this.cache.delete(p.model); this.cache.set(p.model, j); return j; }     // newest last
  // forget the models tried longest ago, so browsing a big shop never fills up a phone's memory
  async trim(most = small ? 10 : 16) {
    for (const [u, j] of [...this.cache]) { if (this.cache.size <= most) return; const g = await j.catch(() => null), used = [...Object.values(this.parts), ...Object.values(this.out), ...this.gone].some(x => x && (x.g === g || x.p.model === u)) || Object.values(this.want).some(w => w.model === u); if (!g || used || this.cache.get(u) !== j) continue; this.cache.delete(u); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  }
  // the PC steps aside and the monitor, keyboard or mouse glides into its place on the desk
  async screen(p, quiet) {
    const k = p.kind; this.want[k] = p; const g = await this.load(p); if (this.want[k] !== p) return; const old = this.out[k], still = quiet || calm; if (old && old.g !== g) { if (still) this.S.remove(old.g); else this.gone.push(old); this.unplug(old); } this.gone = this.gone.filter(m => m.g !== g);
    g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true); const b = new T.Box3().setFromObject(g), s = b.getSize(new T.Vector3()); const foot = this.foot(g), port = g.getObjectByName('Port')?.getWorldPosition(new T.Vector3()); this.out[k] = { k, g, p, w: s.x, h: s.y, d: Math.max(b.max.z, -b.min.z), lo: -b.min.z, hi: b.max.z, back: Math.max(foot.back, Math.min(.12, -b.min.z)), front: foot.front, foot: foot.wide, port, lead: null, at: new T.Vector3(), t: still ? 1 : old ? -.12 : -.3 }; g.visible = still; this.S.add(g); if (old) this.hands.bye(old); if (k === 'monitor') { this.caption(g, p); const time = this.table.time.value; g.traverse(o => { if (o.userData.note) o.material.uniforms.born.value = still ? -99 : time; }); } this.hands.meet(this.out[k]); this.plan(); if (still) { g.position.copy(this.out[k].at); this.place(1); } else this.see('setup'); this.rest = 0; this.trim();
  }
  // where the stand touches the desk: how far it reaches to the front, the back and the sides
  foot(g) { const r = { front: 0, back: 0, wide: 0 }, v = new T.Vector3(); g.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (v.y < .03) { r.front = Math.max(r.front, v.z); r.back = Math.max(r.back, -v.z); r.wide = Math.max(r.wide, Math.abs(v.x)); } } }); return r; }
  // the cable of a wired keyboard or mouse: back past the monitor stand, over the edge of the desk and out of sight below it
  cord(o) {
    const t = this.pose.to, m = this.mon, thick = o.k === 'mouse' ? .0015 : .002, a = o.port.clone().add(o.at), mouse = o.k === 'mouse', to = m ? m.at.x + Math.max(m.foot, .05) + (mouse ? .05 : .025) : a.x + (mouse ? .015 : 0), edge = -t.d * (1 - Math.min(.98, Math.abs(to / t.w)) ** t.n) ** (1 / t.n), y = thick, gap = a.z - edge, P = [a, new T.Vector3(a.x, Math.max(y, a.y * .7), a.z - .018), new T.Vector3(a.x + (to - a.x) * .06, y, a.z - Math.min(.045, gap * .25)), new T.Vector3(a.x + (to - a.x) * .8, y, a.z - gap * .45), new T.Vector3(to, y, a.z - gap * .72), new T.Vector3(to, y, edge + .006), new T.Vector3(to, -.006, edge - .006), new T.Vector3(to, -.03, edge + .008), new T.Vector3(to, -.03, edge + .12)];
    return new T.TubeGeometry(new T.CatmullRomCurve3(P, false, 'centripetal'), 120, thick, 8);
  }
  // the mouse was moved, so its cable follows
  record(o) { const l = o.lead; if (!l) return; l.geometry.dispose(); l.geometry = this.cord(o); l.userData.t = 1; }
  plug(o) {
    const G = this.cord(o), l = o.lead = new T.Mesh(G, new T.MeshStandardMaterial({ color: this.pale(o) ? 0xc9c9cf : 0x0c0c0e, roughness: .6 })); l.castShadow = l.receiveShadow = true; l.userData = { all: G.index.count, t: calm ? 1 : 0 }; G.setDrawRange(0, calm ? Infinity : 0); this.S.add(l); this.rest = 0;
  }
  pale(o) { return /white|snow|ghost|silver/i.test(o.p.name) && !/black keys/i.test(o.p.name); }
  unplug(o) { if (!o.lead) return; this.S.remove(o.lead); o.lead.geometry.dispose(); o.lead.material.dispose(); o.lead = null; }
  // moves the PC, the table and the monitor a little closer to where they belong
  place(k) {
    const o = this.pose, t = o.to; let far = 0; for (const n of ['x', 'a', 'p', 'w', 'd', 'n']) { const d = n === 'a' ? Math.atan2(Math.sin(t.a - o.a), Math.cos(t.a - o.a)) : t[n] - o[n]; far = Math.max(far, Math.abs(d)); o[n] = Math.abs(d) < 1e-5 || k === 1 ? t[n] : o[n] + d * k; }
    this.seat.position.x = o.p + o.x; this.seat.rotation.y = o.a; this.rig.position.x = -o.p; this.table.shape(o.w, o.d, o.n); if (far > 1e-4) this.rest = 0;
  }
  async add(p, quiet, k = p.kind) {
    if (p.kind === 'fan') return this.blow(k, p, quiet);
    if (!PLACE[p.kind]) return this.screen(p, quiet); const P = PLACE[p.kind]; this.want[k] = p; let g = await this.load(p); if (this.want[k] !== p) return; if (Object.entries(this.parts).some(([j, x]) => j !== k && x.g === g)) g = twin(g);      // the person changed their mind while it loaded
    if (this.parts[k]) this.rig.remove(this.parts[k].g); this.moves = this.moves.filter(m => m.k !== k); this.parts[k] = { g, p, wired: !!quiet }; if (k === 'case' && bare(p)) this.vent(g, p); if (k === 'ram') this.sticks(g, p); g.quaternion.copy(P.turn || new T.Quaternion()); this.rig.add(g); this.arrange(k, quiet); this.settle(quiet); this.plan(); if (quiet) this.place(1); const at = this.parts[k].at;
    if (quiet || calm) { g.position.copy(at); } else { const f = (k === 'psu' || this.nest[k]?.bay) && this.room().psu ? BACKROOM.from : this.nest[k]?.bay ? PLACE.psu.from : P.from; g.position.copy(at).add(f); this.moves.push({ k, g, t: 0, f, x: this.parts[k] }); this.focus(k); }
    this.fanList = Object.values(this.parts).flatMap(x => x.g.userData.fans); this.trim();
  }
  // hangs the chosen fans in the places of a case that came without any. Every fan is a copy of one model, turned the way the air must go
  async blow(k, p, quiet) { this.want[k] = p; const g = await this.load(p); if (this.want[k] !== p) return; this.blown[k] = { p, g }; const c = this.parts.case; if (c && bare(c.p)) this.vent(c.g, c.p, quiet || calm ? '' : k); this.air_(); if (!quiet) this.see(k === 'fan' && spot(c?.p, k)?.side === 'front' ? 'front' : 'side'); this.trim(); }
  air_() { this.fanList = Object.values(this.parts).flatMap(x => x.g.userData.fans); this.rest = 0; }
  vent(g, p, fresh) {
    const u = g.userData, M = u.mounts ||= (() => { const L = {}; g.traverse(o => { const n = /^Mount_(\d)$/.exec(o.name); if (n) { L[n[1]] = o; for (const c of o.children) c.visible = false; } }); return L; })(); for (const w of u.hung || []) w.parent?.remove(w); u.hung = []; u.fans = []; this.puffs = this.puffs.filter(f => f.g !== g); const q = p.room || {}, mid = new T.Vector3((q.deep || 470) / 2, ((q.low || 0) + (q.top || 485)) / 2, 0);
    for (const k of fanSpots(p)) {
      const x = this.blown?.[k]; if (!x) continue; const s = spot(p, k), at = s.at.map(n => M[n]?.position).filter(Boolean), L = used(x.p, s); if (at.length !== s.at.length) continue; const c = at.reduce((a, v) => a.add(v), new T.Vector3()).divideScalar(at.length), gap = at.length > 1 ? at[0].distanceTo(at[1]) : 999, wide = Math.max(1, (x.p.fits.mm + .8) / gap);
      for (const n of L) {
        const m = M[n], w = new T.Group(), back = m.quaternion.clone().invert(), face = new T.Vector3(0, 0, 1).applyQuaternion(m.quaternion), inside = Math.sign(face.dot(mid.clone().sub(m.position))) || 1, want = (k === 'fan2') !== !!x.p.fits.rev ? 1 : -1;      // a fan breathes in at its open face: at the back that face looks into the case, on the way in it looks out, and a reversed fan is the other way round
        w.position.copy(m.position.clone().sub(c).multiplyScalar(wide - 1).add(new T.Vector3(0, 0, s.side === 'floor' ? (120 - x.p.fits.mm) / 2 : 0)).applyQuaternion(back)); w.position.z += inside * ((x.p.fits.deep || 25) - 25) / 2; if (inside !== want) w.rotation.y = Math.PI;
        const root = x.g.children[0]; for (const o of root.children) { const d = o.clone(true); w.add(d); const src = [], own = []; o.traverse(z => src.push(z)); d.traverse(z => own.push(z)); own.forEach((z, i) => { if (/^Fan_\d$/.test(z.name)) { z.userData = { ...src[i].userData }; z.rotation.set(0, 0, 0); u.fans.push(z); } }); }
        m.add(w); u.hung.push(w); if (fresh === k) { const to = w.position.clone(); w.position.z += inside * 110; this.puffs.push({ g, w, from: w.position.clone(), to, t: -.16 * L.indexOf(n) }); }
      }
    }
  }
  remove(k) { if (kindOf(k) === 'fan') { delete this.want[k]; delete this.blown[k]; const c = this.parts.case; if (c && bare(c.p)) this.vent(c.g, c.p); this.air_(); return; } delete this.want[k]; if (!PLACE[kindOf(k)]) { const m = this.out[k]; if (!m) return; delete this.out[k]; this.hands.bye(m); this.unplug(m); if (calm) this.S.remove(m.g); else this.gone.push(m); this.plan(); this.rest = 0; this.see(this.any ? 'setup' : 'side'); return; } const x = this.parts[k]; if (!x) return; this.moves = this.moves.filter(m => m.k !== k); this.rig.remove(x.g); delete this.parts[k]; if (k === 'board' || k === 'case' || kindOf(k) === 'ssd') this.arrange(); this.settle(); this.plan(); this.fanList = Object.values(this.parts).flatMap(y => y.g.userData.fans); this.see('side'); }
  spots() { return this.parts.board?.p.spots || HOME; }
  // how far a part moves to reach its place on this board: mm to the front, mm up
  off(k) { const s = this.spots(), d = (a, b) => [a[0] - b[0], b[1] - a[1]]; return k === 'board' ? [0, HOME.H - s.H] : k === 'cpu' || k === 'cooler' ? d(s.cpu, HOME.cpu) : k === 'ram' ? s.turn ? d(s.turn, [HOME.ram[0], HOME.ram[2]]) : [s.ram[0] - HOME.ram[0], HOME.ram[2] - s.ram[2]] : this.nest[k]?.m ? d(this.nest[k].m, HOME.ssd) : k === 'gpu' ? [0, (HOME.slot - s.slot) * 20.32] : [0, 0]; }
  // a few boards hold the memory and the processor sideways, or the drive the other way round. Gives the turn, and the point on the home board it turns about.
  twist(k) { const s = this.spots(), m = this.nest[k]?.m; if (m?.[4]) return { q: new T.Quaternion().setFromAxisAngle(new T.Vector3(m[2] ? 0 : 1, m[2] ? 1 : 0, 0), Math.PI), c: mm(HOME.ssd[0], .8, HOME.H - HOME.ssd[1]) }; /* on the back of the board */ if (kindOf(k) === 'ssd') return m?.[2] ? { q: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI), c: mm(HOME.ssd[0], 0, HOME.H - HOME.ssd[1]) } : null; const a = s.turn && (k === 'ram' || k === 'cpu') ? Math.PI / 2 : 0, h = k === 'ram' ? [HOME.ram[0], HOME.ram[2]] : HOME[k]; return a ? { q: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a), c: mm(h[0], 0, HOME.H - h[1]) } : null; }
  // every drive in its order: M.2 drives take the slots of the board, the others take the bays of the case
  seats() {
    const s = this.spots(), M = s.m2?.filter(m => m[4] !== 2) || [], bay = [], out = {}; let n = 0; if (!M.length) M.push([s.ssd[0], s.ssd[1], s.ssd[2] || 0, 1, 0]);
    for (const k of drives(this.parts)) if (sata(this.parts[k].p)) bay.push(k); else { out[k] = { m: M[Math.min(n, M.length - 1)] }; n++; }
    const q = this.room(), L = mounts({ hi: this.parts.case?.g.userData.hi || 417, psu: q.psu, top: q.top, low: q.low, nest: this.parts.case?.p.nest }, bay.map(k => this.parts[k].p.fits.bay)); bay.forEach((k, i) => out[k] = { bay: L[i], port: i }); this.nest = out;
  }
  bayView([zone, x, , z]) { return zone === 'back' ? { ...BACKROOM.view, dist: .9, x: x / 1000 - .02, y: Math.min(.36, z / 1000 - .03) } : zone === 'cage' ? { yaw: .12, pitch: .56, dist: .78, x: x / 1000 - .03, y: .15, z: .02 } : { yaw: .1, pitch: .42, dist: .68, x: x / 1000 - .02, y: .18, z: .02 }; }
  // the way a drive or a plug is turned, from where its wide side, its far end and its face look
  turned(wide, far) { const v = a => mm(...a).multiplyScalar(1000); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v(wide), v(far), v(cross(wide, far)))); }
  // the cables of each SATA drive: one to the board, one to the power supply. The plugs go in first, then the cable runs to its other end
  leads(dt, busy) {
    const here = this.parts, b = here.board && !busy('board'), u = here.psu && !busy('psu') ? here.psu : null, keys = here.case && !busy('case') ? drives(here).filter(k => this.nest[k]?.bay) : [], last = {}; for (const k of Object.keys(this.wires)) if (!keys.includes(k)) this.unwire(k); if (!keys.length) return;
    if (!this.ends) { if (this.ends === undefined) { this.ends = null; Promise.all(['data', 'power'].map(n => unzip(`assets/sata_${n}.glb.gz`).then(a => new GLTFLoader().parseAsync(unpack(a), '')))).then(L => { for (const g of L) g.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); this.ends = { data: L[0].scene, power: L[1].scene }; this.rest = 0; }).catch(() => setTimeout(() => this.ends = undefined, 4000)); } return; }
    for (const k of keys) {
      const x = here[k], { bay, port: i } = this.nest[k], d = plugs(bay, x.p.fits.jack), from = last[bay[0]]; if (busy(k) || !x.g.position.equals(x.at)) { this.unwire(k); continue; } last[bay[0]] = d;
      const to = b ? port(this.spots(), i) : null, key = [bay, to?.at, u?.p.id, from?.power, this.cables.look.a].join('|'); let w = this.wires[k]; if (w && w.key !== key) { this.unwire(k); w = null; } w ||= this.connect(k, x, d, to, u, from, key);
      if (w.t < 1) { w.t = Math.min(1, w.t + dt / 2.2); this.rest = 0; if (w.t === 1) x.wired = true; for (const m of w.L) { if (m.out) { const a = m.late ? soft(.74, 1, w.t) : soft(0, .24, w.t); m.g.visible = m.late ? w.t > .74 : true; m.g.position.copy(m.at).addScaledVector(m.out, (1 - a) * .026); } else { const G = m.g.geometry; G.setDrawRange(0, Math.round(G.userData.steps * soft(.16, .84, w.t)) * G.userData.ring); } } }
    }
  }
  connect(k, x, d, to, u, from, key) {
    const w = this.wires[k] = { key, t: x.wired || calm ? .999 : 0, L: [], g: new T.Group() }, zone = this.nest[k].bay[0], hue = COLOURS.find(c => c[0] === this.cables.look.a)[2], coat = w.coat = new T.MeshStandardMaterial({ color: hue, roughness: .55 }), far = FACE[zone][0], floor = 443 - this.spots().H, side = { x: 11 + (u?.p.fits.length || 150), z: this.room().psu || 71 };
    const end = (kind, at, wide, into, late) => { const g = this.ends[kind].clone(true); g.quaternion.copy(this.turned(wide, into)); w.g.add(g); w.L.push({ g, at: mm(...at), out: mm(...into.map(v => -v)).multiplyScalar(1000), late }); }, line = (P, a, b, kind) => { const m = new T.Mesh(strip(P, a, b, SHAPE[kind]), coat); m.castShadow = m.receiveShadow = true; w.g.add(m); w.L.push({ g: m }); };
    if (to) { end('data', d.data, d.wide, far); end('data', to.at, to.wide, to.out.map(v => -v), true); line(dataPath(zone, d, to, this.nest[k].port, floor), d.wide, to.wide, 'data'); }
    if (u) { end('power', d.power, d.wide, far); line(powerPath(zone, d, from, side), d.wide, from ? from.wide : zone === 'back' ? [0, 0, 1] : [0, 1, 0], 'power'); }
    this.rig.add(w.g); this.rest = 0; return w;
  }
  unwire(k) { const w = this.wires[k]; if (!w) return; this.rig.remove(w.g); for (const m of w.L) if (!m.out) m.g.geometry.dispose(); w.coat.dispose(); delete this.wires[k]; this.rest = 0; }
  tower() { return !!this.parts.cooler?.p.fits.height; }
  // the power supply lies under its cover, or stands on edge behind the board
  stand(g) {
    const z = this.room().psu, root = g.children[0]; root.updateMatrix(); const M = z ? new T.Matrix4().makeTranslation(0, z / 1000, -.198).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)) : new T.Matrix4(), back = root.matrix.clone().invert();
    for (const o of root.children) if (!/^Cable_(board|cpu|gpu)/.test(o.name)) { if (!o.userData.lying) { o.updateMatrix(); o.userData.lying = o.matrix.clone(); } back.clone().multiply(M).multiply(root.matrix).multiply(o.userData.lying).decompose(o.position, o.quaternion, o.scale); }
  }
  // puts every part where this board needs it. `fresh` is the part that is just arriving, so it is shaped at once.
  arrange(fresh, now) {
    this.seats(); const s = this.spots(), [cx, cz] = this.off('cooler'), [ax, az] = [s.atx[0] - HOME.atx[0], HOME.atx[1] - s.atx[1]], up = this.off('gpu')[1], gap = s.ram[1] - s.ram[0] - (HOME.ram[1] - HOME.ram[0]);
    for (const [k, x] of Object.entries(this.parts)) { const bay = this.nest[k]?.bay; if (bay) { const [far, up] = FACE[bay[0]]; x.at = mm(...bay.slice(1)); x.q = this.turned(cross(far, up), far); if (k === fresh || now) x.g.quaternion.copy(x.q); continue; } const P = PLACE[kindOf(k)], [dx, dz] = k === 'cooler' && !this.tower() ? [0, 0] : this.off(k); x.at = P.at.clone().add(mm(dx, 0, dz)); if (!P.turn) { const w = this.twist(k); x.q = w ? w.q : new T.Quaternion(); if (w) x.at.add(w.c).sub(w.c.clone().applyQuaternion(w.q)); if (k === fresh || now) x.g.quaternion.copy(x.q); } }
    const plug = up => (x, y, z) => { const w = 1 - soft(-40, 62, y); return [0, 0, up * w]; };
    const low = Math.min(14, Math.max(0, 464.5 - ((this.room().top || 485) - 5.5)));      // a low roof: the leads cross over the board lower, so they stay inside the case
    const back = this.behind(), tuck = f => (x, y, z, own) => { const d = f(x, y, z, own); if (!own.startsWith('Cable') || y < 62 || back >= 90) return d; return [d?.[0] || 0, (d?.[1] || 0) - (y - 62) * (1 - Math.max(.1, (back - 62) / 28)), d?.[2] || 0]; };
    const twin = (x, y, z) => {      // two processor leads: each goes to its own socket, and spare ones are folded away
      const n = x < 73.4 + Math.max(0, z - 441) * .22 ? 0 : 1, e = s.eps[n], w = 1 - soft(443.5, 458, z), c = [63.8, 82.9][n]; if (!e) return [63.8 - x, 50 - y, 437 - z];
      const half = s.eps4 ? Math.min(0, c + 3 * soft(441, 455, z) - x) : 0, mid = s.eps4 ? 4.3 : 0; return [half + (e[0] - HOME.eps[n][0] + mid) * w, 0, (HOME.eps[n][1] - e[1]) * w - low * Math.min(1, Math.max(0, (z - 441) / 15))]; };
    this.bend('ram', (x, y, z) => { const n = Math.max(-1, Math.min(2, Math.round((x - 213.2) / 10.2))); return n ? [n * gap / 2, 0, 0] : null; }, now || fresh === 'ram');
    if (this.parts.psu) this.stand(this.parts.psu.g);
    const rad = this.parts.cooler?.p.fits.rad, [rx, ry, rz] = this.roof();      // the pump follows the processor, the radiator stays with the case, the hoses stretch between them
    if (rad === 120) this.bend('cooler', (x, y, z, own) => { if (own.startsWith('Fan') || own.startsWith('Mount')) return null; const w = soft(92, 112, x); return w ? [cx * w, 0, cz * w] : null; }, now || fresh === 'cooler');
    else if (rad) this.bend('cooler', (x, y, z, own) => { if (own.startsWith('Pump')) return [cx, 0, cz]; if (own.startsWith('Fan') || own.startsWith('Mount') || z > 395) return [rx, ry, rz]; const v = soft(192, rad === 240 ? 290 : 400, x), w = 1 - v; return [cx * w + rx * v, ry * v, cz * w + rz * v]; }, now || fresh === 'cooler');
    this.bend('psu', tuck((x, y, z, own) => own === 'Cable_board' ? [ax * (1 - soft(261, 276, x)), 0, az * (1 - soft(261, 276, x))] : own === 'Cable_cpu' ? twin(x, y, z) : own === 'Cable_gpu' ? plug(up)(x, y, z) : null), true);
    this.bend('gpu', tuck((x, y, z, own) => own === 'Cable_own' ? [0, 0, plug(up)(x, y, z)[2] - up] : null), true);     // the card itself has moved already, so only the far end is held back
    this.wire(null, true);
  }
  // colours the cables of the power supply and the graphics card
  wire(look, now) { if (look) this.cables.look = { ...look }; for (const k of ['psu', 'gpu']) { const x = this.parts[k]; if (!x) continue; const base = this.frame(k, x.g); this.cables.dress(x.g, o => base.clone().multiply(o.matrixWorld), now || calm); } this.rest = 0; }
  frame(k, g) { g.updateMatrixWorld(true); return new T.Matrix4().compose(PLACE[k].at, PLACE[k].turn || new T.Quaternion(), new T.Vector3(1, 1, 1)).multiply(g.matrixWorld.clone().invert()); }
  // reshapes part of a model. fn gets a point in case mm (before any move) and says how far it shifts.
  bend(k, fn, now) {
    const x = this.parts[k]; if (!x) return; const g = x.g, base = this.frame(k, g);
    g.traverse(o => {
      if (!o.isMesh || o.userData.comb) return; let own = '', c = o; while (c && c !== g) { if (/^(Cable|Fan|Mount|Pump|Stick)_?/.test(c.name) && !/_mesh/.test(c.name)) own = c.name; c = c.parent; }
      const at = o.geometry.attributes.position, home = o.userData.home || at.array, m = base.clone().multiply(o.matrixWorld), back = new T.Matrix3().setFromMatrix4(m).invert(), v = new T.Vector3(); let to = null;
      for (let i = 0; i < home.length; i += 3) { v.set(home[i], home[i + 1], home[i + 2]).applyMatrix4(m); const d = fn(v.x * 1000, -v.z * 1000, v.y * 1000, own); if (!d || !(d[0] || d[1] || d[2])) continue; to ||= home.slice(); v.set(d[0] / 1000, d[2] / 1000, -d[1] / 1000).applyMatrix3(back); to[i] += v.x; to[i + 1] += v.y; to[i + 2] += v.z; }
      if (!to && !o.userData.home) return; o.userData.home ||= at.array.slice(); to ||= o.userData.home.slice();
      if (now || calm) { at.array.set(to); at.needsUpdate = true; o.geometry.computeBoundingSphere(); this.bends.delete(o); o.userData.ease = null; } else { o.userData.ease = { from: at.array.slice(), to, t: 0 }; this.bends.add(o); } });
    this.rest = 0;
  }
  // fills as many memory slots as the person chose, by copying one stick of the model. Two sticks go in every second slot, as board makers advise.
  sticks(g, p) {
    const n = p.fits.sticks || +(p.tag.match(/(\d) x/) || [0, 2])[1], want = { 1: [0], 2: [0, 2], 3: [0, 2, -1], 4: [-1, 0, 1, 2] }[n]; if (g.userData.sticks === n) return; g.userData.sticks = n; const base = this.frame('ram', g), v = new T.Vector3(), L = [], seen = {};
    g.traverse(o => { if (!o.isMesh) return; const G = o.userData.whole ||= o.geometry, at = G.attributes.position, m = base.clone().multiply(o.matrixWorld), ix = G.index, c = ix ? ix.count : at.count, by = {}; for (let i = 0; i < c; i += 3) { let x = 0; const T3 = [0, 1, 2].map(q => ix ? ix.getX(i + q) : i + q); for (const q of T3) x += v.fromBufferAttribute(at, q).applyMatrix4(m).x * 1000; const s = Math.max(-1, Math.min(2, Math.round((x / 3 - 213.2) / 10.2))); (by[s] ||= []).push(...T3); seen[s] = (seen[s] || 0) + 1; } L.push({ o, G, by, m }); });
    const src = 0 in seen ? 0 : +Object.keys(seen)[0];
    for (const { o, G, by, m } of L) { const T3 = by[src]; o.visible = !!T3; if (!T3) continue; const old = new Map(), V = [], I = T3.map(i => { if (!old.has(i)) { old.set(i, V.length); V.push(i); } return old.get(i); }), back = new T.Matrix3().setFromMatrix4(m).invert(), H = new T.BufferGeometry();
      for (const [name, a] of Object.entries(G.attributes)) { const z = a.itemSize, pos = name === 'position', out = new Float32Array(V.length * z * want.length); want.forEach((slot, w) => { const d = pos ? new T.Vector3((slot - src) * .0102, 0, 0).applyMatrix3(back).toArray() : [0, 0, 0]; V.forEach((i, j) => { for (let q = 0; q < z; q++) out[(w * V.length + j) * z + q] = a.getComponent(i, q) + (d[q] || 0) * pos; }); }); H.setAttribute(name, new T.BufferAttribute(out, z)); }
      H.setIndex(want.flatMap((_, w) => I.map(i => i + w * V.length))); H.computeBoundingSphere(); H.computeBoundingBox(); if (o.geometry !== G) o.geometry.dispose(); o.geometry = H; o.userData.home = o.userData.ease = null; this.bends.delete(o); }
  }
  // with no case, the lowest part stands on the table instead of hanging in the air
  settle(now) { this.rest = 0; const low = Math.min(...Object.keys(this.parts).map(k => k === 'cooler' ? this.parts[k].g.userData.low + (this.tower() ? this.off(k)[1] / 1000 : 0) : this.nest[k]?.bay ? (this.nest[k].bay[3] - (this.nest[k].bay[0] === 'back' ? 51 : 0)) / 1000 : PLACE[kindOf(k)].low + this.off(k)[1] / 1000)); this.base = this.parts.case ? -(this.room().low || 0) / 1000 : !isFinite(low) ? 0 : .006 - low; if (now) this.lift = this.base; const b = this.parts.case?.g.userData.bits; if (b) { const s = this.spots().slot; b.covers.forEach(c => { const n = +c.name.slice(-1); c.visible = !(this.parts.gpu && (n === s + 1 || n === s + 2)); }); } }
  glass(on) { this.glassOn = on; this.onglass?.(on); return on; }
  fans(on) { this.spin = on; return on; }
  step(dt) {
    this.place(calm ? 1 : 1 - Math.exp(-dt * 4.2));
    { for (const m of Object.values(this.out)) { if (m.t < 1) { m.t = Math.min(1, m.t + dt / 1.7); this.rest = 0; } const e = 1 - ease(Math.max(0, m.t)), g = m.g; g.visible = m.t > 0; const low = m.k !== 'monitor'; if (m.t < 1) g.position.set(m.at.x + (low ? m.k === 'mouse' ? .12 : 0 : -.5) * e, (low ? .2 : .34) * e * e, m.at.z + (low ? .3 : 0) * e); else if (g.position.distanceTo(m.at) > 1e-5) { g.position.lerp(m.at, 1 - Math.exp(-dt * 5)); this.rest = 0; } else if (m.port && !m.lead) this.plug(m); if (m.lead?.userData.t < 1) { const l = m.lead, u = l.userData; u.t = Math.min(1, u.t + dt / .8); l.geometry.setDrawRange(0, Math.round(u.all * (1 - (1 - u.t) ** 2) / 6) * 6); this.rest = 0; } }
      for (const o of this.gone) { o.out = (o.out || 0) + dt / .7; const e = Math.min(1, o.out) ** 2; if (o.k === 'monitor') o.g.position.set(o.at.x - e * 1.6, e * .5, o.at.z); else o.g.position.set(o.at.x, e * .5, o.at.z + e * 1.1); this.rest = 0; if (o.out >= 1) this.S.remove(o.g); } if (this.gone.length) this.gone = this.gone.filter(o => o.out < 1); }
    for (const m of this.moves) { m.t = Math.min(1, m.t + dt / 1.5); const a = ease(Math.min(1, m.t / .62)), b = ease(Math.max(0, (m.t - .5) / .5)), f = m.f, p = m.x.at; m.g.position.set(p.x + f.x * (1 - a), p.y + f.y * (1 - a), p.z + f.z * (m.k === 'case' ? 1 - a : 1 - (a * .55 + b * .45))); }
    for (const f of this.puffs) { f.t = Math.min(1, f.t + dt / 1.1); f.w.position.lerpVectors(f.from, f.to, ease(Math.max(0, f.t))); this.rest = 0; } if (this.puffs.length) this.puffs = this.puffs.filter(f => f.t < 1); this.hands.step(dt);
    this.moves = this.moves.filter(m => m.t < 1 || (m.g.position.copy(m.x.at), false));
    // when the board changes, everything already in the PC slides to its new place
    for (const [k, x] of Object.entries(this.parts)) if (!this.moves.some(m => m.k === k) && !x.g.position.equals(x.at)) { x.g.position.lerp(x.at, 1 - Math.exp(-dt * 7)); if (x.g.position.distanceTo(x.at) < 1e-5) x.g.position.copy(x.at); this.rest = 0; }
    for (const x of Object.values(this.parts)) if (x.q && !x.g.quaternion.equals(x.q)) { x.g.quaternion.slerp(x.q, 1 - Math.exp(-dt * 7)); if (x.g.quaternion.angleTo(x.q) < 1e-3) x.g.quaternion.copy(x.q); this.rest = 0; }
    for (const o of this.bends) { const e = o.userData.ease, at = o.geometry.attributes.position; e.t = Math.min(1, e.t + dt / .7); const w = soft(0, 1, e.t), A = at.array; for (let i = 0; i < A.length; i++) A[i] = e.from[i] + (e.to[i] - e.from[i]) * w; at.needsUpdate = true; this.rest = 0; if (e.t === 1) { o.geometry.computeBoundingSphere(); o.userData.ease = null; this.bends.delete(o); } }
    this.cables.step(dt); this.lift += (this.base - this.lift) * (1 - Math.exp(-dt * 6)); this.rig.position.y = this.lift;
    // the glass slides forward and off while a part goes in, and whenever it is switched off
    const s = this.parts.case?.g.userData.bits?.side; if (s) { const inside = this.moves.some(m => m.k !== 'case') || this.puffs.length > 0, to = this.glassOn && !inside ? 0 : 1; this.slide += (to - this.slide) * (1 - Math.exp(-dt * (to ? 9 : 4))); s.position.set(0, 0, this.slide * .16); s.traverse(o => { if (o.isMesh) { const m = o.material; if (m.name === 'Glass') m.opacity = .13 * (1 - this.slide); else { m.transparent = true; m.opacity = 1 - this.slide; } } }); s.visible = this.slide < .985; }
    const here = this.parts, busy = k => this.moves.some(m => m.k === k), set = (k, n, on) => { const o = here[k]?.g.userData.named[n]; if (o && o.visible !== on) { o.visible = on; this.rest = 0; } };
    this.leads(dt, busy); const lift = new Set(here.psu && (busy('psu') || this.look === 'psu') ? ['PsuCover'] : []); for (const k of drives(here)) { const q = this.nest[k]; if (!q || !(busy(k) || this.look === k || here[k].g.userData.named.OwnCooler || this.wires[k]?.t < .9)) continue; if (q.bay) { if (q.bay[0] !== 'shelf' || this.wires[k]?.t < .9) lift.add('PsuCover'); } else if (q.m[3]) lift.add('M2Cover' + (q.m[3] > 1 ? q.m[3] : '')); }
    for (const host of ['board', 'case']) for (const [n, o] of Object.entries(here[host]?.g.userData.named || {})) { if (!LID.test(n)) continue; const to = lift.has(n) ? 1 : 0, was = this.open[n] || 0; this.open[n] = was + (to - was) * (1 - Math.exp(-dt * (to ? 10 : 5))); if (Math.abs(to - was) > .002) this.rest = 0; else this.open[n] = to; const a = 1 - this.open[n]; o.position.z = (1 - a) * (n === 'PsuCover' && this.room().psu ? -.06 : .05); o.visible = a > .02; o.traverse(c => { if (c.isMesh) { c.material.transparent = a < 1; c.material.opacity = a; } }); }
    set('board', 'SocketCover', !here.cpu); set('case', 'RoofFans', !(here.cooler?.p.fits.rad >= 240)); const wired = here.case && here.psu && !busy('psu'); set('psu', 'Cable_board', !!(wired && here.board && !busy('board'))); set('psu', 'Cable_cpu', !!(wired && here.board && !busy('board'))); const lead = !!(wired && here.gpu && !busy('gpu')), own = !!here.gpu?.g.userData.named.Cable_own; set('psu', 'Cable_gpu', lead && !own && !here.gpu.p.fits.noplug); set('gpu', 'Cable_own', lead);     // cards with their socket somewhere else bring their own cable
    this.speed += ((this.spin ? 1 : 0) - this.speed) * (1 - Math.exp(-dt * 1.6)); if (this.lights.step(dt, calm)) this.rest = 0;
    for (const f of this.fanList) { f.rotation.z += dt * this.speed * 7 * (f.userData.spin || 1); for (const u of f.userData.turns || []) u.value = f.rotation.z; }
    if (this.wind.on && !this.moves.length && !this.puffs.length && Math.abs(this.lift - this.base) < 1e-3) { const key = [...Object.entries(this.parts), ...Object.entries(this.blown)].map(([k, x]) => k + x.p.id).join(); if (key !== this.wind.key && Object.values(this.parts).every(x => x.g.position.distanceTo(x.at) < 1e-3)) { this.wind.key = key; this.wind.set(this.flow()); this.onair?.(this.wind.count); } }
    this.wind.step(dt, this.wind.on && !!this.wind.key, .25 + .75 * this.speed, innerHeight * this.R.getPixelRatio() / 2);
    // shadows are only redrawn while something moves
    const still = !this.moves.length && Math.abs(this.lift - this.base) < 1e-4; if (still) this.rest = (this.rest || 0) + 1; else this.rest = 0; if (this.rest < 20 && (this.rest || this.n % 2)) this.key.shadow.needsUpdate = true;     // every second frame is enough while parts glide
    this.orb.step(dt, this.cam); { const near = Math.min(.3, Math.max(.02, this.orb.dist * .07)); if (Math.abs(near - this.cam.near) > .004) { this.cam.near = near; this.cam.updateProjectionMatrix(); } } /* thin layers stay sharp from far away */ if (!calm) this.table.time.value = this.back.material.uniforms.time.value += dt; this.back.material.uniforms.yaw.value = this.orb.yaw; this.table.mirror(this.R, this.S, this.cam, [this.back, this.wind.g]); this.R.render(this.S, this.cam); this.n++;
  }
}
