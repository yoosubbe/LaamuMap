# Opened from a place without a map: the card with the islands and the small line (away.js). After a map with a place and drawings on more islands (gan.json, isles.json).
import os, sys, json, requests
from playwright.sync_api import sync_playwright
H = os.environ.get('FM_URL', 'http://localhost:8080'); SHOT = os.environ.get('SHOT'); bad = n = 0
def ok(t, y, *m):
    global bad, n; n += 1
    if not y: bad += 1; print('WRONG', t, str(m)[:400])
s = requests.Session(); s.trust_env = False; s.headers['X-App'] = '1'; s.post(H + '/api/login', json=dict(username='admin01', password='admin-pass-1')); m = s.get(H + '/api/map').json(); P = m['place']
import math
def ll(x, y):  # map units to a place on the earth, as toLl in geo.js
    X = P['a'] * x - P['b'] * y + P['tx']; Y = P['b'] * x + P['a'] * y + P['ty']; return dict(longitude=X / 256 * 360 - 180, latitude=math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * Y / 256)))))
MALE = dict(latitude=4.1755, longitude=73.5093); SEA = ll(-13500, -8500); FON = ll(5000, 5000); KAH = ll(13200, 4600)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-proxy-server']); err = []
    def open_(at, acc=15, wide=False, path='/', user=False, perm=True, keep=None, wait=1500, big=False, accept=True):
        c = b.new_context(viewport=dict(width=1280, height=760) if wide else dict(width=390, height=844), has_touch=not wide, is_mobile=not wide, device_scale_factor=2 if SHOT else 1, geolocation=dict(at, accuracy=acc), permissions=['geolocation'] if perm else [], service_workers='block'); c.set_default_timeout(6000)
        c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v)" % json.dumps({**({'accepted': '99'} if accept else {}), **({'size': 'x'} if big else {}), **(keep or {})}))
        if user: c.request.post(H + '/api/login', headers={'X-App': '1'}, data=dict(username='admin01', password='admin-pass-1'))
        g = c.new_page(); g.on('pageerror', lambda e: err.append(str(e))); g.sent = []; g.on('request', lambda r: r.method != 'GET' and g.sent.append(r.post_data or '')); g.goto(H + path); g.wait_for_selector('#isle'); g.wait_for_timeout(wait); return g
    def shot(g, k): SHOT and (g.wait_for_timeout(700), g.screenshot(path=f'{SHOT}/{k}.png'))
    card = lambda g: g.locator('#ovl.out9'); line = lambda g: g.locator('#away'); isle = lambda g: g.locator('#isle b').inner_text()
    # Far away
    g = open_(MALE, wait=3000); ok('the card', card(g).count() == 1); t = card(g).inner_text(); T = card(g).locator('.isg9 button'); k = T.count(); shot(g, 'away-1'); ok('all open islands', k == 11 and f'{k} islands in Laamu' in t, k); ok('no distance from far', 'km' not in t and 'Nearest' not in t); ok('hidden islands are not offered', 'Kahdhoo' not in t and 'Maandhoo' not in t); ok('every tile is a finger wide', all(e.bounding_box()['height'] >= 60 for e in T.all())); ok('the line waits', line(g).count() == 0)
    T.filter(has_text='Gan').click(); g.wait_for_timeout(1500); ok('goes to Gan', isle(g) == 'Gan' and card(g).count() == 0, isle(g)); ok('the line', 'You are not on Gan now' in line(g).inner_text()); shot(g, 'away-2')
    A = line(g).bounding_box(); D = g.locator('#draft').bounding_box(); ok('the draft note stands free', D and D['y'] >= A['y'] + A['height'], A, D); ok('the line fits', A['x'] >= 0 and A['x'] + A['width'] <= 390, A)
    ok('the place is not sent', not any('4.17' in x or '73.5' in x for x in g.sent), g.sent)
    g.reload(); g.wait_for_timeout(2500); ok('asked once, Gan opens by itself', card(g).count() == 0 and isle(g) == 'Gan' and line(g).count() == 1, isle(g)); line(g).get_by_text('Other islands').click(); ok('the line opens the card', card(g).count() == 1); card(g).get_by_text('All islands on one map').click(); g.wait_for_timeout(2500); ok('all islands', isle(g) == 'All islands' and 'outside the map' in line(g).inner_text(), isle(g))
    line(g).get_by_label('Close this line').click(); g.wait_for_timeout(200); ok('the line closes', line(g).count() == 0); g.locator('#locb').click(); g.wait_for_timeout(300); ok('the location button says it too', card(g).count() == 1); g.keyboard.press('Escape'); ok('Escape closes', card(g).count() == 0); g.locator('#locb').click(); g.wait_for_timeout(300); g.mouse.click(4, 400); ok('a tap beside the card closes it', card(g).count() == 0)
    g.context.set_geolocation(dict(FON, accuracy=10)); g.wait_for_timeout(1500); ok('on the island there is no line', line(g).count() == 0)
    # Inside Laamu
    g = open_(SEA); t = card(g).inner_text() if card(g).count() else ''; shot(g, 'away-3'); N = card(g).locator('.isg9 button').all_inner_texts(); ok('nearest first', 'Nearest' in N[0] and N[0].startswith('Maamendhoo') and sum('Nearest' in x for x in N) == 1, N); K = [float(x.split(' km')[0].split()[-1]) for x in N]; ok('in order', K == sorted(K) and len(K) == 11, K)
    card(g).get_by_text('Hithadhoo').click(); g.wait_for_timeout(1500); ok('there, not out at sea', isle(g) == 'Hithadhoo'); g.reload(); g.wait_for_timeout(2500); ok('again there', isle(g) == 'Hithadhoo' and card(g).count() == 0, isle(g))
    for name, at in [('Fonadhoo', FON), ('Kahdhoo', KAH), ('the causeway', ll(15400, 4500))]: g = open_(at); ok('no card on ' + name, card(g).count() == 0 and line(g).count() == 0)
    g.context.set_geolocation(dict(SEA, accuracy=10)); g.wait_for_timeout(1500); ok('out to sea with the map open: only the line', card(g).count() == 0 and line(g).count() == 1, card(g).count())
    g = open_(SEA, acc=6000); ok('a rough place says nothing', card(g).count() == 0 and line(g).count() == 0); g = open_(MALE, acc=20000); ok('rough but surely far', card(g).count() == 1)
    # Not in the way
    g = open_(MALE, perm=False); ok('no location, no card', card(g).count() == 0 and line(g).count() == 0)
    g = open_(MALE, accept=False); ok('the terms first', card(g).count() == 0 and g.locator('#ovl').get_by_text('Accept', exact=True).count() == 1); g.locator('#ovl').get_by_text('Accept', exact=True).click(); g.wait_for_timeout(1200); ok('then the card', card(g).count() == 1)
    h = next(x['id'] for x in m['shapes'] if x.get('en') and x.get('i', 1) == 1); g = open_(MALE, path='/h/' + str(h)); ok('a shared house opens', card(g).count() == 0 and g.locator('#pop, #sheet > *').count() > 0, card(g).count(), g.url)
    # Signed in, a computer, large letters, one island
    g = open_(MALE, user=True, wide=True); shot(g, 'away-4'); ok('signed in, on a computer', card(g).count() == 1); B = card(g).locator('> div').bounding_box(); ok('fits', B['y'] >= 0 and B['y'] + B['height'] <= 760, B); card(g).locator('.isg9 button', has_text='Gan').click(); g.wait_for_timeout(1500); ok('the line on a computer', line(g).is_visible()); shot(g, 'away-5'); g = open_(MALE, user=True, keep={'mode': 'edit'}); ok('not over other work', card(g).count() == 0 and line(g).count() == 0, card(g).count(), line(g).count(), g.evaluate("localStorage.getItem('mode')"), g.locator('body').get_attribute('class'))
    g = open_(SEA, big=True); B = card(g).locator('> div').bounding_box(); shot(g, 'away-6'); ok('large letters fit', B['y'] >= 0 and B['y'] + B['height'] <= 844 and B['x'] >= 0 and B['x'] + B['width'] <= 390, B)
    I = [i for i in s.get(H + '/api/islands').json()['islands'] if i['id'] != 1 and i['shown']]
    try:
        for i in I: s.put(f"{H}/api/islands/{i['id']}", json=dict(shown=False))
        g = open_(MALE); t = card(g).inner_text(); shot(g, 'away-7'); ok('closed islands are not offered', card(g).locator('.isg9 button').count() == 1 and 'Fonadhoo' in t and 'Gan' not in t, t)
    finally:
        for i in I: s.put(f"{H}/api/islands/{i['id']}", json=dict(shown=True))
    ok('no errors', not err, err); b.close()
print('ALL OK' if not bad else f'{bad} WRONG', n); sys.exit(bad > 0)
