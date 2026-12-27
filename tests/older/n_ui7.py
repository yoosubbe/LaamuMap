from playwright.sync_api import sync_playwright as SP
import os,sys
os.makedirs('/tmp/s3',exist_ok=True);U='http://localhost:8080/';E=[]
with SP() as p:
  b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
  def ctx(w,h,m,**k):
    c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2 if m else 1,has_touch=m,is_mobile=m,**k);g=c.new_page();g.set_default_timeout(9000);g.on('console',lambda x:E.append(x.text) if x.type=='error' else 0);g.on('pageerror',lambda e:E.append('PAGE '+str(e)));return c,g
  n=[0]
  def shot(g,t):g.wait_for_timeout(650);n[0]+=1;g.screenshot(path=f'/tmp/s3/{n[0]:02d} {t}.png')
  def login(g,u,pw):
    if g.locator('.cc').count()==0:g.click('[aria-label="Sign in"]')
    g.fill('[name=username]',u);g.fill('[name=password]',pw);g.click('.cc .btn[type=submit]');g.wait_for_selector('.bar .av:text-is("%s")'%u[0].upper());g.wait_for_timeout(500)
  def find(g,q):g.fill('.bar input',q);g.keyboard.press('Enter');g.wait_for_selector('#sheet h2, #pop h2');g.wait_for_timeout(1500)
  def mode(g,t):
    if not g.locator('#side.on').count():g.click('[aria-label=Menu]');g.wait_for_timeout(450)
    g.click(f'#side .nv[data-k]:has-text("{t}")');g.wait_for_timeout(700)
  # public
  c,g=ctx(390,844,True);g.goto(U);g.wait_for_selector('.chip');shot(g,'public');find(g,'autumn v');shot(g,'public house');print('public card:',g.inner_text('#pop').split('\n'));g.click('[aria-label=Menu]');shot(g,'public side');print('public side:',g.inner_text('#side').split('\n'));g.mouse.click(380,500);g.wait_for_timeout(400)
  g.click('.chip:has-text("Mosque")');g.wait_for_timeout(300);g.click('.chip:has-text("Mosque")');g.fill('.bar input','އޯޓަމް');g.wait_for_timeout(300);print('dv',g.locator('.res').count());g.fill('.bar input','au');shot(g,'search');g.keyboard.press('Escape')
  # signed in
  login(g,'admin01','admin-pass-1');shot(g,'home');find(g,'ihaa');shot(g,'house');print(g.inner_text('.qs').split('\n'));g.click('#pop .qa:has-text("Details")');g.wait_for_selector('#sheet h2');g.wait_for_timeout(700)
  g.click('#sheet .use, #sheet .card .it');g.wait_for_selector('.tb.h');shot(g,'meter history');g.click('#sheet [aria-label=Back]');g.wait_for_timeout(900)
  g.click('#sheet [aria-label=Close] >> nth=-1');mode(g,'Names');shot(g,'edit mode');find(g,'ihaa');shot(g,'edit form');g.fill('[name=en]','changed');g.click('.hd [aria-label=Close]');shot(g,'unsaved');g.click('.ask .btn:has-text("Leave")');g.wait_for_timeout(400)
  # join the football ground by tapping
  g.evaluate("import(document.scripts[0].src.replace('app.js','')+'map.js').then(m=>{m.stop();Object.assign(m.view,{x:2990,y:5335,k:.95});m.redraw()})");g.click('.chip:has-text("Select areas")');g.wait_for_timeout(300);g.touchscreen.tap(195,370);g.wait_for_timeout(600);print('sel',g.inner_text('#sheet h2'));shot(g,'select one');g.click('#sheet .seg button:has-text("Whole block")');g.wait_for_timeout(500);print('block',g.inner_text('#sheet h2'));shot(g,'whole block')
  g.click('.qa:has-text("Join")');g.fill('[name=en]','Football ground');g.fill('[name=dv]','ފުޓްބޯޅަ ދަނޑު');g.select_option('[name=c]',label='Sports or park');shot(g,'join');g.click('text=Make one place');g.wait_for_timeout(1800);shot(g,'joined');g.touchscreen.tap(195,470);g.wait_for_timeout(1500);print('tap joined',g.inner_text('#sheet h2'));shot(g,'joined edit');g.click('.hd [aria-label=Close]')
  for t in ['Settings','People','Categories','Address details','History','Map file','Import from Excel','Meter readings']:
    g.click('[aria-label=Menu]');g.wait_for_timeout(350);g.click(f'#side .nv:has-text("{t}")');g.wait_for_selector('#page h1');shot(g,t);
    if t=='People':g.click('.pp:has-text("editor01")');shot(g,'rights');g.locator('.sw:has-text("Edit names") input').uncheck();print('details off with edit?',g.locator('.sw:has-text("See house details") input').is_checked());g.locator('.sw:has-text("See house details") input').uncheck();g.locator('.sw:has-text("Edit names") input').check();print('dep on',g.locator('.sw:has-text("See house details") input').is_checked(),g.locator('.sw:has-text("See meters") input').is_checked());g.click('.bk');g.click('.ask .btn:has-text("Leave")');g.wait_for_timeout(300)
    if t=='Categories':g.click('.ct button:has-text("Government")');shot(g,'colour');g.click('.bk');g.wait_for_timeout(200)
    g.click('.bk');g.wait_for_timeout(250)
  mode(g,'Check');g.wait_for_timeout(500);shot(g,'check mode');g.click('#sheet .nx');g.wait_for_timeout(1700);shot(g,'check card');g.fill('.ck input','3612');g.click('.ck .btn[type=submit]');g.wait_for_timeout(900);print('after check',g.inner_text('#sheet h2'))
  c.close()
  # reader with location, then offline
  c,g=ctx(390,844,True,geolocation=dict(latitude=1.8312,longitude=73.5021,accuracy=8),permissions=['geolocation']);g.goto(U);g.wait_for_selector('.bar');login(g,'reader01','own-pass-99');print('reader modes',g.locator('#side .nv[data-k]').evaluate_all('e=>e.map(x=>x.innerText)'));mode(g,'Read');g.wait_for_timeout(700);shot(g,'read mode')
  def read(name,val,bad=False):
    find(g,name);shot(g,'read house') if not bad else 0;g.click('#sheet .btn:has-text("Enter reading")');g.wait_for_selector('.take');g.set_input_files('#sheet input[type=file]','/tmp/meter.jpg');g.wait_for_selector('.ph img');g.wait_for_timeout(500);g.fill('[name=value]',val);shot(g,'reading '+val)
  read('redbee','100',True);print('low:',g.inner_text('#sheet .btn[type=submit]'));g.fill('[name=value]','3622');g.wait_for_timeout(100);print('ok:',g.inner_text('#sheet .btn[type=submit]'));g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1300);print('after',g.inner_text('#sheet').split('\n'));shot(g,'after reading')
  g.wait_for_timeout(1500);c.set_offline(True);(g.locator('#sheet .btn:has-text("Enter reading")').count() and g.click('#sheet .btn:has-text("Enter reading")'));g.set_input_files('#sheet input[type=file]','/tmp/meter.jpg');g.wait_for_selector('.ph img');g.fill('[name=value]','252');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1500);shot(g,'offline saved');print('toast',g.inner_text('#toast'))
  g.reload();g.wait_for_selector('.bar');g.wait_for_timeout(1500);shot(g,'offline reopened');print('offline sheet',g.inner_text('#sheet').split('\n')[:6]);find(g,'iramaage');(g.locator('#sheet .btn:has-text("Enter reading")').count() and g.click('#sheet .btn:has-text("Enter reading")'));g.set_input_files('#sheet input[type=file]','/tmp/meter.jpg');g.wait_for_selector('.ph img');g.fill('[name=value]','3625');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(800);g.wait_for_timeout(700);g.click('#sheet .hd button');g.wait_for_timeout(500);g.click('#sheet .hd button');g.wait_for_timeout(500);g.click('.note.warn');shot(g,'waiting');print('waiting',g.inner_text('#page .sub'))
  c.set_offline(False);g.wait_for_timeout(5000);print('online again:',g.inner_text('#sheet').split('\n')[:5]);print('left',g.evaluate("import(document.scripts[0].src.replace('app.js','')+'read.js').then(m=>m.waiting().length)"));c.close()
  # computer
  c,g=ctx(1280,800,False);g.goto(U);g.wait_for_selector('.bar');login(g,'admin01','admin-pass-1');shot(g,'pc home');find(g,'ihaa');shot(g,'pc house');mode(g,'Read');shot(g,'pc read');g.click('#sheet .nx');g.wait_for_selector('#sheet .btn:has-text("Enter reading")');(g.locator('#sheet .btn:has-text("Enter reading")').count() and g.click('#sheet .btn:has-text("Enter reading")'));g.set_input_files('#sheet input[type=file]','/tmp/meter.jpg');g.wait_for_selector('.ph img');g.wait_for_timeout(500);shot(g,'pc reading');g.click('.hd [aria-label^=Back]');shot(g,'pc leave');g.click('.ask .btn:has-text("Leave")');g.wait_for_timeout(500);print('back at',g.inner_text('#sheet h2'),g.inner_text('#sheet .sub'));mode(g,'Meters');find(g,'redbee');g.click('.mt summary');g.click('text=Add a meter');shot(g,'pc edit');g.fill('.mt:last-child [name=mn]','E-777');g.click('#sheet .btn[type=submit]');g.wait_for_timeout(1200);print('saved',g.inner_text('#toast'));mode(g,'Explore');find(g,'redbee');print('meters',g.inner_text('#sheet').count('E-777'));mode(g,'Read');g.click('#side .nv:has-text("Settings")');shot(g,'pc settings');g.click('.bk');g.click('[aria-label="Hide the menu"]');shot(g,'pc no panel')
  g.mouse.move(640,400);g.mouse.wheel(0,-600);g.wait_for_timeout(700);g.click('[aria-label="Show the whole island"]');g.wait_for_timeout(1200);shot(g,'pc island');c.close()
  print('ERRORS',E)
