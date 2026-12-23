// เส้นทางเสียง: เพลงจากไฟล์ -> ลดเสียงร้อง -> ลำโพง และ -> ตัวอัด (รวมกับไมค์)
import { trackBeats } from './beat.js';

export class Engine {
  constructor(media) { this.media = media; this.ctx = null; this.mic = null; this.rec = null; }

  init() {
    if (this.ctx) return this.ctx;
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const gain = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    const filter = (type, f) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; return b; };
    const mono = v => { const g = gain(v); g.channelCount = 1; g.channelCountMode = 'explicit'; return g; };

    const src = c.createMediaElementSource(this.media);
    this.music = gain(); this.dry = gain(1); this.wet = gain(0);
    src.connect(this.dry).connect(this.music);
    // เสียงร้องมักอยู่ตรงกลาง: ซ้ายลบขวาจึงหายไป แล้วเติมเสียงเบสกลับ
    const split = c.createChannelSplitter(2), inv = gain(-1), side = mono(1), bass = mono(1);
    src.connect(split); split.connect(side, 0); split.connect(inv, 1); inv.connect(side);
    side.connect(filter('highpass', 110)).connect(filter('highpass', 110)).connect(this.wet);
    src.connect(bass).connect(filter('lowpass', 110)).connect(filter('lowpass', 110)).connect(this.wet);
    this.wet.connect(this.music);

    this.volume = gain(1); this.meter = c.createAnalyser(); this.meter.fftSize = 1024;
    this.out = gain(); this.music.connect(this.out); // ถ้าเปลี่ยนคีย์ จะแทรกตัวปรับคีย์ระหว่างสองจุดนี้
    this.out.connect(this.volume).connect(c.destination);
    this.out.connect(this.meter);

    this.recOut = c.createMediaStreamDestination();
    const limit = c.createDynamicsCompressor(); // กันเสียงแตกเวลาร้องดัง
    limit.threshold.value = -6; limit.knee.value = 4; limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.15; limit.connect(this.recOut);
    this.recDelay = c.createDelay(1); this.recMusic = gain(0.8);
    this.out.connect(this.recDelay).connect(this.recMusic).connect(limit);

    this.micGain = gain(1.2); this.echo = gain(0.25); this.monitor = gain(0);
    const d = c.createDelay(1), fb = gain(0.32), tone = filter('lowpass', 3500), bus = gain();
    d.delayTime.value = 0.19;
    this.micGain.connect(bus); this.micGain.connect(this.echo).connect(d).connect(tone).connect(bus);
    tone.connect(fb).connect(d);
    bus.connect(limit); bus.connect(this.monitor).connect(c.destination);
    this.micMeter = c.createAnalyser(); this.micMeter.fftSize = 512; this.micGain.connect(this.micMeter);
    return c;
  }

  set(node, value) { if (this.ctx) this[node].gain.setTargetAtTime(value, this.ctx.currentTime, 0.02); }
  async setKey(n) {
    this.key = n; if (!this.ctx || (!n && !this.shift)) return;
    const c = this.ctx; if (!c.audioWorklet) throw new Error('เบราว์เซอร์นี้ปรับคีย์ไม่ได้');
    this.loading ||= c.audioWorklet.addModule(new URL('./pitch-worklet.js', import.meta.url)).catch(e => { this.loading = null; throw e; });
    await this.loading;
    this.shift ||= new AudioWorkletNode(c, 'pitch', { outputChannelCount: [2] });
    this.shift.port.postMessage(this.key);
    if (!!this.key === !!this.routed) return;
    this.routed = !!this.key; this.music.disconnect();
    if (this.routed) this.music.connect(this.shift).connect(this.out); else { this.shift.disconnect(); this.music.connect(this.out); }
  }
  vocalCut(amount) { this.set('dry', 1 - amount); this.set('wet', amount * 1.15); }
  setSync(ms) { if (this.ctx) this.recDelay.delayTime.value = Math.min(0.9, ms / 1000); }
  guessLatency() { const c = this.init(); return Math.round(((c.baseLatency || 0) * 2 + (c.outputLatency || 0.02)) * 1000 / 5) * 5; }

  level(node = this.meter) {
    if (!node) return 0;
    const a = this.buf ||= new Float32Array(1024), n = node.fftSize;
    node.getFloatTimeDomainData(a.length === n ? a : a.subarray(0, n));
    let s = 0; for (let i = 0; i < n; i++) s += a[i] * a[i];
    return Math.sqrt(s / n);
  }

  async openMic() {
    if (this.mic) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('เบราว์เซอร์นี้ใช้ไมค์ไม่ได้ ต้องเปิดเว็บผ่าน https หรือ localhost');
    this.init();
    // ปิดระบบตัดเสียงรบกวน เพราะทำให้เสียงร้องเพี้ยนและขาดช่วง
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    this.micSrc = this.ctx.createMediaStreamSource(this.mic);
    this.micSrc.connect(this.micGain);
    this.mic.getAudioTracks()[0].addEventListener('ended', () => this.closeMic());
  }
  closeMic() { this.micSrc?.disconnect(); this.mic?.getTracks().forEach(t => t.stop()); this.mic = this.micSrc = null; this.onMicClosed?.(); }

  startRec() {
    const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(this.recOut.stream, { mimeType: type, audioBitsPerSecond: 192000 });
    const r = this.rec = { mr, chunks: [], ms: 0, since: performance.now() };
    mr.ondataavailable = e => e.data.size && r.chunks.push(e.data);
    r.done = new Promise(ok => { mr.onstop = () => ok({ blob: new Blob(r.chunks, { type: mr.mimeType.split(';')[0] }), seconds: r.ms / 1000 }); });
    mr.start(1000);
  }
  recTime() { const r = this.rec; return r ? (r.ms + (r.since ? performance.now() - r.since : 0)) / 1000 : 0; }
  pauseRec() { const r = this.rec; if (r?.mr.state === 'recording') { r.mr.pause(); r.ms += performance.now() - r.since; r.since = 0; } }
  resumeRec() { const r = this.rec; if (r?.mr.state === 'paused') { r.mr.resume(); r.since = performance.now(); } }
  stopRec() {
    const r = this.rec; if (!r) return Promise.resolve(null);
    if (r.since) { r.ms += performance.now() - r.since; r.since = 0; }
    this.rec = null;
    if (r.mr.state !== 'inactive') r.mr.stop();
    return r.done;
  }
}

