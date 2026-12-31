// The person puts the number of the meter in the frame: moves, zooms and turns the photo. Only what stands in the frame is read.
import { h, icon } from '../../kit.js';
// The picture that is sent is wider and higher than the frame, by this part of it on every side. The same in ocr/meter.mjs.
const EDGE = .15, WIDE = 1300;
// src: a photo as a file or an address. was: how the photo stood the last time. Gives { jpg, was }, or null when the person wants to type.
export async function frame(src, { was = null, title = 'Put the number in the frame' } = {}) {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src), img = h('img', { alt: '', draggable: false }), free = () => { if (url !== src) URL.revokeObjectURL(url); };
  try { await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); } catch { free(); throw Error('This photo could not be opened. Take it again.'); }
  return new Promise(done => {
    const hole = h('i.hole9'), stage = h('.stg9', {}, img, hole), nw = img.naturalWidth, nh = img.naturalHeight, before = document.activeElement; let S = null, F = null;
    // x, y: the middle of the photo from the middle of the frame. s: its size. a: how far it is turned.
    const draw = () => {
      const wide = F.w * .7 / nw, most = F.w * 16 / nw; S.s = Math.max(Math.min(wide, most), Math.min(most, S.s)); const c = Math.cos(S.a), n = Math.sin(S.a), w = nw * S.s / 2, t = nh * S.s / 2, u = Math.max(-w, Math.min(w, S.x * c + S.y * n)), v = Math.max(-t, Math.min(t, S.y * c - S.x * n)); S.x = u * c - v * n; S.y = u * n + v * c;
      img.style.transform = `translate(${F.x + S.x - nw / 2}px,${F.y + S.y - nh / 2}px) rotate(${S.a}rad) scale(${S.s})`;
    };
    const fit = () => { const a = stage.getBoundingClientRect(), b = hole.getBoundingClientRect(), old = F; if (!b.width) return; F = { w: b.width, h: b.height, x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 }; if (!S) S = was ? { x: was.x * F.w, y: was.y * F.w, s: was.s * F.w, a: was.a } : { x: 0, y: 0, s: a.width / nw, a: 0 }; else if (old) for (const k of ['x', 'y', 's']) S[k] *= F.w / old.w; draw(); };
    // Moves, turns and zooms around one spot, so what is under the fingers stays there.
    const turn = (px, py, qx, qy, k, a) => { const wide = F.w * .7 / nw, most = F.w * 16 / nw; k = Math.max(Math.min(wide, most), Math.min(most, S.s * k)) / S.s; const c = Math.cos(a) * k, n = Math.sin(a) * k, x = S.x - px, y = S.y - py; S = { x: qx + x * c - y * n, y: qy + x * n + y * c, s: S.s * k, a: S.a + a }; draw(); }, P = new Map(), spot = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - F.x, e.clientY - r.top - F.y]; };
    stage.addEventListener('pointerdown', e => { e.preventDefault(); if (e.isPrimary) P.clear(); if (P.size < 2) { P.set(e.pointerId, spot(e)); try { stage.setPointerCapture(e.pointerId); } catch { } } });
    stage.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return; const q = spot(e), o = [...P].find(([i]) => i !== e.pointerId)?.[1]; P.set(e.pointerId, q);
      if (!o) return turn(...p, ...q, 1, 0); const l = Math.hypot(p[0] - o[0], p[1] - o[1]), m = Math.hypot(q[0] - o[0], q[1] - o[1]); if (l < 12 || m < 12) return; let a = Math.atan2(q[1] - o[1], q[0] - o[0]) - Math.atan2(p[1] - o[1], p[0] - o[0]); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; turn(...o, ...o, m / l, a);
    });
    for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, e => P.delete(e.pointerId));
    // An iPhone can take a finger away without a word. A finger from before must not stay, or the next one zooms instead of moving the photo.
    for (const k of ['touchstart', 'touchend', 'touchcancel']) stage.addEventListener(k, e => { if (e.touches.length < P.size) for (const i of [...P.keys()].slice(0, P.size - e.touches.length)) P.delete(i); }, { passive: true });
    stage.addEventListener('wheel', e => { e.preventDefault(); const p = spot(e); turn(...p, ...p, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 300), 0); }, { passive: false });
    const by = (k, a) => () => turn(0, 0, 0, 0, k, a), tool = (label, text, f) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: f }, text);
    const end = v => { look.disconnect(); page.remove(); free(); before?.isConnected && before.focus?.({ preventScroll: true }); done(v); };
    const cut = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), k = WIDE / (F.w * (1 + 2 * EDGE)); c.width = WIDE; c.height = Math.round(F.h * (1 + 2 * EDGE) * k); g.fillStyle = '#777'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
      g.translate(c.width / 2, c.height / 2); g.scale(k, k); g.translate(S.x, S.y); g.rotate(S.a); g.scale(S.s, S.s); g.drawImage(img, -nw / 2, -nh / 2); end({ jpg: c.toDataURL('image/jpeg', .85), was: { x: S.x / F.w, y: S.y / F.w, s: S.s / F.w, a: S.a } });
    };
    const KEYS = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    const page = h('.frm9', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabIndex: -1, onkeydown: e => {
      e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return end(null); } if (KEYS[e.key]) { e.preventDefault(); return turn(0, 0, ...KEYS[e.key], 1, 0); } if ('+='.includes(e.key)) return by(1.15, 0)(); if (e.key === '-') return by(1 / 1.15, 0)(); if (e.key === 'Enter' && e.target === page) { e.preventDefault(); return cut(); }
      if (e.key === 'Tab') { const B = [...page.querySelectorAll('button')], i = B.indexOf(document.activeElement); e.preventDefault(); B[(i + (e.shiftKey ? -1 : 1) + B.length) % B.length].focus(); }
    } }, h('.top9', {}, h('div', {}, h('b', {}, title), h('small', {}, matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Move the photo with the mouse, zoom with the wheel, turn with the arrows below.' : 'Move the photo with one finger. Zoom and turn it with two.')), h('button.rb', { type: 'button', 'aria-label': 'Close, type it myself', onclick: () => end(null) }, icon('x', 21))), stage,
      h('.tol9', {}, tool('Turn to the left', '↺', by(1, -Math.PI / 36)), tool('Smaller', '−', by(1 / 1.2, 0)), tool('Bigger', '+', by(1.2, 0)), tool('Turn to the right', '↻', by(1, Math.PI / 36))),
      h('.bot9', {}, h('button.btn', { type: 'button', onclick: cut }, icon('check'), 'Read the number'), h('button.link', { type: 'button', onclick: () => end(null) }, 'Type it myself')));
    const look = new ResizeObserver(fit); document.body.append(page); look.observe(stage); fit(); page.focus();
  });
}
