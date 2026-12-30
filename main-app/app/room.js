// Is there empty land? His words: "if there is empty area for the blocks to move, the app can move it" (2.25.0). Only works it out. Everything is in metres on the drawing.
// A block that would come to lie on another block, or into the sea, stays where it is and becomes a question. Around it the drawing moves less and less, so that no road is torn or closed.
export const ROOM = { most: 15, beach: 5, sea: .25, soft: 6, tries: 10 }; // square metres that do not count, metres over the shore that do not count (neither line is that exact), the part of a block that lies in the sea already: then the shore does not know this land (filled up later) and is not asked, how gently the move grows around a block that stays
const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
// Every square metre in a shape: f(x, y) with whole numbers. A list of rings is one shape with holes.
function cells(R, f, [x0, y0, x1, y1]) {
  const [, lo, , hi] = boxOf(R.flat()); for (let y = Math.max(y0, Math.ceil(lo - .5)); y <= Math.min(y1, Math.floor(hi - .5)); y++) {
    const X = [], v = y + .5; for (const p of R) for (let i = 0, k = p.length - 1; i < p.length; k = i++) if ((p[i][1] > v) !== (p[k][1] > v)) X.push(p[k][0] + (v - p[k][1]) / (p[i][1] - p[k][1]) * (p[i][0] - p[k][0]));
    X.sort((a, b) => a - b); for (let i = 1; i < X.length; i += 2) for (let x = Math.max(x0, Math.ceil(X[i - 1] - .5)); x <= Math.min(x1, Math.floor(X[i] - .5)); x++) f(x, y);
  }
}
// K: the blocks that stay, [x0, y0, x1, y1, r]: the move is nothing there and all of it from r metres on.
export const calm = (move, K) => !K?.length ? move : (x, y) => { let w = 1; for (const [a, b, c, d, r] of K) { const e = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d)) / r; if (e < 1) w = Math.min(w, e * e * (3 - 2 * e)); } if (!w) return [0, 0]; const m = move(x, y); return [m[0] * w, m[1] * w]; };
// S: plots, B: blocks as lists of their numbers, shore: the rings of the land, or none. Gives a check: to, the same plots after a move.
// It says stay: the numbers of the blocks that move and have no room, over: the square metres where they would lie on something, [x, y, how many beside each other].
export function rooms(S, B, shore = []) {
  const look = (P, land, b, spots) => {
    const w = b[2] - b[0] + 2, h = b[3] - b[1] + 2, all = [b[0], b[1], b[2] + 1, b[3] + 1], own = new Uint16Array(w * h), N = new Map(); B.forEach((L, i) => { for (const k of L) cells([P[k]], (x, y) => { const c = (y - b[1]) * w + x - b[0], o = own[c]; if (land && !land[c]) { N.set('s' + i, (N.get('s' + i) ?? 0) + 1); spots?.push(['s' + i, x, y]); } if (o && o !== i + 1) { const q = Math.min(o - 1, i) + ' ' + Math.max(o - 1, i); N.set(q, (N.get(q) ?? 0) + 1); spots?.push([q, x, y]); } own[c] = i + 1; }, all); }); return N; };
  const ground = b => { if (!shore.length) return null; const w = b[2] - b[0] + 2, h = b[3] - b[1] + 2, L = new Uint8Array(w * h), put = (x, y) => { if (x >= b[0] && y >= b[1] && x < b[0] + w && y < b[1] + h) L[(y - b[1]) * w + x - b[0]] = 1; }, e = ROOM.beach; cells(shore, put, [b[0], b[1], b[2] + 1, b[3] + 1]);
    for (const r of shore) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2)); for (let j = 0; j < n; j++) { const x = p[0] + (q[0] - p[0]) * j / n, y = p[1] + (q[1] - p[1]) * j / n; if (x < b[0] - 9 || y < b[1] - 9 || x > b[2] + 9 || y > b[3] + 9) continue; for (let u = -e; u <= e; u++) for (let v = -e; v <= e; v++) if (u * u + v * v <= e * e) put(Math.floor(x) + u, Math.floor(y) + v); } } return L; };
  let known = null;
  return to => {
    const b = boxOf([...S.flat(), ...to.flat()]).map(Math.floor), same = known && known.b.every((v, i) => v === b[i]); if (!same) { const land = ground(b); const old = [], was = look(S, land, b, old), size = B.map(L => L.reduce((n, k) => { cells([S[k]], () => n++, [b[0], b[1], b[2] + 1, b[3] + 1]); return n; }, 0)); known = { b, land, was, old: new Set(old.map(g => g.join())), filled: new Set(B.flatMap((_, i) => (was.get('s' + i) ?? 0) > size[i] * ROOM.sea ? ['s' + i] : [])) }; }
    const G = [], N = look(to, known.land, b, G), bad = new Set([...N].filter(([k, n]) => !known.filled.has(k) && n > (known.was.get(k) ?? 0) + ROOM.most).map(([k]) => k)), moves = i => B[i].some(k => S[k].some((p, j) => Math.hypot(p[0] - to[k][j][0], p[1] - to[k][j][1]) > .05)), stay = new Set(); for (const k of bad) for (const i of k[0] === 's' ? [+k.slice(1)] : k.split(' ').map(Number)) if (moves(i)) stay.add(i);
    const over = G.filter(g => bad.has(g[0]) && !known.old.has(g.join())).map(g => g.slice(1)).sort((a, b) => a[1] - b[1] || a[0] - b[0]), O = []; for (const [x, y] of over) { const o = O.at(-1); if (o && o[1] === y && o[0] + o[2] === x) o[2]++; else if (!(o && o[1] === y && x < o[0] + o[2])) O.push([x, y, 1]); } return { stay: [...stay], over: O };
  };
}
// All together, for one bend. move: the smooth move, blocks: what fitting.js says about each block, affine: from fitting.js. Gives K, stay, over and the blocks as they move now.
export function fitIn(S, B, move, blocks, shore, affine) {
  const check = rooms(S, B, shore), by = new Map(); B.forEach((L, i) => L.forEach(k => by.set(k, i))); const put = (F, A) => S.map((p, k) => { const b = A[by.get(k)]; return p.map(([x, y]) => { if (!b || b.long) { const m = F(x, y); return [x + m[0], y + m[1]]; } const { m, T } = b; return [m[0] + T[0] * (x - m[0]) + T[1] * (y - m[1]) + T[4], m[1] + T[2] * (x - m[0]) + T[3] * (y - m[1]) + T[5]]; }); });
  const first = check(put(move, blocks)), stay = new Set(first.stay); if (!stay.size) return { K: [], stay: [], over: [], blocks };
  for (let n = 0; ; n++) {
    if (n === ROOM.tries) B.forEach((_, i) => stay.add(i)); // no way found: nothing moves
    const K = [...stay].map(i => { const Q = B[i].flatMap(k => S[k]); return [...boxOf(Q), Math.max(30, blocks[i].far * ROOM.soft)]; }), F = calm(move, K), now = blocks.map((b, i) => { const Q = B[i].flatMap(k => S[k]); if (stay.has(i)) return { ...b, T: [1, 0, 0, 1, 0, 0], long: false, far: 0, clear: Math.min(b.clear, .2) }; let left = 0, far = 0; for (const p of Q) { const a = move(...p), c = F(...p); left = Math.max(left, Math.hypot(a[0] - c[0], a[1] - c[1])); far = Math.max(far, Math.hypot(...c)); } return left < .01 ? b : { ...b, ...affine(Q, F), far, clear: left > 4.5 ? Math.min(b.clear, .2) : b.clear }; });
    if (n === ROOM.tries) return { K, stay: [...stay], over: first.over, blocks: now }; const more = check(put(F, now)).stay.filter(i => !stay.has(i)); if (!more.length) return { K, stay: [...stay], over: first.over, blocks: now }; more.forEach(i => stay.add(i));
  }
}
