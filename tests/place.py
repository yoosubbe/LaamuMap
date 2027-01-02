# Places with a pin and open islands (2.12.0). On a map with a place and all drawings. It prints no names of houses.
import json,os,re,requests,sys
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=n0=0
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:300])
def S(u=None):
  s=requests.Session();s.headers['X-App']='1'
  if u:assert s.post(B+'login',json=dict(username=u,password='admin-pass-1')).ok
  return s
a=S('admin01');v=S();M=lambda s:s.get(B+'map').json();biz=lambda s:{b['id']:b for b in M(s)['biz']};m=M(a);sh=m['shapes'];box=lambda s:(min(p[0] for p in s['p']),min(p[1] for p in s['p']),max(p[0] for p in s['p']),max(p[1] for p in s['p']))
def inside(P,x,y):
  r=False;j=len(P)-1
  for i in range(len(P)):
    if (P[i][1]>y)!=(P[j][1]>y) and x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0]:r=not r
    j=i
  return r
def free(i):
  L=[s for s in sh if s.get('i',1)==i];bb=[box(s) for s in L];x0=min(b[0] for b in bb)
  s=L[[b[0] for b in bb].index(x0)];return x0-6,s['p'][[p[0] for p in s['p']].index(x0)][1]
I={i['name']:i for i in a.get(B+'islands').json()['islands']};TEN=['Gan','Isdhoo','Kalaidhoo','Dhabidhoo','Maabaidhoo','Mundhoo','Maamendhoo','Hithadhoo','Kunahandhoo','Maavah']
ok('the ten islands are open, as drafts',all(I[n]['shown'] and not I[n]['exact'] for n in TEN));p=M(v);D={i['name']:i for i in p['islands']};ok('visitors see their plots and the note',all(D[n].get('dr') and not D[n].get('hid') and any(s.get('i')==D[n]['id'] for s in p['shapes']) for n in TEN));ok('Fonadhoo has no note','dr' not in D['Fonadhoo'])
# What visitors never get, on every island, also when its position is right. Every field is filled on one house of every island first.
F=a.get(B+'fields').json() if a.get(B+'fields').ok else [];secret='Zz9 private';houses={}
for n in ['Fonadhoo']+TEN:
  i=I[n]['id'];s=next(s for s in sh if s.get('i',1)==i and (s.get('en') or s.get('dv')) and not s.get('g'));houses[n]=s['id'];d=a.get(B+'address/'+s['id']).json();det=d.get('details') or []
  r=a.put(B+'address/'+s['id'],json=dict(en=s.get('en') or '',dv=s.get('dv') or '',details=[dict(id=f['id'],value=secret if f['kind'] not in('phone','number','date') else '7000009') for f in det if f['kind'] not in('choice','date')]));ok('details filled on '+n,r.ok and len(det)>0 and secret in a.get(B+'address/'+s['id']).text,(r.status_code,r.text[:150],det[:1]))
def closed(when):
  t=v.get(B+'map').text;ok('the map tells visitors nothing '+when,secret not in t and '7000009' not in t and not re.search('council|meter[ -]*read|"owner|"phone|"extra"|"loose"',t,re.I),[t[max(0,x.start()-30):x.end()+30] for x in re.finditer('council|meter[ -]*read|"owner|"phone|"extra"|"loose"',t,re.I)][:3])
  L=[(n,v.get(B+'address/'+h)) for n,h in houses.items()];ok('and no house either, on any island '+when,all(r.ok and secret not in r.text and '7000009' not in r.text and not {'details','meters','photos','history'}&set(k for k,x in r.json().items() if x) for n,r in L),[(n,r.status_code,r.text[:200]) for n,r in L if secret in r.text or not r.ok or {'details','meters','photos','history'}&set(k for k,x in r.json().items() if x)][:2])
  ok('lists stay shut '+when,all(v.get(B+u).status_code in(401,403) for u in ['islands','map.svg','history','users','names','meters','gan/check']),[(u,v.get(B+u).status_code) for u in ['islands','map.svg','history','users','names','meters','gan/check']])
