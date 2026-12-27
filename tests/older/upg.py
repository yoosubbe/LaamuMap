import subprocess,time,requests
from playwright.sync_api import sync_playwright as SP
U='http://localhost:8080/';E=[]
s=requests.Session();s.headers['X-App']='1'
with SP() as p:
  c=p.chromium.launch_persistent_context('/tmp/prof',executable_path='/usr/bin/google-chrome',args=['--no-sandbox'],viewport=dict(width=390,height=760));g=c.new_page();g.on('pageerror',lambda e:E.append(str(e)))
  I="[...document.scripts].map(s=>s.src).join()+' caches '"
  see=lambda t:print(t,g.evaluate(I),g.evaluate("caches.keys()"),'chips',g.locator('.chip').count(),'zm' if g.locator('#locb').count() else '',E)
  g.goto(U);g.wait_for_timeout(3000);g.reload();g.wait_for_timeout(2500);see('1.5:')
  if g.locator('#ovl').count():print('ovl')
  # leave the page open and update the server
  s.post(U+'api/login',json=dict(username='admin01',password='admin-pass-1'));print(s.post(U+'api/update',headers={'X-Password':'admin-pass-1'},data=open('/tmp/u190.zip','rb').read()).text)
  for _ in range(40):
    time.sleep(1)
    try:
      if s.get(U+'api/state',timeout=2).json().get('version')=='1.9.0':break
    except Exception:pass
  E.clear();g.reload();g.wait_for_timeout(6000);see('first open after update:');g.reload();g.wait_for_timeout(3000);see('second:')
  # slow internet: files must still fit together
  g.route('**/*',lambda r:(time.sleep(0),r.continue_()));c.set_offline(True);g.reload();g.wait_for_timeout(2500);print('offline page',g.evaluate(I),g.inner_text('body')[:60].replace('\n',' '),E);c.set_offline(False)
  # a newer version while the page is open
  g.unroute('**/*');g.reload();g.wait_for_timeout(2500);g.route('**/api/address/**',lambda r:r.fulfill(status=200,headers={'x-build':'zzz','content-type':'application/json'},body='{}'));g.route('**/api/map',lambda r:r.continue_())
  g.evaluate("import(document.scripts[0].src.replace('app.js','ui.js')).then(m=>m.api('GET','address/p1'))");g.wait_for_timeout(500);print('bar:',g.locator('#newv').inner_text());g.screenshot(path='/tmp/s4/v1.png');c.close()
