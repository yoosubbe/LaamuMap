# LaamuMaps 2.27.0: types of businesses with pictures (36 since 2.28.0). On a new empty map, after setup_fresh.py. All names are invented.
# FM_SHOTS=<folder> also saves pictures of the screens.
import os, re, time, requests
from pathlib import Path
from playwright.sync_api import sync_playwright
B = os.environ.get('FM_URL', 'http://localhost:8080').rstrip('/'); U = B + '/api/'; SH = os.environ.get('FM_SHOTS'); n = bad = 0
def ok(t, c, more=''):
    global n, bad; n += 1
    if not c: bad += 1; print('  WRONG:', t, more)
APP = Path(__file__).resolve().parent.parent / 'main-app/app'
K = dict(re.findall(r"^  (\w+): \['([^']+)'", (APP / 'public/kinds.js').read_text(encoding='utf8').split('export const HOUSE')[0], re.M)); T = list(K)
ok('36 types', len(T) == 36, len(T)); ok('the database knows the same types', set(re.findall(r"'(\w+)'", (APP / '035.sql').read_text().split('businesses_type_check CHECK')[1])) == set(T))
a, x = requests.Session(), requests.Session(); a.headers['X-App'] = x.headers['X-App'] = '1'; assert a.post(U + 'login', json=dict(username='admin01', password='admin-pass-1')).ok
m = a.get(U + 'map').json()
for q in m.get('biz', []): a.put(U + f"businesses/{q['id']}", json=dict(remove=True))
H = sorted([s for s in m['shapes'] if s['h'] and not s.get('g')], key=lambda s: (s['p'][0][0] - 2262) ** 2 + (s['p'][0][1] - 5400) ** 2); mid = lambda P: (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)); ids = {}
for i, k in enumerate(T):
    if k == 'gym': continue                                    # nobody has one: it must not be offered
    s = H[i * 2]; c = mid(s['p']); r = a.post(U + 'businesses', json=dict(house=s['id'], en=f'Test {i} {"Bean" if k == "cafe" else "Name"}', type=k, x=c[0], y=c[1], public=k != 'bank')); ok('add ' + k, r.ok, r.text); ids[k] = r.json().get('id')
