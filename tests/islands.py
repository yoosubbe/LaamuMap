# New things of 2.5.0: several islands on one map. On a new empty map, after setup_fresh.py. All data is invented.
# An island gets a drawing, points move it, everything on it moves along, and the public sees nothing of it until it is opened.
import requests,os,math,time,json,re
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';bad=[];n=0
def S(u=None,p=None):
  s=requests.Session();s.headers['X-App']='1'
  if u:r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
def no(t,r,code=400,word=''):ok(t,r.status_code==code and word in r.text,(r.status_code,r.text[:200]))
a=S('admin01','admin-pass-1');pub=S()
def user(name,rights):
  a.post(B+'users',json=dict(username=name,password='first-pass-1',rights=rights));s=S()
  if not s.post(B+'login',json=dict(username=name,password='first-pass-1')).ok:return S(name,'own-pass-99')
  s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return S(name,'own-pass-99')
# Web Mercator, as in public/geo.js
def world(lat,lng):s=math.sin(math.radians(lat));return ((lng+180)/360*256,(.5-math.log((1+s)/(1-s))/(4*math.pi))*256)
def ll(X,Y):return (math.degrees(math.atan(math.sinh(math.pi*(1-2*Y/256)))),X/256*360-180)
def to(p,x,y):return (p['a']*x-p['b']*y+p['tx'],p['b']*x+p['a']*y+p['ty'])
def back(p,X,Y):d=p['a']**2+p['b']**2;u,v=X-p['tx'],Y-p['ty'];return ((p['a']*u+p['b']*v)/d,(p['a']*v-p['b']*u)/d)
def metres(P,Q):return math.dist(P,Q)*2*math.pi*6378137/256
def lay(lat,lng,m,turn):  # a sheet with its middle (500,500) at a spot, m metres for one unit
  k=m*256/(2*math.pi*6378137);A,D=k*math.cos(turn),k*math.sin(turn);X,Y=world(lat,lng);return dict(a=A,b=D,tx=X-A*500+D*500,ty=Y-D*500-A*500)
FON=lay(1.8335,73.5215,.449,-.83);FON=dict(a=FON['a'],b=FON['b'],tx=FON['tx']-(FON['a']*4500-FON['b']*4900),ty=FON['ty']-(FON['b']*4500+FON['a']*4900))
# The invented drawing: 4 x 4 blocks with 6 plots each, turned on its own sheet.
W,HT,Z=60,80,24;plots=[]
for bx in range(4):
  for by in range(4):
    for i in range(3):
      for j in range(2):x=60+bx*(3*W+Z)+i*W;y=60+by*(2*HT+Z)+j*HT;plots.append((x,y,f'Testhouse {len(plots)+1}'))
def svg(word=''):return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">'+''.join(f'<path d="M{x} {y}h{W}v{HT}h-{W}z" fill="none" stroke="#231f20" stroke-width=".5"/><text x="{x+6}" y="{y+40}" font-size="6" font-family="Arial">{word}{t}</text>' for x,y,t in plots)+'</svg>').encode()
def upload(isle,name,word=''):
  r=a.post(B+f'drawings?island={isle}',data=svg(word),headers={'X-Name':'ward.svg'});ok('upload',r.ok,r.text)
  for i in range(100):
    j=a.get(B+'drawings').json()
    if j['state']!='working':break
    time.sleep(.3)
  ok('read',j['state']=='ready' and j['summary']['plots']==96 and j['summary']['named']==96,j);r=a.post(B+'drawings/add',json=dict(id=j['id'],name=name));ok('added',r.ok,r.text);return r.json()['id']
get=lambda s=a:s.get(B+'map').json()
isles=lambda:{i['id']:i for i in a.get(B+'islands').json()['islands']}
draw=lambda d:next(x for i in isles().values() for x in i['drawings'] if x['id']==d)

