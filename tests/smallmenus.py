# The small menus (account, islands, categories, layers): fully visible, beside their button, closed by anything else (2.24.0). On a map with islands, after setup_fresh.py. SHOTS=<folder> keeps pictures.
import os
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';OUT=os.environ.get('SHOTS');n=bad=0
def ok(t,c,x=''):
  global n,bad;n+=1;bad+=not c;print('ok ' if c else 'BAD',t,'' if c else str(x)[:300])
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,hh in((1440,900),(1000,640),(1920,1000),(390,844)):
    for size in(None,'x','s'):
      c=b.new_context(viewport=dict(width=w,height=hh),service_workers='block');c.set_default_timeout(6000);c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9))");c.request.post(U+'api/login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});g=c.new_page();E=[];g.on('pageerror',lambda e:E.append(str(e)));g.goto(U);g.wait_for_timeout(2300);t=f'{w} {size}: '
      if size:g.evaluate("async s=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],m=await import(`/v/${B}/pages.js`);m.applySize(s)}",size);g.wait_for_timeout(300)
      seen=lambda:g.evaluate("()=>{const e=document.getElementById('lay');if(!e)return null;const r=e.getBoundingClientRect(),q=[...e.querySelectorAll('button')].map(b=>{const s=b.getBoundingClientRect(),m=s.top+s.height/2;return m>r.bottom-6||m<r.top+6||[s.left+4,s.right-4].every(x=>b.contains(document.elementFromPoint(x,s.top+s.height/2)))});return{l:r.left,r:r.right,t:r.top,b:r.bottom,all:q.length>0&&q.every(Boolean)&&e.scrollWidth<=e.clientWidth+1,n:q.length}}")
      L=[('#isle','islands'),('#cats','categories'),('#layb','layers')]+([('#side .who9','account')] if w>899 else [])
      for s,nm in L:
        if not g.locator(s).count():ok(t+nm+' button',False);continue
        g.locator(s).click();g.wait_for_timeout(250);v=seen();ok(t+nm+' is fully visible',v and v['l']>=0 and v['r']<=w and v['t']>=0 and v['b']<=hh and v['all'],v)
        if nm=='account':
          a=g.locator(s).bounding_box();ok(t+'beside the circle',v['l']>a['x']+a['width'] and v['l']-a['x']-a['width']<45 and abs(v['b']-a['y']-a['height'])<30,(a,v))
          if OUT:g.screenshot(path=f'{OUT}/who{w}{size}.png')
        g.locator(s).click();g.wait_for_timeout(150);ok(t+nm+' closes with its button',seen() is None)
      if w>899:
        for s in('#side .rl >> nth=0','#side .rl >> nth=1','#isle','#dock input'):
          g.locator('#side .who9').click();g.wait_for_timeout(150);assert seen();g.locator(s).click();g.wait_for_timeout(500);x=g.locator('#lay.who9').count();ok(t+'closed by '+s,x==0);g.keyboard.press('Escape')
        g.locator('#side .rl >> nth=0').click();g.wait_for_timeout(500);g.locator('#side .who9').click();g.wait_for_timeout(200);v=seen();ok(t+'visible over a panel',v and v['all'],v);g.get_by_role('button',name='My settings').click();g.wait_for_timeout(700);ok(t+'My settings opens',g.locator('#lay').count()==0 and g.locator('body.paged').count()==1)
      ok(t+'no errors',not E,E);c.close()
  b.close()
print(n-bad,'of',n,'ok');raise SystemExit(bad>0)
