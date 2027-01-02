# New things of 2.7.0: the open map under the drawings. On any map where Fonadhoo has its place, for example after islands.py.
import os,re,requests
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
LIB="const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const map=await import(`/v/${B}/map.js`),geo=await import(`/v/${B}/geo.js`),L=await import(`/v/${B}/layers.js`),M=map.M;"
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),has_touch=True,service_workers='block');c.add_init_script("localStorage.setItem('accepted','99')");g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
  J=lambda js:g.evaluate('async()=>{'+LIB+js+'}')
  g.goto(H);g.wait_for_selector('#osm',timeout=15000)
  if g.get_by_text('Not now').count():g.get_by_text('Not now').first.click()
  ok('shown',J('return map.openShown()'));t=J("return (await fetch(`/v/${B}/openmap.js`)).text()")
  ok('words that nobody may see',not re.search('council|meter.?read|kadhdhoo',t,re.I));ok('licence in the file','OpenStreetMap' in t and 'ODbL' in t and 'Copernicus' in t)
  ok('only the small i where nothing of it shows',g.locator('#osm.i9').count()==1 and g.locator('#osm button.inf').is_visible());J("const q=geo.fromLl(M.place,1.8596,73.5230);map.stop();Object.assign(map.view,{x:q[0],y:q[1],k:.6});map.redraw()");g.wait_for_timeout(900);a=g.locator('#osm a');ok('link',a.get_attribute('href')=='https://www.openstreetmap.org/copyright' and a.inner_text()=='© OpenStreetMap');ok('it can be tapped',a.is_visible())
  # What is on the screen at a spot of the world: the colour of the map there.
  def at(lat,lng,k=.6):J(f"const q=geo.fromLl(M.place,{lat},{lng});map.stop();Object.assign(map.view,{{x:q[0],y:q[1],k:{k}}});map.redraw()");g.wait_for_timeout(500);return J("const c=document.getElementById('map');return [...c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data].slice(0,3)")
  C=J('return map.LAND');rgb=lambda s:[int(s[i:i+2],16) for i in (1,3,5)];near=lambda a,b:all(abs(x-y)<4 for x,y in zip(a,b))
  v=at(1.86,73.50,.3);ok('sea',near(v,rgb(C['sea'])),v);v=at(1.8596,73.5230);ok('land of Kahdhoo',not near(v,rgb(C['sea'])) and not near(v,rgb(C['reef'])),v)
  v=J("const {OPEN}=await import(`/v/${B}/openmap.js`),s=OPEN.lines[0].p;return [OPEN.from[0]+(s[1]+s[3]/2)/1e6,OPEN.from[1]+(s[0]+s[2]/2)/1e6]");v=at(*v,1);ok('runway',near(v,[0xe3,0xe7,0xea]),v)
  J("map.setLayer('both')");g.wait_for_timeout(500);ok('not with Google Maps',not g.locator('#osm').count());J("map.setLayer('my')");g.wait_for_timeout(500);ok('back again',g.locator('#osm').count()==1)
  g.locator('#osm button:visible').last.click();g.wait_for_selector('#credits');t=g.locator('#page').inner_text();ok('credits',all(x in t for x in ('OpenStreetMap contributors','Overture Maps Foundation','contains modified Copernicus Sentinel data 2025-2026')),t)
  ok('no errors',not err,err);b.close()
print(n,'checks,',len(bad),'wrong',bad or 'ALL OK')
