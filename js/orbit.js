// Turn, zoom and glide around a point. Mouse, touch, pinch and arrow keys.
export class Orbit {
  constructor(el, o) { Object.assign(this, { yaw: 0, pitch: .2, dist: .7, min: .2, max: 1.3, pmin: -.1, pmax: 1.3 }, o); this.to = { yaw: this.yaw, pitch: this.pitch, dist: this.dist, x: o.x, y: o.y, z: o.z }; this.p = new Map(); this.touched = false;
    el.addEventListener('pointerdown', e => { if (this.hold?.(e)) return; el.setPointerCapture(e.pointerId); this.p.set(e.pointerId, [e.clientX, e.clientY]); this.touched = true; });
    el.addEventListener('pointermove', e => { const a = this.p.get(e.pointerId); if (!a) return; const two = this.p.size === 2, gap = () => { const [m, n] = [...this.p.values()]; return Math.hypot(m[0] - n[0], m[1] - n[1]); }, g0 = two && gap();
      if (!two) { this.to.yaw -= (e.clientX - a[0]) * .006; this.to.pitch += (e.clientY - a[1]) * .005; } this.p.set(e.pointerId, [e.clientX, e.clientY]); if (two) this.to.dist *= g0 / Math.max(gap(), 1); this.clamp(); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => this.p.delete(e.pointerId));
    el.addEventListener('wheel', e => { e.preventDefault(); if (this.roll?.(e)) return; this.touched = true; const was = this.to.dist; this.to.dist *= Math.exp(e.deltaY * .001); this.clamp(); const p = this.aim && this.to.dist < was && this.aim(e.clientX, e.clientY); if (p) { const k = 1 - this.to.dist / was; this.to.x += (p.x - this.to.x) * k; this.to.z += (p.z - this.to.z) * k; } }, { passive: false });
    el.addEventListener('keydown', e => { if (this.type?.(e)) return; const k = { ArrowLeft: ['yaw', -.15], ArrowRight: ['yaw', .15], ArrowUp: ['pitch', .1], ArrowDown: ['pitch', -.1], '+': ['dist', -.06], '=': ['dist', -.06], '-': ['dist', .06] }[e.key]; if (!k) return; e.preventDefault(); this.touched = true; this.to[k[0]] += k[1]; this.clamp(); });
  }
  clamp() { const t = this.to; t.pitch = Math.min(this.pmax, Math.max(this.pmin, t.pitch)); t.dist = Math.min(this.max, Math.max(this.min, t.dist)); }
  go(v) { const t = this.to; if (v.yaw !== undefined) { const d = v.yaw - t.yaw; v = { ...v, yaw: t.yaw + Math.atan2(Math.sin(d), Math.cos(d)) }; } Object.assign(t, v); this.clamp(); }
  step(dt, cam) { const k = 1 - Math.exp(-dt * 7); for (const n of ['yaw', 'pitch', 'dist', 'x', 'y', 'z']) this[n] += (this.to[n] - this[n]) * k; const c = Math.cos(this.pitch);
    cam.position.set(this.x + Math.sin(this.yaw) * c * this.dist, this.y + Math.sin(this.pitch) * this.dist, this.z + Math.cos(this.yaw) * c * this.dist); cam.position.y = Math.max(.03, cam.position.y); cam.lookAt(this.x, this.y, this.z); }
}
