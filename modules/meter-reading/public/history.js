// Old readings of a house: small table, bill amounts, and adding a month nobody read.
import { h, put, icon, api, toast, monthName, num, when, uuid, shrink, safe, sees, title } from '../../kit.js';
import { between } from './bill.js';
import { R, money, amount, thisMonth, shopOf } from './read.js';
const nm = m => { const k = m.kind === 'water' ? 'Water' : 'Electricity'; return m.label && m.label.toLowerCase() !== k.toLowerCase() ? m.label : k; }, unit = m => m.kind === 'water' ? 'm³' : 'kWh', step = (m, n) => { const d = new Date(m + '-15'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
const short = (m, y) => monthName(m).slice(0, 3) + (y ? ` ${m.slice(2, 4)}` : ''), dot = 'to approve';
// One row for each month, newest first. Readings added later wait until they are approved, and do not count before that.
function rowsOf(m) {
  const counts = r => r.s === 'accepted' || r.s === 'check' && !r.late, by = new Map(); for (const r of m.h) { const o = by.get(r.m); if (!o || counts(r) && (!counts(o) || o.s !== 'accepted' && r.s === 'accepted')) by.set(r.m, r); }
  const L = [...by.values()].sort((a, b) => a.m < b.m ? 1 : -1), C = L.filter(counts), out = [];
  for (const r of L) { const p = counts(r) && C.find(x => x.m < r.m), b = p && between({ m: p.m, v: p.v, at: p.at }, { m: r.m, v: r.v, at: r.at }, R.prices, m.fee && m.kind === 'electricity'); out.push({ ...r, ok: counts(r), b, last: p }); }
  const all = []; let above = thisMonth(); if (L[0]) for (let k = step(above, -1), i = 0; k > L[0].m && i < 6; k = step(k, -1), i++) all.push({ m: k, gap: true });
  out.forEach((r, i) => { all.push(r); const next = out[i + 1]; if (next) for (let k = step(r.m, -1), n = 0; k > next.m && n < 12; k = step(k, -1), n++) all.push({ m: k, gap: true }); });
  return { rows: all, C, one: C.length > 0 && L.length === C.length && C.length === 1 };
}
export const latest = m => { const { rows } = rowsOf(m), r = rows.find(x => x.ok); return r && { ...r, used: r.b?.used, sum: m.kind === 'water' ? null : r.b?.bill?.total ?? null }; };

// What stands with a meter in the window of its house: the last reading, and its amount.
export const rowText = m => { const l = latest(m); return m.hid && !l ? m.number : [m.number, l ? `${num(l.v)} in ${short(l.m)}` : 'No readings yet'].join(', '); };
export const rowEnd = m => { const l = latest(m), used = l?.used != null && `${num(l.used)} ${unit(m)}`; return used ? h('.rt', {}, h('b', {}, l.sum != null ? money(l.sum) : used), l.sum != null && h('small', {}, used)) : null; };
// All bills of the newest month together, when a house has several.
export function together(M2) {
  const L = M2.map(latest).filter(l => l?.sum != null), m = L.reduce((s, l) => l.m > s ? l.m : s, ''), T = L.filter(l => l.m === m);
  return T.length > 1 && h('.card.mrs', {}, h('.rw.sum', {}, h('span', {}, `Together, ${monthName(m)}`), h('b', {}, money(T.reduce((s, l) => s + l.sum, 0)))));
}

const FL = { lower: 'Lower than before', high: 'Unusually high', nolocation: 'No location', second: 'Second reading', far: 'Far from the house' };
const colour = n => ['#435d70', '#7a5200', '#0b6b57', '#8c3a2b', '#0a4fa8', '#5c5145', '#4d6b1f'][[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % 7];
export function historyCard(u, meters, id, ctx) {
  const m = meters.find(x => x.id === id) ?? meters[0]; if (!m) return ctx.back(); const mayAdd = !m.hid && (ctx.can('read') || ctx.can('check')) && !ctx.offline, { rows, one, C } = rowsOf(m), water = m.kind === 'water', body = h('tbody'), first = rows.slice(0, 7), redo = () => ctx.again(m.id);
  const several = meters.length > 1, tabs = several && h('.seg.mt2', { role: 'tablist' }, meters.map(x => h('button' + (x === m ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(x === m), onclick: () => historyCard(u, meters, x.id, ctx) }, icon(x.kind === 'water' ? 'drop' : 'bolt', 14), [shopOf(x, u), (!x.business || meters.some(y => y !== x && y.business === x.business && y.kind === x.kind)) && nm(x)].filter(Boolean).join(', ') || nm(x))));
  const line = r => {
    if (r.gap) return h('tr.ms1', {}, h('th', { scope: 'row' }, short(r.m)), h('td', { colSpan: water ? 3 : 4 }, h('div', {}, h('span.mi', {}, icon('warn', 14), 'Missing'), mayAdd && h('button.ad', { type: 'button', onclick: e => addForm(e.currentTarget.closest('tr'), r.m) }, icon('plus', 13), 'Add'))));
    const wait = r.late && r.s === 'check', tr = h('tr.rd' + (wait ? '.wtg' : ''), { tabIndex: 0, role: 'button', 'aria-expanded': 'false', onclick: () => detail(tr, r), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); detail(tr, r); } } }, h('th', { scope: 'row' }, short(r.m, r.m.slice(0, 4) !== thisMonth().slice(0, 4))), h('td', {}, num(r.v)), wait ? h('td', { colSpan: water ? 1 : 2 }, h('span.mi', {}, 'Waiting')) : [h('td', {}, r.b ? num(r.b.used) : ''), !water && h('td', {}, r.b?.bill?.total != null ? r.b.bill.total.toLocaleString('en', { minimumFractionDigits: 2 }) : '')], h('td.w', {}, h('div', {}, h('i.wa', { style: `background:${colour(r.by)}` }, r.by[0].toUpperCase()), h('span', {}, r.by), !wait && r.s === 'check' && h('em.dt1', { title: 'Needs checking' })))); return tr;
  };
  const detail = (tr, r) => {
    const n = tr.nextSibling; if (n?.classList?.contains('op')) { n.remove(); return tr.setAttribute('aria-expanded', 'false'); } body.querySelectorAll('.op').forEach(e => { e.previousSibling.setAttribute('aria-expanded', 'false'); e.remove(); }); tr.setAttribute('aria-expanded', 'true');
    const inf = (ic, ...t) => h('div', {}, icon(ic, 16), h('span', {}, t)), src = `/api/readings/${r.id}/photo`;
    tr.after(h('tr.op', {}, h('td', { colSpan: 5 }, r.photo && h('button.sm', { type: 'button', 'aria-label': 'Show the whole photo', onclick: () => sees('Photo of the meter', src) }, h('img', { src, alt: 'Photo of the meter', loading: 'lazy' })), h('.inf', {}, inf('clock', r.late ? `${new Date(r.at).toLocaleDateString('en-GB', { dateStyle: 'medium' })}, added later by ${r.by}` : `${when(r.at)}, by ${r.by}`), r.why && inf('note', r.why), r.cb && inf('check', `Approved by ${r.cb}`), r.lat != null ? h('div', {}, icon('pin', 16), h('a', { href: `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`, target: '_blank', rel: 'noopener' }, 'Open the place in Google Maps')) : !r.late && inf('pin', r.nl ?? 'No location'), r.s === 'check' && inf('warn', r.late ? `Waiting ${dot}` : `To check: ${(r.f ?? []).map(f => FL[f] ?? f).join(', ')}`)), !water && r.b && amount(r.b))));
  };
  const addForm = (tr, month) => {
    body.querySelectorAll('.ad1,.ad2').forEach(e => e.remove()); body.querySelectorAll('tr[hidden]').forEach(e => e.hidden = false); let photo = null; const lo = C.find(x => !month || x.m < month), hi = [...C].reverse().find(x => !month || x.m > month), end = month ? new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).toISOString().slice(0, 10) : step(C[0].m, -1) + '-28', max = month ? end : new Date(Date.parse(C[0].m + '-01') - 864e5).toISOString().slice(0, 10);
    const v = h('input.in', { 'aria-label': 'Reading', placeholder: 'Reading', inputMode: 'decimal', maxLength: 16 }), d = h('input.in.d', { 'aria-label': 'Date of the reading', type: 'date', value: end, min: month ? month + '-01' : null, max }), w = h('input.in.r', { 'aria-label': 'Reason', placeholder: 'Reason', maxLength: 200, dir: 'auto' }), file = h('input', { type: 'file', accept: 'image/*', hidden: true }), cam = h('button.ib', { type: 'button', 'aria-label': 'Add a photo', onclick: () => file.click() }, icon('cam', 17)), note = h('.hn', { role: 'status' }, month ? `${lo ? num(lo.v) : '0'}${hi ? ` to ${num(hi.v)}` : ' or more'}. Needs approval.` : `At most ${num(C[0].v)}. Needs approval.`);
    file.addEventListener('change', async () => { const p = file.files[0]; file.value = ''; if (!p) return; try { photo = await shrink(p); cam.classList.add('on'); put(cam, icon('check', 17)); } catch (e) { note.textContent = e.message; } });
    const send = h('button.ib.on', { type: 'button', 'aria-label': 'Send for approval', onclick: async () => { const t = v.value.trim().replace(',', '.'); if (!/^\d{1,11}(\.\d{1,4})?$/.test(t)) { note.textContent = 'Write the reading as a number, such as 2850.'; note.classList.add('bad'); return v.focus(); } send.disabled = true; try { await api('POST', 'readings/late', { id: uuid(), meter: m.id, value: t, date: d.value, reason: w.value, photo: photo && photo.slice(photo.indexOf(',') + 1) }); toast('Sent. It counts once someone approves it.'); redo(); } catch (e) { note.textContent = e.message; note.classList.add('bad'); send.disabled = false; } } }, icon('send', 17));
    [v, d, w].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send.click(); } }));
    const one1 = h('tr.ad1', {}, h('th', { scope: 'row' }, month ? short(month) : 'Before'), h('td', { colSpan: 4 }, h('.ln', {}, v, cam, send, file))), two = h('tr.ad2', {}, h('td'), h('td', { colSpan: 4 }, h('.ln', {}, d, w), note)); if (tr) { tr.hidden = true; tr.after(one1, two); } else body.append(one1, two); v.focus();
  };
  const fill = L => put(body, L.map(line)); fill(first);
  const more = m.h.length >= 14 || rows.length > first.length;
  ctx.sheet([h('.hd.c', {}, h('div', {}, h('h2', { dir: 'auto' }, title(u)), h('small', {}, several ? [shopOf(m, u) && nm(m), m.number].filter(Boolean).join(', ') : `${nm(m)}, ${m.number}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back', onclick: ctx.back }, icon('left', 18))), tabs,
    rows.length ? h('.card.tbc', {}, h('table.tb.h', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Month'), h('th', {}, 'Reading'), h('th', {}, unit(m)), !water && h('th', {}, 'MVR'), h('th.w', {}, 'Read by'))), body), more && h('button.all', { type: 'button', onclick: safe(async e => { const b = e.currentTarget; const f = await api('GET', 'meters/' + m.id); m.h = f.h; b.remove(); fill(rowsOf(m).rows); }) }, 'All readings', icon('arrow', 15)), one && mayAdd && h('button.all', { type: 'button', onclick: e => { e.currentTarget.remove(); addForm(null, null); } }, icon('plus', 15), 'Add the previous reading')) : h('p.none', {}, m.hid ? 'Only the person who reads this house sees its readings.' : 'No readings yet.')]);
}