first=get();fon={s['id']:s['p'] for s in first['shapes'] if s.get('i',1)==1}
if not a.get(B+'islands').json()['ready']:no('first Fonadhoo',a.post(B+'drawings?island=2',data=svg()),409,'Fonadhoo')
r=a.put(B+'place',json=dict(place=FON,how='gps'));ok('place',r.ok,r.text);M=get()
ok('four islands',[i['name'] for i in M['islands']][:4]==['Fonadhoo','Kahdhoo','Maandhoo','Gan']);ok('coasts',all(len(i['c'])>20 for i in M['islands'][1:4]));ok('Fonadhoo is the same',{s['id']:s['p'] for s in M['shapes'] if s.get('i',1)==1}==fon)
r=a.post(B+'islands',json=dict(en='Test isle',dv='ޓެސްޓް'));ok('new island',r.ok,r.text);T=r.json()['id'];no('twice',a.post(B+'islands',json=dict(en='test ISLE')),400,'already')
no('not for Fonadhoo',a.post(B+'drawings?island=1',data=svg()));no('a PDF',a.post(B+'drawings?island=2',data=b'%PDF-1.4'),400,'SVG')
ed=user('isleedit',['edit']);mp=user('islemap',['map']);no('no right to upload',ed.post(B+'drawings?island=2',data=svg()),403);no('no right to points',ed.post(B+'points',json={}),403);no('no right to open',mp.put(B+'islands/2',json=dict(shown=True)),403);no('the public',pub.get(B+'islands'),401)
K=upload(2,'North');N=upload(T,'Far','F ')

M=get();mine=lambda M,d=K:[s for s in M['shapes'] if s.get('w')==d];L=mine(M);by={s['en']:s for s in L};ok('96 plots',len(L)==96 and all(s['i']==2 for s in L),len(L));ok('north up, on the coast',all(min(p[0] for p in M['islands'][1]['c'])<s['p'][0][0]<max(p[0] for p in M['islands'][1]['c']) for s in L))
i=isles();ok('counted',i[2]['houses']==96 and i[2]['names']==96 and i[1]['houses']==len({s.get('g') or s['id'] for s in M['shapes'] if s.get('i',1)==1}),i[1]['houses'])
def seen(s):
  m=get(s);return dict(shapes=[x for x in m['shapes'] if x.get('w')],places=[x for x in m.get('places',[]) if x.get('i')],biz=[x for x in m.get('biz',[]) if 'Isle' in str(x)],roads=[x for x in m.get('roads',[]) if 'Isle' in str(x)],texts=[x for x in m['background']['texts'] if 'Testhouse' in str(x)],closed=m.get('closed',[]))

