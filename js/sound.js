// Key and mouse sounds, made on the spot from a few ringing tones and a puff of noise. No recordings. wave() has no browser parts, so it can be tested on its own.
// every kind of key: [tones: Hz, seconds to fade, loudness], noise: [loudness, seconds to fade, how bright 0-1], and an early bump you hear before the key lands: [seconds before, loudness, Hz]
export const KINDS = {
  linear: { down: { tones: [[172, .042, .9], [318, .030, .75], [655, .016, .5], [1480, .008, .34], [2950, .004, .2]], noise: [.42, .0045, .55] }, up: { tones: [[420, .014, .3], [1180, .008, .3], [2600, .004, .22]], noise: [.22, .003, .7] }, gain: .8 },
  tactile: { down: { tones: [[208, .036, .8], [392, .026, .7], [910, .015, .55], [2150, .008, .42], [3900, .004, .26]], noise: [.5, .004, .7], bump: [.013, .62, 2850] }, up: { tones: [[560, .012, .32], [1650, .007, .4], [3400, .004, .3]], noise: [.26, .003, .8] }, gain: .8 },
  clicky: { down: { tones: [[196, .034, .6], [410, .022, .5], [1250, .010, .5], [3100, .007, .8], [5200, .004, .5]], noise: [.5, .003, .9], bump: [.016, .95, 4100] }, up: { tones: [[700, .009, .3], [2900, .006, .55], [5000, .003, .4]], noise: [.28, .0022, .9] }, gain: .8 },
  low: { down: { tones: [[285, .022, .6], [720, .014, .6], [1850, .008, .5], [3600, .004, .3]], noise: [.42, .003, .75] }, up: { tones: [[900, .008, .3], [2500, .005, .32]], noise: [.2, .0025, .8] }, gain: .62 },
  mushy: { down: { tones: [[96, .050, 1], [168, .040, .8], [250, .022, .28]], noise: [.7, .020, .02], soft: .008 }, up: { tones: [[142, .028, .4], [330, .014, .22]], noise: [.34, .012, .16], soft: .004 }, gain: .95 },
  scissor: { down: { tones: [[240, .018, .5], [540, .012, .45], [1350, .006, .3]], noise: [.5, .007, .34], soft: .0015 }, up: { tones: [[620, .008, .22], [1500, .005, .2]], noise: [.24, .005, .4] }, gain: .55 },
  click: { down: { tones: [[620, .009, .35], [1900, .007, .6], [3850, .005, .6], [6100, .003, .3]], noise: [.4, .002, .9] }, up: { tones: [[900, .006, .22], [2700, .005, .45], [5200, .003, .35]], noise: [.25, .0018, .9] }, gain: .5 },
  wheel: { down: { tones: [[780, .006, .5], [2300, .004, .4]], noise: [.4, .002, .5] }, up: { tones: [[780, .006, .3]], noise: [.2, .002, .5] }, gain: .26 },
  knob: { down: { tones: [[1300, .006, .5], [3300, .004, .5]], noise: [.3, .0015, .8] }, up: { tones: [[1300, .005, .3]], noise: [.2, .0015, .8] }, gain: .28 }
};
// which sound a keyboard makes, from what the shop says about its switches. When the shop says nothing, the shape of the keys decides
export function voice(p, flat) {
  const s = p.specs.find(x => x[0] === 'Switches')?.[1] || '';
  if (/dome|membrane|plunger/i.test(s)) return 'mushy'; if (/scissor/i.test(s)) return 'scissor'; if (/low profile/i.test(s)) return 'low'; if (/clicky/i.test(s)) return 'clicky'; if (/tactile/i.test(s)) return 'tactile'; if (s) return 'linear'; return flat ? 'scissor' : 'mushy';
}
export const WORD = { linear: 'smooth mechanical', tactile: 'tactile mechanical', clicky: 'loud and clicky', low: 'low, crisp mechanical', mushy: 'soft and mushy', scissor: 'soft laptop style' };
export function wave(kind, up, seed = 1, rate = 44100) {
  const K = KINDS[kind], s = up ? K.up : K.down, late = s.bump ? s.bump[0] : 0, n = Math.ceil((late + .24) * rate), o = new Float32Array(n); let r = seed * 7919 % 2147483647 || 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, at = Math.round(late * rate), soft = s.soft || .0004;
  for (const [f, d, a] of s.tones) { const w = 2 * Math.PI * f * (.97 + rnd() * .06) / rate, k = 1 / (d * (.9 + rnd() * .2) * rate), g = a * (.85 + rnd() * .3); for (let i = at; i < n; i++) { const t = i - at; o[i] += Math.sin(w * t) * Math.exp(-t * k) * Math.min(1, t / (soft * rate)) * g; } }
  { const [a, d, bright] = s.noise, k = 1 / (d * rate), c = .02 + bright * .82; let y = 0; for (let i = at; i < n; i++) { const t = i - at; y += c * (rnd() * 2 - 1 - y); o[i] += y * Math.exp(-t * k) * Math.min(1, t / (soft * rate)) * a / Math.sqrt(c); } }
  if (s.bump) { const [, a, f] = s.bump; for (let i = 0; i < n; i++) o[i] += (Math.sin(2 * Math.PI * f * i / rate) * .7 + (rnd() * 2 - 1) * .4) * Math.exp(-i / (.0016 * rate)) * a; }
  let top = 0; for (const v of o) top = Math.max(top, Math.abs(v)); const g = K.gain * (up ? .42 : 1) * .5 / top, fade = Math.round(.01 * rate); for (let i = 0; i < n; i++) o[i] *= g * Math.min(1, (n - 1 - i) / fade); return o;
}
export class Sound {
  constructor() { this.on = true; this.loud = .8; this.bank = {}; this.turn = 0; }
  // browsers only allow sound after a tap or a key press, so everything starts on the first one
  play(kind, { up = false, size = 1, pan = 0, soft = 1 } = {}) {
    if (!this.on) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try {
      const c = this.ctx ||= new A(); if (c.state === 'suspended') c.resume(); if (!this.out) { this.out = c.createGain(); const z = c.createDynamicsCompressor(); z.threshold.value = -14; this.out.connect(z).connect(c.destination); }
      const L = this.bank[kind + up] ||= [1, 2, 3, 4].map(q => { const w = wave(kind, up, q * 31 + (up ? 5 : 0), c.sampleRate), b = c.createBuffer(1, w.length, c.sampleRate); b.copyToChannel(w, 0); return b; });
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = L[this.turn++ % 4]; s.playbackRate.value = (1 - Math.min(.3, Math.log2(Math.max(1, size)) * .13)) * (.97 + Math.random() * .06); g.gain.value = soft * (.88 + Math.random() * .24) * (1 + Math.min(.25, (size - 1) * .06)); this.out.gain.value = this.loud * 1.3; let e = s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-.6, Math.min(.6, pan)); e = e.connect(p); } e.connect(this.out); s.start();
    } catch (e) { console.warn('sound', e); }
  }
}
