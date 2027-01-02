// The robot check: Cloudflare Turnstile, set up in Settings like the tunnel. Its box runs in a frame of its own (GET robot/box), so the app itself never lets another website's code in.
// It only counts on the web address where the keys were tried. On the server computer and its Wi-Fi address nobody is asked: that is the way in when Cloudflare has a problem.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
export const WHERE = ['register', 'login', 'fix'], ROBOT = 'The robot check\nWhen you make an account, send a correction or write a wrong password several times, Cloudflare checks that you are not a robot. For this your phone connects to Cloudflare.';
const ASK = process.env.FM_ROBOT || 'https://challenges.cloudflare.com/turnstile/v0/siteverify', CF = 'https://challenges.cloudflare.com', KEY = /^[\w.-]{10,100}$/, LATER = 10 * 60000;
const day = (d = Date.now()) => new Date(d + 5 * 36e5).toISOString().slice(0, 10);

export function createRobot({ on, need, str, tx, log, config, saveConfig, can, hostOf, isHttps, ipOf, dataDir }) {
  const now = () => config.robot ?? {}, whereNow = () => Object.fromEntries(WHERE.map(k => [k, now().where?.[k] !== false])), home = () => ['token', 'proxy'].includes(config.net?.mode) && config.net.host || null;
  let problem = null; // what Cloudflare said about the keys the last time
  const works = () => now().on === true && !!now().host && now().host === home(), asks = (req, what) => works() && whereNow()[what] && hostOf(req) === now().host && isHttps(req);

  /* ---------- how many were stopped ---------- */
  // Someone who was asked and then passes is a person. Only who never passes counts. No internet address is ever written down.
  const file = path.join(dataDir, 'robots.json'), waiting = new Map(), tally = (() => { try { const o = JSON.parse(fs.readFileSync(file, 'utf8')); return o && typeof o === 'object' ? o : {}; } catch { return {}; } })();
  const sweep = all => { let n = 0; for (const [k, w] of waiting) if (all || Date.now() - w.at > LATER) { tally[day(w.at)] = (tally[day(w.at)] ?? 0) + w.n; waiting.delete(k); n++; } if (!n) return; const old = day(Date.now() - 7 * 864e5); for (const d in tally) if (d <= old) delete tally[d]; try { fs.writeFileSync(file, JSON.stringify(tally)); } catch {} };
  const stopped = () => { sweep(); const old = day(Date.now() - 7 * 864e5); return Object.entries(tally).reduce((s, [d, n]) => d > old ? s + n : s, 0); };
  const refuse = (req, what, msg) => { const k = ipOf(req), w = waiting.get(k); if (w) w.n++; else { sweep(waiting.size > 20000); waiting.set(k, { at: Date.now(), n: 1 }); } throw Object.assign(Error(msg), { status: 403, more: { robot: what } }); };

  /* ---------- asking Cloudflare ---------- */
  const minute = new Map(), slow = req => { const k = ipOf(req), t = Date.now(); if (minute.size > 20000) minute.clear(); const v = minute.get(k); if (!v || t - v.at > 60000) minute.set(k, { at: t, n: 1 }); else need(++v.n <= 60, 'Too many requests. Wait a minute and try again.', 429); };
  // true: a person. false: not, or the token is old or used. null: Cloudflare did not answer, or does not know the secret key.
  async function verify(req, token, what, host) {
    const idempotency_key = crypto.randomUUID();
    for (let i = 0; i < 2; i++) try {
      const r = await fetch(ASK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: now().secret, response: token, remoteip: ipOf(req), idempotency_key }), signal: AbortSignal.timeout(5000) }), j = await r.json(), E = j['error-codes'] ?? [];
      if (j.success === true) { problem = null; return j.hostname === host && j.action === what; }
      if (E.some(e => /-input-secret$/.test(e))) { problem = 'Cloudflare does not know the secret key. Copy it again.'; return null; }
      if (E.includes('internal-error') || !E.length) continue;
      return false;
    } catch {}
    if (!problem) console.error(new Date().toISOString(), 'The robot check of Cloudflare did not answer.');
    problem ??= 'Cloudflare did not answer the last time.'; return null;
  }
  // Goes on when this request needs no check, or passes it. open: also when Cloudflare does not answer.
  async function check(req, what, token, { open } = {}) {
    if (!asks(req, what)) return; if (typeof token !== 'string' || !token || token.length > 2048) refuse(req, what, 'Show that you are not a robot first.');
    slow(req); const ok = await verify(req, token, what, now().host); if (ok === null) { need(open, 'The robot check does not answer. Try again in a few minutes.', 503); return; }
    if (!ok) refuse(req, what, 'The robot check did not work. Try again.'); waiting.delete(ipOf(req));
  }

  /* ---------- the box ---------- */
  on('GET', 'robot/box', null, async ({ req, res, url, user }) => {
    const a = url.searchParams.get('a'), R = now(); need(a === 'try' ? can(user, 'settings') && hostOf(req) === home() : WHERE.includes(a) && asks(req, a), 'Not found.', 404); need(KEY.test(R.site ?? ''), 'Not found.', 404);
    const nonce = crypto.randomBytes(16).toString('base64');
    res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic' ${CF}; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${CF}; frame-src ${CF}; frame-ancestors 'self'; base-uri 'none'; form-action 'none'`);
    res.setHeader('X-Frame-Options', 'SAMEORIGIN'); res.setHeader('Referrer-Policy', 'strict-origin'); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Robot check</title><style>html,body{margin:0;background:transparent;overflow:hidden}</style><div id="b"></div><script nonce="${nonce}">const say=(t,v)=>parent.postMessage({robot:t,v},location.origin);function ready(){const s=innerWidth<300;say('ready',s?142:67);turnstile.render('#b',{sitekey:${JSON.stringify(R.site)},action:${JSON.stringify(a)},size:s?'compact':'flexible',theme:'light',language:'en',callback:t=>say('ok',t),'expired-callback':()=>say('old'),'timeout-callback':()=>say('old'),'unsupported-callback':()=>say('bad','browser'),'error-callback':c=>{say('bad',String(c??''));return true}})}</script><script nonce="${nonce}" async src="${CF}/turnstile/v0/api.js?render=explicit&onload=ready" id="s"></script><script nonce="${nonce}">document.getElementById('s').onerror=()=>say('bad','load')</script>`); return res;
  });

  /* ---------- settings ---------- */
  // The secret key never leaves the server.
  const state = () => { const R = now(); return { on: works(), site: R.site ?? '', hasSecret: !!R.secret, tried: !!R.host && R.host === home(), moved: R.on === true && !works() ? R.host : undefined, home: home(), where: whereNow(), stopped: stopped(), problem: works() ? problem : null }; };
  const word = () => !works() ? 'Off' : problem ? 'Problem' : 'On';
  on('GET', 'robot', 'settings', state);
  on('PUT', 'robot', 'settings', async ({ user, body }) => {
    const R = now(), site = 'site' in body ? str(body.site, 200) : R.site ?? '', secret = site && (str(body.secret, 200) || R.secret) || '', same = site === R.site && secret === R.secret, where = { ...whereNow(), ...Object.fromEntries(WHERE.filter(k => typeof body.where?.[k] === 'boolean').map(k => [k, body.where[k]])) };
    need(!site && !secret || KEY.test(site) && KEY.test(secret), !KEY.test(site) ? 'Paste the site key from Cloudflare.' : 'Paste the secret key from Cloudflare.'); need(!site || site !== secret, 'These are the same key twice. Cloudflare gives a site key and a secret key.');
    const host = same ? R.host : undefined, yes = body.on === true; need(!yes || host && host === home(), 'Try the keys first.'); const v = { on: yes, site, secret, host, where };
    await tx(t => log(t, user, 'Robot check changed', yes ? 'On' : 'Off', { on: R.on === true, ...whereNow() }, { on: yes, ...where, ...(!same && { keys: 'new' }) })); if (!same) problem = null; config.robot = v; saveConfig(); return state();
  });
  // The keys work when a check with them passes here. Before that it cannot be switched on, so wrong keys lock nobody out.
  on('POST', 'robot/try', 'settings', async ({ req, body }) => {
    const h = home(), R = now(); need(h && hostOf(req) === h && isHttps(req), `Open the app at ${h ? 'https://' + h : 'its own web address'} to try the keys.`); need(typeof body.robot === 'string' && body.robot && body.robot.length <= 2048, 'Bad request.'); const was = R.secret + R.site; slow(req);
    const ok = await verify(req, body.robot, 'try', h); need(ok !== null, problem ?? 'Cloudflare did not answer. Try again.', 502); need(ok, 'Cloudflare did not accept this try. Do it again. If it stays, both keys have to be from the same widget.'); need(now().secret + now().site === was, 'The keys were changed. Try again.', 409);
    config.robot = { ...now(), host: h }; saveConfig(); return state();
  });
  return { check, asks, word, on: works };
}
