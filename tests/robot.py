# The robot check, Cloudflare Turnstile (after 2.32.0). On a new map after setup_fresh.py, started with FM_ROBOT=http://127.0.0.1:8099/ : this test then stands in for Cloudflare.
# The real box is not tried here. The app believes that it stands at map.example.com. SHOT=<folder> saves pictures.
import json,os,re,threading,uuid,requests
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';SHOT=os.environ.get('SHOT');bad=[];n=0;HOST='map.example.com';SITE='0x4AAAAAAA-site-test';SECRET='0x4AAAAAAA-secret-test';PW='own-pass-99'
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'WRONG',t,'' if c else str(x)[:400],flush=True)
  if not c:bad.append(t)
# Cloudflare: a token is pass|action|address|number and works once.
F=dict(mode='on',used=set(),asked=[])
class CF(BaseHTTPRequestHandler):
  def log_message(s,*a):pass
  def do_POST(s):
    b=json.loads(s.rfile.read(int(s.headers['Content-Length'])));F['asked'].append(b)
    if F['mode']=='down':s.send_response(500);s.end_headers();return
    p=b['response'].split('|');good=p[0]=='pass' and b['response'] not in F['used'];F['used'].add(b['response'])
    r=dict(success=False,**{'error-codes':['invalid-input-secret']}) if b['secret']!=SECRET else dict(success=True,action=p[1],hostname=p[2]) if good else dict(success=False,**{'error-codes':['timeout-or-duplicate']})
    o=json.dumps(r).encode();s.send_response(200);s.send_header('Content-Length',str(len(o)));s.end_headers();s.wfile.write(o)
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',8099),CF).serve_forever,daemon=True).start()
def S(ip=None,local=False):
  s=requests.Session();s.trust_env=False;s.headers['X-App']='1'
  if not local:s.headers.update({'Host':HOST,'X-Forwarded-Proto':'https','CF-Connecting-IP':ip or f'10.{uuid.uuid4().int%250}.{uuid.uuid4().int%250}.{uuid.uuid4().int%250}'})
  return s
