# LaamuMaps 2.30.0: Green zone, the fourth mark of a plot. On a new empty map, after setup_fresh.py. FM_SHOTS=<folder> also saves pictures.
import os, requests
from playwright.sync_api import sync_playwright
B = os.environ.get('FM_URL', 'http://localhost:8080').rstrip('/'); U = B + '/api/'; SH = os.environ.get('FM_SHOTS'); n = bad = 0
def ok(t, c, more=''):
    global n, bad; n += 1
    if not c: bad += 1; print('  WRONG:', t, more)
a, x = requests.Session(), requests.Session()
for s in (a, x): s.headers['X-App'] = '1'
assert a.post(U + 'login', json=dict(username='admin01', password='admin-pass-1')).ok
mid = lambda P: (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)); M = lambda s=a: s.get(U + 'map').json(); st = lambda s=a: {q['id']: q.get('st') for q in M(s)['shapes']}
H = sorted([s for s in M()['shapes'] if s['h'] and not s.get('g') and s.get('en')], key=lambda s: (mid(s['p'])[0] - 2262) ** 2 + (mid(s['p'])[1] - 5400) ** 2); I = [s['id'] for s in H]
a.put(U + 'options', json=dict(marks=False)); mark = lambda ids, m: a.put(U + 'marks', json=dict(ids=ids, mark=m))
ok('many at once', mark(I[:3], 'zone').json() == {'changed': 3} and [st()[i] for i in I[:3]] == ['zone'] * 3); ok('another word is refused', mark(I[:1], 'park').status_code == 400 and 'green zone' in mark(I[:1], 'park').text)
for i, m in zip(I[3:6], ('live', 'build', 'empty')): mark([i], m)
d = a.get(U + 'address/' + I[0]).json(); ok('on the card', d['st'] == 'zone'); keep = dict(en=d['en'], dv=d.get('dv') or '', n=d.get('n') or '', h=True, c=d.get('c')); a.put(U + 'address/' + I[0], json=dict(keep, st='live')); a.put(U + 'address/' + I[0], json=dict(keep, st='zone')); ok('the form sets it', st()[I[0]] == 'zone')
ok('in the history', 'Green zone' in a.get(U + 'history').text); ok('visitors do not get it', not any(st(x).values())); f = a.get(U + 'map.svg').text; ok('in the map file', 'data-name="Green zone" fill="#cbe5b6"' in f)
a.put(U + 'mapcolors', json=dict(zone='#b0d090')); ok('its colour can change', M()['colors']['zone'] == '#b0d090', M().get('colors')); a.put(U + 'mapcolors', json=dict(first=True)); ok('and back', M()['colors']['zone'] == '#cbe5b6')
a.put(U + 'options', json=dict(marks=True)); ok('visitors get it with the switch on', st(x)[I[0]] == 'zone')

with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h in (('phone', 390, 844), ('small', 320, 640), ('computer', 1280, 800)):
        c = b.new_context(viewport=dict(width=w, height=h), device_scale_factor=2 if SH else 1, has_touch=w < 500); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(B); g.evaluate("localStorage.setItem('welcome','1')"); g.evaluate("k=>fetch('/api/login',{method:'POST',headers:{'X-App':'1','Content-Type':'application/json'},body:JSON.stringify({username:'admin01',password:'admin-pass-1'})})", 0); g.reload(); g.wait_for_selector('#lgd', timeout=20000); g.wait_for_timeout(700)
        L = g.evaluate("(()=>{const e=document.querySelector('#lgd'),r=e.getBoundingClientRect(),x=e.querySelector('.cl9').getBoundingClientRect();return{all:[...e.querySelectorAll('.ln9 span')].map(s=>{const q=s.getBoundingClientRect();return[s.textContent,q.left>=r.left&&q.right<=x.left+1&&q.top>=r.top&&q.bottom<=r.bottom]}),in:r.right<=innerWidth}})()")
        ok(name + ': all four names fit', len(L['all']) == 4 and L['in'] and all(k[1] for k in L['all']), L)
        if SH: g.screenshot(path=f'{SH}/zone-{name}-map.png')
        g.evaluate("async i=>{const v=document.querySelector('script[src*=app]').src.replace(/[^/]+$/,'');const m=await import(v+'mods.js');m.app.openHouse?.((await import(v+'map.js')).find(i))}", I[0]); g.wait_for_timeout(900)
        if not g.query_selector('.mk3'):
            e = g.query_selector('text=Edit address') or g.query_selector('text=Edit'); e and e.click(); g.wait_for_timeout(700)
        T = g.evaluate("[...document.querySelectorAll('.mk3 button')].map(e=>[e.textContent,e.className,(()=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect().right<=e.getBoundingClientRect().right-3})(),e.offsetHeight])"); ok(name + ': four choices, the right one is on', [t[0] for t in T] == ['Lived in', 'Under construction', 'Empty plot', 'Green zone'] and 'on' in T[3][1] and all(t[2] and t[3] >= 48 for t in T), T)
        if SH: g.screenshot(path=f'{SH}/zone-{name}-edit.png')
        ok(name + ': no errors', not errs, errs); c.close()
    b.close()
print(f'{bad} WRONG of {n}' if bad else f'ALL OK {n}')
