# The bar on top of a computer (2.27.0) and the column of buttons at the left (after 2.29.2). On a map after setup_fresh.py. SHOT=<folder> keeps pictures. Everything is invented.
import os,sys,requests
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080');SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'BAD',t,'' if c else str(x)[:400]);c or bad.append(t)
A=('admin01','admin-pass-1');a=requests.Session();a.headers['X-App']='1';a.post(U+'/api/login',json=dict(username=A[0],password=A[1]))
pub=a.get(U+'/api/state').json()['public'];a.put(U+'/api/public',json=dict(on=True))
IMP="const V=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${V}/${f}.js`);"
# every part of the bar inside it and beside the others, and the search inside its own place
FIT="""()=>{const s=document.querySelector('#side').getBoundingClientRect(),L=[...document.querySelectorAll('#side button')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden'),d=document.querySelector('#dock .find1');if(d?.offsetWidth)L.push(d);
const R=L.map(e=>e.getBoundingClientRect()),o=[];R.forEach((r,i)=>{if(r.left<s.left||r.right>s.right+1||r.top<s.top-1||r.bottom>s.bottom+1)o.push('out '+(L[i].innerText||L[i].ariaLabel||'search'));for(let j=0;j<i;j++){const q=R[j];if(r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-1&&q.top<r.bottom-1)o.push((L[i].innerText||'search')+' over '+(L[j].innerText||L[j].ariaLabel))}});if(s.left<0||s.right>innerWidth)o.push('bar');if(d&&d.offsetWidth<100)o.push('search too small '+d.offsetWidth);return o}"""
CLEAR="q=>{const h=document.querySelector('#hub')?.getBoundingClientRect(),e=document.querySelector(q);if(!h||!e||!e.offsetWidth)return null;const r=e.getBoundingClientRect();return r.left>=h.right||r.top>=h.bottom}"
IN="""q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect(),b=document.querySelector('#side').getBoundingClientRect();return r.top>=b.bottom&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}"""
NV="()=>[...document.querySelectorAll('#hub .nv')].map(e=>({t:e.querySelector('span:not(.ic)').firstChild.textContent,over:e.querySelector('span:not(.ic)').scrollWidth>e.clientWidth+1}))"
with sync_playwright() as p:
  b=p.chromium.launch();E=[]
  def look(who,w=1440,h=860,**k):
    c=b.new_context(viewport=dict(width=w,height=h),service_workers='block');c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9));localStorage.setItem('loc','no');localStorage.setItem('locAsked','1');"+''.join(f"localStorage.getItem('{q}')??localStorage.setItem('{q}','{v}');" for q,v in k.items()))
    if who:c.request.post(U+'/api/login',data=dict(username=who[0],password=who[1]),headers={'X-App':'1'})
    g=c.new_page();g.set_default_timeout(7000);g.on('pageerror',lambda e:E.append(str(e)));g.goto(U);g.wait_for_selector('#dock input');g.wait_for_timeout(1300);x=g.get_by_text('Not now',exact=True);x.count() and x.first.click();return g
  snap=lambda g,t:SHOT and g.screenshot(path=f'{SHOT}/{t}.png')
  g=look(A);T=g.evaluate("async()=>{"+IMP+"const {app,mods}=await I('mods'),{inMenu}=await I('menu'),o=app.ownMenu();return [...o.map.slice(1).map(([,x])=>x.name),...mods.flatMap(m=>m.name?inMenu(m).map(([x])=>x.name):[]),...o.app.map(([,x])=>x.name)]}")
  tabs=lambda g:g.locator('#side .rl[data-g]')
  def all9(g):
    O=[]
    for i in range(tabs(g).count()):tabs(g).nth(i).click();g.wait_for_timeout(200);O+=g.evaluate(NV) if g.locator('#hub').count() else []
    return O
  L=all9(g);S=[q['t'] for q in L];ok('every button of the menu is there, once',set(S)==set(T)-{'Terms of use'} and len(S)==len(set(S)),(set(T)^set(S),S));ok('no name is cut',not[q for q in L if q['over']],L)
  g.keyboard.press('Escape');ok('Escape closes the column',g.locator('#hub').count()==0);tabs(g).nth(1).click();ok('and a tap opens it',g.locator('#hub').count()==1 and tabs(g).nth(1).get_attribute('aria-expanded')=='true');tabs(g).nth(1).click();ok('a second tap closes it',g.locator('#hub').count()==0)
  tabs(g).nth(1).click();g.mouse.click(700,700);g.wait_for_timeout(300);ok('a tap on the map leaves it open',g.locator('#hub').count()==1);r=g.locator('#hub').bounding_box();ok('it is a column at the left',r['x']<20 and r['height']>r['width']*1.5,r);tabs(g).nth(1).click()
  # a mode with a list: the list under the bar, the cross leaves the mode
  tabs(g).nth(1).click();g.locator('#hub .nv').first.click();g.wait_for_timeout(1800);ok('Reading: its list beside the column, which stays',g.evaluate(IN,'#pan') and g.evaluate(CLEAR,'#pan')==True);ok('its group is lit',tabs(g).nth(1).evaluate("e=>e.classList.contains('on')"));ok('Reading is lit',g.locator('#hub .nv.on').count()==1);snap(g,'reading');tabs(g).nth(1).click();g.wait_for_timeout(200);ok('closed: the list goes to the edge',g.locator('#pan').bounding_box()['x']<20);tabs(g).nth(1).click()
  g.locator('#pan .phd button[aria-label^=Leave]').click();g.wait_for_timeout(900);ok('the cross of the list leaves it, the column is the one of the map',g.locator('#pan').count()==0 and g.locator('#hub').get_attribute('data-g')=='map' and tabs(g).nth(0).evaluate("e=>e.classList.contains('on')"))
  # pages: under the bar, a row opens over them, and a button leads on
  tabs(g).last.click();g.locator('#hub .nv',has_text='Settings').click();g.locator('#page h1').wait_for();ok('Settings is a page',g.evaluate("()=>document.querySelector('#page>div').getBoundingClientRect().top>=document.querySelector('#side').getBoundingClientRect().bottom") and tabs(g).last.evaluate("e=>e.classList.contains('on')"));ok('Settings is lit, and the page is beside the column',g.locator('#hub .nv.on').inner_text()=='Settings' and g.evaluate(CLEAR,'#page>div')==True);snap(g,'settings');tabs(g).nth(0).click();ok('another column opens beside a page',g.evaluate(IN,'#hub') and g.evaluate(CLEAR,'#page>div')==True);g.locator('#hub .nv').first.click();g.wait_for_timeout(700);ok('View closes the page',g.locator('body.paged').count()==0)
  tabs(g).last.click();g.locator('#hub .nv',has_text='Settings').click();g.locator('#page h1').wait_for();g.locator('#isle').click();g.wait_for_timeout(700);ok('the island button closes a page',g.locator('body.paged').count()==0);g.keyboard.press('Escape')
  # the descriptions, in the menu of the person
  g.locator('.who9').click();g.locator('#lay .ab9').click();g.wait_for_timeout(200);tabs(g).nth(1).click();ok('the descriptions show',g.locator('#hub small').count()>5 and g.evaluate(IN,'#hub'));g.keyboard.press('Escape')
  # cables: the column never covers the note about the sample lines
  tabs(g).nth(2).click();g.locator('#hub .nv').first.click();g.wait_for_timeout(1500)
  if g.locator('#ban').count():ok('the yellow note is beside the column',g.evaluate(CLEAR,'#ban')==True)
  ok('the buttons over the map too',g.evaluate(CLEAR,'#chips .chip')!=False);snap(g,'cables');tabs(g).nth(0).click();g.locator('#hub .nv').first.click();g.wait_for_timeout(900)
  g.locator('#hub .nv',has_text='Edit the map').click();g.locator('#edp').wait_for();ok('the column makes room for Edit the map',not g.locator('#hub').is_visible() and g.locator('#edp').bounding_box()['x']<20);g.locator('#edp button').first.click();g.wait_for_timeout(1200);ok('and comes back',g.locator('#hub').is_visible())
  # a house
  g.evaluate("async()=>{"+IMP+"const {app}=await I('mods'),{M}=await I('map');app.open(M.units.find(u=>u.en&&u.h),true,true)}");g.wait_for_timeout(1500);ok('a house is under the bar and beside the column',(g.evaluate(IN,'#pop') and g.evaluate(CLEAR,'#pop')!=False) or g.evaluate(IN,'#sheet'));g.context.close()
  # too narrow for the column beside the list: it lies over it for one choice
  g=look(A,1000,700);tabs(g).nth(1).click();ok('1000: the column is there',g.evaluate(IN,'#hub'));g.locator('#hub .nv').first.click();g.wait_for_timeout(1800);ok('1000: with the list it closes',g.locator('#hub').count()==0 and g.evaluate(IN,'#pan'));tabs(g).nth(1).click();g.wait_for_timeout(200);ok('1000: a tap brings it back over the list',g.evaluate(IN,'#hub') and g.evaluate(CLEAR,'#pan')==False);g.mouse.click(800,600);g.wait_for_timeout(300);ok('1000: a tap on the map closes it',g.locator('#hub').count()==0);g.reload();g.wait_for_selector('#pan');g.wait_for_timeout(900);ok('1000: a new start in Reading shows the list',g.locator('#hub').count()==0);g.context.close()
  for w,h in((900,640),(1000,700),(1100,800),(1240,800),(1440,860),(1920,1000)):
    for k in({},dict(size='x'),dict(size='l'),dict(size='s')):
      g=look(A,w,h,**k);t=f'{w} {k}: ';ok(t+'nothing is cut off or covered in the bar',not g.evaluate(FIT),g.evaluate(FIT));tabs(g).nth(1).click();g.wait_for_timeout(150);ok(t+'the column is inside the screen, no name cut',g.evaluate(IN,'#hub') and not[q for q in g.evaluate(NV) if q['over']]);k.get('size') in(None,'s') and ok(t+'all its buttons show',g.evaluate("()=>{const h=document.querySelector('#hub');return h.scrollHeight<=h.clientHeight+1}"));snap(g,f'{w}-{k.get("size","n")}');g.keyboard.press('Escape');g.locator('#osm').count() and ok(t+'the credit of the map shows',g.evaluate(IN,'#osm') and g.locator('#osm').is_visible());g.context.close()
  # crossing the edge between phone and computer
  g=look(A,1000,700);g.set_viewport_size(dict(width=700,height=700));g.wait_for_timeout(600);ok('smaller: the phone',g.locator('.mnb').is_visible() and g.locator('#isle').count()==1 and g.locator('#side.bar').count()==0);x=g.locator('#dock').bounding_box();ok('the search is at the bottom again',x['y']>500 and x['width']>600,x);g.set_viewport_size(dict(width=1100,height=700));g.wait_for_timeout(600);ok('larger: the bar',not g.evaluate(FIT) and g.locator('#isle').count()==1,g.evaluate(FIT));g.context.close()
  # visitors
  g=look(None);t=g.locator('#side').inner_text();ok('a visitor: map, share and signing in, no work',all(x in t for x in('Map','Share','Sign in')) and 'eading' not in t and 'Main app' not in t and 'ables' not in t,t);ok('a visitor: no layers, nothing covered',not g.evaluate(FIT),g.evaluate(FIT));snap(g,'visitor');g.locator('#side .sgr').click();ok('Sign in opens',g.locator('#cover input[name=username]').is_visible());g.context.close()
  was=a.get(U+'/api/access').json();r=a.put(U+'/api/access',json=dict(who='all',offer=True));assert r.ok,r.text
  for w in(900,1440):
    g=look(None,w,700,size='x');ok(f'{w}: Make a free account has its place',g.locator('#side .jn8').is_visible() and not g.evaluate(FIT),g.evaluate(FIT));snap(g,f'free{w}');g.context.close()
  a.put(U+'/api/access',json={k:was[k] for k in('who','offer') if k in was})
  ok('no errors',not E,E);b.close()
if not pub:a.put(U+'/api/public',json=dict(on=False))
print(f'{n-len(bad)} of {n} ok',bad or '');sys.exit(bool(bad))