# Something of everything on the drawing.
h=[s['id'] for s in L];mid=lambda s:(sum(p[0] for p in s['p'])/len(s['p']),sum(p[1] for p in s['p'])/len(s['p']));x1,x2,x3,x4,x5=(by[f'Testhouse {k}'] for k in (1,7,13,20,30))
cs=a.get(B+'map').json()['categories'];shop=[c['id'] for c in cs][0]
r=a.post(B+'places',json=dict(ids=[by['Testhouse 40']['id'],by['Testhouse 42']['id']],en='Isle school',category=shop));ok('join',r.ok,r.text);J=r.json().get('id')
other=next(iter(fon));no('join over the water',a.post(B+'places',json=dict(ids=[by['Testhouse 50']['id'],other],en='X')),400,'different islands')
c=mid(x2);p=x2['p'];e1=[(p[0][k]+p[1][k])/2 for k in (0,1)];e2=[(p[2][k]+p[3][k])/2 for k in (0,1)]
r=a.post(B+f"address/{x2['id']}/divide",json=dict(lines=[[*e1,*e2]],parts=[dict(en='Testhouse 7'),dict(en='Isle part')]));ok('divide',r.ok,r.text);part=r.json().get('ids',[0,0])[1]
c=mid(x3);r=a.post(B+'businesses',json=dict(house=x3['id'],en='Isle shop',type='shop',public=True,x=c[0],y=c[1]));ok('business',r.ok,r.text);biz=r.json().get('id')
c=x4['p'][0];r=a.post(B+'corrections',json=dict(kind='door',address=x4['id'],x=c[0],y=c[1]));ok('door',r.ok,r.text)
g=[x5['p'][0][k]*1.0 for k in (0,1)];r=a.post(B+'roadnames',json=dict(en='Isle road',spots=[[g[0],g[1],0]]));ok('road',r.ok,r.text)
r=a.post(B+'corrections',json=dict(kind='road',x=g[0],y=g[1],why='Road work'));ok('closed road',r.ok,r.text)
r=a.put(B+'marks',json=dict(ids=[x5['id']],mark='empty'));ok('mark',r.ok,r.text)
ok('the door of a house is told',a.get(B+f"way/{x4['id']}").json()!={})
# Nothing of it reaches the public: not on the map, and not by its number.
s=seen(pub);ok('public: nothing',not any(s.values()),{k:str(v)[:80] for k,v in s.items() if v});ok('public: no number',pub.get(B+f"address/{x1['id']}").status_code==404);ok('public: no way',pub.get(B+f"way/{x4['id']}").json()=={})
a.put(B+'options',json=dict(fix=dict(on=True,public=True)));no('public: no correction',pub.post(B+'corrections',json=dict(kind='name',address=x1['id'],en='Other')),404);ok('public: no shared page','Testhouse' not in pub.get(H+f"/h/{x1['id']}").text and 'Isle shop' not in pub.get(H+f'/h/b{biz}').text);ok('public: no picture',pub.get(H+f"/og/{x1['id']}.png").status_code==404,pub.get(H+f"/og/{x1['id']}.png").status_code)
ok('public: only islands that every map shows',all(set(x)<={'id','name','dv','c','hid','dr'} for x in get(pub)['islands']) and 'Test isle' not in pub.get(B+'map').text)
q=seen(a);ok('signed in: all of it',len(q['shapes'])>=192 and q['places'] and q['biz'] and q['roads'] and q['closed'] ,{k:len(v) for k,v in q.items()})

# An underground line on it (module Cables): not for the public, although the kind is switched on.
if a.get(B+'rights').ok and 'Cables' in a.get(B+'settings').text:
  o=a.get(B+'options').json().get('lines') or {};a.put(B+'options',json=dict(lines=dict(electricity=True)))
  P0=first['shapes'][100]['p'];ls=lambda s:len(get(s).get('lines',[]));l1=a.post(B+'lines',json=dict(k='electricity',p=[g,[g[0]+30,g[1]+10]]));l2=a.post(B+'lines',json=dict(k='electricity',p=[P0[0],P0[1]]));ok('lines',l1.ok and l2.ok,l1.text+l2.text);ok('line only on Fonadhoo',ls(pub)==1 and ls(a)>=2,(ls(pub),ls(a)))

# Points. The real place of the sheet: 0.5 m for one unit, turned.
REAL=lay(1.8620,73.5260,.5,.31);at=lambda x,y:ll(*to(REAL,x,y))
def key(d):return a.get(B+f'points?d={d}').json()['drawing']['key']
def where(d,x,y):  # where a spot of the sheet is on the map now, from the plots
  k=draw(d);m=get();L=[s for s in m['shapes'] if s.get('w')==d and s['id'] in ID];return m,L
ID={s['id']:k for k,s in enumerate(L)};sheet={by[t]['id']:(x,y) for x,y,t in plots}
def fitq(m,d=K):  # sheet to map, from two far corners of untouched plots
  A,C=by['Testhouse 2'],by['Testhouse 96'];S={s['id']:s['p'] for s in m['shapes']};box=lambda i:mid(dict(p=S[i]));(x1_,y1_),(x2_,y2_)=[(sheet[i][0]+W/2,sheet[i][1]+HT/2) for i in (A['id'],C['id'])];(u1,v1),(u2,v2)=box(A['id']),box(C['id']);dx,dy,du,dv=x2_-x1_,y2_-y1_,u2-u1,v2-v1;d2=dx*dx+dy*dy;aa,bb=(du*dx+dv*dy)/d2,(dv*dx-du*dy)/d2;return dict(a=aa,b=bb,tx=u1-aa*x1_+bb*y1_,ty=v1-bb*x1_-aa*y1_)
