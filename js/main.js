import { Engine, analyse, demoSong } from './audio.js';
import { Tube, search, videoTitle } from './youtube.js';
import { beatAt, tapGrid } from './beat.js';
import { parseVideoId, parseLyrics, titleInfo, songName, clock, safeName, baseName } from './util.js';
import { allTakes, saveTake, dropTake, pref } from './store.js';
import { YOUTUBE_API_KEY } from './config.js';
import { access, initGate, lock } from './gate.js';
import { sharedKey } from './cloud.js';
import { initCamera, closeCamera } from './camera.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const media = $('media'), engine = new Engine(media);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const app = { engine, queue: [], cur: null, playing: false };
let uid = Date.now(), taps = [], saving = Promise.resolve();

const say = (t, stay) => { $('msg').textContent = t; clearTimeout(say.id); if (t && !stay) say.id = setTimeout(() => $('msg').textContent = '', 7000); };

/* ---------- เครื่องเล่น: ไฟล์กับ YouTube ใช้คำสั่งชุดเดียวกัน ---------- */
const tube = new Tube('yt', {
  state(s, title) {
    if (app.cur?.kind !== 'yt') return;
    if (title && app.cur.title === 'วิดีโอ YouTube') { app.cur.title = title; $('title').textContent = title; drawQueue(); titleGrid(app.cur); }
    if (s === 'playing') onPlay(); else if (s === 'paused' || s === 'buffering') onPause(); else if (s === 'ended') onEnd();
  },
  error(m) { if (app.cur?.kind === 'yt') { onPause(); say(m + ' ลองเลือกคลิปอื่น', true); } },
});
const isYt = () => app.cur?.kind === 'yt';
const now = () => isYt() ? tube.time() : media.currentTime;
const total = () => (isYt() ? tube.duration() : media.duration) || 0;

media.addEventListener('playing', () => onPlay());
media.addEventListener('pause', () => !media.ended && onPause());
media.addEventListener('waiting', () => onPause());
media.addEventListener('ended', () => onEnd());
media.addEventListener('error', () => { if (app.cur?.kind === 'file') { onPause(); say('เปิดไฟล์นี้ไม่ได้ ลองแปลงเป็น MP3 หรือ M4A', true); } });

function onPlay() { app.playing = true; $('play').textContent = 'หยุดพัก'; engine.resumeRec(); if ($('auto').checked && !engine.rec && !app.autoDone) { app.autoDone = true; startRec(); } }
function onPause() { app.playing = false; $('play').textContent = 'เล่น'; engine.pauseRec(); }
async function onEnd() { const s = app.cur; onPause(); await stopRec(); if (app.cur === s) skip(); }

