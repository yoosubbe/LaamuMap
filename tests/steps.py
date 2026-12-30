# Steps for each island, the list of changes and going back (2.24.0), on a new map with isles.json and its real place, after setup_fresh.py. All drives are invented.
#   FM_SQL="<runs one line of SQL>" steps.py [SHOTS=folder for pictures]
import json,math,os,shlex,subprocess,sys,uuid,requests
U=os.environ.get('FM_URL','http://localhost:8080')+'/';B=U+'api/';bad=n0=0;OUT=os.environ.get('SHOTS')
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:700])
def sql(s):
  r=subprocess.run(shlex.split(os.environ['FM_SQL'])+[s],capture_output=True,text=True);assert r.returncode==0,r.stderr;return r.stdout.strip()
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
a=S('admin01','admin-pass-1');T=str(uuid.uuid4().int)[:5];M=a.get(B+'map').json();ID={i['name']:i['id'] for i in M['islands']};I=ID['Isdhoo'];K=ID['Kalaidhoo'];G=ID['Gan']
sql('DELETE FROM drives');sql('DELETE FROM driven_roads');sql('DELETE FROM map_moves');sql('DELETE FROM island_steps');sql('UPDATE locations SET auto=NULL');sql('UPDATE drawings SET fit=false');sql("DELETE FROM settings WHERE key='drives_no'")
def st(i=I):return next(x for x in a.get(B+'steps').json()['isles'] if x['id']==i)
def ch(i=I):return a.get(B+f'steps/{i}/changes').json()
def put(i=I,s=a,**k):return s.put(B+f'steps/{i}',json=k)
def back(keys,i=I,s=a,**k):return s.post(B+f'steps/{i}/back',json=dict(keys=keys,**k))
def road(i=None):return json.loads(sql(f"SELECT coalesce(json_agg(json_build_object('id',id,'p',points,'held',held,'wish',wish) ORDER BY id),'[]') FROM driven_roads"))
def asks(s=a):r=s.get(B+'steps/asks');assert r.ok,r.text;return r.json()['asks']
ok('at the start nobody checked anything',all(not x['steps'] and x['changes']==0 for x in a.get(B+'steps').json()['isles']));ok('the nine islands go on by themselves, Fonadhoo and Gan ask',st(I)['auto'] and not st(1)['auto'] and not st(G)['auto'])
# A straight road of 300 m in the middle of an island, driven again and again a little beside it.
def mid(i):c=json.loads(sql(f'SELECT coast FROM locations WHERE id={i}'));return [sum(p[k] for p in c)/len(c) for k in(0,1)]
def way(i,dy=0,off=0,rev=False):
  la,lo=mid(i);m=1/110580;L=[[la+(dy+off)*m,lo+(x-150)*m] for x in range(0,301,10)];return L[::-1] if rev else L
import time
slow=[]
def drive(i,dy=0,off=0,rev=False,new=False):
  t=way(i,dy,off,rev);t0=time.time();r=a.post(B+'drives',json=dict(track=[[*p,n*2] for n,p in enumerate(t)],roads=[dict(p=t,w=6,seen=True)] if new else [],found={}));assert r.ok,r.text;slow.append(time.time()-t0);return r.json()
