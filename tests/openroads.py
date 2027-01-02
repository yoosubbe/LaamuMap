# Drives move the roads of the open map (since 2.9.0 the first drive already takes them all the way, and drives there and back give the width), and everything that was collected comes as one file. After islands.py, or on any map where Fonadhoo has its place. The drives are invented and removed again.
import os,json,math,random,requests
import sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import ui
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';bad=[];n=0;random.seed(5)
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));return s if r.ok else None
a=S('admin01','admin-pass-1')
def user(name,rights):
  a.post(B+'users',json=dict(username=name,password='first-pass-1',rights=rights));s=S(name,'first-pass-1')
  if s:s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'))
  return S(name,'own-pass-99')
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const map=await import(`/v/${B}/map.js`),geo=await import(`/v/${B}/geo.js`),me=await import(`/v/${B}/measure.js`),{OPEN}=await import(`/v/${B}/openmap.js`),M=map.M;"
KX=111320*math.cos(math.radians(1.86));KY=110580
def shift(P,m):
  O=[]
  for i,p in enumerate(P):
    q,r=P[max(0,i-1)],P[min(len(P)-1,i+1)];x,y=(r[1]-q[1])*KX,(r[0]-q[0])*KY;l=math.hypot(x,y);O.append([p[0]+x/l*m/KY,p[1]-y/l*m/KX])
  return O
def fine(P,s=9):
  O=[P[0]]
  for p,q in zip(P,P[1:]):
    k=max(1,round(math.hypot((q[0]-p[0])*KY,(q[1]-p[1])*KX)/s));O+=[[p[j]+(q[j]-p[j])*i/k for j in(0,1)] for i in range(1,k+1)]
  return O
