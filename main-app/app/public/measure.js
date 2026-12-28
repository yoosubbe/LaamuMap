// Small sums about drives. The browser and the server both use them.
export const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), half = L => L.length ? [...L].sort((a, b) => a - b)[L.length >> 1] : null;
// A place every 4 metres, without the shaking of the GPS.
export function even(T, step) {
  const O = [T[0]]; let left = step; for (let i = 1; i < T.length; i++) { const l = far(T[i - 1], T[i]); let s = left; for (; s <= l; s += step) O.push([0, 1].map(k => T[i - 1][k] + (T[i][k] - T[i - 1][k]) * s / l)); left = s - l; } O.push(T.at(-1));
  return O.map((_, i) => { const w = Math.min(3, i, O.length - 1 - i), s = [0, 0]; for (let k = -w; k <= w; k++) { s[0] += O[i + k][0]; s[1] += O[i + k][1]; } return s.map(v => v / (2 * w + 1)); });
}
