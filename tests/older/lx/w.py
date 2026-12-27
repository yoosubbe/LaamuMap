exec(open('/tmp/lx/t.py').read().split("r=s.post(B+'login'")[0])
r=s.post(B+'login',json=dict(username='admin01',password='admin-pass-1'));print(r.status_code,s.get(B+'settings').json()['version'])
print(s.post(B+'update',headers={'X-Password':'admin-pass-1'},data=open('/home/claude/FonadhooMap-update-1.7.1.zip','rb').read()).text);time.sleep(6)
for i in range(60):
  try:
    if s.get(B+'state',timeout=3).json().get('version')=='1.7.1':break
  except Exception:pass
  time.sleep(2)
print('no lan',s.post(B+'move',json=dict(password='admin-pass-1')).text);print(s.put(B+'settings',json=dict(port=8080,lan=True)).text);time.sleep(9)
for i in range(30):
  try:s.get(B+'state',timeout=3).json();break
  except Exception:time.sleep(2)
u=s.post(B+'move',json=dict(password='admin-pass-1')).json();print({**u,'url':u['url'][:26]})
U=u['url'];open('/tmp/lx/i.sh','wb').write(requests.get(U).content);print(requests.get(U).text.split("U='")[1][:26]);a=dump(B,s);t=time.time();sh('bash','/tmp/lx/i.sh');print(round(time.time()-t),'s')
P=json.load(open('/var/lib/laamumap/config.json'));B2=f"http://localhost:{P['port']}/api/";n=requests.Session();n.headers['X-App']='1';print(P['port'],n.post(B2+'login',json=dict(username='admin01',password='admin-pass-1')).status_code);b=dump(B2,n);print('same',{k:(a[k],b[k]) for k in a if a[k]!=b[k]});print(open('/etc/laamumap.env').read())
print('--- broken data during the switch');open('/tmp/lx/nodata','w').close();sh('laamumap','switch');os.remove('/tmp/lx/nodata');h=[x['id'] for x in s.get(B+'map').json()['shapes'] if x['en']][3]
print('old still writes',s.put(B+'address/'+h,json=dict(en='After failure',dv='',details=[],meters=[])).status_code);sh('laamumap','switch');print('late there',any(x['en']=='After failure' for x in requests.Session().get(B2+'map').json().get('shapes',[])) or n.post(B2+'login',json=dict(username='admin01',password='admin-pass-1')).status_code==200 and any(x['en']=='After failure' for x in n.get(B2+'map').json()['shapes']))
