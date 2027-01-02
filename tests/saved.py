# The packed map and the copy on the phone (2.14.0): the same content as before, asked for only when it changed, gone at sign-out. After setup_fresh.py, on a map with Gan or without.
import json,os,re,subprocess,sys,time,requests
from playwright.sync_api import sync_playwright
U=os.environ.get('FM_URL','http://localhost:8080')+'/';B=U+'api/';H=os.path.dirname(os.path.abspath(__file__));bad=0
def ok(t,v,x=''):
  global bad;print('ok ' if v else 'BAD',t,'' if v else x);bad+=not v
def S(u=None,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1'
  if u:r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
def packed(s,have=''):return s.get(B+'map?p=1'+('&have='+have if have else ''))
un=lambda b:json.loads(subprocess.run(['node',H+'/unpack.mjs'],input=b,capture_output=True,check=True).stdout)
def near(a,b):
  if isinstance(a,dict) and isinstance(b,dict):return a.keys()==b.keys() and all(near(a[k],b[k]) for k in a)
  if isinstance(a,list) and isinstance(b,list):return len(a)==len(b) and all(map(near,a,b))
  if isinstance(a,str) and isinstance(b,str) and a[:1]=='M' and a!=b:return re.findall('[MLCZ]',a)==re.findall('[MLCZ]',b) and [float(x) for x in re.findall(r'-?[\d.]+',a)]==[float(x) for x in re.findall(r'-?[\d.]+',b)]
  if isinstance(a,(int,float)) and isinstance(b,(int,float)) and not isinstance(a,bool):return abs(a-b)<=.0051
  return a==b
a=S('admin01','admin-pass-1');a.put(B+'public',json=dict(on=True));p=S()
if not any(u['username']=='sv_edit' for u in a.get(B+'users').json()['people' if isinstance(a.get(B+'users').json(),dict) else slice(None)]):
  for n,r in(('sv_edit',['edit','details']),('sv_read',['meters','read'])):
    x=a.post(B+'users',json=dict(username=n,password='first-pass-1',rights=r));assert x.ok,x.text;S(n,'first-pass-1').post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'))
e=S('sv_edit')
R={}
for n,s in(('admin',a),('editor',e),('visitor',p)):
  j=s.get(B+'map').json();r=packed(s);R[n]=r;m=un(r.content);k=[k for k in {*j,*m} if not near(j.get(k),m.get(k))];ok(n+': the packed map says the same',not k,k);ok(n+': it is not saved on the way',r.headers['cache-control']=='no-store')
  ok(n+': nothing is sent when it is the same',packed(s,r.headers['x-map']).status_code==204);ok(n+': state knows its mark',s.get(B+'state').json().get('map')==r.headers['x-map'])
ok('every mark is another one',R['admin'].headers['x-map']!=R['visitor'].headers['x-map'])
ok("a visitor with the admin's mark gets the visitor's map",packed(p,R['admin'].headers['x-map']).content==R['visitor'].content)
h=next(s for s in a.get(B+'map').json()['shapes'] if s.get('h') and s.get('en'));d=a.get(B+'address/'+h['id']).json()
def name(t):r=e.put(B+'address/'+h['id'],json=dict(en=t,dv=d.get('dv') or '',n=d.get('n') or '',c=d.get('c') or '',h=True,details=[]));assert r.ok,r.text
name('Zz Saved Test')
for n,s in(('admin',a),('editor',e),('visitor',p)):r=packed(s,R[n].headers['x-map']);ok(n+': a new name comes at once',r.status_code==200 and b'Zz Saved Test' in r.content)
name(d['en']);ok('back as it was: the old mark again',packed(p).headers['x-map']==R['visitor'].headers['x-map'])
a.put(B+'public',json=dict(on=False));ok('public map off: no map, no mark',packed(p).status_code==401 and 'map' not in p.get(B+'state').json());a.put(B+'public',json=dict(on=True))
with sync_playwright() as w:
  b=w.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True);c.add_init_script("try{localStorage.setItem('loc','no');localStorage.setItem('locAsked','1')}catch{}");g=c.new_page();got=[];err=[];g.on('pageerror',lambda x:err.append(str(x)))
  g.on('response',lambda r:got.append(r.status) if '/api/map?' in r.url else None)
  def go():got.clear();g.goto(U);g.wait_for_function("()=>document.querySelector('#dock')?.firstChild&&!document.querySelector('#cover')?.firstChild?.matches?.('.cv')",timeout=30000);g.wait_for_timeout(2500);return list(got)
  units="async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];return (await import(`/v/${B}/map.js`)).M.units.length}"
  rec="async()=>new Promise((ok,no)=>{const r=indexedDB.open('fonadhoo');r.onsuccess=()=>{const q=r.result.transaction('keep').objectStore('keep').get('map');q.onsuccess=()=>{const m=q.result;ok(m?{user:m.user,k:Object.keys(m).sort().join(),head:[...new Uint8Array(m.c??m.b??[]).slice(0,400)]}:null)}}})"
  ok('first time: the map comes',go()==[200]);n=g.evaluate(units);ok('and it is there',n>10,n);m=g.evaluate(rec);ok('saved, and locked',m and m['user']=='' and m['k']=='c,iv,tag,user' and b'background' not in bytes(m['head']),m)
  ok('second time: nothing is downloaded',go()==[],got);ok('and the same map is there',g.evaluate(units)==n)
  name('Zz Saved Test');ok('something changed: it comes again',go()==[200],got);name(d['en'])
  c.request.post(B+'login',data=dict(username='sv_read',password='own-pass-99'),headers={'X-App':'1'});x=go();ok('another person: another map',x==[200],x);m=g.evaluate(rec);ok('saved under that name only',m['user']=='sv_read',m)
  ok('and then from the phone',go()==[],got)
  c.set_offline(True);b2=g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1],s=await (await import(`/v/${B}/db.js`)).savedMap();return s?.b?.length>1000}");ok('the copy opens without internet',b2);c.set_offline(False)
  a.put(B+'users/%s'%next(u['id'] for u in (lambda j:j if isinstance(j,list) else j['people'])(a.get(B+'users').json()) if u['username']=='sv_read'),json=dict(rights=['edit'],active=True));go();m=g.evaluate(rec);ok('other rights: the copy follows',m and m['user']=='sv_read')
  g.evaluate("async()=>{const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];await fetch('/api/logout',{method:'POST',headers:{'X-App':'1','Content-Type':'application/json'},body:'{}'})}");go();m=g.evaluate(rec);ok("signed out: that person's copy is gone",m is None or m['user']=='',m);ok('no errors',not err,err);b.close()
print('BAD: %d'%bad if bad else 'all good');sys.exit(bad>0)