def lat(r):return (sum(p[0] for p in r['p'])/len(r['p'])-mid(I)[0])*110580
drive(I,new=True);ok('a new road is no change',ch()==[],ch())
for r in(False,True,False,True):drive(I,off=4,rev=r)
L=ch();ok('the road changed by itself and is in the list, once for this day',len(L)==1 and L[0]['kind']=='road' and L[0]['auto'] and 1<L[0]['metres']<5,L);ok('counted for its island only',st()['changes']==1 and st(K)['changes']==0)
R=road()[0];r=back([L[0]['key']],one=True);ok('undo one',r.ok and ch()==[],r.text);R1=road()[0];ok('the road is back and waits',abs(lat(R1))<.6 and R1['held'],R1);ok('a second time: no',back([L[0]['key']],one=True).status_code==409)
drive(I,off=4);drive(I,off=4,rev=True);ok('it does not change by itself again',abs(lat(road()[0]))<.6 and ch()==[]);Q=[x for x in asks() if x['isle']==I];ok('it asks',len(Q)==1 and Q[0]['kind']=='road' and Q[0]['step']=='roads' and not Q[0]['checked'] and 'moved up to' in Q[0]['say'],Q)
k=Q[0]['key'];ok('Leave it',a.post(B+'steps/answer',json=dict(key=k)).ok and not asks());drive(I,off=4);ok('not after one more drive',not asks());drive(I,off=4,rev=True);ok('but after two',len(asks())==1);ok('Approve',a.post(B+'steps/answer',json=dict(key=k,yes=True)).ok and not asks() and lat(road()[0])>2.5,road());L=ch();ok('with the yes in the list',len(L)==1 and not L[0]['auto'] and L[0]['by']=='admin01',L)
# checked, not started, and the switch
ok('checked',put(step='roads',state='ok').ok and st()['steps']['roads']['by']=='admin01');P0=road()[0]['p'];[drive(I,off=9,rev=r) for r in(0,1)*8];ok('a checked road stays',road()[0]['p']==P0);Q=asks();ok('and asks',len(Q)==1 and Q[0]['checked'],Q)
put(step='roads',state='none');ok('not started: no question, no change',not asks() and road()[0]['p']==P0);drive(I,off=9);ok('drives are only collected',not asks() and road()[0]['p']==P0);put(step='roads',state='work');drive(I,off=9,rev=True);ok('work on it: it changes',road()[0]['p']!=P0 and len(ch())==2,ch());put(auto=False);P0=road()[0]['p'];[drive(I,off=14,rev=r) for r in(0,1)*14];ok('the switch off: it asks',road()[0]['p']==P0 and any(x['kind']=='road' for x in asks()));put(auto=True)
for b in(dict(step='x',state='ok'),dict(step='roads',state='x'),{}):ok('bad words',put(**b).status_code==400)
ok('no drawing: cannot be checked',put(i=ID['Kahdhoo'],step='drawing',state='ok').status_code==400)
# blocks: moves that the app writes down itself, here with its own table
W=int(sql(f'SELECT id FROM drawings WHERE location_id={I}'));H=json.loads(sql(f"SELECT json_agg(id ORDER BY id) FROM (SELECT a.id FROM addresses a JOIN plot_shapes p ON p.address_id=a.id AND p.map_version_id=(SELECT id FROM map_versions WHERE is_current) WHERE a.location_id={I} ORDER BY a.id LIMIT 80) x"))
def pts(i):return json.loads(sql(f"SELECT points FROM plot_shapes WHERE address_id='{i}' AND map_version_id=(SELECT id FROM map_versions WHERE is_current)"))
def fake(h,d):sql(f"INSERT INTO map_moves(version,drawing_id,houses,name,dx,dy,metres,off,drives,days,auto) VALUES((SELECT id FROM map_versions WHERE is_current),{W},'[\"{h}\"]','Block at {h}',{d},0,1.2,1.4,7,4,true)")
for h in(H[0],H[30],H[60]):fake(h,.8)
L=ch();ok('blocks and roads in one list, newest on top',[c['kind'] for c in L]==['block']*3+['road']*2 and L[0]['name'].endswith(H[60]) and L[0]['way'] in('east','west','north','south','north-east','north-west','south-east','south-west') and L[0]['spot'],L)
X=[pts(h) for h in(H[0],H[30],H[60])];n=sql('SELECT count(*) FROM map_moves WHERE undone_at IS NOT NULL');sql(f"INSERT INTO map_edits(location_id,drawing_id,made_by,changes,names) VALUES({I},{W},1,1,'[{{\"id\":\"{H[30]}\"}}]')")
r=back([c['key'] for c in L[:3]]);ok('changed by hand in between: nothing goes back, with a clear reason',r.status_code==409 and 'by hand' in r.json()['error'] and len(ch())==5 and [pts(h) for h in(H[0],H[30],H[60])]==X,r.text);sql('DELETE FROM map_edits WHERE changes=1 AND location_id=%d'%I)
ok('only what the page showed',back([L[1]['key'],L[2]['key']]).status_code==409);r=back([c['key'] for c in L[:4]]);ok('four steps back',r.ok and r.json()['n']==4 and [c['key'] for c in ch()]==[L[4]['key']],r.text);ok('the blocks are back',all(pts(h)!=x for h,x in zip((H[0],H[30],H[60]),X)));ok('one line in the history',any(e['action']=='Went back on the map' for e in a.get(B+'history').json()))
# who may
def new(n,**k):
  r=a.post(B+'users',json=dict(username=n,password='first-pass-1',**k));assert r.ok,r.text;S(n,'first-pass-1').post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return S(n)
