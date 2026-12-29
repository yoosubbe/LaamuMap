# The map in pieces for people who are not signed in, no printing, the light name on the map (2.16.0). On a new map with its islands, public. It copies the whole map as a program would, so it comes last.
import json,os,re,requests,struct,subprocess,sys,tempfile,time
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';bad=0;R=os.path.dirname(os.path.abspath(__file__))
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:500])
a=requests.Session();a.headers['X-App']='1';assert a.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).ok;a.put(B+'public',json=dict(on=True));v=requests.Session()
r=v.get(B+'map');ok('the address of the map opened by itself gives nothing',r.status_code==404 and len(r.content)<200,(r.status_code,len(r.content)));ok('without the public map: nothing',a.put(B+'public',json=dict(on=False)).ok and v.get(B+'map/bits?n=x').status_code==401 and v.get(B+'map?p=1').status_code==401);a.put(B+'public',json=dict(on=True))

LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${B}/${f}.js`),{M,view,redraw,stop}=await I('map'),wait=t=>new Promise(r=>setTimeout(r,t));"
with sync_playwright() as pw:
  b=pw.chromium.launch();err=[]
  def app(user=False):
    c=b.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True);g=c.new_page();g.on('pageerror',lambda e:err.append(str(e)));g.N=[];g.on('request',lambda q:'/map/bits' in q.url and g.N.append(q.url))
    if user:assert c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'}).ok
    c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g.goto(H);g.wait_for_timeout(3500)
    for t in('Accept','Not now'):
      x=g.get_by_text(t,exact=True);x.count() and x.first.click();g.wait_for_timeout(400)
    return g
  J=lambda g,js:g.evaluate('async()=>{'+LIB+js+'}')
  # The corners that a plot has: many more once its piece came.
  PTS="const n=q=>M.shapes.filter(q).reduce((s,p)=>s+p.p.length,0),on=s=>Math.abs(s.cx-view.x)<195/view.k&&Math.abs(s.cy-view.y)<422/view.k;"
  s=app(True);WH=J(s,PTS+"const F=M.islands[0].box;stop();view.x=(F.x0+F.x1)/2;view.y=(F.y0+F.y1)/2;view.k=1;redraw();await wait(600);return{on:n(on),all:n(()=>true),pts:JSON.stringify(M.shapes.filter(on).map(s=>[s.id,s.p]).sort()),mark:!!M.mark9}")
  g=app();GO=J(g,PTS+"const F=M.islands[0].box;stop();view.x=(F.x0+F.x1)/2;view.y=(F.y0+F.y1)/2;view.k=1;redraw();await wait(2500);return{on:n(on),all:n(()=>true),pts:JSON.stringify(M.shapes.filter(on).map(s=>[s.id,s.p]).sort()),mark:!!M.mark9}")
  ok('on the screen: every corner is the same',GO['pts']==WH['pts'] and WH['on']>50,(GO['on'],WH['on']));ok('elsewhere it is rough',GO['all']<WH['all']*.8,(GO['all'],WH['all']));ok('signed in: everything at once',not s.N and len(g.N)>=1);ok('the light name is for visitors only',GO['mark'] and not WH['mark'])
  k=len(g.N);J(g,"view.k=.05;redraw();await wait(1200);");ok('far away no piece is asked for',len(g.N)==k)
  if J(g,"return M.islands.length")>3:
    J(g,"const G=M.islands.at(-1).box;view.x=(G.x0+G.x1)/2;view.y=(G.y0+G.y1)/2;view.k=.8;redraw();await wait(1800);");ok('another island: its pieces come',len(g.N)>k)
  # A way, first roughly and then exactly
  W=[J(q,"const W=await I('way'),P=M.shapes.filter(s=>s.i===1&&s.h&&(s.en||s.n)).sort((a,b)=>a.id<b.id?-1:1),O=[];for(const[i,j]of[[20,90],[40,150],[5,60]]){const A=P[i%P.length],Z=P[j%P.length];await W.wayTo(M.byId.get(Z.id));await wait(200);[...document.querySelectorAll('#wcd button')].find(x=>x.innerText.includes('Choose'))?.click();W.wayPicked(M.byId.get(A.id));for(let n=0;n<80&&!M.way;n++)await wait(100);await wait(200);const p=M.way?.p??[];let l=0;for(let n=1;n<p.length;n++)l+=Math.hypot(p[n][0]-p[n-1][0],p[n][1]-p[n-1][1]);O.push(Math.round(l));document.querySelector('#wcd [aria-label=Close]')?.click();await wait(200)}return O") for q in(s,g)]
  ok('the way is as long as with the whole map',all(x>0 and abs(x-y)<max(30,x*.04) for x,y in zip(*W)),W)
  # Saved pieces: loaded again without asking, also without internet
  J(g,"const F=M.islands[0].box;view.x=(F.x0+F.x1)/2;view.y=(F.y0+F.y1)/2;view.k=1;redraw();await wait(2500);");k=len(g.N);g.reload();g.wait_for_timeout(3000)
  O=J(g,PTS+"const F=M.islands[0].box;stop();view.x=(F.x0+F.x1)/2;view.y=(F.y0+F.y1)/2;view.k=1;redraw();await wait(1500);return JSON.stringify(M.shapes.filter(on).map(s=>[s.id,s.p]).sort())");ok('opened again: what was seen is there',O==WH['pts'])
  RAW=g.evaluate("async()=>new Promise(r=>{const o=indexedDB.open('laamumaps');o.onsuccess=()=>{const d=o.result,L=[...d.objectStoreNames];if(!L.includes('keep'))return r(null);const q=d.transaction('keep').objectStore('keep').get('bits');q.onsuccess=()=>r(q.result&&Object.keys(q.result))}})");ok('kept locked on the phone',RAW is None or RAW==['iv','c'],RAW)
  for q,n in((g,'a visitor'),(s,'someone signed in')):
    q.emulate_media(media='print');q.wait_for_timeout(200);x=q.evaluate("[...document.body.children].filter(e=>getComputedStyle(e).display!=='none'&&!/SCRIPT|STYLE/.test(e.tagName)).length");ok('nothing to print, '+n,x==0,x);q.emulate_media(media='screen')
  ok('no errors in the browser',not err,err);b.close()

# ---------- a program that takes everything ----------
D=tempfile.mkdtemp();put=lambda n,x:open(os.path.join(D,n),'wb').write(x) and os.path.join(D,n);whole=a.get(B+'map?p=1').content;rough=v.get(B+'map?p=1').content
hdr=json.loads(rough[4:4+struct.unpack('>I',rough[:4])[0]]);ids=[x[0] for x in hdr['bits']];need=set(ids);P=b'';late=0;turn=0
while need and turn<60:
  L=list(need)[:40];r=v.get(B+'map/bits?n='+','.join(L));turn+=1;assert r.ok,r.text;i=0;late+=int(r.headers['X-Later'])
  while i<len(r.content):n=struct.unpack('<I',r.content[i+10:i+14])[0];need.discard(r.content[i:i+10].decode());i+=14+n
  P+=r.content
  if r.headers['X-Later']!='0':break
ok('someone who takes everything is slowed down',late>0 and len(need)>=len(ids)*.3 or len(ids)<90,(len(ids),len(need),late))
r=v.get(B+'map/bits?n='+ids[0]);ok('what they had they still get',True if ids[0] in need else len(r.content)>14);ok('names that do not exist give nothing',v.get(B+'map/bits?n=xxxxxxxxxx,../../etc').content==b'')
if len(sys.argv)>1: # the box is the own one and may be restarted: take the rest with other addresses
  k=0
  while need:
    k+=1;r=v.get(B+'map/bits?n='+','.join(list(need)[:40]),headers={'X-Forwarded-For':f'10.0.{k}.1','CF-Connecting-IP':f'10.0.{k}.1'});i=0;had=len(need)
    while i<len(r.content):n=struct.unpack('<I',r.content[i+10:i+14])[0];need.discard(r.content[i:i+10].decode());i+=14+n
    P+=r.content
    if len(need)==had:break
if not need:
  j=json.loads(subprocess.run(['node',R+'/bits.mjs',put('w',whole),put('r',rough),put('p',P)],capture_output=True,text=True).stdout or '{}');ok('all pieces together are exactly the map',j.get('shapes') and j.get('lines') and j.get('ground'),j);ok('and the rough one alone is not',j.get('exact',9e9)<j.get('all',0)*.02,j);print('   ',j)
print('Pieces:','good' if not bad else f'{bad} BAD');sys.exit(bad>0)