async function playSong(song) {
  if (!access.ok()) return lock();
  if (app.cur) { app.playing = false; await stopRec(); }
  if (app.cur !== song) floor?.restyle();
  app.cur = song; app.autoDone = false; taps = [];
  $('welcome').hidden = true; $('ytbox').hidden = song.kind !== 'yt'; $('filebox').hidden = song.kind !== 'file';
  $('title').textContent = song.title; $('play').textContent = 'เล่น'; say('');
  for (const b of ['play', 'next', 'rec', 'tap', 'half', 'twice', 'seek']) $(b).disabled = false;
  drawQueue(); setCut(); if (song.kind === 'file') engine.init(); setKey(song.kind === 'file' ? song.key ?? pref.get('key:' + song.title, 0) : 0);
  if (song.kind === 'yt') {
    media.pause(); media.removeAttribute('src'); media.load();
    song.grid ||= pref.get('beat:' + song.vid, null);
    titleGrid(song);
    if (!song.grid) say('ถ้านักเต้นไม่ตรงจังหวะ กด "เคาะจังหวะ" ตามเพลง 4–8 ครั้ง แอปจะจำไว้ให้');
    try { await tube.load(song.vid); tube.volume($('vol').value / 100); } catch (e) { say(e.message, true); }
  } else {
    tube.stop(); engine.init(); engine.ctx.resume(); applyMix();
    media.src = song.url; drawLyrics(true);
    media.play().catch(() => say('กดปุ่ม "เล่น" เพื่อเริ่มเพลง'));
    if (!song.ready) song.ready = analyse(song.blob).then(r => {
      song.stereo = r.stereo; if (!song.grid && r.beats.length) song.grid = { bpm: r.bpm, beats: r.beats, mult: 1 };
    }).catch(() => { /* บางไฟล์วิดีโอถอดเสียงไม่ได้ ยังเล่นและเคาะจังหวะเองได้ */ });
    await song.ready; if (app.cur === song) setCut();
  }
}
function skip() {
  const i = app.queue.indexOf(app.cur), next = app.queue[i + 1];
  if (next) return playSong(next);
  if (isYt()) tube.pause(); else media.pause();
  say('จบคิวเพลงแล้ว เลือกเพลงเพิ่มได้เลย');
}
function toggle() {
  if (!app.cur) return;
  if (!app.playing && !access.ok()) return lock();
  if (isYt()) app.playing ? tube.pause() : tube.play();
  else { engine.ctx.resume(); media.paused ? media.play().catch(() => {}) : media.pause(); }
}

function titleGrid(song) {
  const i = !song.grid && titleInfo(song.title); if (!i) return;
  song.grid = { bpm: i.bpm, t0: 0, mult: 1 }; say(`ชื่อคลิปบอกจังหวะ ${i.bpm} คีย์ ${i.key} ถ้านักเต้นเหลื่อมจังหวะ กด "เคาะจังหวะ"`);
}
async function setKey(n) {
  const s = app.cur, file = s.kind === 'file'; n = Math.max(-6, Math.min(6, n));
  $('keybox').hidden = !file; $('ytkeybox').hidden = file;
  if (file) { s.key = n; pref.set('key:' + s.title, n); $('keyv').textContent = 'คีย์ ' + (n > 0 ? '+' + n : n); $('kdown').disabled = n <= -6; $('kup').disabled = n >= 6; }
  try { await engine.setKey(n); } catch { say('ปรับคีย์ไม่สำเร็จ ลองรีเฟรชหน้าเว็บ'); }
}

/* ---------- คิว ---------- */
function toStage() { // กดร้องจากด้านล่าง แล้วกลับขึ้นมาให้เห็นจอกับปุ่มควบคุม
  const fits = $('stage').offsetHeight <= innerHeight + 20, y = fits ? 0 : $('screen').getBoundingClientRect().top + scrollY - 10;
  scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
}
function add(song, start) {
  song.id = ++uid; app.queue.push(song);
  if (start || !app.cur) { playSong(song); toStage(); } else { drawQueue(); say(`เพิ่ม "${song.title}" ในคิวแล้ว`); }
  keep();
}
const keep = () => pref.set('queue', app.queue.filter(s => s.kind === 'yt').map(s => ({ vid: s.vid, title: s.title })));
function drawQueue() {
  $('qcount').textContent = app.queue.length ? `(${app.queue.length})` : '';
  $('queue').replaceChildren(...(app.queue.length ? app.queue.map((s, i) => el('li', { className: s === app.cur ? 'cur' : '' },
    el('div', { className: 't' }, el('b', { textContent: s.title }), el('small', { textContent: s === app.cur ? 'กำลังเล่น' : s.kind === 'yt' ? 'YouTube' : 'ไฟล์ในเครื่อง' })),
    ...(s === app.cur ? [] : [
      el('button', { className: 'btn', textContent: 'ร้อง', ariaLabel: 'ร้อง ' + s.title, onclick: () => { playSong(s); toStage(); } }),
      ...(i ? [el('button', { className: 'btn', textContent: '↑', ariaLabel: 'เลื่อนขึ้น ' + s.title, onclick: () => { [app.queue[i - 1], app.queue[i]] = [s, app.queue[i - 1]]; drawQueue(); keep(); } })] : []),
      el('button', { className: 'btn', textContent: 'ลบ', ariaLabel: 'ลบ ' + s.title, onclick: () => { app.queue.splice(app.queue.indexOf(s), 1); if (s.url) URL.revokeObjectURL(s.url); drawQueue(); keep(); } }),
    ]))) : [el('li', { className: 'none', textContent: 'ยังไม่มีเพลงในคิว' })]));
}

