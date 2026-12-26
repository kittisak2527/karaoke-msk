import test from 'node:test';
import assert from 'node:assert/strict';
import { trackBeats, beatAt, tapGrid } from '../js/beat.js';
import { parseVideoId, parseLyrics, safeName } from '../js/util.js';

const rate = 22050;
function drums(times, seconds) {
  const x = new Float32Array(seconds * rate);
  let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
  for (let i = 0; i < x.length; i++) x[i] = rnd() * 0.01;
  times.forEach((t, k) => { for (let i = 0, o = Math.round(t * rate); i < 3000 && o + i < x.length; i++) x[o + i] += (Math.sin(i * 0.02) * 0.8 + (k % 2 ? rnd() * 0.3 : 0)) * Math.exp(-i / 700); });
  return x;
}
const near = (beats, times) => times.filter(t => beats.some(b => Math.abs(b - t) < 0.045)).length / times.length;

for (const bpm of [80, 100, 120, 140]) test(`จับจังหวะ ${bpm} BPM`, () => {
  const times = Array.from({ length: Math.floor(38 * bpm / 60) }, (_, i) => 0.7 + i * 60 / bpm);
  const r = trackBeats(drums(times, 40), rate);
  assert.ok(Math.abs(r.bpm - bpm) < 1.5, `ได้ ${r.bpm}`);
  assert.ok(near(r.beats, times) > 0.95);
});
test('ตามเพลงที่ค่อย ๆ เร็วขึ้น', () => {
  const times = []; for (let t = 0.5, p = 0.56; t < 58; t += p, p *= 0.9985) times.push(t);
  assert.ok(near(trackBeats(drums(times, 60), rate).beats, times) > 0.9);
});
test('เสียงเงียบไม่พัง', () => assert.equal(trackBeats(new Float32Array(rate * 10), rate).beats.length, 0));
test('beatAt ต่อเนื่องและเพิ่มขึ้นเสมอ', () => {
  const g = { bpm: 120, beats: [1, 1.5, 2.1, 2.5], mult: 1 };
  let p = -Infinity; for (let t = 0; t < 5; t += 0.01) { const b = beatAt(g, t); assert.ok(b > p); p = b; }
  assert.equal(beatAt(g, 1.5), 1);
});
test('เคาะจังหวะ', () => {
  const g = tapGrid([10, 10.51, 10.99, 11.5, 12.01, 12.5]);
  assert.ok(Math.abs(g.bpm - 120) < 1); assert.ok(Math.abs(beatAt(g, 12.5) - 5) < 0.05);
  assert.equal(tapGrid([1, 2, 3]), null);
});
test('อ่านลิงก์ YouTube', () => {
  const id = 'dQw4w9WgXcQ';
  for (const s of [id, `https://www.youtube.com/watch?v=${id}&t=3`, `https://youtu.be/${id}?si=x`, `youtube.com/shorts/${id}`, `https://m.youtube.com/watch?list=a&v=${id}`, `https://music.youtube.com/watch?v=${id}`]) assert.equal(parseVideoId(s), id);
  for (const s of ['สวัสดีปีใหม่', 'https://evil.com/watch?v=' + id, 'happynewyea', 'love song']) assert.equal(parseVideoId(s), null);
});
test('เนื้อเพลง LRC', () => {
  assert.deepEqual(parseLyrics('[ti:x]\n[00:02.50]สอง\n[00:01.00][00:05.00]หนึ่ง').timed.map(l => [l.t, l.text]), [[1, 'หนึ่ง'], [2.5, 'สอง'], [5, 'หนึ่ง']]);
  assert.deepEqual(parseLyrics('ก\n\nข').plain, ['ก', 'ข']);
});
test('ชื่อไฟล์ปลอดภัย', () => assert.equal(safeName('a/b:c?'), 'a b c'));

