// หน้าใส่รหัส และหน้าออกรหัสของเจ้าของ
import { unlockOwner, issue, verify, status, leftText, cleanCode } from './license.js';
import { OWNER_KEY } from './owner-key.js';
import { APP_NAME, OWNER_NAME, OWNER_PHONE, WARN_MINUTES, PUBLIC_URL, REVOKED, KEEP_DAYS } from './config.js';
import { pref } from './store.js';
import { cloud, start, signIn, signOut, getPass, watchPass, watchClaim, claim, openSession, savePass, denied } from './cloud.js';
import { initAdmin } from './admin.js';

const $ = id => document.getElementById(id);
let signer = null, offset = 0, onLock = () => {}, snooze = Infinity, tell = () => {};
const now = () => (Date.now() + offset) / 1000;
export const access = { pass: null, state: () => status(access.pass, now(), REVOKED), ok: () => access.state() === 'ok' };

const WHY = { expired: 'รหัสหมดเวลาใช้งานแล้ว', revoked: 'รหัสนี้ถูกยกเลิกแล้ว', none: 'รหัสไม่ถูกต้อง ตรวจว่าคัดลอกมาครบ' };
const dateText = s => new Date(s * 1000).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });

// ใช้เวลาจากเซิร์ฟเวอร์ การหมุนนาฬิกาเครื่องย้อนหลังจึงไม่ช่วยต่ออายุ
async function syncClock() {
  try { const r = await fetch('index.html?t=' + Date.now(), { method: 'HEAD', cache: 'no-store' }), d = Date.parse(r.headers.get('date')); if (d) offset = Math.abs(d - Date.now()) > 90000 ? d - Date.now() : 0; } catch { /* ออฟไลน์ ใช้นาฬิกาเครื่อง */ }
}
function show(locked, msg = '') {
  $('gate').hidden = !locked; for (const id of ['stage', 'mixer', 'panels', 'foot']) $(id).inert = locked;
  $('gatemsg').textContent = msg; if (locked && !$('codebox').hidden) $('code').focus();
}
export async function lock(msg) { await onLock(); closeSession(); show(true, msg ?? WHY[access.state()] ?? ''); }

/* ---------- โหมดออนไลน์: ร้านต้องล็อกอิน Google และรหัสถูกตรวจกับฐานข้อมูล ---------- */
let pending = null, unwatch = [], endSession = null;
const closeSession = () => { const f = endSession; endSession = null; return f?.(); };
const leave = () => { unwatch.forEach(f => f()); unwatch = []; return closeSession(); };
const device = () => { let v = pref.get('device', ''); if (!v) pref.set('device', v = crypto.randomUUID()); return v; };
function askLogin(name) { $('codebox').hidden = !!name; $('loginbox').hidden = !name; if (name) $('loginshop').textContent = name; }

async function enterOnline(token, pass) {
  pending = token;
  try {
    await start(); if (!cloud.user) { pref.set('pass', token); askLogin(pass.n); show(true); return null; }
    const rec = await getPass(pass.id); if (!rec) { askLogin(''); return 'ไม่พบรหัสนี้ในระบบ ติดต่อเจ้าของแอป'; }
    const full = { ...pass, ...rec, id: pass.id }, s = status(full, now(), REVOKED);
    if (s !== 'ok' && s !== 'expired') { askLogin(''); return s === 'early' ? `รหัสนี้เริ่มใช้ได้ ${dateText(full.s)}` : WHY[s]; }
    if (s === 'ok' && full.one && !await claim(pass.id, device())) { askLogin(''); return 'รหัสนี้ใช้กับเครื่องอื่นอยู่ ติดต่อเจ้าของแอปเพื่อปลดเครื่อง'; }
    leave(); access.pass = full; snooze = Infinity; pref.set('pass', token); askLogin('');
    let moved = false;
    const settle = () => { // เจ้าของยกเลิกหรือต่อเวลา มีผลทันทีโดยไม่ต้องรีเฟรช
      badge(); const st = access.state();
      if (moved) return lock('บัญชีนี้ย้ายไปใช้เครื่องอื่นแล้ว ใส่รหัสอีกครั้งเพื่อกลับมาใช้เครื่องนี้');
      if (st === 'revoked') return lock(); if (st !== 'ok') return;
      if (!$('gate').hidden) { show(false); tell('ใช้งานได้แล้ว'); } endSession ||= openSession(access.pass);
    };
    unwatch.push(watchPass(pass.id, r => { access.pass = r ? { ...pass, ...r, off: r.off, id: pass.id } : { ...pass, off: true }; settle(); }));
    if (full.one) unwatch.push(watchClaim(pass.id, c => { if (c && (c.uid !== cloud.user?.uid || c.dev !== device())) { moved = true; settle(); } }));
    if (s === 'expired') { show(true, WHY.expired); return WHY.expired; }
    show(false); badge(); return '';
  } catch (e) { console.warn(e); askLogin(''); return denied(e) ? 'บัญชีนี้ยังไม่มีสิทธิ์ใช้งาน ติดต่อเจ้าของแอป' : 'ตรวจรหัสกับระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'; }
}