// ถอดไฟล์เพลงเพื่อหาจังหวะ และดูว่าเป็นสเตอริโอจริงไหม (ถ้าโมโนจะลดเสียงร้องแบบนี้ไม่ได้)
export async function analyse(blob) {
  const rate = 22050, off = new OfflineAudioContext(1, 1, rate);
  const buf = await off.decodeAudioData(await blob.arrayBuffer());
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const mix = new Float32Array(L.length);
  let mid = 0, side = 0;
  for (let i = 0; i < L.length; i++) { mix[i] = (L[i] + R[i]) / 2; mid += mix[i] ** 2; side += ((L[i] - R[i]) / 2) ** 2; }
  return { ...trackBeats(mix, rate), stereo: side > mid * 0.002 };
}

// เพลงตัวอย่างที่แต่งขึ้นเอง: "เสียงร้อง" สังเคราะห์อยู่ตรงกลาง ใช้ลองปุ่มลดเสียงร้องได้ทันที
export async function demoSong({ vocal = true, band = true } = {}) {
  const bpm = 120, q = 60 / bpm, bars = 16, rate = 44100, c = new OfflineAudioContext(2, Math.ceil(rate * (bars * 4 * q + 1.5)), rate);
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const out = c.createDynamicsCompressor(); out.connect(c.destination);
  const pan = p => { const n = c.createStereoPanner(); n.pan.value = p; n.connect(band ? out : c.createGain()); return n; };
  const left = pan(-0.85), right = pan(0.85), mid = pan(0), voice = c.createGain();
  if (vocal) voice.connect(out);
  const note = (type, m, t, len, vol, to, vib) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = hz(m);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.5; lg.gain.value = 5; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + len); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol * 0.8, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(to); o.start(t); o.stop(t + len);
  };
  const noise = c.createBuffer(1, rate * 0.2, rate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (rate * 0.03));
  const hit = (t, vol, f, to) => { const s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; h.type = 'highpass'; h.frequency.value = f; g.gain.value = vol; s.connect(h).connect(g).connect(to); s.start(t); };
  const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
  const tune = [[67, 1], [69, .5], [67, .5], [64, 1], [60, 1], [64, 1], [62, .5], [60, .5], [57, 2], [65, 1], [64, .5], [65, .5], [69, 1], [65, 1], [62, 1], [64, .5], [65, .5], [67, 2]];
  for (let b = 0; b < bars * 4; b++) {
    const t = b * q, ch = chords[(b >> 2) % 4];
    const o = c.createOscillator(), g = c.createGain(); // กลองใหญ่
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(mid); o.start(t); o.stop(t + 0.26);
    if (b % 2) hit(t, 0.35, 1200, right);
    hit(t + q / 2, 0.18, 7000, left);
    note('triangle', ch[0] - 24, t, q * 0.9, 0.3, mid);
    ch.forEach((m, i) => { note('square', m + 12, t + q / 2, q * 0.35, 0.045, i % 2 ? left : right); });
  }
  for (let r = 1; r < 4; r++) { let t = r * 16 * q; for (const [m, len] of tune) { note('sawtooth', m, t, len * q * 0.95, 0.16, voice, true); t += len * q; } }
  return wav(await c.startRendering());
}

function wav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, v = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const s = (o, t) => [...t].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const d = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < ch; k++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, d[k][i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
