// Opens the modules of the person who is signed in, and lets them talk to the map and to each other.
// What a module can give back is described in module-kit/KIT.md.
import { h, toast, api, BUILD } from './ui.js';
import { run } from './db.js';
export const app = {}; // what the map offers to modules. app.js fills it.
export const mods = []; // { id, name, icon, version, hooks }
const HOOKS = ['modes', 'pages', 'settings', 'quick', 'rows', 'house', 'map', 'lines', 'layers', 'layersName', 'tap', 'mapItems', 'mapInfo', 'publicItems', 'details', 'boot', 'leave', 'leftover', 'work', 'answers', 'hears'];
const oops = (m, e) => { console.error(`Module ${m.name ?? m.id}:`, e); };
// Calls one hook of every module. A module that fails never stops the map or the others.
export const call = (hook, ...a) => mods.flatMap(m => { const f = m.hooks[hook]; if (f == null) return []; try { const r = typeof f === 'function' ? f(...a) : f; return r == null || r === false ? [] : (Array.isArray(r) ? r : [r]).filter(x => x != null && x !== false); } catch (e) { oops(m, e); return []; } });
export const callEach = async (hook, ...a) => { const o = []; for (const m of mods) if (m.hooks[hook]) try { o.push(await m.hooks[hook](...a)); } catch (e) { oops(m, e); toast(e.message); } return o; };
export const of = (m, hook, ...a) => { try { const f = m.hooks[hook], r = typeof f === 'function' ? f(...a) : f; return (Array.isArray(r) ? r : [r]).filter(Boolean); } catch (e) { oops(m, e); return []; } };
// A question to another module. undefined: it is not here, or does not know this question.
app.ask = async (id, question, data) => { const f = mods.find(m => m.id === id)?.hooks.answers?.[question]; return f ? f(data) : undefined; };
// Tells everyone that something happened. The name starts with the module that says it.
app.tell = async (event, data) => { for (const m of mods) try { await m.hooks.hears?.[event]?.(data); } catch (e) { oops(m, e); } };
app.has = id => mods.some(m => m.id === id);

export async function openMods(list) {
  mods.length = 0; const bad = [];
  for (const m of list ?? []) {
    try {
      for (const c of m.css ?? []) if (!document.querySelector(`link[data-m="${c}"]`)) document.head.append(h('link', { rel: 'stylesheet', href: new URL(c, import.meta.url).href, 'data-m': c }));
      const hooks = (await import(new URL(m.main, import.meta.url).href)).default(app) ?? {}, odd = Object.keys(hooks).find(k => !HOOKS.includes(k)); if (odd) throw Error(`"${odd}" is not a hook of the module kit.`);
      mods.push({ ...m, hooks });
    } catch (e) { oops(m, e); bad.push(m.name); }
  }
  if (bad.filter(Boolean).length) toast(`${bad.join(', ')} did not open. Close the app and open it again.`);
}
// Work that waits on this phone for a module that this person may not open any more. The module sends it, and nothing of it is shown. Gives back how much was sent.
export async function sendLeft(user) {
  let n = 0; try {
    const Q = (await run('queue', 'readonly', s => s.getAll())).filter(q => q.user === user && !mods.some(m => m.id === (q.module ?? 'meter-reading'))); if (!Q.length) return 0;
    for (const m of await api('GET', 'leftover', null, { silent: true })) if (Q.some(q => (q.module ?? 'meter-reading') === m.id)) try { n += await (await import(new URL(m.main, import.meta.url).href)).default(app)?.leftover?.() ?? 0; } catch (e) { oops(m, e); }
  } catch (e) { console.error('Left on this phone:', e); } return n;
}
// The files of the modules are kept on the phone too, so work goes on without internet. They go away at sign-out.
const NAME = 'shell-' + BUILD, at = f => new URL(f, import.meta.url).pathname, LIST = at('shell.json');
export async function saveMods(state) {
  if (!('caches' in window)) return;
  try { const c = await caches.open(NAME); for (const f of state.modules.flatMap(m => m.files)) if (!await c.match(at(f))) await c.add(at(f)); await c.put(LIST, new Response(JSON.stringify({ modules: state.modules, location: state.location, menu: state.menu }))); } catch {}
}
export const keptMods = async () => { try { return await (await (await caches.open(NAME)).match(LIST)).json(); } catch { return null; } };
export async function dropMods() { try { const c = await caches.open(NAME); for (const r of await c.keys()) if (/\/v\/\w+\/(m\/|shell\.json)/.test(r.url)) await c.delete(r); } catch {} }
