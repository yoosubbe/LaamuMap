# The picture and text of a shared link, and Settings in groups (2.18.0). On a new map after setup_fresh.py. SHOT=<folder> saves pictures.
import base64,io,os,re,requests
from PIL import Image
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'WRONG',t,'' if c else x)
  if not c:bad.append(t)
a=requests.Session();a.headers['X-App']='1';a.post(B+'login',json=dict(username='admin01',password='admin-pass-1'));v=requests.Session();v.headers['X-App']='1'
def tags(p='/'):
  t=requests.get(H+p).text;return {k:re.search(f'property="og:{k}" content="([^"]*)"',t)[1] for k in('title','description','image')}|{'tab':re.search('<title>(.*?)</title>',t)[1]}
T=tags();ok('the first text and picture',T['title']=='LaamuMaps' and T['description'].startswith('Find any house in Laamu') and T['image'].endswith('/og.jpg'),T);ok('no picture of its own yet',requests.get(H+'/link.jpg').status_code==404)
ok('nobody else reads or changes it',v.get(B+'link').status_code==401 and v.put(B+'link',json=dict(title='x',text='y')).status_code==401)
r=a.post(B+'users',json=dict(username='linkless',name='No Right',password='own-pass-99',rights=['details'],role='person'));s=requests.Session();s.headers['X-App']='1';s.post(B+'login',json=dict(username='linkless',password='own-pass-99'))
ok('a person without the right neither',s.put(B+'link',json=dict(title='x',text='y')).status_code in(401,403),s.put(B+'link',json=dict(title='x',text='y')).status_code)
ok('only a real picture',a.put(B+'link',json=dict(title='x',text='y',pic=base64.b64encode(b'<svg onload=1>'*99).decode())).status_code==400 and tags()==T);ok('not too long',a.put(B+'link',json=dict(title='x'*71,text='')).status_code==400)
f='/tmp/linkpic.png';Image.effect_noise((900,1600),90).convert('RGB').save(f)
with sync_playwright() as p:
  b=p.chromium.launch()
  for size in((390,844),(1280,860)):
    c=b.new_context(viewport=dict(width=size[0],height=size[1]),is_mobile=size[0]<900,has_touch=size[0]<900,device_scale_factor=2);c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)));c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});g.goto(H);g.wait_for_selector('#side button,#dock button',timeout=20000,state='attached');g.wait_for_timeout(1500)
    for x in('Accept','Not now','Continue without it'):
      if g.get_by_text(x,exact=True).count():g.get_by_text(x,exact=True).first.click();g.wait_for_timeout(500)
    go="async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await (await import(`/v/${B}/settings.js`)).settings()}"
    g.evaluate(go);g.wait_for_selector('#page small.gh');G=g.evaluate("()=>[...document.querySelectorAll('#page small.gh')].map(x=>[x.textContent,[...x.nextElementSibling.querySelectorAll('.it b')].map(b=>b.textContent)])");D=dict(G);w='phone' if size[0]<900 else 'computer'
    ok(w+': the groups',[k for k in D][:5]==['People','Look','What everyone sees','Map','Houses'] and [k for k in D][-3:]==['App','Server','Database'],[k for k in D])
    L=[x for _,q in G for x in q];ok(w+': nothing is gone, nothing twice',len(L)==len(set(L)) and set(L)>={'People and rights','Menu names','Text size','Sign-in page','Categories','Address details','Import houses','Address corrections','Islands','Map file','Map colours','Map location','Public map','Buttons on the map','Google Maps','Modules','Updates','Internet access','Port and Wi-Fi','Move to another server','History','Link picture and text','Electricity prices','Reading colours','Underground lines'},L)
    ok(w+': the link stands with what everyone sees','Link picture and text' in D['What everyone sees'],D)
    if SHOT:g.screenshot(path=f'{SHOT}/set-{w}.png')
    g.locator('#page .it').filter(has_text='Link picture and text').click();g.wait_for_selector('.lkp9')
    if w=='phone':
      g.locator('#page input[type=file]').set_input_files(f);g.wait_for_timeout(1500);g.locator('#page input[name=title]').fill('Laamu "on" <the> map');g.locator('#page textarea').fill('Every house\nof Laamu & more');ok('the picture above changes along',g.inner_text('.lkp9 b')=='Laamu "on" <the> map' and g.evaluate("()=>document.querySelector('.lkp9 img').src.startsWith('data:image/jpeg')"))
      if SHOT:g.screenshot(path=f'{SHOT}/link-phone.png')
      g.get_by_role('button',name='Save',exact=True).click();g.wait_for_timeout(1500);N=tags();ok('the server writes it into the page',N['title']=='Laamu &quot;on&quot; &lt;the&gt; map' and N['description']=='Every house of Laamu &amp; more' and '/link.jpg?v=' in N['image'],N);ok('the name of the tab stays',N['tab']=='LaamuMaps',N)
      r=requests.get(H+'/link.jpg');im=Image.open(io.BytesIO(r.content));ok('the picture has the right shape and is small',im.size==(1200,630) and im.format=='JPEG' and len(r.content)<300e3 and r.headers['content-type']=='image/jpeg',(im.size,len(r.content)))
    else:
      ok('it is still there',g.input_value('#page input[name=title]')=='Laamu "on" <the> map');g.get_by_text('Use the first one again').click();g.locator('#page input[name=title]').fill('');g.locator('#page textarea').fill('')
      if SHOT:g.screenshot(path=f'{SHOT}/link-computer.png')
      g.get_by_role('button',name='Save',exact=True).click();g.wait_for_timeout(1200);ok('back to the first one',tags()==T and requests.get(H+'/link.jpg').status_code==404,tags())
    ok(w+': no errors',not err,err);c.close()
  b.close()
ok('it is in the history',any('Link picture' in str(x) for x in a.get(B+'history').json()) if a.get(B+'history').ok else False)
print('ALL OK' if not bad else f'{bad} BAD',n);raise SystemExit(bool(bad))
