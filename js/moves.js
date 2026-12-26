// ท่าเต้น: คิดจาก "ลำดับจังหวะ" โดยตรง จึงตรงเพลงเสมอแม้เลื่อนเพลง และทดสอบด้วย node ได้
// แต่ละท่าบอกตำแหน่งสะโพก มือ เท้า แล้วให้ระบบใน dancers.js งอข้อศอกและเข่าเอง
// b = ลำดับจังหวะ, k = ตำแหน่งในแถว (-1 0 1), d = 1 ตรงจังหวะพอดี, c = สลับซ้ายขวาทุกจังหวะ
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const PI = Math.PI, { sin, cos } = Math, pos = v => Math.max(0, v), mod = (a, n) => ((a % n) + n) % n;

export const pose = o => ({ x: 0, y: 0.83, z: 0, roll: 0, pitch: 0, twist: 0, head: 0, spin: 0, l: [-0.34, 0.86, 0.12], r: [0.34, 0.86, 0.12], fl: [-0.13, 0, 0], fr: [0.13, 0, 0], ...o });
export const REST = pose({});
const beatBits = b => { const k = cos(PI * b); return { d: (cos(2 * PI * b) + 1) / 2, c: Math.sign(k) * Math.abs(k) ** 0.6 }; };

const ROBOT = [[[-0.42, 1.24, 0.28], [0.42, 0.98, 0.28], 0.3], [[-0.2, 1.5, 0.3], [0.2, 1.0, 0.36], -0.3], [[-0.42, 0.98, 0.28], [0.42, 1.24, 0.28], -0.3], [[-0.2, 1.0, 0.36], [0.2, 1.5, 0.3], 0.3]];

