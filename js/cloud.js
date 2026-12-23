// เชื่อมต่อ Firebase: ล็อกอิน Google และฐานข้อมูลผู้ใช้งาน ถ้ายังไม่ตั้งค่า แอปทำงานแบบเดิมโดยไม่ใช้ส่วนนี้
import { FIREBASE } from './config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
export const cloud = { on: !!FIREBASE?.apiKey && !!FIREBASE?.databaseURL, user: null };
let A, D, auth, db, ready;
const GAP = 5 * 60000;

export function start() {
  return ready ||= (async () => {
    const [app, a, d] = await Promise.all(['app', 'auth', 'database'].map(n => import(`${SDK}firebase-${n}.js`)));
    A = a; D = d; const f = app.initializeApp(FIREBASE); auth = A.getAuth(f); db = D.getDatabase(f); auth.languageCode = 'th';
    await new Promise(ok => A.onAuthStateChanged(auth, u => { cloud.user = u; ok(); }));
  })().catch(e => { ready = null; throw e; });
}
const LOGIN = {
  'auth/popup-closed-by-user': 'ปิดหน้าต่างล็อกอินก่อนเสร็จ กดใหม่อีกครั้ง', 'auth/cancelled-popup-request': 'เปิดหน้าต่างล็อกอินอยู่แล้ว',
  'auth/popup-blocked': 'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน อนุญาตป๊อปอัปของเว็บนี้แล้วกดใหม่', 'auth/unauthorized-domain': 'ยังไม่ได้เพิ่มที่อยู่เว็บนี้ใน Authorized domains ของ Firebase',
  'auth/operation-not-allowed': 'ยังไม่ได้เปิดล็อกอิน Google ใน Firebase', 'auth/network-request-failed': 'ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง',
};
export async function signIn() {
  const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { cloud.user = (await A.signInWithPopup(auth, p)).user; } catch (e) { throw new Error(LOGIN[e.code] || `ล็อกอินไม่สำเร็จ (${e.code || e.message})`); }
}
export const signOut = async () => { if (auth) await A.signOut(auth); cloud.user = null; };

const at = p => D.ref(db, p);
const soon = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 12000))]);
export const denied = e => /permission.denied/i.test(`${e?.code} ${e?.message}`);

/* ---------- ฝั่งร้าน ---------- */
export const getPass = async id => (await soon(D.get(at('passes/' + id)))).val();
export const watchPass = (id, cb) => D.onValue(at('passes/' + id), s => cb(s.val()), () => {});
export const watchClaim = (id, cb) => D.onValue(at('claims/' + id), s => cb(s.val()), () => {});
export async function claim(id, dev) { // รหัสที่จำกัด 1 เครื่อง ผูกกับบัญชีแรกที่ใช้
  const old = (await soon(D.get(at('claims/' + id)))).val(); if (old && old.uid !== cloud.user.uid) return false;
  try { await soon(D.set(at('claims/' + id), { uid: cloud.user.uid, dev })); return true; } catch (e) { if (denied(e)) return false; throw e; }
}

// โปรโมชั่นใช้ฟรี
const mine = () => at('trials/' + cloud.user.uid);
export const watchPromo = cb => D.onValue(at('promo/on'), s => cb(s.val() === true), () => cb(false));
export const getTrial = async () => (await soon(D.get(mine()))).val();
export const startTrial = () => soon(D.set(mine(), { name: (cloud.user.displayName || cloud.user.email).slice(0, 100), email: cloud.user.email, start: D.serverTimestamp() }));
export const watchTrial = cb => D.onValue(mine(), s => cb(s.val()), () => {});

// คีย์ค้นเพลงกลางที่เจ้าของตั้งไว้ อ่านใหม่ทุกครั้งที่ค้น เจ้าของเปลี่ยนคีย์แล้วจึงมีผลทันที
let lastKey = '';
export async function sharedKey() {
  if (!cloud.on) return '';
  try { await start(); if (!cloud.user) return ''; lastKey = (await soon(D.get(at('search/key')))).val() || ''; } catch (e) { console.warn('key', e); }
  return cloud.user ? lastKey : '';
}

// บันทึกเวลาเข้าใช้ ถ้าเน็ตหลุดหรือปิดหน้าเว็บ เซิร์ฟเวอร์จะปิดรายการให้เอง
export function openSession(pass) {
  let ref = null, beat = 0, dead = false, linked = false; const u = cloud.user, ts = D.serverTimestamp;
  const row = { uid: u.uid, name: (u.displayName || u.email).slice(0, 100), email: u.email, pass: pass.id, shop: pass.n };
  const off = D.onValue(at('.info/connected'), s => { linked = s.val() === true; if (linked) pulse(); });
  async function pulse() {
    if (dead || !linked) return;
    try {
      const fresh = !ref || Date.now() - beat > GAP; if (fresh) ref = D.push(at('sessions'));
      beat = Date.now(); const mine = ref;
      if (fresh) await D.set(mine, { ...row, start: ts(), last: ts(), on: true }); else await D.update(mine, { last: ts(), on: true });
      if (!dead) await D.onDisconnect(mine).update({ last: ts(), on: false });
    } catch (e) { console.warn('session', e); }
  }
  const timer = setInterval(pulse, 60000);
  return async () => { if (dead) return; dead = true; clearInterval(timer); off(); if (ref) { await D.onDisconnect(ref).cancel().catch(() => {}); await D.update(ref, { last: ts(), on: false }).catch(() => {}); } };
}

/* ---------- ฝั่งเจ้าของ ---------- */
export const savePass = (id, rec) => soon(D.set(at('passes/' + id), rec));
export const patchPass = (id, rec) => soon(D.update(at('passes/' + id), rec));
export const freeClaim = id => soon(D.remove(at('claims/' + id)));
export const setPromo = on => soon(D.set(at('promo'), { on }));
export const setKey = key => soon(D.set(at('search'), key ? { key } : null));
export const patchTrial = (uid, rec) => soon(D.update(at('trials/' + uid), rec));
export const freeTrial = uid => soon(D.remove(at('trials/' + uid)));
export function watchAll(cb, fail) {
  const list = s => Object.entries(s.val() || {}).map(([id, v]) => ({ id, ...v }));
  const offs = [
    D.onValue(at('passes'), s => cb('passes', list(s)), fail), D.onValue(at('claims'), s => cb('claims', list(s)), fail),
    D.onValue(at('trials'), s => cb('trials', list(s)), fail), D.onValue(at('promo'), s => cb('promo', s.val() || {}), fail),
    D.onValue(at('search'), s => cb('search', s.val() || {}), fail),
    D.onValue(D.query(at('sessions'), D.orderByChild('start'), D.limitToLast(1000)), s => cb('sessions', list(s)), fail),
  ];
  return () => offs.forEach(f => f());
}
export async function prune(days) {
  for (const p of ['sessions', 'trials']) {
    const old = (await soon(D.get(D.query(at(p), D.orderByChild('start'), D.endAt(Date.now() - days * 864e5))))).val();
    if (old) await D.update(at(p), Object.fromEntries(Object.keys(old).map(k => [k, null])));
  }
}