async function addVideo(vid, title, start) {
  const song = { kind: 'yt', vid, title: title || 'วิดีโอ YouTube' };
  add(song, start);
  if (!title) { const t = await videoTitle(vid); if (t) { song.title = t; if (app.cur === song) { $('title').textContent = t; titleGrid(song); } drawQueue(); keep(); } }
}

async function addFiles(list) {
  const files = [...list], words = new Map(), stem = f => baseName(f.name).normalize('NFC').toLowerCase();
  for (const f of files.filter(f => /\.(lrc|txt)$/i.test(f.name))) words.set(stem(f), parseLyrics(await f.text()));
  const songs = files.filter(f => /^(audio|video)\//.test(f.type) || /\.(mp3|m4a|wav|ogg|flac|aac|mp4|webm)$/i.test(f.name));
  for (const f of songs) { add({ kind: 'file', title: baseName(f.name), blob: f, url: URL.createObjectURL(f), video: f.type.startsWith('video/'), lyrics: words.get(stem(f)) }); words.delete(stem(f)); }
  for (const [name, l] of words) { // เนื้อเพลงที่เพิ่มทีหลัง
    const s = app.queue.find(s => s.kind === 'file' && s.title.normalize('NFC').toLowerCase() === name) || (words.size === 1 && !songs.length && app.cur?.kind === 'file' ? app.cur : null);
    if (s) { s.lyrics = l; if (s === app.cur) drawLyrics(true); say(`ใส่เนื้อเพลงให้ "${s.title}" แล้ว`); } else say(`ไม่พบเพลงชื่อเดียวกับไฟล์เนื้อเพลง "${name}"`);
  }
  if (!songs.length && !files.some(f => /\.(lrc|txt)$/i.test(f.name))) say('ไฟล์นี้ไม่ใช่ไฟล์เพลงที่เปิดได้');
}

/* ---------- ค้นหา ---------- */
const ownKey = () => pref.get('ytkey', '');
const apiKey = async () => ownKey() || await sharedKey() || access.pass?.k || YOUTUBE_API_KEY;
const WEEK = 7 * 864e5, found = () => Object.fromEntries(Object.entries(pref.get('found', {})).filter(([, v]) => Date.now() - v.t < WEEK));
async function lookup(words, key) { // ค้นคำเดิมใน 7 วัน ใช้ผลที่จำไว้ ไม่เสียโควตาซ้ำ
  const q = words.toLowerCase().replace(/\s+/g, ' '), old = found()[q]; if (old) return old.list;
  const list = await search(words, key);
  if (list.length) pref.set('found', Object.fromEntries([[q, { t: Date.now(), list }], ...Object.entries(found()).filter(([k]) => k !== q)].slice(0, 60)));
  return list;
}
const byHand = (msg, words) => $('results').replaceChildren(el('li', { className: 'none' }, msg + ' ',
  el('a', { href: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(words), target: '_blank', rel: 'noopener', textContent: `ค้น "${words}" บน YouTube` }), ' แล้วคัดลอกลิงก์มาวางในช่องค้นหา'));
$('searchform').onsubmit = async e => {
  e.preventDefault();
  const q = $('q').value.trim(); if (!q) return $('q').focus();
  const vid = parseVideoId(q); if (vid) { $('q').value = ''; return addVideo(vid); }
  if (/^https?:\/\//i.test(q)) return say('ลิงก์นี้ไม่ใช่วิดีโอ YouTube');
  const words = $('kara').checked && !/คาราโอเกะ|karaoke/i.test(q) ? q + ' คาราโอเกะ' : q;
  note('กำลังค้นหา…'); showResults();
  try {
    const key = await apiKey();
    if (!key) return byHand(access.pass?.free === 'guest' ? 'ล็อกอิน Google เพื่อค้นเพลงในแอป หรือ' : 'ตอนนี้ค้นเพลงในแอปไม่ได้', words);
    const list = await lookup(words, key);
    if (!list.length) return note('ไม่พบเพลงนี้ ลองพิมพ์ชื่อนักร้องเพิ่ม');
    $('results').replaceChildren(...list.map(v => el('li', {}, el('img', { src: v.img, alt: '', loading: 'lazy' }), el('div', { className: 't' }, el('b', { textContent: v.title }), el('small', { textContent: v.by })),
      el('button', { className: 'btn main', textContent: 'ร้องเลย', onclick: () => addVideo(v.id, v.title, true) }), el('button', { className: 'btn', textContent: 'เข้าคิว', onclick: () => addVideo(v.id, v.title) }))));
  } catch (err) { byHand(/API key|API v3/.test(err.message) && !ownKey() ? 'คีย์ค้นเพลงของแอปใช้ไม่ได้ แจ้งเจ้าของแอป ระหว่างนี้' : err.message, words); }
};
const showResults = () => $('find').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
const note = t => $('results').replaceChildren(el('li', { className: 'none', textContent: t }));
$('keybtn').onclick = () => { $('origin').textContent = location.origin + '/*'; $('key').value = pref.get('ytkey', ''); $('keydlg').returnValue = ''; $('keydlg').showModal(); };
$('keydlg').onclose = () => { if ($('keydlg').returnValue === 'save') { pref.set('ytkey', $('key').value.trim()); note(ownKey() ? 'บันทึกคีย์แล้ว ค้นหาเพลงได้เลย' : 'ลบคีย์ของเครื่องนี้แล้ว'); } };

$('pick').onclick = () => $('files').click();
$('files').onchange = async e => { await addFiles(e.target.files); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', e => {
  e.preventDefault(); document.body.classList.remove('dragging');
  if (e.dataTransfer.files.length) return addFiles(e.dataTransfer.files);
  const v = parseVideoId(e.dataTransfer.getData('text')); if (v) addVideo(v);
});
$('demo').onclick = async () => {
  $('demo').disabled = true; $('demo').textContent = 'กำลังเตรียมเพลง…';
  const blob = await demoSong(); add({ kind: 'file', title: 'เพลงตัวอย่าง', blob, url: URL.createObjectURL(blob) }, true);
};

/* ---------- ปรับเสียง ---------- */
function setCut() {
  const s = app.cur, yt = s?.kind === 'yt', mono = s?.stereo === false; $('cut').disabled = yt || mono; $('cutknob').classList.toggle('off', yt || mono);
  $('cutv').textContent = yt ? 'ใช้กับ YouTube ไม่ได้' : mono ? 'ไฟล์โมโน ใช้ไม่ได้' : +$('cut').value ? $('cut').value + '%' : 'ปิด';
  engine.vocalCut(mono ? 0 : $('cut').value / 100);
}
function applyMix() {
  $('volv').textContent = $('vol').value + '%'; $('micv').textContent = $('micvol').value + '%'; $('echov').textContent = $('echo').value + '%'; $('syncv').textContent = $('sync').value + ' ms';
  engine.set('volume', $('vol').value / 100); tube.volume($('vol').value / 100);
  engine.set('micGain', $('micvol').value / 100); engine.set('echo', $('echo').value / 100); engine.set('monitor', $('mon').checked ? 1 : 0); engine.setSync(+$('sync').value); setCut();
}
for (const id of ['vol', 'cut', 'micvol', 'echo', 'sync']) { $(id).value = pref.get(id, $(id).value); $(id).oninput = () => { pref.set(id, $(id).value); applyMix(); }; }
$('mon').onchange = applyMix;
for (const id of ['size', 'dancer']) {
  const show = () => { const v = +$(id).value; $(id + 'v').textContent = v ? v + '%' : 'ซ่อน'; document.documentElement.style.setProperty('--' + id, v / 100); };
  $(id).value = pref.get(id, $(id).value); $(id).oninput = () => { pref.set(id, $(id).value); show(); }; show();
}
$('auto').checked = pref.get('auto', false); $('auto').onchange = () => pref.set('auto', $('auto').checked);

async function openMic() {
  try { await engine.openMic(); } catch (e) {
    say({ NotAllowedError: 'เบราว์เซอร์ยังไม่อนุญาตให้ใช้ไมค์ กดรูปแม่กุญแจข้างที่อยู่เว็บเพื่ออนุญาต', NotFoundError: 'ไม่พบไมค์ เสียบไมค์แล้วลองใหม่', NotReadableError: 'ไมค์ถูกโปรแกรมอื่นใช้อยู่' }[e.name] || e.message, true); return false;
  }
  await engine.ctx.resume();
  if (pref.get('sync', null) === null) $('sync').value = Math.min(400, engine.guessLatency());
  applyMix(); $('mic').textContent = 'ปิดไมค์'; return true;
}
engine.onMicClosed = () => { $('mic').textContent = 'เปิดไมค์'; };
$('mic').onclick = () => engine.mic ? engine.closeMic() : openMic();

/* ---------- อัดเสียง ---------- */
async function startRec() {
  const song = app.cur; if (!song || engine.rec || app.opening) return;
  app.opening = true; const ok = await openMic(); app.opening = false;
  if (!ok || app.cur !== song) return;
  engine.startRec(); engine.rec.song = song; if (!app.playing) engine.pauseRec();
  $('rec').classList.add('on');
  say(isYt() ? 'กำลังอัดเฉพาะเสียงร้อง เพราะ YouTube ไม่ให้อัดดนตรี' : 'กำลังอัดเสียงร้องพร้อมดนตรี');
}
function stopRec() {
  const r = engine.rec; if (!r) return saving;
  $('rec').classList.remove('on'); $('rec').lastElementChild.textContent = 'อัดเพลงนี้';
  return saving = engine.stopRec().then(async ({ blob, seconds }) => {
    if (seconds < 1 || !blob.size) return say('คลิปสั้นเกินไป จึงไม่ได้เก็บ');
    const take = { id: Date.now(), title: r.song.title, voice: r.song.kind === 'yt', seconds, blob, at: Date.now() };
    try { await saveTake(take); say(`เก็บ "${take.title}" ในเพลงที่อัดไว้แล้ว`); } catch { app.unsaved = [...(app.unsaved || []), take]; say('พื้นที่เบราว์เซอร์ไม่พอ กดดาวน์โหลดเพลงนี้ก่อนปิดหน้าเว็บ', true); }
    await drawTakes();
  });
}
$('rec').onclick = () => engine.rec ? stopRec() : startRec();

let urls = [];
async function drawTakes() {
  const list = [...await allTakes().catch(() => []), ...(app.unsaved || [])].sort((a, b) => b.at - a.at);
  urls.forEach(URL.revokeObjectURL); urls = [];
  $('takes').replaceChildren(...(list.length ? list.map(t => {
    const url = URL.createObjectURL(t.blob); urls.push(url);
    const when = new Date(t.at), day = when.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }), hm = when.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const file = `${safeName(t.title)} ${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')} ${hm.replace(':', '')}.${t.blob.type.includes('mp4') ? 'm4a' : 'webm'}`;
    let sure = false;
    return el('li', {}, el('div', { className: 't' }, el('b', { textContent: t.title }), el('small', { textContent: `${day} ${hm} · ${clock(t.seconds)}${t.voice ? ' · เฉพาะเสียงร้อง' : ''}` })),
      el('a', { className: 'btn', href: url, download: file, textContent: 'ดาวน์โหลด', style: 'color:inherit;text-decoration:none' }),
      el('button', { className: 'btn', textContent: 'ลบ', onclick: async e => { if (!sure) { sure = true; e.target.textContent = 'ยืนยันลบ'; return; } app.unsaved = (app.unsaved || []).filter(x => x !== t); await dropTake(t.id).catch(() => {}); drawTakes(); } }),
      el('audio', { controls: true, src: url, preload: 'metadata' }));
  }) : [el('li', { className: 'none', textContent: 'กด "อัดเพลงนี้" ระหว่างร้อง แต่ละเพลงจะแยกไฟล์ให้ เก็บในเบราว์เซอร์เครื่องนี้เท่านั้น' })]));
}

