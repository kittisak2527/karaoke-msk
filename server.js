// เซิร์ฟเวอร์เล็ก ๆ สำหรับเปิดแอปในเครื่องนี้ (ไม่ต้องติดตั้งอะไรเพิ่ม)
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = Number(process.env.PORT) || 8791, ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  const file = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Referrer-Policy': 'strict-origin-when-cross-origin' }).end(d);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Karaoke: http://localhost:${PORT}`));
