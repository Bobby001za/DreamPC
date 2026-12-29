// Estimated FPS for a processor and graphics card. No graphics in here, so it can be tested on its own.
// Every number below was read from a published test. FPS nobody tested is worked out from the closest tested card of the same maker.
// Speed of each card over 11 games at ultra settings, [1080p, 1440p, 4K]. Tom's Hardware GPU hierarchy, read 29 December 2026.
// RTX 3050 6 GB, RX 6500 XT and RX 6800 are placed with TechSpot's side by side tests. Arc A380 is a rough placing.
const SPEED = {
  'RTX 5090': [203.8, 167.3, 110.8], 'RTX 5080': [166.9, 128.3, 77.4], 'RTX 5070 Ti': [155.4, 116.8, 68.6], 'RTX 5070': [132.6, 96.4, 54.3], 'RTX 5060 Ti 16': [105.2, 73.4, 40.2], 'RTX 5060 Ti 8': [100.4, 68.6, 28.1], 'RTX 5060': [88.5, 59.8, 21.8], 'RTX 5050': [69.3, 45.2, 17], 'RTX 3050 8': [44.6, 29.8, 12.6], 'RTX 3050': [35.7, 23.2, 8.8],
  'RX 9070 XT': [156.6, 116.5, 65.8], 'RX 9070': [140.9, 104, 57.7], 'RX 9070 GRE': [120.6, 86.6, 46.3], 'RX 9060 XT': [98.3, 67.3, 35.2], 'RX 6800': [101, 72, 38.5], 'RX 6750 XT': [83.2, 57.6, 29.6], 'RX 6700 XT': [79.2, 54.3, 28], 'RX 7600': [69.9, 45.4, 18.4], 'RX 6650 XT': [64.3, 38, 19], 'RX 6500 XT': [25, 15, 6],
  'Arc B580': [71.5, 50.7, 27.6], 'Arc A380': [22, 14, 7]
};
// Gaming speed of each processor, best = 100. Tom's Hardware CPU hierarchy. AM4 and 12th gen come from its older table, brought to the same scale.
const CPU = {
  'Ryzen 7 9850X3D': 100, 'Ryzen 7 9800X3D': 97, 'Ryzen 9 9950X3D': 95.7, 'Ryzen 9 9900X3D': 86.9, 'Ryzen 7 7800X3D': 85.6, 'Core i9-14900K': 78.2, 'Core Ultra 7 270K Plus': 77.5, 'Ryzen 9 9950X': 76.9, 'Core i9-13900K': 76.8, 'Core i7-14700K': 76.4, 'Ryzen 9 9900X': 73.9, 'Core Ultra 5 250K Plus': 73.3, 'Core i5-14600K': 72.8, 'Ryzen 5 9600X': 72.6, 'Core Ultra 9 285K': 71.8, 'Core Ultra 7 265K': 70.3, 'Ryzen 9 7900X': 69.2, 'Core Ultra 5 245K': 67.1, 'Core i7-12700K': 65.8, 'Core Ultra 5 225': 62.5, 'Core i5-12600K': 60.8, 'Core i5-14400': 58,
  'Ryzen 7 5800X3D': 75.5, 'Ryzen 7 7700': 69, 'Ryzen 9 7900': 67.8, 'Ryzen 5 7600': 63.8, 'Ryzen 7 5800X': 56.7, 'Ryzen 7 5700X': 55.6, 'Core i5-12400': 53.3, 'Ryzen 7 5700G': 46.7,
  // not in either table: placed next to the closest tested chip
  'Ryzen 9 9950X3D2 Dual Edition': 95.5, 'Ryzen 7 9700X': 74, 'Ryzen 9 PRO 9945': 72, 'Ryzen 7 PRO 9745': 72, 'Ryzen 5 9600': 71, 'Ryzen 5 PRO 9645': 70, 'Ryzen 5 7500X3D': 78, 'Ryzen 5 7400': 61, 'Ryzen 7 8700G': 58, 'Ryzen 7 8700F': 58, 'Ryzen 5 8600G': 55, 'Ryzen 5 8400F': 55, 'Ryzen 5 8500G': 52, 'Ryzen 9 5900XT': 57, 'Ryzen 5 5600XT': 54.5, 'Ryzen 5 5600': 53, 'Ryzen 5 5500': 45, 'Ryzen 5 5500F': 45, 'Ryzen 5 4500': 36, 'Ryzen 3 4100': 33, 'Ryzen 3 PRO 4350G': 33, 'Ryzen 3 3200G': 27, 'Athlon 3000G': 18,
  'Core Ultra 5 250KF': 73.3, 'Core Ultra 9 285': 70, 'Core Ultra 7 265': 68.5, 'Core i9-14900KS': 79, 'Core i9-14900F': 76, 'Core i7-14700': 74, 'Core i9-12900KS': 68, 'Core i9-12900K': 67, 'Core i7-12700': 63, 'Core i3-14100': 50, 'Core i3-12100': 48, 'Pentium Gold G7400': 28, 'Celeron G6900': 22
};
// mid = the same for medium settings, low = for low settings. A game without one has no trustworthy test at those settings, and the page says so.
// gain = how many times faster than the high settings a card ran at medium, 1080p, 9800X3D. Only cards that were not held back by the processor.
// Medium for Call of Duty (Black Ops 6), Forza and Cyberpunk: Notebookcheck's tests, read 29 December 2026.
// cpu = the FPS a Ryzen 7 9800X3D can feed in that game, the chip used in nearly all of these tests. top = the limit built into the game. at = tested FPS, [1080p, 1440p, 4K].
export const GAMES = [
  { name: 'Fortnite', set: 'High', cpu: 220, at: { 'RTX 5090': [, 141], 'RTX 5080': [, 116], 'RTX 5070 Ti': [, 108], 'RTX 5070': [, 94.1], 'RTX 5060 Ti 16': [, 75.8], 'RTX 5060 Ti 8': [, 72.8], 'RTX 5060': [, 65.5], 'RTX 5050': [, 51.9], 'RX 9070 XT': [, 120], 'RX 9070': [, 109], 'RX 9070 GRE': [, 92.6], 'RX 9060 XT': [, 72.3] },
    low: { set: 'Performance mode', cpu: 800, rough: 'Few cards tested', at: { 'RTX 5070 Ti': [, 733, 638], 'RX 9070 XT': [, 728, 528] } } },
  { name: 'Call of Duty: Warzone', set: 'Extreme', cpu: 300, rough: 'Based on Black Ops 6', at: { 'RTX 5060 Ti 16': [89], 'RTX 5060 Ti 8': [89], 'RTX 5060': [75], 'RTX 5050': [60], 'RTX 3050 8': [41], 'RX 9060 XT': [120], 'RX 7600': [81], 'RX 6700 XT': [78], 'RX 6650 XT': [65], 'Arc B580': [67] },
    mid: { set: 'Balanced', cpu: 330, rough: 'Based on Black Ops 6', gain: { 'RTX 5060': 162 / 107, 'RTX 5060 Ti 16': 162 / 105, 'RX 9060 XT': 205 / 137 } },
    low: { set: 'Basic', cpu: 330, rough: 'Based on Black Ops 7', at: { 'RTX 5070 Ti': [, 252, 158], 'RX 9070 XT': [, 306, 257] } } },
  { name: 'Apex Legends', set: 'Maximum', cpu: 480, top: 300, rough: 'Few cards tested', at: { 'RTX 5070 Ti': [, , 233], 'RX 9070 XT': [, , 211] },
    mid: { set: 'Medium to low', cpu: 480, rough: 'Few cards tested', at: { 'RTX 5070 Ti': [, , 264], 'RX 9070 XT': [, , 240] } } },
  { name: 'Marvel Rivals', set: 'Ultra', cpu: 180, at: { 'RTX 5070 Ti': [, 84, 48], 'RTX 5060 Ti 16': [77], 'RTX 5060 Ti 8': [72], 'RTX 5060': [69], 'RTX 5050': [50], 'RTX 3050 8': [32], 'RX 9070 XT': [, 84, 48], 'RX 9060 XT': [70], 'RX 6700 XT': [53], 'RX 7600': [40], 'RX 6650 XT': [34], 'Arc B580': [50] },
    mid: { set: 'Medium', cpu: 205, at: { 'RTX 5070 Ti': [, 126, 70], 'RTX 5070': [160], 'RTX 5060': [107], 'RX 9070 XT': [, 130, 68] } } },
  { name: 'Overwatch', set: 'Epic', cpu: 620, top: 600, rough: 'Few cards tested', at: { 'RTX 5070 Ti': [, 300, 169], 'RX 9070 XT': [, 258, 137] },
    mid: { set: 'Medium', cpu: 620, rough: 'Few cards tested', at: { 'RTX 5070 Ti': [, 569, 303], 'RX 9070 XT': [, 581, 291] } } },
  { name: 'Counter-Strike 2', set: 'High', cpu: 750, at: { 'RTX 5090': [, 623], 'RTX 5080': [, 470], 'RTX 5070 Ti': [, 429], 'RTX 5070': [, 356], 'RTX 5060 Ti 16': [, 255], 'RTX 5060 Ti 8': [, 255], 'RTX 5060': [, 227], 'RTX 5050': [, 174], 'RX 9070 XT': [, 434], 'RX 9070': [, 405], 'RX 9070 GRE': [, 308], 'RX 9060 XT': [, 239] },
    mid: { set: 'Medium', cpu: 800, at: { 'RTX 5070 Ti': [, 637, 366], 'RTX 3050 8': [210], 'RTX 3050': [178], 'RX 9070 XT': [, 728, 455], 'RX 7600': [308], 'RX 6500 XT': [175] } } },
  { name: 'Minecraft', set: 'Java with shaders', cpu: 350, rough: 'One card tested', at: { 'RTX 5060': [111] },
    low: { set: 'Java, no shaders', cpu: 850, rough: 'One card tested', at: { 'RTX 5060': [760] } } },
  { name: 'GTA V Enhanced', set: 'Very High', cpu: 230, top: 160, rough: 'Few cards tested', at: { 'RTX 5070 Ti': [, , 139], 'RX 9070 XT': [, , 121] } },
  { name: 'Forza Horizon 6', set: 'Extreme', cpu: 215, at: { 'RTX 5090': [204, 187, 151], 'RTX 5080': [172, 142, 108], 'RTX 5070 Ti': [163, 132, 99], 'RTX 5070': [139, 112, 81], 'RTX 5060 Ti 16': [108, 85, 61], 'RTX 5060 Ti 8': [83, 63, 45], 'RTX 5060': [74, 57, 37], 'RTX 5050': [50, 39, 26], 'RTX 3050 8': [39, 30, 22], 'RX 9070 XT': [136, 117, 90], 'RX 9070': [132, 112, 85], 'RX 9060 XT': [95, 77, 55], 'RX 6800': [76, 63, 46], 'RX 6750 XT': [71, 57, 41], 'RX 7600': [47, 36, 28], 'RX 6650 XT': [44, 33, 24], 'Arc B580': [83, 67, 49] },
    mid: { set: 'Medium', cpu: 264, at: { 'RTX 5090': [264], 'RTX 5080': [264], 'RTX 5070 Ti': [250], 'RTX 5060 Ti 16': [170.5], 'RTX 5060': [145], 'RX 9070 XT': [210], 'RX 9070': [202], 'RX 9060 XT': [159], 'Arc B580': [132] } },
    low: { set: 'Low', cpu: 340, at: { 'RTX 5070 Ti': [, 255], 'RX 9070 XT': [, 226] } } },
  { name: 'Cyberpunk 2077', set: 'Ultra', cpu: 150, at: { 'RTX 5090': [157, 135, 61.5], 'RTX 5080': [143, 93.5, 42.6], 'RTX 5070 Ti': [126, 80.9, 35], 'RTX 5070': [119, 69.3, 31], 'RTX 5060 Ti 16': [86.5, 51.1, 22.5], 'RTX 5060 Ti 8': [86.7, 50.1, 20.8], 'RTX 5060': [70.7, 42.1, 17.2], 'RTX 5050': [59.2, 32.1, 12.6], 'RX 9070 XT': [128, 81.8, 37.2], 'RX 9070': [116, 73.5, 32], 'RX 9070 GRE': [100, 62.6, 26.8], 'RX 9060 XT': [79.2, 47.2, 20], 'Arc B580': [84.1, 56.5, 27.3] },
    mid: { set: 'Medium', cpu: 220, gain: { 'RTX 5060': 149 / 111, 'RTX 5060 Ti 16': 159 / 114, 'RX 9060 XT': 164 / 117, 'RX 9070': 237 / 155 } },
    low: { set: 'Low', cpu: 220, at: { 'RTX 3050 8': [76], 'RTX 3050': [58], 'RX 7600': [117], 'RX 6500 XT': [43] } } }
];
// 1% low as a share of the average FPS, [high settings, low settings]. Averages of the RTX 5070 Ti and RX 9070 XT in TechSpot's test of the two (review 3130), read 29 December 2026.
// Warzone uses Black Ops 7. Cyberpunk at low settings uses the high settings share. No trustworthy test was found for Minecraft.
const DIP = { 'Fortnite': [.86, .565], 'Call of Duty: Warzone': [.76, .775], 'Apex Legends': [.86, .88], 'Marvel Rivals': [.83, .83], 'Overwatch': [.855, .81], 'Counter-Strike 2': [.45, .51], 'GTA V Enhanced': [.88, .88], 'Forza Horizon 6': [.85, .855], 'Cyberpunk 2077': [.8, .8] };
// in these the second share was measured at medium
const TESTED = ['Marvel Rivals', 'Overwatch', 'Counter-Strike 2', 'Apex Legends'];
// when the processor is the limit the dips are deeper: 7% in Marvel Rivals and 8% in Cyberpunk over nine processors (TechSpot review 3109). Counter-Strike 2 showed no such drop.
const DEEP = .925;
// which test a game uses at each setting: false = high, 'mid' = medium, true = low. Without its own test it uses the next one up
export const LEVELS = [false, 'mid', true], word = low => low === true ? 'low' : low ? 'medium' : 'high';
const level = (g, low) => low === true ? g.low || g.mid || g : low ? g.mid || g : g;
export const SIZES = ['1080p', '1440p', '4K'];
export function chip(p) {
  const n = /\b(?:RTX|RX) \d{4}(?: (?:Ti|XT|GRE)\b)?|Arc [AB]\d+/.exec(p.name)?.[0]; if (n !== 'RTX 5060 Ti') return SPEED[n] ? n : null;
  return `${n} ${/^16/.test((p.specs.find(s => s[0] === 'Memory') || [])[1]) ? 16 : 8}`;
}
export const pace = p => CPU[p.name] ?? CPU[p.name.replace(/F$/, '')] ?? null;
// what the card alone can do, before the processor or the game holds it back
function card(g, c, r) {
  const own = g.at[c], ratio = (a, b, i, j) => SPEED[a][i] / SPEED[b][j];
  if (own?.[r]) return own[r];
  if (own) return own[near(own, r)] * ratio(c, c, r, near(own, r));
  const from = like(g.at, c); return card(g, from, r) * ratio(c, from, r, r);
}
// the same at medium or low settings: how much the closest tested card gained from them, applied to this card's own high settings FPS
function cardLow(g, m, c, r) {
  if (m.gain) return card(g, c, r) * m.gain[like(m.gain, c)];
  const own = m.at[c]; if (own?.[r]) return own[r];
  if (own) { const n = near(own, r); return own[n] * card(g, c, r) / card(g, c, n); }
  const from = like(m.at, c); return cardLow(g, m, from, r) * card(g, c, r) / card(g, from, r);
}
const near = (own, r) => [0, 1, 2].filter(i => own[i]).sort((a, b) => Math.abs(a - r) - Math.abs(b - r))[0];
function like(at, c) { const L = Object.keys(at), same = L.filter(k => k.split(' ')[0] === c.split(' ')[0]), gap = k => Math.abs(Math.log(SPEED[k][0] / SPEED[c][0])); return (same.length ? same : L).sort((a, b) => gap(a) - gap(b))[0]; }
// two limits at once: close to the lower one, and a little under it when they are near each other
const both = (a, b) => (a ** -8 + b ** -8) ** (-1 / 8);
function run(g, c, speed, r, low) { return limits(g, c, speed, r, low).fps; }
// the FPS, and what the card and the processor could each reach on their own
function limits(g, c, speed, r, low) {
  const m = level(g, low), cpu = m.cpu * speed / 97; let best = 0, gpu = 0;
  for (let i = 2; i >= r; i--) {
    const raw = m === g ? card(g, c, i) : cardLow(g, m, c, i), feed = both(raw, cpu); gpu = Math.max(gpu, raw);
    // a tested number already holds what the test's own processor could do, a worked out one does not
    best = Math.max(best, m.at?.[c]?.[i] ? raw * Math.min(1, feed / both(raw, m.cpu)) : feed);
  }
  const by = g.top && Math.min(gpu, cpu) >= g.top ? 'game' : cpu < gpu * .9 ? 'cpu' : gpu < cpu * .9 ? 'gpu' : 'both';
  const own = { fps: Math.min(best, g.top || Infinity), gpu, cpu, by }, up = m === g ? null : limits(g, c, speed, r, m === g.low && g.mid ? 'mid' : false);
  return up && up.fps > own.fps ? up : own;      // two testers can disagree a little: lower settings never show fewer FPS than higher ones
}
export const neat = n => n < 60 ? Math.round(n) : Math.round(n / 5) * 5;
const why = (g, low) => { const m = level(g, low); return low && !(low === true ? g.low : g.mid) ? `No ${word(low)} test found, so this is ${m.set}` : m.rough ? `${m.rough}, so a rough guess` : ''; };
// every game at one screen size (0, 1 or 2), at high, medium or low settings, or null when a part is missing
export function fps(build, r, low = false) {
  const c = build.gpu && chip(build.gpu), s = build.cpu && pace(build.cpu); if (!c || !s) return null;
  return GAMES.map(g => ({ name: g.name, set: level(g, low).set, note: why(g, low), ...round(g, limits(g, c, s, r, low), low) }));
}
function round(g, l, low) { const d = DIP[g.name]?.[TESTED.includes(g.name) ? +!!low : +(low === true && !!g.low)], tight = g.name === 'Counter-Strike 2' ? 0 : Math.min(1, Math.max(0, (l.gpu / l.cpu - .8) / .4)), f = neat(l.fps); return { fps: f, low1: d ? Math.min(f, neat(l.fps * d * (1 - (1 - DEEP) * tight))) : null, by: l.by }; }
// which part sets the limit at one screen size: how many games each part limits, and how much of the card or the processor is left over
export function bottleneck(build, r, low = false) {
  const c = build.gpu && chip(build.gpu), s = build.cpu && pace(build.cpu); if (!c || !s) return null;
  const L = GAMES.map(g => limits(g, c, s, r, low)), n = { gpu: 0, cpu: 0, both: 0, game: 0 }; for (const l of L) n[l.by]++;
  const mean = f => L.reduce((a, l) => a + f(l), 0) / L.length, idle = mean(l => Math.max(0, 1 - l.cpu / l.gpu)), spare = mean(l => Math.max(0, 1 - l.gpu / l.cpu));
  return { ...n, idle, spare, part: n.cpu > n.gpu && n.cpu >= n.both ? 'cpu' : n.gpu > n.cpu && n.gpu >= n.both ? 'gpu' : 'both' };
}
// how much of the card's speed the processor leaves unused at 1080p, 0 to 1
export function held(build, low = false) {
  const c = build.gpu && chip(build.gpu), s = build.cpu && pace(build.cpu); if (!c || !s) return 0;
  return Math.max(0, 1 - GAMES.reduce((a, g) => a + run(g, c, s, 0, low) / run(g, c, 97, 0, low), 0) / GAMES.length);
}
