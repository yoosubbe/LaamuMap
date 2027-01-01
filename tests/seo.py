# Google Search (2.31.0). On a new map with gan.json, isles.json and its real place, after setup_fresh.py. It prints no names of houses. SHOT=<folder> saves pictures.
# The app believes that it stands at map.example.com, because only the real address is ever shown to Google.
import html,json,os,re,requests
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';SHOT=os.environ.get('SHOT');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1;print('ok ' if c else 'WRONG',t,'' if c else str(x)[:300])
  if not c:bad.append(t)
def S(**h):
  s=requests.Session();s.trust_env=False;s.headers['X-App']='1';s.headers.update(h);return s
a=S();assert a.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).ok
g=S(Host='map.example.com',**{'X-Forwarded-Proto':'https'});other=S(Host='else.example.com',**{'X-Forwarded-Proto':'https'});v=S()
# noindex in the header or in the page is enough for a search engine to leave it out.
def hid(r):return 'noindex' in r.headers.get('X-Robots-Tag','') or 'name="robots" content="noindex"' in r.text
a.put(B+'internet',json=dict(mode='off'));a.put(B+'public',json=dict(on=True));a.put(B+'seo',json=dict(on=True,code=''))
ok('without a web address nothing is shown',all(hid(v.get(H+p)) for p in('/','/laamu-atoll')) and 'Sitemap' not in v.get(H+'/robots.txt').text)
assert a.put(B+'internet',json=dict(mode='proxy',host='map.example.com')).ok
r=g.get(H+'/');ok('the map page is open',not hid(r) and 'index,follow' in r.text and '<link rel="canonical" href="https://map.example.com/">' in r.text and 'Laamu Atoll Map' in re.search('<title>(.*?)</title>',r.text)[1])
ok('other addresses of the server stay hidden',hid(v.get(H+'/')) and hid(other.get(H+'/')) and hid(v.get(H+'/laamu-atoll')))
m=a.get(B+'map').json();pub=g.get(B+'map').json();cats={c['id']:c for c in m['categories']}
one=next(s['id'] for s in pub['shapes'] if s.get('id'));ok('homes, answers and modules stay hidden',all('noindex' in g.get(H+p).headers.get('X-Robots-Tag','') for p in(f'/h/{one}','/api/state','/api/map',f'/og/{one}.png','/app.js','/api/address/'+one)) and hid(g.get(H+'/h/'+one)))
R=g.get(H+'/robots.txt').text;ok('robots.txt names the list and forbids nothing','Sitemap: https://map.example.com/sitemap.xml' in R and 'Disallow' not in R)
U=re.findall('<loc>https://map.example.com(.*?)</loc>',g.get(H+'/sitemap.xml').text);ok('the list has the map, the atoll and the islands',U[:2]==['/','/laamu-atoll'] and {'/laamu-atoll/fonadhoo','/laamu-atoll/gan','/laamu-atoll/maavah'}<=set(U) and len(U)==len(set(U)),U)
P={u:g.get(H+u) for u in U};ok('every page in it opens, and is open to Google',all(p.status_code==200 and not hid(p) for p in P.values()))
T=[re.search('<title>(.*?)</title>',p.text)[1] for p in P.values()];ok('every page has its own title',len(set(T))==len(T))
ok('each names its own address',all(f'rel="canonical" href="https://map.example.com{u}"' in p.text for u,p in P.items()))
ok('the data for Google can be read',all(json.loads(re.search('<script type="application/ld\\+json">(.*?)</script>',p.text,re.S)[1]) for p in P.values()))
ok('never the two words',not any(re.search('council|meter[\\s-]*read',p.text,re.I) for p in P.values()))
# Every link to a place has to be a public place or a public business, by the admin's own map.
L={i for u,p in P.items() for i in re.findall('href="/h/([pb]\\d+)"',p.text)};un={x['id']:x for x in[*m['shapes'],*m['places']]};biz={b['id']:b for b in m['biz']};good={'gov','mosque','school','health','ball','star'}
ok('only public places are listed',L and all(cats.get(un[i].get('c'),{}).get('icon') in good for i in L if i[0]=='p'),len(L));ok('only public businesses',all(not biz[int(i[1:])].get('p') for i in L if i[0]=='b'))
listed=set(re.findall('>([^<>]+)<',' '.join(p.text for p in P.values())));shown={html.escape(un[i].get('en') or '') for i in L if i[0]=='p'};homes={html.escape(x['en']) for x in un.values() if x.get('en') and cats.get(x.get('c'),{}).get('icon') not in good};isl={i['name'] for i in m['islands']};shops={html.escape(b.get('en') or '') for b in m['biz'] if not b.get('p')}
leak={x for x in homes-shown-isl-shops if x in listed};ok(f'none of {len(homes)} other names is in the pages',homes and not leak,len(leak))
# An invented home and a hidden shop.
c=next(k for k,x in cats.items() if x['icon']=='home');x=next(i for i in L if i[0]=='p')
free=next(s for s in m['shapes'] if not s.get('en') and not s.get('g') and not s.get('i'));X,Y=free['p'][0]
r=a.post(B+'businesses',json=dict(house=free['id'],alone=False,en='Zz Hidden Shop <b>',type='shop',phone='7000009',public=False,x=X,y=Y));r2=a.post(B+'businesses',json=dict(alone=True,en='Zz Open <Shop>',type='shop',phone='7000009',public=True,x=X,y=Y))
t=g.get(H+'/laamu-atoll/fonadhoo').text;ok('a hidden shop is not there',r.ok and 'Zz Hidden' not in t,r.text);ok('an open one is, safely written, without its number',r2.ok and 'Zz Open &lt;Shop&gt;' in t and '7000009' not in t,r2.text)
ok('an unknown island is not found',g.get(H+'/laamu-atoll/nowhere').status_code==404 and g.get(H+'/laamu-atoll/gan/',allow_redirects=False).status_code==301)
# An island that is closed again leaves the pages.
gan=next(i for i in m['islands'] if i['name']=='Gan');q=a.put(B+f"islands/{gan['id']}",json=dict(shown=False));ok('a closed island has no page',q.ok and g.get(H+'/laamu-atoll/gan').status_code==404 and '/laamu-atoll/gan<' not in g.get(H+'/sitemap.xml').text,q.text);a.put(B+f"islands/{gan['id']}",json=dict(shown=True))
ok('visitors cannot change it',v.put(B+'seo',json=dict(on=False)).status_code==401 and v.get(B+'seo').status_code==401)
ok('the line of Google is taken',a.put(B+'seo',json=dict(code='<meta name="google-site-verification" content="abcdefghij_klmnopqrstuvwxyz-0123456789ABCDE" />')).ok and 'name="google-site-verification" content="abcdefghij_klmnopqrstuvwxyz-0123456789ABCDE"' in g.get(H+'/').text);ok('nonsense is not',a.put(B+'seo',json=dict(code='"><script>')).status_code==400)
a.put(B+'seo',json=dict(on=False));ok('the switch hides all',all(hid(g.get(H+u)) for u in U) and g.get(H+'/sitemap.xml').status_code==404);a.put(B+'seo',json=dict(on=True,code=''))
a.put(B+'public',json=dict(on=False));ok('a closed map hides all',hid(g.get(H+'/')) and g.get(H+'/laamu-atoll').status_code==404 and g.get(H+'/sitemap.xml').status_code==404);a.put(B+'public',json=dict(on=True))
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,device_scale_factor=2);e=c.new_page();e.set_default_timeout(8000);err=[];e.on('pageerror',lambda x:err.append(str(x)))
  for u,f in(('/laamu-atoll','atoll'),('/laamu-atoll/fonadhoo','island')):
    e.goto(H+u);e.wait_for_timeout(300);ok(f+': fits a phone',e.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    if SHOT:e.screenshot(path=f'{SHOT}/{f}.png')
  e.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");e.goto(H+f"/?island={gan['id']}");e.wait_for_timeout(5000);ok('the button opens the map on that island',e.evaluate("localStorage.getItem('isle')")==str(gan['id']) and e.evaluate('location.pathname+location.search')=='/',e.url)
  w=e.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];return (await import(`/v/${B}/map.js`)).M.where()}");ok('and looks at it',w==gan['id'],w)
  c.request.post(B+'login',data=dict(username='admin01',password='admin-pass-1'),headers={'X-App':'1'});e.goto(H);e.wait_for_timeout(3000)
  for x in('Accept','Not now','Continue without it'):
    if e.get_by_text(x,exact=True).count():e.get_by_text(x,exact=True).first.click();e.wait_for_timeout(500)
  e.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await (await import(`/v/${B}/settings.js`)).settings()}");e.locator('#page .it').filter(has_text='Google Search').first.click();e.wait_for_selector('#page input[name=code]');ok('the page in Settings','Show on Google' in e.inner_text('#page'))
  e.wait_for_timeout(700)
  if SHOT:e.screenshot(path=f'{SHOT}/settings.png')
  ok('no errors',not err,err);b.close()
print('ALL OK' if not bad else f'{bad} BAD',n);raise SystemExit(bool(bad))
