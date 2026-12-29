// The 3D side: table in a dark void, the parts gliding into place, and a monitor beside the finished PC. Assembly space is the case's own millimetre frame (x rear to front, y glass to back, z up).
import * as T from '../vendor/three/three.module.js';
import { unpack } from './pack.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { backdrop, studio, Table, LITE } from './void.js';
import { Orbit } from './orbit.js';
import { Cables } from './cables.js';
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
const HOME = { W: 243.84, H: 304.8, cpu: [129.6, 89.9], ram: [197.2, 217.6, 91.5], ssd: [57.4, 163], atx: [238.85, 96.75], eps: [[47.8, 6], [66.9, 6]], slot: 1 };
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// covers that open to show a part: whose slot, which part carries the cover, its name
const HATCH = [['ssd', 'board', 'M2Cover'], ['psu', 'case', 'PsuCover']];
// behind the board, where two-room cases keep the power supply
const BACKROOM = { from: mm(0, 330, 0), view: { yaw: 2.62, pitch: .12, dist: .95, x: .17, y: .2, z: -.1 } };
const VIEWS = { cables: { yaw: .3, pitch: .1, dist: .8, x: .225, y: .33, z: 0 }, side: { yaw: .4, pitch: .02, dist: 1.24, x: .235, y: .24, z: 0 }, front: { yaw: 1.05, pitch: .14, dist: 1.42, x: .235, y: .235, z: 0 }, rear: { yaw: -2.0, pitch: .16, dist: 1.42, x: .235, y: .235, z: 0 } };
// how the PC stands next to a monitor: its front toward you, its glass side toward the screen
const TURN = -62 * Math.PI / 180;
const ease = t => 1 - (1 - t) ** 3;
const unzip = async u => { const r = await fetch(u); if (!r.ok) throw Error(`${u} ${r.status}`); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
const noise = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
export class Stage {
  constructor(cv, panel) {
    this.cv = cv; this.panel = panel; this.parts = {}; this.moves = []; this.cache = new Map(); this.want = {}; this.fanList = []; this.bends = new Set(); this.spin = !calm; this.speed = 0; this.glassOn = true; this.slide = 0; this.n = 0; this.base = 0; this.lift = 0; this.look = ''; this.open = { ssd: 0, psu: 0 }; this.mon = null; this.gone = []; this.pose = { x: 0, a: 0, p: .235, w: .39, d: .39, n: 2, to: { x: 0, a: 0, p: .235, w: .39, d: .39, n: 2 } };
    const R = this.R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.75)); R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    this.S = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 1, .02, 60);
  }
  async start(say) {
    const { S, R } = this; say(20); this.back = backdrop(); this.table = new Table(small); S.add(this.back, this.table.g);
    S.environment = new T.PMREMGenerator(R).fromScene(studio(), .02).texture; S.environmentIntensity = .95; say(40);
    this.spot = new T.Group(); this.spot.position.set(-.235, 0, 0); S.add(this.spot); this.seat = new T.Group(); this.spot.add(this.seat); this.rig = new T.Group(); this.seat.add(this.rig);
    const light = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); l.target.position.set(.235, .2, 0); this.spot.add(l, l.target); return l; };
    const key = light(0xfff4ea, 3.2, -.25, 1.25, 1.35); key.castShadow = true; Object.assign(key.shadow.camera, { left: -.52, right: .52, top: .5, bottom: -.5, near: .4, far: 3 }); key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .001; key.shadow.radius = 4; key.shadow.autoUpdate = false; this.key = key;
    const lamp = (x, y, z, i, d) => { const l = new T.PointLight(0xf3ecff, i, d, 1.6); l.position.copy(mm(x, y, z)); this.rig.add(l); }; lamp(150, -260, 300, .5, 1); lamp(300, -170, 200, .2, .8);     // soft fill so the inside of a black case can be read
    light(0xffdcf6, .8, 1.5, .8, -1.4); light(0xdcf6ff, .9, -1.1, .8, -1.2);     // pink and cyan from behind, to trace the edges
    this.brush = noise(512, 512, x => { x.fillStyle = '#999'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const v = 90 + Math.random() * 130 | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; const a = Math.random() * 512, w = 60 + Math.random() * 240, y = Math.random() * 512; x.fillRect(a, y, w, 1); x.fillRect(a - 512, y, w, 1); } });
    this.grain = noise(256, 256, x => { const d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 110 + Math.random() * 60; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }); this.grain.repeat.set(5, 5);
    this.hue = { value: 0 }; this.cables = new Cables(this.hue);
    this.orb = new Orbit(this.cv, { ...this.world(VIEWS.side), yaw: .9, dist: 1.9, pmin: -.04, pmax: 1.35, min: .16, max: 1.9 });
    addEventListener('resize', () => this.size()); this.size(); let last = performance.now(); R.setAnimationLoop(t => { const dt = Math.min(.05, (t - last) / 1000); last = t; this.step(dt); });
  }
  // light or dark surroundings. One frame is drawn straight away, so the switch never shows a mix of the two
  light(on) { LITE.value = +on; this.R.setClearColor(on ? 0xf0eef9 : 0, this.R.getClearAlpha()); this.table.dim.opacity = on ? .26 : .5; this.S.environmentIntensity = on ? 1.2 : .95; this.step(0); }
  far() { return this.cam.aspect < .8 ? 1.5 : 1; }
  room() { return this.parts.case?.p.room || {}; }
  // roof radiators hang under this case's own roof and clear its front glass: mm to the front, to the back, up
  roof() {
    const c = this.parts.cooler?.p.fits || {}, q = this.room(); if (!(c.rad >= 240) || !q.top) return [0, 0, 0]; const end = c.rad === 240 ? 316 : c.end || 436, up = Math.max(0, q.top - 485.5);
    if (!q.r) return [Math.min(0, q.deep - 9 - end), 0, up]; const R = q.r - 6, X = q.deep - q.r, Y = -105 + q.r; let best = null;      // rounded corner: slide back a little until the tank clears it
    for (let dy = 0; dy <= 14; dy += 2) { const y = -101 + dy - Y, x = y >= 0 ? R : Math.sqrt(Math.max(0, R * R - y * y)), dx = Math.min(0, X + x - end); if (!best || dx > best[0] + .5) best = [dx, dy, up]; } return best;
  }
  // where the PC and the monitor stand, and how big the table must be. Lengths in metres.
  plan() {
    const t = this.pose.to, m = this.mon; t.p = (this.room().deep || 470) / 2000; if (!m) { Object.assign(t, { x: 0, a: 0, w: .39, d: .39, n: 2 }); this.sun(.52); return; }
    const W = m.w, pc = Object.keys(this.parts).length > 0, clear = Math.hypot(t.p, .115) + .035, side = t.p * Math.cos(TURN) + .115 * -Math.sin(TURN), all = pc ? W + clear + side : W; this.span = all; this.tall = Math.max(m.h, pc ? Math.max(.4, (this.room().top || 480) / 1000) : 0);
    m.at.set(-all / 2 + W / 2, 0, pc ? -.05 : 0); t.x = pc ? all / 2 - side + .235 - t.p : 0; Object.assign(t, { w: Math.max(.39, all / 2 + .085), d: Math.max(.34, m.d + .1, pc ? t.p + .1 : 0), n: 4.5 }); this.sun(Math.max(.52, all / 2 + .12));
  }
  sun(w) { const c = this.key.shadow.camera; if (c.right === w) return; c.left = -w; c.right = w; c.updateProjectionMatrix(); this.rest = 0; }
  // beside a monitor the PC turns on its spot, so every view of it stays clear of the screen
  world(v) {
    const p = this.spot.position, t = this.pose.to; if (v.setup) { t.a = Object.keys(this.parts).length ? TURN : 0; return v; }
    const a = t.a = !this.mon ? 0 : v.yaw > -.7 && v.yaw < 1.6 ? 0 : Math.atan2(Math.sin(.4 - v.yaw), Math.cos(.4 - v.yaw)), x = v.x - t.p, c = Math.cos(a), s = Math.sin(a); return { ...v, yaw: v.yaw + a, x: p.x + t.p + t.x + x * c + v.z * s, y: v.y + this.base, z: p.z - x * s + v.z * c, dist: v.dist * this.far() };
  }
  // far enough back to see the whole desk beside the panel
  desk() {
    const w = innerWidth, h = innerHeight, wide = w > 820, tan = Math.tan(this.cam.fov * Math.PI / 360), W = wide ? w - this.panel.offsetWidth - 60 : w - 16, H = wide ? h - 110 : h * .54 - 130, dist = Math.max(this.span * .56 * h / W, this.tall * .66 * h / H) / tan + .3; this.orb.max = Math.max(1.9 * this.far(), dist * 1.35);
    return { setup: true, yaw: -.13, pitch: .13, dist, x: 0, y: this.tall * .5, z: 0 };
  }
  // the whole PC in view: steps back for a tall or deep case
  whole(n) { if (n === 'setup' && this.mon) return this.desk(); if (n === 'setup') n = 'side'; const v = VIEWS[n], q = this.room(); if (!q.top || n === 'cables') return v; const h = q.top - q.low, k = Math.max(1, h / 500, q.deep / 520); this.orb.max = 1.9 * k * this.far(); return { ...v, dist: v.dist * k, x: v.x + Math.max(0, q.deep - 480) / 2000, y: Math.max(v.y, (q.top + q.low) / 2000) }; }
  see(n, now) { this.look = ''; const v = this.whole(n); this.orb.go(this.world(v)); this.last = [v, n]; this.onview?.(n); if (now) Object.assign(this.orb, this.orb.to, { yaw: this.orb.to.yaw + .5, dist: this.orb.to.dist * 1.15 }); }
  focus(k) { if (k === 'monitor') return this.see('setup'); let v = PLACE[k]?.view; if (!v) return; if (k === 'psu' && this.room().psu) { v = BACKROOM.view; this.look = k; this.orb.go(this.world(v)); this.last = [v]; this.onview?.(''); return; } if (v === 'side') return this.see('side'); const s = this.spots(), [dx, dz] = k === 'board' ? [(s.W - HOME.W) / 2, (HOME.H - s.H) / 2] : k === 'cooler' && !this.tower() ? [0, 0] : this.off(k); v = { ...v, x: v.x + dx / 1000, y: v.y + dz / 1000 }; this.look = k; this.orb.go(this.world(v)); this.last = [v]; this.onview?.(''); }
  size() { const w = innerWidth, h = innerHeight, c = this.cam; this.R.setSize(w, h, false); c.aspect = w / h; c.fov = w < h ? 40 : 34; if (w > 820) c.setViewOffset(w, h, this.panel.offsetWidth / 2, 0, w, h); else c.setViewOffset(w, h, 0, h * .2, w, h); this.orb.max = 1.9 * this.far(); c.updateProjectionMatrix(); const u = this.back.material.uniforms, wide = w > 820; u.aspect.value = w / h; u.mid.value.set(wide ? .5 - this.panel.offsetWidth / 2 / w : .5, wide ? .5 : .7); const r = this.R.getPixelRatio(); this.table.size(w * r, h * r); if (this.last) this.orb.go(this.world(this.last[1] ? this.whole(this.last[1]) : this.last[0])); }
  dress(g, kind) {
    const fans = [], covers = [], named = g.userData.named = {}; let side = null;
    for (const [, , n] of HATCH) g.getObjectByName(n)?.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
    g.traverse(o => { if (/^(M2Cover|PsuCover|SocketCover|OwnCooler|RoofFans|Cable_[a-z]+)$/.test(o.name)) named[o.name] = o; if (/^Fan_\d$/.test(o.name)) fans.push(o); if (/^Cover_\d$/.test(o.name)) covers.push(o); if (o.name === 'SidePanel') side = o; if (!o.isMesh) return; const m = o.material, n = m.name; o.castShadow = o.receiveShadow = true;
      if (n === 'Glass') { o.material = new T.MeshPhysicalMaterial({ name: 'Glass', color: 0x0b0b10, roughness: .02, metalness: 0, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: .9 }); o.castShadow = false; o.renderOrder = 5; }
      if (n === 'MirrorBlack' || n === 'CoolerBlack') { const q = new T.MeshPhysicalMaterial({ name: n, color: m.color, roughness: n[0] === 'M' ? .25 : .6, metalness: 0, vertexColors: m.vertexColors }); q.specularIntensity = n[0] === 'M' ? .12 : .3; o.material = q; }     // no hard white spots from the soft fill lights
      if (n === 'HexMesh') { m.side = T.DoubleSide; }
      if (/^Sand/.test(n)) { m.color.multiplyScalar(.5); m.metalness = .35; }     // the table lights are strong, so the sand colour starts darker
      if (n === 'Backplate') { m.roughnessMap = m.bumpMap = this.brush; m.bumpScale = .8; m.roughness = .8; m.metalness = .55; m.color.setRGB(.055, .056, .060); }
      if (n === 'Fin') { m.metalness = .55; m.color.setRGB(.55, .55, .56); } if (/^(Shroud|Frame|Heatsink|SilverPlate|CaseSteel|CasePlastic)$/.test(n)) { m.bumpMap = this.grain; m.bumpScale = .2; }
      if (n === 'Screen') this.picture(o); if (/^Argb/.test(n)) this.glow(o, n.slice(4)); });
    if (kind === 'case') this.caseBits = { covers, side }; return fans;
  }
  // a switched-on screen: a slow liquid wallpaper with the monitor's own size and speed in the corner
  picture(o) {
    const g = o.geometry; g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new T.Vector3()), up = s.y > s.z ? 'y' : 'z', at = g.attributes.position, uv = new Float32Array(at.count * 2); for (let i = 0; i < at.count; i++) { uv[i * 2] = (at.getX(i) - b.min.x) / s.x; uv[i * 2 + 1] = (at[up === 'y' ? 'getY' : 'getZ'](i) - b.min[up]) / s[up]; } g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const note = new T.CanvasTexture(c); note.anisotropy = 8; o.userData.note = c; o.userData.tex = note; o.castShadow = o.receiveShadow = false;
    o.material = new T.ShaderMaterial({ name: 'Screen', toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6, uniforms: { time: this.table.time, wide: { value: s.x / s[up] }, note: { value: note } }, vertexShader: 'varying vec2 u; varying vec3 n,e; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec2 u; varying vec3 n,e; uniform float time,wide; uniform sampler2D note;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
void main(){ vec2 p=(u-.5)*vec2(wide,1.); float t=time*.12; vec2 q=p*1.5; for(int i=1;i<5;i++){ float k=float(i); q+=vec2(sin(q.y*1.7*k*.6+t+k*1.7),cos(q.x*1.5*k*.6-t*.8+k*2.3))*.42/k; }
  float a=.5+.5*sin(q.x*1.6+q.y*1.1), b=.5+.5*cos(q.y*2.1-q.x*.7+t); vec3 c=mix(vec3(.012,.010,.045),vec3(.10,.035,.42),smoothstep(.1,.9,a)); c=mix(c,vec3(0.,.42,.62),smoothstep(.45,1.,b)*.75); c=mix(c,vec3(.62,.04,.42),smoothstep(.62,1.,a*(1.1-b*.5))*.8); c+=vec3(.45,.75,1.)*pow(smoothstep(.72,1.,.5+.5*sin(q.x*3.2-q.y*2.4)),6.)*.28;
  c*=.62+.5*smoothstep(1.3,.1,length(p*vec2(.62,1.1))); vec2 m=vec2(u.x*wide,u.y)/vec2(.86,.215)-vec2(.07,.3); if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.) c=mix(c,vec3(.93,.95,1.),texture2D(note,m).a*.92);
  c*=mix(.72,1.,smoothstep(.05,.7,abs(dot(normalize(n),normalize(e))))); c+=(h(gl_FragCoord.xy)-.5)/400.; gl_FragColor=vec4(max(c,0.)*1.25,1.);
  #include <colorspace_fragment>
}` });
  }
  // writes the caption once the site's own typeface has loaded
  async caption(g, p) { let o = null; g.traverse(q => { if (q.userData.note) o = q; }); if (!o) return; await document.fonts?.load('600 100px Unbounded').catch(() => {}); const c = o.userData.note, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = '600 112px Unbounded, sans-serif'; x.fillText(`${p.fits.hz} Hz`, 4, 118); x.font = '600 50px Manrope, sans-serif'; x.fillText(p.tag.split(', ').slice(0, 2).join(', '), 8, 208); o.userData.tex.needsUpdate = true; }
  // the light in ARGB parts stays still while the blades turn through it, like the real lamps in the hub
  glow(o, part) {
    let c = o.parent, fan = null; while (c && !fan) { if (/^Fan_\d$/.test(c.name)) fan = c; c = c.parent; } const turn = { value: 0 }; if (fan) (fan.userData.turns ||= []).push(turn);
    o.geometry.computeBoundingSphere(); const unit = o.geometry.boundingSphere.radius > 2 ? .001 : 1;     // some parts are stored in mm, some in metres
    const m = o.material = new T.MeshStandardMaterial({ name: 'Argb', color: part ? 0x15151a : 0x2a2830, roughness: part === 'Face' ? .25 : .5, vertexColors: o.geometry.hasAttribute('color') });
    m.customProgramCacheKey = () => 'argb' + (part || (fan ? 'fan' : 'bar')); m.onBeforeCompile = s => { s.uniforms.turn = turn; s.uniforms.unit = { value: unit }; s.uniforms.hue = this.hue; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float turn,hue,unit;\nvec3 rainbow(float h){ return .5+.5*cos(6.28318*(h+vec3(0.,.33,.67))); }\nvec3 vivid(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return c*c*(3.-2.*c)*.96+.04; }')
        .replace('#include <emissivemap_fragment>', part ? { Line: 'totalEmissiveRadiance+=vivid((vL.x*5.+vL.y*3.)*unit+hue)*1.15;', Ring: 'totalEmissiveRadiance+=vivid(atan(vL.y*2.6,vL.x)/6.28318+hue)*1.5;', Dim: 'totalEmissiveRadiance+=vivid(atan(vL.y*2.6,vL.x)/6.28318+hue)*.4;', Face: 'totalEmissiveRadiance+=vivid(atan(vL.y,vL.x)/6.28318+hue)*.8;' }[part] : fan
        ? 'float ang=atan(vL.y,vL.x)+turn, rad=length(vL.xy)*1000.; totalEmissiveRadiance+=vivid(ang/6.28318+hue)*mix(1.25,.5,smoothstep(16.,56.,rad));'
        : 'totalEmissiveRadiance+=pow(rainbow(vL.y*6.+hue),vec3(1.6))*1.3;'); };
  }
  load(p) { if (!this.cache.has(p.model)) { const j = unzip(p.model).then(b => new GLTFLoader().parseAsync(unpack(b), '')).then(g => { const s = g.scene; s.userData.fans = this.dress(s, p.kind); s.userData.bits = this.caseBits; s.userData.id = p.id; if (p.kind === 'cooler') s.userData.low = new T.Box3().setFromObject(s).min.y; return s; }); j.catch(() => this.cache.delete(p.model)); this.cache.set(p.model, j); } const j = this.cache.get(p.model); this.cache.delete(p.model); this.cache.set(p.model, j); return j; }     // newest last
  // forget the models tried longest ago, so browsing a big shop never fills up a phone's memory
  async trim(most = small ? 10 : 16) {
    for (const [u, j] of [...this.cache]) { if (this.cache.size <= most) return; const g = await j.catch(() => null), used = [...Object.values(this.parts), this.mon, ...this.gone].some(x => x && (x.g === g || x.p.model === u)) || Object.values(this.want).some(w => w.model === u); if (!g || used || this.cache.get(u) !== j) continue; this.cache.delete(u); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  }
  // the PC steps aside and the monitor glides in next to it
  async screen(p, quiet) {
    this.want.monitor = p; const g = await this.load(p); if (this.want.monitor !== p) return; const old = this.mon, still = quiet || calm; if (old && old.g !== g) { if (still) this.S.remove(old.g); else this.gone.push(old); } this.gone = this.gone.filter(m => m.g !== g);
    g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true); const b = new T.Box3().setFromObject(g), s = b.getSize(new T.Vector3()); this.mon = { g, p, w: s.x, h: s.y, d: Math.max(b.max.z, -b.min.z), at: new T.Vector3(), t: still ? 1 : old ? -.12 : -.3 }; g.visible = still; this.S.add(g); this.caption(g, p); this.plan(); if (still) { g.position.copy(this.mon.at); this.place(1); } else this.see('setup'); this.rest = 0; this.trim();
  }
  // moves the PC, the table and the monitor a little closer to where they belong
  place(k) {
    const o = this.pose, t = o.to; let far = 0; for (const n of ['x', 'a', 'p', 'w', 'd', 'n']) { const d = n === 'a' ? Math.atan2(Math.sin(t.a - o.a), Math.cos(t.a - o.a)) : t[n] - o[n]; far = Math.max(far, Math.abs(d)); o[n] = Math.abs(d) < 1e-5 || k === 1 ? t[n] : o[n] + d * k; }
    this.seat.position.x = o.p + o.x; this.seat.rotation.y = o.a; this.rig.position.x = -o.p; this.table.shape(o.w, o.d, o.n); if (far > 1e-4) this.rest = 0;
  }
  async add(p, quiet) {
    if (p.kind === 'monitor') return this.screen(p, quiet); const k = p.kind, P = PLACE[k]; this.want[k] = p; const g = await this.load(p); if (this.want[k] !== p) return;      // the person changed their mind while it loaded
    if (this.parts[k]) this.rig.remove(this.parts[k].g); this.moves = this.moves.filter(m => m.k !== k); this.parts[k] = { g, p }; g.quaternion.copy(P.turn || new T.Quaternion()); this.rig.add(g); this.arrange(k, quiet); this.settle(quiet); this.plan(); if (quiet) this.place(1); const at = this.parts[k].at;
    if (quiet || calm) { g.position.copy(at); } else { const f = k === 'psu' && this.room().psu ? BACKROOM.from : P.from; g.position.copy(at).add(f); this.moves.push({ k, g, t: 0, f, x: this.parts[k] }); this.focus(k); }
    this.fanList = Object.values(this.parts).flatMap(x => x.g.userData.fans); this.trim();
  }
  remove(k) { delete this.want[k]; if (k === 'monitor') { const m = this.mon; if (!m) return; this.mon = null; if (calm) this.S.remove(m.g); else this.gone.push(m); this.plan(); this.rest = 0; this.see('side'); return; } const x = this.parts[k]; if (!x) return; this.moves = this.moves.filter(m => m.k !== k); this.rig.remove(x.g); delete this.parts[k]; if (k === 'board' || k === 'case') this.arrange(); this.settle(); this.plan(); this.fanList = Object.values(this.parts).flatMap(y => y.g.userData.fans); this.see('side'); }
  spots() { return this.parts.board?.p.spots || HOME; }
  // how far a part moves to reach its place on this board: mm to the front, mm up
  off(k) { const s = this.spots(), d = (a, b) => [a[0] - b[0], b[1] - a[1]]; return k === 'board' ? [0, HOME.H - s.H] : k === 'cpu' || k === 'cooler' ? d(s.cpu, HOME.cpu) : k === 'ram' ? s.turn ? d(s.turn, [HOME.ram[0], HOME.ram[2]]) : [s.ram[0] - HOME.ram[0], HOME.ram[2] - s.ram[2]] : k === 'ssd' ? d(s.ssd, HOME.ssd) : k === 'gpu' ? [0, (HOME.slot - s.slot) * 20.32] : [0, 0]; }
  // a few boards hold the memory and the processor sideways, or the drive the other way round. Gives the turn, and the point on the home board it turns about.
  twist(k) { const s = this.spots(), a = s.turn && (k === 'ram' || k === 'cpu') ? Math.PI / 2 : k === 'ssd' && s.ssd[2] ? Math.PI : 0, h = k === 'ram' ? [HOME.ram[0], HOME.ram[2]] : HOME[k]; return a ? { q: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a), c: mm(h[0], 0, HOME.H - h[1]) } : null; }
  tower() { return !!this.parts.cooler?.p.fits.height; }
  // the power supply lies under its cover, or stands on edge behind the board
  stand(g) {
    const z = this.room().psu, root = g.children[0]; root.updateMatrix(); const M = z ? new T.Matrix4().makeTranslation(0, z / 1000, -.198).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)) : new T.Matrix4(), back = root.matrix.clone().invert();
    for (const o of root.children) if (!/^Cable_(board|cpu|gpu)/.test(o.name)) { if (!o.userData.lying) { o.updateMatrix(); o.userData.lying = o.matrix.clone(); } back.clone().multiply(M).multiply(root.matrix).multiply(o.userData.lying).decompose(o.position, o.quaternion, o.scale); }
  }
  // puts every part where this board needs it. `fresh` is the part that is just arriving, so it is shaped at once.
  arrange(fresh, now) {
    const s = this.spots(), [cx, cz] = this.off('cooler'), [ax, az] = [s.atx[0] - HOME.atx[0], HOME.atx[1] - s.atx[1]], up = this.off('gpu')[1], gap = s.ram[1] - s.ram[0] - (HOME.ram[1] - HOME.ram[0]);
    for (const [k, x] of Object.entries(this.parts)) { const [dx, dz] = k === 'cooler' && !this.tower() ? [0, 0] : this.off(k); x.at = PLACE[k].at.clone().add(mm(dx, 0, dz)); if (!PLACE[k].turn) { const w = this.twist(k); x.q = w ? w.q : new T.Quaternion(); if (w) x.at.add(w.c).sub(w.c.clone().applyQuaternion(w.q)); if (k === fresh || now) x.g.quaternion.copy(x.q); } }
    const plug = up => (x, y, z) => { const w = 1 - soft(-40, 62, y); return [0, 0, up * w]; };
    const twin = (x, y, z) => {      // two processor leads: each goes to its own socket, and spare ones are folded away
      const n = x < 73.4 + Math.max(0, z - 441) * .22 ? 0 : 1, e = s.eps[n], w = 1 - soft(443.5, 458, z), c = [63.8, 82.9][n]; if (!e) return [63.8 - x, 50 - y, 437 - z];
      const half = s.eps4 ? Math.min(0, c + 3 * soft(441, 455, z) - x) : 0, mid = s.eps4 ? 4.3 : 0; return [half + (e[0] - HOME.eps[n][0] + mid) * w, 0, (HOME.eps[n][1] - e[1]) * w]; };
    this.bend('ram', (x, y, z) => { const n = Math.max(-1, Math.min(2, Math.round((x - 213.2) / 10.2))); return n ? [n * gap / 2, 0, 0] : null; }, now || fresh === 'ram');
    if (this.parts.psu) this.stand(this.parts.psu.g);
    const rad = this.parts.cooler?.p.fits.rad, [rx, ry, rz] = this.roof();      // the pump follows the processor, the radiator stays with the case, the hoses stretch between them
    if (rad === 120) this.bend('cooler', (x, y, z, own) => { if (own.startsWith('Fan') || own.startsWith('Mount')) return null; const w = soft(92, 112, x); return w ? [cx * w, 0, cz * w] : null; }, now || fresh === 'cooler');
    else if (rad) this.bend('cooler', (x, y, z, own) => { if (own.startsWith('Fan') || own.startsWith('Mount') || z > 395) return [rx, ry, rz]; const w = 1 - soft(192, rad === 240 ? 290 : 400, x), v = 1 - w; return [cx * w + rx * v, ry * v, cz * w + rz * v]; }, now || fresh === 'cooler');
    this.bend('psu', (x, y, z, own) => own === 'Cable_board' ? [ax * (1 - soft(261, 276, x)), 0, az * (1 - soft(261, 276, x))] : own === 'Cable_cpu' ? twin(x, y, z) : own === 'Cable_gpu' ? plug(up)(x, y, z) : null, true);
    this.bend('gpu', (x, y, z, own) => own === 'Cable_own' ? [0, 0, plug(up)(x, y, z)[2] - up] : null, true);     // the card itself has moved already, so only the far end is held back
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
  // with no case, the lowest part stands on the table instead of hanging in the air
  settle(now) { this.rest = 0; const low = Math.min(...Object.keys(this.parts).map(k => k === 'cooler' ? this.parts[k].g.userData.low + (this.tower() ? this.off(k)[1] / 1000 : 0) : PLACE[k].low + this.off(k)[1] / 1000)); this.base = this.parts.case ? -(this.room().low || 0) / 1000 : !isFinite(low) ? 0 : .006 - low; if (now) this.lift = this.base; const b = this.parts.case?.g.userData.bits; if (b) { const s = this.spots().slot; b.covers.forEach(c => { const n = +c.name.slice(-1); c.visible = !(this.parts.gpu && (n === s + 1 || n === s + 2)); }); } }
  glass(on) { this.glassOn = on; this.onglass?.(on); return on; }
  fans(on) { this.spin = on; return on; }
  step(dt) {
    this.place(calm ? 1 : 1 - Math.exp(-dt * 4.2));
    { const m = this.mon; if (m) { if (m.t < 1) { m.t = Math.min(1, m.t + dt / 1.7); this.rest = 0; } const e = 1 - ease(Math.max(0, m.t)), g = m.g; g.visible = m.t > 0; const to = m.at.x - .5 * e; if (m.t < 1) g.position.set(to, .34 * e * e, m.at.z); else if (g.position.distanceTo(m.at) > 1e-5) { g.position.lerp(m.at, 1 - Math.exp(-dt * 5)); this.rest = 0; } }
      for (const o of this.gone) { o.out = (o.out || 0) + dt / .7; const e = Math.min(1, o.out) ** 2; o.g.position.set(o.at.x - e * 1.6, e * .5, o.at.z); this.rest = 0; if (o.out >= 1) this.S.remove(o.g); } if (this.gone.length) this.gone = this.gone.filter(o => o.out < 1); }
    for (const m of this.moves) { m.t = Math.min(1, m.t + dt / 1.5); const a = ease(Math.min(1, m.t / .62)), b = ease(Math.max(0, (m.t - .5) / .5)), f = m.f, p = m.x.at; m.g.position.set(p.x + f.x * (1 - a), p.y + f.y * (1 - a), p.z + f.z * (m.k === 'case' ? 1 - a : 1 - (a * .55 + b * .45))); }
    this.moves = this.moves.filter(m => m.t < 1 || (m.g.position.copy(m.x.at), false));
    // when the board changes, everything already in the PC slides to its new place
    for (const [k, x] of Object.entries(this.parts)) if (!this.moves.some(m => m.k === k) && !x.g.position.equals(x.at)) { x.g.position.lerp(x.at, 1 - Math.exp(-dt * 7)); if (x.g.position.distanceTo(x.at) < 1e-5) x.g.position.copy(x.at); this.rest = 0; }
    for (const x of Object.values(this.parts)) if (x.q && !x.g.quaternion.equals(x.q)) { x.g.quaternion.slerp(x.q, 1 - Math.exp(-dt * 7)); if (x.g.quaternion.angleTo(x.q) < 1e-3) x.g.quaternion.copy(x.q); this.rest = 0; }
    for (const o of this.bends) { const e = o.userData.ease, at = o.geometry.attributes.position; e.t = Math.min(1, e.t + dt / .7); const w = soft(0, 1, e.t), A = at.array; for (let i = 0; i < A.length; i++) A[i] = e.from[i] + (e.to[i] - e.from[i]) * w; at.needsUpdate = true; this.rest = 0; if (e.t === 1) { o.geometry.computeBoundingSphere(); o.userData.ease = null; this.bends.delete(o); } }
    this.cables.step(dt); this.lift += (this.base - this.lift) * (1 - Math.exp(-dt * 6)); this.rig.position.y = this.lift;
    // the glass slides forward and off while a part goes in, and whenever it is switched off
    const s = this.parts.case?.g.userData.bits?.side; if (s) { const inside = this.moves.some(m => m.k !== 'case'), to = this.glassOn && !inside ? 0 : 1; this.slide += (to - this.slide) * (1 - Math.exp(-dt * (to ? 9 : 4))); s.position.set(0, 0, this.slide * .16); s.traverse(o => { if (o.isMesh) { const m = o.material; if (m.name === 'Glass') m.opacity = .13 * (1 - this.slide); else { m.transparent = true; m.opacity = 1 - this.slide; } } }); s.visible = this.slide < .985; }
    const here = this.parts, busy = k => this.moves.some(m => m.k === k), set = (k, n, on) => { const o = here[k]?.g.userData.named[n]; if (o && o.visible !== on) { o.visible = on; this.rest = 0; } };
    for (const [k, host, n] of HATCH) { const o = here[host]?.g.userData.named[n]; if (!o) continue; const to = here[k] && (busy(k) || this.look === k || here[k].g.userData.named.OwnCooler) ? 1 : 0, was = this.open[k]; this.open[k] += (to - was) * (1 - Math.exp(-dt * (to ? 10 : 5))); if (Math.abs(to - was) > .002) this.rest = 0; else this.open[k] = to; const a = 1 - this.open[k]; o.position.z = (1 - a) * (n === 'PsuCover' && this.room().psu ? -.06 : .05); o.visible = a > .02; o.traverse(c => { if (c.isMesh) { c.material.transparent = a < 1; c.material.opacity = a; } }); }
    set('board', 'SocketCover', !here.cpu); set('case', 'RoofFans', !(here.cooler?.p.fits.rad >= 240)); const wired = here.case && here.psu && !busy('psu'); set('psu', 'Cable_board', !!(wired && here.board && !busy('board'))); set('psu', 'Cable_cpu', !!(wired && here.board && !busy('board'))); const lead = !!(wired && here.gpu && !busy('gpu')), own = !!here.gpu?.g.userData.named.Cable_own; set('psu', 'Cable_gpu', lead && !own && !here.gpu.p.fits.noplug); set('gpu', 'Cable_own', lead);     // cards with their socket somewhere else bring their own cable
    this.speed += ((this.spin ? 1 : 0) - this.speed) * (1 - Math.exp(-dt * 1.6)); if (!calm) this.hue.value = (this.hue.value + dt * .03) % 1;
    for (const f of this.fanList) { f.rotation.z += dt * this.speed * 7 * (f.userData.spin || 1); for (const u of f.userData.turns || []) u.value = f.rotation.z; }
    // shadows are only redrawn while something moves
    const still = !this.moves.length && Math.abs(this.lift - this.base) < 1e-4; if (still) this.rest = (this.rest || 0) + 1; else this.rest = 0; if (this.rest < 20 && (this.rest || this.n % 2)) this.key.shadow.needsUpdate = true;     // every second frame is enough while parts glide
    this.orb.step(dt, this.cam); { const near = Math.min(.3, Math.max(.02, this.orb.dist * .07)); if (Math.abs(near - this.cam.near) > .004) { this.cam.near = near; this.cam.updateProjectionMatrix(); } } /* thin layers stay sharp from far away */ if (!calm) this.table.time.value = this.back.material.uniforms.time.value += dt; this.back.material.uniforms.yaw.value = this.orb.yaw; this.table.mirror(this.R, this.S, this.cam, [this.back]); this.R.render(this.S, this.cam); this.n++;
  }
}
