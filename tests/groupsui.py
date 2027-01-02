# The pages for groups and people (2.13.0), and the phone of a reader whose island is taken away. On a map with Fonadhoo and Gan. Everything filled in is invented.
# The pages have a strict rule for scripts, so everything given to them is a function.
import datetime,os,requests,sys,time,uuid
from playwright.sync_api import sync_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
U=os.environ.get('FM_URL','http://localhost:8080')+'/';B=U+'api/';bad=n0=0;T=str(uuid.uuid4().int)[:5]
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:500])
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';assert s.post(B+'login',json=dict(username=u,password=p)).ok;return s
a=S('admin01','admin-pass-1');M=a.get(B+'map').json();GAN=next(i['id'] for i in M['islands'] if i['name']=='Gan')
def new(n,rights):
  assert a.post(B+'users',json=dict(username=n+T,password='first-pass-1',rights=rights)).ok
  S(n+T,'first-pass-1').post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return next(u['id'] for u in us() if u['username']==n+T)
us=lambda:a.get(B+'users').json();gs=lambda:{g['name']:g for g in a.get(B+'groups').json()};usr=lambda n:next(u for u in us() if u['username']==n+T)
r1,r2=new('phone',['meters','read','owner','seephotos','house','meter-reading.list']),new('desk',['meters','edit','meter-reading.list'])
# one house with a meter on each island
MT={}
for i in(1,GAN):
  s=next(s for s in M['shapes'] if s.get('i',1)==i and s.get('en') and s.get('h') and not s.get('g'));no='66'+T+str(i%10);r=a.post(B+f"address/{s['id']}/meters",json=dict(meters=[dict(kind='electricity',number=no)]));assert r.ok,r.text
  MT[i]=(no,next(m['id'] for m in a.get(B+'meters').json()['meters'] if m['number']==no) if isinstance(a.get(B+'meters').json(),dict) else next(m['id'] for m in a.get(B+'meters').json() if m['number']==no))
