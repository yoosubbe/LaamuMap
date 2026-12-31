# Statistics (2.15.0), on a new map after setup_fresh.py. All data is invented. FM_SQL is a command that runs one line of SQL in the database of the map.
import datetime,io,json,os,re,requests,shlex,subprocess,sys,time,uuid,zipfile
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';bad=0
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:500])
def sql(s):
  r=subprocess.run(shlex.split(os.environ['FM_SQL'])+[s],capture_output=True,text=True);assert r.returncode==0 and 'ERROR' not in r.stderr,(s,r.stderr);return r.stdout.strip()
IP='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
AN='Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
WI='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0'
MC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
def S(u=None,p='own-pass-99',ua=IP):
  s=requests.Session();s.headers.update({'X-App':'1','User-Agent':ua})
  if u:
    r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
def beat(s,sec=0,a=(),d=None,**k):
  b=dict(s=sec,a=list(a),**k)
  if d is not None:b['d']=d
  r=s.post(B+'beat',json=b);assert r.ok,r.text;return r.json()
a=S('admin01','admin-pass-1',WI);a.put(B+'public',json=dict(on=True));T=str(uuid.uuid4().int)[:5];st=lambda p=1,s=a:s.get(B+f'stats?p={p}').json()
for t in('devices','visit_days','hit_hours'):sql(f'DELETE FROM {t}')

# ---------- rights ----------
v=S();ok('visitors do not get it',all(v.get(B+x).status_code==401 for x in('stats','stats/device/1','stats.xlsx')) and v.put(B+'counting',json=dict(on=False)).status_code==401)
r=a.post(B+'users',json=dict(username='worker'+T,password='first-pass-1',rights=['edit','see','read','export']));assert r.ok,r.text;w=S('worker'+T,'first-pass-1');w.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));w=S('worker'+T,ua=AN)
ok('not without the tick',all(w.get(B+x).status_code==403 for x in('stats','stats/device/1','stats.xlsx')) and w.put(B+'counting',json=dict(on=False)).status_code==403)
R=[x for g in a.get(B+'rights').json() for x in g['rights'] if x['key']=='stats'];ok('the tick is for the whole app',len(R)==1 and R[0].get('whole'),R)

# ---------- the terms ----------
s=v.get(B+'state').json();ok('visitors are told first','Your visits' in s['first'].get('terms',s['first']['about'])+json.dumps(v.get(B+'terms').json()) and s['count'] is True,s['first']);n0=s['first']['v']
ok('off: not counted and not in the terms',a.put(B+'counting',json=dict(on=False)).ok and beat(v,5,d={})=={'off':True} and 'Your visits' not in v.get(B+'terms').text and v.get(B+'state').json()['count'] is False and 'lm_d' not in v.cookies)
ok('on again',a.put(B+'counting',json=dict(on=True)).ok and v.get(B+'state').json()['first']['v']==n0 and a.get(B+'options').json()['count'] is True)

# ---------- a visitor ----------
ok('it asks what kind of phone',beat(v,5)=={'again':True} and st()['visits']==[]);beat(v,2,d=dict(touch=5,screen=[1179,2556],home=True))
c=[x for x in v.cookies if x.name=='lm_d'];ok('a random number, not for scripts',len(c)==1 and len(c[0].value)==32 and c[0].has_nonstandard_attr('HttpOnly'))
ok('the number itself is not kept',c[0].value not in sql('SELECT encode(key_hash,\'hex\'),kind,name FROM devices'))
D=st();d=D['devices'][0];ok('an iPhone, inside now',(d['kind'],d['system'],d['home'],d['who'],d['here'],d['visits'])==('iPhone','iOS 26',True,None,True,1),d)
beat(v,20,['search']);x=st()['visits'][0];ok('22 seconds is the first step',(x['visits'],x['secs'],x['b0'],x['search'],x['signed'])==(1,22,1,1,False),x)
beat(v,60,['search','house','nonsense']);beat(v,60);x=st()['visits'][0];ok('longer: it moves on, a search counts once a visit',(x['visits'],x['secs'],x['b0'],x['b1'],x['b2'],x['search'],x['house'],x['way'])==(1,142,0,0,1,1,1,0),x)
beat(v,99999);ok('never more than two minutes at once',st()['visits'][0]['secs']==262);beat(v,-50);beat(v,'x');ok('and never less',st()['visits'][0]['secs']==262)
beat(v,3,gone=True);D=st();ok('gone: not inside any more',D['count']['here']==0 and D['visits'][0]['secs']==265,D['count'])
beat(v,1);ok('back within half an hour is the same visit',st()['visits'][0]['visits']==1)
sql("UPDATE devices SET last_at=now()-interval '31 minutes'");beat(v,1);D=st();ok('later is a new one',D['visits'][0]['visits']==2 and D['visits'][0]['b0']==1 and D['count']['all']==1,D['visits'])

