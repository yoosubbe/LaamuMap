# Meters of a business, two houses that become one, and undo. Run it on a new map with setup_fresh.py and t18.py. Everything is invented.
import requests,os,time
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=[];T=str(int(time.time()))[-5:]
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
a=S('admin01','admin-pass-1')
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:500]);c or bad.append(n)
def go(m,p,**k):
  r=a.request(m,B+p,json=k);assert r.ok,(p,r.text);return r.json()
M=lambda i:a.get(B+'address/'+i).json().get('meters',[]);key=lambda L:sorted((m['id'],m['label'],m['fee'],m['business']) for m in L)
def new(h,**k):return go('POST','address/%s/meters'%h,meters=[dict(dict(label='',fee=False,sub=''),**k)])['ids'][0]
P=[]
for u in [s for s in a.get(B+'map').json()['shapes'] if not s.get('en') and not s.get('g') and s['h']][100:]:
  if len(P)<5 and not M(u['id']):P.append(u)
mid=lambda u:[sum(p[i] for p in u['p'])/len(u['p']) for i in (0,1)]
def biz(u,n,w=False):x,y=mid(u);return go('POST','businesses',house=u['id'],en=n+T,type='shop',whole=w,**({} if w else dict(x=x,y=y)))['id']
for i,u in enumerate(P[:3]):
  if i<2:go('PUT','address/'+u['id'],en=('Coral Home ' if i else 'Corel Home ')+T,dv='',h=True)
  for j,(k,f) in enumerate((('electricity',True),('electricity',False),('water',False))):new(u['id'],kind=k,number='77%s%d%d'%(T,i,j),fee=f)
h,g,o=[u['id'] for u in P[:3]];b=biz(P[0],'Shop');b2=biz(P[2],'Far')
x=new(h,kind='electricity',number='881'+T,business=b);m=[m for m in M(h) if m['id']==x][0];ok('meter for a business, own name',m['business']==b and m['label']=='Electricity',m)
put=lambda b,L,s=a:s.put(B+'meters/business/%d'%b,json=dict(ids=L))
ok('business of another house refused',a.post(B+'address/%s/meters'%h,json=dict(meters=[dict(kind='water',number='889'+T,business=b2)])).status_code==409)
first=[m for m in M(h) if not m['business']][0]['id'];mine=lambda:{m['id'] for m in M(h) if m['business']==b};r=put(b,[x,first]);ok('two chosen',r.ok and mine()=={x,first},r.text)
ok('meter of another house refused',put(b,[M(g)[0]['id']]).status_code==409);ok('sign in needed',requests.put(B+'meters/business/%d'%b,json=dict(ids=[]),headers={'X-App':'1'}).status_code==401)
t=requests.get(B+'address/'+h).text+requests.get(B+'map',headers={'X-App':'1'}).text;ok('public gets no meters','881'+T not in t and '"meters"' not in t)
r=a.put(B+'address/%s/meters'%h,json=dict(meters=[dict(id=m['id'],kind=m['kind'],number=m['number'],label=m['label']) for m in M(h)]));ok('an older phone keeps the business',r.ok and mine()=={x,first},r.text)
put(b,[x]);ok('one given back',mine()=={x})
L=[p for p in a.get(B+'alike').json() if {p['a']['id'],p['b']['id']}=={h,g}];ok('the pair is found',len(L)==1)
H0,G0=key(M(h)),key(M(g));r=go('POST','alike/merge',a=h,b=g,en='Coral Home '+T,dv='');n=r['id'];N=M(n);ok('all meters in one house',len(N)==len(H0)+len(G0),N);ok('one monthly fee',sum(m['fee'] for m in N)==1,N);L=[(m['kind'],m['label']) for m in N if not m['business']];ok('no two names alike',len(set(L))==len(L),L);ok('the business has its meter',[m['id'] for m in N if m['business']==b]==[x],N)
y=new(n,kind='water',number='882'+T);q=[m for m in N if m['id']==G0[0][0]][0];go('PUT','meters/%d'%q['id'],kind=q['kind'],number=q['number'],label='Upstairs',fee=q['fee'],sub=q['sub'] or '')
go('POST','alike/undo',merge=r['merge']);H1,G1=[m for m in M(h) if m['id']!=y],[m for m in M(g) if m['id']!=y];ok('undo gives each house its own',key(H1)==H0 and [k[0] for k in key(G1)]==[k[0] for k in G0] and [k[2:] for k in key(G1)]==[k[2:] for k in G0],(H0,key(H1),G0,key(G1)));ok('a name changed afterwards stays',[m['label'] for m in G1 if m['id']==q['id']]==['Upstairs'],G1);ok('what was added is not lost',y in [m['id'] for m in M(h)+M(g)+(M(n) if n not in (h,g) else [])],(n,h,g))
v,w=mid(P[1]);go('PUT','businesses/%d'%b,house=g,en='Shop'+T,type='shop',x=v,y=w);ok('business moved with its meter',x in [m['id'] for m in M(g)] and x not in [m['id'] for m in M(h)])
go('PUT','businesses/%d'%b,remove=True);m=[m for m in M(g) if m['id']==x];ok('business gone, meter stays',m and m[0]['business'] is None and m[0]['label'].startswith('Meter '),m)
w=biz(P[2],'Reef',True);r=a.post(B+'prelist/check',json=dict(name='t',who='',rows=[dict(n=1,sub='98'+T,name='Reef'+T,no='99'+T,ph=1,type='B',last='10',date='2026-11-20',phone='7000009')])).json();q=r['houses'][0];ok('the list finds the business',q['id']==o and not q.get('ask'),q)
go('POST','prelist/save',name='t',who='',rows=r['rows'],houses=[dict(id=q['id'],name=q['name'],rows=q['rows'])]);m=[m for m in M(o) if m['number']=='99'+T];ok('its meter is of the business',m and m[0]['business']==w and m[0]['label']=='Electricity' and m[0]['phone']=='7000009',m)
ok('excel',a.get(B+'readings.xlsx').ok)
print('ALL OK' if not bad else 'BAD %s'%bad)
