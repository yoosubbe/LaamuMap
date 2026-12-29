# New things of 2.7.1: the causeways at every zoom, and drives that give a road its shape. After islands.py, or on any map where Fonadhoo has its place. The drives are invented and removed again.
import os,json,math,random,requests
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';bad=[];n=0;random.seed(3)
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
a=requests.Session();a.headers['X-App']='1';assert a.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).ok
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const map=await import(`/v/${B}/map.js`),geo=await import(`/v/${B}/geo.js`),{OPEN}=await import(`/v/${B}/openmap.js`),M=map.M;"
KX=111320*math.cos(math.radians(1.86));KY=110580
def shift(P,m):  # the line, m metres to its left
  O=[]
  for i,p in enumerate(P):
    q,r=P[max(0,i-1)],P[min(len(P)-1,i+1)];x,y=(r[1]-q[1])*KX,(r[0]-q[0])*KY;l=math.hypot(x,y);O.append([p[0]+x/l*m/KY,p[1]-y/l*m/KX])
  return O
def fine(P,s=9):
  O=[P[0]]
  for p,q in zip(P,P[1:]):
    k=max(1,round(math.hypot((q[0]-p[0])*KY,(q[1]-p[1])*KX)/s));O+=[[p[j]+(q[j]-p[j])*i/k for j in(0,1)] for i in range(1,k+1)]
  return O
def off(P,L):  # how far the spots of P are from the line L, in metres
  F=fine(L,2);return [min(math.hypot((p[0]-f[0])*KY,(p[1]-f[1])*KX) for f in F) for p in P]
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),has_touch=True,service_workers='block');c.add_init_script("localStorage.setItem('accepted','99')");g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
  J=lambda js:g.evaluate('async()=>{'+LIB+js+'}')
  def load():
    g.goto(H);g.wait_for_selector('#osm',timeout=15000);g.wait_for_timeout(500)
  load();W=J("return OPEN.ways.map(w=>{const o=[];let x=0,y=0;for(let i=0;i<w.p.length;i+=2){x+=w.p[i];y+=w.p[i+1];o.push([OPEN.from[0]+y/1e6,OPEN.from[1]+x/1e6])}return o})");ok('two causeways',len(W)==2)
  # The colour of the map at spots of the world: is it the white of a road?
  def white(P,k):
    return J(f"const O=[];for(const q of {json.dumps(P)}){{const [x,y]=geo.fromLl(M.place,...q);map.stop();Object.assign(map.view,{{x,y,k:{k}}});map.redraw();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const c=document.getElementById('map');O.push([...c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data].slice(0,3).every((v,i)=>Math.abs(v-parseInt(map.LAND.road.slice(1+2*i,3+2*i),16))<6))}}return O")
  for i,w in enumerate(W):
    F=fine(w,40);S=[F[round(j*(len(F)-1)/11)] for j in range(12)]
    for k in(.25,.6,1.8):o=white(S,k);ok(f'causeway {i+1} without a gap, zoom {k}',sum(o)>=11,o)
  # A drive 24 m beside it: the road is there, and the causeway goes along.
  X=[]
  def drive(m,back=False,roads=True):
    T=[[q[0]+random.gauss(0,.8)/KY,q[1]+random.gauss(0,.8)/KX] for q in fine(shift(fine(W[0],30),m))];T=T[::-1] if back else T;r=a.post(B+'drives',json=dict(track=T,roads=[dict(p=T,w=8)] if roads else [],found={}));ok('drive saved',r.ok,r.text);X.append(r.json()['id']);return r.json()
  mid=lambda P:P[len(P)//2];drive(24);load();o=white([mid(fine(W[0])),mid(fine(shift(fine(W[0],30),24)))],1.8);ok('it lies where someone drove',o==[False,True],o)
  D=lambda:a.get(B+'drives').json()['roads'][0]
  side=lambda m:sum(L:=off(J("return M.driven.at(-1).p.map(q=>{const o=geo.toLl(M.place,...q);return[o.lat,o.lng]})"),shift(fine(W[0],30),m)))/len(L)
  ok('first shape',D()['drives']==1 and side(24)<4,side(24));r=drive(16,True,False);load();ok('the way back: in the middle of both',r['shaped']==1 and D()['drives']==2 and side(20)<2.5,(r,D(),side(20)))
  drive(14,False,False);drive(6,True,False);drive(14,False,False);drive(6,True,False);load();ok('more drives, better shape',D()['drives']==6 and side(10)<2.5,(D(),side(10)))
  ok('everyone sees it',len(requests.get(B+'map',headers={'X-App':'1'}).json()['driven'])>0 and requests.get(B+'drives').status_code==401)
  far=a.post(B+'drives',json=dict(track=shift(fine(W[0]),90),roads=[],found={})).json();X.append(far['id']);ok('another road far beside it changes nothing',far['shaped']==0 and D()['drives']==6,far)
  for x in X[1:]:a.put(B+f'drives/{x}',json=dict(remove=True))
  load();ok('drives removed: the first shape again',D()['drives']==1 and side(24)<4,(D(),side(24)));a.put(B+f"driven/{D()['id']}",json=dict(remove=True));a.put(B+f'drives/{X[0]}',json=dict(remove=True));load();ok('road removed: the causeway of the open map',sum(white(fine(W[0],40)[4:9],1.8))>=4);ok('no errors',not err,err);b.close()
print(n,'checks,',len(bad),'wrong',bad or 'ALL OK')
