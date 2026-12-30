# The causeway of Fonadhoo goes on over the beach of the drawing (2.30.0). On any map with the drawing of Fonadhoo; it changes the place of the map. PIC=<folder> keeps pictures.
import os,time
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');PIC=os.environ.get('PIC');bad=n=0
def ok(t,c,x=''):
  global n,bad;n+=1;bad+=not c;print('ok ' if c else 'WRONG',t,'' if c else str(x)[:300])
F=dict(a=0.0000019379215558425204,b=-0.000002120250745873672,tx=180.246464880339,ty=126.69601611648811) # HANDOVER.md, Coordinates
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const map=await import(`/v/${B}/map.js`),geo=await import(`/v/${B}/geo.js`),M=map.M;"
# Every 2 metres on the first causeway, from 60 m inside the drawing to 60 m outside, in the middle and beside it: how many spots are not white.
JS="const w=map.openWays()[0],u=geo.metresPerUnit(M.place),b=w.by[0],Q=[];for(let i=1;i<b.p.length;i++){const[x,y]=b.p[i-1],[c,d]=b.p[i],l=Math.hypot(c-x,d-y);for(let s=0;s<l;s+=2/u)Q.push([x+(c-x)*s/l,y+(d-y)*s/l,(c-x)/l,(d-y)/l])}const x=Q.findIndex((q,i)=>i&&map.onLand(...Q[i-1])!==map.onLand(...q)),e=Q[x]??Q[0];map.stop?.();Object.assign(map.view,{x:e[0],y:e[1],k:K9});map.redraw();await new Promise(r=>setTimeout(r,1200));const cv=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width-a.width)[0],r=cv.getBoundingClientRect(),g=cv.getContext('2d'),D=cv.width/r.width,S=[];for(const q of Q.slice(Math.max(0,x-30),x+31))for(const t of[-.33,0,.33]){const[a,z]=map.toScreen(q[0]-q[3]*b.w*t,q[1]+q[2]*b.w*t);if(a<2||z<2||a>r.width-2||z>r.height-2)continue;const c=g.getImageData(Math.round(a*D),Math.round(z*D),1,1).data;S.push([c[0],c[1],c[2]])}return{x,all:S.length,sand:S.filter(c=>c[2]<c[0]-20).length,other:S.filter(c=>Math.min(...c)<225).slice(0,5)}"
with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-proxy-server']);c=b.new_context(viewport=dict(width=390,height=844),service_workers='block');g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)));h={'X-App':'1'}
  c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");c.request.post(H+'/api/login',data=dict(username='admin01',password='admin-pass-1'),headers=h)
  for name,x,y in(('as it lies',0,0),('drawn back 25 m',-25,0),('12 m beside it',10,12),('30 m to the other side',0,-30)):
    x/=.449;y/=.449;assert c.request.put(H+'/api/place',data=dict(place=dict(F,tx=F['tx']+F['a']*x-F['b']*y,ty=F['ty']+F['b']*x+F['a']*y),how='gps'),headers=h).ok;g.goto(H);g.wait_for_selector('#osm',timeout=15000);g.wait_for_timeout(1500)
    for t in('Accept','Not now'):
      z=g.get_by_text(t,exact=True)
      if z.count():z.first.click();time.sleep(.4)
    for k in(3,1.2,.5):
      r=g.evaluate('async()=>{'+LIB+JS.replace('K9',str(k))+'}');ok(f'{name}, {k}: no sand on the road',r['x']>0 and r['all']>40 and not r['sand'],r)
      if PIC:g.screenshot(path=f'{PIC}/joint {name} {k}.png')
  c.request.put(H+'/api/place',data=dict(place=F,how='gps'),headers=h);ok('no mistake in the page',not err,err);b.close()
print(f'{bad} WRONG' if bad else 'ALL OK',n);raise SystemExit(bool(bad))
