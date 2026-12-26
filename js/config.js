// ไม่บังคับ: ใส่ YouTube API key ตรงนี้ถ้าอยากให้ทุกคนที่เปิดเว็บค้นเพลงได้โดยไม่ต้องใส่คีย์เอง
// คำเตือน: คีย์ในไฟล์นี้ใครก็เห็นได้ ต้องจำกัดคีย์ให้ใช้ได้เฉพาะเว็บของเราก่อน (ดู README.md)
export const YOUTUBE_API_KEY = '';

// ชื่อแอปและชื่อเจ้าของที่แสดงบนหน้าจอ
export const APP_NAME = 'คาราโอเกะปีใหม่';
export const OWNER_NAME = 'Mr.M mooy MSK';
// เบอร์ติดต่อขอรหัสหรือต่อเวลา (คนที่เปิดเว็บจะเห็น)
export const OWNER_PHONE = '0800088442';
// เริ่มเตือนเมื่อเหลือเวลากี่นาที
export const WARN_MINUTES = 60;
// ที่อยู่เว็บจริงหลังขึ้น GitHub เช่น 'https://ชื่อบัญชี.github.io/ชื่อแอป/' ใช้สร้างลิงก์ให้ร้าน
export const PUBLIC_URL = 'https://kittisak2527.github.io/karaoke-msk/';
// ยกเลิกรหัสก่อนหมดเวลา: ใส่เลขที่ของรหัส เช่น ['A1B2C3'] แล้วอัปโหลดไฟล์นี้ใหม่
export const REVOKED = [];

// ล็อกอิน Google และหน้าดูผู้ใช้งาน: วางค่าจาก Firebase ตรงนี้ (ค่าเหล่านี้เปิดเผยได้ ความปลอดภัยอยู่ที่กฎฐานข้อมูล)
// ถ้าเว้นว่าง แอปใช้แค่รหัสร้านแบบเดิม
export const FIREBASE = {
  apiKey: 'AIzaSyCThSc6LbRgyiIsHHDQi2o_7ymkmCjB7Dw',
  authDomain: 'karaoke-msk.firebaseapp.com',
  databaseURL: 'https://karaoke-msk-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'karaoke-msk',
  appId: '1:438020047491:web:a701e096e87a85c7a591b6',
};
// โปรโมชั่นใช้ฟรี (เปิดหรือปิดได้ที่หน้า "ผู้ใช้งาน"): ล็อกอินใช้ได้กี่ชั่วโมง และไม่ล็อกอินลองได้กี่นาที
export const TRIAL_HOURS = 5;
export const GUEST_MINUTES = 30;
// รหัสร้านที่ออกให้ใช้ได้อย่างน้อยกี่ชั่วโมง (ค่าเริ่มต้นในหน้าออกรหัส)
export const MIN_HOURS = 5;
// ลบประวัติการใช้งานที่เก่ากว่ากี่วัน
export const KEEP_DAYS = 90;
