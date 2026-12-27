// Photos from phones hold the place and the phone's name. Only the picture itself is kept.
export function bareJpeg(b) {
  if (!(b.length > 500 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return null; const out = [b.subarray(0, 2)]; let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) { const k = b[i + 1]; if (k === 0xff) { i++; continue; } if (k === 0xda) { out.push(b.subarray(i)); return Buffer.concat(out); } const n = b.readUInt16BE(i + 2); if (n < 2 || i + 2 + n > b.length) return null; if (!(k >= 0xe1 && k <= 0xef && k !== 0xee) && k !== 0xfe) out.push(b.subarray(i, i + 2 + n)); i += 2 + n; }
  return null;
}