async function useToken(token) {
  const pass = await verify(token, OWNER_KEY);
  if (cloud.on && pass && !pass.o) return enterOnline(token, pass);
  leave(); const s = status(pass, now(), REVOKED);
  if (s !== 'ok') return s === 'early' ? `รหัสนี้เริ่มใช้ได้ ${dateText(pass.s)}` : WHY[s];
  access.pass = pass; snooze = Infinity; pref.set('pass', token); show(false); badge(); return '';
}
const tokenIn = s => (s.match(/[\w-]{20,}\.[\w-]{80,}/) || [])[0];

function badge() {
  const p = access.pass; if (!p) return;
  $('makepass').hidden = $('logout').hidden = !p.o; $('openadmin').hidden = !p.o || !cloud.on;
  $('license').textContent = p.o ? 'โหมดเจ้าของ' : `ใช้ที่ ${p.n} · ${p.e > now() ? 'เหลือ ' + leftText(p.e - now()) : 'หมดเวลา'}`;
  const left = p.o ? Infinity : p.e - now(), due = left <= WARN_MINUTES * 60 && left <= snooze;
  $('renew').hidden = !due;
  $('switch').hidden = !cloud.on || !!p.o;
  if (due) $('renewtext').textContent = left > 0 ? `รหัสจะหมดเวลาในอีก ${leftText(left)}` : 'รหัสหมดเวลาแล้ว ร้องจบเพลงนี้แล้วแอปจะล็อก';
}

