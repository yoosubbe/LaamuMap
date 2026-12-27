import requests,time,json,subprocess
P=json.load(open('/var/lib/laamumap/config.json'))['port'];B=f'http://localhost:{P}/api/';s=requests.Session();s.headers['X-App']='1';print(s.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).status_code,s.get(B+'settings').json()['version'],{u['username']:len(u['rights']) for u in s.get(B+'users').json()})
b=s.get(B+'month').json()['meters'];print(s.post(B+'update',headers={'X-Password':'admin-pass-1'},data=open('/home/claude/FonadhooMap-update-1.9.0.zip','rb').read()).text)
for i in range(60):
  time.sleep(1)
  try:
    j=s.get(B+'settings',timeout=3).json()
    if j.get('version')=='1.9.0':break
  except Exception:pass
print(i,j['version'],j['failed'],{u['username']:len(u['rights']) for u in s.get(B+'users').json()});a=s.get(B+'month').json()['meters'];print('readings kept',[(x['id'],x['v'],x['lv']) for x in a]==[(x['id'],x['v'],x['lv']) for x in b],len(a),len(s.get(B+'map').json()['shapes']))
t=time.time();r=s.post(B+'prelist/read',data=open('/tmp/slist.jpg','rb').read());j=r.json();print('photo in the container',r.status_code,round(time.time()-t),'s',len(j.get('rows',[])),j.get('who'),j.get('error'));C=s.post(B+'prelist/check',json=dict(rows=j['rows'],who='Hassaan')).json();r=s.post(B+'prelist/save',json=dict(name='North Area 1',who='Hassaan',rows=C['rows'],houses=C['houses'],to='me'));print(r.text)
