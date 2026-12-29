# Rows that slide sideways (2.10.2): an iPhone does not slide a row that has pointer-events:none itself, even when its buttons take the finger (WebKit bug 183870). Chrome does, so the style is checked too.
import os,re,sys,time
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';bad=0;R=os.path.join(os.path.dirname(__file__),'..')
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else x)
import glob
for f in [R+'/main-app/app/public/app.css',*glob.glob(R+'/modules/*/public/*.css')]:
  L=[m.strip()[:60] for m,d in re.findall(r'([^{}]*)\{([^{}]*)\}',open(f).read()) if re.search(r'overflow(-x|-y)?:(auto|scroll)',d) and 'pointer-events:none' in d];ok('no sliding row that lets the finger through, '+os.path.relpath(f,R),not L,L)
NONE='''()=>[...document.querySelectorAll('body *')].filter(e=>{const s=getComputedStyle(e);return /auto|scroll/.test(s.overflowX+s.overflowY)&&s.pointerEvents==='none'&&e.getClientRects().length}).map(e=>e.id||e.className)'''
with sync_playwright() as p:
  b=p.chromium.launch()
  for who in ('admin01',None):
    c=b.new_context(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True);g=c.new_page()
    if who:assert c.request.post(U+'api/login',data=dict(username=who,password='admin-pass-1'),headers={'X-App':'1'}).ok
    c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g.goto(U);time.sleep(3)
    for t in('Accept','Not now'):
      x=g.get_by_text(t,exact=True)
      if x.count():x.first.click();time.sleep(.6)
    # Since 2.12.0 the categories are one button with a list. The row is left in House details.
    n=who or 'visitor';J=lambda x:g.evaluate(x);g.tap('#cats');time.sleep(.3);L=J("[...document.querySelectorAll('#lay.cat8 .r')].map(e=>e.innerText.trim())");ok(n+': the list of categories',len(L)>2 and L[0]=='Show all',L);g.locator('#lay .r').nth(1).tap();time.sleep(.3);ok(n+': one is chosen',J("document.querySelector('#cats').innerText.trim()")==L[1] and not J("!!document.querySelector('#lay')"));g.tap('#cats');time.sleep(.2);ok(n+': another can be chosen',J("document.querySelector('#lay .on').innerText.trim()")==L[1]);g.tap('#cats .x9');time.sleep(.3);ok(n+': the cross shows all',J("document.querySelector('#cats').innerText.trim()")=='Categories' and not J("!!document.querySelector('#lay')"));ok(n+': no row over the map',J("document.querySelector('#chips').childElementCount")==0)
    if not who:c.close();continue
    g.evaluate("import(document.querySelector('script[src]').src.replace('app.js','layers.js')).then(m=>m.G.app.mode('edit'))");time.sleep(1.2)
    n=who or 'visitor';d=c.new_cdp_session(g);T=lambda k,*P:d.send('Input.dispatchTouchEvent',dict(type='touch'+k,touchPoints=[dict(x=x,y=y) for x,y in P]))
    def swipe(x,y,dx):
      g.evaluate("document.querySelector('#chips').scrollLeft=0");T('Start',(x,y))
      for i in range(1,11):T('Move',(x+dx*i/10,y));time.sleep(.016)
      T('End');time.sleep(.6);return g.evaluate("document.querySelector('#chips').scrollLeft")
    r=g.evaluate("(()=>{const e=document.querySelector('#chips'),a=e.children[0].getBoundingClientRect(),q=e.getBoundingClientRect();return{y:a.y+a.height/2,gap:a.right+4,w:q.right,max:e.scrollWidth-e.clientWidth}})()")
    ok(n+': the row is longer than the screen, and not wider than it',r['max']>40 and r['w']<=361,r);ok(n+': slides on a button',swipe(280,r['y'],-230)>40);ok(n+': slides between two buttons',swipe(r['gap'],r['y'],-100)>40)
    swipe(330,r['y'],-300);swipe_end=(g.evaluate("document.querySelector('#chips').scrollLeft=9999"),time.sleep(.2),g.evaluate("(()=>{const q=document.querySelector('#chips').lastElementChild.getBoundingClientRect();return q.right<=innerWidth&&document.querySelector('#chips').contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))})()"))[2];ok(n+': the last one can be reached',swipe_end);ok(n+': nothing on the screen slides without taking the finger',not g.evaluate(NONE),g.evaluate(NONE));c.close()
print('ALL OK' if not bad else f'{bad} BAD');sys.exit(bad>0)
