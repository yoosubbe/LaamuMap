# "Edit the map" on the screen (2.17.0): on a phone and on a computer. On a map with Fonadhoo and Gan, after setup_fresh.py. It prints no names of houses.
# PIC=<folder> keeps pictures. SIZE=phone or computer does only one of them.
import os,time
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';n=bad=0;PIC=os.environ.get('PIC')
def ok(t,c,x=''):
  global n,bad;n+=1
  if not c:bad+=1;print('BAD',t,str(x)[:300])
class A:
  def __init__(s,p,size,user='admin01'):
    w,h=size;s.n=0;s.phone=w<900;s.b=p.chromium.launch();s.c=s.b.new_context(viewport=dict(width=w,height=h),is_mobile=s.phone,has_touch=s.phone);s.g=s.c.new_page();s.g.set_default_timeout(7000);s.err=[];s.g.on('pageerror',lambda e:s.err.append(str(e)))
    if user:r=s.c.request.post(U+'api/login',data=dict(username=user,password='admin-pass-1'),headers={'X-App':'1'});assert r.ok,r.text()
    s.c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");s.g.goto(U);s.g.wait_for_function("document.querySelector('#map')&&!document.querySelector('.cv')||document.querySelector('.first9,#visit')",timeout=20000);time.sleep(1.6)
    for t in('Accept','Not now'):
      x=s.g.get_by_text(t,exact=True)
      if x.count():x.first.click();time.sleep(.4)
    s.js("const f9=f=>import(`/v/${/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1]}/${f}.js`);window.m9=await f9('map');window.E9=await f9('edit');window.G9=(await f9('layers')).G")
  def js(s,c):return s.g.evaluate('async()=>{'+c+'}')
  def until(s,c):
    for _ in range(100):
      if s.js('return !!('+c+')'):return
      time.sleep(.2)
    raise Exception('waited for '+c+' '+s.toast()+' '+s.words()[:200])
  def at(s,x,y,k):s.js(f'm9.stop();Object.assign(m9.view,{{x:{x},y:{y},k:{k}}});m9.redraw()');time.sleep(.35)
  def scr(s,x,y):return s.js(f'return m9.toScreen({x},{y})')
  # In the middle of what the panel leaves free.
  def see(s,x,y,k):s.at(x,y,k);s.js(f"const [a,b]=m9.toScreen({x},{y}),W=innerWidth,H=innerHeight,p=m9.pad,q=m9.toMap(a-((W+p.l-p.r)/2-W/2),b-((H+p.t-p.b)/2-H/2));Object.assign(m9.view,{{x:q[0],y:q[1]}});m9.redraw()");time.sleep(.35)
  def tap(s,x,y):x,y=s.scr(x,y);(s.g.touchscreen.tap if s.phone else s.g.mouse.click)(x,y);time.sleep(.45)
  def drag(s,a,b,hold=None):
    m=s.g.mouse;m.move(*a);m.down();[(m.move(a[0]+(b[0]-a[0])*i/8,a[1]+(b[1]-a[1])*i/8),time.sleep(.02)) for i in range(1,9)];r=hold and (time.sleep(.15),hold())[1];m.up();time.sleep(.4);return r
  def btn(s,t):s.g.locator('.edp button:visible,#pbar button:visible,.ask button:visible').filter(has_text=t).first.click();time.sleep(.45)
  def lab(s,t):s.g.locator(f'button[aria-label="{t}"]:visible').first.click();time.sleep(.45)
  def undo(s):s.lab('Undo')
  def words(s):return s.g.inner_text('.edp')
  def bar(s):return s.g.inner_text('#pbar')
  def toast(s):return s.g.inner_text('#toast')
  def shot(s):
    s.n+=1
    if PIC:s.g.screenshot(path=f'{PIC}/{"phone" if s.phone else "pc"}{s.n}.png')