/* ---------- จังหวะ ---------- */
function tap() {
  if (!app.cur || !app.playing) return say('เล่นเพลงก่อน แล้วค่อยเคาะตามจังหวะ');
  const t = now(); if (taps.length && (t - taps.at(-1) > 2.5 || t < taps.at(-1))) taps = [];
  taps = [...taps, t].slice(-12);
  const g = tapGrid(taps); if (!g) return say(`เคาะต่ออีก ${Math.max(1, 4 - taps.length)} ครั้ง`);
  app.cur.grid = g; saveGrid(); say(`ตั้งจังหวะไว้ที่ ${Math.round(g.bpm)} ครั้งต่อนาที`);
}
const saveGrid = () => { const s = app.cur; if (s.kind === 'yt') pref.set('beat:' + s.vid, s.grid); };
const speed = k => () => { const s = app.cur; if (!s) return; s.grid ||= { bpm: 110, t0: 0, mult: 1 }; const m = s.grid.mult * k; if (m >= 0.25 && m <= 4) s.grid = { ...s.grid, mult: m }; saveGrid(); };
$('kdown').onclick = () => setKey((app.cur.key || 0) - 1); $('kup').onclick = () => setKey((app.cur.key || 0) + 1);
for (const b of $('ytkeybox').children) b.onclick = () => { $('q').value = songName(app.cur.title) + ' คาราโอเกะ ' + b.dataset.k; $('searchform').requestSubmit(); };
$('tap').onclick = tap; $('half').onclick = speed(0.5); $('twice').onclick = speed(2);
$('play').onclick = toggle; $('next').onclick = async () => { await stopRec(); skip(); };
let dragging = false;
$('seek').oninput = () => { dragging = true; $('tnow').textContent = clock($('seek').value); };
$('seek').onchange = () => { const t = +$('seek').value; if (isYt()) tube.seek(t); else media.currentTime = t; dragging = false; };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => document.body.classList.toggle('show'));
document.onfullscreenchange = () => { const on = !!document.fullscreenElement; document.body.classList.toggle('show', on); $('full').textContent = on ? 'ออกจากเต็มจอ' : 'เต็มจอ'; };
addEventListener('keydown', e => {
  if (e.target.closest?.('input,button,a,audio,dialog') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); } else if (e.code === 'KeyT') tap();
});
addEventListener('beforeunload', e => { if (engine.rec || app.unsaved?.length) e.preventDefault(); });

