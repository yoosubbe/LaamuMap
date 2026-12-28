# A long drive in "Collect map data" (2.8.1): the buttons stay the same ones, a slow tap works, a long drive draws no more than a short one, and every place is kept when the app stops. On any map with a real place, such as after islands.py (t18.py sets one at the South Pole). Nothing is saved on the server.
import os,math,json
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
INIT="""localStorage.setItem('loc','yes');window.__w=[];const G=navigator.geolocation;G.watchPosition=f=>{__w.push(f);if(window.__last)setTimeout(()=>f(__last),5);return __w.length};G.clearWatch=i=>{__w[i-1]=null};G.getCurrentPosition=f=>{if(window.__last)setTimeout(()=>f(__last),5)};
window.__put=(a,o)=>{window.__last={coords:{latitude:a,longitude:o,accuracy:6,heading:90,speed:8},timestamp:Date.now()};for(const f of __w)f&&f(__last)};
const L=CanvasRenderingContext2D.prototype.lineTo;window.__n=0;CanvasRenderingContext2D.prototype.lineTo=function(...a){__n++;return L.apply(this,a)};"""
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=760),has_touch=True,is_mobile=True,service_workers='block',permissions=['geolocation']);c.add_init_script(INIT)
  assert c.request.post(H+'/api/login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'}).ok;g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)));g.goto(H);g.wait_for_timeout(2500)
  J=lambda js,*a:g.evaluate("async v=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const map=await import(`/v/${B}/map.js`),geo=await import(`/v/${B}/geo.js`),mods=await import(`/v/${B}/mods.js`),M=map.M;"+js+"}",*a)
  A=J("const s=M.shapes.filter(s=>!s.w)[0],o=geo.toLl(M.place,s.cx??(s.x0+s.x1)/2,s.cy??(s.y0+s.y1)/2);return[o.lat,o.lng]")
  P=[(A[0]+math.sin(i/9)*3e-4,A[1]+i*8/111260) for i in range(400)];put=lambda q:g.evaluate("([a,o])=>__put(a,o)",list(q))
  def mode():
    g.locator('[aria-label="Menu"]').first.click();g.wait_for_timeout(500)
    if not g.locator('#side').get_by_text('Collect map data').is_visible():g.locator('#side').get_by_text('Map',exact=True).first.click();g.wait_for_timeout(400)
    g.locator('#side').get_by_text('Collect map data').click();g.wait_for_timeout(900)
  put(P[0]);mode();g.get_by_text('Start driving').click();g.wait_for_timeout(500);g.evaluate("()=>{window.F=[...document.querySelectorAll('#pbot button')].find(b=>b.textContent.includes('Finish'));window.X9=document.querySelector('#pbar button')}")
  words=set()
  for i,q in enumerate(P[1:120]):
    put(q);g.wait_for_timeout(15)
    if i%6==0:words.add(g.inner_text('#pwords'))
  ok('the words change',len(words)>1,words);ok('the buttons are the same ones',g.evaluate("()=>F.isConnected&&X9.isConnected"));ok('the bars are not glass now',g.evaluate("()=>document.body.classList.contains('led')&&getComputedStyle(document.getElementById('pbar')).backdropFilter==='none'"))
  # A finger that stays down while the next places arrive.
  s=c.new_cdp_session(g);r=g.evaluate("()=>{const r=[...document.querySelectorAll('#pbot button')].find(b=>b.textContent.includes('Pause')).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]}")
  s.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=r[0],y=r[1])]))
  for q in P[120:126]:put(q);g.wait_for_timeout(30)
  s.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]));g.wait_for_timeout(300);ok('a slow tap on Pause works',g.inner_text('#pbar b')=='Paused',g.inner_text('#pbar'));g.get_by_text('Go on',exact=True).click();g.wait_for_timeout(300)
  # The app stops at once: nothing of the drive is lost.
  for q in P[126:151]:put(q);g.wait_for_timeout(15)
  m=g.inner_text('#pbar small');v=c.new_page();v.goto(H+'/api/state');k=v.evaluate("()=>[JSON.parse(localStorage.getItem('drive')),JSON.parse(localStorage.getItem('drive-end')||'null')]");ok('every place is on the phone',len(k[0]['T'])+(len(k[1]['T']) if k[1] else 0)==150,(len(k[0]['T']),k[1] and len(k[1]['T'])));v.close()
  g.evaluate("()=>{const k=[localStorage.getItem('drive'),localStorage.getItem('drive-end')];sessionStorage.setItem('k',JSON.stringify(k))}");g.goto(H+'/api/state');g.goto(H);g.wait_for_timeout(2300);put(P[150]);mode();ok('it is there after the app stopped','was not finished' in g.inner_text('body') and g.inner_text('#pbar small')==m,(g.inner_text('#pbar'),m))
  # What one picture costs, near the end of a drive of 1 km and of 90 km.
  def cost(N):
    who=J("const m=mods.app.me();return String(m?.id??m?.username)");T=[[round(P[i%300][0]+i//300*9e-5,6),round(P[i%300][1],6),i] for i in range(N)]
    g.evaluate("([w,T])=>{localStorage.setItem('drive-end','');localStorage.setItem('drive',JSON.stringify({who:w,T}))}",[who,T]);g.goto(H+'/api/state');g.goto(H);g.wait_for_timeout(2300);put(P[150]);mode();g.locator('#pbot').get_by_text('Go on',exact=True).click();g.wait_for_timeout(1200)
    return J("Object.assign(map.view,{k:2});map.kick();await new Promise(r=>setTimeout(r,900));__n=0;for(let i=0;i<5;i++){map.kick();await new Promise(r=>setTimeout(r,90))}return __n/5")
  a,z=cost(120),cost(11000);ok('a long drive is not heavier: lines in one picture',z<a+600,(a,z));g.locator('#pbot').get_by_text('Pause',exact=True).click();g.wait_for_timeout(300);g.get_by_text('Delete this drive').click();g.wait_for_timeout(300);g.locator('.ask').get_by_text('Delete',exact=True).click();g.wait_for_timeout(400);ok('glass again',not g.evaluate("()=>document.body.classList.contains('led')"));ok('deleted from the phone',not g.evaluate("()=>localStorage.getItem('drive')||localStorage.getItem('drive-end')"))
  ok('no errors',not err,err);b.close()
print('ALL OK' if not bad else 'WRONG: '+', '.join(bad),n,'checks')
