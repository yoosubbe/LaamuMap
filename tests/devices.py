# Stay signed in and device limits (2.22.0), on a new map after setup_fresh.py. Everything filled in is invented.
#   FM_SQL="<runs one line of SQL>" devices.py          the server
#   FM_SQL="<...>" devices.py pages                      the pages on a phone
import os,subprocess,shlex,sys,threading,uuid,requests
U=os.environ.get('FM_URL','http://localhost:8080')+'/';B=U+'api/';bad=n0=0
IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';AND='Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36';WIN='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';MAC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15'
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:600])
def sql(s):
  r=subprocess.run(shlex.split(os.environ['FM_SQL'])+[s],capture_output=True,text=True);assert r.returncode==0,r.stderr;return r.stdout.strip()
def S(u=None,p='own-pass-99',ua=WIN,**k):
  s=requests.Session();s.headers.update({'X-App':'1','User-Agent':ua})
  if u:s.last=s.post(B+'login',json=dict(username=u,password=p,**k))
  return s
def In(s):return bool(s.get(B+'state').json().get('user'))
a=S('admin01','admin-pass-1');assert a.last.ok;T=str(uuid.uuid4().int)[:5]
def new(n,**k):
  r=a.post(B+'users',json=dict(username=n,password='first-pass-1',**k));assert r.ok,(n,r.text);s=S(n,'first-pass-1');assert s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99')).ok;s.post(B+'logout');return r.json()['id']
def us(i):return next(u for u in a.get(B+'users').json() if u['id']==i)
def put(i,**k):return a.put(B+f'users/{i}',json=k)
def grp(n,**k):r=a.post(B+'groups',json=dict(name=n+T,people=[],**k));assert r.ok,r.text;return r.json()['id']
def gput(i,**k):
  g=next(g for g in a.get(B+'groups').json() if g['id']==i);return a.put(B+f'groups/{i}',json={**{x:g[x] for x in('name','isles','rights','people')},**k})