with sync_playwright() as p:
  b=p.chromium.launch();err=[]
  IMP="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${B}/${f}.js`);"
  def tab(u,pw='own-pass-99',w=390,h=844):
    c=b.new_context(viewport=dict(width=w,height=h),is_mobile=w<900,has_touch=w<900);c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}")
    c.request.post(B+'login',data=dict(username=u,password=pw),headers={'X-App':'1'});g=c.new_page();c.set_default_timeout(8000);g.on('pageerror',lambda e:err.append(str(e)));go(g);return c,g
  def go(g):
    g.goto(U);g.wait_for_function("()=>!!(document.querySelector('#top *')||document.querySelector('#side *'))",timeout=20000);g.evaluate("async()=>{"+IMP+"const{M}=await I('map');for(let i=0;i<100&&!M.islands.length;i++)await new Promise(r=>setTimeout(r,100))}");g.wait_for_timeout(1500);quiet(g)
  quiet=lambda g:g.evaluate("[...document.querySelectorAll('button')].filter(e=>['Not now','Accept'].includes(e.textContent.trim())).forEach(e=>e.click())")
  people=lambda g:(g.evaluate("async()=>{"+IMP+"await(await I('groups')).people()}"),quiet(g),g.wait_for_timeout(300),quiet(g))
  txt=lambda g:g.locator('#page').inner_text()
  z=requests.Session();z.headers['X-App']='1';z.post(B+'login',json=dict(username='phone'+T,password='own-pass-99'));q=z.put(B+'lists/own',json=dict(month=time.strftime('%Y-%m',time.gmtime(time.time()+18000)),meters=[MT[i][1] for i in(1,GAN)]));assert q.ok,q.text # who only reads gets only their own list (Meter reading 1.14.0)
  c0,rd=tab('phone'+T)   # the reader opens the app while all islands are allowed
  rd.evaluate("async()=>{"+IMP+"const{keep}=await I('db'),{api}=await I('ui'),{app}=await I('mods');keep.set('month',{user:app.me().username,...await api('GET','month?t=1'),known:await api('GET','meters')})}");rd.wait_for_timeout(400)
  held=lambda:rd.evaluate("async()=>{"+IMP+"const{run}=await I('db');return JSON.stringify([await run('keep','readonly',s=>s.getAll()),(await run('queue','readonly',s=>s.getAll())).length])}")
  ok('before: the phone holds both islands',MT[1][0] in held() and MT[GAN][0] in held())
  c1,g=tab('admin01','admin-pass-1');people(g);ok('phone: people first',f'phone{T}' in txt(g) and 'No group' in txt(g))
  g.get_by_role('tab',name='Groups').click();g.get_by_role('button',name='Add a group').click();g.locator('[name=name]').fill('Fonadhoo read '+T)
  g.locator('.ch9',has_text='Fonadhoo').first.click();g.locator('[data-r="meter-reading.mylist"]').click();ok('a tick brings what it needs',g.locator('[data-r=read]').is_checked())
  ok('ticks of the whole app are closed for one island',g.locator('[data-r=people]').is_disabled() and 'see only what everyone sees' in txt(g))
  g.locator('.ch9',has_text='All islands').click();ok('all islands: they open',not g.locator('[data-r=people]').is_disabled());g.locator('[data-r=fields]').click();g.locator('.ch9',has_text='Fonadhoo').first.click();ok('back to one island: the tick is gone',not g.locator('[data-r=fields]').is_checked())
  g.get_by_role('button',name='Add people').click();x=g.locator('.fi9 input')
  if x.count():x.type('phone'+T)
  g.locator('button.it',has_text='phone'+T).click();t=txt(g);ok('it says what the person loses, before Save','Loses: house details, owner name, house photos and all meters' in t and 'on all other islands' in t and 'old rights end here' in t,t[-700:])
  g.locator('.bk').click();g.wait_for_timeout(200);ok('it asks before leaving',g.get_by_text('Leave without saving?').count()==1);g.get_by_text('Stay here').click()
  # the phone of the reader is offline and has a reading that waits
  c0.set_offline(True);rd.evaluate("async([id,m,u,at])=>{"+IMP+"const{run}=await I('db');await run('queue','readwrite',s=>s.put({id,meter:m,value:'4321',at,user:u,name:'x',label:'x',k:'electricity',why:'No location'}))}",[str(uuid.uuid4()),MT[GAN][1],'phone'+T,datetime.datetime.now(datetime.timezone.utc).isoformat()])
  g.wait_for_timeout(1200);g.locator('.svb button').click();g.wait_for_timeout(1200);G=gs()['Fonadhoo read '+T];ok('saved from the phone',G['isles']==[1] and set(G['rights'])=={'meters','read','meter-reading.mylist'} and G['people']==[r1],G);ok('back on the list of groups','Fonadhoo read '+T in txt(g))
  c0.set_offline(False);go(rd);rd.wait_for_timeout(1500);h=held();ok('the other island is gone from the phone',MT[GAN][0] not in h,h[:200]);ok('the waiting reading was sent, not lost',h.endswith(',0]'),h[-60:])
  rr=[r for r in a.get(B+'readings/list?all=1').json().get('readings',[])] if a.get(B+'readings/list?all=1').ok else None
  # one person: out of the group and into another one
  assert a.post(B+'groups',json=dict(name='Gan names '+T,isles=[GAN],rights=['edit'],people=[])).ok
  people(g);g.get_by_role('tab',name='People').click();g.locator('button.it',has_text='phone'+T).click();t=txt(g);ok('one person: the groups, and what they give',f'rights of phone{T}' in t.lower() and 'From the group' in t)
  g.get_by_role('button',name='Add to a group').click();g.locator('label.it',has_text='Gan names '+T).locator('input').click();t=txt(g);ok('it says what is new','New: house details and edit names and shops in Gan' in t and 'Loses' not in t,t);g.locator('.svb button').click();g.wait_for_timeout(1000);ok('in two groups',len(usr('phone')['groups'])==2)
  g.locator('button.it',has_text='phone'+T).click()
  for _ in(0,1):g.locator('.x9[aria-label^="Take out of"]').first.click()
  t=txt(g);ok('in no group: only what everyone sees, own rights empty','In no group' in t and g.locator('.tk9 input[data-r]:checked').count()==0,t);g.locator('.svb button').click();g.wait_for_timeout(1000);q=usr('phone');ok('saved: no rights at all',q['groups']==[] and q['rights']==[],q)
  g.locator('button.it',has_text='desk'+T).click();ok('own rights are still there for someone without a group',g.locator('.tk9 input[data-r]:checked').count()==3);g.locator('[data-r=addmeters]').check();g.locator('.svb button').click();g.wait_for_timeout(1000);ok('own rights saved',set(usr('desk')['rights'])=={'meters','house','edit','addmeters','meter-reading.list'},usr('desk'))
  g.locator('button.it',has_text='admin01').click();e=g.locator('label.pk9 input').first;e.click();g.locator('.svb button').click();g.wait_for_timeout(900);ok('the only account with everything stays',"only account with all rights" in txt(g) and a.get(B+'users').ok,txt(g)[-300:])
  # a computer: the table
  c2,w=tab('admin01','admin-pass-1',1400,900);people(w);w.get_by_role('tab',name='Groups').click();w.wait_for_timeout(300);t=txt(w);ok('computer: all ticks side by side','House names, roads, directions' in t and 'Always closed' in t and 'Gan names '+T in t)
  w.get_by_label(f'Upload my list, Gan names {T}').check();ok('the table ticks what belongs together',w.get_by_label(f'Reading, Gan names {T}',exact=True).is_checked());ok('whole-app ticks are closed there',w.get_by_label(f'People and rights, Gan names {T}').is_disabled());w.locator('.svb button').click();w.wait_for_timeout(1300);ok('saved from the table',set(gs()['Gan names '+T]['rights'])=={'house','edit','meters','read','meter-reading.mylist'},gs()['Gan names '+T])
  w.locator('.tb9 thead button',has_text='Gan names '+T).click();w.get_by_role('button',name='Remove this group').click();w.locator('.ask .bad').click();w.wait_for_timeout(1200);ok('a group can be removed','Gan names '+T not in gs())
  # who may see a box
  w.evaluate("async()=>{"+IMP+"await(await I('people')).fieldsPage(()=>{})}");w.wait_for_timeout(300);w.locator('.it').first.click();ok('a box says who may see it',w.locator('select[name=about]').count()==1)
  w.evaluate("async()=>{"+IMP+"await(await I('people')).historyPage(()=>{})}");w.wait_for_timeout(500);t=txt(w);ok('the history tells it in words','Group added: Fonadhoo read '+T in t and 'Islands: empty → Fonadhoo' in t and 'isles' not in t,t[:600])
  for k in(320,390):   # nothing wider than the screen
    c3,z=tab('admin01','admin-pass-1',k,700);people(z);z.get_by_role('tab',name='Groups').click();z.locator('button.it').first.click();z.wait_for_timeout(300);ok(f'nothing sticks out at {k}',z.evaluate("document.querySelector('#page').scrollWidth<=innerWidth"));z.screenshot(path=f'/tmp/gu{k}.png')
  a.put(B+f"groups/{G['id']}",json=dict(remove=True));ok('no errors in the pages',not err,err);b.close()
print(n0-bad,'of',n0,'ok');sys.exit(bad>0)
