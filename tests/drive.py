# Drawing roads by driving (2.6.0): from Fonadhoo over open land to an invented drawing on Kahdhoo, and the way over that road.
# On a new empty map, after setup_fresh.py. The drive is pretended, all data is invented. SHOT=<folder> also makes pictures.
import os,math,random,time,json,re,sys
import sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import ui
from playwright.sync_api import sync_playwright
here=os.path.dirname(os.path.abspath(__file__));T=open(here+'/islands.py').read();exec(T[:T.index("first=get()")]) # the invented drawing and its helpers
SHOT=os.environ.get('SHOT');random.seed(7);M=get();a.put(B+'place',json=dict(place=FON,how='gps'));lla=lambda p:ll(*to(FON,*p))
if not any(s.get('i')==2 for s in M['shapes']):
  K=upload(2,'North');REAL=lay(1.8620,73.5260,.5,.31);at=lambda x,y:ll(*to(REAL,x,y));bk=lambda x,y:back(FON,*to(REAL,x,y))
  for x,y in((48,48),(870,820),(860,60)):
    # the pin stands on a spot of the sheet: found from a plot that is drawn there now
    m=get();P={s['en']:s['p'] for s in m['shapes'] if s.get('w')==K};c=lambda n:[sum(p[k] for p in P[n])/len(P[n]) for k in(0,1)];A,C=c('Testhouse 1'),c('Testhouse 96');S1,S2=[(q[0]+W/2,q[1]+HT/2) for q in(plots[0],plots[95])];dx,dy=S2[0]-S1[0],S2[1]-S1[1];d2=dx*dx+dy*dy;du,dv=C[0]-A[0],C[1]-A[1];aa,bb=(du*dx+dv*dy)/d2,(dv*dx-du*dy)/d2
    X=A[0]+aa*(x-S1[0])-bb*(y-S1[1]);Y=A[1]+bb*(x-S1[0])+aa*(y-S1[1]);la,ln=at(x,y);r=a.post(B+'points',json=dict(d=K,key=a.get(B+f'points?d={K}').json()['drawing']['key'],x=X,y=Y,near='',how='typed',text=f'{la:.6f}, {ln:.6f}'));ok('point',r.ok,r.text)
else: REAL=lay(1.8620,73.5260,.5,.31);at=lambda x,y:ll(*to(REAL,x,y))
def path(L,step=9,noise=.9):  # a shaky drive through these places
  O=[];e=[0,0]
  for p,q in zip(L,L[1:]):
    n=max(1,int(math.hypot(q[0]-p[0],q[1]-p[1])*111320/step))
    for j in range(n):e=[x*.85+random.gauss(0,noise)/111320 for x in e];O.append([p[0]+(q[0]-p[0])*j/n+e[0],p[1]+(q[1]-p[1])*j/n+e[1]])
  return O
