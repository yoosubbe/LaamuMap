# "Collect map data": a pretend drive around a block where no map is, correcting it, and who may see it. On a filled test map (setup_fresh.py). Everything is invented.
import os,json,math,random
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';bad=0;SHOT=os.environ.get('SHOT');random.seed(5)
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else x)
FIND="const f=n=>import(performance.getEntriesByType('resource').map(e=>e.name).find(x=>x.includes('/'+n)));const map=await f('map.js'),geo=await f('geo.js'),{G}=await f('layers.js'),{M}=map;"
# Places the drawing somewhere and gives the middle of the roads around one plot group: a block of about 100 by 80 metres.
PLACE="async()=>{"+FIND+"const c=[M.units[0].cx,M.units[0].cy],m=5e-6,p=(x,y)=>[x,y,...geo.llToWorld(1.83-(y-c[1])*m,73.4+(x-c[0])*m)];return geo.fit([p(...c),p(c[0]+500,c[1]),p(c[0],c[1]+500)])}"
BLOCK="async()=>{"+FIND+"const u={cx:Math.max(...M.shapes.map(s=>s.x1))+900,cy:M.units[40].cy},k=1/G.unit,q=[[-50,-40],[50,-44],[54,40],[-48,42]].map(([x,y])=>geo.toLl(G.place,u.cx+x*k,u.cy+y*k));return q.map(p=>[p.lat,p.lng])}"
def path(C,step=9,extra=20):
  L=[];n=len(C);e=[0,0]
  for i in range(n+1):
    a,b=C[i%n],C[(i+1)%n];l=math.hypot(b[0]-a[0],b[1]-a[1])*111320;m=int(l/step) if i<n else int(extra/step)
    for j in range(m): e=[x*.85+random.gauss(0,.9)/111320 for x in e];t=j*step/l;L.append((a[0]+(b[0]-a[0])*t+e[0],a[1]+(b[1]-a[1])*t+e[1]))
  return L
