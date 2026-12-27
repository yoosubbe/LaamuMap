import sys,re;sys.path.insert(0,'/home/claude/win')
from n_turn import *
s.put(A+'options',json=dict(fix=dict(on=True,public=True),search=False));m=s.get(A+'map').json();nm={x['en']:x for x in m['shapes'] if x['en']};cat={c['name']:c['id'] for c in m['categories']}
def goto(g,n,k=1.9,dy=0):ev(g,'map.js',f"const u=m.M.units.find(x=>x.en===a);m.stop();Object.assign(m.view,{{x:u.cx,y:u.cy+{dy},k:{k}}});m.redraw()",n);g.wait_for_timeout(400)
def tap(g,n):
  x,y=ev(g,'map.js',"const u=m.M.units.find(x=>x.en===a);return m.toScreen(u.cx,u.cy)",n);g.touchscreen.tap(x,y);g.wait_for_timeout(1100)
tx=lambda g,q:g.inner_text(q).replace('\n','|')
def step(n,f):
  try:f()
  except Exception as e:print('STEP FAILED',n,str(e)[:300]);raise
if __name__=='__main__':
 with SP() as p:
  g,c,b=start(p,user=None);c.set_geolocation(ll(1975,5147));g.reload();g.wait_for_timeout(2200);g.evaluate("localStorage.removeItem('asked')")
  goto(g,'Newmoon',dy=-60);tap(g,'Newmoon');g.click('#pop .cor');g.wait_for_timeout(500);shot(g,'n1');print(tx(g,'#pop'))
  g.click('#pop .cor9 button:has-text("place is wrong")');g.wait_for_timeout(1200);shot(g,'n2');print('pin1',tx(g,'#rqb'))
  # move the map so the pin is on Bimha
  for _ in range(3):
    q=ev(g,'map.js',"const u=m.M.units.find(x=>x.en===a),r=document.getElementById('rqp').getBoundingClientRect(),[x,y]=m.toScreen(u.cx,u.cy);return [r.left-x,r.top-y]",'Bimha');dx,dy=[max(-150,min(150,v)) for v in q]
    if math.hypot(dx,dy)<4:break
    g.mouse.move(200,250);g.mouse.down();
    for i in range(1,9):g.mouse.move(200+dx*i/8,250+dy*i/8);g.wait_for_timeout(16)
    g.wait_for_timeout(130);g.mouse.up();g.wait_for_timeout(500)
  g.set_input_files('#rqb input[type=file]','/tmp/mt1.jpg');g.wait_for_timeout(700);print('pin2',tx(g,'#rqb'));shot(g,'n3');g.click('#rqb .btn:has-text("Send")');g.wait_for_selector('#rqb .no9');g.wait_for_timeout(300);print(tx(g,'#rqb'));shot(g,'n4');g.click('#rqb .btn');g.wait_for_timeout(500);print('left',g.locator('#rqb').count(),g.evaluate('document.body.className'))
  # the door, with the phone's place
  goto(g,'Binaa',dy=-60);tap(g,'Binaa');g.click('#pop .cor');g.click('#pop .cor9 button:has-text("Mark the door")');g.wait_for_timeout(1300);bi=nm['Binaa'];X=max(q[0] for q in bi['p']);Y=sum(q[1] for q in bi['p'])/len(bi['p'])+9;c.set_geolocation(ll(X-1,Y));g.wait_for_timeout(1500);g.click('#rqb .btn:has-text("I am at the door")');g.wait_for_timeout(1600);shot(g,'n5');g.click('#rqb .btn:has-text("Send")');g.wait_for_selector('#rqb .no9');g.click('#rqb .btn')
  # my requests and a closed road
  menu(g,'My requests');g.wait_for_timeout(700);print(tx(g,'#page'));shot(g,'n6');g.click('#page .btn:has-text("A road is closed")');g.wait_for_timeout(1500);r=ev(g,'map.js',"const x=m.M.units.find(x=>x.en==='Rihi'),y=m.M.units.find(x=>x.en==='Binaa');return [(x.x0+y.x1)/2,(x.cy+y.cy)/2]");c.set_geolocation(ll(*r));g.wait_for_timeout(1500);g.click('#rqb .btn:has-text("I am on this road")');g.wait_for_timeout(1300);g.click('#rqb .c9 button:has-text("Road work")');g.click('#rqb .c9 button:has-text("1 week")');g.wait_for_timeout(300);shot(g,'n7');g.click('#rqb .btn:has-text("Send")');g.wait_for_selector('#rqb .no9');g.click('#rqb .btn')
  # an area without a name
  un=ev(g,'map.js',"const u=m.M.units.filter(u=>u.h&&!u.en&&!u.dv&&!u.place).sort((a,b)=>Math.hypot(a.cx-1975,a.cy-5170)-Math.hypot(b.cx-1975,b.cy-5170))[3];m.stop();Object.assign(m.view,{x:u.cx,y:u.cy-60,k:1.9});m.redraw();return [u.id,...m.toScreen(u.cx,u.cy)]");g.wait_for_timeout(300);g.touchscreen.tap(un[1],un[2]);g.wait_for_timeout(900);print(tx(g,'#pop'));g.click('#pop .cor');g.wait_for_timeout(500);g.fill('#pop [name=en]','Test Villa');shot(g,'n8');g.click('#pop .btn');g.wait_for_selector('#pop .no9');shot(g,'n9');b.close()
  # the editor
  g,c,b=start(p,'editor01','own-pass-99');c.set_geolocation(ll(1975,5147));menu(g,'Requests');g.wait_for_timeout(900);print(tx(g,'#page'));shot(g,'e1');g.click('text=See both on the map');g.wait_for_timeout(1500);shot(g,'e2');g.click('text=Back to the request');g.wait_for_timeout(900)
  for i in range(4):
    if i==0:g.locator('#page .rph button').first.click();g.wait_for_timeout(300)
    g.locator('#page .btn:has-text("Approve")').first.click();g.wait_for_timeout(1500)
  print('left',tx(g,'#page')[:80]);x=s.get(A+'map').json();print('moved',[q['en'] for q in x['shapes'] if q['id'] in(nm['Newmoon']['id'],nm['Bimha']['id'])],x['closed'],[q.get('d') for q in x['shapes'] if q['id']==nm['Binaa']['id']]);b.close()
  print(ERR)
