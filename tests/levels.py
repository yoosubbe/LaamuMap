# LaamuMaps 2.28.0, and two sizes for a logo of 2.29.0: icons that come with the zoom, their levels, and logos. On a new empty map, after setup_fresh.py. All names and logos are invented.
# FM_SHOTS=<folder> also saves pictures of the screens.
import os, io, re, time, base64, requests
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
B = os.environ.get('FM_URL', 'http://localhost:8080').rstrip('/'); U = B + '/api/'; SH = os.environ.get('FM_SHOTS'); n = bad = 0
def ok(t, c, more=''):
    global n, bad; n += 1
    if not c: bad += 1; print('  WRONG:', t, more)
def S(u=None):
    s = requests.Session(); s.headers['X-App'] = '1'
    if u: assert s.post(U + 'login', json=dict(username=u, password='admin-pass-1')).ok
    return s
def pic(w, h, bg, fg, kind='JPEG'):
    i = Image.new('RGBA' if kind == 'PNG' else 'RGB', (w, h), bg); d = ImageDraw.Draw(i); d.ellipse((h * .2, h * .2, h * .8, h * .8), fill=fg); f = io.BytesIO(); i.save(f, kind); return f.getvalue()
b64 = lambda b: base64.b64encode(b).decode(); a, x = S('admin01'), S(); biz = lambda s=a: {q['id']: q for q in s.get(U + 'map').json()['biz']}
for q in biz().values(): a.put(U + f"businesses/{q['id']}", json=dict(remove=True))
a.put(U + 'icons', json=dict(first=True)); m = a.get(U + 'map').json(); mid = lambda P: (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)); cat = {c['icon']: c['id'] for c in m['categories']}
H = sorted([s for s in m['shapes'] if s['h'] and not s.get('g') and s.get('en') and s.get('c') not in [cat[k] for k in ('mosque', 'school', 'ball')]], key=lambda s: (mid(s['p'])[0] - 2262) ** 2 + (mid(s['p'])[1] - 5400) ** 2)

