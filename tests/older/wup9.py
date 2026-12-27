import requests,time,subprocess
L='http://localhost:8080/api/';s=requests.Session();s.headers['X-App']='1'
r=s.post(L+'login',json=dict(username='admin01',password='admin-pass-1'));print(r.status_code,r.text[:200])
print('undo move',s.put(L+'internet',json=dict(mode='off')).text);b=s.get(L+'map').json();print('before',s.get(L+'state').json().get('version'),len(b['shapes']))
r=s.post(L+'update',headers={'X-Password':'admin-pass-1'},data=open('/home/claude/FonadhooMap-update-1.9.0.zip','rb').read());print(r.status_code,r.text[:200])
for i in range(60):
  time.sleep(2)
  try:
    j=s.get(L+'state',timeout=3).json()
    if j.get('version')=='1.9.0':break
  except Exception:pass
print('after',i*2,'s',str(j)[:300]);m=s.get(L+'map').json();print(len(m['shapes']),list(m)[:20])
svg=open('/home/claude/svg/s.svg','rb').read();print(s.post(L+'mapfile',headers={'X-Name':'x.svg'},data=svg).status_code)
for i in range(60):
  time.sleep(2);j=s.get(L+'mapfile').json()
  if j['state']!='working':break
print('svg on Windows',j['state'],i*2,'s',(j.get('summary') or {}).get('matched'),j.get('error'))
print(s.get('http://localhost:8080/').status_code,s.get('http://localhost:8080/og.jpg').status_code)
import base64,io,uuid
s.put(L+'public',json=dict(on=True));a=[x for x in m['shapes'] if x['en']][0]
r=requests.get('http://localhost:8080/og/'+a['id']+'.png');open('/tmp/og_win.png','wb').write(r.content);print('share picture',r.status_code,len(r.content),'title',a['en'] in requests.get('http://localhost:8080/h/'+a['id']).text)
print('samples',len(s.get(L+'map').json()['samples']),'rights',len(s.get(L+'state').json()['user']['rights']))
print('photo',s.post(L+'photos',json=dict(id=str(uuid.uuid4()),address=a['id'],slot=1,photo=base64.b64encode(open('/tmp/house.jpg','rb').read()).decode())).text)
print('fonts',[requests.get('http://localhost:8080/'+f).status_code for f in('faruma.woff2','app.js','cover.jpg')],s.get(L+'lists').status_code)
print('correction',s.post(L+'corrections',json=dict(address=a['id'],en='Test')).status_code,len(s.get(L+'corrections').json()));print('point',s.post(L+'points',json=dict(x=1,y=2,lat=1.83,lng=73.5,acc=5,near='x')).status_code,len(s.get(L+'points').json()['points']))
import re
h=requests.get('http://localhost:8080/').text;u=re.search(r'/v/\w+/app\.js',h)[0];print('program',u,requests.get('http://localhost:8080'+u).status_code,u.rsplit('/',1)[0] in requests.get('http://localhost:8080/sw.js').text.replace("' + ","") or u.split('/')[2] in requests.get('http://localhost:8080/sw.js').text)
t=time.time();r=s.post(L+'prelist/read',data=open('/tmp/slist.jpg','rb').read());j=r.json();print('photo on Windows',r.status_code,round(time.time()-t),'s',len(j.get('rows',[])),j.get('who'),j.get('error'))
if r.ok:
  C=s.post(L+'prelist/check',json=dict(rows=j['rows'],who='Hassaan')).json();print(s.post(L+'prelist/save',json=dict(name='A',who='Hassaan',rows=C['rows'],houses=C['houses'],to='me')).text)
