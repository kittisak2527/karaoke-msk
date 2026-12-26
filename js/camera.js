// กล้องหน้า: แสดงแทนนักเต้นหนึ่งฝั่ง ภาพอยู่บนหน้าจอเท่านั้น ไม่ได้อัดและไม่ได้ส่งออกไปไหน
import { pref } from './store.js';

const $ = id => document.getElementById(id);
const WHY = { NotAllowedError: 'เบราว์เซอร์ยังไม่อนุญาตให้ใช้กล้อง กดรูปแม่กุญแจข้างที่อยู่เว็บเพื่ออนุญาต', NotFoundError: 'ไม่พบกล้องในเครื่องนี้', NotReadableError: 'กล้องถูกโปรแกรมอื่นใช้อยู่ ปิดโปรแกรมนั้นแล้วลองใหม่' };
let stream = null, turn = 0;
const video = Object.assign(document.createElement('video'), { muted: true, autoplay: true, playsInline: true, className: 'cam' });
video.setAttribute('aria-label', 'ภาพจากกล้องหน้า');

function draw() {
  const on = !!stream, left = pref.get('camside', 'R') === 'L', slot = $(left ? 'slotL' : 'slotR');
  $('stage').classList.toggle('cam', on); $('slotL').classList.toggle('cam', on && left); $('slotR').classList.toggle('cam', on && !left);
  if (on) { slot.append(video); video.play().catch(() => {}); } else video.remove(); // ย้ายฝั่งแล้วบางเบราว์เซอร์หยุดภาพ จึงสั่งเล่นใหม่
  $('camera').textContent = on ? 'ปิดกล้อง' : 'เปิดกล้องหน้า'; $('camside').hidden = !on;
}
export function closeCamera() { turn++; stream?.getTracks().forEach(t => t.stop()); stream = video.srcObject = null; draw(); }

export function initCamera(say) {
  $('camera').onclick = async () => {
    if (stream) return closeCamera();
    if (!navigator.mediaDevices?.getUserMedia) return say('เบราว์เซอร์นี้ใช้กล้องไม่ได้ ลองเปิดด้วย Chrome หรือ Safari');
    const mine = ++turn; $('camera').disabled = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (mine !== turn) s.getTracks().forEach(t => t.stop()); // แอปล็อกระหว่างรออนุญาต
      else { stream = video.srcObject = s; s.getVideoTracks()[0].onended = () => { if (stream === s) { closeCamera(); say('กล้องหลุดหรือถูกปิด กดเปิดใหม่ได้'); } }; draw(); say(''); }
    } catch (e) { say(WHY[e.name] || 'เปิดกล้องไม่ได้ ลองใหม่อีกครั้ง', true); }
    $('camera').disabled = false;
  };
  $('camside').onclick = () => { pref.set('camside', pref.get('camside', 'R') === 'L' ? 'R' : 'L'); draw(); };
  draw();
}
