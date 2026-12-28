// The reading list from paper: the camera card, the pages, and the parts these screens share.
import { $, h, icon, api, toast, page, clean, ask, safe, shrink, monthName, num, app } from '../../kit.js';
import { check } from './houses.js';
import { checkList } from './lists.js';
import { thisMonth } from './read.js';
import { printedPage } from './printed.js';
const FILES = { Excel: '.xlsx', PDF: '.pdf,application/pdf' }, isPdf = f => /pdf$/i.test(f.type || f.name), MAX = 12, bytes = u => new Blob([Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0))]), isPhoto = f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name);
// A computer with a mouse has no camera for paper. Its large button chooses photos.
const mouse = () => matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ---------- parts of these screens ---------- */
export const scene = (name, sub, ...k) => { const e = page(name, sub, ...k); e.classList.add('scn'); return e; };
export const stat = (n, a, b, end, tone = 'td') => h('.stat', {}, h('b.n', {}, num(n)), h('div', {}, h('b', {}, a), b && h('small', {}, b)), end && h('em.' + tone, {}, end));
export const dock = (...k) => h('.dok', {}, k);
export const go = (t, on, ic = 'check') => h('button.gob', { type: 'button', onclick: on }, ic && icon(ic, 20), t);
export const line = (ic, t, s, v, vs, on, hot) => h((on ? 'button' : '') + '.lin' + (hot ? '.hot' : ''), on ? { type: 'button', onclick: on } : {}, h('i.' + ic, {}, icon(ic, 21)), h('div', {}, h('b', { dir: 'auto' }, t), s && h('small', { dir: 'auto' }, s)), (v || vs) && h('.val', {}, v && h('b', {}, v), vs && h('small', {}, vs)));
export const tiles = L => h('.tls', {}, L.filter(Boolean).map(([ic, t, on, tone]) => h('button', { type: 'button', onclick: on }, h('i' + (tone ? '.' + tone : ''), {}, icon(ic, 21)), t)));
const COL = ['#0b6b57', '#8a5a00', '#8c3a2b', '#0a4fa8', '#4d6b1f', '#435d70'];
// reader01 becomes R1, muna becomes MU.
export const face = (name, i) => { const d = /0*(\d{1,2})$/.exec(name)?.[1]; return h('i.fac', { style: `background:${COL[i % COL.length]}` }, name === 'Me' ? name : (d ? name[0] + d : name.slice(0, 2)).toUpperCase()); };
const paper = n => h('.pap', { 'aria-hidden': 'true' }, h('.t'), Array.from({ length: n }, () => h('.l', {}, h('i'), h('i'), h('i'))));

/* ---------- the camera card ---------- */
// o: { back, month, own: only for the person who is signed in, user: for this person, done }
export function scanCard(o, title, text, small) {
  const pick = (f, a) => { const i = h('input', { type: 'file', hidden: true, onchange: () => { const F = [...i.files]; i.value = ''; if (F.length) f(F); }, ...a }); return i; }, st = () => ({ o, back: o.back, name: '', who: '', rows: [], photos: [], pages: [] });
  const cam = pick(F => addPages(st(), F), { accept: 'image/*', capture: 'environment' }), pics = pick(F => addPages(st(), F), { accept: 'image/*', multiple: true }), file = Object.entries(FILES).map(([t, accept]) => { const i = pick(F => readFiles(st(), F, b), { accept, multiple: t === 'PDF' }), b = h('button', { type: 'button', onclick: () => i.click() }, icon('file', 20), h('span', {}, t)); return { i, b }; });
  const xl = file.map(x => x.b), ph = (c, t) => h('button' + c, { type: 'button', onclick: () => pics.click() }, icon('image', 20), t);
  return h('.hero' + (small ? '.sml9' : ''), {}, h('.vf', {}, paper(small ? 5 : 11), h('.cnr', {}, h('i'), h('i'), h('i'), h('i')), h('.ray')), h('.htx', {}, h('h2', {}, title), h('p', {}, text), mouse() ? [ph('.bigb', 'Choose photos'), h('.par', {}, xl)] : [h('button.bigb', { type: 'button', onclick: () => cam.click() }, icon('cam', 21), 'Open the camera'), h('.par.p38', {}, ph('', 'Photos'), xl)]), cam, pics, file.map(x => x.i));
}
export const scanPage = o => { scene('Scan a reading list', { back: o.back, sub: o.user ? `For ${o.user.username}, ${monthName(o.month, true)}` : monthName(o.month ?? thisMonth(), true) }, scanCard(o, 'Scan a reading list', 'From paper, a photo, PDF or Excel')); };

