# A tick for every button of the menu (2.20.0), on a map with Fonadhoo and Gan. Everything filled in is invented.
#   ticks.py save x.json   on the version before: makes people and groups with all kinds of rights, and writes down what each one has in the menu and may ask the server
#   ticks.py check x.json  on the new version: everybody still has exactly that
#   ticks.py               on the new version: each tick alone, and single ticks of one person
import json,os,re,requests,sys,uuid
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';B=U+'api/';bad=n0=0;how=sys.argv[1] if len(sys.argv)>1 else 'new'
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:700])
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,(u,r.text);return s
a=S('admin01','admin-pass-1');T=str(uuid.uuid4().int)[:5];M=a.get(B+'map').json();GAN=next(i['id'] for i in M['islands'] if i['name']=='Gan');OTHER=next(i['id'] for i in M['islands'] if i['id'] not in(1,GAN))
def new(n,**k):
  r=a.post(B+'users',json=dict(username=n,password='first-pass-1',**k));assert r.ok,(n,r.text);S(n,'first-pass-1').post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return r.json()['id']
def group(n,isles,rights):
  r=a.post(B+'groups',json=dict(name=n,isles=isles,rights=rights,people=[]));assert r.ok,(n,r.text);return r.json()['id']
# What the server answers. Only questions, nothing is changed.
ASK=['users','groups','rights','history','fields','options','settings','updates','islands','drawings','points','mapfile','mapversions','gan/check','drives','drives/file','drives/found','blocks','edit/1','edit/%d'%GAN,'names','names/count','corrections','alike','photos','stats?days=1','map.svg','map.svg?island=%d'%GAN,'month','meters','metered','meters/codes','houses','lists','checks','readings.xlsx','trial','x/meter-reading/dash','x/meter-reading/asks','x/meter-reading/samples','lines/removed','x/cables/files']
def asks(s):
  o={}
  for q in ASK:r=s.get(B+q,stream=True);o[q]=r.status_code;r.close()
  return o
IMP="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${B}/${f}.js`);"
class Look:
  def __init__(s,p):s.b=p.chromium.launch();s.err=[]
  def open(s,u,pw='own-pass-99',w=390,h=844):
    c=s.b.new_context(viewport=dict(width=w,height=h),is_mobile=w<900,has_touch=w<900,geolocation=dict(latitude=1.83,longitude=73.5),permissions=['geolocation']);c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");c.set_default_timeout(8000)
    assert c.request.post(B+'login',data=dict(username=u,password=pw),headers={'X-App':'1'}).ok;g=c.new_page();g.on('pageerror',lambda e:s.err.append(f'{u}: {e}'));g.goto(U);g.wait_for_function("()=>!!document.querySelector('#top *')",timeout=20000);g.evaluate("async()=>{"+IMP+"const{M}=await I('map');for(let i=0;i<100&&!M.islands.length;i++)await new Promise(r=>setTimeout(r,100))}");g.wait_for_timeout(700);s.quiet(g);return c,g
  def quiet(s,g):g.evaluate("[...document.querySelectorAll('button')].filter(e=>['Not now','Accept'].includes(e.textContent.trim())).forEach(e=>e.click())")
  def menu(s,g):
    g.evaluate("async()=>{"+IMP+"(await I('mods')).app.side(true)}");g.wait_for_timeout(150);return g.evaluate("[...document.querySelectorAll('#side .nv')].map(e=>e.querySelector(':scope>span').childNodes[0].textContent)")
