# All the islands of Laamu, also where nobody lives (2.30.0). On a map with isles.json where Fonadhoo has its place. Without signing in, on a phone and a computer.
import os
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const I=f=>import(`/v/${B}/${f}.js`),map=await I('map'),geo=await I('geo'),M=map.M,at=(a,o)=>geo.fromLl(M.place,a,o);"
FAR={'Kudafushi':(1.78859,73.331695),'Munyafushi':(1.989257,73.309217),'north of Maavah':(1.9516,73.2617),'Gaadhoo':(1.8190,73.4490),'Bodumaabulhali':(1.849222,73.255466)}
with sync_playwright() as p:
  b=p.chromium.launch()
  for name,size in dict(phone=(390,844),computer=(1400,900)).items():
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),service_workers='block');c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')");g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
    J=lambda js:g.evaluate('async()=>{'+LIB+js+'}')
    g.goto(H);g.wait_for_selector('#osm',timeout=15000);g.wait_for_timeout(800)
    if g.get_by_text('Not now').count():g.get_by_text('Not now').first.click()
    O=J("const o=(await I('openmap')).OPEN;return {n:o.isles.length,names:o.isles.map(i=>i[0]),bad:/council|meter read/i.test(JSON.stringify(o))}")
    ok(name+': the names',O['n']>=37 and {'Olhuveli','Kalhaidhoo','Medhoo'}<=set(O['names']) and not O['bad'],O)
    for t,(a,o) in FAR.items():
      r=J(f"const q=at({a},{o});map.stop();Object.assign(map.view,{{x:q[0],y:q[1],k:1.5}});map.kick();await new Promise(r=>setTimeout(r,500));const s=map.toScreen(...q),c=document.getElementById('map'),D=c.width/innerWidth,v=(dx,dy)=>[...c.getContext('2d').getImageData((s[0]+dx)*D,(s[1]+dy)*D,1,1).data].slice(0,3),h=map.LAND.plot;const want=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));let hit=0;for(const[x,y]of[[0,0],[9,9],[-9,9],[9,-9],[-9,-9]])if(v(x,y).every((n,i)=>Math.abs(n-want[i])<9))hit++;return {{s,W:innerWidth,H:innerHeight,hit}}")
      ok(f'{name}: the map goes to {t}',abs(r['s'][0]-r['W']/2)<40 and abs(r['s'][1]-r['H']/2)<60,r);ok(f'{name}: land at {t}',r['hit']>=2,r)
    # Nothing leads over the water, and no road of an island without houses pulls a way to itself.
    r=J("const L=await I('links'),q=at(1.8214,73.4517),a=L.drawingAt(...q);return {d:a&&a.d*geo.metresPerUnit(M.place),land:map.onLand(...q)}");ok(name+': Gaadhoo belongs to no drawing',r['d'] is None or r['d']>1500,r)
    ms=J("map.stop();const q=at(1.94,73.405);Object.assign(map.view,{x:q[0],y:q[1],k:innerWidth/(46000/geo.metresPerUnit(M.place))});map.redraw();await new Promise(r=>setTimeout(r,600));const t=performance.now();for(let i=0;i<10;i++){map.view.x+=3;map.redraw();await new Promise(r=>requestAnimationFrame(r))}return (performance.now()-t)/10");print(name,'whole atoll',round(ms),'ms a picture')
    ok(name+': no errors',not err,err);c.close()
  b.close()
print(n-len(bad),'of',n,'right');raise SystemExit(bool(bad))
