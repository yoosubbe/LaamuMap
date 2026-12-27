# Screens on a phone and a computer. First: make_test_list.py /tmp/slist.jpg, setup_fresh.py, mk_users.py. Pictures go to /tmp/shot-*.png
import sys,re,json,requests
from playwright.sync_api import sync_playwright
import os;U=os.environ.get('FM_URL','http://localhost:8080')+'/';O='/tmp/shot-'
B=U+'api/'
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';assert s.post(B+'login',json=dict(username=u,password=p)).ok;return s
a=S('admin01','admin-pass-1')
errs=[]
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader'])
  def user(u,pw,w=390,hh=844,sc=2):
    c=b.new_context(viewport=dict(width=w,height=hh),device_scale_factor=sc,has_touch=w<900,is_mobile=w<900);s=S(u,pw);c.add_cookies([dict(name='fm',value=s.cookies.get('fm'),url=U)]);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text));g.goto(U);g.wait_for_selector('#dock input');g.wait_for_timeout(900);return g
  shot=lambda g,n:(g.wait_for_timeout(350),g.screenshot(path=O+n+'.png'))
  def menu(g,t):
    if not g.is_visible('#side.on'):
      while g.is_visible('#page .bk'):g.click('#page .bk');g.wait_for_timeout(200)
      g.click('[aria-label=Menu]');g.wait_for_timeout(300)
    while g.locator('#side .fd:not(.open) > .nv').count():g.locator('#side .fd:not(.open) > .nv').first.click()
    g.click(f'#side .nv:has(span:text-is("{t}"))');g.wait_for_timeout(500)
  g=user('taker01','own-pass-99');menu(g,'Houses');shot(g,'1houses-reader')
  g.click('text=Upload a list');g.set_input_files('[name=file]','/tmp/slist.jpg');shot(g,'2upload');g.click('text=Read the list');g.wait_for_timeout(5000);shot(g,'3reading');g.wait_for_selector('h1:text-is("Check the list")',timeout=90000);shot(g,'4check-reader');g.screenshot(path=O+'4full.png',full_page=True)
  g.fill('[name=ln]','North Area 1');g.click('button:has-text("Add this list")');g.wait_for_timeout(300);shot(g,'5ask1')
  if g.is_visible('text=Save anyway'):g.click('text=Save anyway');g.wait_for_timeout(500);shot(g,'6whose')
  if g.is_visible('text=No, it is not mine'):g.click('text=No, it is not mine');g.wait_for_timeout(400)
  shot(g,'7notyours');g.click('.ask button:text-is("Add it anyway")');g.wait_for_selector('h1:text-is("Saved")');shot(g,'8saved')
  m=user('admin01','admin-pass-1');menu(m,'Houses');shot(m,'9waiting');m.click('.it:has-text("North Area 1")');m.wait_for_selector('h1:text-is("Check the list")');shot(m,'10check-admin')
  m.click('.it:has-text("Tombasy")');m.wait_for_timeout(400);shot(m,'11same');m.click('text=Yes, the same house');m.wait_for_timeout(900);m.click('.it:has-text("Newmoom")');m.wait_for_timeout(400);shot(m,'12like');m.click('text=No, another house');m.wait_for_timeout(900);shot(m,'13after')
  m.click('.it:has-text("Newmoom")');m.fill('[name=nm]','Newmood');shot(m,'14edit');m.click('text=This is right');m.wait_for_timeout(900);m.click('button:has-text("houses"):has-text("Add")');m.wait_for_timeout(500)
  if m.is_visible('text=Save anyway'):m.click('text=Save anyway')
  m.wait_for_selector('h1:text-is("Saved")');shot(m,'15saved');m.click('text=Set places on the map');m.wait_for_timeout(800);shot(m,'16no');m.click('.it:has-text("Sea View")');m.wait_for_timeout(600);shot(m,'17byheart');m.click('text=Set its place on the map');m.wait_for_timeout(1500);shot(m,'18pin')
  box=m.evaluate("()=>{const e=document.querySelector('#rqb');return e.innerText}");print(box)
  m.mouse.move(200,300)
  for i in range(8):
    if 'no name' in m.inner_text('#rqb'):break
    m.evaluate("()=>{}");m.touchscreen.tap(195,300) if False else None
    m.mouse.move(200,330);m.mouse.down();m.mouse.move(150-i*4,280+i*9,steps=6);m.mouse.up();m.wait_for_timeout(900)
  shot(m,'19pin2');print(m.inner_text('#rqb'));nx=m.locator('text=Save, then the next house')
  if 'no name' in m.inner_text('#rqb'):nx.click();m.wait_for_timeout(2500);shot(m,'20next');print(m.inner_text('#rqt'),m.inner_text('#rqb'))
  m.click('#rqt [aria-label=Close]');m.wait_for_timeout(900);shot(m,'21list')
  # admin uploads again: known now, someone else's name
  m.click('text=Upload a list');m.set_input_files('[name=file]','/tmp/slist.jpg');m.click('text=Read the list');m.wait_for_selector('h1:text-is("Check the list")',timeout=90000);shot(m,'22again');m.click('.it:has-text("Lantern")');m.wait_for_timeout(700);shot(m,'23alt');m.click('text=This is right');m.wait_for_timeout(900);m.click('button:has-text("houses"):has-text("Add")');m.wait_for_timeout(500);shot(m,'25');
 
  if m.is_visible('text=Save anyway'):m.click('text=Save anyway');m.wait_for_timeout(500);shot(m,'26')
  if m.is_visible('.ask button:text-is("owner01")'):m.click('.ask button:text-is("owner01")');m.wait_for_timeout(500);shot(m,'27')
  m.click('.ask button:has-text("Give it to")');m.wait_for_selector('h1:text-is("Saved")');shot(m,'28');menu(m,'Reading lists') if False else None
  g.click('#page .bk');g.wait_for_timeout(500);g.reload();g.wait_for_timeout(1500);menu(g,'Read');g.wait_for_timeout(1200);shot(g,'30read');g.click('#sheet button:has-text("List")');g.wait_for_timeout(500);shot(g,'31list');g.click('.it:has-text("My lists")');g.wait_for_timeout(500);shot(g,'32my');g.click('.it:has-text("North Area 1")');g.wait_for_timeout(500);shot(g,'33one');g.click('.it:has-text("Tombasee")');g.wait_for_timeout(900);shot(g,'34card')
  w=user('admin01','admin-pass-1',1366,860,1);w.wait_for_timeout(500)
  menu(w,'Houses');w.wait_for_timeout(700);shot(w,'40pc');menu(w,'Reading lists');w.wait_for_timeout(700);shot(w,'41pc')
  b.close()
print('errors',errs)
