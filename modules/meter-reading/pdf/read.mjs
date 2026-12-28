// Reads the printed meter lists (Pre Reading List) from a PDF, on this computer only. Runs in its own process, like the reader for photos.
// Use: node read.mjs list.pdf out.json
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const HEAD = [['n', /^vo\s*#?$/i], ['sub', /^ac\s*no/i], ['addr', /^consumer|^address/i], ['type', /^cat/i], ['no', /^meter\s*no/i]];
const mid = i => i.x + i.w / 2;

// The items of one page: { t, x, y, w }, y grows upwards. at: where the columns are, from the page before when this one has no heading.
export function pageRows(I, at) {
  const H = {}; for (const [k, re] of HEAD) { const e = I.find(i => re.test(i.t)); if (e) H[k] = e; }
  if (HEAD.every(([k]) => H[k])) { const near = (re, y) => I.filter(i => re.test(i.t) && Math.abs(i.y - y) < 16 && i.x > H.no.x).sort((a, b) => a.x - b.x), D = near(/^date$/i, H.no.y), R = near(/^read(ing)?$/i, H.no.y); if (D[0] && R[0]) at = { sub: H.sub.x, addr: H.addr.x, type: H.type.x, no: H.no.x, date: mid(D[0]), read: mid(R[0]), next: D[1] ? mid(D[1]) : Infinity, top: Math.min(H.no.y, D[0].y) }; } else if (at) at = { ...at, top: Infinity };
  if (!at) return { rows: [] };
  const col = i => { if (i.x < at.sub - 9) return 'n'; if (i.x < at.addr - 9) return 'sub'; if (i.x < at.type - 6) return 'addr'; if (i.x < at.no - 4) return 'type'; const c = mid(i); if (c < (at.no + 60 + at.date) / 2 && i.x < at.date - 24) return 'no'; if (c < (at.date + at.read) / 2) return 'date'; return c < (at.read + at.next) / 2 ? 'read' : 'new'; };
  const B = I.filter(i => i.y < at.top - 4), P = B.filter(i => col(i) === 'n' && /^\d{1,5}$/.test(i.t) && B.some(o => col(o) === 'sub' && /^\d{6,}$/.test(o.t) && Math.abs(o.y - i.y) < 3)).sort((a, b) => b.y - a.y);
  // What stands under the last row is not a part of it.
  const end = Math.max(-1, ...B.filter(i => /^(page:|print|total count|dc:|checked by|sign:)/i.test(i.t)).map(i => i.y));
  const rows = P.map((p, k) => { const low = Math.max(end + 2, P[k + 1] ? P[k + 1].y + 3 : p.y - 34), L = B.filter(i => i.y < p.y + 3 && i.y >= low).sort((a, b) => Math.abs(a.y - b.y) > 3 ? b.y - a.y : a.x - b.x), get = c => L.filter(i => col(i) === c).map(i => i.t); let type = get('type').join(''), no = get('no').join('');
    // A long category touches the meter number, and can come as one piece with it.
    const m = /^(STELCO|MSQ)\s*(\S.*)$/i.exec(type); if (m && !no) { type = m[1]; no = m[2]; } return { n: +p.t, sub: get('sub').join(''), addr: get('addr').join(' '), type, no, date: get('date')[0] ?? '', last: get('read').join('') }; });
  return { rows, at };
}
// A scanner puts every page in the PDF as one JPEG. Those can be taken out as they are. At most 12, the same as photos of a list.
export function pictures(data) {
  const b = Buffer.from(data), out = []; let at = 0;
  while (out.length < 12 && (at = b.indexOf('DCTDecode', at)) >= 0) {
    const from = b.indexOf('stream', at), head = b.toString('latin1', Math.max(0, b.lastIndexOf(' obj', at)), from), a = from + (b[from + 6] === 13 ? 8 : 7), z = b.indexOf('endstream', a); if (from < 0 || z < 0) break; at = z;
    if (/\/Subtype\s*\/Image/.test(head) && !/FlateDecode/.test(head) && b[a] === 0xff && b[a + 1] === 0xd8 && +(/\/Width\s+(\d+)/.exec(head)?.[1] ?? 0) >= 600 && +(/\/Height\s+(\d+)/.exec(head)?.[1] ?? 0) >= 600) out.push(b.subarray(a, z).toString('base64'));
  }
  return out;
}
export async function readPdf(data) {
  const pdf = await import('./pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(import.meta.dirname, 'pdf.worker.min.mjs')).href; const doc = await pdf.getDocument({ data: new Uint8Array(data), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0 }).promise; if (doc.numPages > 200) throw Error('long');
  const rows = []; let at = null, title = '', total = null, words = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), I = (await page.getTextContent()).items.filter(i => i.str?.trim()).map(i => ({ t: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width })); words += I.length; page.cleanup();
    title ||= I.find(i => /pre\W*reading\s*list/i.test(i.t))?.t ?? ''; const r = pageRows(I, at); at = r.at ?? at; rows.push(...r.rows);
    const c = I.find(i => /^total\s*count/i.test(i.t)); if (c) { const v = /(\d+)\s*$/.exec(c.t)?.[1] ?? I.filter(i => /^\d+$/.test(i.t) && Math.abs(i.y - c.y) < 4 && i.x > c.x).sort((a, b) => a.x - b.x)[0]?.t; if (v) total = +v; }
  }
  return { title, total, rows, words, ...(!rows.length && { pages: pictures(data) }) };
}
if (process.argv[3]) { const [, , f, o] = process.argv; let r; try { r = await readPdf(fs.readFileSync(f)); } catch (e) { r = { error: String(e.message ?? e) }; } fs.writeFileSync(o, JSON.stringify(r)); process.exit(0); }