import { PitchShifter } from '../js/pitch.js';
import { titleInfo, songName } from '../js/util.js';
for (const semi of [-5, -2, 1, 3, 6]) test(`ปรับคีย์ ${semi}`, () => {
  const sr = 44100, n = sr * 3, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), s = new PitchShifter(sr); s.set(semi);
  for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * 220 * i / sr);
  for (let i = 0; i + 128 <= n; i += 128) s.process(x.subarray(i, i + 128), x.subarray(i, i + 128), y.subarray(i, i + 128), z.subarray(i, i + 128));
  let up = 0, jump = 0, sq = 0; const from = sr, to = n - 128;
  for (let i = from; i < to; i++) { if (y[i - 1] < 0 && y[i] >= 0) up++; jump = Math.max(jump, Math.abs(y[i] - y[i - 1])); sq += y[i] ** 2; }
  const got = up / ((to - from) / sr), want = 220 * 2 ** (semi / 12);
  assert.ok(Math.abs(got - want) < want * 0.012, `ได้ ${got} ต้องการ ${want}`);
  assert.ok(jump < 0.5 * 2 * Math.PI * want / sr * 1.3, 'มีเสียงคลิก');
  assert.ok(Math.abs(Math.sqrt(sq / (to - from)) - 0.3535) < 0.02);
});
test('อ่านจังหวะ คีย์ และชื่อเพลงจากชื่อคลิป', () => {
  const t = 'รักจางที่บางปะกง คาราโอเกะ Midi Karaoke Cover 132/G';
  assert.deepEqual(titleInfo(t), { bpm: 132, key: 'G' }); assert.equal(songName(t), 'รักจางที่บางปะกง');
  assert.deepEqual(titleInfo('เพลง 95/F#m'), { bpm: 95, key: 'F#m' }); assert.equal(titleInfo('24/7 เพลงรัก'), null);
  assert.equal(songName('[คาราโอเกะ] คู่คอง - ก้อง'), 'คู่คอง - ก้อง');
});

import { verify, issue, status, leftText, b64 } from '../js/license.js';
test('รหัสเข้าใช้: ของแท้ผ่าน ของปลอมและแก้วันหมดอายุไม่ผ่าน', async () => {
  const mk = async () => { const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); return [p.privateKey, { pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)) }]; };
  const [key, K] = await mk(), [other] = await mk(), data = { id: 'A', n: 'ร้านกาแฟ', s: 100, e: 200 }, t = await issue(data, key);
  assert.deepEqual(await verify(t, K), data);
  assert.equal(await verify(await issue(data, other), K), null);
  assert.equal(await verify(b64(new TextEncoder().encode(JSON.stringify({ ...data, e: 9e9 }))) + '.' + t.split('.')[1], K), null);
  for (const bad of ['', 'a.b', t + '.x', '{}']) assert.equal(await verify(bad, K), null);
  assert.deepEqual([50, 100, 199, 200].map(n => status(data, n)), ['early', 'ok', 'ok', 'expired']);
  assert.equal(status(data, 150, ['A']), 'revoked'); assert.equal(status({ id: 'x' }, 1), 'none'); assert.equal(status({ o: 1 }, 1), 'ok');
  assert.equal(leftText(3 * 3600 + 300), '3 ชม. 5 นาที'); assert.equal(leftText(86400 * 2), '2 วัน');
});

test('รหัสร้านแบบสั้น', async () => {
  const { newCode, isCode, showCode, cleanCode } = await import('../js/license.js');
  const all = Array.from({ length: 500 }, newCode); assert.equal(new Set(all).size, 500);
  for (const c of all) { assert.match(c, /^[2-9A-HJKMNP-Z]{8}$/); assert.ok(isCode(c)); assert.equal(cleanCode(showCode(c).toLowerCase()), c); }
  assert.ok(isCode('08DCFDF766')); for (const x of ['TRIAL', 'GUEST', '', 'ABCD234', 'ABCD23456']) assert.ok(!isCode(x));
});

test('ท่าเต้นทุกท่าขยับต่อเนื่อง และแขนขาเอื้อมถึง', async () => {
  const { MOVES, newOrder, choreography } = await import('../js/moves.js'), names = Object.keys(MOVES);
  assert.ok(names.length >= 20); const flat = p => Object.entries(p).filter(([k]) => k !== 'spin').flatMap(([, v]) => v);
  for (const n of names) for (const k of [-1, 0, 1]) for (let b = -8; b < 16; b += 0.02) {
    const p = MOVES[n](b, k), q = MOVES[n](b + 0.02, k); assert.ok(flat(p).every(Number.isFinite), n);
    assert.ok(Math.max(...flat(p).map((v, i) => Math.abs(v - flat(q)[i]))) < 0.25, n + ' กระตุกที่ ' + b);
    for (const [f, s] of [[p.fl, -1], [p.fr, 1]]) { assert.ok(f[1] >= 0, n + ' เท้าจมพื้น'); assert.ok(Math.hypot(f[0] - p.x - s * 0.078, f[1] + 0.06 - p.y + 0.04, f[2] - p.z) < 0.83, n + ' ขายาวเกิน'); }
    for (const [h, s] of [[p.l, -1], [p.r, 1]]) assert.ok(Math.hypot(h[0] - s * 0.165, h[1] - 1.23, h[2]) < 0.68, n + ' แขนยาวเกิน');
  }
  const o = newOrder(); assert.deepEqual([...o].sort((x, y) => x - y), names.map((_, i) => i)); assert.ok(flat(choreography(-3.3, o)).every(Number.isFinite));
});
