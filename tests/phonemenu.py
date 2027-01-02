# The menu of the phone and the round buttons (2.21.0). On a filled test map (setup_fresh.py, mk_users.py). SHOT=<folder> keeps pictures. Everything is invented.
import os,sys,requests
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080');SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'BAD',t,'' if c else x);c or bad.append(t)
A=('admin01','admin-pass-1');a=requests.Session();a.headers['X-App']='1';a.post(U+'/api/login',json=dict(username=A[0],password=A[1]))
pub=a.get(U+'/api/state').json()['public'];a.put(U+'/api/public',json=dict(on=True))
PW='first-pass-1'
def person(name,rights):
  a.post(U+'/api/users',json=dict(username=name,password=PW,rights=rights));s=requests.Session();s.headers['X-App']='1'
  if s.post(U+'/api/login',json=dict(username=name,password=PW)).ok:s.post(U+'/api/password',json=dict(old=PW,password='own-pass-99'))
  return name,'own-pass-99'
SEEN="()=>[...document.querySelectorAll('#side .nv')].map(e=>{const r=e.getBoundingClientRect(),s=e.querySelector('span:not(.ic)');return {t:s.firstChild.textContent,x:r.x,y:r.y,w:r.width,h:r.height,over:s.scrollWidth>s.clientWidth+1}})"
# a button alone in its row must fill the row
LONE="()=>[...document.querySelectorAll('#side .mnt,#side .few9,#side .wt9')].filter(g=>{const L=[...g.children].map(e=>e.getBoundingClientRect()),last=L.filter(r=>Math.abs(r.y-L.at(-1).y)<4);return last.length===1&&L.at(-1).width<g.getBoundingClientRect().width*.7}).length"
with sync_playwright() as p:
  b=p.chromium.launch()
  def look(who,w=402,h=874,**k):
    c=b.new_context(viewport=dict(width=w,height=h),is_mobile=w<900,has_touch=w<900,service_workers='block');J="localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9));"
    c.add_init_script(J+''.join(f"localStorage.getItem('{q}')??localStorage.setItem('{q}','{v}');" for q,v in k.items()))
    if who:c.request.post(U+'/api/login',data=dict(username=who[0],password=who[1]),headers={'X-App':'1'})
    g=c.new_page();g.set_default_timeout(8000);g.on('pageerror',lambda e:ok('no error',False,str(e)));g.goto(U);g.wait_for_selector('#dock input');g.wait_for_timeout(1500)
    if g.get_by_text('Not now').count():g.get_by_text('Not now').first.click()
    return g
  def menu(g):g.locator('.mnb').click();g.wait_for_timeout(500);return g.evaluate(SEEN)
  snap=lambda g,t:SHOT and g.screenshot(path=f'{SHOT}/{t}.png')
  D=look(A,1280,860);D.wait_for_timeout(300);T=D.evaluate("async()=>{const v=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const {app}=await import(`/v/${v}/mods.js`),{mods}=await import(`/v/${v}/mods.js`),{inMenu,called}=await import(`/v/${v}/menu.js`);const o=app.ownMenu();return [...o.map.slice(1).map(([,x])=>x.name),...mods.flatMap(m=>m.name?inMenu(m).map(([x])=>x.name):[]),...o.app.map(([,x])=>x.name)]}")
  ok('computer: one bar on top, not the menu of the phone',D.locator('#side.bar .rl').count()==4 and D.locator('#side .cd9,#side .wt9').count()==0 and D.locator('#side').bounding_box()['height']<80 and D.locator('.me9:visible').count()==0);D.context.close()
  g=look(A);ok('the circle opens the menu, Categories is round at the right',g.locator('.mnb').inner_text().startswith('A') and g.locator('#cats').bounding_box()['x']>330 and g.locator('#cats').bounding_box()['width']<50 and g.locator('.mnb').bounding_box()['x']<40);snap(g,'map')
  g.locator('#cats').tap();g.wait_for_timeout(300);r=g.locator('#lay').bounding_box();ok('its list opens inside the screen',r['x']>0 and r['x']+r['width']<=402,r);x=g.locator('#lay .r').nth(1);t=x.inner_text().strip();x.tap();g.wait_for_timeout(400);ok('the chosen one shows its name',g.locator('#cats').inner_text().strip()==t,g.locator('#cats').inner_text());snap(g,'category')
  g.locator('#cats .x9').tap();g.wait_for_timeout(300);ok('the cross shows all again',g.locator('#cats').inner_text().strip()=='')
  L=menu(g);S=[q['t'] for q in L];ok('every button is there, once',set(S)==set(T)-{'Terms of use','Map'} and len(S)==len(set(S)),(set(T)^set(S),S));ok('it fits this phone without sliding',g.evaluate("()=>{const l=document.querySelector('#side .list');return l.scrollHeight<=l.clientHeight+1}"));ok('no lonely button',g.evaluate(LONE)==0);ok('no name is cut',not[q for q in L if q['over']]);snap(g,'menu')
  ok('what waits is on top',S[:3]==['Names to check','Requests','Photos to approve'] and g.locator('.wt9 .n9').count()==3 and g.locator('.wt9 .n9').nth(2).is_visible())
  g.get_by_role('button',name='My settings').tap();g.wait_for_timeout(500);ok('the name opens My settings',g.locator('#page').inner_text().startswith('My settings') or 'My settings' in g.locator('#page').inner_text());g.context.close()
  for w,h,k in((360,640,{}),(320,568,{}),(402,874,dict(about='1')),(390,844,dict(size='x')),(360,740,dict(size='l'))):
    g=look(A,w,h,**k);L=menu(g);t=f'{w} wide {k}';ok(t+': all there',len(L)==len(S),len(L));ok(t+': no lonely button',g.evaluate(LONE)==0);ok(t+': no name is cut',not[q['t'] for q in L if q['over']],[q['t'] for q in L if q['over']]);ok(t+': nothing beside the screen',all(q['x']>=0 and q['x']+q['w']<=w+1 for q in L))
    g.evaluate("()=>{const l=document.querySelector('#side .list');l.scrollTop=9e4}");z=g.evaluate("()=>{const e=[...document.querySelectorAll('#side .list .nv')].at(-1).getBoundingClientRect(),f=document.querySelector('.ft9').getBoundingClientRect();return e.bottom<=f.top+2&&f.bottom<=innerHeight}");ok(t+': the last one is not under the bar',z);g.context.close()
  # every number of buttons
  M=['edit','names','requests','approve','stats','people','read','meter-reading.all','addmeters','meter-reading.list','meter-reading.houses','assign','meter-reading.report','seelines','cables.all','collect','editmap','position','settings']
  for i in range(1,len(M)+1,2):
    g=look(person(f'pm_{i:02}',M[:i]));L=menu(g);ok(f'{i} ticks: {len(L)} buttons, no lonely one',g.evaluate(LONE)==0 and not[q for q in L if q['over']] and len({q["t"] for q in L})==len(L),L);snap(g,f'm{i:02}');g.context.close()
  g=look(person('pm_read',['read','meter-reading.mylist']));L=menu(g);ok('a reader: Reading first, then large ones',L[0]['t']=='Reading' and L[0]['w']>330 and all(q['h']>=58 for q in L),L);snap(g,'reader');g.locator('.wd9 .go9').tap();g.wait_for_timeout(1500);ok('Start opens it','Reading' in g.locator('body').inner_text() and g.locator('#side.on').count()==0)
  g.context.close();g=look(None);ok('a visitor: the picture of a person, no number',g.locator('.mnb').inner_text().strip()=='' and g.locator('.mnb .bdg').count()==0);L=menu(g);t=g.locator('#side').inner_text();ok('a visitor: Sign in is in the menu, and no work',g.locator('#side').get_by_role('button',name='Sign in').is_visible() and {q['t'] for q in L}<={'Map','Share this map','My requests','Terms of use'} and 'eading' not in t and 'Sign out' not in t,t);snap(g,'visitor')
  g.locator('#side').get_by_role('button',name='Sign in').tap();g.wait_for_timeout(400);ok('and opens the sign-in page',g.locator('#cover input[name=username]').is_visible());g.context.close()
  g=look(A);menu(g);g.get_by_role('button',name='Sign out').tap();g.wait_for_timeout(2000);ok('Sign out works',g.request.get(U+'/api/state').json().get('user') is None);b.close()
if not pub:a.put(U+'/api/public',json=dict(on=False))
print(f'{n-len(bad)} of {n} ok',bad or '');sys.exit(bool(bad))