def run(p,size):
  a=A(p,size);t=('phone: ' if a.phone else 'computer: ');isle='Gan' if a.phone else 'Fonadhoo'
  X=a.js(f"""const i=m9.M.islands.find(i=>i.name=='{isle}').id,S=E9.load(await (await fetch('/api/edit/'+i)).json()),un=id=>m9.M.byId.get(id),L=[...S.plots.values()].filter(o=>E9.size(o.p)>900&&E9.size(o.p)<4000&&E9.knots(o.p,S.u,S.thin).length===4&&un(o.id).en&&!un(o.id).g&&!un(o.id).b),ok=(s,c)=>{{try{{return E9.apply(s,c)}}catch(e){{if(!e.say)throw e}}}};
    const q=L.slice(30).find(o=>{{const K=E9.knots(o.p,S.u,S.thin);return K.every((k,j)=>ok(S,{{k:'move',id:o.id,p:E9.pull(o.p,K,K.map((_,z)=>z==j?[6,6]:[0,0]))}}))}}),K=E9.knots(q.p,S.u,S.thin),b=o=>[(o.b[0]+o.b[2])/2,(o.b[1]+o.b[3])/2];
    let j=null;for(const o of L.slice(60)){{const n=L.find(r=>r!==o&&r.b[0]<o.b[2]+2&&r.b[2]>o.b[0]-2&&r.b[1]<o.b[3]+2&&r.b[3]>o.b[1]-2&&ok(S,{{k:'join',keep:o.id,ids:[o.id,r.id]}}));if(n){{j=[o,n];break}}}}const g=L.find(o=>o!==q&&!j.includes(o)&&Math.hypot(b(o)[0]-b(q)[0],b(o)[1]-b(q)[1])>400&&ok(S,{{k:'gone',id:o.id,to:null}}));
    return {{i,q:[q.id,...b(q)],p:q.p,k:K.map(k=>[k.x,k.y]),j:j.map(o=>[o.id,...b(o)]),g:[g.id,...b(g)],n:S.plots.size}}""")
  shape=lambda id:a.js(f"return m9.M.byId.get('{id}')?.p??null");kv=2.6
  a.see(*X['q'][1:],kv)
  if a.phone:a.g.locator('.mnb:visible,.mnu:visible,[aria-label=Menu]:visible').first.click();time.sleep(.5)
  else:a.g.locator('#side .rl').filter(has_text='Map').first.click();time.sleep(.5)
  a.shot();a.g.locator('#side button:visible,#hub button:visible').filter(has_text='Edit the map').first.click();a.until("/no changes yet/i.test(document.querySelector('#pbar')?.innerText??'')");X['p']=shape(X['q'][0]);ok(t+'it opens with all tools',all(w in a.words() for w in('Choose','Corners','Move','Split','Join','Remove','Road','Block','Green area','Find faults')),a.words());a.shot()
  # Choose, move a point, undo, do it again.
  a.tap(*X['q'][1:]);ok(t+'a tap shows the plot',' m²' in a.words(),a.words());a.btn('Move');a.see(*X['q'][1:],kv);b0=X['k'][0];s0=a.scr(*b0);mag=a.drag(s0,[s0[0]+16,s0[1]+16],lambda:(a.g.locator('#emag').count(),a.shot())[0]);ok(t+'a magnifier while a point moves',mag==1);a.btn('Done');p1=shape(X['q'][0]);ok(t+'the point moved on the map',p1!=X['p'] and '1 change' in a.bar(),a.bar()+a.toast())
  a.undo();ok(t+'undo',shape(X['q'][0])==X['p'] and 'o changes' in a.bar(),a.bar());a.lab('Do it again');ok(t+'do it again',shape(X['q'][0])==p1);a.shot()
  # Split it.
  a.btn('Split');a.tap(*X['q'][1:]);time.sleep(.6);k=[[sum(z)/2 for z in zip(X['k'][i],X['k'][(i+1)%4])] for i in range(4)];a.tap(*k[1]);a.tap(*k[3]);a.btn('Next');a.g.locator('.edp input[name=en1]').fill('Test Part');a.shot();a.g.locator('.edp .edz button').filter(has_text='Split').click();time.sleep(.5);ok(t+'split in 2',a.js("return m9.M.shapes.some(s=>s.en==='Test Part'&&s.fresh)") and '2 changes' in a.bar(),a.bar()+a.toast())
  # Join two, remove one.
  a.btn('Join');a.see(*[sum(z)/2 for z in zip(X['j'][0][1:],X['j'][1][1:])],2);[a.tap(*o[1:]) for o in X['j']];time.sleep(.6);a.shot();ok(t+'which name stays','Which name stays' in a.words(),a.words());a.g.locator('.edp .edz button').filter(has_text='Join').click();time.sleep(.5);ok(t+'joined',sum(shape(o[0]) is None for o in X['j'])==1,a.toast())
  a.btn('Remove');a.see(*X['g'][1:],2);a.tap(*X['g'][1:]);time.sleep(.6);ok(t+'a house is safe','A house is on this plot' in a.words(),a.words());a.shot();a.btn('Keep the house');ok(t+'removed',shape(X['g'][0]) is None)
  # Corners and faults only have to open and say something.
  a.btn('Corners');a.shot();ok(t+'corners','square corner' in a.words(),a.words());a.g.locator('.rng').fill('5');time.sleep(.3);ok(t+'the roundness','5 m' in a.words());a.lab('Back to the tools');a.btn('Find faults');time.sleep(1.4);ok(t+'faults','Nothing' in a.words(),a.words());a.shot();a.lab('Back to the tools')
  if not a.phone:a.btn('Road');ok(t+'no roads to draw on Fonadhoo','road already' in a.toast(),a.toast())
  # Without internet it waits here.
  a.c.set_offline(True);a.undo();time.sleep(1.6);ok(t+'waiting for internet','waiting for internet' in a.bar().lower(),a.bar());a.c.set_offline(False);a.g.evaluate("dispatchEvent(new Event('online'))");time.sleep(1.2);ok(t+'and then it is sent','waiting' not in a.bar().lower(),a.bar());a.lab('Do it again')
  # Leave, come back: the changes are there. The menu for others is as before.
  time.sleep(1.3);a.lab('Leave Edit the map');time.sleep(.6);ok(t+'after leaving, the map is as it is for everybody',shape(X['q'][0])==X['p'] and shape(X['g'][0]) is not None);a.js("await G9.app.mode('change')");time.sleep(1.6);ok(t+'the changes are kept','4 changes' in a.bar() and shape(X['q'][0]) is not None and shape(X['q'][0])!=X['p'],a.bar())
  a.btn('Your changes');ok(t+'the list',all(w in a.words() for w in('Plot moved','Plot split in 2','2 plots joined','Plot removed','Nothing is lost')),a.words());a.shot()
  a.g.locator('[aria-label="Undo: Plot moved"]').click();time.sleep(.4);ok(t+'a change that others need stays','later change' in a.toast(),a.toast());a.g.locator('[aria-label="Undo: Plot removed"]').click();time.sleep(.5);ok(t+'one change of the list goes',shape(X['g'][0]) is not None and '3 changes' in a.bar(),a.bar())
  a.btn('Compare');a.see(*X['q'][1:],2);a.shot();x=a.js('return m9.M.twin.x');h=size[1]*.56;a.drag([x,h],[x+60,h]);ok(t+'the line of before and after moves',abs(a.js('return m9.M.twin.x')-x-60)<3)
  a.lab('Back to the tools');a.btn('Your changes');a.btn('Put on');a.g.locator('.ask button').filter(has_text='Put on the map').click();a.until("/on the map now/.test(document.querySelector('#toast').innerText)");ok(t+'on the map',shape(X['q'][0]) not in(None,X['p']) and 'o changes' in a.bar(),a.bar());a.shot()
  ok(t+'no errors',not a.err,a.err);a.b.close()
with sync_playwright() as p:
  S=os.environ.get('SIZE')
  if S!='computer':run(p,(390,844))
  if S!='phone':run(p,(1280,800))
  if S!='computer':v=A(p,(390,844),None);ok('a visitor has no such line in the menu',v.js("await G9.app.mode('change');return !document.querySelector('#pbar')&&!/Edit the map/.test(document.body.innerText)"));v.b.close()
print(f'{n-bad} of {n} are right');raise SystemExit(bool(bad))
