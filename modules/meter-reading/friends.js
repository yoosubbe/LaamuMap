// The lists of one person: their own, and those of friends. The Excel of a list, and asking a friend to read a part of it.
import { at, workbook, businesses, can } from './kit.js';
import { here, LOC } from './island.js';
import { seesAll, seesSql, monthOf, REASONS } from './readings.js';
import { whole } from './dial.js';
const VIEW = 'meter-reading.view', NAMES = { todo: 'To read', confirm: 'To confirm', access: 'No access', done: 'Done' };
const day = d => new Date(new Date(d).getTime() + 5 * 36e5).toISOString().slice(0, 16).replace('T', ' ');

// Which meters are on a list of this person: 'all', 'mine' (without those of friends) or 'f:<friend>'.
export async function listIds(q, user, M, whose) {
  const f = whose.startsWith('f:') ? whose.slice(2) : null;
  return (await q(`SELECT DISTINCT meter_id::int id FROM reading_lists WHERE user_id=$1 AND month=$2 AND ($3='all' OR $3='mine' AND coalesce(taken_from,'')='' OR taken_from=$4)`, [user.id, M, whose, f])).map(x => x.id);
}
export const isWhose = w => w === 'all' || w === 'mine' || /^f:.{1,80}$/s.test(w);

export function friendRoutes({ on, need, str, q, tx, log }, T) {
  const now = () => monthOf() + '-01';
  // Requests of this month. Before someone accepts, they get the houses and the meters, never a reading.
  const asks = async user => {
    if (!can(user, VIEW, 'any')) return { to: [], from: [] }; const M = now(), test = !!await T.state();
    const A = await q(`SELECT k.id::int,k.state,k.words,k.from_user::int f,k.to_user::int t,fu.username fn,tu.username tn,k.meters::int[] ids,
        (SELECT count(DISTINCT x.meter_id)::int FROM ${test ? "meter_reading_tests x WHERE x.kind='read' AND x.done_at IS NULL AND" : 'counted x WHERE'} x.month=k.month AND x.meter_id=ANY(k.meters)) done
      FROM meter_reading_asks k JOIN users fu ON fu.id=k.from_user JOIN users tu ON tu.id=k.to_user WHERE k.month=$1 AND (k.from_user=$2 OR k.to_user=$2) AND k.state<>'back' ORDER BY k.id DESC LIMIT 100`, [M, user.id]);
    const wait = A.filter(a => a.t === Number(user.id) && a.state === 'waiting'), W = wait.length ? await q(`SELECT m.id::int,m.address_id a,m.kind k,m.meter_number no FROM meters m WHERE m.id=ANY($1) AND m.active AND m.address_id IS NOT NULL AND ${here(user, 'read')} ORDER BY m.address_id,m.kind,m.id`, [wait.flatMap(a => a.ids)]) : [];
    return { to: A.filter(a => a.t === Number(user.id) && a.state !== 'rejected').map(a => a.state === 'waiting' ? { id: a.id, name: a.fn, state: a.state, words: a.words, meters: W.filter(m => a.ids.includes(m.id)) } : { id: a.id, name: a.fn, state: a.state, n: a.ids.length, done: a.done }),
      from: A.filter(a => a.f === Number(user.id)).map(a => ({ id: a.id, name: a.tn, state: a.state, n: a.ids.length, done: a.done, ...(a.state !== 'rejected' && { ids: a.ids, to: a.t }) })) };
  };
  on('GET', 'asks', at(VIEW), ({ user }) => asks(user));
  // Who can be asked: people who read on an island where this person has a list. Only their names and those islands.
  on('GET', 'asks/people', at(VIEW), async ({ user }) => q(`SELECT u.id::int,u.username AS name,array_agg(i.i ORDER BY i.i) isles FROM users u CROSS JOIN (SELECT DISTINCT a.location_id::int i FROM reading_lists l JOIN meters m ON m.id=l.meter_id AND m.active JOIN addresses a ON a.id=m.address_id WHERE l.user_id=$1 AND l.month=$2 AND ${here(user, 'read')}) i
    WHERE u.id<>$1 AND may(u.id,'read',i.i) AND may(u.id,'${VIEW}',i.i) GROUP BY 1,2 ORDER BY lower(u.username)`, [user.id, now()]));
  on('POST', 'asks', at(VIEW), ({ user, body }) => tx(async t => {
    const to = Number(body.to), ids = [...new Set((Array.isArray(body.meters) ? body.meters : []).slice(0, 6000).map(Number))], M = now(); need(Number.isSafeInteger(to) && to !== Number(user.id) && ids.length && ids.every(Number.isSafeInteger), 'Bad request.');
    const [u] = await t("SELECT username FROM users WHERE id=$1 AND may_somewhere(id,'read')", [to]); need(u, 'This person cannot read meters any more. Choose someone else.', 409); await t('SELECT pg_advisory_xact_lock(1901,$1)', [Number(user.id) % 2147483647]);
    const mine = new Set(await listIds(t, user, M, 'mine')); need(ids.every(i => mine.has(i)), 'Some of these meters are not on your own list. Open it again.', 409);
    const both = await t(`SELECT m.id::int FROM meters m WHERE m.id=ANY($1) AND m.active AND m.address_id IS NOT NULL AND ${here(user, 'read')} AND may($2,'read',${LOC}) AND may($2,'${VIEW}',${LOC})`, [ids, to]); need(both.length === ids.length, `${u.username} cannot read meters on all of these islands.`, 409);
    const had = new Set((await t("SELECT unnest(meters)::int id FROM meter_reading_asks WHERE month=$1 AND from_user=$2 AND to_user=$3 AND state IN ('waiting','accepted')", [M, user.id, to])).map(x => x.id)), L = ids.filter(i => !had.has(i)); need(L.length, `You already asked ${u.username} for these.`, 409);
    need((await t("SELECT count(*)::int n FROM meter_reading_asks WHERE month=$1 AND from_user=$2 AND state='waiting'", [M, user.id]))[0].n < 30, 'Too many requests are waiting. Take one back first.', 409);
    const [r] = await t('INSERT INTO meter_reading_asks(month,from_user,to_user,meters,words) VALUES($1,$2,$3,$4,$5) RETURNING id::int', [M, user.id, to, L, str(body.words, 200)]); await log(t, user, 'Asked a friend to read meters', `${u.username}, ${L.length} ${L.length === 1 ? 'meter' : 'meters'}`); return { id: r.id, n: L.length };
  }));
  // do: 'accept', 'reject' (the friend) or 'back' (who asked). Only while it waits, and only in its own month.
  on('PUT', 'asks/(\\d{1,15})', at(VIEW), ({ user, m, body }) => tx(async t => {
    const back = body.do === 'back'; need(back || ['accept', 'reject'].includes(body.do), 'Bad request.');
    const [a] = await t("SELECT k.*,to_char(k.month,'YYYY-MM-DD') mm,u.username FROM meter_reading_asks k JOIN users u ON u.id=k.from_user WHERE k.id=$1 FOR UPDATE OF k", [m[1]]); need(a && String(back ? a.from_user : a.to_user) === String(user.id), 'Not found.', 404); need(a.mm === now(), 'This request was for last month.', 409);
    need(a.state === 'waiting', { accepted: 'This was already accepted.', rejected: 'This was already rejected.', back: 'This request was taken back.' }[a.state], 409);
    let n = 0; if (body.do === 'accept') {
      // On the friend's own list, with the name of who asked. What is there already stays as it is.
      const L = await t(`SELECT m.id::int FROM meters m WHERE m.id=ANY($1) AND m.active AND m.address_id IS NOT NULL AND ${here(user, 'read')}`, [a.meters]); need(L.length, 'You cannot read any of these meters.', 409); n = L.length;
      await t("INSERT INTO reading_lists(month,user_id,meter_id,given_by,own,name,taken_from) SELECT $1,$2,x,$3,true,$4,$4 FROM unnest($5::bigint[]) x ON CONFLICT DO NOTHING", [a.mm, user.id, a.from_user, a.username, L.map(x => x.id)]);
    }
    await t('UPDATE meter_reading_asks SET state=$2,answered_at=now() WHERE id=$1', [a.id, { accept: 'accepted', reject: 'rejected', back: 'back' }[body.do]]);
    await log(t, user, { accept: 'Accepted to read meters of a friend', reject: 'Rejected to read meters of a friend', back: 'Request to a friend taken back' }[body.do], `${back ? '' : `${a.username}, `}${a.meters.length} ${a.meters.length === 1 ? 'meter' : 'meters'}`); return { n, name: a.username };
  }));

  // The Excel of what the page shows. whose: a list of this person, 'n:<own>|<name>' for one with a name, 'everyone', or 'u:<number>' for one reader.
  on('GET', 'list.xlsx', at([VIEW, 'meter-reading.list', 'meter-reading.dash']), async ({ user, url, res }) => {
    const g = k => url.searchParams.get(k) ?? '', whose = g('whose') || 'mine', show = g('show') || 'all', M = now(), test = !!await T.state(), one = /^u:(\d{1,12})$/.exec(whose)?.[1], boss = whose === 'everyone' || !!one, nm = /^n:(true|false)\|(.{1,80})$/s.exec(whose);
    need(['all', 'half', 'check', 'today', ...Object.keys(NAMES)].includes(show) && (boss || nm || isWhose(whose)), 'Bad request.'); need(!boss || seesAll(user, 'any'), 'Your account does not have the right to see this.', 403);
    let ids = null; if (one) ids = (await q('SELECT DISTINCT meter_id::int id FROM reading_lists WHERE user_id=$1 AND month=$2', [one, M])).map(x => x.id); else if (nm) ids = (await q('SELECT meter_id::int id FROM reading_lists WHERE user_id=$1 AND month=$2 AND own=$3 AND name=$4', [user.id, M, nm[1] === 'true', nm[2]])).map(x => x.id); else if (!boss) ids = await listIds(q, user, M, whose);
    // A photo that this person still has to confirm is on the page too, when its house left the list.
    if (!boss && (whose === 'all' || whose === 'mine')) ids.push(...(await q(`SELECT DISTINCT meter_id::int id FROM ${test ? 'meter_reading_tests' : 'meter_reading_visits'} v WHERE v.kind='photo' AND v.done_at IS NULL AND v.month=$2 AND v.added_by=$1 AND NOT EXISTS(SELECT 1 FROM reading_lists l WHERE l.user_id=$1 AND l.month=$2 AND l.meter_id=v.meter_id)`, [user.id, M])).map(x => x.id));
    const done = test ? "SELECT x.value,x.taken_at,x.added_by who,'accepted' status FROM meter_reading_tests x WHERE x.meter_id=m.id AND x.month=$1 AND x.kind='read' AND x.done_at IS NULL LIMIT 1" : "SELECT value,taken_at,read_by who,status FROM counted WHERE meter_id=m.id AND month=$1 ORDER BY (status='check') DESC,taken_at DESC LIMIT 1";
    const seen = test ? "SELECT x.kind,x.reason,x.note,x.taken_at,x.added_by who FROM meter_reading_tests x WHERE x.meter_id=m.id AND x.month=$1 AND x.kind<>'read' AND x.done_at IS NULL LIMIT 1" : 'SELECT kind,reason,note,taken_at,added_by who FROM meter_reading_visits WHERE meter_id=m.id AND month=$1 AND done_at IS NULL ORDER BY taken_at DESC LIMIT 1';
    const R = await q(`SELECT m.address_id a,a.name_en en,a.name_dv dv,a.plot_number pn,m.kind,m.label,m.business::int,m.meter_number no,m.sub,r.value::float v,r.taken_at ra,r.status s,x.kind vk,x.reason,x.note,x.taken_at va,p.value::float lv,ru.username rb,xu.username vb,(SELECT count(*)::int FROM readings WHERE meter_id=m.id AND late IS NOT NULL AND status='check') lt FROM meters m JOIN addresses a ON a.id=m.address_id
      LEFT JOIN LATERAL (${done}) r ON true LEFT JOIN LATERAL (${seen}) x ON true LEFT JOIN users ru ON ru.id=r.who LEFT JOIN users xu ON xu.id=x.who LEFT JOIN LATERAL (SELECT value FROM counted WHERE meter_id=m.id AND month<$1 AND NOT $3 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true
      WHERE m.active AND ($2::bigint[] IS NULL OR m.id=ANY($2)) AND ${here(user, 'meters')} AND ${boss ? seesSql(user) : 'true'} ORDER BY a.name_en NULLS LAST,a.id,m.kind,m.id`, [M, ids, test]);
    const S = new Map((await businesses.list(q)).map(b => [Number(b.id), b.en || b.dv])), of = new Map(), today = day(Date.now()).slice(0, 10); for (const r of R) { r.st = r.v != null ? 'done' : r.vk ? r.vk === 'access' ? 'access' : 'confirm' : 'todo'; of.set(r.a, [...of.get(r.a) ?? [], r]); }
    const half = L => L.length > 1 && L.some(r => r.st === 'done') && L.some(r => r.st !== 'done'), in9 = r => show === 'all' || (show === 'half' ? half(of.get(r.a)) : show === 'check' ? !test && (r.s === 'check' || r.lt > 0) : show === 'today' ? r.st === 'done' && day(r.ra).slice(0, 10) === today : r.st === show);
    const kind = r => r.kind === 'water' ? 'Water' : 'Electricity', rows = R.filter(in9).map(r => { const v = whole(r.v, r.kind), lv = whole(r.lv, r.kind); return [r.en || r.dv || (r.pn ? `Plot ${r.pn}` : r.a), r.dv, [S.get(r.business), kind(r), r.label && r.label.toLowerCase() !== kind(r).toLowerCase() && r.label].filter(Boolean).join(', '), r.no, r.sub, lv, v, v != null && lv != null ? Math.round((v - lv) * 1e4) / 1e4 : null, NAMES[r.st], r.st === 'done' ? day(r.ra) : r.va ? day(r.va) : null, r.st === 'access' ? [r.reason !== 'other' && REASONS[r.reason], r.note].filter(Boolean).join(', ') : null, ...(boss ? [r.st === 'done' ? r.rb : r.vb] : [])]; });
    const name = one ? (await q('SELECT username FROM users WHERE id=$1', [one]))[0]?.username ?? 'Reader' : boss ? 'All readers' : nm ? nm[2] : whose === 'mine' ? 'My reading list' : whose === 'all' ? 'My lists' : `List of ${whose.slice(2)}`, what = { all: '', half: ', half done', check: ', to check', today: ', today' }[show] ?? `, ${NAMES[show].toLowerCase()}`, file = `${test ? 'Test, ' : ''}${name}${what}, ${M.slice(0, 7)}.xlsx`;
    const b = workbook(M.slice(0, 7) + (test ? ' test' : ''), ['House', 'Dhivehi name', 'Meter', 'Meter number', 'Sub', 'Last month', 'This month', 'Used', 'State', 'Date', 'Reason and comment', ...(boss ? ['Read by'] : [])], rows, [28, 24, 20, 16, 15, 13, 13, 11, 13, 18, 34, ...(boss ? [16] : [])]);
    res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${file.replace(/[^\w ,.-]+/g, ' ')}"; filename*=UTF-8''${encodeURIComponent(file)}`, 'Cache-Control': 'no-store' }); res.end(b); return res;
  });
  return { asks };
}