closed('as drafts')
ok('only a signed-in person changes the note',v.put(B+f"islands/{I['Gan']['id']}",json=dict(exact=True)).status_code==401)
for n in TEN:a.put(B+f"islands/{I[n]['id']}",json=dict(exact=True))
ok('the note goes away',not any(i.get('dr') for i in M(v)['islands'] if i['name'] in TEN));closed('when the position is right')
for n in TEN:a.put(B+f"islands/{I[n]['id']}",json=dict(exact=False))
# A place outside of every house.
g=I['Gan']['id'];x,y=free(g);ok('the spot is in no plot',not any(inside(s['p'],x,y) for s in sh));r=a.post(B+'businesses',json=dict(alone=True,en='Test jetty',dv='',type='place',phone='7000001',x=x,y=y));ok('added',r.ok,r.text);b=r.json()['id'];w=biz(v).get(b);ok('visitors see it, on Gan',w and w['i']==g and 'a' not in w and w['t']=='place',w)
r=v.get(B+f'address/b{b}').json();ok('its window',r['alone'] and r['biz'][0]['phone']=='7000001',r);ok('a visitor cannot add one',v.post(B+'businesses',json=dict(alone=True,en='X',type='shop',x=x,y=y)).status_code==401)
ok('it needs a name and a pin',a.post(B+'businesses',json=dict(alone=True,en='',type='shop',x=x,y=y)).status_code==400 and a.post(B+'businesses',json=dict(alone=True,en='X',type='shop')).status_code==400)
U=B[:-4];h=v.get(U+f'h/b{b}');ok('its link',h.ok and 'Test jetty' in h.text);ok('the picture of the link',v.get(U+f'og/b{b}.png').headers.get('content-type')=='image/png',v.get(U+f'og/b{b}.png').text[:80] if 'json' in v.get(U+f'og/b{b}.png').headers.get('content-type','') else '')
ok('in the map files',all('Test jetty' in a.get(B+f'map.svg?island={k}').text for k in (g,'all')) and 'Test jetty' not in a.get(B+'map.svg').text)
base=dict(en='Test jetty',type='place',x=x,y=y);a.put(B+f'businesses/{b}',json=dict(base,alone=True,public=False));ok('hidden from visitors',b not in biz(v) and v.get(B+f'address/b{b}').status_code==404 and v.get(U+f'og/b{b}.png').status_code==404 and biz(a)[b]['p'])
s=next(s for s in sh if s.get('i')==g and s.get('en') and not s.get('g'));c=[(box(s)[0]+box(s)[2])/2,(box(s)[1]+box(s)[3])/2];r=a.put(B+f'businesses/{b}',json=dict(base,house=s['id'],x=c[0],y=c[1]));ok('moved into a house',r.ok and biz(v)[b]['a']==s['id'],r.text);r=a.put(B+f'businesses/{b}',json=dict(base,alone=True));ok('and out again',r.ok and 'a' not in biz(v)[b],r.text)
a.put(B+f'islands/{g}',json=dict(shown=False));ok('it is closed with its island',b not in biz(v) and v.get(B+f'address/b{b}').status_code==404);a.put(B+f'islands/{g}',json=dict(shown=True))
k=next(i for i in m['islands'] if i['name']=='Kahdhoo');cx=sum(q[0] for q in k['c'])/len(k['c']);cy=sum(q[1] for q in k['c'])/len(k['c']);r=a.post(B+'businesses',json=dict(alone=True,en='Test on Kahdhoo',type='shop',x=cx,y=cy)).json();w=biz(v).get(r['id']);ok('on an island without a drawing',w and w['i']==k['id'],w);ok('such an island is not removed with it',a.put(B+f"islands/{k['id']}",json=dict(remove=True)).status_code==409)
for z in (b,r['id']):a.put(B+f'businesses/{z}',json=dict(remove=True))
ok('removed',b not in biz(a) and r['id'] not in biz(a));print('ALL OK' if not bad else f'{bad} BAD',n0);sys.exit(bad>0)
