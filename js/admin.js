// หน้าดูผู้ใช้งานของเจ้าของ
import { cloud, start, signIn, signOut, watchAll, patchPass, freeClaim, setPromo, setKey, patchTrial, freeTrial, prune, denied } from './cloud.js';
import { rulesFor } from './rules.js';
import { leftText } from './license.js';
import { KEEP_DAYS, TRIAL_HOURS, GUEST_MINUTES } from './config.js';
import { pref } from './store.js';
import { checkKey } from './youtube.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const day = ms => new Date(ms).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
const hm = ms => new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
const shopOf = s => s.pass === 'TRIAL' ? 'ใช้ฟรี' : s.shop;
let data = {}, stop = null, timer, clock, copyLink;

export const online = (s, now) => s.on === true && now - s.last < 3 * 60000; // เครื่องค้างจนไม่ส่งสัญญาณเกิน 3 นาที ถือว่าออกแล้ว
export const usedText = (s, now) => leftText(Math.max(0, (online(s, now) ? now : s.last) - s.start) / 1000);
export function csv(rows) {
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }; // กันชื่อที่ขึ้นต้นด้วย = ไม่ให้ Excel รันเป็นสูตร
  return '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n');
}

const say = t => { $('adminmsg').textContent = t; };
const act = fn => async e => { e.target.disabled = true; try { await fn(); say(''); } catch (x) { say(denied(x) ? 'บัญชีนี้ไม่มีสิทธิ์แก้ไข' : 'บันทึกไม่สำเร็จ ลองใหม่'); } e.target.disabled = false; };

function draw() {
  const now = clock() * 1000, ses = [...(data.sessions || [])].sort((a, b) => b.start - a.start), live = ses.filter(s => online(s, now)), passes = [...(data.passes || [])].sort((a, b) => b.e - a.e);
  const mid = new Date(now).setHours(0, 0, 0, 0), today = ses.filter(s => s.last >= mid);
  $('nlive').textContent = live.length; $('ntoday').textContent = new Set(today.map(s => s.uid)).size; $('npass').textContent = passes.filter(p => !p.off && p.e * 1000 > now).length;
  $('live').replaceChildren(...(live.length ? live.map(s => el('li', {}, el('i', { className: 'dot' }), el('div', { className: 't' }, el('b', { textContent: s.name }), el('small', { textContent: `${shopOf(s)} · ${s.email}` })), el('span', { textContent: `เข้า ${hm(s.start)} · ${usedText(s, now)}` }))) : [el('li', { className: 'none', textContent: 'ตอนนี้ไม่มีคนใช้งาน' })]));

  const links = Object.fromEntries(pref.get('issued', []).map(p => [p.id, p.link]));
  $('passlist').replaceChildren(...(passes.length ? passes.map(p => {
    const left = p.e - now / 1000, held = (data.claims || []).some(c => c.id === p.id);
    const b = (textContent, onclick) => el('button', { type: 'button', className: 'btn small', textContent, onclick });
    return el('li', { className: p.off || left <= 0 ? 'dim' : '' }, el('div', { className: 't' }, el('b', { textContent: p.n }), el('small', { textContent: `${p.off ? 'ยกเลิกแล้ว' : left > 0 ? 'เหลือ ' + leftText(left) : 'หมดเวลา'} · ถึง ${day(p.e * 1000)} ${hm(p.e * 1000)}${p.one ? ' · 1 เครื่อง' : ''} · ${p.id}` })),
      b('ต่อ 24 ชม.', act(() => patchPass(p.id, { e: Math.round(Math.max(p.e, now / 1000) + 86400), off: null }))),
      ...(p.off ? [b('เปิดใช้', act(() => patchPass(p.id, { off: null })))] : left > 0 ? [b('ยกเลิก', act(() => patchPass(p.id, { off: true })))] : []),
      ...(held ? [b('ปลดเครื่อง', act(() => freeClaim(p.id)))] : []), ...(links[p.id] ? [b('คัดลอกลิงก์', e => copyLink(links[p.id], e.target))] : []));
  }) : [el('li', { className: 'none', textContent: 'ยังไม่ได้ออกรหัส กด "ออกรหัสให้ร้าน"' })]));

  const key = data.search?.key; $('ykstate').textContent = key ? `ตั้งแล้ว (ลงท้าย ${key.slice(-4)}) คนที่ล็อกอินค้นเพลงได้เลย` : 'ยังไม่ได้ตั้ง ร้านต้องวางลิงก์ YouTube เอง'; $('ykdel').hidden = !key;

  const trials = [...(data.trials || [])].sort((a, b) => b.start - a.start);
  $('promoon').checked = data.promo?.on === true; $('ntrial').textContent = trials.length ? `(${trials.length} คน)` : '';
  $('triallist').replaceChildren(...(trials.length ? trials.slice(0, 100).map(t => {
    const left = t.start / 1000 + TRIAL_HOURS * 3600 - now / 1000;
    const b = (textContent, onclick) => el('button', { type: 'button', className: 'btn small', textContent, onclick });
    return el('li', { className: t.off || left <= 0 ? 'dim' : '' }, el('div', { className: 't' }, el('b', { textContent: t.name }), el('small', { textContent: `${t.off ? 'ยกเลิกแล้ว' : left > 0 ? 'เหลือ ' + leftText(left) : 'หมดเวลา'} · เริ่ม ${day(t.start)} ${hm(t.start)} · ${t.email}` })),
      ...(left <= 0 ? [] : t.off ? [b('เปิดใช้', act(() => patchTrial(t.id, { off: null })))] : [b('ยกเลิก', act(() => patchTrial(t.id, { off: true })))]),
      b('ให้สิทธิ์ใหม่', act(() => freeTrial(t.id))));
  }) : [el('li', { className: 'none', textContent: 'ยังไม่มีคนล็อกอินใช้ฟรี' })]));

  const q = $('hq').value.trim().toLowerCase(), hit = ses.filter(s => !q || `${s.name} ${s.email} ${shopOf(s)} ${day(s.start)}`.toLowerCase().includes(q));
  $('history').replaceChildren(...hit.slice(0, 200).map(s => el('tr', {}, ...[day(s.start), `${hm(s.start)}–${online(s, now) ? 'ตอนนี้' : hm(s.last)}`, usedText(s, now), s.name, shopOf(s)].map(textContent => el('td', { textContent })))));
  $('hnote').textContent = !hit.length ? 'ยังไม่มีประวัติ' : hit.length > 200 ? `แสดง 200 จาก ${hit.length} รายการ ค้นหาเพื่อดูรายการอื่น` : `${hit.length} รายการ`;
  draw.hit = hit; draw.now = now;
}