def rel(m):  # everything on the drawing, in the numbers of its sheet
  Q=fitq(m);o={}
  for s in mine(m):o[s['id']]=[back(Q,*p) for p in s['p']]
  for b in m['biz']:
    if b['en']=='Isle shop':o['biz']=[back(Q,b['x'],b['y'])]
  for r in m['roads']:
    if r['en']=='Isle road':o['road']=[back(Q,*r['s'][0][:2])]
  for x in m['places']:
    if x['id']==J:ok('still joined',x['en']=='Isle school')
  for k in m['closed']:o['closed']=[back(Q,k['x'],k['y'])]
  for x in m['shapes']:
    if x['id']==x4['id'] and x.get('d'):o['door']=[back(Q,*x['d'])]
  for l in m['background']['lines']:
    if l.get('cut'):v=[float(z) for z in re.findall(r'-?[\d.]+',l['d'])];o['cut']=[back(Q,*v[:2]),back(Q,*v[2:])]
  for t in m['background']['texts']:
    if t['t']=='Testhouse 2':o['text']=[back(Q,t['x'],t['y'])]
  return o
R0=rel(get());ok('all kinds are there',{'biz','road','closed','door','cut','text'}<=set(R0),set(k for k in R0 if k[0]!='p'))
def same(t):R=rel(get());w=max((math.dist(p,q) for k in R0 for p,q in zip(R0[k],R.get(k,[[9e9,9e9]]*9))),default=0);ok(t+': everything moved along',set(R)==set(R0) and w<.2,w)
def off(x=500,y=500):P=FNOW;Q=fitq(get());return metres(to(P,*to(Q,x,y)),to(REAL,x,y))
FNOW=FON
def add(x,y,how='typed',d=K,**kw):
  Q=fitq(get());X,Y=to(Q,x,y);la,ln=at(x+kw.pop('ex',0),y);b=dict(d=d,key=key(d),x=X,y=Y,near='Testhouse',how=how);b.update(dict(text=f'{la:.6f}, {ln:.6f}') if how=='typed' else dict(lat=la,lng=ln,acc=4));b.update(kw);return a.post(B+'points',json=b)
ok('rough first',draw(K)['points']==0 and off()>50,off())
r=add(60,60);ok('one point moves it',r.ok and r.json()['moved']>10 and off(60,60)<1,(r.text,off(60,60)));same('one point')
no('an old screen',add(800,60,key=1),409);no('no numbers',add(800,60,text='near the mosque'),400);no('far away',add(800,60,text='4.1755, 73.5093'),400,'km from Laamu');no('another island',add(800,60,text='1.930000, 73.545000'),400,'km from Kahdhoo');no('weak GPS',add(800,60,'gps',acc=80),400,'weak');no('the same spot',add(60,60),409)
r=add(850,820,'gps');ok('two points turn and resize it',r.ok and off()<1 and off(850,60)<1.5,(r.text,off(),off(850,60)));same('two points')
r=add(850,80);j=r.json();ok('three agree',j['good'] and j['off']<=2 and draw(K)['good'],j);same('three points')
r=add(80,830,ex=180);j=r.json();ok('one that is far off is found',not j['good'] and j['off']>60,j);ok('and not used',off()<1.5,off());P=a.get(B+f'points?d={K}').json()['points'];ok('one typed, one by phone',[p['acc'] for p in P]==[None,4,None,None],P)
no('gone already',a.put(B+'points/99999',json=dict(remove=True)),404);r=a.put(B+f"points/{P[3]['id']}",json=dict(remove=True));ok('removed',r.ok and r.json()['good'],r.text);same('one removed')
ok('the public still sees nothing',not any(seen(pub).values()))
ok('the other island did not move',{s['id']:s['p'] for s in get()['shapes'] if s.get('i',1)==1}==fon)
# Fonadhoo gets a better place: the others stay where they are on the world.
FNOW=dict(FON,tx=FON['tx']+2e-5,ty=FON['ty']-3e-5);r=a.put(B+'place',json=dict(place=FNOW,how='gps'));ok('Fonadhoo moved',r.ok);ok('the island stayed on the world',off()<1.5,off());same('Fonadhoo moved')
# Another version of the drawing of Fonadhoo.
f=a.get(B+'map.svg').content;r=a.post(B+'mapfile',data=f,headers={'X-Name':'again.svg'});ok('map file',r.ok,r.text)
for i in range(200):
  j=a.get(B+'mapfile').json()
  if j['state']!='working':break
  time.sleep(.5)