if how=='save':
  OLD=['owner','contacts','details','seephotos','edit','import','photos','addphotos','map','mapsvg','people','fields','history','stats','settings','meters','addmeters','meter-reading.edit','meter-reading.move','meter-reading.delete','read','check','assign','meter-reading.all','prelist','seelines','lines'];WH={'people','fields','stats','settings'};P={}
  for r in OLD:
    n=f'o{T}{re.sub("[^a-z]","",r)}';P[n]=[r];new(n,rights=[r])
    if r not in WH:n='g'+n[1:];P[n]=[r,'in Fonadhoo'];new(n,groups=[group(n,[1],[r])])
  for n,R in(('reader',['meters','read','seephotos']),('office',['read','check','assign','edit','photos','seelines','map']),('boss',[x for x in OLD if x not in WH])):
    n+=T;P[n]=R;g1=group(n+' F',[1],R);g2=group(n+' all',None,['seephotos']);new(n,groups=[g1,g2])
  new('everything'+T,groups=[group('Everything '+T,None,OLD)]);P['everything'+T]=OLD
  O={}
  with sync_playwright() as p:
    L=Look(p)
    for n in P:c,g=L.open(n);O[n]=dict(rights=P[n],menu=L.menu(g),asks=asks(S(n)));c.close()
  json.dump(O,open(sys.argv[2],'w'));print(len(O),'people written down');sys.exit()
if how=='check':
  O=json.load(open(sys.argv[2]))
  with sync_playwright() as p:
    L=Look(p)
    for n,o in O.items():
      c,g=L.open(n);m=L.menu(g);c.close();w=[x for x in o['menu'] if not(x=='Settings' and o['rights'][0]=='people')];NEW={'Dashboard','Test mode','Names to check'};ok(f'{n}: the same menu',set(m)-NEW==set(w)-NEW and len(m)==len(set(m)) and (('Names to check' in m)==('names' in S(n).get(B+'state').json()['user']['rights'])),(o['menu'],m));q=asks(S(n));df={k:(v,q[k]) for k,v in o['asks'].items() if q[k]!=v and k!='x/meter-reading/dash'};ok(f'{n}: the same answers',not df,df)
    ok('no errors in the pages',not L.err,L.err);L.b.close()
  e=[u for u in a.get(B+'users').json() if u['username'].startswith('everything')][0];ok('all rights stay all rights',set(next(g for g in a.get(B+'groups').json() if g['id']==e['groups'][0])['rights'])=={r['key'] for g in a.get(B+'rights').json() for r in g['rights']})
  print(n0-bad,'of',n0,'ok');sys.exit(bad>0)