export const MOVES = {
  sideStep(b) {
    const { d, c } = beatBits(b), lift = 1 - d;
    return pose({ x: c * 0.12, y: 0.83 - d * 0.06, roll: c * 0.1, head: -c * 0.12, l: [-0.3 + c * 0.1, 1.02 + c * 0.14, 0.24], r: [0.3 + c * 0.1, 1.02 - c * 0.14, 0.24], fl: [-0.14 + pos(c) * 0.14, c > 0 ? lift * 0.07 : 0, 0], fr: [0.14 - pos(-c) * 0.14, c < 0 ? lift * 0.07 : 0, 0] });
  },
  handsUp(b) {
    const { d, c } = beatBits(b);
    return pose({ x: c * 0.08, y: 0.83 - d * 0.06, roll: c * 0.14, head: c * 0.1, l: [-0.24 + c * 0.2, 1.74 - pos(-c) * 0.08, 0.06], r: [0.24 + c * 0.2, 1.74 - pos(c) * 0.08, 0.06], fl: [-0.17, 0, 0], fr: [0.17, 0, 0] });
  },
  clap(b) {
    const { d, c } = beatBits(b), w = 0.035 + 0.3 * (1 - d);
    return pose({ x: c * 0.05, y: 0.83 - d * 0.07, twist: c * 0.2, pitch: 0.06, l: [-w, 1.26 + d * 0.06, 0.36], r: [w, 1.26 + d * 0.06, 0.36], fl: [-0.16, 0, 0], fr: [0.16, 0, 0] });
  },
  disco(b) {
    const { d, c } = beatBits(b), up = (c + 1) / 2;
    return pose({ x: -c * 0.06, y: 0.82 - d * 0.05, roll: c * 0.1, twist: c * 0.25, head: c * 0.12, r: [mix(-0.16, 0.5, up), mix(0.86, 1.68, up), 0.2], l: [-0.24, 0.86, 0.12], fl: [-0.17, 0, 0], fr: [0.19, 0, 0.05] });
  },
  twist(b) {
    const { d, c } = beatBits(b), low = 0.05 + 0.07 * (sin(PI * b / 4) + 1) / 2;
    return pose({ y: 0.82 - low - d * 0.02, twist: c * 0.55, pitch: 0.08, l: [-0.32, 1.0 + c * 0.06, 0.2 + c * 0.14], r: [0.32, 1.0 - c * 0.06, 0.2 - c * 0.14], fl: [-0.13, 0, c * 0.03], fr: [0.13, 0, -c * 0.03] });
  },
  kneeUp(b) {
    const { d, c } = beatBits(b), a = pos(c), e = pos(-c);
    return pose({ x: c * 0.04, y: 0.84 - (1 - d) * 0.05, pitch: 0.03, twist: -c * 0.15, l: [-0.25, 1.05 + e * 0.35, 0.28], r: [0.25, 1.05 + a * 0.35, 0.28], fl: [-0.11, a * 0.36, a * 0.16], fr: [0.11, e * 0.36, e * 0.16] });
  },
  ramwong(b) { // รำวง: มือหนึ่งจีบสูง มือหนึ่งต่ำ สลับทุก 2 จังหวะ
    const { d } = beatBits(b), k = sin(PI * b / 2), s = Math.sign(k) * smooth(Math.abs(k) * 1.4), up = (s + 1) / 2;
    return pose({ x: s * 0.07, y: 0.81 - d * 0.04, roll: s * 0.06, head: -s * 0.16, l: [-0.36, mix(1.5, 0.98, up), 0.22], r: [0.36, mix(0.98, 1.5, up), 0.22], fl: [-0.12, 0, pos(s) * 0.1], fr: [0.12, 0, pos(-s) * 0.1] });
  },
  spinAround(b) {
    const m = mod(b, 4), t = smooth(m / 2.6), { d } = beatBits(b), open = sin(PI * Math.min(1, m / 2.6));
    return pose({ y: 0.83 - d * 0.04, spin: t * 2 * PI, l: [-mix(0.3, 0.46, open), mix(1.5, 1.3, open), 0.1], r: [mix(0.3, 0.46, open), mix(1.5, 1.3, open), 0.1], fl: [-0.1, m < 2.6 ? (1 - d) * 0.05 : 0, 0], fr: [0.1, m < 2.6 ? d * 0.05 : 0, 0] });
  },
  grapevine(b) { // ก้าวไขว้ไปข้างละ 4 จังหวะ
    const { d, c } = beatBits(b), x = -cos(PI * b / 4) * 0.16, go = sin(PI * b / 4), lift = (1 - d) * 0.06;
    return pose({ x, y: 0.82 - d * 0.04, roll: go * 0.08, twist: go * 0.2, l: [-0.36, 1.1 + go * 0.2, 0.18], r: [0.36, 1.1 - go * 0.2, 0.18], fl: [x - 0.12 + pos(c) * 0.08, c > 0 ? lift : 0, -pos(c) * 0.08], fr: [x + 0.12 - pos(-c) * 0.08, c < 0 ? lift : 0, pos(-c) * 0.08] });
  },
  runningMan(b) {
    const { d, c } = beatBits(b), a = pos(c), e = pos(-c);
    return pose({ y: 0.82 - (1 - d) * 0.05, pitch: 0.12, twist: c * 0.12, l: [-0.24, 1.06 + e * 0.16, 0.2 - c * 0.18], r: [0.24, 1.06 + a * 0.16, 0.2 + c * 0.18], fl: [-0.1, a * 0.28, a * 0.16 - e * 0.16], fr: [0.1, e * 0.28, e * 0.16 - a * 0.16] });
  },
  charleston(b) { // เตะหน้าแล้วแตะหลัง
    const { d } = beatBits(b), k = sin(PI * b / 2);
    return pose({ y: 0.82 - d * 0.04, pitch: -k * 0.06, twist: -k * 0.2, l: [-0.3, 1.02 + pos(-k) * 0.12, 0.12 - k * 0.24], r: [0.3, 1.02 + pos(k) * 0.12, 0.12 + k * 0.24], fl: [-0.1, Math.abs(k) * 0.12, k * 0.3], fr: [0.1, 0, -0.02] });
  },
  chacha(b) { // สามช่า: โยกสะโพก ก้าวหน้าถอยหลัง
    const { d, c } = beatBits(b), k = sin(PI * b / 2);
    return pose({ x: c * 0.09, y: 0.81 - d * 0.03, roll: c * 0.16, twist: c * 0.18, head: -c * 0.1, l: [-0.29, 1.06 - c * 0.07, 0.25], r: [0.29, 1.06 + c * 0.07, 0.25], fl: [-0.12, (1 - d) * pos(k) * 0.05, k * 0.13], fr: [0.12, (1 - d) * pos(-k) * 0.05, -k * 0.13] });
  },
  boxStep(b) {
    const { d, c } = beatBits(b), a = PI * b / 2, x = 0.09 * cos(a), z = 0.09 * sin(a), lift = (1 - d) * 0.05;
    return pose({ x, z: z * 0.6, y: 0.82 - d * 0.04, roll: -x * 0.6, l: [-0.4, 1.16 + d * 0.06, 0.16], r: [0.4, 1.16 + d * 0.06, 0.16], fl: [x - 0.12, c > 0 ? lift : 0, z], fr: [x + 0.12, c < 0 ? lift : 0, z] });
  },
  rollingHands(b) { // ม้วนมือข้างหน้า
    const { d, c } = beatBits(b), a = 2 * PI * b, s = sin(PI * b / 4);
    return pose({ x: s * 0.07, y: 0.81 - d * 0.04, pitch: 0.06, roll: s * 0.12, head: -s * 0.1, l: [-0.07, 1.2 + s * 0.12 + sin(a) * 0.08, 0.32 + cos(a) * 0.07], r: [0.07, 1.2 + s * 0.12 - sin(a) * 0.08, 0.32 - cos(a) * 0.07], fl: [-0.16, pos(-c) * (1 - d) * 0.05, 0], fr: [0.16, pos(c) * (1 - d) * 0.05, 0] });
  },
  armWave(b, k = 0) { // คลื่นแขนส่งต่อกันทั้งแถว
    const { d } = beatBits(b), a = PI * b / 2 - k * 1.1;
    return pose({ x: sin(a) * 0.05, y: 0.82 - d * 0.03, roll: sin(a) * 0.07, head: -sin(a) * 0.1, l: [-0.46, 1.26 + sin(a) * 0.26, 0.1], r: [0.46, 1.26 + sin(a - 1.6) * 0.26, 0.1], fl: [-0.15, 0, 0], fr: [0.15, 0, 0] });
  },
  swim(b) {
    const { d, c } = beatBits(b), a = PI * b;
    return pose({ x: c * 0.05, y: 0.81 - d * 0.04, pitch: 0.14, twist: sin(a) * 0.25, l: [-0.2, 1.28 + cos(a) * 0.3, 0.2 + sin(a) * 0.24], r: [0.2, 1.28 - cos(a) * 0.3, 0.2 - sin(a) * 0.24], fl: [-0.15, 0, 0], fr: [0.15, 0, 0] });
  },
  jump(b) { // กระโดด ลงพื้นตรงจังหวะ
    const { d, c } = beatBits(b), h = (1 - d) * 0.1, w = 0.1 + pos(c) * 0.08;
    return pose({ y: 0.82 + h - d * 0.07, l: [-0.2 - pos(c) * 0.16, 1.62, 0.1], r: [0.2 + pos(c) * 0.16, 1.62, 0.1], fl: [-w, h, 0], fr: [w, h, 0] });
  },
  serng(b) { // เซิ้ง: ย่อเข่า มือม้วนสลับสูงต่ำ
    const { d, c } = beatBits(b), k = sin(PI * b);
    return pose({ x: c * 0.09, y: 0.78 - d * 0.04, pitch: 0.14, roll: c * 0.12, twist: k * 0.2, head: -c * 0.14, l: [-0.36, 1.12 + k * 0.16, 0.24 + c * 0.05], r: [0.36, 1.12 - k * 0.16, 0.24 - c * 0.05], fl: [-0.13, pos(c) * (1 - d) * 0.1, pos(c) * 0.06], fr: [0.13, pos(-c) * (1 - d) * 0.1, pos(-c) * 0.06] });
  },
  robot(b) { // หุ่นยนต์: ขยับเร็วแล้วค้าง
    const i = Math.floor(b), t = smooth((b - i) * 3.5), p = ROBOT[mod(i - 1, 4)], q = ROBOT[mod(i, 4)], go = j => p[j].map((v, n) => mix(v, q[j][n], t));
    return pose({ y: 0.82, twist: mix(p[2], q[2], t), l: go(0), r: go(1), fl: [-0.14, 0, 0], fr: [0.14, 0, 0] });
  },
  hipRoll(b) { // วนสะโพก มือเท้าเอวสลับประสานท้ายทอย
    const { d } = beatBits(b), a = PI * b, up = smooth(sin(PI * b / 4) * 2 + 0.5);
    return pose({ x: cos(a) * 0.08, z: sin(a) * 0.05, y: 0.8 - d * 0.02, roll: cos(a) * 0.13, pitch: sin(a) * 0.06, head: -cos(a) * 0.1, l: [mix(-0.2, -0.17, up), mix(0.94, 1.56, up), mix(0.07, 0.02, up)], r: [mix(0.2, 0.17, up), mix(0.94, 1.56, up), mix(0.07, 0.02, up)], fl: [-0.16, 0, 0], fr: [0.16, 0, 0] });
  },
  kick(b) { // เตะสลับข้าง
    const { d } = beatBits(b), k = sin(PI * b / 2), a = pos(k), e = pos(-k);
    return pose({ y: 0.83 - d * 0.04, pitch: -(a + e) * 0.08, twist: k * 0.15, l: [-0.28, 1.1 + e * 0.12, 0.14 + e * 0.26], r: [0.28, 1.1 + a * 0.12, 0.14 + a * 0.26], fl: [-0.1, a * 0.26, a * 0.4], fr: [0.1, e * 0.26, e * 0.4] });
  },
};
const LIST = Object.values(MOVES);

export function shuffle(list, rnd = Math.random) {
  const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
}
export const newOrder = rnd => shuffle(LIST.keys(), rnd);

export function blend(a, b, t) {
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : mix(a[k], b[k], t);
  return o;
}
// เปลี่ยนท่าทุก 8 จังหวะ ช่วงท้ายค่อย ๆ กลืนเข้าท่าถัดไป
export function choreography(b, order, k = 0) {
  const at = i => LIST[order[mod(i, order.length)]](b, k), i = Math.floor(b / 8), into = b - i * 8, now = at(i);
  if (into <= 7.25) return now;
  const next = at(i + 1), t = smooth((into - 7.25) / 0.75);
  now.spin %= 2 * PI; next.spin = 0; if (now.spin > PI) now.spin -= 2 * PI;
  return blend(now, next, t);
}
