// The answers of the optional helper. Everything is worked out from the same prices, fit rules and FPS tests as the rest of the shop. No graphics in here, so it can be tested on its own.
import { STEPS, chipset, clash, sticks, advice, nextStep } from './fit.js';
import { pick } from './offers.js';
import { drives, sata } from './bays.js';
import { fps, bottleneck, chip, pace, SIZES, LEVELS } from './fps.js';
export const price = (p, mode) => pick(p.offers, mode).best?.price ?? Infinity;
const gb = p => { const [n, g] = sticks(p); return n * g; }, tb = p => { const m = p.name.match(/(\d+(?:\.\d+)?) ?(TB|GB)/); return m ? m[1] * (m[2] === 'TB' ? 1 : .001) : 0; }, mhz = p => +(/\b(\d{4,5})\b/.exec(p.name + ' ' + p.tag.replace(/DDR\d,?/, ''))?.[1] || 0), RATE = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Titanium'], rate = p => RATE.findIndex(r => p.tag.includes(r)), fansIn = p => +(/(\d+) fans?/.exec(p.tag)?.[1] || 0), watts = p => +(p.specs.find(s => s[0] === 'Power')?.[1].match(/\d+/)?.[0] || 0);
const sum = (b, mode) => Object.values(b).reduce((a, p) => a + price(p, mode), 0);
const speed = (b, r, low) => { const L = fps(b, r, low); return L ? Math.exp(L.reduce((a, g) => a + Math.log(g.fps), 0) / L.length) : 0; };
const fine = b => Object.values(b).every(p => !clash(p, b));      // the part itself, not a copy: a copied drive would count as one more
// a whole PC for a use and a budget: the processor and card that give the most FPS together, with everything else chosen to fit them
export function suggest({ use, budget, size = 0 }, parts, mode) {
  const L = {}; for (const [k] of STEPS) L[k] = parts.filter(p => p.kind === k && p.model && price(p, mode) < Infinity).sort((a, b) => price(a, mode) - price(b, mode));
  L.ssd = L.ssd.filter(p => !p.fits.hdd && !sata(p) && tb(p) >= .9); L.ram = L.ram.filter(p => gb(p) >= 16 && (sticks(p)[0] === 2 || budget < 18000)); L.psu = L.psu.filter(p => rate(p) >= 0); L.case = L.case.filter(p => fansIn(p) >= 2 && !p.fits.sfx);
  const first = (list, keep) => { const s = new Set(); return list.filter(p => { const n = keep(p); if (!n || s.has(n)) return false; s.add(n); return true; }); }, games = use !== 'work', cpus = first(L.cpu, p => pace(p) && p.name).filter(p => games || p.fits.gfx && !/X3D/.test(p.name)), gpus = games ? first(L.gpu, chip) : [null];
  let best = null; const memo = {};
  for (const cpu of cpus) for (const gpu of gpus) {
    const core = sum(gpu ? { cpu, gpu } : { cpu }, mode); if (core >= budget) continue; const b = gpu ? { cpu, gpu } : { cpu }, warm = watts(cpu) >= 95 || /(i[79]|Ultra [79])/.test(cpu.name), hot = watts(cpu) >= 165 || /(i[79]|Ultra [79]).*K/.test(cpu.name), key = [cpu.fits.socket, warm, hot, gpu?.id].join(); let rest = memo[key];
    if (rest === undefined) { rest = {}; for (const k of ['board', 'ram', 'case', 'cooler', 'ssd', 'psu']) { const all = { ...b, ...rest }, p = L[k].find(p => !clash({ ...p }, all) && !(k === 'cooler' && warm && (p.fits.rad ? p.fits.rad < 240 : p.fits.height < 150)) && !(hot && (k === 'cooler' && !(p.fits.rad >= 240) || k === 'board' && /^(H610|H810|A520|A620)$/.test(chipset(p))))); if (!p) { rest = null; break; } rest[k] = p; } memo[key] = rest; }
    if (!rest) continue; const all = { ...b, ...rest }, cost = sum(all, mode); if (cost > budget) continue; const v = games ? speed(all, size) : pace(cpu) / (1 + Math.max(0, price(cpu, mode) - budget * .3) / budget * 8); if (!best || v > best.v * 1.001 || v > best.v * .999 && cost < best.cost) best = { b: all, v, cost };
  }
  if (!best) return null; const b = best.b; if (!fine(b)) return null;
  // what is left goes into the things people notice: more memory, more space, a case with more fans
  const wish = [['ram', p => gb(p) >= 32], ['ssd', p => tb(p) >= 1.9], ['case', p => fansIn(p) >= 4]]; if (use === 'both') wish.push(['ram', p => gb(p) >= 64]);
  for (const [k, ok] of wish) { if (ok(b[k])) continue; const others = { ...b }; delete others[k]; const p = L[k].find(p => ok(p) && !clash({ ...p }, others)); if (p && sum({ ...b, [k]: p }, mode) <= budget) b[k] = p; }
  return { build: b, cost: sum(b, mode) };
}
// the changes that help most, best value first. `more` is what a change costs on top of the part picked now
export function upgrades(build, parts, mode, size = 0, low = false) {
  const out = [], { cpu, gpu, ram } = build, D = drives(build).map(k => build[k]), swap = (k, p, why, gain) => out.push({ k, p, why, gain, more: price(p, mode) - (build[k] ? price(build[k], mode) : 0) }), near = k => parts.filter(p => p.kind === k && p.model && price(p, mode) < Infinity && !clash({ ...p }, build));
  if (D.length && D.every(p => p.fits.hdd)) { const p = near('ssd').filter(p => !p.fits.hdd && tb(p) >= .9).sort((a, b) => price(a, mode) - price(b, mode))[0]; if (p) out.push({ k: 'ssd', p, why: 'You only have a hard drive. An SSD makes Windows and games load much faster.', more: price(p, mode), first: true }); }
  if (ram && gb(ram) < 16) { const p = near('ram').filter(p => gb(p) >= 16 && sticks(p)[0] === 2).sort((a, b) => price(a, mode) - price(b, mode))[0]; if (p) { swap('ram', p, `You have ${gb(ram)} GB of memory. Many new games want 16 GB.`); out.at(-1).first = true; } }
  const now = speed(build, size, low); if (now) for (const k of ['gpu', 'cpu']) {
    const have = price(build[k], mode), top = have < Infinity ? Math.max(have * .9, 6000) : 12000, seen = near(k).filter(p => k === 'gpu' ? chip(p) : pace(p)).map(p => ({ p, gain: speed({ ...build, [k]: p }, size, low) / now - 1, more: price(p, mode) - (have < Infinity ? have : 0) })).filter(x => x.gain >= .08 && x.more <= top).sort((a, b) => b.gain / Math.max(400, b.more) - a.gain / Math.max(400, a.more))[0];
    if (seen) out.push({ k, p: seen.p, gain: seen.gain, more: seen.more, why: '' });
  }
  return out.sort((a, b) => !!b.first - !!a.first || b.gain / Math.max(400, b.more) - a.gain / Math.max(400, a.more));
}
// parts that do the same job for less
export function savings(build, parts, mode) {
  const out = [], same = { gpu: (a, b) => chip(a) && chip(a) === chip(b), cpu: (a, b) => pace(a) >= pace(b) && pace(b) && (a.fits.gfx || !b.fits.gfx), ram: (a, b) => gb(a) === gb(b) && gb(b) && sticks(a)[0] === sticks(b)[0] && mhz(a) >= mhz(b) && mhz(b), psu: (a, b) => a.fits.watts >= b.fits.watts && rate(a) >= rate(b) && rate(b) >= 0 };
  for (const [k, ok] of Object.entries(same)) { const now = build[k]; if (!now) continue; const have = price(now, mode); if (have === Infinity) continue; const p = parts.filter(p => p.kind === k && p.model && p.id !== now.id && ok(p, now) && price(p, mode) <= have - 100 && !clash({ ...p }, build)).sort((a, b) => price(a, mode) - price(b, mode))[0]; if (p) out.push({ k, p, save: have - price(p, mode) }); }
  return out.sort((a, b) => b.save - a.save);
}
// where a game reaches the FPS someone wants: the biggest screen size first, high settings before medium and low
export function reach(build, game, want) {
  const all = [2, 1, 0].flatMap(size => LEVELS.map(low => { const g = fps(build, size, low)?.find(g => g.name === game); return g && { size, low, fps: g.fps, low1: g.low1, set: g.set, note: g.note }; })).filter(Boolean); if (!all.length) return null;
  const high = all.find(x => !x.low && x.fps >= want), lows = all.filter(x => x.low && x.fps >= want)[0]; return { high, low: lows && (!high || lows.size > high.size) ? lows : null, most: [...all].sort((a, b) => b.fps - a.fps)[0] };
}
// a screen this PC can keep up with
export function screens(build, parts, mode) {
  const mid = r => { const L = fps(build, r)?.map(g => g.fps).sort((a, b) => a - b); return L ? L[L.length >> 1] : 0; }; if (!mid(0)) return null; const size = mid(2) >= 75 ? 2 : mid(1) >= 75 ? 1 : 0, f = mid(size), hz = f >= 144 ? 144 : f >= 100 ? 100 : 60, kind = [/^Full HD$/, /^QHD$/, /^4K$/][size];
  const L = parts.filter(p => p.kind === 'monitor' && p.model && price(p, mode) < Infinity && kind.test(p.tag.split(', ')[1]) && p.fits.hz >= hz).sort((a, b) => price(a, mode) - price(b, mode)).slice(0, 3); return { size: SIZES[size], fps: f, hz, list: L };
}
// problems first, then things worth knowing
export function check(build) { const D = Object.values(build), bad = [...new Set(D.map(p => clash(p, build)).filter(Boolean))]; return { bad, tips: advice(build), next: nextStep(build) }; }
export { bottleneck };