ok('no island is missing in it',j['state']=='ready' and j['summary']['goneCount']<5 and not [g for g in j['summary']['gone'] if 'Test' in str(g)],str(j)[:300]);V=[v for v in a.get(B+'mapversions').json()['versions'] if v['current']][0]['id'];r=a.post(B+'mapfile/publish',json=dict(id=j['id']));ok('published',r.ok,r.text);same('new version')
r=add(300,300);ok('a point after it',r.ok,r.text);same('moved in the new version');r=a.post(B+f'mapversions/{V}/use',json={});ok('older version',r.ok,r.text);same('older version');ok('and in the right place',off()<1.5,off())
# Joining a split block again works after moving.
r=a.post(B+f"address/{part}/undivide",json={});ok('block joined again',r.ok,r.text);S7=[s for s in mine(get()) if s['id']==x2['id']][0];Q=fitq(get());xs=[back(Q,*p) for p in S7['p']];ok('whole again',abs(max(p[0] for p in xs)-min(p[0] for p in xs)-W)<3,xs)
# Opened to everyone, and closed again.
r=a.put(B+'islands/2',json=dict(shown=True));ok('opened',r.ok);s=seen(pub);ok('public sees it',len(s['shapes'])==96 and s['biz'] and s['roads'],{k:len(v) for k,v in s.items()});ok('without the other one','F Testhouse' not in pub.get(B+'map').text);ok('no marks, no doors',not any('st' in x or 'd' in x for x in s['shapes']),s['shapes'][0].keys())
t=pub.get(H+f"/h/{x1['id']}").text;ok('shared with its island','Testhouse 1, Kahdhoo' in t);t=pub.get(H+f"/og/{x1['id']}.png");ok('shared picture',t.ok and t.content[:4]==b'\x89PNG');open('/tmp/og-isle.png','wb').write(t.content)
no('not Fonadhoo here',a.put(B+'islands/1',json=dict(shown=False)));a.put(B+'islands/2',json=dict(shown=False));ok('closed again',not any(seen(pub).values()))
# Removing.
no('a drawing that is in use stays',a.put(B+f'drawings/{K}',json=dict(remove=True)),409,'nothing is lost');no('its island too',a.put(B+f'islands/{T}',json=dict(remove=True)),409);r=a.put(B+f'drawings/{N}',json=dict(remove=True));ok('an untouched one goes',r.ok and not mine(get(),N),r.text);r=a.put(B+f'islands/{T}',json=dict(remove=True));ok('and its island',r.ok and T not in isles(),r.text)
t=a.get(B+'history').text;ok('written in the history',all(w in t for w in('Island added','Drawing added','Map point added','Drawing removed','Island opened to everyone')))
a.put(B+'place',json=dict(place=FON,how='gps'))
print('ALL OK' if not bad else 'WRONG: '+', '.join(bad),n,'checks')
