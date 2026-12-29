// The RGB controller. Every light in the setup reads one of these four sets of numbers, so a change shows everywhere at once.
import * as T from '../vendor/three/three.module.js';
export const ZONES = ['pc', 'keyboard', 'mouse', 'monitor'];
export const EFFECTS = ['rainbow', 'cycle', 'still', 'breathe', 'wave', 'comet', 'fire', 'off'];
export const PLAIN_LIGHT = { e: 'rainbow', a: '00e5ff', b: '8b2cff', s: 1, l: 1 };
// name, effect, two colours
export const PRESETS = [['Rainbow', 'rainbow'], ['Colour cycle', 'cycle'], ['dreamPC', 'wave', '00e5ff', '8b2cff'], ['Sunset', 'wave', 'ff2d55', 'ff9500'], ['Ocean', 'wave', '0040ff', '00ffc8'], ['Aurora', 'wave', '00ff7a', '9a2cff'], ['Neon', 'wave', 'ff1fa8', '2a4dff'], ['Ice', 'wave', 'ffffff', '38b6ff'], ['Fire', 'fire', 'ff7a00', 'ff1400'], ['Red pulse', 'breathe', 'ff0000', 'ff0000'], ['Comet', 'comet', '00e5ff', '00e5ff'], ['Lights off', 'off']];
export const SWATCHES = [['Red', 'ff0000'], ['Orange', 'ff6a00'], ['Yellow', 'ffd000'], ['Lime', '7dff00'], ['Green', '00ff3c'], ['Mint', '00ffa8'], ['Cyan', '00e5ff'], ['Blue', '0040ff'], ['Purple', '8b2cff'], ['Pink', 'ff1fa8'], ['Warm white', 'ffc27a'], ['White', 'ffffff']];
export const OWN = [['still', 'Still'], ['breathe', 'Breathing'], ['wave', 'Two-colour wave'], ['comet', 'Comet'], ['fire', 'Flicker']];
const part = l => [l.e, l.a, l.b, Math.round(l.s * 100), Math.round(l.l * 100)].join('.');
export const packLights = L => { const P = ZONES.map(z => part(L[z])); return P.every(p => p === part(PLAIN_LIGHT)) ? '' : P.every(p => p === P[0]) ? P[0] : P.join('_'); };
export function unpackLights(s) {
  const P = (s || '').split('_'), read = t => { const [e, a, b, v, l] = (t || '').split('.'), hex = (x, d) => /^[0-9a-f]{6}$/.test(x || '') ? x : d, num = (x, lo, hi) => /^\d{1,3}$/.test(x || '') ? Math.min(hi, Math.max(lo, x / 100)) : 1; return EFFECTS.includes(e) ? { e, a: hex(a, PLAIN_LIGHT.a), b: hex(b, PLAIN_LIGHT.b), s: num(v, .25, 3), l: num(l, .1, 1.5) } : { ...PLAIN_LIGHT }; };
  return Object.fromEntries(ZONES.map((z, i) => [z, read(P.length === 1 ? P[0] : P[i])]));
}
// a lamp is always as bright as it can be in its colour, brightness is a control of its own
export function lamp(hex) { const c = new T.Color('#' + hex), top = Math.max(c.r, c.g, c.b); if (!top) return c; c.multiplyScalar(1 / top); const sum = c.r + c.g + c.b; return sum > 2 ? c.multiplyScalar(2 / sum) : c; }
export class Lights {
  constructor() { this.zones = Object.fromEntries(ZONES.map(z => [z, { look: { ...PLAIN_LIGHT }, speed: 1, u: { rPh: { value: 0 }, rK: { value: new T.Vector4(0, 0, 1, 1) }, rA: { value: lamp(PLAIN_LIGHT.a) }, rB: { value: lamp(PLAIN_LIGHT.b) } }, a: lamp(PLAIN_LIGHT.a), b: lamp(PLAIN_LIGHT.b) }])); this.busy = false; }
  // k: effect now, effect before, how far the change is, brightness
  set(zone, look, now) {
    const z = this.zones[zone], K = z.u.rK.value, e = EFFECTS.indexOf(look.e); if (e !== K.x) { K.y = K.z > .5 ? K.x : K.y; K.x = e; K.z = 0; } z.look = { ...look }; z.a = lamp(look.a); z.b = lamp(look.b); if (now) { K.z = 1; K.w = look.l; z.speed = look.s; z.u.rA.value.copy(z.a); z.u.rB.value.copy(z.b); }
  }
  sync() { for (const n of ZONES) this.zones[n].u.rPh.value = this.zones.pc.u.rPh.value; }      // all lights in step again
  step(dt, calm) {
    let moving = false; const k = 1 - Math.exp(-dt * 7); for (const n of ZONES) { const { u, look, a, b } = this.zones[n], z = this.zones[n], K = u.rK.value; z.speed += (look.s - z.speed) * k; if (!calm) u.rPh.value = (u.rPh.value + dt * .03 * z.speed) % 1; if (K.z < 1) K.z = Math.min(1, K.z + dt / .7); K.w += (look.l - K.w) * k; u.rA.value.lerp(a, k); u.rB.value.lerp(b, k); if (K.z < 1 || Math.abs(K.w - look.l) > .004 || Math.abs(u.rA.value.r - a.r) + Math.abs(u.rA.value.g - a.g) + Math.abs(u.rA.value.b - a.b) + Math.abs(u.rB.value.r - b.r) + Math.abs(u.rB.value.g - b.g) + Math.abs(u.rB.value.b - b.b) > .006) moving = true; } return moving;
  }
  hook(s, zone) { Object.assign(s.uniforms, this.zones[zone]?.u || this.zones.pc.u); }
}
// spec(h) is the rainbow of that kind of light. paint(p) gives the light at place p: whole numbers are one full turn, so rings have no seam
export const glsl = (spec, turns = 1) => `uniform float rPh; uniform vec4 rK; uniform vec3 rA,rB;
${spec}
vec3 effect(float m,float p){ float w=6.28318; if(m<.5) return spec(p+rPh*${turns.toFixed(1)}); if(m<1.5) return spec(rPh*2.); if(m<2.5) return rA; if(m<3.5) return rA*(.05+.95*pow(.5+.5*cos(w*rPh*6.),1.5)); if(m<4.5) return mix(rA,rB,.5+.5*sin(w*(p-rPh*4.))); if(m<5.5){ float f=fract(p-rPh*8.); return rA*(.04+1.2*pow(f,4.)*(1.-smoothstep(.96,1.,f))); } if(m<6.5) return mix(rB*.35,rA,clamp(.5+.3*sin(w*(p*3.+rPh*14.))+.25*sin(w*(p*7.-rPh*26.)),0.,1.)); return vec3(0.); }
vec3 paint(float p){ vec3 c=effect(rK.x,p); if(rK.z<1.) c=mix(effect(rK.y,p),c,smoothstep(0.,1.,rK.z)); return c*rK.w; }`;
export const VIVID = 'vec3 spec(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return c*c*(3.-2.*c)*.96+.04; }';
export const SOFT = 'vec3 spec(float h){ return pow(.5+.5*cos(6.28318*(h+vec3(0.,.33,.67))),vec3(1.6)); }';
