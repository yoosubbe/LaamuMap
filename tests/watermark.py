# The watermark in Settings (the update after 2.31.0). On a new map after setup_fresh.py. SHOT=<folder> saves pictures.
import base64,io,os,re,requests
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'WRONG',t,'' if c else x)
  if not c:bad.append(t)
def who(u=None,p=None):
  s=requests.Session();s.headers['X-App']='1'
  if u:s.post(B+'login',json=dict(username=u,password=p))
  return s
a=who('admin01','admin-pass-1');v=who();P=lambda s=a,**k:s.put(B+'watermark',json=dict(on=True,kind='text',text='LaamuMaps',a=6)|k);mark=lambda:v.get(B+'state').json().get('mark')
ok('first: as it always was',mark()==dict(on=True,kind='text',text='LaamuMaps',a=6,logo=None),mark());ok('people who are signed in do not get it','mark' not in a.get(B+'state').json())
a.post(B+'users',json=dict(username='markless',name='No Right',password='own-pass-99',rights=['details'],role='person'));s=who('markless','own-pass-99')
ok('nobody else changes it',P(v).status_code==401 and P(s).status_code in(401,403) and v.get(B+'watermark').status_code==401)
ok('wrong values are refused',all(P(**k).status_code==400 for k in(dict(a=0),dict(a=51),dict(a=5.5),dict(a='x'),dict(text='x'*41),dict(text='  '),dict(kind='logo'),dict(kind='logo',logo=base64.b64encode(b'<svg onload=1>'*99).decode()))));ok('and change nothing',mark()['a']==6 and v.get(B+'watermark/logo').status_code==404)
im=Image.new('RGBA',(900,450));ImageDraw.Draw(im).ellipse((0,0,899,449),fill=(200,30,20,255));im.save('/tmp/marklogo.png')
ACC=('Accept','Not now','Continue without it')
with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-proxy-server'])
  def ctx(size,admin):
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),is_mobile=size[0]<900,has_touch=size[0]<900,device_scale_factor=2);c.add_init_script("""localStorage.setItem('loc','no');localStorage.setItem('locAsked','1');window.__t=new Map();window.__i=0;const C=CanvasRenderingContext2D.prototype,f=C.fillText,d=C.drawImage;C.fillText=function(t,...a){const k=t+'|'+this.globalAlpha.toFixed(2);__t.set(k,this.font);return f.call(this,t,...a)};C.drawImage=function(i,...a){if(i.src?.includes('watermark/logo'))window.__i=this.globalAlpha.toFixed(2)+'|'+(a[2]/a[3]).toFixed(1);return d.call(this,i,...a)}""")
    g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
    if admin:c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'})
    g.goto(H);g.wait_for_selector('#side button,#dock button',timeout=20000,state='attached');g.wait_for_timeout(1500)
    for x in ACC:
      if g.get_by_text(x,exact=True).count():g.get_by_text(x,exact=True).first.click();g.wait_for_timeout(400)
    g.wait_for_timeout(1500);return c,g,err
  def seen(name):
    c,g,err=ctx((390,844),False);r=g.evaluate("()=>[[...__t],__i]")
    if SHOT:g.screenshot(path=f'{SHOT}/map-{name}.png')
    ok(name+': no errors',not err,err);c.close();return dict(r[0]),r[1]
  t,i=seen('first');ok('visitors see LaamuMaps at 6 %','LaamuMaps|0.06' in t and i==0,list(t)[:5])
  for size in((390,844),(1280,860)):
    w='phone' if size[0]<900 else 'computer';c,g,err=ctx(size,True);ok(w+': no mark for people who are signed in','LaamuMaps|0.06' not in g.evaluate("()=>[...__t.keys()]"))
    go="async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await (await import(`/v/${B}/settings.js`)).settings()}"
    op=lambda:(g.evaluate(go),g.locator('#page .it').filter(has_text='Watermark').click(),g.wait_for_selector('.cpic'),g.wait_for_timeout(500))
    save=lambda:(g.get_by_role('button',name='Save',exact=True).click(),g.wait_for_timeout(900))
    op();pic=lambda:g.evaluate("()=>document.querySelector('.cpic').toDataURL()");p0=pic()
    if w=='phone':
      g.locator('#page input[name=text]').fill('Laamu Atoll');p1=pic();g.locator('#page input[type=range]').fill('15');p2=pic();ok('the picture changes with text and slider',len({p0,p1,p2})==3 and g.locator('#page .rg b').inner_text()=='15%')
      if SHOT:g.screenshot(path=f'{SHOT}/set-text.png')
      save();ok('saved',mark()['text']=='Laamu Atoll' and mark()['a']==15,mark());t,i=seen('text');ok('visitors see the new text','Laamu Atoll|0.15' in t and not any(k.startswith('LaamuMaps|') for k in t),list(t)[:5])
      op();g.locator('#page input[name=text]').fill('ލާމު އަތޮޅު');save();t,i=seen('dhivehi');ok('Dhivehi in Faruma',any('Faruma' in f for k,f in t.items() if k.startswith('ލާމު އަތޮޅު|0.15')),t)
      P(text='A very long text for the whole Laamu map',a=15);t,i=seen('long');f=next((f for k,f in t.items() if k.startswith('A very')),'');ok('a long text becomes smaller',0<float(re.search(r'([\d.]+)px',f)[1])<12,f)
    else:
      g.get_by_role('button',name='Logo',exact=True).click();ok('Text goes away, the logo comes',not g.locator('#page input[name=text]').is_visible() and g.get_by_role('button',name='Choose a logo').is_visible());save();ok('without a logo it is not saved',mark()['kind']=='text')
      g.locator('#page input[type=file]').set_input_files('/tmp/marklogo.png');g.wait_for_timeout(700);g.locator('#page input[type=range]').fill('20')
      if SHOT:g.screenshot(path=f'{SHOT}/set-logo-computer.png')
      save();m=mark();r=v.get(B+'watermark/logo');im=Image.open(io.BytesIO(r.content));ok('the logo is saved, and small',m['kind']=='logo' and m['logo'] and im.size==(320,160),(m,im.size));t,i=seen('logo');ok('visitors see the logo in its own shape',i=='0.20|2.0' and 'LaamuMaps|0.06' not in t,i)
      op();g.locator('#page .sw').click();save();m=mark();ok('off, and the logo is kept',m['on'] is False and m['logo'],m);t,i=seen('off');ok('off: nothing on the map',i==0 and not any(k.endswith('|0.20') for k in t),i)
    ok(w+': no errors',not err,err);c.close()
  b.close()
ok('it is in the history','Watermark changed' in a.get(B+'history').text);a.put(B+'public',json=dict(on=False));ok('not sent while the map is closed',mark() is None,mark());a.put(B+'public',json=dict(on=True));P()
print('ALL OK' if not bad else f'{bad} BAD',n);raise SystemExit(bool(bad))
