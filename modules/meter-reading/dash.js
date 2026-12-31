// The numbers of the dashboard that the month on the phone does not have: how many meters each day, and the months before.
import { at } from './kit.js';
import { seesAll, seesSql, monthOf } from './readings.js';
import { here } from './island.js';
import { listIds, isWhose } from './friends.js';
export function dashRoutes({ on, need, q }, T) {
  // who: 'me', 'all', or the number of a person. A reader only gets their own numbers.
  on('GET', 'dash', at('meter-reading.dash'), async ({ user, url }) => {
    const ask = url.searchParams.get('who') || 'me', me = ask === 'me' || ask === String(user.id); need(me || ask === 'all' || /^\d{1,12}$/.test(ask), 'Bad request.');
    need(me || seesAll(user, 'any'), 'Your account does not have the right to see this.', 403);
    const who = ask === 'all' ? null : me ? Number(user.id) : Number(ask), M = monthOf() + '-01', test = !!await T.state(), list = me && url.searchParams.get('list'), scope = `${here(user, 'meters')}${me ? '' : ` AND ${seesSql(user)}`}`; need(!list || isWhose(list), 'Bad request.');
    // With a list of a friend: what was read on the meters of that list, by anyone. "all" also has what this person read elsewhere.
    const P = [M, who, list ? await listIds(q, user, M, list) : null], from = by => `JOIN meters m ON m.id=r.meter_id WHERE CASE WHEN $3::bigint[] IS NULL THEN $2::bigint IS NULL OR r.${by}=$2 ELSE m.id=ANY($3)${list === 'all' ? ` OR r.${by}=$2` : ''} END AND ${scope}`;
    const day = "to_char((r.taken_at AT TIME ZONE 'UTC')+interval '5 hours','YYYY-MM-DD') d";
    const days = await q(test ? `SELECT ${day},count(*)::int n FROM meter_reading_tests r ${from('added_by')} AND r.kind='read' AND r.done_at IS NULL AND r.month=$1 GROUP BY 1 ORDER BY 1` : `SELECT ${day},count(DISTINCT r.meter_id)::int n FROM counted r ${from('read_by')} AND r.month=$1 GROUP BY 1 ORDER BY 1`, P);
    const months = await q(`SELECT to_char(r.month,'YYYY-MM') m,count(DISTINCT r.meter_id)::int n FROM counted r ${from('read_by')} AND r.month<$1 AND r.month>=$1::date-interval '5 months' GROUP BY 1 ORDER BY 1`, P);
    // What was used, for everyone together: only from meters that have a reading in the month right before.
    const used = ask === 'all' ? await q(`SELECT to_char(month,'YYYY-MM') m,kind k,round(sum(v-was))::float n FROM (SELECT DISTINCT ON (r.meter_id,r.month) r.month,m.kind,CASE WHEN m.kind='electricity' THEN trunc(r.value) ELSE r.value END v,p.v was FROM counted r JOIN meters m ON m.id=r.meter_id
      JOIN LATERAL (SELECT CASE WHEN m.kind='electricity' THEN trunc(value) ELSE value END v FROM counted WHERE meter_id=r.meter_id AND month=r.month-interval '1 month' ORDER BY (status='accepted') DESC,taken_at DESC LIMIT 1) p ON true WHERE r.month<=$1 AND r.month>=$1::date-interval '5 months' AND ${scope} ORDER BY r.meter_id,r.month,(r.status='accepted') DESC,r.taken_at DESC) x WHERE v>=was GROUP BY 1,2 ORDER BY 1`, [M]) : [];
    return { month: M.slice(0, 7), test, days, months, used };
  });
}