if 'pages' not in sys.argv:
  # ---------- staying signed in ----------
  p='one'+T;i=new(p,rights=['seephotos']);s=S(p,ua=IPH);c=next(iter(s.cookies));ok('the cookie lasts 90 days',89*86400<c.expires-__import__('time').time()<91*86400,c.expires);ck=s.last.headers['Set-Cookie'];ok('the cookie is closed to scripts and other sites','HttpOnly' in ck and 'SameSite=Strict' in ck and 'Secure' not in ck,ck)
  sql(f"UPDATE sessions SET made_at=made_at-interval '13 hours',used_at=used_at-interval '13 hours',expires_at=expires_at-interval '13 hours' WHERE user_id={i}");r=s.get(B+'state');ok('still signed in after 13 hours',r.json()['user'],r.text);ok('the cookie is sent again','Max-Age=7776000' in r.headers.get('Set-Cookie',''));ok('the 90 days start again',sql(f"SELECT expires_at>now()+interval '89 days 23 hours' AND used_at>now()-interval '1 minute' FROM sessions WHERE user_id={i}")=='t')
  ok('not written again within the hour','Set-Cookie' not in s.get(B+'state').headers)
  sql(f"UPDATE sessions SET kind=NULL,used_at=now()-interval '2 hours',expires_at=now()+interval '3 hours' WHERE user_id={i}");ok('one from before the update goes on and gets its kind',In(s) and sql(f"SELECT kind||(expires_at>now()+interval '80 days') FROM sessions WHERE user_id={i}")=='iPhonetrue')
  sql(f"UPDATE sessions SET used_at=used_at-interval '91 days',expires_at=expires_at-interval '91 days' WHERE user_id={i}");ok('after 91 days without use it is over',not In(s));ok('and it does not count',us(i)['devices']==[])
  m=S(p,ua=MAC);m.get(B+'state?t=1');ok('an iPad that says it is a Mac',us(i)['devices'][0]['kind']=='iPad',us(i)['devices']);m.post(B+'logout');m=S(p,ua='curl/8');ok('an unknown one is a Device',us(i)['devices'][0]['kind']=='Device');m.post(B+'logout')
  s=S(p,ua=IPH);s.last=s.post(B+'login',json=dict(username=p,password='own-pass-99'));ok('signing in again in the same browser does not count twice',len(us(i)['devices'])==1)
  # ---------- one too many ----------
  ok('a limit for one person',put(i,limit=2).ok);s2=S(p,ua=AND);ok('the second one goes in',s2.last.ok);s3=S(p,ua=WIN);j=s3.last.json();ok('the third one gets the list',s3.last.status_code==409 and j['max']==2 and [d['kind'] for d in j['devices']]==['Android phone','iPhone'],s3.last.text);ok('nothing of the key in it',set().union(*j['devices'])<={'id','kind','made','used'} and 'Set-Cookie' not in s3.last.headers,j)
  w=S(p,'wrong-pass-1');w0=S('nobody'+T,'wrong-pass-1');ok('a wrong password gets the same answer as always',w.last.status_code==w0.last.status_code==401 and w.last.text==w0.last.text,w.last.text);w=S(p,'wrong-pass-1',out=j['devices'][1]['id']);ok('and it signs nobody out',w.last.status_code==401 and In(s))
  s3=S(p,ua=WIN,out=str(uuid.uuid4()));ok('an unknown device does not help',s3.last.status_code==409);b=new('two'+T,rights=[]);sb=S('two'+T);other=us(b)['devices'][0]['id'];s3=S(p,ua=WIN,out=other);ok('nor one of someone else',s3.last.status_code==409 and In(sb))
  s3=S(p,ua=WIN,out=j['devices'][1]['id']);ok('with the chosen one it goes in',s3.last.ok and In(s3) and not In(s) and In(s2));ok('the signed-out one gets 401',s.get(B+'devices').status_code==401)
  d=s3.get(B+'devices').json();ok('my own devices',d['max']==2 and [x['kind'] for x in d['devices'] if x.get('here')]==['Windows computer'] and len(d['devices'])==2,d);r=s3.post(B+'devices/out',json=dict(id=other));ok('nobody signs out someone else',In(sb));me=next(x['id'] for x in d['devices'] if x.get('here'));s3.post(B+'devices/out',json=dict(id=me));ok('the one in the hand stays',In(s3));s3.post(B+'devices/out',json=dict(id=next(x['id'] for x in d['devices'] if not x.get('here'))));ok('the other one goes',not In(s2) and In(s3))
  # two at the same moment with one place left
  for t in range(4):
    R=[];Q=[threading.Thread(target=lambda:R.append(S(p,ua=IPH))) for _ in range(4)];[x.start() for x in Q];[x.join() for x in Q];ok('four at once, one place left',sorted(x.last.status_code for x in R)==[200,409,409,409] and len(us(i)['devices'])==2,[x.last.status_code for x in R]);[x.post(B+'logout') for x in R if x.last.ok]
  s3.post(B+'password',json=dict(old='own-pass-99',password='own-pass-98'));
  s4=S(p,'own-pass-98',ua=IPH);ok('a new password signs out the others only',s4.last.ok and In(s3));s4.post(B+'password',json=dict(old='own-pass-98',password='own-pass-99'));ok('and really the others',not In(s3) and In(s4) and us(i)['devices'][0]['kind']=='iPhone');s4.post(B+'logout');ok('signing out',us(i)['devices']==[])
  # ---------- which limit counts ----------
  def lim(i):sql(f'DELETE FROM sessions WHERE user_id={i}');s=S(us(i)['username']);r=s.get(B+'devices').json()['max'];s.post(B+'logout');return r
  g1=grp('a',isles=[1],rights=['seephotos'],limit=3);g2=grp('b',isles=[1],rights=['read']);k=new('three'+T,groups=[g1,g2]);ok('of the group',lim(k)==3);x=grp('only',kind='limits',limit=5);before=S('three'+T).get(B+'state').json()['user'];ok('a group only for the limit',put(k,limitGroups=[x]).ok and lim(k)==5);after=S('three'+T).get(B+'state').json()['user'];ok('no right changes with it',before==after,(before,after))
  put(k,limit=1);ok('own one below the groups',lim(k)==1);put(k,limit=9);ok('own one above the groups',lim(k)==9);put(k,limit=0);ok('no limit',lim(k)==0);put(k,limit=None);ok('as the groups again',lim(k)==5);put(k,limitGroups=[]);ok('left the group',lim(k)==3);put(k,groups=[g2]);ok('a group without a limit does not count',lim(k)==0);put(k,groups=[g1,g2],limitGroups=[x]);ok('groups by kind',put(k,groups=[g1,x]).status_code==409)
  ok('own rights stay in such a group',gput(x,people=[k,i]).ok and us(i)['rights']==['seephotos'] and us(i)['own'] and us(i)['limitGroups']==[x] and not us(i)['groups'],us(i));ok('and may still be changed',put(i,rights=['seephotos','read']).ok and 'read' in us(i)['rights'] and us(i)['limitGroups']==[x])
  a.put(B+f'groups/{x}',json=dict(remove=True));ok('group removed: the limit of the others counts',lim(k)==3 and sorted(us(k)['groups'])==[g1,g2],us(k));ok('the rights are still there',S('three'+T).get(B+'state').json()['user']==before)
  for v in(21,-1,1.5,'x'):ok(f'not {v}',put(k,limit=v).status_code==400)
  ok('a limit-only group needs a number',a.post(B+'groups',json=dict(name='c'+T,kind='limits',people=[])).status_code==400);ok('0 is only for one person',gput(g1,limit=0).status_code==400);gput(g1);ok('an older page does not lose the limit',lim(k)==3)
  x=grp('k',kind='limits',limit=2);gput(x,kind='rights',isles=[1],rights=['read'],limit=2);ok('the kind never changes',next(g for g in a.get(B+'groups').json() if g['id']==x)|{'people':0}=={'id':x,'name':'k'+T,'isles':[],'rights':[],'kind':'limits','limit':2,'day':{},'first':None,'people':0})
  # ---------- a lower limit ----------
  sql(f'DELETE FROM sessions WHERE user_id={k}');L=[S('three'+T,ua=u) for u in(IPH,AND,WIN)]
  for n,h in((0,50),(1,2),(2,30)):sql(f"UPDATE sessions SET used_at=used_at-interval '{h} hours' WHERE user_id={k} AND kind='{('iPhone','Android phone','Windows computer')[n]}'")
  gput(g1,limit=1);ok('only one is left',len(us(k)['devices'])==1,us(k)['devices'])
  h=a.get(B+'history').json();ok('it is in the history',any(e['action']=='Devices signed out' and e['target']=='three'+T for e in h) and any(e['action']=='Group changed' and (e['after'] or {}).get('devices')==1 for e in h),h[:3])
  me=[S('admin01','admin-pass-1',ua=IPH) for _ in range(2)];aid=next(u['id'] for u in a.get(B+'users').json() if u['username']=='admin01');put(aid,limit=1);ok('the device in the hand stays',In(a) and not any(In(x) for x in me));put(aid,limit=None)
  # ---------- who may ----------
  ga=grp('helpers',isles=None,rights=['people']);h=new('helper'+T,groups=[ga]);H=S('helper'+T);ok('more rights: no limit',H.put(B+f'users/{aid}',json=dict(limit=1)).status_code==403);ok('more rights: not signed out',H.post(B+f'users/{aid}/out',json=dict(all=True)).status_code==403 and In(a))
  gl=grp('mixed',kind='limits',limit=4);gput(gl,people=[aid,h]);r=H.put(B+f'groups/{gl}',json=dict(name='mixed'+T,people=[aid,h],limit=1));ok('nor through a group',r.status_code==403 and a.get(B+'devices').json()['max']==4,r.text);r=H.put(B+f'groups/{gl}',json=dict(remove=True));ok('nor by removing it',r.status_code==403,r.text);ok('a name only is fine',H.put(B+f'groups/{gl}',json=dict(name='mixed2'+T,people=[aid,h],limit=4)).ok);a.put(B+f'groups/{gl}',json=dict(remove=True))
  sql(f'DELETE FROM sessions WHERE user_id={k}');s=S('three'+T);ok('without the right nothing',s.post(B+f'users/{h}/out',json=dict(all=True)).status_code==403);s=S('two'+T);r=a.post(B+f'users/{b}/out',json=dict(id=us(b)['devices'][0]['id']));ok('an admin signs one out',r.ok and len(r.json()['devices'])==1);a.post(B+f'users/{b}/out',json=dict(all=True));ok('and all',us(b)['devices']==[]);a.post(B+f'users/{aid}/out',json=dict(all=True));ok('but not the own one in use',In(a))
  s=S('two'+T);put(b,active=False);ok('turned off: signed out',not In(s) and S('two'+T).last.status_code==401);v=requests.get(B+'devices');ok('not for people who are not signed in',v.status_code==401)
  for _ in range(6):w=S('one'+T,'wrong-pass-2')
  ok('too many tries is still stopped',S('one'+T).last.status_code==429)
  print(n0-bad,'of',n0,'ok');sys.exit(bad>0)