// The app sees by itself which file it is: the PDF of all meters, the printed list as Excel, houses with their reader, or only house names.
async function readFiles(st, F, b) {
  const o = st.o, t = b.lastChild, f = F[0]; if (F.every(isPhoto)) return addPages(st, F); const was = t.textContent; b.disabled = true; t.textContent = 'Reading';
  try {
    if (F.length > 1 && !F.every(isPdf)) throw Error('Choose one Excel file, or only PDF files.');
    if (F.every(isPdf)) return await pdfList(st, F, b);
    const r = await api('POST', 'prelist/read', f, { raw: true }); if (!b.isConnected) return; if (r.pdf) return await pdfList(st, F, b);
    if (!r.names) { Object.assign(st, { name: r.title, who: r.who, rows: r.rows.map(x => ({ ...x, p: -1 })) }); return await check(st); }
    const v = await api('POST', 'lists/preview' + (o.own ? '?u=me' : o.user ? '?u=' + o.user.id : ''), f, { raw: true }); if (b.isConnected) checkList(v, { ...o, month: o.month ?? thisMonth(), name: f.name.replace(/\.xlsx$/i, ''), done: o.done ?? o.back });
  } catch (e) { toast(e.message); } finally { b.disabled = false; t.textContent = was; }
}
// Without "own", "user" or "month" a PDF is the list of all meters. With one of them it is the reading list of a person.
async function pdfList(st, F, b) {
  const o = st.o, all = !o.own && !o.user && !o.month && app.can('prelist') && app.can('addmeters'), L = [], P = [];
  for (const f of F) { const r = await api('POST', 'prelist/read', f, { raw: true }); if (!b.isConnected) return; if (r.pages) P.push(...r.pages); else if (r.pdf) L.push(r); else throw Error(`${f.name} is not a list of meters.`); }
  // Paper that was scanned to a PDF is the same as photos of it.
  if (P.length) { if (L.length) throw Error('Upload the scanned PDF and the other PDF one after the other.'); return await addPages(st, await Promise.all(P.map(p => fetch('data:image/jpeg;base64,' + p).then(r => r.blob())))); }
  if (all) { for (const r of L.slice(0, -1)) st.lists = [...(st.lists ?? []).filter(l => l.kind !== r.pdf), { kind: r.pdf, title: r.title, rows: r.rows, missing: r.missing }]; return await printedPage({ back: st.back, lists: st.lists }, L.at(-1)); }
  // The net list has the same meters as the electricity list, and its number is the power sent back: it is no last reading.
  const rows = [], have = new Set(); for (const r of L.sort((x, y) => (x.pdf === 'net') - (y.pdf === 'net'))) for (const x of r.rows) { const kind = r.pdf === 'water' ? 'water' : 'electricity', no = x.no.replace(/[^A-Z0-9]/g, ''); if (r.pdf === 'net' && (have.has(kind + no) || have.has(kind + x.sub))) continue; have.add(kind + no); if (x.sub) have.add(kind + x.sub); rows.push({ ...x, kind, p: -1, doubt: [], ...(r.pdf === 'net' && { last: null, date: null }) }); }
  const lost = L.reduce((s, r) => s + r.missing, 0); if (lost) toast(`${num(lost)} ${lost === 1 ? 'row' : 'rows'} could not be read.`);
  Object.assign(st, { name: L.length === 1 ? L[0].title : '', who: '', rows }); await check(st);
}

