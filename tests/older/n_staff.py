import sys;sys.path.insert(0,'/home/claude/win')
from n_new import *
import datetime
with SP() as p:
  uid=lambda n:[x for x in s.get(A+'users').json() if x['username']==n][0]['id']
  for q in('Newmoon','Binaa','Autumn'):s.put(A+f"address/{nm[q]['id']}/meters",json=dict(meters=[]))
  s.put(A+f"users/{uid('reader01')}",json=dict(rights=['meters','read','addmeters']));s.put(A+f"users/{uid('viewer01')}",json=dict(rights=['addmeters']));s.put(A+f"users/{uid('basic01')}",json=dict(rights=['edit']))
  # only names
  g,c,b=start(p,'basic01','own-pass-99');g.click('[aria-label=Menu]');g.wait_for_timeout(400);print('names only:',tx(g,'#side')[:160]);g.locator('#side .nv').filter(has=g.get_by_text('Names',exact=True)).click();g.wait_for_timeout(900);goto(g,'Binaa',dy=80);tap(g,'Binaa');g.wait_for_timeout(700);shot(g,'s1');print(tx(g,'#sheet'));g.click('#sheet .hd .rb');g.wait_for_timeout(500);b.close()
  # only meters
  g,c,b=start(p,'viewer01','own-pass-99');g.click('[aria-label=Menu]');g.wait_for_timeout(400);print('meters only:',tx(g,'#side')[:160]);g.locator('#side .nv').filter(has=g.get_by_text('Meters',exact=True)).click();g.wait_for_timeout(1200);goto(g,'Newmoon',dy=80);tap(g,'Newmoon');g.wait_for_timeout(700);g.fill('#sheet [name=mn]','E-900');g.fill('#sheet [name=ml]','Ground floor');shot(g,'s2');g.click('#sheet .btn:has-text("Add a meter")');g.wait_for_timeout(300);g.locator('#sheet [name=mn]').nth(1).fill('E-901');g.locator('#sheet [name=ml]').nth(1).fill('First floor');g.click('#sheet .btn:has-text("Save meters")');g.wait_for_timeout(1500);shot(g,'s3');b.close();M=[(q['id'],q['number'],q['fee']) for q in s.get(A+'address/'+nm['Newmoon']['id']).json()['meters']];print(M)
  # history for amounts
  g,c,b=start(p,'reader01','own-pass-99');c.set_geolocation(ll(1975,5147));print('reader:',end=' ');g.click('[aria-label=Menu]');g.wait_for_timeout(400);print(tx(g,'#side')[:220]);g.locator('#side .nv').filter(has=g.get_by_text('Read',exact=True)).click();g.wait_for_timeout(2500);print('follows by itself',ev(g,'map.js','return m.leading()'))
  goto(g,'Binaa',dy=80);tap(g,'Binaa');g.wait_for_timeout(500);print(tx(g,'#sheet'));g.click('#sheet .btn:has-text("Add a meter")');g.wait_for_timeout(400);g.fill('#sheet [name=mn]','B-77');shot(g,'s4');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1500);print(tx(g,'#sheet'));g.click('#sheet .hd .rb');g.wait_for_timeout(400)
  def read(house,vals,prev):
    goto(g,house,dy=80);tap(g,house);g.wait_for_timeout(400)
    for i,(v,w) in enumerate(zip(vals,prev)):
      if i==0:g.click('#sheet .btn:has-text("Enter reading")')
      g.wait_for_timeout(500);shot(g,'dbg');print('  at',tx(g,'#sheet')[:90]);g.set_input_files('#sheet input[type=file]','/tmp/mt1.jpg');g.wait_for_timeout(700);g.fill('#sheet [name=pv]',w);g.fill('#sheet [name=value]',v);g.wait_for_timeout(200);g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1800)
  read('Newmoon',['4612.7','2031.5'],['4298.3','1880'])
  # someone approves the earlier numbers
  for q in s.get(A+'checks').json():
    if q['late']:s.put(A+'readings/'+q['id'],json=dict(value=str(q['value'])))
  g.reload();g.wait_for_timeout(3000);g.click('.seg.ml button:has-text("List")');g.wait_for_timeout(700);print(tx(g,'#page')[:160]);g.click('#page .btn:has-text("my own list")');g.wait_for_timeout(500);shot(g,'s5');g.click('text=Choose on the map');g.wait_for_timeout(1500)
  goto(g,'Newmoon',dy=80);tap(g,'Newmoon');tap(g,'Binaa');tap(g,'Autumn');g.wait_for_timeout(500);print('toast',g.inner_text('#toast'));print(tx(g,'#sheet'));shot(g,'s6');g.click('#sheet .btn');g.wait_for_timeout(1800);print(tx(g,'#page')[:300]);g.click('#page [role=tab]:has-text("Done")');g.wait_for_timeout(500);shot(g,'s7');print(tx(g,'#page')[-200:]);g.locator('#page .card .it').first.click();g.wait_for_timeout(1800);print(tx(g,'#sheet'));shot(g,'s8')
  g.locator('#sheet .edb').first.click();g.wait_for_timeout(500);g.fill('#sheet [name=value]','4512.7');g.wait_for_timeout(200);shot(g,'s9');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(2000);print(tx(g,'#sheet'));shot(g,'s10')
  # without internet: a waiting reading can be fixed too
  g.click('#sheet .hd .rb');g.wait_for_timeout(300);c.set_offline(True);read('Binaa',['144'],['0']);g.wait_for_timeout(500);goto(g,'Binaa',dy=80);tap(g,'Binaa');print('offline',tx(g,'#sheet'));g.locator('#sheet .edb').first.click();g.wait_for_timeout(400);g.fill('#sheet [name=value]','150');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1200);print('offline fixed',tx(g,'#sheet')[:160]);c.set_offline(False);g.wait_for_timeout(4000);b.close();print('server has',[q['v'] for q in s.get(A+'month').json()['meters'] if q['no']=='B-77'])
  # assigner on the map
  g,c,b=start(p);menu(g,'Reading lists');shot(g,'s11');print(tx(g,'#page')[:300]);g.click('#page .as:has-text("reader01")');g.wait_for_timeout(700);g.click('text=Choose on the map');g.wait_for_timeout(1500);goto(g,'Newmoon',dy=80);tap(g,'Newmoon');g.click('#sheet .btn');g.wait_for_timeout(1500);print(tx(g,'#page')[:200])
  # shop
  s.put(A+'address/'+nm['Autumn']['id'],json=dict(en='Autumn',dv='',c=cat['Shop or business'],details=[]));g.reload();g.wait_for_timeout(2500);g.evaluate("async()=>{const u0=document.scripts[0].src.replace('app.js','');const {G}=await import(u0+'layers.js');await G.app.mode('edit')}");g.wait_for_timeout(900);goto(g,'Autumn',dy=80);tap(g,'Autumn');g.wait_for_timeout(600);g.click('#sheet .btn:has-text("Opening hours")');g.wait_for_timeout(400);g.select_option('#sheet [name=w]','times');g.fill('#sheet [name=w1]','08:00');g.fill('#sheet [name=w2]','22:00');g.select_option('#sheet [name=f]','times');g.fill('#sheet [name=f1]','14:00');g.fill('#sheet [name=f2]','22:00');g.fill('#sheet [name=phone]','700 1234');shot(g,'s12');g.locator('#sheet [name=public]').evaluate('e=>e.click()');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1500);goto(g,'Binaa',dy=80);tap(g,'Binaa');g.wait_for_timeout(500);shot(g,'s13');b.close()
  g,c,b=start(p,user=None);c.set_geolocation(ll(1975,5147));g.reload();g.wait_for_timeout(2400);goto(g,'Autumn',dy=-70);tap(g,'Autumn');g.wait_for_timeout(700);print(tx(g,'#pop'));shot(g,'s14')
  # around the closed road, and following
  g.click('#pop .hd .rb');c.set_geolocation(ll(2062,5242));g.wait_for_timeout(1500);find(g,'Rihi');g.wait_for_timeout(500);g.click('#pop .qa:has-text("Show direction")');g.wait_for_selector('#wcd:has-text("walk")');g.wait_for_timeout(1300);print(tx(g,'#wcd'));shot(g,'s15');g.click('#wcd [aria-label=Close]');g.wait_for_timeout(600)
  sg=ev(g,'map.js',"const c=(await import(document.scripts[0].src.replace('app.js','')+'layers.js')).G.closed[0];m.stop();Object.assign(m.view,{x:c.x,y:c.y,k:1.6});m.redraw();return m.toScreen(c.x,c.y)");g.wait_for_timeout(400);g.touchscreen.tap(*sg);g.wait_for_timeout(700);print(tx(g,'#sheet'));shot(g,'s16');g.click('#sheet .hd .rb');g.wait_for_timeout(400)
  g.click('#locb');g.wait_for_timeout(1200);print('follow',ev(g,'map.js','return [m.leading(),m.toScreen(m.M.me.x,m.M.me.y)]'),g.inner_text('#toast'));
  for i in range(1,7):c.set_geolocation(ll(2062+i*20,5242));g.wait_for_timeout(500)
  g.wait_for_timeout(1200);print('walked 120 units, dot at',ev(g,'map.js','return m.toScreen(m.M.me.x,m.M.me.y)'),ang(g)[0]);v0=ev(g,'map.js','return m.view.x');c.set_geolocation(ll(2182+6,5244));g.wait_for_timeout(1200);print('small jump moves the map by',round(ev(g,'map.js','return m.view.x')-v0,2));head(g,90);g.click('#locb');g.wait_for_timeout(300);head(g,90);g.wait_for_timeout(1200);print('turned',ang(g)[0],g.inner_text('#toast'));g.click('#locb');g.wait_for_timeout(1000);print('stopped',ev(g,'map.js','return m.leading()'),ang(g)[0]);b.close();print(ERR)
