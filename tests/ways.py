# Directions between the islands, both ways: from a house to a house, and from where the phone is. On a map with the drawing of Gan (a new map with gan.json, or newgan.py).
import json,math,os,sys
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'WRONG',t,'' if c else x)
  if not c:bad.append(t)
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${B}/${f}.js`),map=await I('map'),W=await I('way'),R=await I('road'),K=await I('links'),geo=await I('geo'),M=map.M,wait=t=>new Promise(r=>setTimeout(r,t)),u=geo.metresPerUnit(M.place),F=M.units.filter(x=>(x.i??1)===1&&x.en&&x.p||(x.i??1)===1&&x.en),G=M.units.filter(x=>x.i===4&&x.en).sort((a,b)=>geo.toLl(M.place,a.cx,a.cy).lat-geo.toLl(M.place,b.cx,b.cy).lat);const done=async()=>{for(let i=0;i<500&&!['look','pick'].includes(W.waying());i++)await wait(40)};"
# How long the way is, how far its ends are from the two places, its longest step without a road, and how much of it lies on plots or in the sea.
LOOK="const P=M.way?.p;if(!P)return{stage:W.waying(),card:document.querySelector('#wcd')?.innerText};const cv=document.createElement('canvas');cv.width=cv.height=1;let plot=0,all=0;for(let i=1;i<P.length;i++){const l=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]),k=Math.max(1,Math.ceil(l*u/10));for(let j=0;j<k;j++){all++;const q=[0,1].map(z=>P[i-1][z]+(P[i][z]-P[i-1][z])*j/k);if(M.shapes.some(s=>q[0]>s.x0&&q[0]<s.x1&&q[1]>s.y0&&q[1]<s.y1&&inn(s.p,q)))plot++;}}return{stage:W.waying(),m:Math.round(R.long(P)*u),plot:Math.round(plot/all*1000)/10,a:P[0],b:P.at(-1),card:document.querySelector('#wcd')?.innerText};"
INN="const inn=(P,[x,y])=>{let o=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if(P[i][1]>y!==P[j][1]>y&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])o=!o;return o};"
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),service_workers='block');g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
  J=lambda js,q=g:q.evaluate('async()=>{'+LIB+INN+js+'}')
  c.request.post(H+'/api/login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});
  # Where Fonadhoo really lies (HANDOVER.md, Coordinates): the causeway must reach the drawing.
  c.request.put(H+'/api/place',data=dict(place=dict(a=0.0000019379215558425204,b=-0.000002120250745873672,tx=180.246464880339,ty=126.69601611648811),how='gps'),headers={'X-App':'1'});g.goto(H);g.wait_for_selector('#osm',timeout=15000);g.wait_for_timeout(1200)
  if g.get_by_text('Not now').count():g.get_by_text('Not now').first.click()
  M0=J("return{f:F.length,g:G.length,roads:K.outside().length}");print(M0)
  def way(a,b9,name,lo,hi):
    r=J(f"const A={a},B9={b9};await W.wayTo(B9);await wait(300);[...document.querySelectorAll('#wcd button')].find(x=>x.innerText.includes('Choose'))?.click();const t=performance.now();W.wayPicked(A);await done();const ms=performance.now()-t;const o=await(async()=>{{{LOOK}}})();return{{...o,ms:Math.round(ms),ab:[A.en,B9.en],near:o.a&&[Math.hypot(o.a[0]-A.cx,o.a[1]-A.cy)*u,Math.hypot(o.b[0]-B9.cx,o.b[1]-B9.cy)*u].map(Math.round)}}")
    ok(name,r['stage']=='look' and lo<r['m']<hi and max(r['near'])<130 and r['plot']<3,r);print('   ',r.get('m'),'m',r['ms'],'ms, on plots',r.get('plot'),'%, ends',r.get('near'),str(r['card']).replace('\n',' ')[:80])
    if SHOT:g.wait_for_timeout(1200);g.screenshot(path=f'{SHOT}/way-{n}.png')
    return {'m':0,**r}
  A=way('F[40]','G[100]','Fonadhoo to Gan, south',6000,16000);B=way('G[100]','F[40]','and back',6000,16000);ok('the same length both ways',abs(A['m']-B['m'])<250,(A['m'],B['m']))
  way('F[3]','G[G.length-5]','Fonadhoo to Gan, far north',9000,22000);way('G[G.length-5]','F[3]','and back',9000,22000);way('G[G.length>>1]','F[100]','the middle of Gan to Fonadhoo',7000,20000);way('G[20]','G[G.length-20]','inside Gan',2000,9000)
  bads=J("let miss=[],n=0;for(const [T,S] of [[F[20],G],[G[300],F]]){const q0={w:T.w};for(let i=0;i<S.length;i+=S.length>400?97:31){n++;const s=S[i],P=await K.across({w:s.w,p:[s.cx,s.cy],u:s,parts:map.partsOf(s)},{w:T.w},q=>R.reach(q,T,map.partsOf(T)),[],u);if(!P||Math.hypot(P[0][0]-s.cx,P[0][1]-s.cy)*u>150)miss.push(s.en)}}return{n,miss}");ok('from many houses',len(bads['miss'])<=1 and bads['n']>20,bads);print('   ',bads)
  # Where the phone is: on Kahdhoo, on Maandhoo, on a causeway and in Gan.
  for name,la,lo,to,lo9,hi in (('from Kahdhoo airport to Gan',1.8596,73.5215,'G[100]',3000,12000),('from Kahdhoo to Fonadhoo',1.8596,73.5215,'F[40]',2000,9000),('from Maandhoo to Gan',1.8800,73.5270,'G[100]',500,9000),('from Maandhoo to Fonadhoo',1.8800,73.5270,'F[40]',3000,12000)):
    c2=b.new_context(viewport=dict(width=390,height=844),service_workers='block',geolocation=dict(latitude=la,longitude=lo,accuracy=8),permissions=['geolocation']);h=c2.new_page();h.on('pageerror',lambda e:err.append(str(e)));c2.request.post(H+'/api/login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});h.goto(H);h.wait_for_selector('#osm',timeout=15000);h.wait_for_timeout(1500)
    r=J(f"await W.wayTo({to});await wait(1500);await done();"+LOOK,h);ok(name,r['stage']=='look' and lo9<r['m']<hi and 'Start' in r['card'],r);print('   ',r.get('m'),r['card'].replace('\n',' ')[:90])
    if SHOT:h.wait_for_timeout(1200);h.screenshot(path=f'{SHOT}/way-{n}.png')
    if n%2 and r['stage']=='look':h.get_by_role('button',name='Start').click();h.wait_for_timeout(1500);ok('it guides',h.locator('#wtn').inner_text()!='',h.locator('body').inner_text()[:200])
    c2.close()
  ok('no errors',not err,err);b.close()
print(n,'checks','ALL OK' if not bad else 'WRONG: '+', '.join(bad));sys.exit(bool(bad))
