# Free accounts and limits for a day (after 2.24.0), on a new map after setup_fresh.py. Everything filled in is invented.
#   FM_SQL="<runs one line of SQL>" free.py          the server
#   FM_SQL="<...>" free.py pages                      the pages on a phone (SHOT=<folder> saves pictures)
import os,re,subprocess,shlex,sys,threading,uuid,requests
U=os.environ.get('FM_URL','http://localhost:8080')+'/';B=U+'api/';bad=n0=0;PW='own-pass-99'
IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:600])
def sql(s):
  r=subprocess.run(shlex.split(os.environ['FM_SQL'])+[s],capture_output=True,text=True);assert r.returncode==0,r.stderr;return r.stdout.strip()
def V():s=requests.Session();s.headers.update({'X-App':'1','User-Agent':IPH});return s
def S(u,p=PW):s=V();s.last=s.post(B+'login',json=dict(username=u,password=p));return s
a=S('admin01','admin-pass-1');assert a.last.ok;T=str(uuid.uuid4().int)[:5]
def reg(n,s=None,**k):s=s or V();s.last=s.post(B+'register',json={**dict(username=n,password=PW,terms=True),**k});return s
def acc(**k):r=a.put(B+'access',json=k);assert r.ok,r.text;return r.json()
def st(s):return s.get(B+'state').json()
def us(n):return next((u for u in a.get(B+'users').json() if u['username']==n),None)
def free():return next(g for g in a.get(B+'groups').json() if g.get('free'))
def fput(**k):return a.put(B+f"groups/{free()['id']}",json=k)
def use(s,w,i):return s.post(B+'use',json=dict(what=w,id=i))
def new(n,**k):
  r=a.post(B+'users',json=dict(username=n,password='first-pass-1',**k));assert r.ok,(n,r.text);s=S(n,'first-pass-1');assert s.post(B+'password',json=dict(old='first-pass-1',password=PW)).ok;s.id=r.json()['id'];return s
acc(who='all',offer=False,approve=False,day=dict(search=None,way=None,open=None));fput(day=dict(search=20,way=10,open=None),limit=2)
MAP=a.get(B+'map').json();HS=[u['id'] for u in MAP['shapes'] if u['h'] and not u['g']][:60]

