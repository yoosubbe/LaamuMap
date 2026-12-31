# The blue lines and the page "Bend to points and drives" (2.23.0), after "bend.mjs prepare" and a start of the app. PIC=<folder> keeps pictures (they show the drawing: never publish them).
import os,time
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';PIC=os.environ.get('PIC');n=bad=0
def ok(t,c,x=''):
  global n,bad;n+=1;bad+=not c;print('ok ' if c else 'WRONG',t,'' if c else str(x)[:300])
def there(l,most=9):
  t=time.time()
  while time.time()-t<most:
    if l.count()==1:return True
    time.sleep(.1)
  return False
LIB="const f9=f=>import(`/v/${/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1]}/${f}.js`);window.m9=await f9('map');window.i9=await f9('islands')"
with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-proxy-server'])
  def go(user):
    c=b.new_context(viewport=dict(width=390,height=844),device_scale_factor=2,service_workers='block');g=c.new_page();g.set_default_timeout(9000);g.err=[];g.on('pageerror',lambda e:g.err.append(str(e)))
    if user:assert c.request.post(U+'api/login',data=dict(username=user,password='admin-pass-1'),headers={'X-App':'1'}).ok
    c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g.goto(U);time.sleep(5)
    for t in('Accept','Not now'):
      x=g.get_by_text(t,exact=True)
      if x.count():x.first.click();time.sleep(.4)
    g.evaluate('async()=>{'+LIB+'}');return g
  shot=lambda g,f:PIC and g.screenshot(path=f'{PIC}/{f}.png')
  g=go('admin01');ok('blue lines came',g.evaluate('()=>m9.M.blue?.length')>100)
  s=g.evaluate('()=>{const B=m9.M.blue.map(b=>({a:b.a,x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2,w:b.x1-b.x0}));const f=B.filter(b=>b.a<.4&&b.w<300)[5]??B[0];return f}')
  for k,f in((1.1,'blue near'),(.45,'blue far')):g.evaluate(f"()=>{{m9.stop?.();Object.assign(m9.view,{{x:{s['x']},y:{s['y']},k:{k}}});m9.redraw()}}");time.sleep(1.2);shot(g,f)
  g.evaluate('()=>i9.islandsPage()');time.sleep(1);g.get_by_text('Isdhoo',exact=True).last.click();time.sleep(1);g.locator('.it',has_text='points, the drawing').first.click();time.sleep(1.2);ok('the page',there(g.get_by_text('Bend it by itself')),g.inner_text('body')[:900]);ok('undo is there',there(g.get_by_text('Undo it',exact=True)));shot(g,'page');h=g.get_by_text('Bend to points and drives');h.first.scroll_into_view_if_needed();time.sleep(.4);shot(g,'page 2')
  g.get_by_text('Undo it',exact=True).click();time.sleep(.6);g.get_by_role('button',name='Undo',exact=True).last.click();time.sleep(4);ok('put back',there(g.get_by_text('Bend it now')),g.inner_text('body')[-600:]);g.get_by_text('Bend it now').click();time.sleep(5);ok('bent again',there(g.get_by_text('Undo it',exact=True)))
  g.evaluate('()=>i9.islandsPage()');time.sleep(1);g.get_by_text('Fonadhoo',exact=True).last.click();time.sleep(1.2);ok('Fonadhoo asks',there(g.get_by_text('Bend it now')));ok('no switch there',g.get_by_text('Bend it by itself').count()==0);g.get_by_text('Bend it now').click();time.sleep(.6);shot(g,'ask');g.get_by_role('button',name='Bend it',exact=True).last.click();time.sleep(5);shot(g,'fonadhoo');ok('no mistake in the page',not g.err,g.err)
  v=go(None);ok('visitors: none',not v.evaluate('()=>m9.M.blue'));ok('visitors: no mistake',not v.err,v.err);b.close()
print(f'{bad} WRONG' if bad else 'ALL OK',n)
