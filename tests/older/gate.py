from playwright.sync_api import sync_playwright as SP
exec(open('/home/claude/win/phlib.py').read())
U='http://localhost:8080/'
MOCK='''(m=>{window.__calls=[];const F=()=>({coords:{latitude:1.8343+(window.__dx||0),longitude:73.503,accuracy:6},timestamp:Date.now()});let n=0;const G={watchPosition(o,e,p){__calls.push('watch '+p.enableHighAccuracy);const id=++n;const st=()=>window.__perm;const t=setInterval(()=>{if(st()==='denied'){clearInterval(t);e({code:1});}else if(st()==='granted')o(F())},300);G.T[id]=t;return id},clearWatch(i){clearInterval(G.T[i]);__calls.push('clear')},getCurrentPosition(o,e,p){__calls.push('once '+p.enableHighAccuracy);setTimeout(()=>window.__perm==='granted'?o(F()):0,50)},T:{}};window.__perm=m;Object.defineProperty(navigator,'geolocation',{value:G});navigator.permissions.query=async()=>({state:window.__perm})})'''
with SP() as p:
  b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
  def new(perm,user=None,extra=''):
    c=b.new_context(viewport=dict(width=390,height=760),device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block');c.add_init_script(MOCK+"('%s')"%perm+extra);g=c.new_page();g.set_default_timeout(8000);g.on('pageerror',lambda e:(ERR.append(str(e)),print('ERR',e)));g.goto(U);g.wait_for_timeout(1500)
    if user:
      if g.locator('#ovl').count():g.click('text=Sign in instead')
      else:g.click('[aria-label="Sign in"]')
      g.fill('[name=username]',user);g.fill('[name=password]','own-pass-99');g.click('.cc .btn[type=submit]');g.wait_for_timeout(1800)
    return c,g
  T=lambda g:g.inner_text('#ovl').replace('\n',' | ') if g.locator('#ovl').count() else None
  c,g=new('prompt');print('public asks:',T(g));shot(g,'g1');g.click('text=Allow location');g.wait_for_timeout(700);print('waiting:',T(g));shot(g,'g2');g.evaluate("window.__perm='granted'");g.wait_for_timeout(1500);print('after allow:',T(g),g.evaluate("document.querySelector('#locb').className"));shot(g,'g3')
  g.click('#locb');g.wait_for_timeout(900);print('public tap centred:',g.inner_text('#toast'),T(g));g.reload();g.evaluate("0");g.wait_for_timeout(1500);print('again next time (phone asks):',T(g));c.close()
  c,g=new('denied');print('refused:',T(g));shot(g,'g4');g.evaluate("window.__perm='granted'");g.click('#ovl .btn:has-text("Try again")');g.wait_for_timeout(1200);print('try again:',T(g));c.close()
  c,g=new('denied','viewer01');print('signed in, refused:',T(g));g.click('#locb');g.wait_for_timeout(400);print('taps button:',T(g));g.click('.ovl .btn >> nth=0') if 0 else g.click('text=Allow location');g.wait_for_timeout(700);print('then:',T(g));shot(g,'g5');g.click('text=Continue without it');g.wait_for_timeout(300);print('works on:',T(g));c.close()
  c,g=new('granted','viewer01');print('granted:',T(g),g.locator('#locb.on').count());g.click('#locb');g.wait_for_timeout(1200);g.click('#locb');g.wait_for_timeout(400);print('pause:',T(g));shot(g,'g6');g.click('text=For 1 hour');g.wait_for_timeout(400);print(g.inner_text('#toast'),g.locator('#locb.on').count());shot(g,'g7');g.reload();g.wait_for_timeout(1800);print('still off after reopen:',g.locator('#locb.on').count(),T(g))
  g.evaluate("localStorage.setItem('locoff',String(Date.now()+2500))");g.reload();g.wait_for_timeout(6000);print('back by itself:',g.locator('#locb.on').count());c.close()
  print(ERR);b.close()