def off(P,L):F=fine(L,1);return [min(math.hypot((p[0]-f[0])*KY,(p[1]-f[1])*KX) for f in F) for p in P]
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),has_touch=True,service_workers='block');g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
  J=lambda js:g.evaluate('async()=>{'+LIB+js+'}')
  def load():g.goto(H);g.wait_for_selector('#osm',timeout=15000);g.wait_for_timeout(600)
  # The roads of the open map in latitude and longitude, as they are drawn now.
  ROADS="const ll=(la,lo)=>geo.fromLl(M.place,la,lo),run=s=>{const o=[];let x=0,y=0;for(let i=0;i<s.length;i+=2){x+=s[i];y+=s[i+1];o.push(ll(OPEN.from[0]+y/1e6,OPEN.from[1]+x/1e6))}return o},u=geo.metresPerUnit(M.place),R=me.openShape(OPEN.ways.map(w=>({p:run(w.p),w:w.w})),OPEN.streets.map(w=>({p:run(w.p),w:w.w/u})),M.driven.filter(d=>!d.h),u),bk=P=>P.map(q=>{const o=geo.toLl(M.place,...q);return[o.lat,o.lng]});return{streets:R.streets.map(s=>bk(s.p)),own:R.own.map(o=>bk(o.p)),ways:R.strips.map(s=>bk(s.p))}"
  c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});load();was=J(ROADS);L=lambda P:sum(math.hypot((q[0]-r[0])*KY,(q[1]-r[1])*KX) for q,r in zip(P,P[1:]));ok('many roads',len(was['streets'])>800)
  # A long road with no other one beside it. The drive goes over the middle part of it, 8 m to one side.
  def alone(i):s=fine(was['streets'][i],20);h=s[len(s)//5:4*len(s)//5];return all(min(off(h,o))>45 for k,o in enumerate(was['streets']) if k!=i and min(math.hypot((o[0][0]-q[0])*KY,(o[0][1]-q[1])*KX) for q in s)<900)
  # Where a drawing shows the road itself, the one of the open map is gone (2.10.0).
  def seen(i):F=fine(was['streets'][i]);k=len(F);return all(J("return!!map.openAt(...geo.fromLl(M.place,%r,%r),9/geo.metresPerUnit(M.place))"%tuple(F[n])) for n in range(k//4,3*k//4,8))
  I=next(i for i in sorted((i for i,s in enumerate(was['streets']) if L(s)>420),key=lambda i:-L(was['streets'][i])) if alone(i) and seen(i));F=fine(was['streets'][I]);k=len(F);part=F[k//4:3*k//4];ok('a long road',L(part)>200,L(part));mid=part[len(part)//2-3:len(part)//2+3]
  sees=J(f"const q=geo.fromLl(M.place,{part[9][0]},{part[9][1]}),u=geo.metresPerUnit(M.place);return[map.openRoad(...q,22/u),map.openRoad(...geo.fromLl(M.place,1.8,73.6),22/u)]");ok('the app knows this road',sees==[True,False],sees)
  T=[]
  def drive(m,flip=False,noise=.8):
    D=[[q[0]+random.gauss(0,noise)/KY,q[1]+random.gauss(0,noise)/KX] for q in shift(part,m)];D=D[::-1] if flip else D;t=[[*q,i*2] for i,q in enumerate(D)];r=a.post(B+'drives',json=dict(track=t,roads=[] if T else [dict(p=D,w=6,seen=True)],found=dict(on=0,off=None,wide=None,bare=[],through=[])));assert r.ok,r.text;T.append(r.json()['id']);load();return J(ROADS)
  x=drive(8);d=off(mid,x['streets'][I]);ok('one drive: all the way',all(5.8<v<10.2 for v in d),d);ok('it is not drawn a second time',sum(map(L,x['own']))<40,[L(o) for o in x['own']])
  far9=[i for i,s in enumerate(was['streets']) if i!=I and min(off(part[::6],s))>90];ok('roads far away stay',all(x['streets'][i]==was['streets'][i] for i in far9) and len(far9)>700,len(far9));ok('causeways stay',x['ways']==was['ways'])
  for i in range(2):x=drive(8,i%2)
  d=off(mid,x['streets'][I]);ok('three drives: still there',all(6.2<v<9.8 for v in d),d)
  for i in range(3):x=drive(8,i%2)
  d=off(mid,x['streets'][I]);ok('six drives: where they drove',all(6.6<v<9.4 for v in d),d);e=off([F[0],F[-1]],x['streets'][I]);ok('the ends of the road stay',max(e)<1,e)
  # Everything beside it goes along, so a crossing stays a crossing.
  join=lambda R:sum(1 for i,s in enumerate(R) for q in(s[0],s[-1]) if i!=I and min(off([q],R[I]))<1.5);ok('crossings stay together',join(x['streets'])>=join(was['streets']),(join(was['streets']),join(x['streets'])))
  # The file.
  R9=a.get(B+'drives').json()['roads'];r=a.get(B+'drives/file');j=r.json();K={k:[f for f in j['features'] if f['properties']['kind']==k] for k in('drive','road','block','move')};ok('the file',r.ok and '.geojson' in r.headers['Content-Disposition'] and j['type']=='FeatureCollection' and j['place'],r.headers)
  f9=next(f for f in K['drive'] if f['properties']['id']==T[0]);ok('every drive with its places and seconds',len(f9['geometry']['coordinates'])==len(part)==len(f9['properties']['seconds']) and f9['properties']['seconds'][3]==6 and 73<f9['geometry']['coordinates'][0][0]<74,f9['properties']);ok('the roads',len(K['road'])==len(R9) and any(f['properties'].get('first') for f in K['road']));ok('no names of people','admin01' not in r.text)
  ok('nobody else gets it',requests.get(B+'drives/file').status_code==401 and user('seesmap',['names','mapsvg']).get(B+'drives/file').status_code==403);ok('in the history','Driving data downloaded' in a.get(B+'history').text)
  # Drives there and back in one go: the middle, the width, and checked. Only people who may change the map learn that.
  SEE="const q=geo.fromLl(M.place,%r,%r),o=map.openAt(...q,9/geo.metresPerUnit(M.place));return o&&{ok:o.ok,w:o.w,hand:!!o.hand}"%tuple(shift(part,8)[len(part)//2]);ok('a draft until now',J(SEE)=={'ok':False,'w':J(SEE)['w'],'hand':False},J(SEE))
  for i in range(4):
    D=[[q[0]+random.gauss(0,.4)/KY,q[1]+random.gauss(0,.4)/KX] for q in shift(part,10)+shift(part,6)[::-1]];r=a.post(B+'drives',json=dict(track=[[*q,j*2] for j,q in enumerate(D)],roads=[],found=dict(on=0,off=None,wide=None,bare=[],through=[])));assert r.ok,r.text;T.append(r.json()['id'])
  load();z=J(SEE);ok('checked, 8 metres wide',z['ok'] and 7<=z['w']<=9,z);v9=requests.get(B+'map',headers={'X-App':'1'});pub=v9.ok
  if not pub:a.put(B+'public',json=dict(on=True));v9=requests.get(B+'map',headers={'X-App':'1'})
  ok('others do not learn what is checked',all(len(k)<4 for d in v9.json()['driven'] for k in d.get('k',[])) and any(len(k)>3 for d in a.get(B+'map').json()['driven'] for k in d.get('k',[])));ok('not for people without the right',all(len(k)<4 for d in S('seesmap','own-pass-99').get(B+'map').json()['driven'] for k in d.get('k',[])));W9=[k for d in v9.json()['driven'] for k in d.get('k',[])];ok('they see the width, where the island is open',not W9 or any(k[2] for k in W9))
  # The width by hand, with the buttons.
  g.wait_for_timeout(1500)
  if g.get_by_text('Not now').count():g.get_by_text('Not now').click()
  ui.menu(g,'Collect map data',600);q=shift(part,8)[len(part)//2];SHOT=os.environ.get('SHOT')
  xy=J("map.show({cx:0,cy:0,x0:0,x1:1,y0:0,y1:1},{min:1,max:1});const q=geo.fromLl(M.place,%r,%r);map.show({cx:q[0],cy:q[1],x0:q[0]-150,x1:q[0]+150,y0:q[1]-150,y1:q[1]+150},{min:.5,max:3});await new Promise(r=>setTimeout(r,4000));return map.toScreen(...q)"%tuple(q));SHOT and g.screenshot(path=SHOT+'/road-1.png');g.touchscreen.tap(*xy);g.get_by_text('Checked. The drives agree').wait_for(timeout=12000);SHOT and g.screenshot(path=SHOT+'/road-2.png')
  for _ in range(4):g.get_by_label('Road smaller').click()
  g.get_by_role('button',name='Save').click();g.wait_for_timeout(1500);h=J(SEE);ok('the width by hand wins',h['hand'] and h['w']<z['w']-2,h);xy=J("const q=geo.fromLl(M.place,%r,%r);return map.toScreen(...q)"%tuple(q));g.touchscreen.tap(*xy);g.get_by_text('Set by hand').wait_for(timeout=12000);g.get_by_text('Let the drives set the width').click();g.wait_for_timeout(1500);ok('back to the drives',J(SEE)==z,J(SEE))
  ok('only with the right',S('seesmap','own-pass-99').put(B+'widths',json=dict(p=part[:5],w=9)).status_code==403)
  for i in T:assert a.put(B+f'drives/{i}',json=dict(remove=True)).ok
  for r in a.get(B+'drives').json()['roads']:
    if r['id'] in [f['properties']['id'] for f in K['road'] if f['properties']['drive'] in T or f['properties']['drive'] is None] and r['id']==max(x['id'] for x in R9):assert a.put(B+f"driven/{r['id']}",json=dict(remove=True)).ok
  load();ok('without the drives everything is as before',J(ROADS)['streets'][I]==was['streets'][I]);ok('no errors',not err,err);b.close()
print('ALL OK' if not bad else 'WRONG: '+', '.join(bad),n,'checks')
