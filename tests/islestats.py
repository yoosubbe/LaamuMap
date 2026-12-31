# Islands in Statistics (2.19.0): on which island the devices are and which map people look at. Only the island, never a place.
# On a new map with gan.json, isles.json and its real place, after setup_fresh.py. FM_SQL="<runs one line of SQL>". SHOT=<folder> saves pictures.
import json,os,re,shlex,subprocess,requests
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';SQL=shlex.split(os.environ['FM_SQL']);SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'WRONG',t,'' if c else x)
  if not c:bad.append(t)
def S():s=requests.Session();s.headers.update({'X-App':'1','User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'});return s
sql=lambda q:subprocess.run(SQL+[q],capture_output=True,text=True).stdout.strip()
def beat(s,sec=10,d={},**k):
  b=dict(s=sec,**k)
  if d is not None:b['d']=d
  r=s.post(B+'beat',json=b);assert r.ok,r.text;return r.json()
a=S();a.post(B+'login',json=dict(username='admin01',password='admin-pass-1'));v=S();st=lambda p=30:a.get(B+f'stats?p={p}').json();I=lambda:st()['isles']
isle={r.split('|')[1]:int(r.split('|')[0]) for r in sql('SELECT id,name FROM locations').splitlines()};F,G=isle['Fonadhoo'],isle['Gan']

# ---------- the terms ----------
s0=v.get(B+'state').json()['first'];T=v.get(B+'terms').json()['terms'];ok('the terms say it',"which island you look at" in T and 'which island your phone is on' in T and 'exact place' in T,T)
OLD='Your visits\nWe count visits, the kind of phone, the time inside and the data used. Your name, phone number and place are not saved with it.';w=dict(rides=True,title='',about='',terms='The map\nMy own words.\n\n'+OLD)
a.put(B+'firstvisit',json=w);T=v.get(B+'terms').json()['terms'];ok('the old words of the app go',OLD not in T and T.count('Your visits')==1 and 'island' in T and 'My own words' in T,T)
a.put(B+'firstvisit',json=dict(w,terms='Your visits\nWe count, in my own words.'));T=v.get(B+'terms').json()['terms'];ok('own words about visits stay, and the islands are said too','in my own words' in T and 'Your island' in T and T.count('Your island')==1,T)
a.put(B+'firstvisit',json=dict(w,terms=T));T2=v.get(B+'terms').json()['terms'];ok('saving again adds nothing',T2==T,T2)
a.put(B+'counting',json=dict(on=False));ok('off: not in the terms, and nobody accepts again',v.get(B+'terms').json()['terms'].count('sland')==0 and v.get(B+'state').json()['first']['v']==s0['v']-2);a.put(B+'counting',json=dict(on=True));a.put(B+'firstvisit',json=dict(w,terms=''))
ok('whoever accepted the words of 2.18.0 is asked again',s0['v']==3,s0['v'])

# ---------- the server ----------
ok('nothing yet',I()['at']==[] and I()['look']==[],I());D=[S() for _ in range(6)]
for x in D:beat(x,10)
ok('without a location: not known',I()['at']==[] and I()['unknown']>=6,I());u0=I()['unknown']
for x in D[:4]:beat(x,1,None,i=G)
ok('fewer than 5: no number',I()['at']==[dict(name='Gan',few=5)] and I()['unknown']==u0-4,I());beat(D[4],1,None,i=G);ok('5: the number',I()['at']==[dict(name='Gan',n=5)],I())
beat(D[0],1,None,i=F);x=I()['at'];ok('only the last island counts',x==[dict(name='Fonadhoo',few=5),dict(name='Gan',few=5)],x);beat(D[0],1,None);ok('no location this time: the last one stays',I()['at']==x)
beat(D[5],1,None,i=0);ok('somewhere else',I()['else']==dict(few=5),I());beat(D[5],1,None,i=99999);ok('an island that is not there is none',sql('SELECT count(*) FROM devices WHERE isle=99999')=='0')
for q in('x',-1,1.5,[1],{'lat':1.9}):beat(D[5],1,None,i=q)
ok('nonsense changes nothing',I()['else']==dict(few=5))
z=S();beat(z,20,{},l={str(G):5});ok('5 seconds are no look',I()['look']==[],I());beat(z,20,None,l={str(G):15});ok('from 10 seconds on, with all of the time',I()['look']==[dict(name='Gan',visits=1,secs=20)],I());beat(z,60,None,l={str(G):30,str(F):20});L={o['name']:o for o in I()['look']};ok('two maps in one visit',L['Gan']==dict(name='Gan',visits=1,secs=50) and L['Fonadhoo']==dict(name='Fonadhoo',visits=1,secs=20),L)
beat(z,10,None,l={str(G):9999,str(F):9999});L={o['name']:o['secs'] for o in I()['look']};ok('never more than the visit',sum(L.values())<=70+15,L);beat(z,5,None,l={'abc':50,'99999':50,'-1':3});beat(z,5,None,l=[1,2]);beat(z,5,None,l='x');ok('nonsense counts nothing',{o['name']:o['secs'] for o in I()['look']}==L)
sql("UPDATE devices SET last_at=now()-interval '31 minutes'");beat(z,30,None,l={str(G):30});ok('later: a new visit',next(o for o in I()['look'] if o['name']=='Gan')['visits']==2)
q=json.dumps(st()['devices'])+a.get(B+'stats/device/'+str(st()['devices'][0]['id'])).text;ok('the device list does not know the island','isle' not in q and 'Gan' not in q)
r=a.get(B+'stats.xlsx?p=30&of=islands');ok('Excel',r.ok and r.content[:2]==b'PK' and '-islands' in r.headers['content-disposition']);ok('only with the right',v.get(B+'stats').status_code==401 and v.get(B+'stats.xlsx?of=islands').status_code==401)

