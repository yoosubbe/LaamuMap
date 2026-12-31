// What belongs together when a right is given or taken away. The server and the pages for people and groups both use this, so they always agree.
// R: every right that exists, [{ key, needs, hidden }]. needs: rights it cannot work without. hidden: never ticked by itself, it comes and goes with the rights that need it.
export function ticks(R) {
  const by = new Map(R.map(r => [r.key, r])), needs = k => (by.get(k)?.needs ?? []).filter(n => by.has(n)), up = new Map(); for (const r of R) for (const n of needs(r.key)) up.set(n, [...up.get(n) ?? [], r.key]);
  const bare = s => { for (let go = true; go;) { go = false; for (const k of [...s]) if (by.get(k)?.hidden && !(up.get(k) ?? []).some(x => s.has(x))) { s.delete(k); go = true; } } return s; };
  const add = (s, k, seen = new Set()) => { if (!by.has(k) || seen.has(k)) return s; seen.add(k); s.add(k); for (const n of needs(k)) add(s, n, seen); return s; };
  const cut = (s, k) => { if (s.delete(k)) for (const x of up.get(k) ?? []) cut(s, x); return s; };
  return {
    on: add, off: (s, k) => bare(cut(s, k)),
    // Adds the rights that a chosen right cannot work without.
    complete: L => { const s = new Set(); for (const k of L) add(s, k); bare(s); return R.map(r => r.key).filter(k => s.has(k)); },
    // base: Map right -> null (every island) or a set of islands, from the groups. changes: [{ what, isle, give }] for one person, they win over the groups. isles: all islands there are.
    apply(base, changes, isles) {
      if (!changes.length) return base; const at = isles.map(i => {
        const s = new Set([...base].filter(([, v]) => v === null || v.has(i)).map(([k]) => k)), C = changes.filter(c => c.isle === i); if (!C.length) return [i, s];
        for (const c of C) if (c.give) add(s, c.what); for (const c of C) if (!c.give) cut(s, c.what); return [i, bare(s)];
      }), out = new Map();
      for (const k of new Set([...base.keys(), ...at.flatMap(([, s]) => [...s])])) { const L = at.filter(([, s]) => s.has(k)).map(([i]) => i); if (base.get(k) === null && L.length === isles.length) out.set(k, null); else if (L.length) out.set(k, new Set(L)); }
      return out;
    },
  };
}
