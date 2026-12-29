// Which stores to show, and which price wins. No graphics in here, so it can be tested on its own.
export const HOME = 'Evetech';
export function pick(offers, mode) {
  const shown = offers.filter(o => mode === 'all' || o.store === HOME);
  const list = [...shown].sort((a, b) => (b.ok - a.ok) || ((a.price ?? Infinity) - (b.price ?? Infinity)));
  const live = list.filter(o => o.ok && o.price > 0);
  const best = live[0] || null;
  return { list, best, saving: live.length > 1 ? live[1].price - best.price : 0 };
}
export const rand = n => 'R' + String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');

// shops that say on their own site that they take no orders for a while. The note goes away by itself on the day they open again.
const CLOSED = { 'PC International': '2027-01-07' };
export const away = (store, now = new Date()) => { const d = CLOSED[store]; return d && now < new Date(d + 'T00:00') ? `${store} is closed until ${new Date(d + 'T12:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''; };
