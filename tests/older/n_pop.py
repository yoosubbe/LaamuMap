from playwright.sync_api import sync_playwright as SP
exec(open('/home/claude/win/phlib.py').read())
LOOK="async([n,k,dx,dy])=>{const {M,view,redraw,stop,toScreen}=await import(document.scripts[0].src.replace('app.js','')+'map.js');const u=M.units.find(x=>x.en===n);stop();Object.assign(view,{x:u.cx+dx,y:u.cy+dy,k});redraw();await new Promise(r=>setTimeout(r,400));return toScreen(u.cx,u.cy)}"
CHK="async()=>{const {view}=await import(document.scripts[0].src.replace('app.js','')+'map.js');const e=document.getElementById('pop');if(!e)return null;const r=e.getBoundingClientRect(),c=document.getElementById('chips').getBoundingClientRect().bottom;return {k:+view.k.toFixed(3),ok:r.left>=0&&r.right<=innerWidth&&r.top>=c-2&&r.bottom<=innerHeight,r:[r.left,r.top,r.right,r.bottom].map(Math.round)}}"
def tap(g,n,k,dx=0,dy=0):
  q=g.evaluate(LOOK,[n,k,dx,dy]);g.touchscreen.tap(*q);g.wait_for_timeout(1500);print(n,k,dx,dy,g.evaluate(CHK))
with SP() as p:
  g,c,b=start(p,None);g.wait_for_timeout(800);shot(g,'r1');print('ask',g.locator('#ovl').count());g.reload();g.wait_for_timeout(2500);print('ask again',g.locator('#ovl').count());tap(g,'Redbee',1.2);shot(g,'r2');b.close()
  g,c,b=start(p,'viewer01','own-pass-99');
  g.wait_for_timeout(1500)
  if g.locator('#ovl .btn').count():g.click('#ovl .btn >> nth=0');g.wait_for_timeout(1500)
  for a in [('Redbee',1.2),('Redbee',.6),('Redbee',2.5),('Redbee',1.2,120,0),('Redbee',1.2,-130,0),('Redbee',1.2,0,200),('Redbee',1.2,0,-260),('Football ground',2.2),('Redbee',8)]:tap(g,*a)
  tap(g,'Redbee',1.2,0,40);shot(g,'r3');g.click('.cor');g.wait_for_timeout(300);g.click('#pop .cor9 button >> nth=0');g.wait_for_timeout(900);print(g.evaluate(CHK));g.fill('#pop [name=en]','Red Bee');g.fill('#pop [name=note]','Two words');shot(g,'r4')
  g.touchscreen.tap(40,700);g.wait_for_timeout(400);print('asks',g.locator('.ask').count());g.click('.ask .btn >> nth=1');g.click('#pop .btn');g.wait_for_timeout(1200);print(g.inner_text('#pop')[:60]);g.click('#pop .btn');g.wait_for_timeout(500);b.close()
  g,c,b=start(p)
  g.wait_for_timeout(1500)
  if g.locator('#ovl .btn').count():g.click('#ovl .btn >> nth=0');g.wait_for_timeout(1500)
  tap(g,'Redbee',1.2);shot(g,'r5');g.click('#pop .qa:has-text("Details")');g.wait_for_timeout(1200);print('details',g.locator('#sheet .mrs').count(),g.locator('#pop').count());g.click('#sheet [aria-label=Close]')
  menu(g,'Corrections');shot(g,'r6');g.click('#page [aria-label="Show on the map"]');g.wait_for_timeout(1800);print('showAt',g.evaluate(CHK));menu(g,'Corrections');g.click('#page .btn:has-text("Approve")');g.wait_for_timeout(900);print(g.inner_text('#page h1 + *, #page .sub'),)
  menu(g,'Settings');g.click('.it:has-text("Address corrections")');g.wait_for_timeout(500);shot(g,'r7');menu(g,'Explore');find(g,'red bee');print('search',g.evaluate(CHK));g.click('#pop .qa:has-text("Edit")');g.wait_for_timeout(900);print('edit',g.inner_text('#sheet h2'));b.close()
  g,c,b=start(p,w=1366,h=768,mobile=False)
  g.wait_for_timeout(1500)
  if g.locator('#ovl .btn').count():g.click('#ovl .btn >> nth=0');g.wait_for_timeout(1500)
  q=g.evaluate(LOOK,['Red Bee',1.2,0,0]);g.mouse.click(*q);g.wait_for_timeout(1200);print('pc',g.evaluate(CHK));shot(g,'r8');print(ERR);b.close()
