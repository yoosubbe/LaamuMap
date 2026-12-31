// Reads the number of a meter from the part of a photo that a person put in the frame. A small reader that only knows screens and number wheels,
// trained on drawn pictures of meters. Runs in its own process, like read.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import jpeg from 'jpeg-js';
import * as ort from './ort.node.min.mjs';
const here = import.meta.dirname, at = f => path.join(here, f), H = 64, W = 256, K = 64, SAYS = '0123456789.';
// The picture is a little wider and higher than the frame, by this part of the frame on every side. frame.js cuts it so.
const EDGE = .15;
ort.env.wasm.wasmPaths = { mjs: pathToFileURL(at('ort-wasm-simd-threaded.mjs')).href, wasm: pathToFileURL(at('ort-wasm-simd-threaded.wasm')).href }; ort.env.wasm.numThreads = Math.max(1, Math.min(4, os.availableParallelism()));

// Gives [{ t, p }]: every number that was read, and how sure (0 to 1, all windows together), the best first.
export async function readMeter(file) {
  const I = jpeg.decode(fs.readFileSync(file), { useTArray: true, maxMemoryUsageInMB: 200, maxResolutionInMP: 12, formatAsRGBA: true }), frame = I.width / (1 + 2 * EDGE), sizes = [I];
  // Each size is half of the one before, so a big window is not read from single points.
  while (sizes.length < 4) { const a = sizes.at(-1), width = a.width >> 1, height = a.height >> 1; if (width < 64 || height < 16) break; const data = new Uint8Array(width * height * 4); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) { const i = (y * 2 * a.width + x * 2) * 4 + c; data[(y * width + x) * 4 + c] = (a.data[i] + a.data[i + 4] + a.data[i + a.width * 4] + a.data[i + a.width * 4 + 4]) / 4; } sizes.push({ width, height, data }); }
  const L = []; for (const z of [.82, .97, 1.13, 1.32]) for (const a of [-.08, 0, .08]) for (const dx of [-.05, .05]) for (const dy of [-.1, .1]) { const w = frame * z; L.push([I.width / 2 + dx * w, I.height / 2 + dy * w * H / W, w, a]); }
  const net = await ort.InferenceSession.create(fs.readFileSync(at('meter.onnx')), { executionProviders: ['wasm'] }), says = new Map();
  for (let b = 0; b < L.length; b += 16) {
    const B = L.slice(b, b + 16), T = new Float32Array(B.length * 3 * H * W);
    B.forEach(([X, Y, w, a], n) => {
      let k = w / W, s = 0; while (k > 1.5 && s < sizes.length - 1) { k /= 2; s++; } const { width, height, data } = sizes[s], x0 = X / 2 ** s, y0 = Y / 2 ** s, ca = Math.cos(a) * k, sa = Math.sin(a) * k, o = n * 3 * H * W, N = 3 * H * W; let sum = 0, sq = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x + .5 - W / 2, v = y + .5 - H / 2, fx = Math.max(0, Math.min(width - 1.001, x0 + u * ca - v * sa - .5)), fy = Math.max(0, Math.min(height - 1.001, y0 + u * sa + v * ca - .5)), ix = fx | 0, iy = fy | 0, e = fx - ix, f = fy - iy; for (let c = 0; c < 3; c++) { const i = (iy * width + ix) * 4 + c, j = i + width * 4, q = (data[i] * (1 - e) + data[i + 4] * e) * (1 - f) + (data[j] * (1 - e) + data[j + 4] * e) * f; T[o + (c * H + y) * W + x] = q; sum += q; sq += q * q; } }
      const mean = sum / N, dev = Math.sqrt(Math.max(0, sq / N - mean * mean)) + 4; for (let i = 0; i < N; i++) T[o + i] = (T[o + i] - mean) / dev;
    });
    const y = (await net.run({ x: new ort.Tensor('float32', T, [B.length, 3, H, W]) })).y.data;
    for (let n = 0; n < B.length; n++) { let t = '', p = 1, was = 0; for (let j = 0; j < K; j++) { const i = (n * K + j) * 12; let best = 0; for (let c = 1; c < 12; c++) if (y[i + c] > y[i + best]) best = c; p *= y[i + best]; if (best && best !== was) t += SAYS[best - 1]; was = best; } if (/^\d{2,9}(\.\d{0,4})?$/.test(t)) { t = t.replace(/\.$/, ''); says.set(t, (says.get(t) ?? 0) + p / L.length); } }
  }
  await net.release(); return [...says].map(([t, p]) => ({ t, p: Math.round(p * 1e5) / 1e5 })).sort((a, b) => b.p - a.p).slice(0, 40);
}
if (process.argv[2] && process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) { const [, , f, o] = process.argv; try { fs.writeFileSync(o, JSON.stringify({ words: await readMeter(f) })); } catch (e) { fs.writeFileSync(o, JSON.stringify({ error: String(e.message ?? e) })); } process.exit(0); }