# ---------- the server ----------
V = lambda s=a: s.get(U + 'map').json()['icons']; four = ['always', 'important', 'normal', 'small']
ok('four levels to start', [l['id'] for l in V()['levels']] == four and V()['kinds'] == {}); ok('visitors get no names of levels', all('name' not in l and 'k' in l for l in V(x)['levels']))
new = lambda i, **k: a.post(U + 'businesses', json=dict(dict(house=H[i]['id'], en=f'Test {i}', x=mid(H[i]['p'])[0], y=mid(H[i]['p'])[1]), **k))
A = new(0, type='studio').json()['id']; C = new(3, type='cafe', level='always').json()['id']; P = new(6, type='tailor', level='small', public=False).json()['id']; ok('kept', biz()[C].get('l') == 'always' and 'l' not in biz()[A])
ok('an unknown level is refused', new(9, type='cafe', level='gold').status_code == 400)
form = lambda i, k, **o: a.put(U + f'businesses/{i}', json=dict(dict(house=H[k]['id'], en=f'Test {k}', type={A: 'studio', C: 'cafe', P: 'tailor'}[i], x=mid(H[k]['p'])[0], y=mid(H[k]['p'])[1], public=i != P), **o))
ok('a form from before keeps the level', form(C, 3).ok and biz()[C]['l'] == 'always'); ok('and back to its kind', form(C, 3, level=None).ok and 'l' not in biz()[C])
r = a.post(U + 'icons/levels', json=dict(name='Visitor spots', k=.15)); ok('a level of his own, in its place', r.ok and [l['name'] for l in V()['levels']] == ['Always', 'Visitor spots', 'Important', 'Normal', 'Small']); own = V()['levels'][1]['id']
ok('no two with one name', a.post(U + 'icons/levels', json=dict(name='small', k=1)).status_code == 400); ok('it needs a name and a zoom', a.post(U + 'icons/levels', json=dict(name=' ', k=1)).status_code == 400 and a.post(U + 'icons/levels', json=dict(name='A', k='x')).status_code == 400)
ok('a kind goes to another level', a.put(U + 'icons', json=dict(kinds=dict(cafe=own, mosque='small'))).ok and V()['kinds'] == dict(cafe=own, mosque='small')); a.put(U + 'icons', json=dict(kinds=dict(mosque='always'))); ok('the first level again is no change', V()['kinds'] == dict(cafe=own))
ok('only kinds that exist', a.put(U + 'icons', json=dict(kinds=dict(castle='small'))).status_code == 400 and a.put(U + 'icons', json=dict(kinds=dict(cafe='gold'))).status_code == 404)
K0 = [l['k'] for l in V()['levels']]; O = [l['id'] for l in V()['levels']]; O.insert(0, O.pop()); ok('another order', a.put(U + 'icons', json=dict(order=O)).ok); W = V()['levels']; ok('the top one starts first, the zooms stay', [l['id'] for l in W] == O and [l['k'] for l in W] == K0); ok('half an order is refused', a.put(U + 'icons', json=dict(order=O[:3])).status_code == 400 and a.put(U + 'icons', json=dict(order=[O[0]] * 5)).status_code == 400); a.put(U + 'icons', json=dict(order=O[1:] + O[:1]))
ok('a new name and start', a.put(U + f'icons/levels/{own}', json=dict(name='Tourist places', k=.5)).ok and V()['levels'][2] == dict(id=own, name='Tourist places', k=.5)); ok('never so close by that it is not found', a.put(U + 'icons/levels/small', json=dict(k=8.9)).ok and V()['levels'][-1]['k'] == 4); a.put(U + 'icons/levels/small', json=dict(k=1.5))
for i in range(3): a.post(U + 'icons/levels', json=dict(name=f'L{i}', k=1 + i / 10))
ok('eight are the most', len(V()['levels']) == 8 and a.post(U + 'icons/levels', json=dict(name='L9', k=1)).status_code == 400)
form(C, 3, level=own); ok('the first four stay', a.put(U + 'icons/levels/normal', json=dict(remove=True)).status_code == 400); a.put(U + f'icons/levels/{own}', json=dict(remove=True)); ok('its places and kinds go to the next level', biz()[C]['l'] == 'normal' and own not in str(V()), V())
ok('back to the first ones', a.put(U + 'icons', json=dict(first=True)).ok and [l['id'] for l in V()['levels']] == four and V()['kinds'] == {}); form(C, 3, level=None)
ok('visitors change nothing', all(q.status_code == 401 for q in (x.put(U + 'icons', json=dict(first=True)), x.post(U + 'icons/levels', json=dict(name='Z', k=1)), x.put(U + 'icons/levels/small', json=dict(k=1)))))
a.post(U + 'users', json=dict(username='edit28', password='admin-pass-1', rights=['house', 'edit'])); e = requests.Session(); e.headers['X-App'] = '1'; e.post(U + 'login', json=dict(username='edit28', password='admin-pass-1')); r = e.post(U + 'password', json=dict(password='admin-pass-2', now='admin-pass-1', old='admin-pass-1', current='admin-pass-1'))
if e.get(U + 'map').ok: ok('an editor sets the level of a place, not the levels', 'name' in V(e)['levels'][0] and e.put(U + f'businesses/{C}', json=dict(house=H[3]['id'], en='Test 3', type='cafe', x=mid(H[3]['p'])[0], y=mid(H[3]['p'])[1], level='important')).ok and e.put(U + 'icons', json=dict(first=True)).status_code == 403); form(C, 3, level=None)
else: print('  (the account of an editor was not tried)')
L1 = pic(192, 192, '#0f7c80', '#ffffff'); ok('a logo', form(A, 0, logo=b64(L1), size=1.5).ok); g = biz()[A]; ok('with its size', len(g['g']) == 16 and g['z'] == 1.5); ok('from far like the other icons', 'f' not in g); form(A, 0, far=.8); ok('its size from far', biz()[A].get('f') == .8 and biz(x)[A].get('f') == .8 and biz()[A]['z'] == 1.5); form(A, 0, far=1); ok('visitors see it', biz(x)[A]['g'] == g['g'] and x.get(U + 'logo/' + g['g']).content[:2] == b'\xff\xd8')
ok('it stays when the form does not send it', form(A, 0).ok and biz()[A]['g'] == g['g'] and biz()[A]['z'] == 1.5); form(P, 6, logo=b64(pic(192, 192, '#17212a', '#ffd58a'))); h = biz()[P]['g']; ok('the logo of a hidden place is not for visitors', P not in biz(x) and x.get(U + 'logo/' + h).status_code == 404 and a.get(U + 'logo/' + h).ok and h not in x.get(U + 'map').text)
ok('no other files, no big ones, no other sizes', all(form(A, 0, **o).status_code == 400 for o in (dict(logo=b64(b'<svg onload=x>' * 90)), dict(logo=b64(pic(300, 192, '#fff', '#000'))), dict(logo=b64(pic(900, 900, '#fff', '#000'))), dict(size=9), dict(size='x'), dict(far=9), dict(far='x')))); ok('nothing changed by that', biz()[A]['g'] == g['g'])
form(C, 3, logo=b64(L1)); form(A, 0, logo=None); ok('gone, and the icon of its kind is back', 'g' not in biz()[A] and x.get(U + 'logo/' + g['g']).ok); form(C, 3, logo=None); ok('a logo that nobody uses is not kept', x.get(U + 'logo/' + g['g']).status_code == 404)
for q in biz().values(): a.put(U + f"businesses/{q['id']}", json=dict(remove=True))