/* ---------- ออกรหัสให้ร้าน ---------- */
const local = d => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
function drawIssued() {
  const list = pref.get('issued', []);
  $('issued').replaceChildren(...list.map(p => {
    const li = document.createElement('li'), t = document.createElement('span'), b = document.createElement('button');
    t.textContent = `${p.n} · ${p.e < now() ? 'หมดอายุแล้ว' : 'ถึง ' + dateText(p.e)} · เลขที่ ${p.id}`;
    b.type = 'button'; b.className = 'btn small'; b.textContent = 'คัดลอกลิงก์'; b.onclick = () => copy(p.link, b); li.append(t, b); return li;
  }));
}
async function copy(text, b) {
  try { await navigator.clipboard.writeText(text); } catch { $('passlink').value = text; $('passout').hidden = false; $('passlink').select(); document.execCommand('copy'); }
  const old = b.dataset.t ||= b.textContent; b.textContent = 'คัดลอกแล้ว'; setTimeout(() => b.textContent = old, 1800);
}
async function create() {
  const say = t => { $('passmsg').textContent = t; }; say('');
  if (!signer) {
    signer = await unlockOwner($('ownercode').value, OWNER_KEY); $('ownercode').value = '';
    if (!signer) return say('รหัสเจ้าของไม่ถูกต้อง'); $('ownerrow').hidden = true;
  }
  const n = $('shop').value.trim(), s = new Date($('from').value) / 1000, e = new Date($('until').value) / 1000;
  if (!n) return say('ใส่ชื่อร้านหรือผู้ใช้ก่อน'); if (!s || !e) return say('เลือกวันเวลาให้ครบ');
  if (e <= s || e <= now()) return say('เวลาหมดอายุต้องอยู่หลังเวลาเริ่ม และยังไม่ผ่านไป');
  const id = Array.from(crypto.getRandomValues(new Uint8Array(5)), x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  const k = $('sharekey').checked ? pref.get('ytkey', '') : '';
  const one = cloud.on && $('oneonly').checked;
  if (cloud.on) {
    try { await start(); if (!cloud.user) return say('กด "ผู้ใช้งาน" แล้วเข้าสู่ระบบ Google ก่อนออกรหัส'); await savePass(id, { n, s, e, ...(one && { one: true }), made: Date.now() }); }
    catch (x) { return say(denied(x) ? 'บัญชี Google นี้ไม่ใช่บัญชีเจ้าของ' : 'บันทึกรหัสเข้าระบบไม่ได้ ลองใหม่'); }
  }
  const token = await issue({ id, n, s, e, ...(k && { k }) }, signer), link = (PUBLIC_URL || location.origin + location.pathname) + '#pass=' + token;
  pref.set('issued', [{ id, n, e, link }, ...pref.get('issued', [])].slice(0, 30));
  $('passlink').value = link; $('passout').hidden = false; drawIssued();
  say(!PUBLIC_URL && /^(localhost|127\.)/.test(location.hostname) ? 'ตอนนี้ลิงก์เปิดได้เฉพาะเครื่องนี้ ต้องขึ้น GitHub ก่อนจึงส่งให้ร้านได้' : `ใช้ได้ถึง ${dateText(e)}`);
}
function openMaker() {
  const t = new Date(now() * 1000); $('from').value = local(t); $('until').value = local(new Date(+t + 864e5));
  $('ownerrow').hidden = !!signer; $('passout').hidden = true; $('passmsg').textContent = ''; $('sharekey').disabled = !pref.get('ytkey', ''); if ($('sharekey').disabled) $('sharekey').checked = false;
  $('onerow').hidden = !cloud.on; if (cloud.on) start().catch(() => {});
  drawIssued(); $('passdlg').showModal();
}

export async function initGate(o) {
  onLock = o.onLock; tell = o.say;
  document.title = APP_NAME; $('appname').textContent = APP_NAME;
  for (const e of document.querySelectorAll('.ownername')) e.textContent = OWNER_NAME;
  const nice = OWNER_PHONE.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');
  for (const e of document.querySelectorAll('.contact')) { const a = document.createElement('a'); a.href = 'tel:' + OWNER_PHONE; a.textContent = nice; e.replaceChildren(`ขอรหัสต่อเวลา ติดต่อ ${OWNER_NAME} โทร `, a); }
  $('renewok').onclick = () => { const l = access.pass.e - now(); snooze = l > 600 ? 600 : l > 0 ? 0 : -Infinity; badge(); }; // กดรับทราบแล้วเตือนอีกครั้งตอนเหลือ 10 นาที
  $('year').textContent = new Date().getFullYear() + 543;
  $('gateform').onsubmit = async e => {
    e.preventDefault(); const v = $('code').value.trim(); if (!v) return;
    $('gatego').disabled = true; $('gatemsg').textContent = 'กำลังตรวจรหัส…';
    let msg; const t = tokenIn(v);
    if (t) msg = await useToken(t);
    else { const key = cleanCode(v).length === 16 && await unlockOwner(v, OWNER_KEY); if (key) { signer = key; msg = await useToken(await issue({ id: 'OWNER', o: 1, n: OWNER_NAME }, key)); } else msg = WHY.none; }
    if (!msg) $('code').value = ''; $('gatemsg').textContent = msg || ''; $('gatego').disabled = false;
  };
  $('glogin').onclick = async () => {
    $('glogin').disabled = true; $('gatemsg').textContent = '';
    try { await signIn(); const m = await useToken(pending); if (m) $('gatemsg').textContent = m; } catch (e) { $('gatemsg').textContent = e.message; }
    $('glogin').disabled = false;
  };
  $('othercode').onclick = () => { pending = null; pref.set('pass', ''); askLogin(''); $('gatemsg').textContent = ''; $('code').focus(); };
  $('switch').onclick = async () => { await leave(); await signOut(); const t = pref.get('pass', ''); access.pass = null; await lock(''); if (t) await useToken(t); };
  $('keepdays').textContent = KEEP_DAYS; initAdmin({ now, copy }); $('openadmin').hidden = true;
  $('makepass').onclick = openMaker; $('passgo').onclick = create; $('passclose').onclick = () => $('passdlg').close();
  $('copypass').onclick = () => copy($('passlink').value, $('copypass'));
  for (const b of $('quick').children) b.onclick = () => { const f = new Date($('from').value || now() * 1000); $('until').value = local(new Date(+f + b.dataset.h * 36e5)); };
  $('logout').onclick = async () => { $('passdlg').close(); signer = null; access.pass = null; pref.set('pass', ''); if (cloud.user) await signOut(); await lock('ออกจากโหมดเจ้าของแล้ว วางลิงก์ร้านหรือรหัสเจ้าของเพื่อเข้าใหม่'); };

  await syncClock(); setInterval(syncClock, 3e5);
  const fromLink = async () => { const t = location.hash.startsWith('#pass=') && tokenIn(location.hash); if (!t) return null; history.replaceState(null, '', location.pathname + location.search); return useToken(t); };
  const linked = await fromLink(), saved = pref.get('pass', '');
  if (linked !== '') { const m = saved ? await useToken(saved) : ''; if (!access.ok()) show(true, linked || m || ''); else if (linked) tell(linked); }
  addEventListener('hashchange', async () => { const m = await fromLink(); if (m !== null) tell(m || 'ใช้รหัสใหม่แล้ว'); });
  setInterval(() => { // หมดเวลากลางเพลง ให้ร้องจบเพลงก่อน แต่ไม่เกิน 10 นาที
    if (!access.pass) return; badge(); if (access.ok()) return;
    if ($('gate').hidden && (!o.busy() || now() - (access.pass.e || 0) > 600)) lock();
  }, 5000);
}
