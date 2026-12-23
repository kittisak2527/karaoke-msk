// YouTube: ค้นหาผ่าน Data API และเล่นผ่านเครื่องเล่นทางการเท่านั้น
let api;
const loadApi = () => api ||= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT);
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { api = null; s.remove(); no(new Error('ต่อ YouTube ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')); };
  document.head.append(s);
});

const ERR = { 2: 'ลิงก์วิดีโอไม่ถูกต้อง', 5: 'เบราว์เซอร์เล่นคลิปนี้ไม่ได้', 100: 'คลิปนี้ถูกลบหรือตั้งเป็นส่วนตัว', 101: 'เจ้าของคลิปไม่อนุญาตให้เล่นนอก YouTube', 150: 'เจ้าของคลิปไม่อนุญาตให้เล่นนอก YouTube', 153: 'YouTube ไม่รับหน้านี้ ต้องเปิดผ่าน localhost หรือเว็บ https' };

export class Tube {
  constructor(id, on) { this.id = id; this.on = on; this.player = null; this.last = { v: 0, at: 0 }; this.playing = false; }

  async load(videoId) {
    const YT = await loadApi();
    this.last = { v: 0, at: performance.now() }; this.playing = false; this.want = videoId;
    if (this.player) { await this.ready; if (this.want === videoId) this.player.loadVideoById(videoId); return; }
    this.ready = new Promise(ok => {
      this.player = new YT.Player(this.id, {
        width: '100%', height: '100%', videoId,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: e => { ok(); if (this.want) e.target.playVideo(); else e.target.stopVideo(); },
          onStateChange: e => {
            if (!this.want) return;
            this.time(); this.playing = e.data === 1;
            this.on.state({ 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering' }[e.data], this.player.getVideoData?.()?.title);
          },
          onError: e => this.want && this.on.error(ERR[e.data] || `YouTube เล่นคลิปนี้ไม่ได้ (รหัส ${e.data})`),
        },
      });
    });
    await this.ready;
  }

  // YouTube บอกเวลาเป็นช่วงหยาบ ๆ จึงเดินนาฬิกาเองระหว่างนั้น นักเต้นจะได้ไม่กระตุก
  time() {
    const raw = this.player?.getCurrentTime?.() ?? 0, now = performance.now();
    const guess = this.last.v + (this.playing ? (now - this.last.at) / 1000 : 0);
    let v = guess;
    if (!this.playing || Math.abs(raw - guess) > 0.6) v = raw;
    else if (raw !== this.raw) v = guess + (raw - guess) * 0.15;
    this.raw = raw; this.last = { v, at: now };
    return v;
  }
  duration() { return this.player?.getDuration?.() || 0; }
  play() { this.player?.playVideo?.(); }
  pause() { this.player?.pauseVideo?.(); }
  seek(t) { this.player?.seekTo?.(t, true); this.last = { v: t, at: performance.now() }; }
  volume(v) { this.player?.setVolume?.(v * 100); }
  stop() { this.want = null; this.playing = false; this.player?.stopVideo?.(); }
}

const plain = s => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent;

export async function search(q, key) {
  const u = new URL('https://www.googleapis.com/youtube/v3/search');
  u.search = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: 15, regionCode: 'TH', relevanceLanguage: 'th', q, key });
  return (await ask(u)).filter(i => i.id?.videoId).map(i => ({ id: i.id.videoId, title: plain(i.snippet.title), by: plain(i.snippet.channelTitle), img: `https://i.ytimg.com/vi/${i.id.videoId}/mqdefault.jpg` }));
}
// ตรวจว่าคีย์ใช้ได้ ใช้โควตาน้อยกว่าการค้นหามาก
export const checkKey = key => ask('https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({ part: 'id', id: 'dQw4w9WgXcQ', key }));

async function ask(u) {
  let res; try { res = await fetch(u); } catch { throw new Error('ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const why = JSON.stringify(data.error || '');
    if (/quota|rateLimit/i.test(why)) throw new Error('โควตาค้นหาของวันนี้หมดแล้ว วางลิงก์ YouTube แทนได้');
    if (/API_KEY_INVALID|API key not valid/i.test(why)) throw new Error('API key ไม่ถูกต้อง ตรวจว่าคัดลอกมาครบ');
    if (/referer|referrer/i.test(why)) throw new Error('API key นี้ไม่อนุญาตเว็บนี้ เพิ่มที่อยู่เว็บในหน้า Google Cloud');
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(why)) throw new Error('ยังไม่ได้เปิด YouTube Data API v3 ในโปรเจกต์ Google Cloud');
    throw new Error(`ค้นหาไม่สำเร็จ (รหัส ${res.status})`);
  }
  return data.items || [];
}

export async function videoTitle(id) {
  try { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`); return r.ok ? (await r.json()).title : null; } catch { return null; }
}
