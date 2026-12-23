// ตัวช่วยเล็ก ๆ ที่ไม่แตะหน้าเว็บ
export function parseVideoId(text) {
  const s = text.trim();
  if (/^[\w-]{11}$/.test(s) && /[\d_A-Z-]/.test(s)) return s;
  let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/) || [])[1];
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function parseLyrics(text) {
  const timed = [], plain = [];
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    const words = line.replace(/\[[^\]]*\]/g, '').trim();
    if (tags.length) for (const m of tags) timed.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), text: words });
    else if (words) plain.push(words);
  }
  return timed.length ? { timed: timed.sort((a, b) => a.t - b.t) } : { plain };
}

export const clock = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const safeName = s => s.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'เพลง';
export const baseName = s => s.replace(/\.[^.]+$/, '');

// ชื่อคลิป MIDI มักบอกความเร็วกับคีย์ไว้ เช่น "132/G"
export function titleInfo(t) {
  const m = t.match(/(?:^|[^\d])(\d{2,3})\s*\/\s*([A-G][#b♯♭]?m?)(?![A-Za-z])/); if (!m) return null;
  const bpm = +m[1]; return bpm >= 50 && bpm <= 220 ? { bpm, key: m[2] } : null;
}
export function songName(t) {
  const s = t.replace(/[[(【][^\])】]*[\])】]/g, ' ').trim();
  return s.split(/คาราโอเกะ|karaoke|midi|cover|backing|\||\d{2,3}\s*\/\s*[A-G]/i).map(x => x.trim()).find(x => x.length > 1) || s;
}