def dist(a,b): return math.hypot(a[0]-b[0],a[1]-b[1])*111320
with sync_playwright() as p:
  b=p.chromium.launch();H={'X-App':'1'}
  def person(size=(390,844),phone=True,name='admin01',pw='admin-pass-1',dpr=1):
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),has_touch=phone,is_mobile=phone,device_scale_factor=dpr,service_workers='block',permissions=['geolocation'],geolocation=dict(latitude=1.83,longitude=73.4,accuracy=5))
    if name: assert c.request.post(U+'api/login',data=dict(username=name,password=pw),headers=H).ok
    g=c.new_page();g.on('pageerror',lambda e:ok('no error',False,str(e)));g.on('console',lambda m:m.type=='error' and 'status of' not in m.text and ok('no error',False,m.text));g.set_default_timeout(6000);return c,g
  c,g=person(dpr=2 if SHOT else 1);g.goto(U);g.wait_for_timeout(2000)
  if not c.request.get(U+'api/state').json().get('place'): c.request.put(U+'api/place',data=dict(place=g.evaluate(PLACE),how='gps'),headers=H)
  for x in c.request.get(U+'api/blocks').json()['blocks']: c.request.put(U+f"api/blocks/{x['id']}",data=dict(remove=True),headers=H)
  for x in c.request.get(U+'api/drives').json()['roads']: c.request.put(U+f"api/driven/{x['id']}",data=dict(remove=True),headers=H)
  g.reload();g.wait_for_timeout(2200);C=g.evaluate(BLOCK);shot=lambda n:SHOT and g.screenshot(path=f'{SHOT}/{n}.png')
  put=lambda q,w=70,acc=6:(c.set_geolocation(dict(latitude=q[0],longitude=q[1],accuracy=acc)),g.wait_for_timeout(w))
  def mode(g):
    if g.locator('#side').bounding_box() is None or g.locator('#side').bounding_box()['x']<0: g.locator('[aria-label="Open the menu"],[aria-label="Menu"]').first.click();g.wait_for_timeout(400)
    if not g.get_by_text('Collect map data').first.is_visible(): g.locator('#side').get_by_text('Map',exact=True).first.click();g.wait_for_timeout(300)
    if g is g0: shot('c0')
    g.locator('#side').get_by_text('Collect map data').click();g.wait_for_timeout(700)
  g0=g;T=path(C);put(T[0],800);n0=g.evaluate("()=>localStorage.getItem('drive')");mode(g);body=lambda:g.inner_text('body')
  ok('opens','Where no map is, the road is drawn' in body());ok('writes nothing down before Start',not g.evaluate("()=>localStorage.getItem('drive')") and not n0);shot('c1')
  g.get_by_text('Start driving').click();g.wait_for_timeout(900);half=len(T)*6//10
  for q in T[:half]: put(q)
  g.wait_for_timeout(500);ok('counts the metres',' m until now' in body(),body()[:200]);shot('c2')
  g.mouse.move(200,400);g.mouse.down();g.mouse.move(260,470,steps=6);g.mouse.up();g.wait_for_timeout(300);ok('moved by hand: Follow me','Follow me' in body());g.get_by_text('Follow me').click();g.wait_for_timeout(500);ok('and it follows again','Follow me' not in body())
  g.reload();g.wait_for_timeout(2200);ok('closed in the middle: back in View',g.locator('#pbar').count()==0);mode(g);ok('the drive is still there','This drive was not finished' in body(),body()[:300]);g.get_by_text('Go on').click();g.wait_for_timeout(500)
  put((T[half][0]+.002,T[half][1]),70,90) # a weak place far away does not count
  for q in T[half:]: put(q)
  g.wait_for_timeout(500);ok('says when it is back at the start','back at the start' in body(),body()[:300]);g.get_by_text('Finish',exact=True).click();g.wait_for_selector('text=What this drive found');ok('a road and a block','A block' in g.inner_text('#page') and 'New road' in g.inner_text('#page'),g.inner_text('#page'));g.locator('#page').get_by_text('Save',exact=True).click();g.wait_for_timeout(4200);ok('draws the block','Is this block right?' in body(),body()[:300]);shot('c3')
  g.get_by_text('Save',exact=True).click();g.wait_for_timeout(1000);B=c.request.get(U+'api/blocks').json()['blocks'];ok('saved, with 4 corners',len(B)==1 and len(B[0]['corners'])==4,B and len(B[0]['corners']));K=B[0]['corners']
  far=max(min(dist(a,k) for k in K) for a in C);ok(f'corners inside the roads, {far:.1f} m from their middle',1.5<far<9,far);ok('nothing kept on the phone',not g.evaluate("()=>localStorage.getItem('drive')"));ok('the map itself is the same',c.request.get(U+'api/map').json()['shapes'] is not None)
  mode_btn=lambda:g.get_by_text('Collected until now');mode_btn().click();g.wait_for_timeout(500);ok('is in the list','4 corners' in body());shot('c4');c.close()
  # On a computer, with a mouse.
  c,g=person((1280,800),False);g.goto(U);g.wait_for_timeout(2200);mode(g);g.wait_for_timeout(300);g.get_by_text('Collected until now').click();g.wait_for_timeout(400);g.locator('#page').get_by_text('4 corners').click();g.wait_for_timeout(1800);ok('opens on a computer',f"Block {B[0]['id']}" in g.inner_text('#pbar'))
  S="async i=>{"+FIND+"const C=(await (await fetch('/api/blocks')).json()).blocks[0].corners,n=C.length,a=C[Math.floor(i)],b=C[(Math.floor(i)+1)%n],t=i%1;return map.toScreen(...geo.fromLl(G.place,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))}"
  def drag(i,dx,dy): x,y=g.evaluate(S,i);g.mouse.move(x,y);g.mouse.down();g.mouse.move(x+dx/2,y+dy/2);g.mouse.move(x+dx,y+dy);g.mouse.up();g.wait_for_timeout(300)
  now=lambda:c.request.get(U+'api/blocks').json()['blocks'][0]
  drag(0,30,20);drag(1.5,40,0);ok('a small dot makes a corner','Undo' in g.inner_text('#pbot'));SHOT and g.screenshot(path=f'{SHOT}/c5.png');g.get_by_text('Undo').click();g.get_by_label('Road wider, block smaller').click();g.wait_for_timeout(200);W1=B[0]['road']+1;ok('road width',f'{W1:g} m' in g.inner_text('#pbot'),g.inner_text('#pbot'));g.get_by_text('Save',exact=True).click();g.wait_for_timeout(900);N=now();ok('the corner moved, the others only by the road',len(N['corners'])==4 and dist(N['corners'][0],K[0])>5 and dist(N['corners'][2],K[2])<1.2 and N['road']==W1,(N['corners'],K));ok('the drive itself stays',N['track']==B[0]['track'])
  x,y=g.evaluate(S,0);x2,y2=g.evaluate(S,2);g.mouse.click((x+x2)/2,(y+y2)/2);g.wait_for_timeout(1500);ok('a click on the block opens it','Block' in g.inner_text('#pbar'),g.inner_text('#pbar'));drag(1.5,40,0);x,y=g.evaluate(S,0);g.mouse.click(x,y);g.wait_for_timeout(400);g.get_by_text('Remove corner').click();g.wait_for_timeout(200);g.locator('#pbar button').click();g.wait_for_timeout(300);ok('asks before leaving','Leave without saving?' in g.inner_text('body'));g.get_by_text('Stay here').click();g.get_by_text('Save',exact=True).click();g.wait_for_timeout(900);ok('one corner more, one less',len(now()['corners'])==4)
  # The server.
  I=now()['id'];good=dict(corners=K,road=6,track=[]);post=lambda d,c=c:c.request.post(U+'api/blocks',data=d,headers=H).status
  ok('refuses crossing lines',post({**good,'corners':[K[0],K[2],K[1],K[3]]})==400);ok('refuses 2 corners',post({**good,'corners':K[:2]})==400);ok('refuses words',post({**good,'corners':[['a',1]]*4})==400);ok('refuses a tiny block',post({**good,'corners':[K[0],[K[0][0]+1e-6,K[0][1]],[K[0][0],K[0][1]+1e-6]]})==400);ok('refuses a wrong road',post({**good,'road':'x'})==400)
  d,_=person(name=None);ok('not signed in: refused',d.request.get(U+'api/blocks').status==401 and post(good,d)==401 and 'drawn_blocks' not in d.request.get(U+'api/map').text());d.close()
  if c.request.post(U+'api/users',data=dict(username='coll01',full_name='Invented Person',password='own-pass-99',rights=['view','edit']),headers=H).status in(200,400,409):
    d,_=person(name=None);r=d.request.post(U+'api/login',data=dict(username='coll01',password='own-pass-99'),headers=H)
    if not r.ok: r=d.request.post(U+'api/login',data=dict(username='coll01',password='own-pass-98'),headers=H) # a second run
    if r.ok:
      d.request.post(U+'api/password',data=dict(old='own-pass-99',password='own-pass-98'),headers=H);s=d.request.get(U+'api/blocks').status;ok('without the right: refused',s==403,s);ok('without the right: cannot change',d.request.put(U+f'api/blocks/{I}',data=dict(remove=True),headers=H).status==403)
    else: ok('second person signs in',False,r.text())
    d.close()
  g.reload();g.wait_for_timeout(2000);mode(g);g.get_by_text('Collected until now').click();g.wait_for_timeout(400);g.locator('#page').get_by_text('4 corners').click();g.wait_for_timeout(1200);g.get_by_text('Remove',exact=True).click();g.wait_for_timeout(300);g.locator('.ask').get_by_text('Remove',exact=True).click();g.wait_for_timeout(900);ok('removed',c.request.get(U+'api/blocks').json()['blocks']==[] and c.request.put(U+f'api/blocks/{I}',data=dict(remove=True),headers=H).status==404)
  b.close()
print('ALL OK' if not bad else f'{bad} BAD');raise SystemExit(bad>0)
