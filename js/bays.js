// Where drives go: how many the board and the case take, which slot or bay each one gets, and the path of its cables. Millimetres in the case's own frame (x rear to front, y glass to back, z up). No graphics in here, so it can be tested on its own.
export const drives = build => Object.keys(build).filter(k => /^ssd\d*$/.test(k) && build[k]).sort((a, b) => num(a) - num(b));
const num = k => +k.slice(3) || 1;
export const freeKey = build => { let n = 1; while (build[n > 1 ? 'ssd' + n : 'ssd']) n++; return n > 1 ? 'ssd' + n : 'ssd'; };
export const kindOf = k => k.replace(/^(ssd|fan)\d+$/, '$1');
// M.2 drives sit on the board. Everything else is a SATA drive in a bay of the case.
export const sata = p => p.kind === 'ssd' && !!p.fits.bay;
// what this list of drives needs: [M.2 slots, SATA ports, 3.5" bays, 2.5" bays]
export function needs(L) { const big = L.filter(p => p.fits.bay === 3.5).length, all = L.filter(sata).length; return [L.length - all, all, big, all - big]; }
// a case lists its bays as one or more layouts, each [3.5" drives, 2.5" drives]. null means the page of the case does not say. True when one of them holds this many.
export const holds = (bays, big, thin) => !bays || bays.some(([a, b]) => (a === null || big <= a) && (b === null || thin <= b));
// how the bays read in one line, such as 2 x 3.5" and 2 x 2.5"
export const bayText = bays => bays.map(([a, b]) => [a && `${a} x 3.5"`, b && `${b} x 2.5"`].filter(Boolean).join(' and ')).join(', or ');