# ---------- the screen ----------
T = ['cafe', 'shop', 'pharmacy', 'tailor', 'market', 'studio', 'bank', 'salon', 'laundry', 'garage', 'grocery', 'fuel']; ids = {}
for i, k in enumerate(T * 3): c = mid(H[i]['p']); ids.setdefault(k, a.post(U + 'businesses', json=dict(house=H[i]['id'], en=f'{"Bean" if k == "cafe" else k.title()} {i}', type=k, x=c[0], y=c[1])).json()['id'])
two = [a.post(U + 'businesses', json=dict(house=H[40]['id'], en=f'Same spot {i}', type='other', x=mid(H[40]['p'])[0], y=mid(H[40]['p'])[1])).json()['id'] for i in (1, 2)]
form2 = lambda i, k, **o: a.put(U + f'businesses/{ids[k]}', json=dict(dict(house=H[i]['id'], en=f'{k.title()} {i}', type=k, x=mid(H[i]['p'])[0], y=mid(H[i]['p'])[1]), **o)); form2(5, 'studio', logo=b64(L1), size=1.6); form2(3, 'tailor', level='always')
err = []
import tempfile; F = tempfile.mkdtemp(); open(F + '/wide.png', 'wb').write(pic(700, 200, (0, 0, 0, 0), (200, 50, 31, 255), 'PNG'))
with sync_playwright() as p:
    b = p.chromium.launch()
    for who, size in ((None, 'phone'), ('admin01', 'phone'), ('admin01', 'computer')):
        ph = size == 'phone'; c = b.new_context(viewport=dict(width=390, height=844) if ph else dict(width=1440, height=900), has_touch=ph, is_mobile=ph, device_scale_factor=2)
        if who: c.request.post(U + 'login', data=dict(username=who, password='admin-pass-1'), headers={'X-App': '1'})
        c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9))"); d = c.new_page(); d.set_default_timeout(8000); d.on('pageerror', lambda e: err.append(str(e))); d.on('console', lambda e: err.append(e.text) if e.type == 'error' else None); d.goto(B); d.wait_for_selector('#dock'); time.sleep(1.5); J = d.evaluate; nm = f'{size} {who or "visitor"}'
        def shot(t):
            if SH: d.screenshot(path=f'{SH}/lv-{size}-{who or "visitor"}-{t}.png')
        J("async()=>{window.at=n=>import(performance.getEntriesByType('resource').map(e=>e.name).find(x=>x.endsWith(n)));window.K=await at('/map.js')}")
        see = lambda k, i=0: (J("([x,y,k])=>{K.stop?.();Object.assign(K.view,{x,y,k});K.redraw()}", [*mid(H[i]['p']), k]), time.sleep(.5))
        on = "(k)=>K.M.biz.size&&[...K.M.biz.values()].filter(e=>K.bizAt(...K.toScreen(e.biz.x,e.biz.y))===e).map(e=>e.biz.t)"
        see(.2); L = set(J(on, 0)); shot('far'); ok(nm + ': far away only what is always there', L and L <= {'market', 'tailor'}, L); ok(nm + ': a tap on nothing there', 'shop' not in L)
        ok(nm + ': a mosque has its sign', J("(()=>{const m=K.M.cats.find(c=>c.icon==='mosque').id,u=K.M.units.find(u=>u.c===m&&u.en);Object.assign(K.view,{x:u.cx,y:u.cy,k:.3});K.redraw();const b=K.bizAt(...K.toScreen(u.cx,u.cy));return b?.c===m})()"))
        see(.4); L = set(J(on, 0)); ok(nm + ': then the important ones', 'pharmacy' in L or 'bank' in L or 'fuel' in L, L); ok(nm + ': but no cafés yet', not L & {'cafe', 'laundry', 'shop'}, L); see(1.1); L = set(J(on, 0)); shot('streets'); ok(nm + ': streets: cafés and shops, no laundry', L & {'cafe', 'shop', 'salon'} and 'laundry' not in L, L)
        see(3.2); L = J("[...K.M.biz.values()].filter(e=>K.bizAt(...K.toScreen(e.biz.x,e.biz.y))).length"); shot('near'); ok(nm + ': close by every one is there, also two on one spot', L == 38, L); ok(nm + ': and every name', J("(async()=>{const T=new Set(),f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...a){T.add(t);return f.call(this,t,...a)};for(const e of K.M.biz.values()){Object.assign(K.view,{x:e.biz.x,y:e.biz.y,k:3.4});K.redraw();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}CanvasRenderingContext2D.prototype.fillText=f;return[...K.M.biz.values()].filter(e=>!T.has(e.en)||!T.has(e.house.en)&&e.house.en&&!T.has(e.house.en.split(' ')[0])).map(e=>e.en)})()") == [])
        clear = J("""()=>{const bad=[];for(const k of[.15,.3,.5,.75,1,1.3,1.6,2,2.4,2.9]){K.view.k=k;K.redraw();const L=[...K.M.biz.values()].filter(e=>K.bizAt(...K.toScreen(e.biz.x,e.biz.y))===e).map(e=>K.toScreen(e.biz.x,e.biz.y));for(let i=0;i<L.length;i++)for(let j=0;j<i;j++)if(Math.hypot(L[i][0]-L[j][0],L[i][1]-L[j][1])<20)bad.push(k)}return bad}"""); ok(nm + ': no sign on another one', not clear, clear)
        see(1.3); s0 = J(on, 0); J("K.view.x+=130;K.view.y+=60;K.kick()"); time.sleep(.4); ok(nm + ': the same ones after the map moved', J(on, 0) == s0)
        see(.25); d.click('#cats'); d.click('#lay .kg9 button:has-text("Laundry")'); time.sleep(.4); ok(nm + ': a chosen kind shows from everywhere, and only that', set(J(on, 0)) == {'laundry'}, J(on, 0)); d.click('#cats .x9'); time.sleep(.2)
        d.click('#cats'); d.click('#lay .r:has-text("Mosque")'); time.sleep(.4); ok(nm + ': a chosen category too', J(on, 0) == []); d.click('#cats .x9'); time.sleep(.2)
        d.fill('#dock input', 'studio'); time.sleep(.5); ok(nm + ': search finds a studio, with its logo', 'Studio' in d.inner_text('.drop') and d.locator('.drop .cn9').count() > 0); d.click('.drop .res:has(.cn9)'); time.sleep(1.5); shot('logo'); ok(nm + ': and its window has it', d.locator('#pop .cn9').count() == 1)
        J("K.view.k=.2;K.redraw()"); time.sleep(.3); d.keyboard.press('Escape')
        if not who: c.close(); continue
        # the form
        J("async i=>{const e=K.find('b'+i),q=await (await fetch('/api/address/'+e.house.id)).json();(await at('/biz.js')).bizForm(e.house,q.biz.find(b=>b.id===i),q)}", ids['cafe']); time.sleep(.4); lv = '#page .c9[aria-label="Level on the map"]'
        ok(nm + ': the form says what cafés are', 'Cafés are Normal' in d.inner_text('#page') and d.inner_text(lv + ' .on') == 'Normal'); d.fill('[name=en]', 'Bean typed'); d.click(lv + ' button:has-text("Important")'); ok(nm + ': another one', d.inner_text(lv + ' .on') == 'Important'); d.locator(lv).scroll_into_view_if_needed(); shot('form')
        d.click('#page .nw9'); time.sleep(.5); shot('new-level'); ok(nm + ': the map asks when', 'When should it start to show?' in d.inner_text('#rqt')); d.click('#rqb .btn:has-text("Start here")'); time.sleep(.3); ok(nm + ': not without a name', 'name' in d.inner_text('#rqb .note')); d.fill('#rqb input', 'Tourist ' + size); d.click('#rqb button:has-text("Zoom in")'); time.sleep(.7); k = J('K.view.k'); d.click('#rqb .btn:has-text("Start here")'); time.sleep(.8)
        z = V()['levels']; q = next((l for l in z if l['name'] == 'Tourist ' + size), None); ok(nm + ': a new level, where the map was', q and abs(q['k'] - min(4, k)) < .01, (q, k)); ok(nm + ': back in the form, nothing lost', d.input_value('[name=en]') == 'Bean typed' and d.inner_text(lv + ' .on') == 'Tourist ' + size)
        with d.expect_file_chooser() as f: d.click('#page button:has-text("Add a logo")')
        f.value.set_files(F + '/wide.png'); d.wait_for_selector('.lgc9'); time.sleep(.3); shot('cut'); w = J("(()=>{const c=document.querySelector('.lgc9'),g=c.getContext('2d');return[[...g.getImageData(96,96,1,1).data],[...g.getImageData(3,96,1,1).data]]})()"); ok(nm + ': the logo itself is in the middle, on white', w[0][0] > 150 and w[0][1] < 90 and min(w[1][:3]) > 240, w); d.click('.ask button:has-text("Use this")'); time.sleep(.3)
        d.click('#page button:has-text("Size on the map")'); time.sleep(1.2); ok(nm + ': two sliders', d.locator('#rqb .rng').count() == 2); slide = lambda i, v: (d.evaluate("([i,v])=>{const r=document.querySelectorAll('#rqb .rng')[i];r.value=v;r.dispatchEvent(new Event('input'))}", [i, v]), time.sleep(1.4)); big = lambda: J("K.logoSize(K.M.trial.far,K.M.trial.s,K.view.k)"); slide(1, 1.8); shot('size'); ok(nm + ': bigger on the map at once', J('K.view.k') >= 2 and abs(big() - 1.8) < .001 and '80% bigger' in d.inner_text('#rqb')); slide(0, .8); shot('far'); ok(nm + ': the other one goes to far away, and is small there', J('K.view.k') < .57 and abs(big() - .8) < .01, (J('K.view.k'), big())); ok(nm + ': the place is not under the sheet', J("(()=>{const p=K.toScreen(K.M.trial.x,K.M.trial.y),r=document.querySelector('#rqb').getBoundingClientRect(),t=document.querySelector('#rqt').getBoundingClientRect();return p[1]<r.top-14&&p[1]>t.bottom+14})()")); slide(1, 1.8); ok(nm + ': and back', J('K.view.k') >= 2); d.click('#rqb button:has-text("Use these sizes")'); time.sleep(.6); ok(nm + ': the trial is over', J('K.M.trial') is None)
        d.click('#page form button[type=submit]'); time.sleep(1.5); g = biz()[ids['cafe']]; ok(nm + ': saved', g['en'] == 'Bean typed' and g.get('z') == 1.8 and g.get('f') == .8 and len(g.get('g', '')) == 16 and g.get('l') == q['id'], g)
        J("async i=>{const e=K.find('b'+i),q=await (await fetch('/api/address/'+e.house.id)).json();(await at('/biz.js')).bizForm(e.house,q.biz.find(b=>b.id===i),q)}", ids['cafe']); time.sleep(.4); d.click('#page button:has-text("Remove the logo")'); d.click(lv + ' button:has-text("Normal")'); d.click('#page form button[type=submit]'); time.sleep(1.5); g = biz()[ids['cafe']]; ok(nm + ': the logo is gone, and it is like its kind again', not {'g', 'z', 'f', 'l'} & set(g), g)
        # Settings
        J("async()=>(await at('/levels.js')).iconsPage(()=>{})"); time.sleep(.4); shot('icons'); ok(nm + ': every kind once', J("document.querySelectorAll('.lvs9 [data-k]').length") == 40); ok(nm + ': nothing sticks out', J("document.querySelector('#page').scrollWidth<=document.querySelector('#page').clientWidth"))
        def drag(s, t, wait, dy=0):
            d.locator(s).scroll_into_view_if_needed(); A9 = d.locator(s).bounding_box(); Z9 = d.locator(t).bounding_box(); f = (A9['x'] + A9['width'] / 2, A9['y'] + A9['height'] / 2); to = (Z9['x'] + Z9['width'] / 2, Z9['y'] + Z9['height'] / 2 + dy)
            if ph:
                q = c.new_cdp_session(d); pt = lambda x, y: [dict(x=x, y=y)]; q.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=pt(*f))); time.sleep(wait)
                for i in range(1, 11): q.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=pt(f[0] + (to[0] - f[0]) * i / 10, f[1] + (to[1] - f[1]) * i / 10))); time.sleep(.03)
                time.sleep(.1); q.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
            else:
                d.mouse.move(*f); d.mouse.down(); d.mouse.move(*to, steps=10); time.sleep(.1); d.mouse.up()
            time.sleep(.9)
        drag('[data-k=boats]', '[data-l=important] .lvh9', .4); ok(nm + ': an icon goes to another level by dragging', V()['kinds'].get('boats') == 'important', V()['kinds']); ok(nm + ': and it stands there', J("!!document.querySelector('[data-l=important] [data-k=boats]')"))
        if ph: t = J("document.querySelector('#page').scrollTop"); drag('[data-k=power]', '#page h1', 0); ok(nm + ': a quick move drags nothing', V()['kinds'] == dict(boats='important'), V()['kinds'])
        d.locator('[data-k=boats]').scroll_into_view_if_needed(); d.click('[data-k=boats]'); time.sleep(.3); shot('kind'); d.click('.rd9:has-text("Always")'); time.sleep(.6); ok(nm + ': or by a tap', V()['kinds'] == {}, V()['kinds'])
        d.evaluate("document.querySelector('#page').scrollTop=0"); d.click('#page .it:has-text("Levels")'); time.sleep(.4); shot('levels'); was = [l['id'] for l in V()['levels']]; drag(f'[data-l={was[-1]}] .hdl9', f'[data-l={was[0]}]', .05, -12); ok(nm + ': the last level goes to the top', [l['id'] for l in V()['levels']] == was[-1:] + was[:-1], V()); shot('order')
        d.focus(f'[data-l={was[-1]}] .hdl9'); d.keyboard.press('ArrowDown'); time.sleep(.6); ok(nm + ': with the keys too', [l['id'] for l in V()['levels']][:2] == [was[0], was[-1]]); a.put(U + 'icons', json=dict(order=was)); J("async()=>(await at('/levels.js')).iconsPage(()=>{})")
        time.sleep(.3); d.click('#page button:has-text("Back to the first levels")'); time.sleep(.3); d.click('.ask button:has-text("Yes, go back")'); time.sleep(.8); ok(nm + ': the first levels again', len(V()['levels']) == 4); c.close()
    ok('no errors in the browser', not err, err[:4]); b.close()
print(f'{n - bad} of {n} right')
