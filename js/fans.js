// Fans for cases that are sold without them. No graphics in here, so it can be tested on its own.
// A build keeps the side, front or floor fans under 'fan' and the back fan under 'fan2'.
export const SPOTS = ['fan', 'fan2'], WHERE = { side: 'side', front: 'front', floor: 'floor' };
export const bare = c => !!c?.fits.fans;
export const spot = (c, k) => { const f = c?.fits.fans; return !f ? null : k === 'fan2' ? { at: f.rear, mm: f.rearmm || [120], side: 'back' } : f.main ? { at: f.main, mm: f.mm, side: f.side } : null; };
export const spots = c => SPOTS.filter(k => spot(c, k));
export const title = (c, k, one) => { const s = spot(c, k)?.side || (k === 'fan2' ? 'back' : 'side'); return s[0].toUpperCase() + s.slice(1) + (k === 'fan2' || one ? ' fan' : ' fans'); };
export function fanClash(p, c, k = 'fan') { if (!c) return 'Choose a case first'; const s = spot(c, k); if (!bare(c)) return 'Your case already comes with fans'; if (!s) return 'This case has no such place'; return s.mm.includes(p.fits.mm) ? '' : `${p.fits.mm} mm, this place takes ${s.mm.join(' or ')} mm`; }
// how many packs fill every place, and a part that stands for n of those packs
export const most = (p, s) => Math.ceil(s.at.length / p.fits.pack);
export function packs(p, n) { if (!(n >= 1 && n <= 3)) return null; const b = p.base ? { ...p, ...p.one } : p; return { ...b, base: b.id, one: { id: b.id, base: undefined, offers: b.offers, packs: 1 }, id: `${b.id}~${n}`, packs: n, offers: b.offers.map(o => ({ ...o, price: o.price && o.price * n })) }; }
export const count = p => p.packs * p.fits.pack;
// which places get a fan: the middle one first, then the ones beside it
export const used = (p, s) => { const m = (s.at.length - 1) / 2; return [...s.at].map((a, i) => [Math.abs(i - m), a]).sort((a, b) => a[0] - b[0] || b[1] - a[1]).slice(0, count(p)).map(x => x[1]).sort((a, b) => a - b); };
export function boxes(p, s) { const n = count(p), left = n - s.at.length, box = p.fits.pack > 1 ? `${p.packs} ${p.packs > 1 ? 'packs' : 'pack'} of ${p.fits.pack}` : `${p.packs} single ${p.packs > 1 ? 'fans' : 'fan'}`; return `You buy ${box}. ${left > 0 ? `${left} ${left > 1 ? 'fans are' : 'fan is'} left over as a spare.` : left < 0 ? `${-left} ${left < -1 ? 'places stay' : 'place stays'} empty.` : s.at.length > 1 ? 'That fills every place.' : 'That fills the place.'}`; }
