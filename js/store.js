// เก็บเพลงที่อัดไว้ในเครื่องผู้ใช้ (IndexedDB) ไม่ส่งออกไปไหน
let db;
const open = () => db ||= new Promise((ok, no) => {
  const r = indexedDB.open('karaoke-party', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { db = null; no(r.error); };
});
const run = async (mode, fn) => {
  const tx = (await open()).transaction('takes', mode), req = fn(tx.objectStore('takes'));
  return new Promise((ok, no) => { tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => no(tx.error); });
};
export const allTakes = () => run('readonly', s => s.getAll());
export const saveTake = t => run('readwrite', s => s.put(t));
export const dropTake = id => run('readwrite', s => s.delete(id));

export const pref = {
  get(k, d) { try { const v = localStorage.getItem('karaoke:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('karaoke:' + k, JSON.stringify(v)); } catch { /* พื้นที่เต็มหรือถูกปิดไว้ */ } },
};
