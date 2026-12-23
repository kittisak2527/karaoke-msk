// รหัสเข้าใช้แบบลงลายเซ็นดิจิทัล: ในเว็บมีแค่กุญแจสำหรับ "ตรวจ" ส่วนกุญแจ "ออกรหัส" ถูกเข้ารหัสด้วยรหัสเจ้าของ
const subtle = globalThis.crypto.subtle, EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
export const b64 = u => btoa(Array.from(new Uint8Array(u), c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const cleanCode = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function wrapKey(code, salt) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(cleanCode(code)), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// คืนกุญแจออกรหัส หรือ null ถ้ารหัสเจ้าของไม่ถูก
export async function unlockOwner(code, K) {
  try {
    const raw = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(K.iv) }, await wrapKey(code, unb64(K.salt)), unb64(K.sealed));
    return await subtle.importKey('pkcs8', raw, EC, false, ['sign']);
  } catch { return null; }
}
export async function issue(data, key) {
  const body = b64(new TextEncoder().encode(JSON.stringify(data)));
  return body + '.' + b64(await subtle.sign(SIG, key, new TextEncoder().encode(body)));
}
export async function verify(token, K) {
  try {
    const [body, sig, extra] = token.split('.'); if (!sig || extra !== undefined) return null;
    const pub = await subtle.importKey('raw', unb64(K.pub), EC, false, ['verify']);
    if (!await subtle.verify(SIG, pub, unb64(sig), new TextEncoder().encode(body))) return null;
    return JSON.parse(new TextDecoder().decode(unb64(body)));
  } catch { return null; }
}
// เวลาเป็นวินาที; o = เจ้าของ, s = เริ่ม, e = หมดอายุ
export function status(pass, now, revoked = []) {
  if (!pass) return 'none';
  if (pass.off || revoked.includes(pass.id)) return 'revoked';
  if (pass.o) return 'ok';
  if (!(pass.e > 0)) return 'none';
  return now < (pass.s || 0) ? 'early' : now >= pass.e ? 'expired' : 'ok';
}
export function leftText(sec) {
  const m = Math.max(1, Math.ceil(sec / 60)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return d ? `${d} วัน${h ? ` ${h} ชม.` : ''}` : h ? `${h} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}` : `${m} นาที`;
}
