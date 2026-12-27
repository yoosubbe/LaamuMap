from playwright.sync_api import sync_playwright as SP
import requests
exec(open('/home/claude/win/phlib.py').read())
s=requests.Session();s.headers['X-App']='1';A='http://localhost:8080/api/';s.post(A+'login',json=dict(username='admin01',password='admin-pass-1'));P0=s.get(A+'map').json()['place'];print('place set',bool(P0))
VIS="(()=>{const b=document.getElementById('locb');return b&&!b.hidden&&getComputedStyle(b).display!=='none'&&b.getBoundingClientRect().width>0})()"
with SP() as p:
  for name,pl in (('with place',P0 or dict(a=2.7e-6,b=1e-7,tx=180.2,ty=126.6)),('no place',None)):
    s.put(A+'place',json=dict(place=pl,how='gps'));g,c,b=start(p);g.wait_for_timeout(1200);print(name,'signed in',g.evaluate(VIS))
    if g.locator('#ovl .btn').count():g.click('#ovl .btn >> nth=0')
    g.click('[aria-label=Menu]');g.wait_for_timeout(400);g.locator('#side .nv:has-text("Sign out")').click();g.wait_for_timeout(800)
    if g.locator('.ask .btn').count():g.click('.ask .btn >> nth=0')
    g.wait_for_timeout(2500);print(name,'signed out',g.evaluate(VIS),'cover',g.locator('.cc').count());shot(g,'so');b.close()
  if P0:s.put(A+'place',json=dict(place=P0,how='gps'))
  print(ERR)