if 'pages' not in sys.argv:
  # ---------- as before, until something is chosen ----------
  s=st(V());ok('nothing about accounts for visitors before',s['public'] and not s.get('join') and 'caps' not in s and 'offer' not in s and 'account' not in s,s)
  ok('no registering',reg('early'+T).last.status_code==403 and V().post(B+'register/name',json=dict(username='early'+T)).status_code==403)
  t0=V().get(B+'terms').json()['terms'];ok('the terms do not speak of it','ree account' not in t0)
  # ---------- offered beside the public map ----------
  acc(offer=True);s=st(V());ok('offered, with its numbers',s['join'] and s['offer']==dict(search=20,way=10),s);v0=s['first']['v'];ok('the terms say it',V().get(B+'terms').json()['terms'].startswith(t0) and 'Free accounts' in V().get(B+'terms').json()['terms'])
  f=reg('Free'+T);ok('an account',f.last.ok and f.last.json()=={},f.last.text);s=st(f);ok('signed in at once',s['account']==dict(username='Free'+T,prefs={},state='on') and not s.get('user') and s['caps']==dict(search=20,way=10) and not s.get('join') and 'offer' not in s,s);ok('no version for it','version' not in s)
  c=next(x for x in f.cookies if x.name!='lm_v');ok('it stays signed in 90 days',c.expires and c.has_nonstandard_attr('HttpOnly'));u=us('Free'+T);ok('it is in the free group',u['free'] and u['registered'] and u['approved'] and u['rights']==[] and u['groups']==[],u)
  # ---------- the same answers as a visitor ----------
  v=V();G=sorted({m for d,_,L in os.walk(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','main-app','app')) if 'node_modules' not in d and 'public' not in d for x in L if x.endswith('.js') for m in re.findall(r"on\('GET', '([^']+)'",open(os.path.join(d,x),encoding='utf8').read())});P={r'(p\\d+)':HS[0],r'b(\\d{1,9})':'b1',r'(\\d{1,15})':'1',r'([0-9a-f-]{36})':str(uuid.uuid4()),r'(\\d{6})':'100001',r'\\.xlsx':'.xlsx'};own={'devices','limits','state'};n=0
  for g in G:
    p=g
    for k,w in P.items():p=p.replace(k,w)
    if p in own or '(' in p:continue
    x,y=v.get(B+p),f.get(B+p);n+=1;good=x.content==y.content and x.status_code==y.status_code if x.ok else y.status_code in(x.status_code,403);ok('same as a visitor: '+p,good,(x.status_code,y.status_code,y.text[:200]))
  ok('really many',n>20,n);x,y=st(v),st(f);d={k for k in {*x,*y} if x.get(k)!=y.get(k)};ok('only these are different in the state',d<={'join','offer','caps','account','search'},d)
  ids=[('PUT','public',dict(on=False)),('PUT','access',dict(who='own')),('POST','users',dict(username='xx'+T,password='first-pass-1')),('POST','groups',dict(name='x',kind='limits',limit=3)),('PUT',f"users/{u['id']}",dict(rights=['people'])),('GET','gmap',None),('GET','users',None),('GET','groups',None),('GET','stats',None),('GET','history',None),('GET','leftover',None)]
  for m,p,b in ids:r=f.request(m,B+p,json=b);ok(f'closed for it: {m} {p}',r.status_code==403,(r.status_code,r.text));ok('a visitor gets 401',v.request(m,B+p,json=b).status_code==401)
  ok('its own things work',f.get(B+'devices').ok and f.get(B+'limits').ok and f.put(B+'prefs',json=dict(dark='on')).status_code in(200,204,400),f.get(B+'devices').text)
  # ---------- names ----------
  j=lambda n:V().post(B+'register/name',json=dict(username=n)).json();ok('a free name',j('nobody'+T)=={'ok':True});r=j('free'+T);ok('taken, whatever the capitals',r['taken'] and len(r['ideas'])==3 and len(set(r['ideas']))==3,r)
  ok('the ideas are free and near it',all(j(x)=={'ok':True} and x.startswith('free'+T) for x in r['ideas']),r);r=j('admin01');ok('of someone who runs the map: nothing more is said',set(r)<={'taken','ideas','error'},r)
  r=reg('free'+T).last;ok('registering a taken one: with ideas',r.status_code==409 and r.json()['taken'] and len(r.json()['ideas'])==3,r.text);n1=r.json()['ideas'][0];w=reg(n1);ok('a tapped idea works',w.last.ok and st(w)['account']['username']==n1);r=j('free'+T);ok('then others are offered',n1 not in r['ideas'],r)
  for x in('admin','LaamuMaps','Support1','a','x'*41,'a b'):ok('refused as a name: '+x[:12],V().post(B+'register/name',json=dict(username=x)).status_code==400)
  long='y'*(40-len(T))+T;r=reg(long).last;ok('a long one',r.ok,r.text);r=j(long);ok('ideas for a long one fit',all(len(x)<=40 and j(x)=={'ok':True} for x in r['ideas']) and r['ideas'],r)
  ok('a short password',reg('p'+T,password='short').last.status_code==400);ok('without the terms',reg('p'+T,terms=False).last.status_code==400);ok('neither was made',us('p'+T) is None)
  R=[];Q=[threading.Thread(target=lambda:R.append(reg('same'+T).last)) for _ in range(5)];[x.start() for x in Q];[x.join() for x in Q];ok('five want the same name at once',sorted(x.status_code for x in R)==[200,409,409,409,409] and all(x.json().get('ideas') for x in R if not x.ok),[x.text for x in R])
  m=V();L=[reg(f'many{i}x'+T,m).last.status_code for i in range(7)];ok('one browser cannot make many',L[0]==200 and L[-1]==429,L)
  ok('no rights can be sent along',reg('sly'+T,rights=['people'],groups=[1],approved=True,limits={'search':0}).last.ok and us('sly'+T)['rights']==[] and us('sly'+T)['day']=={})
  # ---------- limits for a day ----------
  sql("DELETE FROM day_uses");fput(day=dict(search=3,way=2,open=2));L=[use(f,'search',x) for x in('p1','p2','p1','p3','p4')];ok('three, and the same one again is free',[x.status_code for x in L]==[200,200,200,200,429] and [x.json().get('left') for x in L]==[2,1,1,0,None],[x.text for x in L]);ok('it says which and how many',L[-1].json()['over']=='search' and L[-1].json()['max']==3,L[-1].text);ok('one that was used stays open',use(f,'search','p2').ok)
  r=f.get(B+'limits').json();ok('used today',r=={'search':dict(max=3,used=3),'way':dict(max=2,used=0),'open':dict(max=2,used=0)},r);ok('the people page knows it',us('Free'+T)['used']==dict(search=3),us('Free'+T))
  L=[f.get(B+'way/'+x).status_code for x in(HS[0],HS[1],HS[0],HS[2])];ok('directions',L==[200,200,200,429],L);L=[f.get(B+'address/'+x).status_code for x in(HS[0],HS[1],HS[0])];ok('houses',L==[200]*3,L);far=[f.get(B+'address/'+x).status_code for x in HS[2:14]];ok('houses stop',429 in far,far)
  ok('others have their own numbers',use(w,'search','p9').json()['left']==2);ok('the map itself goes on',f.get(B+'map').status_code==200)
  ok('visitors have no limit',all(use(V(),'search',f'p{i}').json()=={'left':None} for i in range(30)));fput(day=dict(search=5));ok('a higher limit counts at once',use(f,'search','p4').json()['left']==1);fput(day=dict(search=1));r=[use(f,'search','p5').status_code,use(f,'search','p1').status_code,f.get(B+'limits').json()];ok('a lower one too',r[:2]==[429,200] and r[2]['search']==dict(max=1,used=1),r)
  i=us('Free'+T)['id'];ok('own limit above',a.put(B+f'users/{i}',json=dict(day=dict(search=6))).ok and use(f,'search','p6').json()['left']==1,us('Free'+T));a.put(B+f'users/{i}',json=dict(day=dict(search=0)));ok('no limit for one',use(f,'search','p7').json()=={'left':None} and 'search' not in st(f)['caps']);a.put(B+f'users/{i}',json=dict(day=dict(search=None)));ok('as the group again',use(f,'search','p8').status_code==429 and us('Free'+T)['day']=={})
  x=a.post(B+'groups',json=dict(name='more'+T,kind='limits',day=dict(search=9)));ok('another group only with a day limit',x.ok,x.text);x=x.json()['id'];a.put(B+f'users/{i}',json=dict(limitGroups=[x]));ok('the highest group counts, and it stays in the free one',f.get(B+'limits').json()['search']['max']==9 and us('Free'+T)['free'],us('Free'+T));a.put(B+f'groups/{x}',json=dict(remove=True))
  fput(day=dict(search=6));R=[];Q=[threading.Thread(target=lambda k:R.append(use(w,'search',f'p{50+k}').status_code),args=(k,)) for k in range(12)];[q.start() for q in Q];[q.join() for q in Q];ok('twelve at once with five left',sorted(R)==[200]*5+[429]*7,R)
  sql("UPDATE day_uses SET day=day-1");ok('a new day',use(w,'search','p70').json()['left']==5)
  for k in(1000,-1,0,1.5,'x'):ok(f'a group cannot have {k}',fput(day=dict(search=k)).status_code==400)
  ok('nothing readable is kept',sql("SELECT count(*) FROM day_uses WHERE length(place)<>24")=='0');ok('bad things',use(f,'other','p1').status_code==400 and use(f,'search','x').status_code==400)
  # visitors
  acc(day=dict(search=2));v=V();ok('visitors get theirs',st(v)['caps']==dict(search=2));L=[use(v,'search',x).status_code for x in('p1','p2','p1','p3')];ok('counted by the browser',L==[200,200,200,429],L);ok('another browser has its own',use(V(),'search','p1').ok);s4=new('staff'+T,rights=['seephotos']);ok('people with rights are not visitors',use(s4,'search','p1').json()=={'left':None} and 'caps' not in st(s4));acc(day=dict(search=None));ok('and gone again','caps' not in st(V()))
  # ---------- the group ----------
  g=free();ok('it cannot be removed',fput(remove=True).status_code==400 and free()['id']==g['id']);fput(name='Other');ok('its name stays',free()['name']==g['name']);ok('people stay when they are not sent',len(free()['people'])==len(g['people']))
  ok('people with rights cannot be put in',fput(add=[s4.id]).status_code==400 and s4.id not in free()['people'],fput(add=[s4.id]).text);h=new('hand'+T,rights=[]);ok('someone without rights is an account like before',st(h)['user'] and not us('hand'+T).get('free'));ok('put in by hand',fput(add=[h.id]).ok and st(h).get('account',{}).get('state')=='on',st(h));ok('taken out by hand',fput(drop=[h.id]).ok and st(h).get('user'));ok('who registered cannot be taken out',fput(drop=[i]).status_code==400)
  a.put(B+f'users/{i}',json=dict(rights=['seephotos']));s=st(f);ok('with a right it is a normal account',s.get('user') and 'account' not in s and 'caps' not in s and not us('Free'+T).get('free') and i not in free()['people'],s);a.put(B+f'users/{i}',json=dict(rights=[]));ok('without it, free again',st(f)['account']['state']=='on' and i in free()['people'])
  gr=a.post(B+'groups',json=dict(name='rights'+T,isles=[1],rights=['seephotos'],people=[i])).json()['id'];ok('also with a group',st(f).get('user') and i not in free()['people']);a.put(B+f'groups/{gr}',json=dict(remove=True));ok('group gone: free again',st(f).get('account') and i in free()['people'])
  # ---------- who can use the map ----------
  acc(who='free');s=st(V());ok('must register: visitors see nothing',not s['public'] and s['join'] and not s.get('map') and not s.get('location') and not s.get('modules') and V().get(B+'map').status_code==401 and V().get(B+'address/'+HS[0]).status_code==401,s);ok('a free account does',f.get(B+'map').ok and st(f)['public']);ok('a new one too',reg('later'+T).last.ok);ok('people with rights go on',s4.get(B+'map').ok);ok('settings page',a.get(B+'access').json()['who']=='free')
  acc(who='own');s=st(f);ok('only added people: free accounts are closed',s['account']['state']=='closed' and not s['public'] and f.get(B+'map').status_code==403 and f.get(B+'way/'+HS[0]).status_code==403,(s,f.get(B+'map').text));ok('and no new ones',not st(V()).get('join') and reg('no'+T).last.status_code==403);fput(add=[h.id]);ok('one put in by hand still comes in',h.get(B+'map').ok);fput(drop=[h.id]);a.put(B+'public',json=dict(on=False));ok('people with rights go on here too',s4.get(B+'map').ok);a.put(B+'public',json=dict(on=True));ok('the older switch still works',a.get(B+'access').json()['who']=='all')
  # ---------- approval ----------
  acc(who='free',approve=True);w=reg('wait'+T);ok('it waits',w.last.ok and w.last.json().get('waiting') and st(w)['account']['state']=='waiting' and not st(w)['public'] and w.get(B+'map').status_code==403 and use(w,'search','p1').status_code==403,(w.last.text,st(w)));i=us('wait'+T)['id'];ok('others go on',f.get(B+'map').ok);acc(who='all');ok('waiting on a public map: like every visitor',w.get(B+'map').ok and st(w)['public'] and st(w)['account']['state']=='waiting');acc(who='free');ok('approved',a.put(B+f'users/{i}',json=dict(approved=True)).ok and st(w)['account']['state']=='on' and w.get(B+'map').ok);acc(approve=False)
  a.put(B+f'users/{i}',json=dict(active=False));ok('turned off',not st(w).get('account') and w.get(B+'map').status_code==401);a.put(B+f'users/{i}',json=dict(active=True))
  # ---------- devices, history, who may ----------
  fput(limit=2);L=[S('Free'+T) for _ in range(3)];ok('two devices',L[-1].last.status_code==409 and len(L[-1].last.json()['devices'])==2,[x.last.status_code for x in L])
  m=new('people'+T,rights=['people']);H=a.get(B+'history').json();ok('in the history',any(e['action']=='Free account made' for e in H) and any(e['action']=='Who can use the map' for e in H),[e['action'] for e in H][:9]);ok('settings are not for the one with only people',m.get(B+'access').status_code==403 and m.put(B+'access',json=dict(who='all')).status_code==403);ok('one with only people may set the limits',m.put(B+f"groups/{free()['id']}",json=dict(day=dict(way=4))).ok and free()['day']['way']==4)
  ok('someone with less cannot limit the first person',m.put(B+f"users/{us('admin01')['id']}",json=dict(day=dict(search=1))).status_code==403)
  acc(who='all',offer=False);fput(day=dict(search=20,way=10,open=None),limit=2)
  print(f'{n0-bad} of {n0} right');sys.exit(bad>0)
else:
  from playwright.sync_api import sync_playwright
  sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import ui
  SHOT=os.environ.get('SHOT');H=[u for u in MAP['shapes'] if u['h'] and not u['g'] and u['en'] and u['en'].isascii() and len(u['en'])>5][:9]
  with sync_playwright() as p:
    b=p.chromium.launch();err=[]
    def phone(w=390,h=844,cook=None):
      c=b.new_context(viewport=dict(width=w,height=h),has_touch=w<900,is_mobile=w<900,device_scale_factor=2 if SHOT else 1,service_workers='block');g=c.new_page();g.set_default_timeout(3000);g.on('pageerror',lambda e:err.append(str(e)));return g
    def shot(g,k):
      if SHOT:g.wait_for_timeout(450);g.screenshot(path=f'{SHOT}/{k}.png')
    def side(g,n):g.wait_for_timeout(300);w=g.evaluate("()=>{const p=document.querySelector('#page');return [document.documentElement.scrollWidth-innerWidth,p?p.scrollWidth-p.clientWidth:0]}");ok(f'{n}: nothing sticks out',max(w)<=1,w)
    def find(g,t):
      if g.locator('#dock input').is_visible():g.locator('#dock input').fill(t)
      g.wait_for_timeout(250);g.locator('.drop .res').first.click();g.wait_for_timeout(700)
    # ---------- must register ----------
    acc(who='free');g=phone();g.goto(U+'h/'+H[0]['id']);g.get_by_text('Make a free account').wait_for();t=g.locator('#cover').inner_text();ok('the start page','LaamuMaps' in t and 'less than a minute' in t and 'Sign in' in t,t);ok('no map behind it',g.locator('#dock input').count()==0);shot(g,'1-start');side(g,'start')
    g.get_by_text('Sign in',exact=True).click();ok('sign-in goes back to the start',g.get_by_role('button',name='Back').count()==1);g.get_by_role('button',name='Back').click();g.get_by_text('Make a free account').click()
    n=g.get_by_label('Username');n.fill('Admin01');g.get_by_text('This username cannot be used').wait_for()
    reg('sunny'+T);n.fill('sunny'+T);g.locator('#say7 .ch9').first.wait_for();I=g.locator('#say7 .ch9').all_inner_texts();ok('ideas for a taken one',len(I)==3,I);shot(g,'2-taken');side(g,'register');g.locator('#say7 .ch9').nth(1).click();g.get_by_text('This username is free.').wait_for();ok('one tap fills it in',n.input_value()==I[1]);shot(g,'3-free')
    g.locator('input[name=password]').fill('short');g.get_by_text('Make my account').click();ok('a short password stays here',g.locator('#cover').inner_text()!='');g.locator('input[name=password]').fill(PW);g.get_by_text('Make my account').click();g.get_by_text('Accept the terms of use first.').wait_for();g.get_by_text('Read',exact=True).click();g.locator('#ovl').get_by_text('Free accounts and daily limits').wait_for();shot(g,'4-terms');g.locator('#ovl').get_by_text('Back').click();ok('reading does not tick it',not g.locator('input[name=terms]').is_checked());g.locator('input[name=terms]').check()
    who=n.input_value();g.get_by_text('Make my account').click();g.locator('#dock input').wait_for();g.wait_for_timeout(1500);ok('the shared house is open',H[0]['en'] in g.locator('#pop').inner_text(),g.locator('body').inner_text()[:300]);ok('the terms do not come again',g.locator('#ovl').count()==0);ok('its letter is in the circle',g.locator('.mnb .av').inner_text()==who[0].upper());shot(g,'5-map')
    # ---------- used up ----------
    fput(day=dict(search=2,way=1,open=None));g.reload();g.wait_for_timeout(1500);g.locator('#pop').get_by_role('button',name='Close').click()
    for h in H[1:3]:find(g,h['en']);ok('found '+str(h['id']),g.locator('#pop').count()==1);g.locator('#pop').get_by_role('button',name='Close').click()
    find(g,H[1]['en']);ok('the same one again',g.locator('#pop').count()==1 and g.locator('.over9').count()==0);g.locator('#pop').get_by_role('button',name='Close').click()
    find(g,H[4]['en']);t=g.locator('.over9').inner_text();ok('used up','No searches left today' in t and 'You used all 2. You get 2 new ones at midnight.' in t and 'Make a free' not in t,t);shot(g,'6-used-up');g.get_by_text('Back to the map').click();ok('nothing opened',g.locator('#pop').count()==0)
    find(g,H[1]['en']);g.get_by_text('Show direction').click();g.locator('#wcd').wait_for();ok('one direction',g.locator('.over9').count()==0);g.wait_for_timeout(500);g.locator('#wcd').get_by_role('button',name='Close').click();g.wait_for_timeout(300);find(g,H[2]['en']);g.get_by_text('Show direction').click();g.locator('.over9').wait_for();ok('no second one','No directions left today' in g.locator('.over9').inner_text() and g.locator('#wcd').count()==0);g.get_by_text('Back to the map').click()
    # ---------- my settings ----------
    ui.opened(g);ok('the menu',who in g.locator('#side').inner_text() and 'Sign out' in g.locator('#side').inner_text());shot(g,'7-menu');g.get_by_role('button',name='My settings').click();g.get_by_text('Used today').wait_for();g.get_by_text('Your devices').wait_for();t=g.locator('#page').inner_text();ok('my settings','Free account' in t and '2 of 2' in t and '1 of 1' in t and 'Starts again at midnight' in t and 'This one' in t and 'Change password' in t,t);shot(g,'8-my-settings');side(g,'my settings')
    g.get_by_role('radio',name='Extra large').click();g.wait_for_timeout(300);side(g,'my settings, large');shot(g,'9-large');g.get_by_role('radio',name='Small').click();g.locator('#page .bk').click()
    # ---------- the owner's pages ----------
    o=phone();o.request.post(B+'login',headers={'X-App':'1'},data=dict(username='admin01',password='admin-pass-1'));o.goto(U);o.wait_for_timeout(1500)
    if o.get_by_text('Not now').count():o.get_by_text('Not now').click()
    ui.menu(o,'Settings');ok('settings says it','People must register' in o.locator('#page').inner_text());o.get_by_text('Public map').first.click();o.get_by_text('Who can open the map?').wait_for();shot(o,'10-public');side(o,'public map');ok('must register is chosen',o.locator('input[value=free]').is_checked());o.locator('input[value=all]').check();o.wait_for_timeout(400);ok('everyone, at once',st(V())['public']);o.get_by_text('Offer a free account too').click();o.wait_for_timeout(400);ok('offered',st(V())['join'])
    o.get_by_text('Limits for visitors').click();o.get_by_text('Each visitor, every day').wait_for();o.get_by_role('switch',name='Limit: Address searches').check();o.get_by_role('switch',name='Limit: Directions').check();o.get_by_label('Directions, more').click();o.get_by_label('Address searches',exact=True).fill('1');o.get_by_label('Address searches',exact=True).blur();shot(o,'11-visitors');side(o,'visitors');o.get_by_role('button',name='Save').click();o.wait_for_timeout(500);ok('limits for visitors',a.get(B+'access').json()['day']==dict(search=1,way=4),a.get(B+'access').json())
    o.get_by_text('Limits for free accounts').click();o.get_by_text('People in this group').wait_for();shot(o,'12-free-group');side(o,'free group');o.get_by_label('Address searches, more').click();o.get_by_role('switch',name='Limit: Houses opened').check();o.get_by_role('button',name='Save').click();o.get_by_text('Who can open the map?').wait_for();ok('limits of the group',free()['day']==dict(search=3,way=1,open=50) and free()['limit']==2,free()['day']);fput(day=dict(open=None));o.locator('#page .bk').click()
    acc(approve=True);w=reg('Waits'+T);o.goto(U);o.wait_for_timeout(900);ui.menu(o,'People and rights');o.get_by_role('tab',name='Free').click();o.get_by_text('Waiting for approval').wait_for();shot(o,'13-free-tab');side(o,'free tab');t=o.locator('#page').inner_text();ok('the free tab','new this week' in t.lower() and 'Registered today' in t and who in t,t);o.get_by_label('Approve Waits'+T).click();o.wait_for_timeout(500);ok('approved with one tap',st(w)['account']['state']=='on')
    o.get_by_role('button',name=who).click();o.get_by_text('Other limits').wait_for();shot(o,'14-person');side(o,'person');ok('the person','Same as the group' in o.locator('#page').inner_text() and '2 of 3' in o.locator('#page').inner_text(),o.locator('#page').inner_text());o.locator('#page').get_by_text('Own limit').first.click();o.get_by_label('Address searches, more').click();o.get_by_role('button',name='Save').click();o.wait_for_timeout(700);ok('own limit saved',us(who)['day']==dict(search=4) and us(who)['free'],us(who)['day']);ok('back in the free tab, with its mark','Own limit' in o.locator('#page').inner_text())
    o.get_by_role('tab',name='People').click();o.wait_for_timeout(300);ok('not between the people',who not in o.locator('#page').inner_text());o.get_by_role('tab',name='Groups').click();o.wait_for_timeout(300);t=o.locator('#page').inner_text();ok('in the groups','Free accounts' in t and 'only limits' in t.lower(),t);shot(o,'15-groups');o.get_by_text('Add a group').click();o.get_by_text('Only limits').click();shot(o,'16-new-group');side(o,'new group')
    # ---------- a visitor with limits ----------
    acc(approve=False);v=phone();v.goto(U);v.get_by_text('Accept',exact=True).click();v.locator('#dock input').wait_for();v.wait_for_timeout(1000)
    if v.get_by_text('Not now').count():v.get_by_text('Not now').click()
    find(v,H[1]['en']);ok('a visitor finds one',v.locator('#pop').count()==1);v.locator('#pop').get_by_role('button',name='Close').click();find(v,H[2]['en']);t=v.locator('.over9').inner_text();ok('then it offers an account','Visitors get 1 a day. A free account gets 3.' in t and 'Make a free account' in t,t);shot(v,'17-visitor');v.locator('.over9').get_by_text('Make a free account').click();v.get_by_label('Username').wait_for();v.locator('#cover .bk').click();ok('back on the map',v.locator('#dock input').is_visible());ui.opened(v);ok('also in the menu',v.locator('#side').get_by_text('Make a free account').count()==1);shot(v,'18-visitor-menu');v.locator('#side').get_by_text('Sign in').click();shot(v,'19-sign-in');ok('also at the sign-in',v.locator('#cover').get_by_text('Make a free account').count()==1)
    # ---------- waiting, closed, signed out ----------
    acc(who='free',approve=True);w='Later'+T;v.locator('#cover').get_by_text('Make a free account').click();v.get_by_label('Username').fill(w);v.locator('input[name=password]').fill(PW);v.locator('input[name=terms]').check();v.get_by_text('This username is free.').wait_for();v.get_by_text('Make my account').click();v.get_by_text('Waiting for approval').wait_for();shot(v,'20-waiting');a.put(B+f"users/{us(w)['id']}",json=dict(approved=True));v.get_by_text('Look again').click();v.locator('#dock input').wait_for();v.wait_for_timeout(800);ok('approved: the map, without the terms again',v.locator('#ovl').count()==0)
    acc(who='own');g.reload();g.get_by_text('The map is closed').wait_for();shot(g,'21-closed');acc(who='free',approve=False);g.get_by_text('Look again').click();g.locator('#dock input').wait_for();ui.opened(g);g.get_by_text('Sign out').click();g.get_by_text('Make a free account').wait_for();ok('signed out: the start page',True)
    # ---------- a computer ----------
    k=phone(1280,800);k.request.post(B+'login',headers={'X-App':'1'},data=dict(username=who,password=PW));k.goto(U);k.wait_for_timeout(1500)
    if k.get_by_text('Accept',exact=True).count():k.get_by_text('Accept',exact=True).click()
    if k.get_by_text('Not now').count():k.get_by_text('Not now').click()
    k.get_by_label('You and your settings').click();t=k.locator('#lay').inner_text();ok('the person on a computer',who in t.lower() and 'My settings' in t and 'Sign out' in t and 'requests' not in t.lower(),t);k.locator('#lay').get_by_text('My settings').click();k.get_by_text('Used today').wait_for();shot(k,'22-computer');side(k,'computer')
    m=phone(1280,800);m.goto(U);m.get_by_text('Make a free account').click();shot(m,'23-computer-register')
    x=phone(320,568);x.goto(U);x.get_by_text('Make a free account').click();side(x,'smallest phone');shot(x,'24-small')
    ok('no errors',not err,err);b.close()
  acc(who='all',offer=False,approve=False,day=dict(search=None,way=None,open=None));fput(day=dict(search=20,way=10,open=None),limit=2);print(f'{n0-bad} of {n0} right');sys.exit(bad>0)
