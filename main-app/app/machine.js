// The computer that the map runs on: processor, load, memory, disk and internet usage. Read once a minute, kept as one row an hour.
// In a container most files tell about the container, some about the whole machine. `where` and `loadOf` say which. What cannot be read is null, never a guess.
import fs from 'node:fs'; import os from 'node:os';
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } }, num = (t, r) => { const m = r.exec(t ?? ''); return m ? Number(m[1]) : null; }, CG = '/sys/fs/cgroup/';
const linux = process.platform === 'linux', box = linux ? read('/run/systemd/container')?.trim() || (fs.existsSync('/.dockerenv') ? 'docker' : null) : null;
const cores = () => { const [q, p] = (read(CG + 'cpu.max') ?? '').split(' '), n = os.availableParallelism?.() ?? os.cpus().length; return Number(q) > 0 && Number(p) > 0 ? Math.min(n, Number(q) / Number(p)) : n; };
// Processor time used until now, in seconds. The own part of a container if it is there, otherwise all of the machine.
function used() { const c = num(read(CG + 'cpu.stat'), /usage_usec (\d+)/); if (c !== null) return { k: 'c', busy: c / 1e6 }; let busy = 0, all = 0; for (const { times: t } of os.cpus()) { const s = t.user + t.nice + t.sys + t.idle + t.irq; all += s; busy += s - t.idle; } return all ? { k: 'm', busy: busy / 1e3 } : null; }
function memory() {
  const m = linux ? read('/proc/meminfo') : null, k = r => { const v = num(m, r); return v === null ? null : v * 1024; }; let all = k(/MemTotal:\s+(\d+)/), free = k(/MemAvailable:\s+(\d+)/); if (all === null || free === null) { all = os.totalmem(); free = os.freemem(); } let use = all - free;
  const max = Number(read(CG + 'memory.max')), cur = Number(read(CG + 'memory.current')); if (max > 0 && max < all && cur > 0) { all = max; use = Math.max(0, cur - (num(read(CG + 'memory.stat'), /^inactive_file (\d+)/m) ?? 0)); } return all > 0 ? { use, all } : null;
}
// What went through the network cables, without what programs on this computer say to each other.
function net() { const t = linux ? read('/proc/net/dev') : null; if (!t) return null; let down = 0, up = 0, n = 0; for (const l of t.split('\n').slice(2)) { const m = /^\s*([^:]+):\s*(.+)$/.exec(l); if (!m || /^(lo|docker|veth|br-|virbr|ifb|dummy|tun|tap|wg|tailscale|bonding_masters)/.test(m[1])) continue; const v = m[2].trim().split(/\s+/).map(Number); down += v[0]; up += v[8]; n++; } return n ? { up, down } : null; }
// The load of a container is often that of the whole machine: then it counts far more programs than are here.
let whole = null; function loadOf() { if (whole !== null) return whole; if (!box) return whole = false; const all = num(read('/proc/loadavg'), /\/(\d+) /); if (all === null) return whole = true; let n = 0; try { for (const p of fs.readdirSync('/proc')) if (/^\d+$/.test(p)) n += num(read(`/proc/${p}/status`), /Threads:\s+(\d+)/) ?? 1; } catch {} return whole = all > n * 1.5 + 30; }