# ---------- signing in during a visit ----------
g=S(ua=AN);beat(g,40,['way'],dict(model='SM-S928B',pv='15.0.0',touch=5,screen=[1440,3120]));p=st();r=g.post(B+'login',json=dict(username='worker'+T,password='own-pass-99'));assert r.ok;beat(g,30,['share']);D=st();o={x['signed']:x for x in D['visits']};d=D['devices'][0]
ok('the visit goes over to the other side',o[False]['visits']==2 and o[False]['way']==0 and (o[True]['visits'],o[True]['secs'],o[True]['b1'],o[True]['way'],o[True]['share'])==(1,70,1,1,1),D['visits'])
ok('with the account, and the phone by name',(d['who'],d['name'],d['kind'],d['system'])==('worker'+T,'Samsung Galaxy S24 Ultra','Android phone','Android 15'),d)
g.post(B+'logout');beat(g,1);D=st();ok('signed out: a visitor again, the visit stays one',D['devices'][0]['who'] is None and sum(x['visits'] for x in D['visits'])==3,D['visits'])
for ua,dd,want in((WI,dict(pv='15.0.0'),('Windows computer','Windows 11','Edge')),(MC,dict(touch=5),('iPad','iPadOS 26','Safari')),(MC,dict(touch=0),('Mac','macOS','Safari')),('<b>x</b>',dict(model='<img src=x>',screen=['a',1]),('Other device','','Other browser'))):
  beat(S(ua=ua),1,d=dd);d=st()['devices'][0];ok('kind: '+want[0],(d['kind'],d['system'],d['browser'])==want,d)

# ---------- what is kept of a visitor ----------
cols=sql("SELECT string_agg(column_name,' ') FROM information_schema.columns WHERE table_name IN('devices','device_days','visit_days','hit_hours')");ok('no place for an internet address or a position',not re.search(r'\b(ip|address|lat|lng|x|y|words|query)\b',cols),cols)
allrows=''.join(sql(f'SELECT * FROM {t}') for t in('devices','device_days','visit_days','hit_hours'));ok('and none is there','127.0.0.1' not in allrows and '::1' not in allrows)

# ---------- hits and data ----------
v2=S();beat(v2,1,d={});m=v2.get(B+'map');h0=st();[v2.get(B+'map') for _ in range(5)];v2.get(B+'nothing-here');D=st();x,y=D['data'][0],h0['data'][0];ok('hits are counted, failed ones apart',x['hits']-y['hits']>=6 and x['failed']-y['failed']==1,(y,x))
d=D['devices'][0];ok('also for the device',d['hits']>=7 and d['sent']>50000,d);ok('data of the map',D['kinds']['map']-h0['kinds']['map']>50000,(h0['kinds'],D['kinds']));ok('sums fit',abs(sum(D['kinds'].values())-D['data'][0]['sent'])<2,D['kinds']);ok('hours only of today',len(D['hours'])>=1 and st(30).get('hours') is None)
t0=time.time();[beat(v2,1) for _ in range(60)];ok('one sign of life costs little: %d ms'%((time.time()-t0)/60*1000),time.time()-t0<3);ok('and is not a hit',st()['data'][0]['hits']-x['hits']<5)

# ---------- one device, Excel ----------
i=next(d['id'] for d in D['devices'] if d['kind']=='iPhone' and d['home']);o=a.get(B+f'stats/device/{i}?p=7').json();ok('one device',o['screen']=='1179 x 2556' and o['list'][0]['visits']==2 and o['version'],o);ok('an unknown one',a.get(B+'stats/device/999999').status_code==404)
for of in('','&of=devices'):
  r=a.get(B+'stats.xlsx?p=30'+of);z=zipfile.ZipFile(io.BytesIO(r.content));ok('Excel'+of,r.ok and any('sheet1' in n for n in z.namelist()) and '.xlsx' in r.headers['Content-Disposition'])

# ---------- the server itself ----------
time.sleep(5);x=st()['server'];n=x['now'];ok('the server itself',set(x['of'].values())<={'container','machine'} and 0<n['mem']<n['memAll'] and 0<n['disk']<n['diskAll'] and n['cores']>=1,x)
ok('processor and load',n['cpu'] is None or 0<=n['cpu']<=100,n);ok('kept by the hour',len(x['last'])==24 and x['last'][-1]['mem']>0 and x['days'][-1]['memTop']>=x['days'][-1]['mem'] and len(x['week']['cpu'])==7,x)

