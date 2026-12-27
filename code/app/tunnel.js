// Internet access through a Cloudflare tunnel: an encrypted address without opening the router.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const exe = process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
export function createTunnel({ config, dataDir }) {
  const tools = path.join(dataDir, 'tools'), bin = process.env.FM_TUNNEL || path.join(tools, exe), shipped = path.join(import.meta.dirname, 'bin', exe);
  let child = null, timer = null, want = false, tries = 0, status = { state: 'off' };
  const install = () => { if (process.env.FM_TUNNEL || !fs.existsSync(shipped)) return; if (!fs.existsSync(bin) || fs.statSync(bin).size !== fs.statSync(shipped).size) { fs.mkdirSync(tools, { recursive: true }); fs.copyFileSync(shipped, bin); } };
  const run = () => {
    const n = config.net; if (!want) return;
    try { install(); } catch (e) { status = { state: 'error', error: 'The tunnel program could not be copied. ' + e.message }; return; }
    if (!fs.existsSync(bin)) { status = { state: 'error', error: 'The tunnel program is missing.' }; return; }
    status = { state: 'connecting' };
    const quick = n.mode === 'quick', c = child = spawn(bin, ['tunnel', '--no-autoupdate', ...(quick ? ['--url', `http://127.0.0.1:${config.port}`] : ['run'])], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true, env: { ...process.env, ...(quick ? {} : { TUNNEL_TOKEN: n.token }) } });
    let tail = '';
    c.stderr.on('data', d => {
      tail = (tail + d).slice(-4000); if (c !== child) return;
      const u = quick && /https:\/\/([a-z0-9-]+\.trycloudflare\.com)/.exec(tail); if (u && u[1] !== 'api.trycloudflare.com') status = { ...status, host: u[1] };
      if (/Registered tunnel connection/.test(tail)) { tries = 0; status = { state: 'on', host: quick ? status.host : n.host }; }
    });
    const gone = why => { if (c !== child) return; child = null; if (!want) return; status = { state: 'error', error: /token/i.test(tail) && /invalid|not valid/i.test(tail) ? 'Cloudflare did not accept the token. Copy it again.' : why }; timer = setTimeout(run, Math.min(60000, 3000 * 2 ** tries++)); };
    c.once('error', e => gone('The tunnel could not start. ' + e.message)).once('exit', () => gone('The connection to Cloudflare stopped. Trying again.'));
  };
  const stop = () => { want = false; clearTimeout(timer); const c = child; child = null; status = { state: 'off' }; if (c) c.kill(); };
  const start = () => { stop(); if (['quick', 'token'].includes(config.net?.mode)) { want = true; tries = 0; run(); } };
  return { start, stop, status: () => status };
}
