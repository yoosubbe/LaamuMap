# "Waiting for approval" on a phone (2.26.0), after "bend.mjs prepare" and a start of the app. PIC=<folder> keeps pictures (they show the drawing: never publish them).
import os,time
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';PIC=os.environ.get('PIC');n=bad=0
def ok(t,c,x=''):
  global n,bad;n+=1;bad+=not c;print('ok ' if c else 'WRONG',t,'' if c else str(x)[:400])
with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-proxy-server']);c=b.new_context(viewport=dict(width=390,height=844),device_scale_factor=2,service_workers='block');g=c.new_page();g.set_default_timeout(12000);err=[];g.on('pageerror',lambda e:err.append(str(e)))
  assert c.request.post(U+'api/login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'}).ok
  c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g.goto(U);time.sleep(4)
  for t in('Accept','Not now'):
    x=g.get_by_text(t,exact=True)
    if x.count():x.first.click();time.sleep(.4)
  def till(v):
    for _ in range(60):
      if g.locator('.ques').count()==v:return
      time.sleep(.3)
    raise Exception(f"{g.locator('.ques').count()} cards, not {v}")
  shot=lambda f:PIC and g.screenshot(path=f'{PIC}/{f}.png')
  g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await(await import(`/v/${B}/islands.js`)).islandsPage()}");w=g.get_by_text('wait for approval');w.wait_for();shot('list');ok('the list says so','moved already' in g.inner_text('body').lower(),g.inner_text('body')[:300]);w.click()
  g.locator('.vers9').first.wait_for();time.sleep(.5);k=g.locator('.ques').count();ok('cards',k>=5,k);shot('wait');q=g.locator('.ques').first
  q.locator('.vers9 button').last.click();time.sleep(.3);ok('an earlier version',q.get_by_text('Use this one').count()==1);shot('earlier');q.get_by_text('Close',exact=True).click();time.sleep(.2)
  q.get_by_text('Show it on the map').click();time.sleep(1.5);shot('map');g.get_by_text('Back to the list').click();g.locator('.vers9').first.wait_for()
  q=g.locator('.ques').first;q.get_by_role('button',name='Approve').click();till(k-1);ok('approved, one less',True)
  q=g.locator('.ques').first;q.locator('.vers9 button').last.click();q.get_by_text('Use this one').click();till(k-2);ok('put back, one less',True)
  q=g.locator('.ques').first;q.get_by_text('Go back',exact=True).click();till(k-3);ok('go back',True);ok('no sideways page',g.evaluate('document.documentElement.scrollWidth<=innerWidth'));ok('no mistake in the page',not err,err);b.close()
print(f'{bad} WRONG' if bad else 'ALL OK',n)
