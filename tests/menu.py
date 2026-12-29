# The names and lines in the menu, and Settings, Menu names. On a filled test map (setup_fresh.py, mk_users.py). Everything is invented.
import os,requests
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';A=U+'api/';bad=0
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else x)
def user(n,p):
  s=requests.Session();s.headers['X-App']='1'
  if n: assert s.post(A+'login',json=dict(username=n,password=p)).ok
  return s
a=user('admin01','admin-pass-1');r=user('owner01','own-pass-99');o=user(None,None)
def put(s,**k): return s.put(A+'menunames',json=k)
menu=lambda s:s.get(A+'state').json().get('menu')
for k in list(menu(a) or {}): put(a,key=k,first=True)
pub=a.get(A+'state').json()['public']
if not pub: a.put(A+'public',json=dict(on=True))
ok('only with the right for settings',put(r,key='view',name='X').status_code==403 and put(o,key='view',name='X').status_code in(401,403) and menu(a)=={})
ok('a wrong key is refused',put(a,key='../x',name='X').status_code==400 and put(a,key='__proto__',name='X').status_code==400)
ok('too long is refused',put(a,key='view',name='x'*41).status_code==400 and put(a,key='view',about='x'*91).status_code==400)
ok('a word that the public must not see is refused',put(a,key='view',about='For the Council').status_code==400 and put(a,key='share',name='Meter  reading').status_code==400)
put(a,key='cables/all',name='Every cable');put(a,key='view',name='Look around',about='  Find   it ')
ok('everyone signed in gets it',menu(r)=={'cables/all':{'name':'Every cable'},'view':{'name':'Look around','about':'Find it'}},menu(r))
ok('the public gets no words of the modules',menu(o)=={'view':{'name':'Look around','about':'Find it'}} and 'every cable' not in o.get(A+'state').text.lower(),menu(o))
ok('it is in the history',any(e['action']=='Name in the menu changed' for e in a.get(A+'history').json()))
put(a,key='view',first=True);put(a,key='cables/all',first=True);ok('first names back',menu(a)=={})
with sync_playwright() as p:
  b=p.chromium.launch()
  def page(s,size=None,off=True):
    c=b.new_context(viewport=size or dict(width=390,height=844),service_workers='block' if off else 'allow');c.add_init_script("localStorage.setItem('accepted','99');localStorage.setItem('locoff',String(Date.now()+9e9));if(!localStorage.folds)localStorage.folds='{\"map\":true,\"cables\":true}'")
    if s is not o: c.add_cookies([dict(name=k.name,value=k.value,url=U) for k in s.cookies])
    g=c.new_page();g.set_default_timeout(6000);g.on('pageerror',lambda e:ok('no error',False,str(e)));g.goto(U);g.wait_for_timeout(2300);n=g.get_by_text('Not now')
    if n.count(): n.first.click();g.wait_for_timeout(300)
    return g
  open9=lambda g:(g.locator('[aria-label="Open the menu"],[aria-label="Menu"]').first.click(),g.wait_for_timeout(400));say=lambda g:g.locator('#side').inner_text()
  g=page(a);open9(g);t=say(g);ok('a line under each name','House details\nNames, shops and marks' in t and 'All lines\nList with length and depth' in t,t)
  ok('every line of the menu has one',not g.evaluate("()=>[...document.querySelectorAll('#side .kids .nv')].filter(e=>!e.querySelector('small')).map(e=>e.innerText).filter(t=>/^(View|House details|Set map|Lines|All lines)/.test(t)).length"))
  g.locator('#side .nv',has_text='Settings').click();g.wait_for_timeout(500);g.locator('#page .it',has_text='Menu names').click();g.wait_for_timeout(300)
  g.locator('#page .it',has_text='Lines on the map').click();g.wait_for_timeout(300);g.fill('[name=name]','Pipes and wires');g.fill('[name=about]','');g.click('#page .btn[type=submit]');g.wait_for_timeout(700)
  ok('saved, and back on the list',g.locator('#page .it',has_text='Pipes and wires').count()==1 and menu(a)=={'cables/cables':{'name':'Pipes and wires','hide':True}},menu(a))
  g.locator('#page .it',has_text='House details').click();g.wait_for_timeout(300);g.locator('#page .sw').click();g.click('#page .btn[type=submit]');g.wait_for_timeout(700);ok('a line can be hidden',menu(a)['edit']=={'hide':True},menu(a))
  g.reload();g.wait_for_timeout(2300);open9(g);t=say(g);ok('the menu shows the new name, without a line','Pipes and wires\nAll lines' in t and 'House details\nSet map' in t,t)
  g.locator('#side .nv',has_text='Pipes and wires').click();g.wait_for_timeout(900);ok('and the button on the map too',g.locator('.chip.md').inner_text()=='Pipes and wires')
  g=page(o);ok('public: no word of the modules','Pipes' not in g.content());open9(g);ok('public: the menu works','Share this map\nSend the link to someone' in say(g),say(g))
  g=page(r);open9(g);ok('someone without the right has no such page','Menu names' not in g.content())
  g=page(a);open9(g);g.locator('#side .nv',has_text='Settings').click();g.wait_for_timeout(500);g.locator('#page .it',has_text='Menu names').click();g.locator('#page .it',has_text='Pipes and wires').click();ok('the first name is told','Its first name is "Lines on the map"' in g.locator('#page').inner_text())
  g.click('text=Back to the first name');g.wait_for_timeout(700);ok('first name back on the screen',g.locator('#page .it',has_text='Lines on the map').count()==1 and 'cables/cables' not in menu(a))
  put(a,key='map',name='<b>Look</b>',about='ފަޅު ގޯތި');g=page(a,off=False);g.wait_for_timeout(2500);g.reload();g.wait_for_timeout(2500);g.context.set_offline(True);g.reload();g.wait_for_timeout(3500)
  open9(g);t=say(g);ok('without internet too, and as plain text','<b>Look</b>\nފަޅު ގޯތި' in t,t);b.close()
for k in list(menu(a)): put(a,key=k,first=True)
if not pub: a.put(A+'public',json=dict(on=False))
print('ALL OK' if not bad else f'{bad} BAD')