dist=lambda p,q:math.hypot(p[0]-q[0],p[1]-q[1])*111320
FIND="const f=n=>import(performance.getEntriesByType('resource').map(e=>e.name).find(x=>x.includes('/'+n)));const map=await f('map.js'),geo=await f('geo.js'),{G}=await f('layers.js'),{M}=map;"
for x in a.get(B+'drives').json()['roads']:a.put(B+f"driven/{x['id']}",json=dict(remove=True))
for x in a.get(B+'drives').json()['drives']:a.put(B+f"drives/{x['id']}",json=dict(remove=True))
with sync_playwright() as p:
  b=p.chromium.launch();HD={'X-App':'1'}
  def person(name='admin01',size=(390,844)):
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),has_touch=True,is_mobile=True,device_scale_factor=2 if SHOT else 1,service_workers='block',permissions=['geolocation'],geolocation=dict(latitude=1.83,longitude=73.52,accuracy=5));c.add_init_script("localStorage.setItem('away','1')") # the card of away.js is not the matter here
    if name:assert c.request.post(B+'login',data=dict(username=name,password='admin-pass-1'),headers=HD).ok
    g=c.new_page();g.on('pageerror',lambda e:ok('no error',False,str(e)));g.on('console',lambda m:m.type=='error' and 'status of' not in m.text and ok('no error',False,m.text));g.set_default_timeout(8000);g.goto(H+'/');g.wait_for_timeout(2300);return c,g
  c,g=person();J=lambda js,*x:g.evaluate("async v=>{"+FIND+js+"}",*x or[None]);body=lambda:g.inner_text('body');shot=lambda n:SHOT and g.screenshot(path=f'{SHOT}/{n}.png');put=lambda q,w=60,acc=5:(c.set_geolocation(dict(latitude=q[0],longitude=q[1],accuracy=acc)),g.wait_for_timeout(w))
  # A road of Fonadhoo at the end towards Kahdhoo, found by the app itself: the way between two houses there.
  way=J("""const R=await f('road.js');const e=geo.fromLl(G.place,v[0],v[1]),L=M.units.filter(u=>u.i==1&&u.p&&(u.x1-u.x0)<120).sort((a,b)=>Math.hypot(a.cx-e[0],a.cy-e[1])-Math.hypot(b.cx-e[0],b.cy-e[1])),A=L[0],Z=L[250];const q=await R.roads([],undefined);R.reach(q,A,map.partsOf(A));const P=R.wayFromHouse(q,Z,map.partsOf(Z));window.HF=Z.id;return P.map(p=>{const o=geo.toLl(G.place,...p);return[o.lat,o.lng]})""",list(at(48,880)))
  ok('a way on Fonadhoo',len(way)>1 and dist(way[0],way[-1])>150);end=way[-1];g1=at(48,900);mid=[(end[0]+g1[0])/2+.0006,(end[1]+g1[1])/2-.0009]
  # In on the left side of the drawing, up its first road, then into the road between two rows of blocks.
  y=60+2*HT+Z/2;T1=path([*way,mid,g1,at(48,y),at(500,y)]);new=dist(end,mid)+dist(mid,g1)
  def mode():
    ui.menu(g,'Collect map data',900)
  put(T1[0],600);mode();ok('opens','Where no map is, the road is drawn' in body(),body()[:300]);shot('d1');g.get_by_text('Start driving').click();g.wait_for_timeout(600)
  for q in T1[:30]:put(q)
  g.wait_for_timeout(300);ok('on the map: only checking','On the map already' in body(),body()[:400]);ok('and how wide the road is',re.search(r'\d+ m\s*road width',body()));shot('d2')
  k=len(path(way,noise=0))+25
  for q in T1[30:k+14]:put(q,45)
  g.wait_for_timeout(300);ok('no map: it draws','New road, GPS' in body(),body()[:400]);shot('d3')
  for q in T1[k+14:]:put(q,40)
  g.wait_for_timeout(300);ok('on the other island: checking again','On the map already' in body(),body()[:400]);g.get_by_text('Finish',exact=True).click();g.wait_for_selector('text=What this drive found');g.wait_for_timeout(500);t=g.inner_text('#page');shot('d4');print(t.replace('\n',' | '))
  ok('a new road','New road' in t);ok('position fits','Fits' in t);ok('a road without a name','without a name' in t);ok('nothing saved yet',c.request.get(B+'drives').json()['roads']==[]);before=c.request.get(B+'map').json()
  g.locator('#page').get_by_text('Save',exact=True).click();g.wait_for_timeout(2500);D=c.request.get(B+'drives').json();R=D['roads'];l=sum(r['m'] for r in R if r['seen']);ok(f'the road is as long as it was driven, {l} of {new:.0f} m',abs(l-new)<130,R);ok('one drive',len(D['drives'])==1 and D['drives'][0]['found']['on']>300,D['drives'])
  m=c.request.get(B+'map').json();ok('it is on the map',len(m['driven'])==len(R)>0);own9=lambda M:[x for x in M['shapes'] if not x.get('w')];ok('the houses of Fonadhoo are the same',len(m['shapes'])==len(before['shapes']) and own9(m)==own9(before) and [len(m['background'][k]) for k in('lines','texts')]==[len(before['background'][k]) for k in('lines','texts')]);ok('nothing kept on the phone',not g.evaluate("()=>localStorage.getItem('drive')"))
  off=max(min(math.dist(p,to9) for to9 in [back(FON,*world(*q)) for q in path([way[-2],end,mid,g1,at(48,760)],2,0)]) for d in m['driven'] if not d.get('h') for p in d['p'])*.449;ok(f'in its place, {off:.1f} m off',off<18,off)
  # The public: the road, but not where a hidden island with houses is, and never the drives.
  o=requests.get(B+'map',headers={'X-App':'1'}).json();coast=o['islands'][1]['c'];ins=lambda P,x,y:sum((P[i][1]>y)!=(P[i-1][1]>y) and x<(P[i-1][0]-P[i][0])*(y-P[i][1])/(P[i-1][1]-P[i][1])+P[i][0] for i in range(len(P)))%2;ok('public: nothing on the hidden island',o['driven'] and not any(ins(coast,*q) for d in o['driven'] for q in d['p']));ok('public: no drives',requests.get(B+'drives').status_code==401 and 'track' not in json.dumps(o['driven']));ok('public cannot save',requests.post(B+'drives',json={},headers=HD).status_code==401)
  ed=user('driveedit',['edit']);ok('without the right: refused',ed.get(B+'drives').status_code==403 and ed.post(B+'drives',json=dict(track=[[1,73],[1,73.1]])).status_code==403)
  # Driven back: nothing twice.
  back9=list(reversed(T1));J("localStorage.setItem('drive',JSON.stringify({who:v.who,T:v.T}))",dict(who='admin01',T=back9))
  g.reload();g.wait_for_timeout(2300);mode();
  if 'Not finished' in body():
    g.get_by_text('Finish',exact=True).click();g.wait_for_selector('text=What this drive found');t=g.inner_text('#page');ok('the way back draws nothing','No new road' in t,t);g.locator('#page').get_by_text('Delete this drive').click();g.wait_for_timeout(300);g.locator('.ask').get_by_text('Delete',exact=True).click();g.wait_for_timeout(500)
  else:ok('a kept drive opens again',False,body()[:200])
  # The way from a house on Fonadhoo to a house on Kahdhoo.
  g.keyboard.press('Escape');g.goto(H+'/');g.wait_for_timeout(2300);put(way[0],1500);goal=[s for s in m['shapes'] if s['en']=='Testhouse 40'][0]['id']
  t0=time.time();r=J("""const L=await f('links.js'),R=await f('road.js');const Z=M.units.find(u=>u.id==v.to),o=geo.fromLl(G.place,...v.at);const to={w:Z.w};const P=await L.across({w:undefined,p:o},to,q=>R.reach(q,Z,map.partsOf(Z)),[],.449);if(!P)return null;return{m:R.long(P)*.449,P:P.map(p=>{const o=geo.toLl(G.place,...p);return[o.lat,o.lng]}),q:!!to.q}""",dict(to=goal,at=way[0]))
  ok('a way over the new road',bool(r) and r['q'],r);print('way',r and round(r['m']),'m, found in',round(time.time()-t0,1),'s')
  if r:
    want=sum(dist(p,q) for p,q in zip(way,way[1:]))+new;ok('not longer than needed',want*.9<r['m']<want+700,(r['m'],want));jump=max(dist(p,q) for p,q in zip(r['P'],r['P'][1:]) if min(dist(p,x) for x in[end,g1])<120);far=J("const C=await f('cut.js');return v.filter(q=>{const [x,y]=geo.fromLl(G.place,...q);return M.shapes.some(s=>x>s.x0&&x<s.x1&&y>s.y0&&y<s.y1&&C.within(s.p,x,y)&&C.onEdge(s.p,x,y).d>8)}).length",r['P']);ok('and never through a plot',far==0,far);ok('without gaps',jump<700,jump)
  J("map.show(M.units.find(u=>u.id==v))",goal);g.wait_for_timeout(1600);g.touchscreen.tap(*J("const u=M.units.find(u=>u.id==v);return map.toScreen(u.cx,u.cy)",goal));g.wait_for_timeout(700);g.get_by_text('Show direction').first.click();g.wait_for_timeout(5000);t=g.inner_text('#wcd');ok('Show direction works','Start' in t and 'km' in t,t);print(t.replace('\n',' | '));shot('d5')
  g.locator('#wcd').get_by_text('Start').click();g.wait_for_timeout(2500);put(T1[40],1500);t=g.inner_text('#wtn');ok('and it guides',bool(re.search('straight|Turn',t)),t);shot('d6');q=T1[k+20];put(q,1500);put([q[0]+.0006,q[1]+.0006],800);put([q[0]+.00062,q[1]+.0006],4000);ok('still guiding','Stop' in g.inner_text('#wcd'),g.inner_text('#wcd'))
  c.close()
  # The list: another width, and removing.
  c,g=person();mode();g.get_by_text('Collected until now').click();g.wait_for_timeout(500);shot('d7');g.locator('#page').get_by_text(f"Road {R[0]['id'] if R[0]['seen'] else [r for r in R if r['seen']][0]['id']}",exact=False).first.click();g.wait_for_timeout(500);g.get_by_label('Road wider').click();g.get_by_text('Save the width').click();g.wait_for_timeout(1800);ok('another width',any(x['w']!=y['w'] for x,y in zip(c.request.get(B+'drives').json()['roads'],R)));shot('d8')
  # The server refuses what makes no sense.
  po=lambda **k:a.post(B+'drives',json={**dict(track=T1[:50],roads=[dict(p=T1[:9],w=6)],found={}),**k}).status_code
  ok('refuses words',po(track=[['a',1],[2,3]])==400);ok('refuses a wrong width',po(roads=[dict(p=T1[:9],w=900)])==400);ok('refuses one place',po(roads=[dict(p=T1[:1],w=6)])==400);ok('takes strange findings without keeping them',po(roads=[],found=dict(off='x',through=[dict(at=[1,73],name='A'*900,evil=1)]))==200);D=a.get(B+'drives').json()['drives'];ok('cut to size',len(D[0]['found']['through'][0]['name'])==120 and 'evil' not in str(D[0]))
  for r in a.get(B+'drives').json()['roads']:a.put(B+f"driven/{r['id']}",json=dict(remove=True))
  ok('removed',get()['driven']==[] and a.put(B+'driven/99999',json=dict(remove=True)).status_code==404);h=a.get(B+'history').text;ok('in the history','Road drawn by driving' in h and 'Drawn road removed' in h)
  b.close()
print('ALL OK' if not bad else 'WRONG: '+', '.join(bad),n,'checks')