g=a.post(B+'groups',json=dict(name='map'+T,isles=[K],rights=['map'],people=[])).json()['id'];one=new('kala'+T,groups=[g]);no=new('none'+T,rights=['edit']);V=requests.Session();V.headers['X-App']='1'
ok('only the own island',[x['id'] for x in one.get(B+'steps').json()['isles']]==[K] and asks(one)==[] and one.get(B+f'steps/{I}').status_code==403 and one.get(B+f'steps/{I}/changes').status_code==403 and put(s=one,step='roads',state='ok').status_code==403 and back([L[4]['key']],s=one).status_code==403);ok('and it works there',put(i=K,s=one,step='roads',state='ok').ok)
[drive(I,off=14,rev=r) for r in(0,1)*3];put(step='roads',state='ok');[drive(I,off=20,rev=r) for r in(0,1)*20];q=asks();ok('a question of another island is not for them',len(q)>0 and one.post(B+'steps/answer',json=dict(key=q[0]['key'],yes=True)).status_code==403,q)
for s,c in((no,403),(V,401)):ok(f'others: {c}',all(s.get(B+u).status_code==c for u in('steps','steps/asks',f'steps/{I}',f'steps/{I}/changes')))
ok('visitors learn nothing of steps',not any(w in V.get(B+'map').text+V.get(B+'state').text for w in('"steps"','wish','held')))
r=a.get(B+f'steps/{I}').json()['roads'];ok('roads of an island',r['all']>30 and r['drives']>10 and r['days']==1 and len(r['missing'])>0,{**r,'missing':0})

# ---------- the pages ----------
for h in(H[0],H[30],H[60]):fake(h,.8)
sql("UPDATE map_moves SET at=now()-interval '2 days' WHERE name='Block at %s' AND undone_at IS NULL"%H[0])
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch();E=[]
  c=b.new_context(viewport=dict(width=402,height=874),is_mobile=True,has_touch=True,device_scale_factor=2 if OUT else 1,service_workers='block');c.set_default_timeout(9000);c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9))");c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});g=c.new_page();g.on('pageerror',lambda e:E.append(str(e)));g.goto(U);g.wait_for_timeout(2500)
  def sh(n):
    g.wait_for_timeout(500)
    if OUT:g.screenshot(path=f'{OUT}/{n}.png')
  def has(t):return g.get_by_text(t,exact=False).filter(visible=True).count()>0
  def bk():g.get_by_role('button',name='Back').first.click();g.wait_for_timeout(1500)
  g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await(await import(`/v/${B}/islands.js`)).islandsPage(()=>{})}");g.wait_for_timeout(3500);ok('all islands with their steps',g.locator('.st9').count()==len(ID) and has('for approval') and has('No drawing yet'));sh('st1')
  g.locator('.st9',has_text='Isdhoo').first.click();g.wait_for_timeout(3000);ok('one island',has('Working on now') and has('May adjust by itself') and has('What is missing') and has('4 changes') and has('Checked'));sh('st2')
  g.locator('.it',has_text='See them or go back').click();g.wait_for_timeout(500);ok('the changes',g.locator('.chl9 .nmr').count()==4 and g.locator('.bk9').count()==3);sh('st3');g.get_by_role('button',name='Show').first.click();g.wait_for_timeout(1200);ok('on the map',g.locator('.stp8').count()==1);sh('st4');g.get_by_text('Back to the list').click();g.wait_for_timeout(700)
  g.get_by_role('button',name='3 steps').click();ok('what goes and what stays',has('These are undone') and has('This stays'));sh('st5');g.get_by_role('button',name='Cancel').click();g.wait_for_timeout(600);g.locator('.bk9').first.click();ok('between two changes',has('Go back 1 step?'));g.get_by_role('button',name='Go back 1 step').click();g.wait_for_timeout(2500);ok('gone back',g.locator('.chl9 .nmr').count()==3 and len(ch())==3)
  g.locator('.nm9').first.click();g.get_by_role('button',name='Undo only this one').click();g.wait_for_timeout(2500);ok('only this one',len(ch())==2);bk()
  g.locator('.it',has_text='Roads').first.click();ok('a step',has('How sure is it?') and has('Checked by you'));sh('st6');g.get_by_text('Show the roads').click();g.wait_for_timeout(1200);sh('st7');g.get_by_text('Back to the list').click();g.get_by_role('radio',name='Not started').click();g.wait_for_timeout(1500);ok('chosen',st()['steps']['roads']['state']=='none' and not has('Checked by you'));g.get_by_role('radio',name='Checked').click();g.wait_for_timeout(1500);bk();g.wait_for_timeout(1500)
  drive(I,off=20);g.get_by_role('button',name='Look').first.click() if g.get_by_role('button',name='Look').count() else g.locator('.it',has_text='for approval').first.click();g.wait_for_timeout(2500);ok('waiting',has('Waiting for approval') and has('Not moved yet') and g.locator('.nowt svg').count()>0);sh('st8');g.get_by_role('button',name='Approve').last.click();g.wait_for_timeout(3000);ok('approved',not has('Not moved yet') and len(ch())==3,ch())
  ok('no errors in the pages',not E,E);b.close()
print('saving a drive took at most',round(max(slow),1),'s, mostly',round(sorted(slow)[len(slow)//2],1));print(n0-bad,'of',n0,'ok');sys.exit(bad>0)
