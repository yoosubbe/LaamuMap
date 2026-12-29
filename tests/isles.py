# The nine islands of 2.11.0. On a map that has isles.json (made by tools/isles.mjs, not in this repository) and a place. It prints no names of houses.
import json,os,requests,sys
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=n0=0;NINE=['Isdhoo','Kalaidhoo','Dhabidhoo','Maabaidhoo','Mundhoo','Maamendhoo','Hithadhoo','Kunahandhoo','Maavah']
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:300])
def S(u=None):
  s=requests.Session();s.headers['X-App']='1'
  if u:assert s.post(B+'login',json=dict(username=u,password='admin-pass-1')).ok
  return s
a=S('admin01');v=S();F=json.load(open(os.path.join(os.path.dirname(__file__),'../main-app/app/isles.json')))['L'];I={i['name']:i for i in a.get(B+'islands').json()['islands']};m=a.get(B+'map').json()
ok('all nine, once',all(n in I and len(I[n]['drawings'])==1 for n in NINE));ok('every plot',all(I[G['name']]['houses']==len(G['r']['plots']) for G in F),[(G['name'],I[G['name']]['houses'],len(G['r']['plots'])) for G in F]);ok('open to everyone since 2.12.0, as drafts',all(I[n]['shown'] and not I[n]['exact'] for n in NINE));[a.put(B+f"islands/{I[n]['id']}",json=dict(shown=False)) for n in NINE];ok('blocks move by themselves only there',all(d['auto']==(n in NINE) for n,i in I.items() for d in i['drawings']))
ids={I[n]['id'] for n in NINE};mine={s['id'] for s in m['shapes'] if s.get('i') in ids};t=v.get(B+'map').text;p=json.loads(t);ok('visitors get none of the plots',len(mine)>3000 and not mine&{s['id'] for s in p['shapes']} and not any(json.dumps(i) in t for i in list(mine)[:400]));x=next(s for s in m['shapes'] if s['id'] in mine and s.get('en') and len(s['en'])>8);ok('and no names',x['en'] not in t and v.get(B+'address/'+x['id']).status_code==404)
i=next(k for k in ids if k==x['i']);ok('only the settings right opens one',v.put(B+f'islands/{i}',json=dict(shown=True)).status_code==401);a.put(B+f'islands/{i}',json=dict(shown=True));t=v.get(B+'map').text;ok('opened: its plots are public, the others are not',{s['id'] for s in json.loads(t)['shapes']}&mine=={s['id'] for s in m['shapes'] if s.get('i')==i});a.put(B+f'islands/{i}',json=dict(shown=False));ok('and closed again',x['en'] not in v.get(B+'map').text)
r=a.get(B+f"map.svg?island={i}");ok('its SVG file',r.ok and x['en'].split()[0].encode() in r.content,r.status_code);d=I[next(n for n in NINE if I[n]['id']==i)]['drawings'][0]['id'];ok('the switch',a.put(B+f'drawings/{d}',json=dict(auto=False)).ok and not next(q for k in a.get(B+'islands').json()['islands'] for q in k['drawings'] if q['id']==d)['auto']);a.put(B+f'drawings/{d}',json=dict(auto=True))
[a.put(B+f"islands/{I[n]['id']}",json=dict(shown=True)) for n in NINE]
print('ALL OK' if not bad else f'{bad} BAD',n0);sys.exit(bad>0)
