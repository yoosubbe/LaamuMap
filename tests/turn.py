# The location button: one tap follows and turns, the next one stops. With a pretend walk, on a filled test map (setup_fresh.py). Everything is invented.
import os
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';bad=0
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else x)
FIND="const f=n=>import(performance.getEntriesByType('resource').map(e=>e.name).find(x=>x.includes('/'+n)));const map=await f('map.js'),geo=await f('geo.js'),{G}=await f('layers.js'),{M}=map;"
SPOT="async()=>{"+FIND+"const c=[M.units[0].cx,M.units[0].cy],m=5e-6,p=(x,y)=>[x,y,...geo.llToWorld(1.83-(y-c[1])*m,73.4+(x-c[0])*m)];G.place=geo.fit([p(...c),p(c[0]+500,c[1]),p(c[0],c[1]+500)]);const u=M.units[40];return geo.toLl(G.place,u.cx,u.cy)}"
SEE="async()=>{"+FIND+"const e=document.getElementById('locb'),t=document.getElementById('toast');return{a:map.angle()*180/Math.PI,on:map.leading(),l:e.getAttribute('aria-label'),t:document.body.innerText,d:M.me?map.toScreen(M.me.x,M.me.y):null}}"
# An iPhone: it asks, only right after a tap, and gives its own compass number.
IPHONE="""delete window.ondeviceorientationabsolute;window.asked=[];DeviceOrientationEvent.requestPermission=async()=>{window.asked.push(navigator.userActivation.isActive);if(!navigator.userActivation.isActive)throw Error('no tap');return '%s'};"""
def way(b,kind,deg=270):
  c=b.new_context(viewport=dict(width=390,height=760),has_touch=True,is_mobile=True,service_workers='block',permissions=['geolocation'],geolocation=dict(latitude=1.83,longitude=73.4,accuracy=5))
  if kind in('granted','denied'): c.add_init_script(IPHONE%kind)
  assert c.request.post(U+'api/login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'}).ok
  g=c.new_page();g.on('pageerror',lambda e:ok(f'{kind}: no error',False,str(e)));g.goto(U);g.wait_for_timeout(2200);P=g.evaluate(SPOT)
  if kind!='none': g.evaluate("""([ios,d])=>{window.deg=d;setInterval(()=>{const e=new Event(ios?'deviceorientation':'deviceorientationabsolute');for(const[k,v]of Object.entries(ios?{webkitCompassHeading:window.deg,webkitCompassAccuracy:5}:{alpha:360-window.deg,beta:30,gamma:0,absolute:true}))Object.defineProperty(e,k,{value:v});dispatchEvent(e)},50)}""",[kind in('granted','denied'),deg])
  c.set_geolocation(dict(latitude=P['lat'],longitude=P['lng'],accuracy=5));g.wait_for_timeout(1500);return c,g,P
def near(a,b): return abs((a-b+180)%360-180)<3
with sync_playwright() as p:
  b=p.chromium.launch()
  c,g,P=way(b,'android');tap=lambda w=2500:(g.locator('#locb').click(),g.wait_for_timeout(w));see=lambda:g.evaluate(SEE)
  ok('before: straight',near(see()['a'],0) and not see()['on']);tap(3000);s=see();ok('one tap follows and turns',s['on'] and near(s['a'],90) and s['l']=='Stop following me',s['a']);ok('says so','The map turns with you' in s['t'])
  g.evaluate("()=>{window.deg=180}");g.wait_for_timeout(2500);s=see();ok('turns when the phone turns',near(s['a'],180),s['a']);x=s['d']
  c.set_geolocation(dict(latitude=P['lat']-1e-4,longitude=P['lng'],accuracy=5));g.wait_for_timeout(3500);s=see();ok('comes along while walking',abs(s['d'][0]-x[0])<6 and abs(s['d'][1]-x[1])<6,s['d'])
  tap(1200);s=see();ok('the next tap stops and makes it straight',not s['on'] and near(s['a'],0) and s['l']=='Follow me',s['a'])
  tap(3000);g.mouse.move(200,400);g.mouse.down();g.mouse.move(260,470,steps=6);g.mouse.up();g.wait_for_timeout(400);s=see();ok('moving the map by hand stops it',not s['on'] and s['l']=='Follow me',s['l']);tap(2500);ok('and one tap brings it back',see()['l']=='Stop following me');c.close()
  c,g,P=way(b,'none');tap(2600);s=see();ok('no compass: only follows',s['on'] and near(s['a'],0) and 'The map follows you' in s['t'],s['l']);tap(800);ok('no compass: next tap stops',not see()['on']);c.close()
  c,g,P=way(b,'granted');tap(2600);s=see();ok('iPhone: one tap asks and turns',near(s['a'],90) and g.evaluate('()=>window.asked[0]===true'),(s['a'],g.evaluate('()=>window.asked')));c.close()
  c,g,P=way(b,'denied');tap(1500);s=see();ok('iPhone said no: follows, and says how to change it',s['on'] and near(s['a'],0) and 'choose "Allow"' in s['t']);c.close();b.close()
print('ALL OK' if not bad else f'{bad} BAD');raise SystemExit(bad>0)