# ---------- after a year, a deleted account, public off ----------
old=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(days=400)).date();sql(f"INSERT INTO devices(key_hash,kind,last_at,first_at) VALUES('\\x00','iPhone','{old}','{old}')");sql(f"INSERT INTO visit_days(day,signed,visits) VALUES('{old}',false,5)")
sql("DELETE FROM devices WHERE last_at<now()-make_interval(days=>366)");D=st(365);ok('the totals of old days stay, the device is forgotten',D['since']==str(old) and sql(f"SELECT count(*) FROM devices WHERE last_at<'{old}'::date+1")=='0')
a.put(B+'public',json=dict(on=False));ok('closed to the public: visitors are not counted',v.post(B+'beat',json=dict(s=1)).status_code==409 and beat(w,1,d={})=={});a.put(B+'public',json=dict(on=True))
u=next(x['id'] for x in a.get(B+'users').json() if x['username']=='worker'+T);r=a.delete(B+f'users/{u}');D=st();ok('someone was taken away: the page still works',st()['count']['all']>0,r.text)

# ---------- in a real browser ----------
for t in('devices','visit_days','hit_hours'):sql(f'DELETE FROM {t}')
with sync_playwright() as pw:
  b=pw.chromium.launch();err=[]
  def app(user=None,size=(390,844)):
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),is_mobile=size[0]<900,has_touch=size[0]<900);g=c.new_page();g.on('pageerror',lambda e:err.append(str(e)));g.B=[];g.on('request',lambda r:r.url.endswith('/api/beat') and g.B.append(json.loads(r.post_data)))
    if user:assert c.request.post(B+'login',data=dict(username=user,password='admin-pass-1'),headers={'X-App':'1'}).ok
    c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g.goto(H);return g
  g=app();g.get_by_text('Accept',exact=True).wait_for();g.wait_for_timeout(6000);ok('nothing is counted before Accept',g.B==[] and st()['count']['all']==0,g.B)
  g.get_by_text('Accept',exact=True).click();g.wait_for_timeout(4500);D=st();ok('after Accept it is',D['count']['here']==1 and D['visits'][0]['visits']==1,(g.B,D['count']))
  z=g.get_by_text('Not now');z.count() and z.first.click();q=g.locator('input[type=search],#q,.sr input').first;q.fill('zz secret words');g.wait_for_timeout(500)
  g.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))");g.wait_for_timeout(1500);D=st();ok('closed: outside, and that a search was made',D['count']['here']==0 and D['visits'][0]['search']==1 and g.B[-1].get('gone'),(g.B,D['visits']));ok('the words stay on the phone','secret' not in json.dumps(g.B),g.B)
  g.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");g.wait_for_timeout(1000);D=st();ok('opened again: the same visit',D['count']['here']==1 and D['visits'][0]['visits']==1)
  k=len(g.B);g.reload();g.wait_for_timeout(5000);D=st();ok('loaded again: same device, same visit',D['count']['all']==1 and D['visits'][0]['visits']==1 and len(g.B)>k,D['count']);ok('visitors have no Statistics',not g.get_by_text('Statistics').count())
  for size in((390,844),(1440,1000)):
    o=app('admin01',size);o.wait_for_timeout(5000);z=o.get_by_text('Not now');z.count() and z.first.click();u=o.evaluate("document.querySelector('script[src]').src.replace(/app\\.js.*/,'stats.js')");o.evaluate("u=>import(u).then(m=>m.statistics())",u);o.get_by_text('Counting started on').wait_for();n=str(size[0])
    if size[0]<900:
      for t in('Devices','Time','Internet','Server','Overview'):o.locator('.qsg9').get_by_text(t,exact=True).click();o.wait_for_timeout(200)
      o.locator('.qsx9 select').select_option('365');o.wait_for_timeout(700);o.locator('.qsg9').get_by_text('Devices',exact=True).click();o.locator('.qdl9 button').first.click()
    else:o.locator('.qsx9').get_by_text('Today').click();o.wait_for_timeout(700);ok('the server is on the page',o.get_by_text('Processor',exact=True).count()==1 and o.locator('.qwo9').count()>=4);o.locator('.qdt9 tbody button').first.click()
    o.get_by_text('First time').wait_for();ok('one device on the screen, '+n,o.get_by_text('App version').count()==1);w8=o.evaluate("document.querySelector('#page').scrollWidth-document.querySelector('#page').clientWidth");ok('nothing sticks out, '+n,w8<=1,w8)
  ok('no errors in the browser',not err,err);b.close()
# The pieces of the map (2.16.0): sent, still on the phone, slowed down, refused.
x=st()['pieces'];z=S();z.headers['X-App']='1';beat(z,1,d={});beat(z,1,p=7);r=S().get(B+'map?p=1');requests.get(B+'map');y=st()['pieces'];D9=lambda q:next(iter(q['days'][-1:]),dict(sent=0,saved=0,stopped=0));ok('pieces: how many there are',y['cut'] and y['cut']['n']>20 and y['cut']['b']>1e5,y['cut']);ok('pieces: from the phone, and refused',D9(y)['saved']-D9(x)['saved']==7 and D9(y)['stopped']-D9(x)['stopped']==1,(x['days'],y['days']))
ok('the limit for one place',any(S().post(B+'beat',json=dict(s=0,d={})).status_code==429 for _ in range(320)))
print('Statistics:','good' if not bad else f'{bad} BAD');sys.exit(bad>0)
