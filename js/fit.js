// Build rules: what is picked, what fits, what it costs. No graphics in here, so it can be tested on its own.
import { pick } from './offers.js';
import { drives, freeKey, sata, needs, holds, bayText } from './bays.js';
import { fanClash } from './fans.js';
export const STEPS = [['case', 'Case'], ['board', 'Motherboard'], ['cpu', 'Processor'], ['cooler', 'Cooler'], ['ram', 'Memory'], ['gpu', 'Graphics card'], ['ssd', 'Storage'], ['psu', 'Power supply']];
// not part of the PC itself, so the PC is complete without them
export const DESK = [['monitor', 'Monitor'], ['keyboard', 'Keyboard'], ['mouse', 'Mouse']];
// why a part cannot go into this build, or '' when it fits
export function clash(p, build, zone) {
  if (p.kind === 'fan') return fanClash(p, build.case, zone);
  const { case: c, board: b, cpu, gpu, ram, cooler, psu } = { ...build, [p.kind]: p };
  if (c && b && !c.fits.boards.includes(b.fits.form)) return p.kind === 'case' ? `Too small for your ${b.fits.form} board` : `${b.fits.form} board, too big for this case`;
  if (c && gpu?.fits.length && gpu.fits.length > c.fits.gpu) return `${gpu.fits.length} mm long, this case takes ${c.fits.gpu} mm`;
  if (b && cpu && cpu.fits.socket !== b.fits.socket) return p.kind === 'cpu' ? `Needs an ${cpu.fits.socket} board` : `Your processor needs ${cpu.fits.socket}`;
  const sock = b?.fits.socket || cpu?.fits.socket; if (cooler?.fits.sockets && sock && !cooler.fits.sockets.includes(sock)) return p.kind === 'cooler' ? `Its bracket does not fit ${sock}` : `Your cooler does not fit ${sock}`;
  if (b && ram && b.fits.mem && ram.fits.mem !== b.fits.mem) return p.kind === 'ram' ? `${ram.fits.mem}, this board takes ${b.fits.mem}` : `Your memory is ${ram.fits.mem}`;
  if (b?.fits.sticks && ram?.fits.sticks > b.fits.sticks) return p.kind === 'ram' ? `${ram.fits.sticks} sticks, this board has ${b.fits.sticks} slots` : `Only ${b.fits.sticks} memory slots, your kit has ${ram.fits.sticks} sticks`;
  if (b?.fits.most && ram && sticks(ram)[0] * sticks(ram)[1] > b.fits.most) return p.kind === 'ram' ? `${sticks(ram)[0] * sticks(ram)[1]} GB, this board takes ${b.fits.most} GB` : `Takes ${b.fits.most} GB, your memory is ${sticks(ram)[0] * sticks(ram)[1]} GB`;
  if (c && cooler?.fits.rad > 120 && c.fits.rad !== undefined && cooler.fits.rad > c.fits.rad) return c.fits.rad ? `${cooler.fits.rad} mm radiator, this roof takes ${c.fits.rad} mm` : `No room for a ${cooler.fits.rad} mm radiator in the roof`;
  if (c?.fits.cooler && cooler?.fits.height > c.fits.cooler) return `${cooler.fits.height} mm tall, this case takes ${c.fits.cooler} mm`;
  if (c?.fits.sfx && psu && !psu.fits.sfx) return p.kind === 'psu' ? 'This case needs a small SFX power supply' : 'Needs a small SFX power supply, yours is full size';
  if (c && psu?.fits.length && c.fits.psu && psu.fits.length > c.fits.psu) return `${psu.fits.length} mm long, this case takes ${c.fits.psu} mm`;
  if (psu && gpu?.fits.watts && psu.fits.watts < gpu.fits.watts) return p.kind === 'psu' ? `${psu.fits.watts} W, your card needs ${gpu.fits.watts} W` : `Needs a ${gpu.fits.watts} W power supply`;
  return storage(p, build);
}
// drives share the board's M.2 slots and SATA ports and the bays of the case. A drive that is not in the build yet counts as one more.
function storage(p, build) {
  const mine = p.kind === 'ssd', b = p.kind === 'board' ? p : build.board, c = p.kind === 'case' ? p : build.case, L = drives(build).map(k => build[k]); if (mine && !L.includes(p)) L.push(p); if (!L.length || !(mine || p === b || p === c)) return '';
  const [m2, wired, big, thin] = needs(L), s = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  if (!b && mine && (sata(p) ? wired : m2) > 1) return 'Choose a motherboard first to add more drives';
  if (b && m2 > b.fits.m2 && !(mine && sata(p)) && p !== c) return mine ? b.fits.m2 === 1 ? 'The only M.2 slot is taken' : `All ${b.fits.m2} M.2 slots are taken` : `Has ${s(b.fits.m2, 'M.2 slot')}, you picked ${m2} M.2 drives`;
  if (b && wired > b.fits.sata && (!mine || sata(p)) && p !== c) return mine ? `All ${b.fits.sata} SATA ports are taken` : `Has ${s(b.fits.sata, 'SATA port')}, you picked ${wired} SATA drives`;
  if (c && (!mine || sata(p)) && p !== b && !holds(c.fits.bays, big, thin)) { if (!mine) return `Holds ${bayText(c.fits.bays)}, too few for your drives`; const z = p.fits.bay === 3.5 ? 0 : 1; return c.fits.bays.every(l => l[z] === 0) ? `Your case has no ${p.fits.bay}" bay` : `No free ${p.fits.bay}" bay left in your case`; }
  return '';
}
// where a new drive goes: a free place, or the place of the last drive of the same kind when all are taken
export function place(p, build) {
  const one = { ...p }, why = clash(one, build); if (!why) return { key: freeKey(build) };
  for (const k of drives(build).reverse()) if (sata(build[k]) === sata(p)) { const rest = { ...build }; delete rest[k]; if (!clash(one, rest)) return { key: k, swap: build[k] }; } return { why };
}
// how many sticks a kit has, and how big each one is
export const sticks = p => ((p.tag || '').match(/(\d) x (\d+) GB/) || [0, 1, 0]).slice(1).map(Number);
// enough kits of one kind to fill n slots, or null when this kit cannot do it. The result works like any other part.
export function stack(p, n) {
  const [k, gb] = sticks(p), q = n / k; if (!gb || q % 1) return null; if (q === 1) return p; const sum = n * gb;
  return { ...p, id: `${p.id}~${n}`, base: p.id, name: p.name.replace(/\b\d+GB\b/, sum + 'GB'), tag: p.tag.replace(/\d x/, n + ' x'), kits: q, fits: { ...p.fits, sticks: n }, note: `${p.note ? p.note + ' ' : ''}You buy ${q} of the same ${k > 1 ? `${k} x ${gb} GB kit` : `${gb} GB stick`}.`, specs: [['Size', `${sum} GB, ${n} sticks of ${gb} GB`], ['You buy', `${q} ${k > 1 ? `kits of ${k} x ${gb} GB` : `single ${gb} GB sticks`}`], ...p.specs.filter(s => s[0] !== 'Size')], offers: p.offers.map(o => ({ ...o, price: o.price && o.price * q })) };
}
// every amount n sticks can make from these kits, smallest first: [total GB, GB in each stick]
export const amounts = (kits, n) => [...new Set(kits.filter(p => stack(p, n)).map(p => sticks(p)[1]))].sort((a, b) => a - b).map(gb => [n * gb, gb]);
export function total(build, mode) {
  let sum = 0, missing = 0; const stores = new Set();
  for (const p of Object.values(build)) { const { best } = pick(p.offers, mode); if (best) { sum += best.price; stores.add(best.store); } else missing++; }
  return { sum, missing, stores: [...stores] };
}
// a graphics card can wait when the processor has its own graphics
export const nextStep = build => STEPS.map(s => s[0]).find(k => !(k === 'ssd' ? drives(build).length : build[k]) && !(k === 'gpu' && build.cpu?.fits.gfx)) || null;
// The aisles of the shop. Every kind has a few big categories, and group(p) says which one a part is in, then its smaller group inside it.
export const AISLES = {
  case: [['Mid tower', 'The usual size'], ['Large mid tower', 'More room inside'], ['Full tower', 'The biggest'], ['Small tower', 'Takes less space']],
  board: [['X870E', 5], ['X870', 5], ['B850', 5], ['B840', 5], ['X670E', 5], ['X670', 5], ['B650E', 5], ['B650', 5], ['A620', 5], ['X570', 4], ['B550', 4], ['B450', 4], ['A520', 4], ['Z890', 1851], ['Q870', 1851], ['B860', 1851], ['H810', 1851], ['Z790', 1700], ['B760', 1700], ['Z690', 1700], ['B660', 1700], ['H610', 1700]].map(([c, s]) => [c, s < 9 ? `AMD AM${s}, DDR${s}` : `Intel LGA${s}`]),
  cpu: [['AMD Ryzen', 'Ryzen 3 to Ryzen 9'], ['Intel Core', 'Core i3 to Core Ultra 9']],
  cooler: [['Liquid coolers', 'Radiator and pump'], ['Air coolers', 'Heatsink and fan']],
  ram: [['DDR5', 'For newer motherboards'], ['DDR4', 'For older motherboards']],
  gpu: [['NVIDIA GeForce', 'RTX cards'], ['AMD Radeon', 'RX cards'], ['Intel Arc', 'Arc cards']],
  ssd: [['M.2 2280', 'The fastest. Plugs into the board'], ['M.2 2230', 'Short M.2 drives, 30 mm long'], ['2.5" drives', 'Slim SATA drives with a cable'], ['3.5" hard drives', 'The most space for the price']],
  psu: [['Up to 650 W', ''], ['700 to 850 W', ''], ['1000 to 1200 W', ''], ['1250 W and up', '']],
  fan: [['Coloured light, black', 'The colours move and change'], ['Coloured light, white', 'The colours move and change'], ['One colour or no light', 'Calm and simple']],
  monitor: ['Lenovo', 'ASUS', 'Dell', 'ViewSonic', 'MSI', 'Samsung', 'LG', 'AOC', 'HP', 'Dahua'].map(b => [b, '']),
  keyboard: ['Redragon', 'Keychron', 'Logitech', 'Razer', 'SteelSeries', 'Corsair', 'ASUS', 'MSI', 'MCHOSE', 'Marvo', 'Thermaltake', 'Lorgar', 'Alienware', 'Ducky', 'Glorious', 'HyperX', 'Cooler Master', 'AULA', 'Apple', 'HP', 'Pulsar', 'Turtle Beach', 'Promate'].map(b => [b, '']),
  mouse: ['Logitech', 'Redragon', 'Razer', 'SteelSeries', 'Corsair', 'Pulsar', 'ASUS', 'MSI', 'LAMZU', 'Scyrox', 'Keychron', 'Cooler Master', 'HyperX', 'HP', 'Marvo', 'Xiaomi', 'Turtle Beach', 'Gigabyte', 'Dell', 'AULA', 'Gamdias', 'Lorgar', 'Promate', 'DeepCool', 'Lenovo', 'Rapoo', 'Mad Catz', 'Roccat'].map(b => [b, ''])
};
// keyboards by size, from the smallest to the full one, and mice by length
export const KEYS = [['60%', 'Letters and numbers only'], ['65%', 'Adds arrow keys'], ['75%', 'Adds the F keys'], ['TKL (80%)', 'No number pad'], ['98%', 'Number pad, tightly packed'], ['Full size', 'Every key, with space around']];
export const MICE = [['Small', 'Under 113 mm long'], ['Medium', '113 to 123 mm long'], ['Large', '124 mm and longer']];
// the second way to sort monitors: by how many pictures they show each second
export const HERTZ = [['60 to 75 Hz', 'Work and films'], ['100 to 120 Hz', 'Smooth everyday use'], ['144 to 165 Hz', 'Good for gaming'], ['175 to 210 Hz', 'Fast gaming'], ['240 to 250 Hz', 'Competitive gaming'], ['280 Hz and up', 'The fastest']];
// motherboards by size, biggest first
export const FORMS = [['E-ATX', 'The biggest, for large cases'], ['ATX', 'The usual full size'], ['Micro-ATX', 'Shorter, fits small cases too'], ['Mini-ITX', 'The smallest']];
// drives by how much they hold
export const SPACE = [['500 GB or less', 'Windows and a few games'], ['1 TB', 'A small game library'], ['2 TB', 'A big game library'], ['4 to 8 TB', 'Games, videos and work'], ['10 TB and up', 'Huge collections and backups']];
export const chipset = p => p.name.match(/\b([ABHQXZ]\d{3})(E?)/)?.slice(1).join('');
const band = hz => HERTZ[[75, 120, 165, 210, 250, Infinity].findIndex(m => hz <= m)][0];
// what the switch above the list says, and the categories it shows
export const WAYS = { board: ['By size', FORMS], monitor: ['By Hz', HERTZ], keyboard: ['By size', KEYS], mouse: ['By size', MICE], ssd: ['By space', SPACE] };
export function group(p, alt) {
  const f = p.fits, t = p.tag || '', n = p.name;
  if (p.kind === 'fan') return [(p.specs || []).some(s => s[1] === 'Colour changing') ? `Coloured light, ${/white/i.test(n) ? 'white' : 'black'}` : 'One colour or no light', f.pack > 1 ? `Pack of ${f.pack}` : 'Single'];
  if (p.kind === 'monitor') return alt ? [band(f.hz), p.brand] : [p.brand, band(f.hz)];
  if (f.size && WAYS[p.kind]) return alt ? [f.size, p.brand] : [p.brand, f.size];
  if (p.kind === 'board') return alt ? [f.form, chipset(p)] : [chipset(p), f.form];
  if (p.kind === 'cpu') return p.brand === 'AMD' ? ['AMD Ryzen', /Ryzen [579]/.exec(n)?.[0] || 'Ryzen 3 and Athlon'] : ['Intel Core', /Core Ultra \d/.exec(n)?.[0] || /Core i[579]/.exec(n)?.[0] || 'Core i3 and basic'];
  if (p.kind === 'gpu') { const m = /\b(RTX|RX) (\d{4})(?: (Ti|XT|GRE)\b)?/.exec(n); return m?.[1] === 'RTX' ? ['NVIDIA GeForce', m[0]] : m ? ['AMD Radeon', m[2] < 9000 ? `RX ${m[2][0]}000 series` : m[0]] : ['Intel Arc', /Arc [AB]/.exec(n)?.[0] + ' series']; }
  if (p.kind === 'cooler') return f.rad ? ['Liquid coolers', `${f.rad} mm`] : ['Air coolers', f.height < 140 ? 'Small' : 'Tall'];
  if (p.kind === 'ram') { const m = t.match(/(\d) x (\d+) GB/), g = m ? m[1] * m[2] : +(t.match(/(\d+) GB/) || [])[1] || 0; return [f.mem, `${g} GB`]; }
  if (p.kind === 'ssd') { const [, a, u] = n.match(/(\d+(?:\.\d+)?) ?([TG]B)/) || [], g = a * (u === 'TB' ? 1000 : 1); const room = SPACE[[900, 1900, 3000, 9000, Infinity].findIndex(x => g < x)][0], size = f.bay ? f.bay === 3.5 ? '3.5" hard drives' : '2.5" drives' : `M.2 ${f.long}`; return alt ? [room, size] : [size, room]; }
  if (p.kind === 'psu') { const w = f.watts; return [w <= 650 ? 'Up to 650 W' : w <= 850 ? '700 to 850 W' : w <= 1200 ? '1000 to 1200 W' : '1250 W and up', /80 Plus (Bronze|Silver|Gold|Platinum|Titanium)/i.exec(t)?.[1] || 'Other ratings']; }
  const size = t.split(',')[0]; return [/^(Micro|Mini|Small)/.test(size) ? 'Small tower' : size, /pink|green|silver|camo/i.test(n) ? 'Other colours' : /white|snow|arctic|stealth ice/i.test(n) && !/black/i.test(n) || p.id === 'evetech-nova-tempered-glass' ? 'White' : 'Black'];     // names that give no colour were checked against their pictures
}
const watts = p => +((p?.specs || []).find(s => s[0] === 'Power')?.[1].match(/\d+/) || [])[0] || 0;
// plain advice about a build that fits but may surprise its owner
export function advice(build) {
  const { cpu, gpu, cooler, board } = build, out = [];
  if (cpu && !gpu) out.push(cpu.fits.gfx ? 'Your processor has its own graphics, so a graphics card is optional. You need one to play big games.' : 'Your processor has no graphics of its own. Without a graphics card your screen stays black.');
  if (cpu && cooler && watts(cpu) >= 120 && (cooler.fits.rad ? cooler.fits.rad < 240 : cooler.fits.height < 150)) out.push(`Your processor can use ${watts(cpu)} W. A bigger cooler would keep it cooler and quieter.`);
  if (gpu && cpu && /RTX 50[89]0/.test(gpu.tag) && +((cpu.specs || []).find(s => s[0] === 'Cores')?.[1].match(/\d+/) || [9])[0] < 6) out.push('This graphics card is much faster than your processor, so some of its speed goes unused.');
  const D = drives(build).map(k => build[k]); if (D.length && D.every(p => p.fits.hdd)) out.push('Your only storage is a hard drive. Add an SSD for Windows and your games, so they load much faster.');
  if (board && needs(D)[0] === board.fits.m2 && board.fits.m2 > 1 && needs(D)[1]) out.push('Every M.2 slot is in use. Some boards switch off a SATA port when that happens, so check the manual of yours.');
  return out;
}
// whole PCs to start from
export const READY = [
  ['First PC', 'gamdias-aura-gc2-elite-white msi-a520m-a-pro amd-ryzen-5-5500f gamdias-boreas-e1-410-mono-air-cooler klevv-bolt-x-16gb-3600mhz-ddr4 palit-geforce-rtx-3050-stormx-6gb kingspec-xg7000-1tb gamdias-helios-e1-750-750w'],
  ['Gaming PC', 'antec-c3-argb-black msi-mag-b850-tomahawk-max-wifi-ii amd-ryzen-7-7800x3d antec-omni-matrix-360-argb-black teamgroup-t-force-delta-rgb-32gb-6000 asus-prime-5070ti-oc wd-blue-sn5100-2tb cooler-master-elite-gold-1000'],
  ['Dream PC', 'asus-rog-hyperion-gr701-white asus-rog-crosshair-x870e-dark-hero amd-ryzen-9-9950x3d2-dual-edition antec-skeleton-matrix-360-argb-liquid-cooler-white klevv-cras-v-rgb-32gb-ddr5-7200-white asus-rog-astral-rtx-5090-oc-32gb western-digital-wd-blue-sn5100-4tb asus-rog-thor-1600w-titanium']
].map(([n, s]) => [n, s.split(' ')]);