export function createMachine(dataDir) {
  let was = null, now = null; const minutes = [], open = new Map(), start = Date.now();
  async function look() {
    if (was && Date.now() - was.at < (minutes.length ? 50e3 : 4e3)) return now; const at = Date.now(), u = used(), N = net(), C = cores(), mem = memory(), load = linux ? num(read('/proc/loadavg'), /^([\d.]+)/) : null, disk = await fs.promises.statfs(dataDir).then(d => ({ use: (d.blocks - d.bfree) * d.bsize, all: (d.blocks - d.bfree + d.bavail) * d.bsize }), () => null), s = was ? (at - was.at) / 1000 : 0;
    const cpu = u && was?.u?.k === u.k && s > 1 && u.busy >= was.u.busy ? Math.min(100, (u.busy - was.u.busy) / s / C * 100) : null, d = k => N && was?.N && N[k] >= was.N[k] ? N[k] - was.N[k] : null, o = { at, cpu, cores: C, load, mem, disk, up: d('up'), down: d('down'), s }; was = { at, u, N }; now = o;
    if (s > 1) { minutes.push({ at, cpu, load, mem: mem?.use ?? null, up: o.up, down: o.down, s }); while (minutes.length > 60) minutes.shift(); const t = new Date(at + 5 * 36e5), k = `${t.toISOString().slice(0, 10)} ${t.getUTCHours()}`; (open.get(k) ?? open.set(k, []).get(k)).push(o); } return o;
  }
  // The answers of the last minutes go into the row of their hour.
  async function save(t) {
    for (const [k, L] of [...open]) { open.delete(k); const [day, hour] = k.split(' '), V = f => L.map(f).filter(v => v !== null && v !== undefined), avg = f => { const v = V(f); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }, top = f => { const v = V(f); return v.length ? Math.max(...v) : null; }, all = f => V(f).reduce((a, b) => a + b, 0), mem = o => o.mem?.use, W = x => x === null ? null : Math.round(x), mix = c => `${c}=CASE WHEN x.${c} IS NULL THEN excluded.${c} WHEN excluded.${c} IS NULL THEN x.${c} ELSE (x.${c}*x.n+excluded.${c}*excluded.n)/(x.n+excluded.n) END`;
      await t(`INSERT INTO server_hours AS x(day,hour,n,cpu,cpu_top,load,load_top,mem,mem_top,disk,up,down) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(day,hour) DO UPDATE SET n=x.n+excluded.n,${mix('cpu')},${mix('load')},${mix('mem')},cpu_top=greatest(x.cpu_top,excluded.cpu_top),load_top=greatest(x.load_top,excluded.load_top),mem_top=greatest(x.mem_top,excluded.mem_top),disk=coalesce(excluded.disk,x.disk),up=x.up+excluded.up,down=x.down+excluded.down`,
        [day, hour, L.length, avg(o => o.cpu), top(o => o.cpu), avg(o => o.load), top(o => o.load), W(avg(mem)), W(top(mem)), W(L.at(-1).disk?.use ?? null), all(o => o.up), all(o => o.down)]); }
  }
  // Everything for the page: now, the last 24 hours, every day, every hour of the week, and the highest.
  async function report(q, from, to) {
    const F = 'SELECT day::text,hour,n,cpu::float8,cpu_top::float8,load::float8,load_top::float8,mem::float8,mem_top::float8,disk::float8,up::float8,down::float8 FROM server_hours', H = await q(`${F} WHERE day BETWEEN $1 AND $2 ORDER BY day,hour`, [from, to]), yesterday = new Date(Date.now() + 5 * 36e5 - 864e5).toISOString().slice(0, 10), Y = await q(`${F} WHERE day>=$1 ORDER BY day,hour`, [yesterday]);
    const mean = (L, k) => { const v = L.filter(x => x[k] !== null), n = v.reduce((a, x) => a + x.n, 0); return n ? v.reduce((a, x) => a + x[k] * x.n, 0) / n : null; }, top = (L, k) => L.reduce((a, x) => x[k] !== null && (a === null || x[k] > a) ? x[k] : a, null), sum = (L, k) => L.reduce((a, x) => a + x[k], 0), M = new Map(); for (const x of H) (M.get(x.day) ?? M.set(x.day, []).get(x.day)).push(x);
    const at = new Date(Date.now() + 5 * 36e5), last = Array.from({ length: 24 }, (_, i) => { const t = new Date(at - (23 - i) * 36e5), d = t.toISOString().slice(0, 10), h = t.getUTCHours(), x = Y.find(r => r.day === d && r.hour === h); return x ? { hour: h, cpu: x.cpu, load: x.load, mem: x.mem, disk: x.disk, up: x.up, down: x.down, cpuTop: x.cpu_top, loadTop: x.load_top, memTop: x.mem_top } : { hour: h }; });
    const week = Object.fromEntries(['cpu', 'load', 'mem'].map(k => [k, Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => mean(H.filter(x => x.hour === h && (new Date(x.day).getUTCDay() + 6) % 7 === d), k)))])), ten = minutes.slice(-10), avg = f => { const v = ten.map(f).filter(v => v !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    // Busy or full: only when it stays so for ten minutes.
    const wrong = !now ? [] : [(avg(m => m.cpu) ?? 0) >= 80 && 'cpu', now.mem && (avg(m => m.mem) ?? now.mem.use) / now.mem.all >= .85 && 'mem', now.disk && now.disk.use / now.disk.all >= .85 && 'disk'].filter(Boolean);
    const own = x => box && x ? 'container' : 'machine'; return { of: { cpu: own(box !== 'docker' || was?.u?.k === 'c'), mem: own(box !== 'docker' || now?.mem?.all < os.totalmem()), disk: own(box !== 'docker'), load: own(!loadOf()), net: own(true) }, started: start, wrong, net: now?.up !== null && !!was?.N, now: now && { cpu: now.cpu, cores: now.cores, load: now.load, mem: now.mem?.use ?? null, memAll: now.mem?.all ?? null, disk: now.disk?.use ?? null, diskAll: now.disk?.all ?? null }, last, days: [...M].map(([day, L]) => ({ day, cpu: mean(L, 'cpu'), cpuTop: top(L, 'cpu_top'), load: mean(L, 'load'), loadTop: top(L, 'load_top'), mem: mean(L, 'mem'), memTop: top(L, 'mem_top'), disk: L.at(-1).disk, up: sum(L, 'up'), down: sum(L, 'down') })), week };
  }
  look(); setTimeout(look, 5000).unref(); return { look, save, report };
}
