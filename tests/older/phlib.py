ERR=[]
def start(p,user='admin01',pw='admin-pass-1',w=390,h=760,mobile=True,path='',size=None,fake=True):
  b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2 if mobile else 1,is_mobile=mobile,has_touch=mobile,service_workers='block',permissions=['geolocation'],geolocation=dict(latitude=1.8343,longitude=73.5028,accuracy=8));g=c.new_page();g.set_default_timeout(9000)
  g.on('pageerror',lambda e:(ERR.append(str(e)),print('ERR',e)));g.on('console',lambda m:m.type=='error' and 'accounts.google' not in m.text and print('CON',m.text[:300]))
  c.route('**/maps.googleapis.com/**',lambda r:r.fulfill(content_type='text/javascript',body=open('/home/claude/win/fakeg.js').read()) if fake else r.abort())
  g.goto('http://localhost:8080/'+path);g.wait_for_timeout(700)
  if user:
    if g.locator('.cc').count()==0:g.click('[aria-label="Sign in"]')
    g.fill('[name=username]',user);g.fill('[name=password]',pw);g.click('.cc .btn[type=submit]');g.wait_for_selector('#side .me b',state='attached');g.wait_for_timeout(1200)
  return g,c,b
def shot(g,n):g.screenshot(path=f'/tmp/s4/{n}.png')
def find(g,q):
  g.fill('.bar input',q);g.wait_for_timeout(250);g.keyboard.press('Enter');g.wait_for_timeout(1500)
def menu(g,t):
  for _ in range(4):
    if g.locator('#page .bk').count():back(g)
  g.click('[aria-label=Menu]');g.wait_for_timeout(400);g.locator('#side .nv').filter(has=g.get_by_text(t,exact=True)).first.click();g.wait_for_timeout(900)
def back(g):g.locator('#page .bk').first.click();g.wait_for_timeout(500)
