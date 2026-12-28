// Finds the house on the map that a name on the printed list means.
import { norm, far, PLACED, businesses } from './kit.js';
import { column } from './island.js';
const tidy = s => s.replace(/\s+/g, ' ').replace(/[\s,.-]+$/, '').trim(), word = s => /\p{L}{3}/u.test(s), bare = s => tidy(s.replace(/\([^)]*\)?/g, ' '));
// "SEA VIEW 2" is the second meter of Sea View, unless there is a house that is really called so.
const first = s => { const m = /^(.*\D)\s*\d{1,2}$/.exec(s); return m ? tidy(m[1]) : s; };
const inside = s => [...s.matchAll(/\(([^)]+)\)?/g)].map(m => tidy(m[1])).filter(word), digits = s => (s.match(/\d+/g) ?? []).join();
// The ways to read one name, the full name first. What stands in brackets is left out.
export const ways = name => [...new Set([name, first(name), bare(name), first(bare(name))])].filter((w, i) => !i || word(w));
// Only houses of this island are found by name. `of` knows all of them, for meters that have their house already.
export async function matcher(t, island) {
  const A = await t(`SELECT a.id,a.name_en en,a.name_dv dv,${PLACED} placed,${await column(t)} i FROM addresses a WHERE a.place_id IS NULL`), B = await businesses.list(t), of = new Map(A.map(a => [a.id, a])), here = id => of.get(id)?.placed && of.get(id).i === island, by = new Map(), loose = new Map(), add = (k, id) => { if (!k) return; const S = by.get(k); S ? S.add(id) : by.set(k, new Set([id])); };
  for (const a of A) if (a.i === island) for (const k of new Set([norm(a.en), norm(a.dv)])) if (a.placed) add(k, a.id); else if (k && !loose.has(k)) loose.set(k, a.id);
  const map = new Set(by.keys()); for (const b of B) if (here(b.house)) for (const k of new Set([norm(b.en), norm(b.dv)])) if (!map.has(k)) add(k, b.house);
  const own = new Set(by.keys()); for (const x of await t('SELECT name,address_id a FROM house_names')) if (here(x.a) && !own.has(x.name)) add(x.name, x.a);
  const no = new Set((await t('SELECT name,address_id a FROM meter_reading_other_house')).map(x => `${x.name}|${x.a}`)), all = [...by].filter(([k]) => k.length > 3), seen = new Map();
  // The houses with exactly this name. Usually one.
  const same = name => { const me = norm(name); for (const w of ways(name)) { const L = [...by.get(norm(w)) ?? []].filter(id => !no.has(`${me}|${id}`)); if (L.length) return L; } return []; };
  // Houses that it could be: somebody has to say so.
  const maybe = name => {
    const me = norm(name); if (seen.has(me)) return seen.get(me); const S = new Map(), put = (id, d) => { if (!no.has(`${me}|${id}`) && !(S.get(id) <= d)) S.set(id, d); }; for (const id of same(name)) put(id, 0); for (const w of inside(name)) for (const id of by.get(norm(w)) ?? []) put(id, .5);
    for (const w of ways(name)) { const k = norm(w), room = Math.min(2, Math.floor(k.length / 3)); if (k.length < 4) continue; for (const [x, H] of all) if (Math.abs(x.length - k.length) <= room && digits(x) === digits(k)) { const d = far(k, x); if (d <= room) for (const id of H) put(id, d); } }
    const L = [...S].sort((a, b) => a[1] - b[1]).slice(0, 4).map(x => x[0]); seen.set(me, L); return L;
  };
  return { of, loose, same, maybe };
}
