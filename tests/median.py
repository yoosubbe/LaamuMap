# The grass strip of the causeways, on the screen of a phone and a computer, and directions beside it. On a new map after setup_fresh.py; it sets the real place of the map. PIC=<folder> keeps pictures.
import os
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');PIC=os.environ.get('PIC');bad=n=0
def ok(t,c,x=''):
  global n,bad;n+=1;bad+=not c;print('ok ' if c else 'WRONG',t,'' if c else str(x)[:400])
F=dict(a=0.0000019379215558425204,b=-0.000002120250745873672,tx=180.246464880339,ty=126.69601611648811) # HANDOVER.md, Coordinates
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],I=f=>import(`/v/${B}/${f}.js`),map=await I('map'),geo=await I('geo'),K=await I('links'),R=await I('road'),ms=await I('measure'),M=map.M,u=geo.metresPerUnit(M.place);"
# The colours in the middle of the strip, and in the middle of the road on both sides of it.
LOOK="const o=map.openMedians()[NO],p=o.p,at=p[Math.round((p.length-1)*AT)];map.stop?.();Object.assign(map.view,{x:at[0],y:at[1],k:K9});map.redraw();await new Promise(r=>setTimeout(r,1200));const cv=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width-a.width)[0],r=cv.getBoundingClientRect(),g=cv.getContext('2d'),D=cv.width/r.width,mid=[],side=[];for(let i=1;i<p.length;i++){const[x,y]=p[i-1],l=Math.hypot(p[i][0]-x,p[i][1]-y),a=(p[i][0]-x)/l,b=(p[i][1]-y)/l;for(const t of[-.3,0,.3]){const[X,Y]=map.toScreen(x-b*o.road*t,y+a*o.road*t);if(X<4||Y<130||X>r.width-4||Y>r.height-190)continue;const c=g.getImageData(Math.round(X*D),Math.round(Y*D),1,1).data;(t?side:mid).push([c[0],c[1],c[2]])}}return{mid:mid.length,green:mid.filter(c=>c[1]>c[0]+15&&c[1]>c[2]+15).length,side:side.length,white:side.filter(c=>Math.min(...c)>225).length}"
WAY="const M9=map.openMedians(),A=[M9[0].way[0],M9[0].way.at(-1)],[a,b]=BACK?[A[1],A[0]]:A,w=M.shapes[0].w,h=M.units.find(x=>x.en);const from=K.roadAt(...M9[0].p[M9[0].p.length>>1]),s={r:from.r,s:from.s,p:M9[0].p[M9[0].p.length>>1]},P=await K.across(s,{w:h.w},q=>R.reach(q,h,map.partsOf(h)),[],u);if(!P)return null;const L=[];for(const p of P){const c=ms.closest(M9[0].p,...p);if(!c.end&&c.d<M9[0].road/2)L.push(c.d*u)}const on=P.filter(p=>ms.closest(M9[0].p,...p).d<M9[0].road/2);let left=0;for(let i=1;i<on.length;i++){const c=ms.closest(M9[0].p,...on[i]),X=on[i][0]-on[i-1][0],Y=on[i][1]-on[i-1][1];if(!c.end&&(on[i][0]-c.p[0])*Y-(on[i][1]-c.p[1])*X>0)left++}return{n:L.length,min:Math.min(...L),max:Math.max(...L),left,turn:R.nextTurn(on,1/u)}"
with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-proxy-server']);err=[];h={'X-App':'1'}
  for size,vw in(('phone',dict(width=390,height=844)),('computer',dict(width=1280,height=800))):
    c=b.new_context(viewport=vw,service_workers='block');g=c.new_page();g.on('pageerror',lambda e:err.append(str(e)));c.add_init_script("try{localStorage.setItem('accepted','99');localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}")
    if size=='phone':
      a=b.new_context();a.request.post(H+'/api/login',data=dict(username='admin01',password='admin-pass-1'),headers=h);assert a.request.put(H+'/api/place',data=dict(place=F,how='gps'),headers=h).ok;a.close()
    g.goto(H);g.wait_for_selector('#osm',timeout=15000);g.wait_for_timeout(1500);J=lambda js:g.evaluate('async()=>{'+LIB+js+'}')
    m=J("return map.openMedians().map(o=>[o.p.length,o.w*u,o.road*u])");ok(f'{size}: both causeways have a strip',len(m)==2 and all(abs(x[1]-2)<.01 for x in m),m)
    for no in(0,1):
      for k in(2.5,.8,.35):
        r=J(LOOK.replace('NO',str(no)).replace('AT','.5').replace('K9',str(k)));ok(f'{size}, causeway {no+1}, {k}: green in the middle, white on both sides',r['mid']>4 and r['green']>=r['mid']*.8 and r['white']>=r['side']*.8,r)
        if PIC:g.screenshot(path=f'{PIC}/median {size} {no+1} {k}.png')
    r=J(WAY.replace('BACK','false'));ok(f'{size}: directions on the left, not on the grass',r and r['n']>5 and r['min']>1.1 and r['max']<6 and r['left']>=r['n']-2 and not r['turn'],r);c.close()
  ok('no mistake in the page',not err,err);b.close()
print(f'{bad} WRONG' if bad else 'ALL OK',n);raise SystemExit(bool(bad))
