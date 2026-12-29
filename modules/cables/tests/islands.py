# After tests/setup_fresh.py and tests/islands.py: cables on another island. They move with its drawing, and stay out of the map file and the older maps of the first island. All invented.
import requests, os, math
B = os.environ.get('FM_URL', 'http://localhost:8080') + '/api/'; bad = 0
a = requests.Session(); a.headers['X-App'] = '1'; assert a.post(B + 'login', json=dict(username='admin01', password='admin-pass-1')).ok
def ok(name, good, more=''):
  global bad; bad += not good; print('ok ' if good else 'BAD', name, '' if good else more)
def post(to, **k):
  r = a.post(B + to, json=k); assert r.ok, (to, r.text); return r.json()
get = lambda: a.get(B + 'map').json(); M = get(); mid = lambda s: [sum(p[i] for p in s['p']) / len(s['p']) for i in (0, 1)]
far = [s for s in M['shapes'] if s.get('i', 1) == 2]; home = [s for s in M['shapes'] if s.get('i', 1) == 1]; F, G, H = far[0]['id'], far[-1]['id'], home[300]['id']
def spots(): m = {s['id']: mid(s) for s in get()['shapes']}; return m[F], m[G], m[H]
f, g, h = spots(); line = post('lines', k='water', n='Isle pipe', p=[f, g, g])['id']; here = post('lines', k='water', n='Home pipe', p=[h, [h[0] + 80, h[1]]])['id']
pit = post('x/cables/points', w='valve', k='water', n='V 1', x=f[0], y=f[1])['id']
def check(t):
  m = get(); L = {x['id']: x for x in m['lines']}; f, g, h = spots(); q = next(x for x in m['spots'] if x['id'] == pit); d = lambda p, r: math.dist(p, r)
  ok(t, d(L[line]['p'][0], f) < .3 and d(L[line]['p'][-1], g) < .3 and d([q['x'], q['y']], f) < .3 and d(L[here]['p'][0], h) < .11, (L[line]['p'], f, g, q)); return f
start = check('drawn on both islands'); P = M['place']; keep = {k: P[k] for k in ('a', 'b', 'tx', 'ty')}
def place(p): r = a.put(B + 'place', json=dict(place=p, how='gps')); assert r.ok, r.text
place(dict(keep, tx=keep['tx'] + 3e-5, ty=keep['ty'] - 2e-5)); now = check('the drawing moved, its line and valve went along'); ok('it really moved', math.dist(start, now) > 5, (start, now))
c, s = math.cos(.02), math.sin(.02); place(dict(a=keep['a'] * c - keep['b'] * s, b=keep['a'] * s + keep['b'] * c, tx=keep['tx'], ty=keep['ty'])); check('turned, they still went along')
svg = a.get(B + 'map.svg').text; ok('the map file has only the cables of its own island', 'Home pipe' in svg and 'Isle pipe' not in svg)
one = a.get(B + 'map.svg?island=2').text; every = a.get(B + 'map.svg?island=all').text; ok('the file of the other island has only its own', 'Isle pipe' in one and 'Home pipe' not in one); ok('the file of all islands has both', 'Isle pipe' in every and 'Home pipe' in every)

# An older drawing of the first island comes back. What was done on the other island after that stays.
def use(v): r = a.post(B + f'mapversions/{v}/use', json={}); assert r.ok, r.text
V = a.get(B + 'mapversions').json(); V = V['versions'] if isinstance(V, dict) else V; cur = next(v['id'] for v in V if v.get('current')); old = next((v['id'] for v in V if v['id'] != cur and v.get('usable', True)), None)
if old:
  use(old); L = next(x for x in get()['lines'] if x['id'] == line); a.put(B + f'lines/{line}', json=dict(k='water', n='New name', p=L['p'])); use(cur); m = {x['id']: x for x in get()['lines']}
  ok('an older map leaves the other island alone', m.get(line, {}).get('n') == 'New name', m.get(line)); check('and everything is in its place')
  place(keep); use(old); check('an older map after a move'); use(cur)
else: print('-- there is no older map, that part was not tried')
place(keep); back = check('moved back'); ok('at the same spot as first', math.dist(back, start) < .5)
S = a.get(B + 'options').json()['lines'] or {}; a.put(B + 'options', json=dict(lines={**S, 'water': True}))
pub = requests.get(B + 'map', headers={'X-App': '1'}).json(); shown = any(i['id'] == 2 and not i.get('hid') for i in M['islands']); ids = {x['id'] for x in pub.get('lines', [])}; ok('the public gets a cable only on an open island', here in ids and (line in ids) == shown, (ids, shown))
a.put(B + 'options', json=dict(lines=S)); [a.put(B + f'lines/{x}', json=dict(remove=True)) for x in (line, here)]; a.put(B + f'x/cables/points/{pit}', json=dict(remove=True))
print('ALL OK' if not bad else f'{bad} BAD'); raise SystemExit(bad > 0)