/* ---------- เนื้อเพลงและภาพเสียง ---------- */
let lineNo = -2;
function drawLyrics(reset) {
  const s = app.cur, box = $('lyrics'); if (reset) { lineNo = -2; box.className = ''; box.replaceChildren(); }
  $('wave').hidden = !!s?.video; if (!s?.lyrics) return;
  if (s.lyrics.plain) { if (reset) { box.className = 'plain'; box.append(...s.lyrics.plain.map(t => el('p', { textContent: t }))); } return; }
  const t = media.currentTime + 0.15, L = s.lyrics.timed; let i = -1; while (i + 1 < L.length && L[i + 1].t <= t) i++;
  if (i !== lineNo) { lineNo = i; box.replaceChildren(el('b', { textContent: L[i]?.text || '♪' }), el('span', { textContent: L[i + 1]?.text || '' })); }
}
const wave = $('wave').getContext('2d'); let bins;
function drawWave() {
  const c = $('wave'), w = c.clientWidth, h = c.clientHeight; if (!w || !engine.meter) return;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  bins ||= new Uint8Array(engine.meter.frequencyBinCount); engine.meter.getByteFrequencyData(bins); wave.clearRect(0, 0, w, h);
  const n = 40, gap = w / n; for (let i = 0; i < n; i++) { const v = bins[Math.floor(2 ** (i / n * 7.6))] / 255, y = v * v * h * 0.62; wave.fillStyle = i % 5 === 2 ? '#e23b3b' : '#1f6d5e'; wave.fillRect(i * gap + 2, h - y, gap - 4, y); }
}

