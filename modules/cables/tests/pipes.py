# On a test map after tests/setup_fresh.py: levels of pipes, points, what the public gets, and two houses that become one. All invented.
import requests, os
B = os.environ.get('FM_URL', 'http://localhost:8080') + '/api/'; bad = 0
a = requests.Session(); a.headers['X-App'] = '1'; assert a.post(B + 'login', json=dict(username='admin01', password='admin-pass-1')).ok
def ok(name, good, more=''):
  global bad; bad += not good; print('ok ' if good else 'BAD', name, '' if good else more)
def lines(s=a): return {x['id']: x for x in s.get(B + 'map').json().get('lines', [])}

i = a.post(B + 'lines', json=dict(k='sewerage', p=[[3000, 5000], [3100, 5000], [3200, 5000]], la=1.5, lb=.5, s='160 mm')).json()['id']
j = a.post(B + 'x/cables/cut', json=dict(id=i, i=1, p=[3050, 5000])).json()['id']; m = lines()
ok('a cut works out the level', (m[i]['la'], m[i]['lb'], m[j]['la'], m[j]['lb'], m[j]['s']) == (1.5, 1.25, 1.25, .5, '160 mm'))
a.post(B + 'x/cables/join', json=dict(a=j, b=i)); m = lines(); flip = m[j]['p'][0] == [3200, 5000]
ok('joining keeps the levels at their ends', (m[j]['la'], m[j]['lb']) == ((.5, 1.5) if flip else (1.5, .5)) and i not in m)
ok('a wrong level is refused', a.put(B + f'lines/{j}', json=dict(k='sewerage', p=m[j]['p'], la='x')).status_code == 400)
a.put(B + f'lines/{j}', json=dict(k='sewerage', p=m[j]['p'], s='160 mm')); ok('an older page keeps the levels', lines()[j]['lb'] == m[j]['lb'])

P = [s['id'] for s in a.get(B + 'map').json()['shapes'] if s.get('en')][30:32]
k = a.post(B + 'x/cables/many', json=dict(k='sewerage', lines=[dict(p=[[3000, 5000], [3000, 5050]], part='house', house=P[0])])).json()['ids'][0]
old = a.get(B + 'options').json()['lines'] or {}; a.put(B + 'options', json=dict(lines={**old, 'sewerage': True, 'details': True})); pub = requests.get(B + 'map', headers={'X-App': '1'}).json()
ok('the public gets the pipe, no levels, houses or points', j in {x['id'] for x in pub['lines']} and k not in {x['id'] for x in pub['lines']} and 'spots' not in pub and not any(q in x for x in pub['lines'] for q in ('la', 'lb', 'sl', 'gap', 'house')))
a.put(B + 'options', json=dict(lines=old))

r = a.post(B + 'alike/merge', json=dict(a=P[0], b=P[1], en='Invented Garden')).json(); ok('two houses become one: the line goes along', lines()[k]['house'] == r['id'])
a.post(B + 'alike/undo', json=dict(merge=r['merge'])); ok('undo: the line goes back', lines()[k]['house'] == P[0])
for x in (j, k): a.put(B + f'lines/{x}', json=dict(remove=True))
print('ALL OK' if not bad else f'{bad} BAD'); raise SystemExit(bad > 0)
