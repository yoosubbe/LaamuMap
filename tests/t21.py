# LaamuMaps 2.1.0 on the server: names that only fill, roads, businesses, dividing a block, two houses that are one.
# On a new empty map, after setup_fresh.py. Everything here is invented.
import os, io, json, requests, openpyxl, random
U = os.environ.get('FM_URL', 'http://localhost:8080').rstrip('/') + '/api/'; n = bad = 0
def ok(c, t):
    global n, bad; n += 1
    if not c: bad += 1; print('  WRONG:', t)
class S(requests.Session):
    def __init__(s, u=None, p=None):
        super().__init__(); s.headers['X-App'] = '1'
        if u: assert s.post(U + 'login', json=dict(username=u, password=p)).ok
    def g(s, p): return s.get(U + p)
    def p(s, path, **b): return s.post(U + path, json=b)
    def u(s, path, **b): return s.put(U + path, json=b)
a, x = S('admin01', 'admin-pass-1'), S()
M = lambda s=a: s.g('map').json()
def shape(m, i): return next(q for q in m['shapes'] if q['id'] == i)
def area(P): return abs(sum(p[0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * p[1] for i, p in enumerate(P))) / 2
def mid(P): return [(min(p[0] for p in P) + max(p[0] for p in P)) / 2, (min(p[1] for p in P) + max(p[1] for p in P)) / 2]
a.u('public', on=True); m = M(); free = [s for s in m['shapes'] if not s.get('en') and not s.get('dv') and not s.get('g') and s['h'] and area(s['p']) > 500][20:]
name = lambda i, en=None, dv=None, **k: a.u('address/' + i, en=en, dv=dv, h=True, **k)

# 1 roads
r = M(x)['roads']; ok(len(r) > 100 and all(q['s'] for q in r), 'roads for everyone')
i = a.p('roadnames', en='Test Magu', dv='', spots=[[5000, 5000, 10]]).json()['id']; ok(any(q['id'] == i for q in M(x)['roads']), 'new road'); ok(a.u(f'roadnames/{i}', en='Test Hingun', dv='').ok and any(q.get('en') == 'Test Hingun' for q in M(x)['roads']), 'road renamed')
ok(a.u(f'roadnames/{i}', remove=True).ok and x.p('roadnames', en='No', spots=[[1, 1, 1]]).status_code == 401, 'road removed, not by everyone')

# 2 only what is empty
A, B, C = [f['id'] for f in free[:3]]; name(A, 'Sandy Test'); name(B, 'Coral Test', 'ކޮރަލް')
def book(rows, head=('Area', 'English name', 'Dhivehi name', 'Owner')):
    w = openpyxl.Workbook(); [w.active.append(q) for q in [head, *rows]]; f = io.BytesIO(); w.save(f); return f.getvalue()
f = book([[A, 'Sandy Tast', 'ސެންޑީ', 'Owner One'], [B, 'Nothing Alike', 'އެހެން', None], [C, 'Palm Test', None, None], ['p9999', 'Not there', None, None]])
r = a.post(U + 'import/preview?fill=1', data=f).json(); ok(len(r['rows']) == 2 and r['gone'] == 1 and [d['id'] for d in r['differ']] == [B], 'preview ' + json.dumps(r)[:300])
ok('en' not in next(q for q in r['rows'] if q['id'] == A), 'a name that is there is not in the preview'); ok(a.p('import/save', fill=True, rows=r['rows']).ok, 'save')
m = M(); s = shape(m, A); ok(s['en'] == 'Sandy Test' and s['dv'] == 'ސެންޑީ' and shape(m, B)['en'] == 'Coral Test' and shape(m, C)['en'] == 'Palm Test', 'filled')
a.p('import/save', fill=True, rows=[dict(row=1, id=B, en='Bad Name', dv='ބެޑް')]); ok(shape(M(), B)['en'] == 'Coral Test' and shape(M(), B)['dv'] == 'ކޮރަލް', 'never replaced, whatever the browser sends')
o = a.g('import/names').json(); ok(len(o['rows']) > 400 and len(o['differ']) < 12, f"own names {len(o['rows'])}, differ {len(o['differ'])}, same {o['same']}"); ok(x.g('import/names').status_code == 401, 'not for everyone')
before = {q['id']: (q.get('en'), q.get('dv')) for q in M()['shapes']}; ok(a.p('import/save', fill=True, rows=o['rows']).ok, 'own names saved'); now = {q['id']: (q.get('en'), q.get('dv')) for q in M()['shapes']}
ok(all(not v or now[i][k] == v for i, w in before.items() for k, v in enumerate(w)), 'no name changed'); ok(sum(1 for i in now if now[i] != before[i]) == len({q['id'] for q in o['rows']}), 'every row added'); ok(not a.g('import/names').json()['rows'], 'nothing left to add')

# 3 businesses
m = M(); free = [s for s in m['shapes'] if not s.get('en') and not s.get('dv') and not s.get('g') and area(s['p']) > 500][5:]; H, K, W, Z = free[:4]; name(H['id'], 'Lagoon House Test'); c = mid(H['p'])
b = a.p('businesses', house=H['id'], en='Bean Corner', dv='', type='cafe', also='The Bean, ބީން', phone='7770001', week='08:00-22:00', x=c[0], y=c[1]).json(); ok('id' in b, 'added ' + str(b)); b = b['id']
b2 = a.p('businesses', house=H['id'], en='Secret Shop Test', public=False, x=c[0] + 2, y=c[1]).json()['id']; P = M(x); ok([q['id'] for q in P['biz'] if q['a'] == H['id']] == [b] and P['biz'][-1]['o'] == ['The Bean', 'ބީން'], 'public only sees the public one'); ok('Secret Shop' not in x.g('map').text + x.g('address/' + H['id']).text, 'a hidden business is not sent')
q = x.g('address/' + H['id']).json(); ok(q['biz'][0]['phone'] == '7770001' and 'details' not in q and 'meters' not in q, 'card for everyone'); ok(len(a.g('address/' + H['id']).json()['biz']) == 2, 'staff sees both')
ok(a.p('businesses', house=H['id'], en='Far', x=c[0] + 900, y=c[1]).status_code == 400 and a.p('businesses', house=H['id'], en='No pin').status_code == 400 and a.p('businesses', house=H['id'], x=c[0], y=c[1]).status_code == 400 and x.p('businesses', house=H['id'], en='X', x=c[0], y=c[1]).status_code == 401, 'refused')
ok(a.p('businesses', house=W['id'], en='Whole Grill Test', type='restaurant', whole=True).ok, 'whole place without an entrance')
base = U[:-5]; t = requests.get(f'{base}/h/b{b}').text; ok('Bean Corner' in t and 'Secret Shop' not in requests.get(f'{base}/h/b{b2}').text, 'link of a business'); ok(requests.get(f'{base}/og/b{b}.png').headers['content-type'] == 'image/png' and requests.get(f'{base}/og/b{b2}.png').status_code == 404, 'picture of the link')
k = mid(K['p']); full = dict(en='Bean Corner', type='cafe', x=k[0], y=k[1]); ok(a.u(f'businesses/{b}', house=K['id'], **full).ok and [q['a'] for q in M()['biz'] if q['id'] == b] == [K['id']], 'moved to another house')

# 4 join, split and change places keep the businesses
near = [K['id'], Z['id']]; J = a.p('places', ids=near, en='Joined Test').json()['id']; ok([q['a'] for q in M()['biz'] if q['id'] == b] == [J], 'business goes to the joined place')
R = a.p(f'places/{J}/split').json()['id']; ok([q['a'] for q in M()['biz'] if q['id'] == b] == [K['id']], 'and back to the area of its pin')
e = a.p('corrections', kind='place', address=H['id'], target=free[5]['id']).json(); ok(e.get('done') and next(q['a'] for q in M()['biz'] if q['id'] == b2) == free[5]['id'], 'a house that moves takes its business along ' + str(e))

# 5 divide a block
box = lambda P: (max(p[0] for p in P) - min(p[0] for p in P)) * (max(p[1] for p in P) - min(p[1] for p in P)); V = max((s for s in free[8:60] if area(s['p']) > .9 * box(s['p'])), key=lambda s: area(s['p'])); i = V['id']; name(i, 'Big Test', 'ބިގް'); g = mid(V['p']); X0, X1, Y0, Y1 = min(p[0] for p in V['p']), max(p[0] for p in V['p']), min(p[1] for p in V['p']), max(p[1] for p in V['p'])
bb = a.p('businesses', house=i, en='East Shop Test', x=g[0] + (X1 - X0) * .3, y=g[1] + (Y1 - Y0) * .1).json()['id']; L = [[g[0], Y0 - 5, g[0], Y1 + 5], [X0 - 3, g[1], g[0], g[1]]]
lines0 = len(M()['background']['lines']); ok(a.p(f'address/{i}/divide', lines=L, parts=[{}, {}]).status_code == 400, 'names have to fit'); D = a.p(f'address/{i}/divide', lines=L, parts=[dict(en='Big Test', dv='ބިގް'), dict(en='Part Two Test'), dict(en='Part Three Test')]); ok(D.ok, D.text[:200]); D = D.json()['ids']
m = M(x); ok(D[0] == i and abs(sum(area(shape(m, d)['p']) for d in D) - area(V['p'])) < 5 and shape(m, D[1])['en'] == 'Part Two Test', 'three parts'); ok(len(m['background']['lines']) == lines0 + 2, 'lines are in the drawing'); q = next(q for q in m['biz'] if q['id'] == bb); ok(area(shape(m, q['a'])['p']) > 0 and q['a'] in D, 'shop in a part')
ok(a.g('address/' + D[1]).json().get('split'), 'knows that it is a part'); ok(a.p(f'address/{D[1]}/undivide').ok, 'joined again'); m = M(x); ok(abs(area(shape(m, i)['p']) - area(V['p'])) < .1 and not any(s['id'] in D[1:] for s in m['shapes']) and len(m['background']['lines']) == lines0, 'as before'); ok(set(shape(m, i)['o']) == {'Part Two Test', 'Part Three Test'} and next(q['a'] for q in m['biz'] if q['id'] == bb) == i, 'the names still find it')
D2 = a.p(f'address/{i}/divide', lines=L[:1], parts=[dict(en='Big Test'), dict(en='Again Test')]).json()['ids']; ok(not set(D2[1:]) & set(D[1:]), 'an old number is not used again')

# 6 two houses that are one
det = {d['label']: d['id'] for d in a.g('address/' + i).json()['details']}; Q = [s['id'] for s in free[61:66]]; name(Q[0], 'Finivaage Test', details=[dict(id=det['Owner'], value='Owner A')]); name(Q[1], 'Finivage Test', details=[dict(id=det['Owner'], value='Owner B'), dict(id=det['Plot size'], value='200')])
al = a.g('alike').json(); pair = next((p for p in al if {p['a']['id'], p['b']['id']} == set(Q[:2])), None); ok(pair and pair['why'] == 'letters', f'found among {len(al)}'); ok(x.g('alike').status_code == 401, 'not for everyone')
s0 = a.g('address/' + Q[0]).json(), a.g('address/' + Q[1]).json(); G = a.p('alike/merge', a=Q[0], b=Q[1], en='Finivaage Test').json(); ok('merge' in G, str(G)); m = M(x); pl = next((p for p in m['places'] if p['id'] == G['id']), None); ok(pl and pl['en'] == 'Finivaage Test' and pl.get('o') == ['Finivage Test'] and all(shape(m, z).get('g') == G['id'] for z in Q[:2]), 'both places stay')
d = {z['label']: z['value'] for z in a.g('address/' + G['id']).json()['details']}; ok(d['Owner'] == 'Owner A, Owner B' and d['Plot size'] == '200', 'details of both ' + str(d)); ok(a.g('address/' + G['id']).json()['merged']['id'] == G['merge'], 'can be undone')
ok(a.p('alike/undo', merge=G['merge']).ok, 'undo'); s1 = a.g('address/' + Q[0]).json(), a.g('address/' + Q[1]).json(); ok(s0 == s1, 'exactly as before'); ok(a.p('alike/undo', merge=G['merge']).status_code == 409, 'only one time'); ok(a.p('alike/different', a=Q[0], b=Q[1]).ok and not any({p['a']['id'], p['b']['id']} == set(Q[:2]) for p in a.g('alike').json()), 'not the same is remembered')
print(f'{n - bad} of {n} right'); raise SystemExit(bool(bad))
