// Counts an electricity bill the way the printed bill does. Used by the server and on the phone.
const r2 = v => Math.round((v + Number.EPSILON * Math.sign(v)) * 100 + 1e-7 * Math.sign(v)) / 100;
export const priceFor = (prices, month) => { const L = [...prices ?? []].sort((a, b) => a.from < b.from ? -1 : 1); return L.filter(p => p.from <= month).at(-1) ?? L[0]; };
// Steps are for 30 days and grow with the days between the two readings.
export function bill(kwh, days, p, { fee = false, months = 1 } = {}) {
  if (!p || !(kwh >= 0) || !(days > 0)) return null;
  let left = r2(kwh), from = 0; const lines = [];
  for (const [to, price] of p.steps) { const size = r2((to - from) * days / 30), q = Math.min(left, size); if (q > 0) lines.push({ units: `${from ? from + 1 : 0}-${to}`, kwh: r2(q), price, sum: r2(r2(q) * price) }); left = r2(left - q); from = to; if (left <= 0) break; }
  if (left > 0) { if (p.above == null) return { missing: from }; lines.push({ units: `Above ${from}`, kwh: left, price: p.above, sum: r2(left * p.above) }); }
  const energy = r2(lines.reduce((s, l) => s + l.sum, 0)), discount = r2(kwh * (p.discount || 0)), fixed = fee ? r2((p.fee || 0) * months) : 0;
  return { lines, energy, discount, fee: fixed, total: r2(energy - discount + fixed), days };
}
// Days between two times, counted by the date in the Maldives.
const day = t => Math.floor((new Date(t).getTime() + 5 * 36e5) / 864e5);
export const daysBetween = (a, b) => Math.max(1, day(b) - day(a));
export const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
// Electricity counts whole units: what stands after the dot is cut off.
export const units = (m, v) => v == null || (m.k ?? m.kind) !== 'electricity' ? v : typeof v === 'number' ? Math.trunc(v) : String(v).replace(/\..*$/, '');
// Use and bill between a reading and the one before it. last and now: { m, v, at }. cut: only whole units, for electricity.
export const between = (last, now, prices, fee, cut) => { if (!last) return null; const used = cut ? Math.trunc(now.v) - Math.trunc(last.v) : Math.round((now.v - last.v) * 1e4) / 1e4, days = daysBetween(last.at, now.at), months = Math.max(1, monthsBetween(last.m, now.m)); return { used, days, months, bill: used >= 0 ? bill(used, days, priceFor(prices, now.m), { fee, months }) : null }; };
