# The first visit and the rides of visitors (2.9.0), after islands.py. All data is invented.
import os, sys, json, math, requests
from playwright.sync_api import sync_playwright
H = os.environ.get('FM_URL', 'http://localhost:8080'); SHOT = os.environ.get('SHOT'); bad = n = 0
def ok(t, y, *m):
    global bad, n; n += 1
    if not y: bad += 1; print('WRONG', t, str(m)[:400])
s = requests.Session(); s.headers['X-App'] = '1'; s.post(H + '/api/login', json=dict(username='admin01', password='admin-pass-1')); v = requests.Session(); v.headers['X-App'] = '1'
def put(u, **b): return s.put(f'{H}/api/{u}', json=b)
put('public', on=True); m = s.get(H + '/api/map').json(); P = m['place']
st = v.get(H + '/api/state').json(); ok('the message', st['first']['title'] == 'LaamuMaps' and 'used to correct the roads' in st['first']['about'] and st['first']['rides'], st.get('first')); ok('not for people who are signed in', 'first' not in s.get(H + '/api/state').json())
ok('no checked roads for visitors', not any(len(k) > 3 for d in v.get(H + '/api/map').json().get('driven', []) for k in d.get('k', [])))
MOCK = """() => 0; window.__t = 0; const now = Date.now.bind(Date); Date.now = () => now() + window.__t; window.__cb = []; const g = { watchPosition: ok => { window.__asked = (window.__asked || 0) + 1; window.__cb.push(ok); return window.__cb.length; }, clearWatch: i => { window.__cb[i - 1] = null; }, getCurrentPosition: () => {} };
Object.defineProperty(navigator, 'geolocation', { value: g, configurable: true }); navigator.permissions.query = async () => ({ state: 'granted' });
window.ride = (L, sec) => { for (const p of L) { window.__t += sec * 1000; for (const f of window.__cb) f && f({ coords: { latitude: p[0], longitude: p[1], accuracy: 6, heading: null, speed: null } }); } };"""
def line(lat, lng, metres, step=9, a=.6): return [[lat + math.cos(a) * d / 110580, lng + math.sin(a) * d / 111320] for d in range(0, metres, step)]
LL = s.get(H + '/api/map').json()['place']
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True, device_scale_factor=2 if SHOT else 1, service_workers='block'); c.add_init_script(MOCK); g = c.new_page(); g.set_default_timeout(6000); err = []; g.on('pageerror', lambda e: err.append(str(e))); sent = []; g.on('request', lambda r: '/api/rides' in r.url and sent.append(json.loads(r.post_data)))
    shot = lambda k: SHOT and (g.wait_for_timeout(500), g.screenshot(path=f'{SHOT}/{k}.png'))
    g.goto(H); d = g.locator('#ovl'); d.wait_for(); shot('visit-1'); t = d.inner_text(); ok('the words', t.startswith('LaamuMaps') and 'Your name and phone are not saved with it.' in t and 'terms of use' in t and 'elcome' not in t, t); ok('the use of the rides is bold', 'used to correct the roads on the map.' in d.locator('b').inner_text()); ok('one button', d.locator('.btn').count() == 1)
    ok('no place before Accept', g.evaluate('window.__asked || 0') == 0)
    d.get_by_text('terms of use').click(); d.get_by_text('What you send us').wait_for(); shot('visit-2'); d.get_by_text('Back').click(); d.get_by_text('Accept', exact=True).click(); g.wait_for_timeout(500); ok('then the place', g.evaluate('window.__asked') > 0)
    at = g.evaluate("async () => { const f = n => import(performance.getEntriesByType('resource').map(e => e.name).find(x => x.includes('/' + n))), { toLl } = await f('geo.js'), { G } = await f('layers.js'), o = toLl(G.place, 5000, 5000); return [o.lat, o.lng]; }")
    R = line(*at, 1500); g.evaluate('L => ride(L, 1)', R); g.wait_for_timeout(300); far = lambda a, q: math.hypot((a[0] - q[0]) * 110580, (a[1] - q[1]) * 111320)
    ok('two pieces', len(sent) in (1, 2), len(sent)); ok('only places', all(list(x) == ['p'] and all(len(q) == 2 for q in x['p']) for x in sent)); ok('not the start', all(far(R[0], q) >= 99 for x in sent for q in x['p'])); ok('not the end', all(far(R[-1], q) >= 99 for x in sent for q in x['p']))
    if len(sent) > 1: ok('a gap between the pieces', 28 < far(sent[0]['p'][-1], sent[1]['p'][0]) < 100, far(sent[0]['p'][-1], sent[1]['p'][0]))
    k = len(sent); g.evaluate('L => { window.__t += 300000; ride(L, 1); }', line(at[0] + .004, at[1], 420)); g.evaluate('L => { window.__t += 300000; ride(L, 1); }', line(at[0], at[1], 20)); g.wait_for_timeout(300); ok('the end of a ride comes later, without its last part', len(sent) == k + 1 or len(sent) == k + 2, len(sent), k)
    k = len(sent); g.evaluate('L => { window.__t += 300000; ride(L, 7); }', line(at[0] + .008, at[1], 1500)); g.wait_for_timeout(300); g.evaluate('L => { window.__t += 300000; ride(L, 1); }', line(at[0], at[1], 20)); g.wait_for_timeout(300); ok('walking is no ride', len(sent) == k, len(sent) - k)
    g.get_by_label('Menu').first.click(); g.locator('#side').get_by_text('Terms of use').click(); g.get_by_text('Use my rides for the map').wait_for(); shot('visit-3'); g.locator('#page input[type=checkbox]').evaluate('e => e.click()'); k = len(sent); g.evaluate('L => { window.__t += 300000; ride(L, 1); }', line(at[0] + .01, at[1], 1500)); g.wait_for_timeout(300); ok('turned off: nothing', len(sent) == k)
    g.reload(); g.wait_for_timeout(1500); ok('asked only once', g.locator('#ovl').count() == 0)
    # Settings: other words, and again for everyone.
    r = put('firstvisit', title='LaamuMaps', about='Hello', terms='', rides=True); ok('rides must be said', r.status_code == 400 and 'rides' in r.text, r.text); r = put('firstvisit', title='x', about='Your ride is used. For the council', terms='', rides=True); ok('no such words', r.status_code == 400, r.text)
    a = b.new_context(viewport=dict(width=390, height=844), device_scale_factor=2 if SHOT else 1, service_workers='block'); a.request.post(H + '/api/login', headers={'X-App': '1'}, data=dict(username='admin01', password='admin-pass-1')); w = a.new_page(); w.set_default_timeout(6000); w.on('pageerror', lambda e: err.append(str(e))); w.goto(H); w.wait_for_timeout(1500); ok('nobody who is signed in is asked', w.locator('.agr').count() == 0)
    w.get_by_text('Not now').click(); w.get_by_label('Menu').first.click(); w.wait_for_timeout(500); w.locator('#side .nv', has_text='Settings').click(); w.get_by_text('Public map').first.click(); w.get_by_text('First visit').click(); w.get_by_label('Title').wait_for(); SHOT and w.screenshot(path=f'{SHOT}/visit-4.png'); w.get_by_label('Title').fill('Our map'); w.get_by_text('Show it to everyone again').click(); w.get_by_role('button', name='Save').click(); w.wait_for_timeout(700)
    g.reload(); d.wait_for(); ok('the new title, asked again', 'Our map' in d.inner_text()); put('firstvisit', title='', about='', terms='', rides=False); g.reload(); d.wait_for(); ok('without rides it does not speak of them', 'ride' not in d.inner_text(), d.inner_text()); d.get_by_text('Accept', exact=True).click(); g.wait_for_timeout(400); q = v.post(H + '/api/rides', json=dict(p=R[:40])); ok('not taken when it is off', q.status_code == 409, q.text)
    put('firstvisit', title='', about='', terms='', rides=True)
    for name, body in [('too short', R[:5]), ('jumps', [R[0], R[60]] * 10), ('far away', line(20, 20, 500)), ('no numbers', [['a', 1]] * 20)]: q = v.post(H + '/api/rides', json=dict(p=body)); ok('refused: ' + name, q.status_code == 400, q.text)
    ok('not from people who are signed in', s.post(H + '/api/rides', json=dict(p=R[:40])).status_code == 409); ok('visitors cannot read them', v.get(H + '/api/drives/file').status_code == 401 and v.get(H + '/api/firstvisit').status_code == 401)
    F = s.get(H + '/api/drives/file').json()['features']; V = [f for f in F if f['properties']['kind'] == 'visitor']; ok('saved without anything else', len(V) > 2 and all(set(f['properties']) == {'kind', 'day', 'metres'} for f in V), V[:1])
    ok('no errors', not err, err); b.close()
print(f'{bad} WRONG' if bad else 'ALL OK', n, 'checks'); sys.exit(bad > 0)
