// A photo that was taken before, from the gallery of the phone. Its own date counts, and the place of the phone does not.
import { h, icon, ask, monthName } from '../../kit.js';
export const GALLERY = 'From gallery'; // The server knows this word, see readings.js.
const monthAt = d => new Date(d.getTime() + 5 * 36e5).toISOString().slice(0, 7);
// The date inside a JPEG, or null. A phone may take it out, and a screenshot has none.
export async function takenAt(file) {
  try {
    const d = new DataView(await file.slice(0, 262144).arrayBuffer()); if (d.getUint16(0) !== 0xffd8) return null; let at = 2; while (d.getUint16(at) !== 0xffe1 || d.getUint32(at + 4) !== 0x45786966) { if (d.getUint8(at) !== 0xff || d.getUint16(at) === 0xffda) return null; at += 2 + d.getUint16(at + 2); }
    const T = at + 10, le = d.getUint16(T) === 0x4949, u16 = i => d.getUint16(T + i, le), u32 = i => d.getUint32(T + i, le), look = (dir, tag) => { for (let i = 0, n = u16(dir); i < n; i++) if (u16(dir + 2 + i * 12) === tag) return dir + 2 + i * 12; return null; }, text = e => { const n = u32(e + 4), o = n > 4 ? u32(e + 8) : e + 8; let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(d.getUint8(T + o + i)); return s; };
    const sub = look(u32(4), 0x8769); if (sub === null) return null; const dir = u32(sub + 8), e = look(dir, 0x9003), z = look(dir, 0x9011), m = e !== null && /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)/.exec(text(e)); if (!m) return null; const zone = z !== null && /^[+-]\d\d:\d\d/.exec(text(z))?.[0], t = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}${zone || '+05:00'}`); return isNaN(t) ? null : t;
  } catch { return null; }
}
// What a chosen photo means for this month: { at, taken }, or null when the person would rather take another one.
export async function whenTaken(file) {
  const now = new Date(), t = await takenAt(file); if (!t || t > now) return { at: now.toISOString(), taken: null }; if (monthAt(t) === monthAt(now)) return { at: t.toISOString(), taken: t };
  return await ask(`This photo is from ${monthName(monthAt(t), true)}`, `Do you want to use it for ${monthName(monthAt(now))}?`, 'Use it', 'Choose another') ? { at: now.toISOString(), taken: t } : null;
}
export const dayTime = d => d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Indian/Maldives' });
// Both ways to a photo. on(file, old): old is true for the gallery.
export function pickers(on) {
  const one = (old, a) => { const f = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const p = f.files[0]; f.value = ''; if (p) on(p, old); }, ...a }); return f; }, cam = one(false, { capture: 'environment' }), pic = one(true, {});
  return { files: [cam, pic], camera: () => cam.click(), gallery: () => pic.click(), choice: (t = 'Take the photo') => h('.tk8', {}, h('button', { type: 'button', onclick: () => cam.click() }, icon('cam', 28), h('b', {}, t)), h('button', { type: 'button', onclick: () => pic.click() }, icon('image', 28), h('b', {}, 'From gallery'))) };
}