/* ---------- the pages ---------- */
async function addPages(st, F) {
  if (st.busy) return; if (st.pages.length + F.length > MAX) toast(`At most ${MAX} pages at once.`); F = F.slice(0, MAX - st.pages.length);
  for (const f of F) try { st.pages.push({ src: await shrink(f, 2600, .88), small: await shrink(f, 520, .7) }); } catch (e) { toast(e.message); }
  if (st.pages.length) pagesPage(st);
}
function pagesPage(st) {
  const L = st.pages, bad = L.filter(p => p.bad), again = () => pagesPage(st), inp = a => { const i = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const F = [...i.files]; i.value = ''; if (F.length) addPages(st, F); }, ...a }); return i; }, cam = inp({ capture: 'environment' }), more = inp({ multiple: true });
  const leave = async () => { if (!await ask('Leave these pages?', 'The photos are not kept.', 'Leave', 'Stay here')) return; st.gone = true; st.back(); };
  const b = go(st.busy ? 'Reading' : `Read ${L.length === 1 ? 'the page' : `${L.length} pages`}`, () => readAll(st), st.busy ? 'clock' : 'check'), full = L.length >= MAX;
  scene('Your pages', { back: leave, sub: st.busy ? 'About half a minute for each page' : 'Put the paper flat, in good light' }, bad.length > 0 && !st.busy && h('.note.bad', { role: 'alert' }, icon('warn', 21), h('span', {}, bad.length === 1 ? `Page ${L.indexOf(bad[0]) + 1}: ${bad[0].bad}` : `${bad.length} pages could not be read. Take them again, straight from above and in good light.`)),
    h('.pgs', {}, L.map((p, i) => h('.pg9' + (p.bad ? '.bad9' : p.now ? '.now9' : ''), {}, h('img', { src: p.small, alt: `Page ${i + 1}` }), p.now && h('.ray'), h('em', {}, p.r && icon('check', 14), `Page ${i + 1}`), !st.busy && h('button', { type: 'button', 'aria-label': `Remove page ${i + 1}`, onclick: () => { L.splice(i, 1); L.length ? again() : st.back(); } }, icon('x', 16)))), !st.busy && !full && h('button.addp', { type: 'button', onclick: () => more.click() }, icon('plus', 26), 'Add a page')), cam, more,
    dock(!mouse() && !full && h('button.shut9', { type: 'button', disabled: !!st.busy, 'aria-label': 'Take a photo of the next page', onclick: () => cam.click() }, h('i', {}, icon('cam', 23))), b)); b.disabled = !!st.busy; b.classList.toggle('run', !!st.busy); clearInterval(st.t);
  // Nobody knows how long a page takes, so the bar goes slower and slower until it is there.
  if (st.busy) { const n = L.filter(p => p.r || p.bad).length, t0 = Date.now(), step = () => b.isConnected ? b.style.setProperty('--p', `${(n + .94 * (1 - Math.exp((t0 - Date.now()) / 16000))) / L.length * 100}%`) : clearInterval(st.t); step(); st.t = setInterval(step, 300); }
}
// One page after the other. A page that was read stays read when another one has to be taken again.
async function readAll(st) {
  const L = st.pages; for (const p of L) p.bad = null; st.busy = true; const here = () => !st.gone && $('page').querySelector('.pgs');
  try { for (const p of L) { if (p.r) continue; if (!here()) return; p.now = true; pagesPage(st); try { p.r = await api('POST', 'prelist/read', bytes(p.src), { raw: true }); } catch (e) { p.bad = e.message; } p.now = false; } } finally { st.busy = false; }
  if (!here()) return; if (L.some(p => p.bad)) return pagesPage(st);
  // The top of the paper is only on the first page. A row that is on two photos counts once.
  st.photos = L.map(p => p.src); st.rows = []; st.name = st.who = ''; delete st.named; L.forEach((p, i) => { st.name ||= p.r.title; st.who ||= p.r.who; for (const x of p.r.rows) if (!st.rows.some(y => y.no === x.no && y.n === x.n && !!y.ph === !!x.ph)) st.rows.push({ ...x, p: i }); });
  clean(); await safe(check)(st); if ($('page').querySelector('.pgs')) pagesPage(st);
}

/* ---------- who reads it ---------- */
// L: [{ id, username, text }]. Gives the chosen id to save(), 'me' for the person who is signed in.
export function whoPage(o) {
  let at = o.at ?? null; const P = [...o.people, o.me && { id: 'me', username: 'I read it myself', text: 'Goes to my own list', me: true }].filter(Boolean), of = () => P.find(p => p.id === at), b = go('', safe(async () => { b.disabled = true; try { await o.save(at); } finally { b.disabled = false; } })), box = h('.whos', { role: 'radiogroup', 'aria-label': 'Who reads this list?' });
  const draw = () => { box.replaceChildren(...P.map((p, i) => h('button.lin.who' + (p.id === at ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': String(p.id === at), onclick: () => { at = p.id; draw(); } }, face(p.me ? 'Me' : p.username, p.me ? 5 : i), h('div', {}, h('b', {}, p.username), h('small', {}, p.text)), h('span.rad', {}, p.id === at && icon('check', 17))))); b.replaceChildren(icon('check', 20), at === null ? 'Tap a person' : at === 'me' ? 'Save my list' : `Give to ${of().username}`); b.disabled = at === null; };
  draw(); scene('Who reads this list?', { back: o.back, sub: o.sub }, o.top, P.length ? box : h('.note.warn', {}, icon('people', 20), h('span', {}, 'Nobody has the right "Enter readings" yet. Turn it on in People and rights.')), o.only && h('button.link', { type: 'button', onclick: safe(o.only) }, 'Only add the houses, for nobody'), P.length > 0 && dock(b));
}