function setup(msg) { // ยังไม่ผ่านกฎฐานข้อมูล: แสดงกฎที่ใส่ uid ของเจ้าของไว้ให้แล้ว
  say(msg); $('board').hidden = true; $('rulesbox').hidden = false; $('rules').value = JSON.stringify(rulesFor(cloud.user.uid), null, 2); $('who').textContent = cloud.user.email;
}
function connect() {
  $('adminlogin').hidden = !!cloud.user; $('rulesbox').hidden = true; $('board').hidden = true; if (!cloud.user) return say('');
  say('กำลังโหลด…'); stop?.(); data = {};
  stop = watchAll((k, v) => { data[k] = v; if (data.passes && data.claims && data.sessions && data.trials && data.promo && data.search) { say(''); if ($('board').hidden && !data.search.key) $('ykey').value = pref.get('ytkey', ''); $('board').hidden = false; draw(); } }, e => { stop?.(); stop = null; setup(denied(e) ? '' : 'อ่านฐานข้อมูลไม่ได้'); });
  prune(KEEP_DAYS).catch(() => {});
}

export function initAdmin(o) {
  clock = o.now; copyLink = o.copy;
  $('openadmin').hidden = !cloud.on; if (!cloud.on) return;
  $('openadmin').onclick = async () => { $('admindlg').showModal(); $('ykmsg').textContent = ''; $('ykey').value = ''; say('กำลังเชื่อมต่อ…'); try { await start(); connect(); } catch { say('ต่อ Firebase ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); } clearInterval(timer); timer = setInterval(() => data.sessions && !$('board').hidden && draw(), 20000); };
  $('admindlg').onclose = () => { clearInterval(timer); stop?.(); stop = null; };
  $('adminclose').onclick = () => $('admindlg').close();
  $('admingo').onclick = async () => { try { await signIn(); connect(); } catch (e) { say(e.message); } };
  $('adminout').onclick = async () => { stop?.(); stop = null; await signOut(); connect(); };
  $('promotext').textContent = `เปิดให้ใช้ฟรี (ล็อกอิน ${TRIAL_HOURS} ชม. ไม่ล็อกอิน ${GUEST_MINUTES} นาที)`;
  $('promoon').onchange = async e => { const on = e.target.checked; await act(() => setPromo(on))(e); draw(); };
  $('ykform').onsubmit = async e => {
    e.preventDefault(); const key = $('ykey').value.trim(), msg = t => { $('ykmsg').textContent = t; }; if (!key) return msg('วางคีย์ก่อน');
    $('yksave').disabled = true; msg('กำลังตรวจคีย์…');
    try { await checkKey(key); try { await setKey(key); $('ykey').value = ''; msg('บันทึกแล้ว ใช้ได้ทันที'); } catch (x) { msg(denied(x) ? 'บัญชีนี้ไม่มีสิทธิ์แก้ไข' : 'บันทึกไม่สำเร็จ ลองใหม่'); } } catch (x) { msg('ยังไม่ได้บันทึก: ' + x.message); }
    $('yksave').disabled = false;
  };
  $('ykdel').onclick = act(async () => { await setKey(''); $('ykmsg').textContent = 'เอาคีย์กลางออกแล้ว'; });
  $('adminretry').onclick = connect; $('copyrules').onclick = e => o.copy($('rules').value, e.target); $('hq').oninput = draw;
  $('csv').onclick = () => {
    const rows = [['วันที่', 'เข้า', 'ออก', 'นาที', 'ชื่อ', 'อีเมล', 'ร้าน', 'เลขที่รหัส'], ...draw.hit.map(s => [day(s.start), hm(s.start), online(s, draw.now) ? '' : hm(s.last), Math.round((s.last - s.start) / 60000), s.name, s.email, shopOf(s), s.pass])];
    const a = el('a', { href: URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' })), download: 'ประวัติคาราโอเกะ.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
}
