// Keys you can press, a mouse you can click, roll and slide, and what the monitor shows while you do. The models stay as they are: the shapes move inside the graphics card.
import * as T from '../vendor/three/three.module.js';
import { Sound, voice, WORD } from './sound.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), MAX = 112;
// adds to a material's program without losing what is already there
const graft = (m, id, f) => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { was.call(m, s, r); f(s); }; m.customProgramCacheKey = () => key + id; m.needsUpdate = true; };
const into = (s, k, a, b) => { s[k] = s[k].replace(a, a + '\n' + b); };
// how far a key goes down, in mm: tall caps the most, flat ones the least
const TRAVEL = { tall: 3.1, low: 1.7, flat: 1.1, round: 1.2 };
// the key on your own keyboard that matches a name on the model
const CODE = { Escape: 'Esc', Minus: '-', Equal: '=', Backspace: 'Backspace', Tab: 'Tab', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', CapsLock: 'Caps', Semicolon: ';', Quote: "'", Enter: 'Enter', Comma: ',', Period: '.', Slash: '/', Space: 'Space', ContextMenu: 'Menu', PageUp: 'PgUp', PageDown: 'PgDn', End: 'End', Home: 'Home', Delete: 'Del', Insert: 'Ins', Backquote: '`', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', ShiftLeft: 'Shift<', ShiftRight: 'Shift>', ControlLeft: 'Ctrl<', ControlRight: 'Ctrl>', AltLeft: 'Alt<', AltRight: 'Alt>', MetaLeft: 'Win', PrintScreen: 'PrtSc', ScrollLock: 'ScrLk', Pause: 'Pause', NumLock: 'Num', NumpadMultiply: '*', NumpadAdd: '+', NumpadEnter: 'Ent', NumpadDivide: '/>', NumpadSubtract: '->', NumpadDecimal: '.>' };
const nameOf = c => CODE[c] || (/^Key(.)$/.exec(c) || /^Digit(.)$/.exec(c) || /^(F\d+)$/.exec(c))?.[1] || (/^Numpad(\d)$/.exec(c)?.[1] || '') + '>';
export class Hands {
  constructor(stage) {
    this.s = stage; this.sound = new Sound(); this.kb = this.ms = null; this.held = new Map(); this.down = {}; this.text = ''; const o = stage.orb, cv = this.cv = stage.cv;
    o.hold = e => this.hold(e); o.roll = e => this.roll(e); o.type = e => this.type(e);
    cv.addEventListener('pointermove', e => { const h = this.held.get(e.pointerId); if (h) this.drag(h, e); else if (e.pointerType === 'mouse' && !e.buttons) this.over = [e.clientX, e.clientY]; });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => this.let(e.pointerId, n === 'pointerup' && e));
    cv.addEventListener('pointerleave', () => { this.over = null; }); cv.addEventListener('contextmenu', e => { if (this.near && this.what(e.clientX, e.clientY)) e.preventDefault(); });
    addEventListener('keydown', e => { if (e.target !== cv) this.type(e); }); addEventListener('keyup', e => this.untype(e.code)); addEventListener('blur', () => { for (const c in this.down) this.untype(c); });
  }
  get near() { return this.s.look === 'keyboard' || this.s.look === 'mouse'; }
  map() { return this.data ||= fetch('data/hands.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error('hands ' + r.status); return r.json(); }).catch(e => { this.data = null; throw e; }); }
  // gets a keyboard or mouse ready the first time it stands on the desk
  async meet(o) {
    if (o.k === 'monitor') return this.shine(); let H; try { H = await this.map(); } catch (e) { return console.warn(e); } if (this.s.out[o.k] !== o) return; const g = o.g, id = o.p.model.split('/').pop().slice(3).replace('.glb.gz', '');
    const h = g.userData.hands ||= o.k === 'keyboard' ? H.keys[id] && this.board(g, H.keys[id], o.p) : H.mice[id] && this.mouse(g, H.mice[id], o.p); if (!h) return; h.o = o; this[o.k === 'keyboard' ? 'kb' : 'ms'] = h; this.onready?.();
  }
  bye(o) { const n = o.k === 'keyboard' ? 'kb' : 'ms'; if (this[n]?.o === o) this[n] = null; for (const [i, h] of [...this.held]) if (h.of === n) this.let(i); this.shine(); }
  parts(g, f) { g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingSphere(); f(o, o.geometry, o.userData.was || o.material.name, o.geometry.boundingSphere.radius > 2 ? 1 : .001); }); }
  board(g, M, p) {
    const n = Math.min(MAX, M.k.length), h = { type: 'kb', M, n, top: new Float32Array(n).fill(-1), v: new Float32Array(n), to: new Float32Array(n), until: new Float32Array(n), press: { value: Array.from({ length: MAX / 4 }, () => new T.Vector4()) }, sound: voice(p, M.p === 'flat' || M.p === 'round'), go: TRAVEL[M.p] || 2.4, turn: { value: 0 }, spin: 0 };
    this.parts(g, (o, G, name, unit) => {
      if (/^(Knob|Roller)Metal$/.test(name)) { G.computeBoundingBox(); const c = G.boundingBox.getCenter(new T.Vector3()), s = G.boundingBox.getSize(new T.Vector3()), up = name[0] === 'K'; this.turning(o.material, c, up ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0), h.turn, .5); h.knob = { x: c.x / unit, y: G.boundingBox.max.y / unit, z: c.z / unit, w: s.x / unit / 2 + 1.5, d: s.z / unit / 2 + 1.5, up }; return; }
      if (!/^(Cap|Ink)[AMX]$/.test(name) && !(name === 'Argb' && o.userData.part === 'Keys')) return; const at = G.attributes.position, k = new Float32Array(at.count);
      for (let i = 0; i < at.count; i++) { const x = at.getX(i) / unit, z = at.getZ(i) / unit; let q = -1, best = 1.03; for (let j = 0; j < n; j++) { const e = M.k[j], d = Math.max(Math.abs(x - e[1]) / (e[3] / 2), Math.abs(z - e[2]) / (e[4] / 2)); if (d < best) { best = d; q = j; } } k[i] = q + 1; if (q >= 0 && /^Cap/.test(name)) h.top[q] = Math.max(h.top[q], at.getY(i) / unit); }
      G.setAttribute('k', new T.BufferAttribute(k, 1)); graft(o.material, 'press', s => { s.uniforms.press = h.press; s.uniforms.mm = { value: unit }; into(s, 'vertexShader', '#include <common>', `attribute float k; uniform vec4 press[${MAX / 4}]; uniform float mm;`); into(s, 'vertexShader', '#include <begin_vertex>', '{ int q=int(k+.5)-1; if(q>=0) transformed.y-=press[q/4][q-(q/4)*4]*mm; }'); });
    }); return h;
  }
  // a wheel or a knob: turns about its own middle, with fine ribs so you can see it turn
  turning(m, hub, axis, turn, ribs) {
    const a = axis.clone().normalize(), side = new T.Vector3(0, 0, 1).addScaledVector(a, -a.z).normalize(); graft(m, 'turn', s => { Object.assign(s.uniforms, { hub: { value: hub }, axis: { value: a }, side: { value: side }, turn, ribs: { value: ribs } });
      into(s, 'vertexShader', '#include <common>', 'uniform vec3 hub,axis; uniform float turn; varying vec3 vR; varying float vE; vec3 spin(vec3 v){ float c=cos(turn),s=sin(turn); return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c); }'); into(s, 'vertexShader', '#include <beginnormal_vertex>', 'vE=1.-abs(dot(objectNormal,axis)); objectNormal=spin(objectNormal);'); into(s, 'vertexShader', '#include <begin_vertex>', 'vR=transformed-hub; transformed=hub+spin(vR);');
      into(s, 'fragmentShader', '#include <common>', 'uniform vec3 axis,side; uniform float ribs; varying vec3 vR; varying float vE;'); into(s, 'fragmentShader', '#include <color_fragment>', '{ float a=atan(dot(cross(axis,side),vR),dot(side,vR))*30., w=fwidth(a); diffuseColor.rgb*=1.-ribs*smoothstep(.45,.75,vE)*smoothstep(-.35,.35,sin(a))*smoothstep(3.,1.,w); }'); });
  }
  mouse(g, [hinge, nose, at, ax, r, thumbs], p) {
    const h = { type: 'ms', at, r, L: { value: 0 }, R: { value: 0 }, T: { value: new T.Vector4() }, to: { L: 0, R: 0, 0: 0, 1: 0, 2: 0 }, until: {}, turn: { value: 0 }, spin: 0, sink: { value: 0 }, mid: 0 };
    this.parts(g, (o, G, name, unit) => {
      const N = G.attributes.normal, at_ = G.attributes.position, mean = () => { const d = new T.Vector3(), v = new T.Vector3(); for (let i = 0; i < N.count; i++) d.add(v.fromBufferAttribute(N, i)); return d.lengthSq() ? d.normalize().negate() : d.set(0, -1, 0); };
      if (/^Press[LR]$/.test(name)) { const push = h[name[5]], dir = mean(); graft(o.material, 'click', s => { Object.assign(s.uniforms, { push, dir: { value: dir.multiplyScalar(unit) }, line: { value: new T.Vector2(hinge[2] * unit, nose[2] * unit) } }); into(s, 'vertexShader', '#include <common>', 'uniform float push; uniform vec3 dir; uniform vec2 line;'); into(s, 'vertexShader', '#include <begin_vertex>', 'transformed+=dir*push*clamp((line.x-position.z)/(line.x-line.y),0.,1.);'); }); }
      if (/^Wheel(Rubber|Ring)$/.test(name)) { const c = new T.Vector3(...at).multiplyScalar(unit), dn = new T.Vector3(0, -unit, 0); this.turning(o.material, c, new T.Vector3(...ax), h.turn, name === 'WheelRubber' ? .3 : 0); graft(o.material, 'sink', s => { s.uniforms.sink = h.sink; s.uniforms.low = { value: dn }; into(s, 'vertexShader', '#include <common>', 'uniform float sink; uniform vec3 low;'); into(s, 'vertexShader', '#include <begin_vertex>', ''); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed+=low*sink;\n#include <project_vertex>'); }); }
      if (name === 'MouseThumb') { const k = new Float32Array(at_.count), dir = mean(); for (let i = 0; i < k.length; i++) { const z = at_.getZ(i) / unit; let b = 0; thumbs.forEach((t, q) => { if (Math.abs(t - z) < Math.abs(thumbs[b] - z)) b = q; }); k[i] = Math.min(3, b); } h.thumbs = thumbs; G.setAttribute('k', new T.BufferAttribute(k, 1)); graft(o.material, 'thumb', s => { s.uniforms.thumb = h.T; s.uniforms.dir = { value: dir.multiplyScalar(unit) }; into(s, 'vertexShader', '#include <common>', 'attribute float k; uniform vec4 thumb; uniform vec3 dir;'); into(s, 'vertexShader', '#include <begin_vertex>', 'transformed+=dir*thumb[int(k+.5)];'); }); }
    }); return h;
  }
  ray(x, y) { const r = this.r ||= new T.Raycaster(); this.s.cam.updateMatrixWorld(); r.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.s.cam); return r; }
  // the key, knob, button or wheel under a point of the screen
  what(x, y) {
    const R = this.ray(x, y), k = this.kb, m = this.ms, P = new T.Plane(new T.Vector3(0, 1, 0), 0), v = new T.Vector3(); let hit = null;
    if (k && k.o.t >= 1) { const at = k.o.g.position, flat = top => { P.constant = -(at.y + top / 1000); return R.ray.intersectPlane(P, v) && [(v.x - at.x) * 1000, (v.z - at.z) * 1000, v.distanceTo(R.ray.origin)]; };
      if (k.knob) { const q = flat(k.knob.y); if (q && Math.abs(q[0] - k.knob.x) < k.knob.w && Math.abs(q[1] - k.knob.z) < k.knob.d) hit = { of: 'kb', knob: true, d: q[2] }; }
      if (!hit) for (let i = 0; i < k.n; i++) { const e = k.M.k[i]; if (k.top[i] < 0) continue; const q = flat(k.top[i]); if (q && Math.abs(q[0] - e[1]) < e[3] / 2 && Math.abs(q[1] - e[2]) < e[4] / 2 && (!hit || q[2] < hit.d)) hit = { of: 'kb', key: i, d: q[2] }; } }
    if (m && m.o.t >= 1) { const g = m.o.g, B = m.box ||= new T.Box3().setFromObject(g).translate(g.position.clone().negate()), b = B.clone().translate(g.position).expandByScalar(.004); if (R.ray.intersectsBox(b)) { const q = R.intersectObject(g, true)[0]; if (q && (!hit || q.distance < hit.d)) { const p = q.point.clone().sub(g.position).multiplyScalar(1000), n = q.object.material.name, w = Math.hypot(p.x - m.at[0], p.z - m.at[2]);
      hit = { of: 'ms', d: q.distance, p: q.point, part: w < m.r + 1 && !/^Press|Side|Sole/.test(n) || /^Wheel(Rubber|Ring)/.test(n) ? 'wheel' : /^Press/.test(n) ? n[5] : n === 'MouseThumb' ? m.thumbs.reduce((b, t, i, L) => Math.abs(t - p.z) < Math.abs(L[b] - p.z) ? i : b, 0) : n === 'TopKey' ? 'top' : 'body' }; } } }
    return hit;
  }
  // a finger or the pointer goes down. True means the view must not turn
  hold(e) {
    if (!this.near) { this.tap = [e.clientX, e.clientY, performance.now(), e.pointerId]; return false; } const h = this.what(e.clientX, e.clientY); if (!h || h.of === 'kb' && e.button) return false; if (this.s.orb.p.size && h.of === 'kb') { this.free(); return false; }
    Object.assign(h, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, sum: 0 }); this.held.set(e.pointerId, h); this.cv.focus({ preventScroll: true });
    if (h.key !== undefined) { this.press(h.key); return false; } this.cv.setPointerCapture(e.pointerId); if (h.knob) { this.sound.play('knob'); return true; }
    if (e.button === 2) h.part = 'R'; else if (e.button === 1) h.part = 'wheel'; const m = this.ms; h.off = h.p.clone().sub(m.o.g.position); h.still = h.part !== 'body'; if (h.part === 'wheel') { h.sinks = e.pointerType === 'mouse'; if (h.sinks) this.click('wheel', true); } else if (h.part !== 'body') this.click(h.part, true); return true;
  }
  free() { for (const [i, h] of [...this.held]) if (h.key !== undefined) this.let(i); }
  drag(h, e) {
    const dx = e.clientX - h.x, dy = e.clientY - h.y, far = Math.hypot(e.clientX - h.x0, e.clientY - h.y0); h.x = e.clientX; h.y = e.clientY;
    if (h.key !== undefined) { if (far > 9) this.let(e.pointerId); return; } if (h.knob) { h.sum += this.kb?.knob.up ? dx - dy : -dy; while (Math.abs(h.sum) > 9) { this.dial(Math.sign(h.sum)); h.sum -= Math.sign(h.sum) * 9; } return; }
    if (h.part === 'wheel') { h.sum += dy; while (Math.abs(h.sum) > 8) { this.notch(Math.sign(h.sum)); h.sum -= Math.sign(h.sum) * 8; } return; }
    if (h.still && far < 7) return; h.still = false; const m = this.ms; if (!m) return; const p = this.ray(e.clientX, e.clientY).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -h.p.y), new T.Vector3()); if (p) this.slide(p.x - h.off.x, p.z - h.off.z);
  }
  // the mouse stays between the keyboard, the PC and the edge of the table
  slide(x, z) {
    const o = this.ms.o, q = o.reach, t = this.s.pose.to; if (!q) return; z = clamp(z, q.z0, q.z1); const rim = t.w * (1 - Math.min(.99, Math.abs(z) / t.d) ** t.n) ** (1 / t.n) - o.w / 2 - .012; x = clamp(x, q.x0, Math.max(q.x0, Math.min(q.x1, rim)));
    o.at.set(x, 0, z); o.g.position.copy(o.at); this.s.record(o); this.s.rest = 0; this.point();
  }
  point() { const o = this.ms?.o, u = this.screen(); if (!u) return; const q = o?.reach; u.cur.value.set(q ? clamp((o.at.x - q.x0) / (q.x1 - q.x0 || 1), 0, 1) * .92 + .04 : .5, q ? 1 - (clamp((o.at.z - q.z0) / (q.z1 - q.z0 || 1), 0, 1) * .86 + .06) : .5); u.arrow.value = o ? 1 : 0; }
  let(id, e) {
    if (e && this.tap?.[3] === id) { const t = this.tap; this.tap = null; if (Math.hypot(e.clientX - t[0], e.clientY - t[1]) < 6 && performance.now() - t[2] < 350 && !this.near) { const h = this.what(e.clientX, e.clientY); if (h) this.s.focus(h.of === 'kb' ? 'keyboard' : 'mouse'); } return; }
    const h = this.held.get(id); if (!h) return; this.held.delete(id); if (h.key !== undefined) this.press(h.key, false); else if (h.of === 'ms' && h.part !== 'body' && (h.part !== 'wheel' || h.sinks)) this.click(h.part, false);
  }
  press(i, on = true) {
    const k = this.kb; if (!k || k.to[i] === +on) return; const e = k.M.k[i], now = performance.now(); k.to[i] = +on; if (on) k.until[i] = now + 65; const big = e[3] / 19.05; this.sound.play(k.sound, { up: !on, size: big, pan: e[1] / 260 }); if (on) this.write(e[0]);
  }
  // types on the monitor: the last letters, in a small glass strip
  write(n) {
    if (!n) return; if (n === 'Backspace') this.text = this.text.slice(0, -1); else if (n === 'Enter' || n === 'Ent' || n === 'Esc') this.text = ''; else if (n === 'Space') this.text += ' '; else if (n.length === 1 && n >= '!' && n <= '~') this.text += this.kb && this.shift() ? n : n.toLowerCase(); else return; this.text = this.text.slice(-24); this.paint();
  }
  shift() { return this.kb.M.k.some((e, i) => e[0] === 'Shift' && this.kb.to[i]); }
  screen() { let m = null; this.s.mon?.g.traverse(o => { if (o.userData.note) m = o; }); return m?.material.uniforms; }
  shine() { this.point(); this.paint(); }
  paint() {
    const u = this.screen(); if (!u) return; if (!this.pad) { const c = this.pad = document.createElement('canvas'); c.width = 1024; c.height = 128; this.ink = new T.CanvasTexture(c); this.ink.anisotropy = 8; } u.typed.value = this.ink; const c = this.pad, x = c.getContext('2d'); x.clearRect(0, 0, 1024, 128); this.shown = performance.now(); u.talk.value = this.text ? 1 : 0; if (!this.text) return;
    x.font = '600 58px Manrope, sans-serif'; x.textBaseline = 'middle'; const w = Math.min(900, x.measureText(this.text).width), l = 512 - w / 2 - 34; x.fillStyle = 'rgba(12,10,28,.62)'; x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.roundRect(l, 14, w + 76, 100, 50); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillText(this.text, l + 34, 67, 900); x.fillStyle = '#5ff0ff'; x.fillRect(l + 40 + w, 36, 5, 56); this.ink.needsUpdate = true;
  }
  click(n, on) { const m = this.ms; if (!m || !!m.to[n] === on && n !== 'top') return; m.to[n] = +on; if (on) { m.until[n] = performance.now() + 60; const u = this.screen(); if (u && n !== 'wheel') u.ping.value = 0; } this.sound.play('click', { up: !on, pan: .3, size: n === 'wheel' ? 1.6 : 1, soft: n === 'L' || n === 'R' ? 1 : .7 }); }
  notch(d) { const m = this.ms; if (!m) return; m.spin -= d * .27; this.sound.play('wheel', { pan: .3 }); this.sheet = (this.sheet || 0) + d * .16; }
  dial(d) { const k = this.kb, s = this.sound; if (!k) return; k.spin += (k.knob.up ? -1 : -1) * d * .3; s.loud = clamp(Math.round((s.loud + d * .05) * 20) / 20, 0, 1); s.play('knob'); this.say?.(`Key volume ${Math.round(s.loud * 100)}%`); }
  // the scroll wheel over the 3D wheel or knob turns it. Everywhere else it zooms
  roll(e) { if (!this.near) return false; const h = this.what(e.clientX, e.clientY); if (!h || !(h.knob || h.part === 'wheel')) return false; const d = e.deltaY * (e.deltaMode ? 33 : 1); this.acc = (Math.sign(this.acc || 0) === -Math.sign(d) ? 0 : this.acc || 0) + d; let n = 0; while (Math.abs(this.acc) >= 50 && n++ < 4) { const q = Math.sign(this.acc); if (h.knob) this.dial(-q); else this.notch(q); this.acc -= q * 50; } if (n > 4) this.acc = 0; return true; }
  find(c) { let n = nameOf(c), side = 0; if (n.length > 1 && /[<>]$/.test(n)) { side = n.at(-1) === '<' ? -1 : 1; n = n.slice(0, -1); } const L = this.kb.M.k, S = L.map((e, i) => e[0] === n ? i : -1).filter(i => i >= 0 && i < this.kb.n); if (!S.length) return -1; if (/^Numpad/.test(c) && !L.some(e => e[0] === 'Num')) return S[0]; S.sort((a, b) => L[a][1] - L[b][1]); return side > 0 ? S.at(-1) : S[0]; }
  // your own keyboard presses the matching keys of the model
  type(e) {
    const s = this.s, t = e.target; if (!this.kb || !(this.near || s.last?.[1] === 'setup' && !s.look) || e.ctrlKey && !/^Control/.test(e.code) || e.metaKey || e.altKey && !/^Alt/.test(e.code) || t.closest?.('input,select,textarea,[contenteditable]')) return false; const free = t === this.cv || t === document.body; if (!free && /^(Space|Enter|NumpadEnter|Tab|Arrow.*|Escape)$/.test(e.code)) return false;
    if (/^Arrow/.test(e.code) && (e.shiftKey || !this.near)) return false; const i = this.find(e.code); if (i < 0) return false; if (free && /^(Space|Arrow.*|Slash|Quote|Backspace|F[1347]|Alt.*)$/.test(e.code)) e.preventDefault(); if (e.repeat || this.down[e.code] !== undefined) return this.near; this.down[e.code] = i; this.press(i); return this.near;
  }
  untype(c) { const i = this.down[c]; if (i === undefined) return; delete this.down[c]; this.press(i, false); }
  hello() { const k = this.kb; return k ? WORD[k.sound] : ''; }
  step(dt) {
    const now = performance.now(), k = this.kb, m = this.ms, near = (v, to, a, b) => { const q = v + (to - v) * (calm ? 1 : 1 - Math.exp(-dt * (to > v ? a : b))); return Math.abs(to - q) < .004 ? to : q; };
    if (k) { const P = k.press.value; for (let i = 0; i < k.n; i++) { const to = k.to[i] || now < k.until[i] ? 1 : 0; if (k.v[i] === to) continue; k.v[i] = near(k.v[i], to, 75, 34); P[i >> 2].setComponent(i & 3, k.v[i] * k.go); } k.turn.value += (k.spin - k.turn.value) * (1 - Math.exp(-dt * 22)); }
    if (m) { const on = n => m.to[n] || now < (m.until[n] || 0) ? 1 : 0; m.L.value = near(m.L.value, on('L') * 1.15, 90, 45); m.R.value = near(m.R.value, on('R') * 1.15, 90, 45); m.sink.value = near(m.sink.value, on('wheel') * .8, 80, 40); for (let i = 0; i < 3; i++) m.T.value.setComponent(i, near(m.T.value.getComponent(i), on(i) * .8, 90, 45)); m.turn.value += (m.spin - m.turn.value) * (1 - Math.exp(-dt * 20)); }
    const u = this.s.mon && (this.uni?.[0] === this.s.mon ? this.uni[1] : (this.uni = [this.s.mon, this.screen()])[1]); if (u) { u.ping.value = Math.min(9, u.ping.value + dt); u.sheet.value += ((this.sheet || 0) - u.sheet.value) * (1 - Math.exp(-dt * 9)); if (this.text && now - this.shown > 7000) { u.talk.value = Math.max(0, u.talk.value - dt * 1.5); if (!u.talk.value) this.text = ''; } }
    if (this.over && this.s.n % 3 === 0) { const h = this.near && !this.held.size && this.what(...this.over); this.cv.style.cursor = !h ? '' : h.knob || h.part === 'wheel' ? 'ns-resize' : h.part === 'body' ? 'grab' : 'pointer'; this.over = null; } else if ([...this.held.values()].some(h => h.of === 'ms' && !h.still)) this.cv.style.cursor = 'grabbing';
  }
}
