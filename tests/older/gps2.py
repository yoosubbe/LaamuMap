import sys,math,random
from playwright.sync_api import sync_playwright as SP
exec(open('/home/claude/win/phlib.py').read())
random.seed(4)
# the true position of the drawing: 0.43 m for one unit, turned 12 degrees
S=.43*256/(2*math.pi*6378137*math.cos(math.radians(1.834)));T=math.radians(12);A,Bb=S*math.cos(T),S*math.sin(T)
def ll(x,y,n=0):
  W=lambda la,ln:((ln+180)/360*256,(.5-math.log((1+math.sin(math.radians(la)))/(1-math.sin(math.radians(la))))/(4*math.pi))*256)
  cx,cy=W(1.834,73.503);X=A*(x-5000)-Bb*(y-5400)+cx;Y=Bb*(x-5000)+A*(y-5400)+cy
  la=math.degrees(math.atan(math.sinh(math.pi*(1-2*Y/256))));ln=X/256*360-180;m=1/111320
  return dict(latitude=la+random.gauss(0,n)*m,longitude=ln+random.gauss(0,n)*m,accuracy=5+random.random()*2)

IM="import(document.scripts[0].src.replace('app.js','')+'%s')"
M_=IM%'map.js'
with SP() as p:
  g,c,b=start(p);g.wait_for_timeout(1200);print('ask before set',g.locator('#ovl').count());g.click('#locb');g.wait_for_timeout(900);shot(g,'q1');print('mode',g.locator('#pbar').count())
  pts=g.evaluate("async()=>{const {M}=await "+M_+";const L=M.units.filter(u=>u.en||u.dv||u.h).sort((a,b)=>a.cx-b.cx);return [3,L.length-4,Math.floor(L.length*.5),Math.floor(L.length*.75)].map(i=>[...M.byId.get(L[i].id)?.p[0]??L[i].p?.[0]])}")
  PIN="async()=>{const {toMap}=await "+M_+";const r=document.getElementById('ppin').getBoundingClientRect();return [...toMap(r.left,r.top),r.left,r.top]}"
  for i,(x,y) in enumerate(pts):
    ox,oy=random.gauss(0,2.5)/.43,random.gauss(0,2.5)/.43
    c.set_geolocation(ll(x+ox,y+oy,1));g.wait_for_timeout(1800 if i<2 else 4000)
    q=g.evaluate(PIN);print('pin off before moving, m',round(math.hypot(q[0]-x,q[1]-y)*.43,1))
    # drag and zoom like a finger until the pin is on the corner
    if i<2:g.evaluate("async([x,y])=>{const {view,redraw,stop}=await "+M_+";stop();Object.assign(view,{x:x+60,y:y+40,k:.9});redraw()}",[x,y]);g.wait_for_timeout(300)
    if i==0:
      z0=g.evaluate(PIN);g.click('#tool .zm button >> nth=0');g.wait_for_timeout(600);z1=g.evaluate(PIN);print('zoom keeps pin, units',round(math.hypot(z0[0]-z1[0],z0[1]-z1[1]),2))
    for _ in range(4):
      q=g.evaluate(PIN);k=g.evaluate("async()=>(await "+M_+").view.k");dx,dy=(q[0]-x)*k,(q[1]-y)*k
      dx=max(-150,min(150,dx));dy=max(-150,min(150,dy))
      if math.hypot(dx,dy)<2:break
      g.mouse.move(200,350);g.mouse.down();
      for s_ in range(1,9):g.mouse.move(200+dx*s_/8,350+dy*s_/8);g.wait_for_timeout(16)
      g.wait_for_timeout(150);g.mouse.up();g.wait_for_timeout(400)
    g.wait_for_timeout(400);print('corner',g.locator('#ppin.cor').count());
    if i==0:shot(g,'q2')
    if i==2:shot(g,'q5')
    g.click('#pbot .btn:has-text("I am here")')
    for k_ in range(19):
      c.set_geolocation(ll(x+ox,y+oy,1));g.wait_for_timeout(1000)
      if i==0 and k_==11:
        shot(g,'q3');g.mouse.move(200,300);g.mouse.down();g.mouse.move(300,300,steps=4);g.mouse.up()
    g.wait_for_selector('#ppin:not(.run)',state='attached',timeout=15000);g.wait_for_timeout(700)
    if i==0:shot(g,'q4')
  shot(g,'q6');print(g.inner_text('#pbot').replace('\n',' | '));g.click('#pbar [aria-label="See the points"]');g.wait_for_timeout(700);print(g.inner_text('#page').replace('\n',' | ')[:500]);g.click('#page .bk');g.wait_for_timeout(500)
  g.click('text=Use this location');g.wait_for_timeout(2500);shot(g,'q7');print('dot',g.evaluate("async()=>!!(await "+M_+").M.me"),g.locator('#pbar').count(),g.locator('#locb.on').count())
  E=g.evaluate("async(L)=>{const {G}=await "+IM%'layers.js'+";const {toLl,distance,metresPerUnit}=await "+IM%'geo.js'+";return [metresPerUnit(G.place),...L.map(([x,y,la,ln])=>{const q=toLl(G.place,x,y);return distance(q.lat,q.lng,la,ln)})]}",[[x,y,ll(x,y)['latitude'],ll(x,y)['longitude']] for x,y in [(300,5400),(2600,5600),(5000,5400),(7500,5300),(9900,4400)]]);print('unit, errors m',[round(e,3) for e in E],ERR);b.close()