tok=lambda a,h=HOST:f'pass|{a}|{h}|{uuid.uuid4()}'
def reg(s,t=None,u=None):return s.post(B+'register',json=dict(username=u or 'p'+uuid.uuid4().hex[:10],password=PW,terms=True,robot=t))
a=S(local=True);assert a.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).ok
R=lambda s=a,**k:s.put(B+'robot',json=k);get=lambda:a.get(B+'robot').json()
a.put(B+'internet',json=dict(mode='off'));R(on=False,site='',secret='');a.put(B+'access',json=dict(who='all',offer=True,approve=False));a.put(B+'corrections/settings',json={})
assert a.put(B+'options',json=dict(fix=dict(on=True,public=True))).status_code<500
ok('first it is off',not get()['on'] and a.get(B+'settings').json()['robot']=='Off')
ok('without a web address it cannot be tried',a.post(B+'robot/try',json=dict(robot=tok('try'))).status_code==400)
assert a.put(B+'internet',json=dict(mode='proxy',host=HOST)).ok
b=S();b.cookies.update(a.cookies);cookie={'Cookie':'; '.join(f'{k}={v}' for k,v in a.cookies.items())};b.headers.update(cookie)
ok('nobody else sees or changes it',all(x.status_code==401 for x in(S().get(B+'robot'),R(S(),on=False),S().post(B+'robot/try',json=dict(robot=tok('try'))))))
ok('wrong keys are refused',all(R(**k).status_code==400 for k in(dict(site='x',secret=SECRET),dict(site=SITE,secret='a b c d e f g h i'),dict(site=SITE),dict(site=SITE,secret=SITE),dict(site='"></script><script>',secret=SECRET))))
r=R(on=False,site=SITE,secret='0x4AAAAAAA-wrong-secret');ok('the keys are saved, and the secret key never comes back',r.ok and 'wrong-secret' not in r.text+a.get(B+'robot').text+a.get(B+'settings').text+a.get(B+'history').text and get()['hasSecret'],r.text)
ok('not on before a try',R(on=True).status_code==400 and not get()['on'])
ok('the try is only on the web address',a.post(B+'robot/try',json=dict(robot=tok('try'))).status_code==400)
r=b.post(B+'robot/try',json=dict(robot=tok('try')));ok('a wrong secret key is told',r.status_code==502 and 'secret key' in r.text and R(on=True).status_code==400,r.text)
assert R(on=False,site=SITE,secret=SECRET).ok
ok('a try for another address or action does not count',b.post(B+'robot/try',json=dict(robot=tok('try','else.example.com'))).status_code==400 and b.post(B+'robot/try',json=dict(robot=tok('login'))).status_code==400 and R(on=True).status_code==400)
ok('registering is free while it is off',reg(S()).ok)
r=b.post(B+'robot/try',json=dict(robot=tok('try')));ok('the right keys pass, then it goes on',r.ok and R(on=True).json()['on'],r.text)
ok('Settings says On',a.get(B+'settings').json()['robot']=='On');ok('the terms tell about it','The robot check' in S().get(B+'terms').json()['terms'])
ok('the page knows before a form is opened',S().get(B+'state').json().get('robot') is True and 'robot' not in S(local=True).get(B+'state').json())
# a free account
s=S();r=reg(s);ok('no account without the check',r.status_code==403 and r.json().get('robot')=='register',r.text)
t=tok('register');u='p'+uuid.uuid4().hex[:10];r=reg(s,t,u);ok('with it there is one',r.ok,r.text);ok('the answer works once',reg(S(),t).status_code==403)
ok('the address of the person goes along, and a number against doubles',F['asked'][-1]['remoteip'].startswith('10.') and len(F['asked'][-1]['idempotency_key'])==36)
ok('other actions and addresses are refused',reg(S(),tok('login')).status_code==403 and reg(S(),tok('register','evil.example')).status_code==403 and reg(S(),'x'*3000).status_code==403 and reg(S(),['a']).status_code==403)
ok('at the server itself nobody is asked',reg(S(local=True)).ok)
# signing in
# 409: the password was right, but there are too many devices.
def login(s,p,t=None,u=u,**k):return s.post(B+'login',json=dict(username=u,password=p,robot=t,**k))
in9=lambda r:r.ok or r.status_code==409
s=S();ok('a right password is never asked',login(S(),PW).ok);c=[login(s,'wrong-pass').status_code for _ in range(3)];r=login(s,PW);ok('after 3 wrong passwords it is',c==[401]*3 and r.status_code==403 and r.json().get('robot')=='login',(c,r.text))
ok('also from another place, but not at the server itself',login(S(),PW).status_code==403 and in9(login(S(local=True),PW)))
s=S();[login(s,'wrong-pass') for _ in range(3)];r=login(s,'wrong-pass',tok('login'));ok('with the check a wrong password stays wrong',r.status_code in(401,429),r.text)
s=S();[login(s,'wrong-pass',tok('login')) for _ in range(3)];r=login(s,PW,tok('login'));ok('the check and the right password open it',in9(r),r.text);ok('and then nobody is asked again',in9(login(S(),PW)))
s=S();[login(s,'wrong-pass',u=f'nobody{i}') for i in range(10)];r=login(s,PW);q=login(s,PW,tok('login'));ok('many wrong names from one place too',r.status_code==403 and q.status_code==409,(r.text,q.text));r=login(s,PW,out=q.json()['devices'][0]['id']);ok('choosing a device to sign out needs no second check',r.ok,r.text)
# corrections
m=S().get(B+'map').json();one=next(x['id'] for x in m['shapes'] if x.get('id'));fix=lambda s,t=None:s.post(B+'corrections',json=dict(kind='name',address=one,en='Invented '+uuid.uuid4().hex[:5],robot=t))
fixes=S().get(B+'state').json().get('fix')
if not fixes:print('   corrections are off here:',a.get(B+'options').json().keys())
r=fix(S());ok('a visitor is asked for a correction',r.status_code==403 and r.json().get('robot')=='fix',r.text);r=fix(S(),tok('fix'));ok('and it arrives',r.ok and r.json()['code'],r.text);r=fix(b);ok('not people who work with the app',r.ok,r.text)
# switches
R(on=True,where=dict(fix=False));ok('each one can be switched off',fix(S()).ok and reg(S()).status_code==403);R(on=True,where=dict(fix=True))
# Cloudflare has a problem
F['mode']='down';s=S();[login(s,'wrong-pass') for _ in range(3)];r=login(s,PW,'anything');ok('Cloudflare is away: signing in goes on',in9(r),r.text);r=reg(S(),tok('register'));ok('a new account waits',r.status_code==503,r.text);ok('Settings says so',get()['problem'] and a.get(B+'settings').json()['robot']=='Problem');F['mode']='on';ok('and it is well again by itself',reg(S(),tok('register')).ok and not get()['problem'])
# another address, other keys
a.put(B+'internet',json=dict(mode='proxy',host='new.example.com'));ok('another web address: off until it is tried there',not get()['on'] and get()['moved']==HOST);a.put(B+'internet',json=dict(mode='proxy',host=HOST));ok('back again: on',get()['on'])
R(on=True,site=SITE+'2',secret='');ok('other keys: not before a try',get()['site']==SITE and get()['on'])
x=S().get(B+'robot/box?a=register');csp=x.headers['Content-Security-Policy'];ok('the box has rules of its own',x.ok and SITE in x.text and SECRET not in x.text and 'https://challenges.cloudflare.com' in csp and "frame-ancestors 'self'" in csp);ok('the app keeps its rules','cloudflare' not in S().get(H+'/').headers['Content-Security-Policy'])
ok('no box where nothing is asked',S(local=True).get(B+'robot/box?a=register').status_code==404 and S().get(B+'robot/box?a=try').status_code in(401,404))
# the pages
STUB="window.turnstile={render(s,o){const d=document.querySelector(s);d.innerHTML='<div style=\"box-sizing:border-box;height:65px;border:1px solid #ddd;background:#fafafa;font:14px Arial;padding:22px 12px\">Test box</div>';const go=()=>fetch('https://challenges.cloudflare.com/mode').then(r=>r.text()).then(m=>m==='pass'?o.callback(`pass|${o.action}|%s|${Math.random()}`):o['error-callback'](m));setTimeout(go,500)}};ready();"%HOST
box=dict(m='pass');ACC=('Accept','Not now','Continue without it')
with sync_playwright() as p:
  br=p.chromium.launch(args=['--no-proxy-server'])
  def ctx(size,admin=False):
    c=br.new_context(viewport=dict(width=size[0],height=size[1]),is_mobile=size[0]<900,has_touch=size[0]<900,device_scale_factor=2 if SHOT else 1,service_workers='block');c.add_init_script("localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')");ip=f'10.9.{uuid.uuid4().int%250}.{uuid.uuid4().int%250}';jar=requests.Session();jar.trust_env=False
    if admin:jar.headers.update(cookie)
    def pas(r):
      q=r.request;h={k:v for k,v in q.headers.items() if k not in('host','accept-encoding','cookie')};h.update({'Host':HOST,'X-Forwarded-Proto':'https','CF-Connecting-IP':ip})
      x=jar.request(q.method,H+q.url.split(HOST,1)[1],headers=h,data=q.post_data_buffer,allow_redirects=False)
      for ck in x.headers.get('Set-Cookie','').split(', fm='):
        k=re.search(r'(?:^|fm=)([\w-]{20,})',ck)
        if k and 'fm=' in x.headers['Set-Cookie']:jar.headers['Cookie']='fm='+k[1]
      r.fulfill(status=x.status_code,headers={k:v for k,v in x.headers.items() if k.lower() not in('content-encoding','content-length','transfer-encoding','set-cookie')},body=x.content)
    c.route(f'https://{HOST}/**',pas);c.route('https://challenges.cloudflare.com/**',lambda r:r.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'text/javascript'},body=STUB if 'api.js' in r.request.url else box['m']))
    g=c.new_page();g.err=[];g.set_default_timeout(6000);g.on('pageerror',lambda e:g.err.append(str(e)));g.on('console',lambda m:g.err.append(m.text) if 'Content Security' in m.text else None);g.cf=[];g.on('request',lambda q:g.cf.append(q.url) if 'cloudflare' in q.url else None)
    g.goto(f'https://{HOST}/');g.wait_for_selector('#side button,#dock button',timeout=20000,state='attached');g.wait_for_timeout(1500)
    for x in ACC:
      if g.get_by_text(x,exact=True).count():g.get_by_text(x,exact=True).first.click();g.wait_for_timeout(300)
    return c,g
  call=lambda g,f,fn,*w:g.evaluate("async([f,n])=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await (await import(`/v/${B}/${f}`))[n](()=>{})}",[f,fn])
  pic=lambda g,k:SHOT and g.screenshot(path=f'{SHOT}/{k}.png')
  for size in((390,844),(1280,860)):
    w='phone: ' if size[0]<900 else 'computer: ';k=w[:-2]
    c,g=ctx(size);ok(w+'nothing of Cloudflare is loaded with the map',not g.cf,g.cf);call(g,'join.js','registerPage');name='q'+uuid.uuid4().hex[:8];g.locator('#cover input[name=username]').fill(name);g.locator('#cover input[name=password]').fill(PW);g.locator('#cover input[name=terms]').check();g.wait_for_timeout(1500)
    ok(w+'the box stands in the form',g.frame_locator('#cover iframe').get_by_text('Test box').is_visible());g.locator('.rb9').scroll_into_view_if_needed();pic(g,k+'-join');g.get_by_role('button',name='Make my account').click();g.wait_for_timeout(2500);ok(w+'the account is made without another question',S(local=True).post(B+'register/name',json=dict(username=name)).json().get('taken') is True and not g.locator('.ask').count(),g.locator('#cover').inner_text()[:200])
    ok(w+'no errors',not g.err,g.err);c.close()
    # three wrong passwords, then the small window
    s=S();[login(s,'wrong-pass',u=name) for _ in range(3)];c,g=ctx(size);call(g,'join.js','registerPage');g.locator('#cover').get_by_role('button',name='Sign in').click();g.wait_for_timeout(400)
    def enter():g.locator('#cover input[name=username]').fill(name);g.locator('#cover input[name=password]').fill(PW);g.locator('#cover button[type=submit]').click()
    box['m']='300030';enter();g.wait_for_timeout(1800);ok(w+'a box that fails says so',g.locator('.ask').is_visible() and 'did not work' in g.locator('.ask').inner_text() and g.get_by_role('button',name='Try again').is_visible());pic(g,k+'-fail')
    g.get_by_role('button',name='Cancel').click();g.wait_for_timeout(500);ok(w+'Cancel goes back to the form','not finished' in g.locator('#cover').inner_text() and not g.locator('.ask').count())
    box['m']='pass';enter();g.wait_for_selector('.ask');g.wait_for_timeout(350);pic(g,k+'-window');g.wait_for_timeout(2500);ok(w+'then it goes on by itself',not g.locator('.ask').count() and not g.locator('#cover form').count() and not g.err,(g.err,g.locator('#cover').inner_text()[:200]));c.close()
    # Settings
    R(on=False,site='',secret='');c,g=ctx(size,True);call(g,'settings.js','settings');g.wait_for_timeout(700);it=g.locator('#page .it').filter(has_text='Robot check');ok(w+'the line in Settings','Off' in it.inner_text());it.scroll_into_view_if_needed();pic(g,k+'-list');it.click();g.wait_for_selector('#page input[name=site]');g.wait_for_timeout(300);pic(g,k+'-off')
    g.locator('#page .sw').filter(has_text='Stops programs').click();g.locator('#page input[name=site]').fill(SITE);g.locator('#page input[name=secret]').fill(SECRET);box['m']='110200';g.get_by_role('button',name='Save',exact=True).click();g.wait_for_timeout(1800);ok(w+'an address that is missing at Cloudflare is told','missing in the widget' in g.locator('#page').inner_text() and not get()['on'],g.locator('#page').inner_text()[:300]);pic(g,k+'-missing')
    box['m']='pass';g.get_by_role('button',name='Try again').click();g.wait_for_timeout(2200);ok(w+'a good try switches it on',get()['on'] and 'On' in g.locator('#page .rw').first.inner_text(),g.locator('#page').inner_text()[:300]);pic(g,k+'-on')
    g.locator('#page .sw').filter(has_text='Corrections').click();g.get_by_role('button',name='Save',exact=True).click();g.wait_for_timeout(800);ok(w+'the switches are kept',get()['on'] and get()['where']==dict(register=True,login=True,fix=False));R(on=True,where=dict(fix=True))
    ok(w+'no errors in Settings',not g.err,g.err);c.close()
  br.close()
a.put(B+'internet',json=dict(mode='off'));print(f'{n-len(bad)} of {n}');raise SystemExit(bool(bad))
