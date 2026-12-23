// หาจังหวะเพลง: คำนวณล้วน ไม่แตะหน้าเว็บ จึงทดสอบด้วย node ได้
const HOP = 256;

// ความแรงของ "เสียงกระแทก" ในแต่ละช่วงสั้น ๆ แยก 3 ย่านความถี่
export function onsetEnvelope(x, rate) {
  const n = Math.floor(x.length / HOP), env = new Float32Array(n);
  const kLow = 1 - Math.exp(-2 * Math.PI * 150 / rate), kMid = 1 - Math.exp(-2 * Math.PI * 2000 / rate);
  let lo = 0, mi = 0, prev = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    let a = 0, b = 0, c = 0;
    for (let j = i * HOP, e = j + HOP; j < e; j++) {
      const s = x[j];
      lo += kLow * (s - lo); mi += kMid * (s - mi);
      const m = mi - lo, h = s - mi;
      a += lo * lo; b += m * m; c += h * h;
    }
    const cur = [a, b, c].map(v => Math.log(1 + 1000 * v / HOP));
    if (i) env[i] = 1.4 * Math.max(0, cur[0] - prev[0]) + Math.max(0, cur[1] - prev[1]) + 0.7 * Math.max(0, cur[2] - prev[2]);
    prev = cur;
  }
  let sum = 0, sq = 0;
  for (const v of env) { sum += v; sq += v * v; }
  const mean = sum / (n || 1), sd = Math.sqrt(Math.max(1e-12, sq / (n || 1) - mean * mean));
  for (let i = 0; i < n; i++) env[i] = Math.max(0, (env[i] - mean) / sd);
  return env;
}

export function estimatePeriod(env, fps) {
  const min = Math.floor(fps * 60 / 185), max = Math.ceil(fps * 60 / 60);
  const ac = new Float32Array(max * 2 + 2);
  for (let lag = min; lag < ac.length; lag++) {
    let s = 0;
    for (let i = lag; i < env.length; i++) s += env[i] * env[i - lag];
    ac[lag] = s / Math.max(1, env.length - lag);
  }
  let best = min, score = -1;
  for (let lag = min; lag <= max; lag++) {
    const oct = Math.log2(60 * fps / lag / 115); // คนส่วนใหญ่รู้สึกจังหวะแถว 115 BPM
    const s = (ac[lag] + 0.5 * Math.max(ac[lag * 2], ac[lag * 2 - 1], ac[lag * 2 + 1])) * Math.exp(-0.5 * (oct / 0.7) ** 2);
    if (s > score) { score = s; best = lag; }
  }
  return score > 0 ? best : 0;
}

// ไล่หาเส้นจังหวะที่ดีที่สุดทั้งเพลง จึงตามเพลงที่เล่นสดและช้าเร็วไม่เท่ากันได้
export function trackBeats(x, rate) {
  const fps = rate / HOP, env = onsetEnvelope(x, rate), period = estimatePeriod(env, fps);
  if (!period || env.length < period * 4) return { bpm: 0, beats: [] };
  const n = env.length, score = new Float32Array(n), back = new Int32Array(n).fill(-1);
  const from = Math.round(period / 2), to = period * 2, pen = new Float32Array(to + 1);
  for (let d = from; d <= to; d++) pen[d] = -60 * Math.log(d / period) ** 2;
  for (let i = 0; i < n; i++) {
    let best = 0, arg = -1;
    for (let d = from; d <= to && d <= i; d++) {
      const s = score[i - d] + pen[d];
      if (s > best) { best = s; arg = i - d; }
    }
    score[i] = env[i] + best; back[i] = arg;
  }
  let end = n - 1;
  for (let i = Math.max(0, n - to); i < n; i++) if (score[i] > score[end]) end = i;
  const beats = [];
  for (let i = end; i >= 0; i = back[i]) beats.push((i + 0.5) * HOP / rate);
  beats.reverse();
  if (beats.length < 4) return { bpm: 0, beats: [] };
  const gaps = beats.slice(1).map((b, i) => b - beats[i]).sort((a, b) => a - b);
  const cut = Math.floor(gaps.length / 4), core = gaps.slice(cut, gaps.length - cut);
  return { bpm: 60 * core.length / core.reduce((a, b) => a + b, 0), beats };
}

// เวลาในเพลง (วินาที) -> ลำดับจังหวะแบบทศนิยม
export function beatAt(grid, t) {
  if (!grid) return t * 110 / 60;
  const m = grid.mult || 1;
  if (grid.beats?.length > 1) {
    const b = grid.beats, last = b.length - 1;
    if (t <= b[0]) return (t - b[0]) / (b[1] - b[0]) * m;
    if (t >= b[last]) return (last + (t - b[last]) * grid.bpm / 60) * m;
    let lo = 0, hi = last;
    while (hi - lo > 1) { const k = (lo + hi) >> 1; if (b[k] <= t) lo = k; else hi = k; }
    return (lo + (t - b[lo]) / (b[hi] - b[lo])) * m;
  }
  return (t - (grid.t0 || 0)) * grid.bpm / 60 * m;
}

// เคาะตามเพลง: หาเส้นตรงที่พอดีกับจุดที่เคาะ (คลาดเคลื่อนน้อยกว่าเฉลี่ยช่วงห่าง)
export function tapGrid(taps) {
  if (taps.length < 4) return null;
  const n = taps.length, mi = (n - 1) / 2, mt = taps.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  taps.forEach((t, i) => { num += (i - mi) * (t - mt); den += (i - mi) ** 2; });
  const period = num / den, bpm = 60 / period;
  return bpm > 40 && bpm < 240 ? { bpm, t0: mt - mi * period, mult: 1 } : null;
}