# ---------- the phone ----------
def LL(name):return json.loads(sql("SELECT (points->0)::text FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE map_version_id=(SELECT id FROM map_versions WHERE is_current) AND a.location_id=%d LIMIT 1"%isle[name]))
P=json.loads(sql("SELECT value FROM settings WHERE key='place'") or 'null')
with sync_playwright() as p:
  b=p.chromium.launch();sent=[]
  def phone(loc,allow=True,**k):
    c=b.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,device_scale_factor=2,**(dict(geolocation=dict(latitude=loc[0],longitude=loc[1],accuracy=10),permissions=['geolocation']) if allow else {}));g=c.new_page();g.B=[];g.on('pageerror',lambda e:bad.append(str(e)));g.on('request',lambda r:r.url.endswith('/api/beat') and g.B.append(json.loads(r.post_data)))
    return c,g
  ll="async([x,y])=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${B}/${f}.js`),g=await I('geo'),m=await I('map');const q=g.toLl(m.M.place,x,y);return [q.lat,q.lng]}"
  c,g=phone((1.83,73.52),False);g.goto(H);g.get_by_text('Accept',exact=True).wait_for();g.wait_for_timeout(7000);ok('nothing before Accept',g.B==[],g.B)
  if SHOT:g.get_by_text('terms of use').click();g.wait_for_timeout(700);g.screenshot(path=SHOT+'/terms.png');g.get_by_text('Back',exact=True).click()
  spots={k:g.evaluate(ll,LL(k)) for k in('Fonadhoo','Gan','Maavah')};g.get_by_text('Accept',exact=True).click();g.wait_for_timeout(1500)
  t=g.inner_text('#ovl') if g.locator('#ovl').count() else '';ok('the question about the place tells the truth','stays on your phone' not in t,t);ok('no location: no island of the phone',g.B and all('i' not in q for q in g.B),g.B);c.close()
  for name,at in [*spots.items(),('nowhere',(1.2,73.1)),('Male',(4.175,73.509))]:
    c,g=phone(at);c.add_init_script("try{localStorage.setItem('accepted','9');localStorage.setItem('loc','yes')}catch{}");g.goto(H);g.wait_for_timeout(9000);g.B.clear();g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await (await import(`/v/${B}/count.js`)).beat()}");g.wait_for_timeout(500);q=g.B[-1];ok(f'the phone is in {name}',q.get('i')==isle.get(name,0),q);ok('only these words go out',set(q)<={'s','a','d','gone','p','l','i'} and '.' not in json.dumps([q.get('i'),q.get('l')]),q)
    if name=='Fonadhoo':ok('and the map that it looked at',(q.get('l') or {}).get(str(F),0)>=5,q)
    c.close()
  # ---------- the dashboard ----------
  for i in range(9):[beat(S(),30,{},i=isle[k],l={str(isle[k]):30}) for k in list(isle)[:9-i]]
  for size in((390,844),(1280,900)):
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),is_mobile=size[0]<900,has_touch=size[0]<900,device_scale_factor=2);c.add_init_script("try{localStorage.setItem('loc','no')}catch{}");g=c.new_page();g.on('pageerror',lambda e:bad.append(str(e)));c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});g.goto(H);g.wait_for_timeout(2500);[g.get_by_text('Not now').first.click() for _ in range(g.get_by_text('Not now').count() and 1)];g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await (await import(`/v/${B}/stats.js`)).statistics()}");w='phone' if size[0]<900 else 'computer'
    if w=='phone':g.locator('.qsg9 button').filter(has_text='Islands').click()
    g.wait_for_timeout(500);t=g.inner_text('.qcl9');ok(w+': the three boxes',all(x in t for x in('Where the devices are','Which map people look at','Time on each map','under 5','Elsewhere','Not known')),t[:500]);ok(w+': nothing sticks out',g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.qsg9 button')].every(b=>b.scrollWidth<=b.clientWidth+1)"))
    if SHOT:
      if w=='computer':g.evaluate("()=>[...document.querySelectorAll('.qsr9 h2')].find(x=>x.textContent=='Islands').scrollIntoView()");g.wait_for_timeout(300)
      g.screenshot(path=f'{SHOT}/isl-{w}.png')
    c.close()
  b.close()
print('ALL OK' if not bad else f'{bad} BAD',n);raise SystemExit(bool(bad))