s = H[90]; r = a.post(U + 'businesses', json=dict(house=s['id'], en='Whole Stay', type='guesthouse', whole=True)); ok('a whole place', r.ok, r.text)
c = mid(H[92]['p']); r = a.post(U + 'businesses', json=dict(house=H[92]['id'], en='Odd', type='castle', x=c[0], y=c[1])).json()['id']
all9 = {b['id']: b['t'] for b in a.get(U + 'map').json()['biz']}; ok('every type is kept', all(all9[i] == k for k, i in ids.items())); ok('an unknown type becomes a shop', all9[r] == 'shop')
g = x.get(U + 'map').json()['biz']; ok('visitors do not get the hidden one', 'bank' not in {b['t'] for b in g} and len({b['t'] for b in g}) == 34)
t = a.get(B + '/api/map.svg').text; ok('the map file has their colours', t.count('undefined') == 0 and '#ffe08f' in t)
w = re.search(r'/v/(\w+)/', x.get(B + '/').text)[1]; q = x.get(f'{B}/v/{w}/kinds.webp'); ok('the sheet: kept for good, small, not packed twice', q.headers['content-type'] == 'image/webp' and 'immutable' in q.headers['cache-control'] and len(q.content) < 95000 and 'content-encoding' not in q.headers, q.headers); ok('it is saved on phones', 'kinds.webp' in x.get(B + '/sw.js').text)
import atexit; atexit.register(lambda: err and print("browser:", err[:4])); err = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for who, size in ((None, 'phone'), ('admin01', 'phone'), ('admin01', 'computer')):
        ph = size == 'phone'; c = b.new_context(viewport=dict(width=390, height=844) if ph else dict(width=1440, height=900), has_touch=ph, is_mobile=ph, device_scale_factor=2); 
        if who: c.request.post(U + 'login', data=dict(username=who, password='admin-pass-1'), headers={'X-App': '1'})
        c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9))"); d = c.new_page(); d.set_default_timeout(8000); d.on('pageerror', lambda e: err.append(str(e))); d.on('console', lambda e: err.append(e.text) if e.type == 'error' else None); d.goto(B); time.sleep(2.5); nm = f'{who or "visitor"}, {size}'; J = d.evaluate
        def shot(t):
            if SH: d.screenshot(path=f'{SH}/{size}-{who or "visitor"}-{t}.png')
        J("""async([x,y])=>{const f=performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.endsWith('/map.js'));window.K=await import(f);K.stop?.();Object.assign(K.view,{x,y,k:2.1});K.redraw()}""", list(mid(H[8]['p']))); time.sleep(1.2); shot('map')
        d.click('#cats'); time.sleep(.4); L = J("[...document.querySelectorAll('#lay .kg9 button')].map(e=>e.innerText.trim())"); shot('list')
        ok(nm + ': the list has what is on the map', 'Gym' not in L and 'Bank' not in L and len(L) == 34, L); ok(nm + ': nothing is cut off', J("[...document.querySelectorAll('#lay .kg9 button')].every(e=>e.scrollWidth<=e.clientWidth+1)&&document.querySelector('#lay').getBoundingClientRect().right<=innerWidth&&document.querySelector('#lay').getBoundingClientRect().left>=0&&getComputedStyle(document.querySelector('#lay .kg9')).gridTemplateColumns.split(' ').length>4&&document.querySelector('#lay').scrollWidth<=document.querySelector('#lay').clientWidth"))
        d.click('#lay .kg9 button:has-text("Pharmacy")'); time.sleep(.5); ok(nm + ': only that type', J("K.M.only") == 'pharmacy' and 'Pharmacy' in d.inner_text('#cats')); J("K.view.k=.5;K.redraw()"); time.sleep(.6); shot('only')
        ok(nm + ': its sign can be tapped from far away', J("(i=>{const e=K.M.biz.get('b'+i);return K.bizAt(...K.toScreen(e.biz.x,e.biz.y))===e})(%d)" % ids['pharmacy'])); d.click('#cats .x9'); time.sleep(.3); ok(nm + ': all again', J("K.M.only") is None)
        def find(t):
            d.fill('#dock input', t); time.sleep(.4); return J("[...document.querySelectorAll('.drop .res')].map(e=>e.innerText)")
        ok(nm + ': search by word', any('Vehicle repair' in t for t in find('garage'))); ok(nm + ': search in Dhivehi', any('Bakery' in t for t in find('ބޭކަރީ'))); ok(nm + ': corner shop', any('Corner shop' in t for t in find('corner shop'))); ok(nm + ': View never shows a hidden one', not any('Bank' in t for t in find('bank'))); find('garage'); shot('search')
        d.click('.drop .res:has-text("Vehicle repair")'); time.sleep(1.5); shot('window'); ok(nm + ': its window with its picture', 'Vehicle repair' in d.inner_text('#pop') and d.locator('#pop .kp9').count() > 0)
        if who:
            d.evaluate("async i=>{const f=n=>import(performance.getEntriesByType('resource').map(e=>e.name).find(x=>x.endsWith(n)));const{find}=await f('/map.js');const e=find('b'+i);(await f('/biz.js')).bizForm(e.house,{...e.biz,type:e.biz.t,also:[]},null)}", ids['garage']); time.sleep(.6); d.click('.kf9 .it'); time.sleep(.3); ok(nm + ': 36 to choose from', d.locator('.kf9 .kg9 button').count() == 36); shot('form'); d.click('.kf9 .kg9 button:has-text("Workshop")'); time.sleep(.2); ok(nm + ': chosen and closed again', d.locator('.kf9 .kg9').count() == 0 and 'Workshop' in d.inner_text('.kf9')); d.click('button:has-text("Save")'); time.sleep(1.5)
            v = {q['id']: q['t'] for q in a.get(U + 'map').json()['biz']}; ok(nm + ': saved', v[ids['garage']] == 'workshop'); a.put(U + f'businesses/{ids["garage"]}', json=dict(house=H[T.index('garage') * 2]['id'], en='Test 20 Name', type='garage', x=mid(H[T.index('garage') * 2]['p'])[0], y=mid(H[T.index('garage') * 2]['p'])[1]))
        c.close()
    ok('no errors in the browser', not err, err[:4]); b.close()
print(f'{n - bad} of {n} right')
