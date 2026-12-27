// Reads printed text from a photo, on this computer only. Runs in its own process, so its memory is given back afterwards.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import jpeg from 'jpeg-js';
import * as ort from './ort.node.min.mjs';
const here = import.meta.dirname, at = f => path.join(here, f);
ort.env.wasm.wasmPaths = { mjs: pathToFileURL(at('ort-wasm-simd-threaded.mjs')).href, wasm: pathToFileURL(at('ort-wasm-simd-threaded.wasm')).href }; ort.env.wasm.numThreads = Math.max(1, Math.min(4, os.availableParallelism()));
const STRETCH = 1.15, INSET = .4, born = Date.now();
const tell = p => process.send?.(p);

export async function readPhoto(file, step = tell) {
  const I = jpeg.decode(fs.readFileSync(file), { useTArray: true, maxMemoryUsageInMB: 700, maxResolutionInMP: 30, formatAsRGBA: true }), { width: iw, height: ih, data: D } = I;
  const px = (x, y, c) => { x = x < 0 ? 0 : x > iw - 1.001 ? iw - 1.001 : x; y = y < 0 ? 0 : y > ih - 1.001 ? ih - 1.001 : y; const a = x | 0, b = y | 0, u = x - a, v = y - b, i = (b * iw + a) * 4 + c, j = i + iw * 4; return (D[i] * (1 - u) + D[i + 4] * u) * (1 - v) + (D[j] * (1 - u) + D[j + 4] * u) * v; };
  const load = f => ort.InferenceSession.create(fs.readFileSync(at(f)), { executionProviders: ['wasm'] });
  /* where the words are */
  const k = Math.min(1, 2560 / Math.max(iw, ih)), W = Math.max(32, Math.round(iw * k / 32) * 32), H = Math.max(32, Math.round(ih * k / 32) * 32), mean = [.485, .456, .406], std = [.229, .224, .225];
  // In strips that overlap, so a small server has enough memory.
  step(.03); const det = await load('det.onnx'), P = new Float32Array(W * H), SH = Math.min(H, 640), EDGE = 64;
  for (let y0 = 0; ;) {
    const T = new Float32Array(3 * W * SH); for (let y = 0; y < SH; y++) for (let x = 0; x < W; x++) { const sx = (x + .5) * iw / W - .5, sy = (y + y0 + .5) * ih / H - .5; for (let c = 0; c < 3; c++) T[c * W * SH + y * W + x] = (px(sx, sy, 2 - c) / 255 - mean[c]) / std[c]; }
    const r = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', T, [1, 3, SH, W]) }), o = r[det.outputNames[0]].data, a = y0 ? EDGE : 0; for (let y = a; y < SH; y++) P.set(o.subarray(y * W, (y + 1) * W), (y + y0) * W);
    step(.03 + .4 * (y0 + SH) / H); if (y0 + SH >= H) break; y0 = Math.min(H - SH, y0 + SH - 2 * EDGE);
  }
  await det.release();
  const on = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (P[y * W + x] > .3) { const i = y * W + x; on[i] = 1; if (x + 1 < W) on[i + 1] ||= 1; if (y + 1 < H) { on[i + W] ||= 1; if (x + 1 < W) on[i + W + 1] ||= 1; } }
  const seen = new Uint8Array(W * H), st = new Int32Array(W * H), boxes = [];
  for (let s = 0; s < W * H; s++) if (on[s] && !seen[s]) {
    let n = 0, sum = 0, cnt = 0; const pts = []; st[n++] = s; seen[s] = 1; while (n) { const i = st[--n], x = i % W, y = (i - x) / W; sum += P[i]; cnt++; let edge = false; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= W || Y >= H || !on[Y * W + X]) { edge = true; continue; } const j = Y * W + X; if (!seen[j]) { seen[j] = 1; st[n++] = j; } } if (edge) pts.push([x, y]); }
    if (cnt < 12 || sum / cnt < .45) continue; const b = rect(pts); if (Math.min(b.w, b.h) < 3) continue; const g = b.w * b.h * 1.6 / (2 * (b.w + b.h)); b.w += 2 * g; b.h += 2 * g; boxes.push(b);
  }
  /* what they say */
  const rec = await load('rec.onnx'), C = ['', ...fs.readFileSync(at('chars.txt'), 'utf8').split('\n'), ' '], out = []; let done = 0;
  const look = async (b, wide) => {
    const w = Math.max(16, Math.min(1900, Math.ceil(48 * b.w / b.h * wide))), zw = Math.max(w, 64), Z = new Float32Array(3 * 48 * zw), ca = Math.cos(b.a), sa = Math.sin(b.a);
    for (let y = 0; y < 48; y++) for (let x = 0; x < w; x++) { const u = ((x + .5) / w - .5) * b.w, v = ((y + .5) / 48 - .5) * b.h, X = (b.x + u * ca - v * sa) * iw / W, Y = (b.y + u * sa + v * ca) * ih / H; for (let c = 0; c < 3; c++) Z[c * 48 * zw + y * zw + x] = px(X, Y, 2 - c) / 127.5 - 1; }
    const r = (await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', Z, [1, 3, 48, zw]) }))[rec.outputNames[0]], [, L, N] = r.dims, d = r.data; let last = 0, t = '', p = 0, m = 0; const at = []; for (let i = 0; i < L; i++) { let q = 0, bv = -1; for (let j = 0; j < N; j++) { const v = d[i * N + j]; if (v > bv) { bv = v; q = j; } } if (q && q !== last) { t += C[q] ?? ''; at.push((i + .5) / L * zw); p += bv; m++; } last = q; }
    return { t, at, Z, zw, w, s: m ? p / m : 0 };
  };
  // Every word is read twice, the second time stretched and a little narrower, without the lines of the table. Where the two do not agree, a person looks.
  for (const b of boxes.sort((a, c) => c.w / c.h - a.w / a.h)) {
    const one = await look(b, 1); if (one.t) { const two = b.w > b.h * 2 && Date.now() - born < 55000 ? await look({ ...b, w: b.w - Math.min(b.w * .12, b.h * INSET) }, STRETCH) : one, flat = t => t.replace(/\s/g, '').normalize('NFKC'); out.push({ t: spaced(one.t, one.at, one.Z, one.zw, one.w), ...(flat(two.t) !== flat(one.t) && { o: two.t }), s: one.s, x: b.x / W, y: b.y / H * ih / iw, w: b.w / W, h: b.h / W, a: b.a }); } if (++done % 8 === 0) step(.45 + .55 * done / boxes.length);
  }
  return out;
}
// The reader joins words ("SEAVIEW"). A wide empty strip between two letters is a space.
function spaced(t, at, Z, zw, w) {
  const ch = [...t]; if (ch.length !== at.length || ch.length < 4 || !/[A-Za-z]{3}/.test(t)) return t; const ink = new Float32Array(w); let top = -1, low = 1; for (let i = 0; i < w; i++) { let mn = 1, mx = -1; for (let y = 8; y < 40; y++) { const v = Z[48 * zw + y * zw + i]; if (v < mn) mn = v; if (v > mx) mx = v; } ink[i] = mn; if (mx > top) top = mx; if (mn < low) low = mn; } const cut = low + (top - low) * .62;
  const g = []; for (let i = 1; i < ch.length; i++) { let best = 0, run = 0; for (let x = Math.max(0, Math.floor(at[i - 1])); x <= Math.min(w - 1, Math.ceil(at[i])); x++) { run = ink[x] > cut ? run + 1 : 0; if (run > best) best = run; } g.push(best); }
  let r = ch[0]; for (let i = 1; i < ch.length; i++) r += (g[i - 1] >= (/\d/.test(ch[i]) ? 7 : 8) && ch[i] !== ' ' && ch[i - 1] !== ' ' && !(/\d/.test(ch[i]) && /\d/.test(ch[i - 1])) ? ' ' : '') + ch[i]; return r;
}
// The smallest turned box around the points of one word.
function rect(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = Q => { const r = []; for (const p of Q) { while (r.length > 1 && cr(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; }, h = [...half(P), ...half([...P].reverse())]; let best = null;
  for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length], a = Math.atan2(q[1] - p[1], q[0] - p[0]), c = Math.cos(a), s = Math.sin(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of h) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; } const A = (x1 - x0) * (y1 - y0); if (!best || A < best.A) best = { A, a, u: (x0 + x1) / 2, v: (y0 + y1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1, c, s }; }
  if (!best) return { x: P[0][0], y: P[0][1], w: 1, h: 1, a: 0 }; let { a, w, h: hh } = best; const x = best.u * best.c - best.v * best.s, y = best.u * best.s + best.v * best.c; if (w < hh * 1.0) { [w, hh] = [hh, w]; a += Math.PI / 2; } a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > Math.PI / 2) a -= Math.PI; if (a <= -Math.PI / 2) a += Math.PI;
  // A single letter is taller than wide. It still stands upright.
  if (Math.abs(a) > Math.PI / 4) { [w, hh] = [hh, w]; a += a > 0 ? -Math.PI / 2 : Math.PI / 2; } return { x, y, w, h: hh, a };
}
if (process.argv[2]) { const [, , f, o] = process.argv; try { fs.writeFileSync(o, JSON.stringify({ words: await readPhoto(f) })); process.exit(0); } catch (e) { fs.writeFileSync(o, JSON.stringify({ error: String(e.message ?? e) })); process.exit(0); } }
