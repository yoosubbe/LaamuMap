import sys,math,json,requests
sys.path.insert(0,'/home/claude/win')
from playwright.sync_api import sync_playwright as SP
exec(open('/home/claude/win/phlib.py').read())
PL=dict(a=0.000001957398416881401,b=-0.000002115154038843779,tx=180.24636352975,ty=126.69588533044801)
s=requests.Session();s.headers['X-App']='1';A='http://localhost:8080/api/';s.post(A+'login',json=dict(username='admin01',password='admin-pass-1'));print(s.put(A+'public',json=dict(on=True)).status_code,s.put(A+'options',json=dict(search=False)).status_code,s.put(A+'place',json=dict(place=PL,how='gps')).status_code)
def ll(x,y,acc=6):
  X=PL['a']*x-PL['b']*y+PL['tx'];Y=PL['b']*x+PL['a']*y+PL['ty'];return dict(latitude=math.degrees(math.atan(math.sinh(math.pi*(1-2*Y/256)))),longitude=X/256*360-180,accuracy=acc)
IM="import(document.scripts[0].src.replace('app.js','')+'%s')"
def ev(g,f,b,*a):return g.evaluate("async(a)=>{const m=await "+IM%f+";"+b+"}",*(a or [None]))
def head(g,deg,n=25):g.evaluate("async([d,n])=>{for(let i=0;i<n;i++){const e=new DeviceOrientationEvent('ondeviceorientationabsolute' in window?'deviceorientationabsolute':'deviceorientation',{alpha:(360-d)%360,beta:35,gamma:0,absolute:true});dispatchEvent(e);await new Promise(r=>setTimeout(r,30))}}",[deg,n])
def ang(g):return ev(g,'map.js','return [m.angle()*180/Math.PI,m.view.k,m.M.head==null?null:m.M.head*180/Math.PI]')
def two(c,g,rot,scale=1,cx=195,cy=400,r=80,n=20):
  t=c.new_cdp_session(g);P=lambda a,q:[dict(x=cx+q*math.cos(a),y=cy+q*math.sin(a),id=0),dict(x=cx-q*math.cos(a),y=cy-q*math.sin(a),id=1)]
  t.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=P(0,r)))
  for i in range(1,n+1):t.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=P(math.radians(rot)*i/n,r*(1+(scale-1)*i/n))));g.wait_for_timeout(16)
  t.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]));g.wait_for_timeout(700)
if __name__=='__main__':
 with SP() as p:
  g,c,b=start(p,user=None);c.set_geolocation(ll(1975,5147));g.reload();g.wait_for_timeout(2500)
  print('ovl',g.locator('#ovl').count());print('tools',g.evaluate("[...document.querySelectorAll('#tool button')].filter(e=>e.offsetParent).map(e=>e.id||e.className||e.ariaLabel)"))
  g.click('#locb');g.wait_for_timeout(1200);head(g,90);print('east: head should be 137 on drawing',ang(g));shot(g,'t1')
  # small twist while zooming does not turn, a big one does
  two(c,g,7,1.5);print('zoom only',ang(g));two(c,g,60);g.wait_for_timeout(500);print('turned ~48',ang(g),'compass',g.locator('#cmpb:visible').count());shot(g,'t2')
  g.click('#cmpb');g.wait_for_timeout(1000);print('straight',ang(g),g.locator('#cmpb:visible').count())
  g.click('#locb');g.wait_for_timeout(1500);(ev(g,'map.js','return m.leading()') or (g.click('#locb'),g.wait_for_timeout(300)));head(g,90);g.wait_for_timeout(1200);print('follow: -137',ang(g));shot(g,'t3');head(g,200,40);g.wait_for_timeout(1000);print('follow 200: 113',ang(g))
  print('dot at',ev(g,'map.js','return m.toScreen(m.M.me.x,m.M.me.y)'))
  g.mouse.move(150,300);g.mouse.down();g.mouse.move(220,360,steps=6);g.mouse.up();g.wait_for_timeout(500);print('dragged, leading',ev(g,'map.js','return m.leading()'))
  g.click('#locb');g.wait_for_timeout(1000);g.click('#locb');g.wait_for_timeout(900);print('lead',ev(g,'map.js','return m.leading()'));g.click('#locb');g.wait_for_timeout(1000);print('third tap',ev(g,'map.js','return m.leading()'),ang(g))
  # the way
  find(g,'Football ground');g.wait_for_timeout(600);shot(g,'t4');print('pop',g.inner_text('#pop').replace('\n','|'));T=g.evaluate("performance.now()");g.click('#pop .qa:has-text("Show direction")');g.wait_for_selector('#wcd:has-text("walk")');print('ms',round(g.evaluate("performance.now()")-T));g.wait_for_timeout(1300);print(g.inner_text('#wcd').replace('\n','|'));shot(g,'t5')
  W=ev(g,'map.js','return m.M.way.p');print('points',[[round(x) for x in q] for q in W])
  g.click('#wcd .btn');g.wait_for_timeout(500);print('behind:',g.inner_text('#wtn').replace('\n',' '));head(g,137-90);c.set_geolocation(ll(1976,5148));g.wait_for_timeout(1200);shot(g,'t6');print(g.inner_text('#wtn').replace('\n',' '),'|',g.inner_text('#wcd').replace('\n',' '))
  # walk along it, 8 units a step
  P=[W[0]];
  for a,q in zip(W,W[1:]):
    n=max(1,int(math.dist(a,q)/28));P+=[[a[0]+(q[0]-a[0])*i/n,a[1]+(q[1]-a[1])*i/n] for i in range(1,n+1)]
  last=''
  for i,(x,y) in enumerate(P):
    if i==20:
      for z in (30,60,90):c.set_geolocation(ll(x,y+z));g.wait_for_timeout(500)
      print('left the way',g.inner_text('#toast'));shot(g,'t7')
    c.set_geolocation(ll(x,y));g.wait_for_timeout(330);t=g.inner_text('#wtn').replace('\n',' ')
    if t!=last and (i<16 or i>len(P)-8 or 'Turn' in t):print(i,t)
    last=t
  g.wait_for_timeout(800);shot(g,'t8');print(g.inner_text('#wcd').replace('\n','|'));g.click('#wcd .btn');g.wait_for_timeout(1000);print('after',g.locator('#wcd').count(),ang(g),g.evaluate('document.body.className'));shot(g,'t9')
  print(ERR);b.close()
