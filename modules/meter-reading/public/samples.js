// Settings, Photos for training: how well the app reads the numbers, and the small pictures as one file.
import { h, icon, api, toast, card, item, btn, page, ask, safe, num } from '../../kit.js';
export const samplesPage = safe(async back => {
  const S = await api('GET', 'x/meter-reading/samples'), L = [['bolt', 'Electricity', S.electricity], ['drop', 'Water', S.water]].filter(x => x[2]), n = L.reduce((s, x) => s + x[2].n, 0), again = () => samplesPage(back);
  page('Photos for training', { back, sub: 'Meter reading' }, h('p.hn', {}, 'When a number is read with the frame and someone confirms it, the small picture is kept here with that number. There are no names, houses or meter numbers with it.'),
    n ? [h('small.gh', {}, 'Read right by the app'), card(L.map(([ic, name, x]) => item(ic, name, `${num(x.good)} right of ${num(x.n)}${x.n > x.seen ? `, ${num(x.n - x.seen)} not clear` : ''}`, h('b', {}, `${Math.floor(x.good / x.n * 100)}%`), null, ic))),
      h('a.btn', { href: '/api/x/meter-reading/samples.zip', download: '' }, icon('file', 20), `Download ${num(n)} ${n === 1 ? 'photo' : 'photos'}`), h('p.hn', {}, 'One ZIP file with the photos and a list of the numbers. Send it to Claude to make the reader better.'),
      btn('Delete these photos', 'trash', safe(async () => { if (!await ask('Delete the photos for training?', 'Download them first. The readings and their own photos stay.', 'Delete', 'Keep them', true)) return; const r = await api('PUT', 'x/meter-reading/samples', { remove: true }); toast(`${num(r.removed)} deleted`); await again(); }), '.soft.redt')] : h('p.none', {}, 'No photos yet.'));
});
