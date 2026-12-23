// เปลี่ยนคีย์โดยไม่เปลี่ยนความเร็ว: อ่านเสียงเร็วหรือช้าลง แล้วกระโดดกลับเป็นระยะ
// ตรงจุดที่รูปคลื่นเข้ากันที่สุด จึงแทบไม่ได้ยินรอยต่อ
const SIZE = 16384, MASK = SIZE - 1;

export class PitchShifter {
  constructor(rate) {
    this.buf = [new Float32Array(SIZE), new Float32Array(SIZE)];
    this.fade = Math.round(rate * 0.014); this.jump = Math.round(rate * 0.04); this.seek = Math.round(rate * 0.013);
    this.w = SIZE; this.p = 0; this.old = 0; this.left = 0; this.set(0);
  }
  set(semitones) {
    this.r = 2 ** (semitones / 12);
    this.lo = Math.ceil(this.fade * Math.max(1, this.r)) + 8; this.hi = this.lo + this.jump + this.seek;
    if (!this.p) this.p = this.w - (this.lo + this.hi) / 2;
  }
  at(c, pos) {
    const b = this.buf[c], i = Math.floor(pos), f = pos - i;
    const a = b[(i - 1) & MASK], x = b[i & MASK], y = b[(i + 1) & MASK], z = b[(i + 2) & MASK];
    return x + 0.5 * f * (y - a + f * (2 * a - 5 * x + 4 * y - z + f * (3 * (x - y) + z - a)));
  }
  align(target) {
    const [L, R] = this.buf, base = Math.floor(this.p), n = this.fade;
    let best = target, score = -Infinity;
    const test = d => {
      const q = this.w - d; let xy = 0, yy = 1e-9;
      for (let k = 0; k < n; k += 4) {
        const x = L[(base + k) & MASK] + R[(base + k) & MASK], y = L[(q + k) & MASK] + R[(q + k) & MASK];
        xy += x * y; yy += y * y;
      }
      const s = xy / Math.sqrt(yy); if (s > score) { score = s; best = d; }
    };
    for (let d = target - this.seek; d <= target + this.seek; d += 3) test(d);
    for (const d of [best - 2, best - 1, best + 1, best + 2]) test(d);
    this.old = this.p; this.p = this.w - best + (this.p - base); this.left = n;
  }
  process(inL, inR, outL, outR) {
    const [L, R] = this.buf;
    for (let i = 0; i < outL.length; i++) {
      L[this.w & MASK] = inL[i]; R[this.w & MASK] = inR[i]; this.w++;
      if (!this.left) {
        const d = this.w - this.p;
        if (d < this.lo) this.align(this.lo + this.jump); else if (d > this.hi) this.align(this.hi - this.jump);
      }
      let l = this.at(0, this.p), r = this.at(1, this.p);
      if (this.left) {
        const g = 0.5 - 0.5 * Math.cos(Math.PI * this.left / this.fade);
        l += (this.at(0, this.old) - l) * g; r += (this.at(1, this.old) - r) * g;
        this.old += this.r; this.left--;
      }
      outL[i] = l; outR[i] = r; this.p += this.r;
    }
  }
}
