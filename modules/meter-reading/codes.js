// The codes on the printed lists, and what they are called here. A code never changes. Its name and category are for people who may see meters.
import { EDIT } from './meters.js';
import { at } from './kit.js';
import { here, islands } from './island.js';
// The row of its code for a meter "m". A number that starts with DM goes before the printed code, once DM has a name.
export const CODE = "LEFT JOIN meter_reading_codes mc ON mc.code=CASE WHEN m.meter_number ~* '^DM' AND EXISTS(SELECT 1 FROM meter_reading_codes WHERE code='DM') THEN 'DM' ELSE m.ctype END", CODE_COLS = 'coalesce(m.code_name,mc.name) cn,coalesce(m.code_category,mc.category) cc';
export function codeRoutes({ on, need, str, q, tx, log, changed }) {
  const words = body => { const name = str(body.name, 60) || null, cat = str(body.category, 40) || null; return [name, cat]; };
  on('GET', 'meters/codes', at('meter-reading.list'), async ({ user }) => ({ codes: await q('SELECT code,name,category FROM meter_reading_codes ORDER BY code'), used: (await q(`SELECT DISTINCT code_category c FROM meters m WHERE active AND code_category IS NOT NULL AND ${here(user, 'meters')} ORDER BY 1`)).map(x => x.c) }));
  // What a code is called counts on every island, so this needs the right on all of them.
  on('PUT', 'meters/codes/([A-Z][A-Z0-9-]{0,9})', EDIT, ({ user, m, body }) => tx(async t => {
    const [name, cat] = words(body), [was] = await t('SELECT name,category FROM meter_reading_codes WHERE code=$1 FOR UPDATE', [m[1]]);
    if (name || cat) await t('INSERT INTO meter_reading_codes VALUES($1,$2,$3) ON CONFLICT(code) DO UPDATE SET name=$2,category=$3', [m[1], name, cat]); else await t('DELETE FROM meter_reading_codes WHERE code=$1', [m[1]]);
    await log(t, user, 'Code of the lists named', m[1], was ?? null, { name, category: cat }); return {};
  }));
  // Only some meters. Without a name and a category they are like their code again.
  on('PUT', 'meters/code', at(EDIT, c => islands(q).meters(Array.isArray(c.body.ids) ? c.body.ids : [])), ({ user, body }) => tx(async t => {
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number))], [name, cat] = words(body); need(ids.length && ids.length <= 3000 && ids.every(Number.isSafeInteger), 'Choose the meters first.');
    const R = await t('UPDATE meters SET code_name=$2,code_category=$3 WHERE id=ANY($1) AND active RETURNING meter_number no', [ids, name, cat]); need(R.length === ids.length, 'One of these meters is no longer in the list. Open the list again.', 409); await log(t, user, 'Meters named by hand', R.length === 1 ? R[0].no : `${R.length} meters`, null, { name, category: cat }); return { meters: R.length };
  }));
}