// The bays of a case in 3D. box is { hi: front end of the power supply cover, psu, top, low } and sizes lists the drives in order. Gives [zone, x, y, z] for the plug end of each drive.
// cage: under the cover, label up, plugs to the back. shelf: flat on top of the cover. back: upright behind the board, in cases with two rooms.
// The big drives choose first, then the small ones take what is left. When every place is full a second drive goes on top of the first, like in a real drive cage.
// nest: places measured for one case, { big: [[x, y, z]..], thin: [[zone, x, y, z]..] }, for cases with a low, curved or sloped cover or with fans lying on it (scripts/drive_solve.js finds them).
export function mounts(box, sizes) {
  const { hi, psu, top = 480, low = 0, nest } = box, line = (n, f) => Array.from({ length: Math.max(0, n) }, (_, i) => f(i)), out = []; let big, thin;
  if (nest) { big = nest.big.map(m => ['cage', ...m]); thin = [...nest.thin]; }
  else if (psu) {
    const x = hi - 162, rows = Math.max(1, Math.floor((top - 18 - low - 30) / 110)), own = Math.max(1, Math.floor((top - 30 - psu - 92) / 80)), z = i => top - 72 - 110 * i; big = [0, 1, 2].flatMap(k => line(rows, i => ['back', x, 84 + 28 * k, z(i)])); const free = big.slice(sizes.filter(s => s === 3.5).length, rows).map(m => ['back', x + 40, 84, m[3]]);
    const small = k => line(own, i => ['back', x - 130, 84 + 9 * k, top - 56 - 80 * i]); thin = [...small(0), ...free, ...small(1), ...small(2), ...small(3), ...small(4)];
  } else {
    const shelf = Math.min(5, Math.floor((hi - 20) / 78)), at = (n, z) => ['shelf', hi - 48 - 78 * n, 12, z]; big = line(hi - 63 - 112 - 51 >= 190 ? 6 : 3, i => ['cage', hi - 63 - 112 * Math.floor(i / 3), 51, 98 - 33.5 * (i % 3)]); const n = sizes.filter(s => s === 3.5).length;
    // the first place on the shelf is right above the hard drives, so it is the last one used when there are any
    thin = [...line(shelf, i => at(n ? (i + 1) % shelf : i, 137)), ...big.slice(n), ...line(shelf, i => at(i, 146))];
  }
  sizes.forEach((s, i) => { if (s === 3.5) out[i] = big.shift(); }); sizes.forEach((s, i) => { if (s !== 3.5) out[i] = thin.shift(); }); return out;
}
const add = (a, d, k) => a.map((v, i) => v + d[i] * k);
// the way each zone faces: from the plugs to the far end, and the way the label looks
export const FACE = { cage: [[0, -1, 0], [0, 0, 1]], shelf: [[0, -1, 0], [0, 0, 1]], back: [[1, 0, 0], [0, 1, 0]] };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the plugs of a drive. jack is [middle of the data plug, middle of the power plug, height above the back] in mm, seen from the label with the plugs at the bottom
export function plugs([zone, ...o], jack) { const [far, up] = FACE[zone], wide = cross(far, up), at = x => add(add(o, wide, x), up, jack[2]), out = far.map(v => -v); return { data: at(jack[0]), power: at(jack[1]), out, wide, up }; }
// SATA port number i of a board, in the case: [middle of its opening, the way out of it, its wide side]
export function port(spots, i) { const s = spots.sata?.[i]; if (!s) return null; const [x, y, h, side] = s; return { at: [16 + x, 69.9 - h, 443 - y], out: side ? [1, 0, 0] : [0, -1, 0], wide: side ? [0, 0, 1] : [1, 0, 0], side: !!side }; }
// the data cable, from the end of the plug on the drive to the end of the plug on the board
export function dataPath(zone, d, b, i, floor) {
  const a = add(d.data, d.out, 13), e = add(b.at, b.out, 13), rise = b.side ? e[0] + 11 + i * 3.2 : 0, P = [d.data, a];
  if (zone === 'back') { const x = b.side ? rise : e[0]; P.push(add(a, d.out, 10), [(a[0] + x) / 2 - 8, 108 + i * 3, (a[2] * 2 + e[2]) / 3]); if (b.side) P.push([x + 5, 88, e[2] - 4], [x, 72, e[2]]); else P.push([x, 90, floor - 16], [x, 62, floor - 14], [x, e[1] - 9, e[2] - 10]); }
  else if (zone === 'cage') { P.push([a[0], a[1] + 7, a[2] + 5]); if (b.side) P.push([(a[0] + rise * 2) / 3, 69, 118 + i * 2], [rise, 64 - i * 2.4, 150], [rise, 60 - i * 2, (150 + e[2]) / 2]); else P.push([(a[0] + e[0]) / 2, 69, 126], [e[0] + (a[0] - e[0]) * .2, 56, Math.max(146, floor - 12)], [e[0], e[1] - 9, e[2] - 9]); }
  else { P.push([a[0], a[1] + 14, a[2] + 1]); if (b.side) P.push([(a[0] + rise * 2) / 3, 58 - i * 2, 152], [rise, 61 - i * 2, (165 + e[2]) / 2]); else P.push([(a[0] + e[0] * 2) / 3, 46, 146], [e[0], e[1] - 9, e[2] - 9]); }
  if (b.side) P.push([rise - 1, 69.9 - (69.9 - b.at[1]) , e[2] - 6]); P.push(e, b.at); return P;
}
// the power cable, from the drive to the power supply, or to the drive before it: one cable feeds a row of drives
export function powerPath(zone, d, from, psu) {
  const a = add(d.power, d.out, 9), P = [d.power, a];
  if (from) { const e = add(from.power, from.out, 9), m = add(a.map((v, i) => (v + e[i]) / 2), d.out, 13); P.push(add(a, d.out, 5), m, add(e, from.out, 5), e, add(e, from.out, -4)); return P; }
  if (zone === 'back') P.push(add(a, d.out, 9), [(a[0] + psu.x) / 2, 118, (a[2] + psu.z * 2) / 3], [psu.x + 22, 128, psu.z + 6], [psu.x - 3, 128, psu.z]);
  else if (zone === 'cage') P.push([a[0] - 3, 69, a[2] + 3], [a[0] - (a[0] - psu.x) * .55, 62, (a[2] + psu.z) / 2 + 6], [psu.x + 16, 38, psu.z], [psu.x - 3, 32, psu.z]);
  else P.push([a[0], a[1] + 14, a[2]], [a[0] - 4, 63, 137], [a[0] - 10, 68, 118], [Math.max(psu.x + 24, a[0] - 70), 58, 88], [psu.x + 14, 36, psu.z], [psu.x - 3, 32, psu.z]);
  return P;
}
