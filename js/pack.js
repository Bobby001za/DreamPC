// Opens a packed model (made by scripts/shrink.mjs) and gives back an ordinary glb. A file that is not packed comes back as it is.
const zag = v => (v >>> 1) ^ -(v & 1);
export function unpack(buf) {
  const d = new DataView(buf); if (d.getUint32(0, true) !== 0x31424350) return buf;       // 'PCB1'
  const n = d.getUint32(4, true), src = new Uint8Array(buf), head = JSON.parse(new TextDecoder().decode(src.subarray(8, 8 + n))), { gltf, parts } = head; let at = 8 + n, size = 0; for (const p of parts) { p.at = size; size += p.n * p.w * ({ f: 4, c: 1, s: 2, i: 4 })[p.as]; size += (4 - size % 4) % 4; }
  let text = new TextEncoder().encode(JSON.stringify(gltf)); const pad = (4 - text.length % 4) % 4, out = new ArrayBuffer(28 + text.length + pad + size), o = new DataView(out), start = 28 + text.length + pad, bytes = new Uint8Array(out); [0x46546C67, 2, out.byteLength, text.length + pad, 0x4E4F534A].forEach((v, i) => o.setUint32(i * 4, v, true)); bytes.fill(32, 20 + text.length, 20 + text.length + pad); bytes.set(text, 20); o.setUint32(start - 8, size, true); o.setUint32(start - 4, 0x004E4942, true);
  for (const p of parts) {
    const { n, w, k } = p, to = new ({ f: Float32Array, c: Uint8Array, s: Uint16Array, i: Uint32Array })[p.as](out, start + p.at, n * w), by = 1 / (p.by || 1);
    for (let c = 0; c < k; c++) { const planes = []; for (let b = 0; b < p.b; b++) { planes.push(at); at += n; } let v = 0; if (p.top) { let hi = 0; for (let i = 0; i < n; i++) { let u = 0; for (let b = 0; b < p.b; b++) u |= src[planes[b] + i] << 8 * b; to[i] = v = hi - (u >>> 0); if (v === hi) hi++; } } else for (let i = 0; i < n; i++) { let u = 0; for (let b = 0; b < p.b; b++) u |= src[planes[b] + i] << 8 * b; v += zag(u); to[i * w + c] = v * by; } }
    if (k < w) for (let i = 0; i < n; i++) to[i * w + 3] = 255;
  }
  return out;
}