# ---------- each tick alone ----------
RT=a.get(B+'rights').json();R={r['key']:r for g in RT for r in g['rights']}
# The button, the button the test sees in the menu, what must answer, and what it brings along
BTN=dict(house=('House details',[]),position=('Set map position',['points']),collect=('Collect map data',['drives','drives/file','drives/found','blocks']),editmap=('Edit the map',['edit/1','edit/%d'%GAN]),read=('Reading',['month','metered']),**{'meter-reading.view':('My reading list',['x/meter-reading/asks','month','metered'])},**{'meter-reading.mylist':('Upload my list',['month','metered'])},**{'meter-reading.all':('Progress of everyone',['month'])},**{'meter-reading.dash':('Dashboard',['x/meter-reading/dash','month'])},**{'meter-reading.test':('Test mode',['trial'])},addmeters=('Add meters',['meters','metered']),**{'meter-reading.list':('All meters',['meters','meters/codes'])},**{'meter-reading.houses':('Houses',['houses'])},assign=('Give out lists',['lists','month','metered']),**{'meter-reading.report':('Monthly report',['month','readings.xlsx'])},seelines=('Lines on the map',[]),**{'cables.all':('All lines',['lines/removed'])},names=('Names to check',['names','names/count']),requests=('Requests',['corrections']),approve=('Photos to approve',['photos']),people=('People and rights',['users','groups','rights']),stats=('Statistics',['stats?days=1']),settings=('Settings',['settings','options','updates','islands','x/meter-reading/samples']))
ok('every button of the menu has a right',{k for k,r in R.items() if r.get('menu')}==set(BTN),{k for k,r in R.items() if r.get('menu')}^set(BTN))
FREE={'View','My requests','Share this map','Map'};ALSO={'meter-reading.view':{'Reading','Waiting to send'},'meter-reading.mylist':{'Reading','Waiting to send'},'read':{'Waiting to send'}}
SUB={'history':['history'],'map':['islands','drawings','points','mapfile','mapversions','options','gan/check'],'fields':['fields','options'],'mapsvg':['map.svg','map.svg?island=%d'%GAN],'check':['checks','month','readings.xlsx'],'edit':['alike'],'lines':['x/cables/files']}
names=a.get(B+'names').json()['open'];FREEASK={q for q,s in asks(S((new('nobody'+T,rights=[]),'nobody'+T)[1])).items() if s==200};print('without a tick these answer too:',sorted(FREEASK))
with sync_playwright() as p:
  L=Look(p)
  for k,(name,may) in BTN.items():
    n=f't{T}{re.sub("[^a-z]","",k)}';new(n,rights=[k]);c,g=L.open(n);m=set(L.menu(g))-FREE;c.close();w={name}|ALSO.get(k,set())
    if k=='names' and not names:w=set()
    ok(f'only "{name}": the menu shows that button only',m==w,m^w);q=asks(S(n));o={x for x,s in q.items() if s==200};ok(f'only "{name}": its addresses answer, the others are refused',o-FREEASK==set(may)-FREEASK,(o-FREEASK)^(set(may)-FREEASK));ok(f'only "{name}": refused means 403',all(s in(200,403,404) for s in q.values()) and all(q[x]==403 for x in q if x not in may and x not in FREEASK),{x:s for x,s in q.items() if s not in(200,403)})
  for k,may in SUB.items():
    n=f's{T}{re.sub("[^a-z]","",k)}';new(n,rights=[k]);q=asks(S(n));ok(f'the small tick "{R[k]["name"]}" opens its addresses',all(q[x]==200 for x in may),{x:q[x] for x in may});r=next(u for u in a.get(B+'users').json() if u['username']==n)['rights'];ok(f'"{R[k]["name"]}" has the button it needs',all(x in r for x in R[k].get('needs',[])),r)

  # ---------- single ticks of one person ----------
  G=group('Two islands '+T,[1,GAN],['read','meter-reading.mylist','house','meter-reading.list','meter-reading.edit']);x='single'+T;i=new(x,groups=[G]);usr=lambda:next(u for u in a.get(B+'users').json() if u['id']==i);put=lambda C,**k:a.put(B+f'users/{i}',json=dict(changes=C,**k));me=lambda:S(x).get(B+'state').json()['user']
  at=lambda r,m=None:(lambda m:[] if r not in m['rights'] else sorted(m['at'][r]) if r in m['at'] else 'all')(m or me());D=lambda w,isle,g:dict(what=w,isle=isle,give=g)
  ok('as the group',at('read')==[1,GAN] and at('addmeters')==[])
  r=put([D('meter-reading.mylist',1,False),D('addmeters',1,True)]);ok('one off, one on, on Fonadhoo only',r.ok,r.text);m=me();ok('they win over the group',at('meter-reading.mylist',m)==[GAN] and at('addmeters',m)==[1] and at('read',m)==[1,GAN] and at('meters',m)==[1,GAN],m['at']);ok('the page says them',{(c['what'],c['isle'],c['give']) for c in usr()['changes']}=={('meter-reading.mylist',1,False),('addmeters',1,True)},usr())
  put([D('meter-reading.list',1,False)]);m=me();ok('without a button, what works inside it goes too',at('meter-reading.list',m)==[GAN] and at('meter-reading.edit',m)==[GAN] and at('read',m)==[1,GAN] and at('addmeters',m)==[],m['at'])
  put([D(k,GAN,False) for k in('read','meter-reading.mylist','meter-reading.list','house')]);m=me();ok('nothing left on Gan, not even the hidden right',all(GAN not in at(k,m) for k in m['rights']),m['at']);ok('Gan is then as for everyone',m['isles']==[1],m['isles'])
  put([D('check',1,True)]);m=me();ok('a tick brings what it needs',at('check',m)==[1] and at('meter-reading.report',m)==[1],m['at'])
  for w,c in((D('settings',1,True),400),(D('meters',1,False),400),(D('nothing',1,True),400),(D('read',999,True),400)):ok(f"refused: {w['what']} {w['isle']}",put([w]).status_code==c,put([w]).text)
  put([D('addmeters',OTHER,True)]);ok('not on an island that no group has',usr()['changes']==[] and at('addmeters')==[],usr())
  # The group changes: the person follows, but not for the single ticks.
  put([D('addmeters',GAN,True),D('meter-reading.mylist',GAN,False)]);g=lambda **k:a.put(B+f'groups/{G}',json=dict(name='Two islands '+T,**{**dict(isles=[1,GAN],rights=['read','meter-reading.mylist','house','assign']),**k}));r=g();ok('the group changes',r.ok,r.text);m=me();ok('the person gets the change, and keeps the single ticks',at('assign',m)==[1,GAN] and at('meter-reading.list',m)==[] and at('addmeters',m)==[GAN] and at('meter-reading.mylist',m)==[1],m['at'])
  g(isles=[1]);m=me();ok('the island of a single tick leaves the group: that tick ends',at('addmeters',m)==[] and usr()['changes']==[],m['at'])
  g(isles=None);put([D('house',GAN,False)]);m=me();ok('a group with all islands, one off on Gan',GAN not in at('house',m) and 1 in at('house',m) and OTHER in at('house',m) and at('read',m)=='all',m['at'])
  r=a.post(B+'islands',json=dict(en='Test island '+T));N=r.json()['id'];m=me();ok('a new island follows the group',N in at('house',m),m['at']);r=a.put(B+f'islands/{N}',json=dict(remove=True));ok('and goes again',r.ok and N not in at('house'),r.text)
  # Someone who may manage people, but has not every right, cannot give what they do not have.
  n='helper'+T;hg=group('Helpers '+T,None,['people','read','house','meter-reading.mylist','assign']);new(n,groups=[hg]);h=S(n);r=h.put(B+f'users/{i}',json=dict(changes=[D('house',GAN,False),D('names',1,True)]));ok('nobody gives a right that they do not have',r.status_code==403,r.text);r=h.put(B+f'users/{i}',json=dict(changes=[D('house',GAN,False),D('assign',1,False)]));ok('but what they have, they can',r.ok and 1 not in at('assign'),r.text)
  sql=os.environ.get('FM_SQL')
  if sql:
    import subprocess;q=lambda s:subprocess.run(sql.split()+[s],capture_output=True,text=True).stdout.strip();ok('the database says the same',[q(f"SELECT may({i},'{r}',{k})")[-1:] for r,k in(('house',GAN),('house',1),('read',GAN),('assign',1),('assign',GAN))]==['f','t','t','f','t'],q(f"SELECT may({i},'read',{GAN})"));ok('somewhere, and everywhere',q(f"SELECT may_somewhere({i},'house'),may({i},'house'),may({i},'read')").replace(' ','')[-5:]=='t|f|t',q(f"SELECT may_somewhere({i},'house'),may({i},'house'),may({i},'read')"))
  H=a.get(B+'history').json();ok('the history tells it',any('changes' in (e.get('after') or {}) and 'House details off' in e['after']['changes'] and 'Gan' in e['after']['changes'] for e in H),H[:2])
  r=a.put(B+f'users/{i}',json=dict(groups=[]));m=me();ok('out of the last group: the single ticks are gone too',usr()['changes']==[] and m['rights']==[],(usr(),m));a.put(B+f'users/{i}',json=dict(groups=[G]));ok('and they do not come back',at('house')=='all',me())
  # One account always keeps everything. A single tick may not take that away.
  boss=next(u for u in a.get(B+'users').json() if u['username']=='admin01');full=group('Full '+T,None,list(R));others=[u for u in a.get(B+'users').json() if u['username'].startswith('everything')]
  if not others:
    r=a.put(B+f"users/{boss['id']}",json=dict(groups=[full]));ok('the owner in a group with everything',r.ok,r.text);r=a.put(B+f"users/{boss['id']}",json=dict(changes=[D('names',GAN,False)]));ok('the only account with everything stays so',r.status_code==400 and 'only account' in r.text,r.text)

  # ---------- the pages ----------
  a.put(B+f'groups/{G}',json=dict(name='Two islands '+T,isles=[1,GAN],rights=['read','meter-reading.mylist','house','seephotos','meter-reading.list']));c,g=L.open('admin01','admin-pass-1');txt=lambda:g.locator('#page').inner_text();go=lambda:(g.evaluate("async()=>{"+IMP+"await(await I('groups')).people()}"),g.wait_for_timeout(400));go();g.get_by_role('tab',name='People').click();g.locator('button.it',has_text=x).click();g.wait_for_timeout(200);t=txt();ok('one person: the buttons they have, from the group',f'rights of {x}' in t.lower() and 'From the group, with house photos' in t and 'Add meters' not in t and 'Comes with Reading' in t,t[:900])
  g.get_by_role('button',name='Show all buttons').click();g.wait_for_timeout(100);t=txt();ok('all buttons',all(n in t for n,_ in BTN.values()) and 'Only for a group with all islands' in t and 'null' not in t and g.locator('[data-r=settings]').is_disabled(),[n for n,_ in BTN.values() if n not in t])
  g.locator('[data-r="meter-reading.mylist"]').click();g.locator('[data-r=addmeters]').click();t=txt();ok('it shows what is only for this person','The group has it' in t and 'Not in the group' in t and t.count('Only '+x)==2,t[:1200]);g.get_by_role('button',name='Show only what they have').click();g.locator('#page').evaluate("e=>e.scrollTo(0,0)");g.screenshot(path=f'/tmp/ticks-person.png',full_page=True)
  g.get_by_role('tab',name='Gan').click();ok('Gan is as the group',f'Only {x}' not in txt() and g.locator('[data-r="meter-reading.mylist"]').is_checked());g.locator('.svb button').click();g.wait_for_timeout(1200);m=me();ok('saved from the page',at('meter-reading.mylist',m)==[GAN] and at('addmeters',m)==[1],m['at']);ok('the list says it',f'with own ticks' in txt(),txt()[:400])
  c2,g2=L.open(x);m=L.menu(g2);ok('their menu',m==['View','House details','Reading','Upload my list','Add meters','All meters','Waiting to send','My requests','Share this map'],m);c2.close()
  g.locator('button.it',has_text=x).click();g.get_by_role('button',name='Same as the group again').click();ok('back to the group',f'Only {x}' not in txt() and g.get_by_role('button',name='Same as the group again').count()==0);g.locator('.svb button').click();g.wait_for_timeout(1000);ok('saved: no single ticks',usr()['changes']==[],usr())
  g.get_by_role('tab',name='Groups').click();g.locator('button.it',has_text='Two islands '+T).click();g.wait_for_timeout(200);t=txt();ok('a group: every button',all(n in t for n,_ in BTN.values()),t[:500]);g.locator('[data-r="meter-reading.list"]').uncheck();g.locator('[data-r="check"]').check();ok('a small tick brings its button',g.locator('[data-r="meter-reading.report"]').is_checked());g.locator('[data-r="meter-reading.report"]').uncheck();ok('and goes with it',not g.locator('[data-r="check"]').is_checked());g.screenshot(path='/tmp/ticks-group.png',full_page=True)
  ok('nothing sticks out',g.evaluate("document.querySelector('#page').scrollWidth<=innerWidth"));c.close()
  c,g=L.open('admin01','admin-pass-1',1400,900);go();g.get_by_role('tab',name='Groups').click();g.wait_for_selector('.tb9');g.wait_for_timeout(300);g.screenshot(path='/tmp/ticks-table.png');ok('the table has the buttons',g.get_by_label(f'House details, Two islands {T}',exact=True).count()==1 and g.get_by_label(f'Edit names and shops, Two islands {T}').count()==1,[g.get_by_label(f'{n}, Two islands {T}').count() for n in('House details','Edit names and shops')]);c.close()
  ok('no errors in the pages',not L.err,L.err);L.b.close()
print(n0-bad,'of',n0,'ok');sys.exit(bad>0)