# ---------- the pages ----------
from playwright.sync_api import sync_playwright
OUT=os.environ.get('SHOTS')
r1='Reader 1'.replace(' ','')+T;g=grp('Field work ',isles=[1],rights=['seephotos','read'],limit=2);i1=new(r1,groups=[g]);i2=new('Reader2'+T,groups=[g]);i3=new('Helper1'+T,rights=['seephotos'])
put(i2,limit=4)
for n,L in((r1,[IPH]),('Reader2'+T,[IPH,AND,WIN]),('Helper1'+T,[AND])):
  for u in L:S(n,ua=u)
sql(f"UPDATE sessions SET used_at=used_at-interval '12 days' WHERE kind='Windows computer' AND user_id={i2}")
with sync_playwright() as p:
  b=p.chromium.launch();E=[]
  def page(user=None,pw='own-pass-99',ua=IPH,**k):
    c=b.new_context(viewport=dict(width=402,height=874),is_mobile=True,has_touch=True,user_agent=ua,device_scale_factor=2,service_workers='block',**k);c.set_default_timeout(8000);c.add_init_script("try{localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9))}catch{}")
    if user:assert c.request.post(B+'login',data=dict(username=user,password=pw),headers={'X-App':'1'}).ok
    g=c.new_page();g.on('pageerror',lambda e:E.append(str(e)));g.goto(U);g.wait_for_timeout(1500);calm(g);return g
  def calm(g):
    for t in('Accept','Not now'):
      n=g.get_by_role('button',name=t)
      if n.count() and n.first.is_visible():n.first.click();g.wait_for_timeout(200)
  def shot(g,n):
    g.wait_for_timeout(500)
    if OUT:g.screenshot(path=f'{OUT}/{n}.png')
  def has(g,t):return g.get_by_text(t,exact=False).filter(visible=True).count()>0
  def people(g):
    g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await(await import(`/v/${B}/groups.js`)).people()}");g.wait_for_timeout(300)
  g=page('admin01','admin-pass-1');people(g)
  g.get_by_role('tab',name='Groups').click();g.wait_for_timeout(300);g.get_by_text('Field work '+T).click();ok('the group shows the devices',has(g,'1 of 2 devices') and has(g,'3 of 4 devices. Own limit') and has(g,'Counts for the 2 people here'));shot(g,'group')
  g.get_by_label('One device less').click();ok('nobody signed out by 1',not has(g,'Signed out when you save'));g.get_by_role('button',name='Save').click();g.wait_for_timeout(800);ok('saved',next(x for x in a.get(B+'groups').json() if x['name']=='Field work '+T)['limit']==1)
  g.get_by_role('button',name='Add a group').click();g.get_by_role('radio',name='Only limits').click();g.get_by_text('Limit the devices').click();g.get_by_label('One device less').click();ok('no islands and ticks',not has(g,'On these islands') and has(g,'Devices for each person'));g.get_by_label('Name of the group').fill('One phone only '+T);g.get_by_role('button',name='Add people').click();g.get_by_text('Helper1'+T).click();ok('no limit until now',has(g,'No limit until now'));shot(g,'newgroup');g.get_by_role('button',name='Add',exact=True).click();g.wait_for_timeout(800);ok('the group is there',has(g,'1 device each. 1 person'));shot(g,'groups')
  u=us(i3);ok('Helper has a limit and the own rights',u['limitGroups'] and u['rights']==['seephotos'])
  g.get_by_role('tab',name='People').click();g.wait_for_timeout(300);g.get_by_text('Reader2'+T).click();ok('one person',has(g,'Signed in now, 3 of 4'));shot(g,'person')
  g.get_by_label('One device less').click();g.get_by_label('One device less').click();ok('says who goes before Save',has(g,'Signed out when you save'));shot(g,'lower');g.get_by_role('button',name='Sign out iPhone').click();g.locator('.ask .btn.bad').click();g.wait_for_timeout(500);ok('one signed out at once',len(us(i2)['devices'])==2 and has(g,'Signed in now, 2 of 2'));g.get_by_role('radio',name='No limit').click();g.get_by_role('button',name='Save').click();g.wait_for_timeout(700);ok('no limit saved',us(i2)['limit']==0,us(i2))
  # one too many
  put(i1,limit=2);S(r1,ua=WIN);h=page(ua=AND);shot(h,'visitor');h.locator('.mnb').click();h.get_by_role('button',name='Sign in').click();shot(h,'signin');h.get_by_label('Username').fill(r1);h.get_by_label('Password').first.fill('own-pass-99');h.locator('form .btn').click();h.wait_for_timeout(900);ok('one too many',has(h,'You are on 2 devices') and has(h,'Sign one out to use this phone') and not has(h,'reading'));shot(h,'toomany')
  h.get_by_role('button',name='Cancel').click();ok('Cancel goes back',h.get_by_label('Username').count()==1);h.get_by_label('Username').fill(r1);h.get_by_label('Password').first.fill('own-pass-99');h.locator('form .btn').click();h.get_by_role('radio').last.click();h.get_by_role('button',name='Sign it out and continue').click();h.wait_for_timeout(2000);calm(h);ok('goes on',len(us(i1)['devices'])==2 and h.evaluate("localStorage.getItem('in')")==r1,us(i1))
  h.locator('.mnb').click();h.locator('.me1').click();h.wait_for_timeout(500);ok('my own devices',has(h,'Your devices, 2 of 2') and has(h,'This one'));h.get_by_text('Your devices').scroll_into_view_if_needed();h.mouse.wheel(0,900);shot(h,'mine')
  # signed out from elsewhere, with work that waits
  h.evaluate("""()=>new Promise((y,n)=>{const r=indexedDB.open('fonadhoo',1);r.onsuccess=()=>{const t=r.result.transaction('queue','readwrite');t.objectStore('queue').put({id:'w1',user:'%s',module:'none'});t.oncomplete=()=>{r.result.close();y()}};r.onerror=n})"""%r1);a.post(B+f'users/{i1}/out',json=dict(all=True));h.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await(await import(`/v/${B}/ui.js`)).api('GET','devices').catch(()=>{})}");h.wait_for_timeout(1800);ok('says that it was signed out',has(h,'This device was signed out') and not h.evaluate("localStorage.getItem('in')"));shot(h,'out');h.wait_for_timeout(300);h.reload();h.wait_for_timeout(1500);ok('says it once',not has(h,'This device was signed out'))
  ok('waiting work stays',h.evaluate("()=>new Promise(y=>{const r=indexedDB.open('fonadhoo',1);r.onsuccess=()=>{const q=r.result.transaction('queue').objectStore('queue').get('w1');q.onsuccess=()=>y(q.result?.user)}})")==r1)
  # the small menu of the account closes when a drive starts
  g=page('admin01','admin-pass-1');g.set_viewport_size(dict(width=1100,height=800));g.reload();g.wait_for_timeout(1500);calm(g);g.locator('.who9').first.click();ok('the account menu is open',g.locator('#lay').count()==1);g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await(await import(`/v/${B}/mods.js`)).app.mode('collect')}");g.wait_for_timeout(500);ok('and closes for a drive',g.locator('#lay').count()==0 and g.locator('#pbar').count()==1)
  # no connection at the start
  put(i3,limit=0);h=page('Helper1'+T,ua=AND);h.route('**/api/**',lambda r:r.abort());h.reload();h.wait_for_timeout(1500);ok('no connection',has(h,'You are still signed in'));shot(h,'nonet');h.unroute('**/api/**');h.wait_for_timeout(7500);ok('opens by itself',h.locator('.mnb').count()==1)
  h=page(ua=AND);h.route('**/api/**',lambda r:r.abort());h.reload();h.wait_for_timeout(1200);ok('not signed in: only no connection',has(h,'No connection') and not has(h,'still signed in'))
  ok('no errors in the pages',not E,E);b.close()
print(n0-bad,'of',n0,'ok');sys.exit(bad>0)