const colors = ['#ffc857', '#e23b3b', '#4fe0b5', '#fff1c9'];
const bulbs = Array.from({ length: innerWidth < 700 ? 16 : 36 }, (_, i) => { const b = el('i'); b.style.setProperty('--c', colors[i % 4]); b.style.setProperty('--d', Math.sin(i / 6 * Math.PI) ** 2); return b; });
$('bulbs').append(...bulbs);

/* ---------- วนวาดภาพ ---------- */
let floor = null, last = performance.now(), lit = null, loud = 0.05;
import('./dancers.js').then(m => { floor = app.floor = new m.DanceFloor($('floor'), $('slotL'), $('slotR')); }).catch(e => { console.error(e); say('โหลดนักเต้น 3D ไม่สำเร็จ แต่ยังร้องเพลงได้ ลองรีเฟรชหน้าเว็บ', true); });
function tick(t) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  const at = app.cur ? now() : 0, beat = app.beat = beatAt(app.cur?.grid, at);
  let level = 0.6; if (app.cur?.kind === 'file' && engine.ctx) { const v = engine.level(); loud = Math.max(v, loud * 0.9995, 0.02); level = v / loud; }
  floor?.render({ beat, playing: app.playing, level, calm }, dt);
  const step = app.playing && !calm ? Math.floor(beat) & 1 : -1; if (step !== lit) { lit = step; bulbs.forEach((b, i) => b.classList.toggle('on', step < 0 || i % 2 === step)); }
  if (app.cur) {
    const d = total(); if (!dragging) { $('seek').max = d || 1; $('seek').value = at; $('tnow').textContent = clock(at); } $('tend').textContent = clock(d);
    const g = app.cur.grid; $('beatinfo').textContent = g ? `${Math.round(g.bpm * g.mult)} จังหวะ/นาที` : '';
    if (!isYt()) { drawLyrics(); if (!app.cur.video) drawWave(); }
  }
  if (engine.mic) $('micbar').firstElementChild.style.transform = `scaleX(${Math.min(1, engine.level(engine.micMeter) * 4)})`; else $('micbar').firstElementChild.style.transform = 'scaleX(0)';
  if (engine.rec) $('rec').lastElementChild.textContent = `หยุดอัด ${clock(engine.recTime())}`;
}
requestAnimationFrame(tick);

app.queue = pref.get('queue', []).filter(s => s?.vid).map(s => ({ kind: 'yt', vid: s.vid, title: s.title, id: ++uid }));
applyMix(); drawQueue(); drawTakes(); initCamera(say);
initGate({ say, busy: () => app.playing, async onLock() { closeCamera(); tube.pause(); media.pause(); app.playing = false; await stopRec(); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); } });
