// What a module.json must say. The app and the check of the module kit both use this.
import fs from 'node:fs';
import path from 'node:path';
export const KIT = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'kit.json'), 'utf8')).version;
export const HOOKS = ['house', 'map', 'loose', 'counts', 'options', 'saveOptions', 'drawing', 'visitors', 'clash', 'holds', 'svg'];
export const V = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, ID = /^[a-z][a-z0-9-]{1,30}$/, FILE = /^[\w@.+-]+(\/[\w@.+-]+)*$/;
export const newer = (a, b) => { const [x, y] = [a, b].map(v => String(v).split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
// Says what is wrong with a module.json, or null.
export function wrong(m, version) {
  if (!m || !ID.test(m.id ?? '') || !V.test(m.version ?? '') || !V.test(m.kit ?? '') || !V.test(m.needs ?? '')) return 'Its module.json is not complete.';
  if (typeof m.name !== 'string' || !m.name || m.name.length > 40 || typeof m.icon !== 'string') return 'Its module.json has no name or icon.';
  if (!Array.isArray(m.rights) || !m.rights.length || !m.rights.every(r => /^[a-z][\w.-]{1,60}$/.test(r?.key ?? '') && r.name)) return 'Its module.json has no rights.';
  if (!m.rights.some(r => r.key === m.see)) return 'Its module.json does not say which right opens it.';
  if (!Array.isArray(m.addresses ?? []) || !Array.isArray(m.keeps ?? []) || ![m.open ?? [], m.offline ?? [], m.also ?? []].every(L => Array.isArray(L) && L.every(f => FILE.test(f)))) return 'Its module.json has a wrong list.';
  if (m.kit.split('.')[0] !== KIT.split('.')[0] || newer(m.kit, KIT)) return `It was made with module kit ${m.kit}. This app has kit ${KIT}.`;
  if (newer(m.needs, version)) return `It needs LaamuMaps ${m.needs} or newer. This is ${version}.`;
  return null;
}
