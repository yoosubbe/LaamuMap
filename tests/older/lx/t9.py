import requests,subprocess,time,os,json,hashlib
B='http://localhost:8080/api/';s=requests.Session();s.headers['X-App']='1'
def sh(*a):r=subprocess.run(['unshare','-m','bash','/tmp/lx/ns.sh',*a],capture_output=True,text=True,timeout=280);print(r.stdout[-2600:],r.stderr[-800:],'exit',r.returncode);return r
def dump(b,x):
  o={}
  for k in ['map','users','fields','history','month','checks','mapversions','photos','lists','corrections','points','options','signin','lines/removed','metered','houses']:
    r=x.get(b+k);o[k]=(r.status_code,hashlib.sha1(r.content).hexdigest()[:10],len(r.content))
  return o
os.system("pkill -u laamumap; rm -rf /var/lib/laamumap /opt/laamumap /etc/laamumap.env /tmp/lx/pid /tmp/lx/log /tmp/lx/left /tmp/lx/liveok /etc/systemd/system/laamumap.service")
r=s.post(B+'login',json=dict(username='admin01',password='admin-pass-1'));print(r.status_code)
print('internet',s.put(B+'internet',json=dict(mode='token',host='map.test',token='A'*80)).text);time.sleep(3);print(s.get(B+'internet').text)
print('bad pw',s.post(B+'move',json=dict(password='nope-nope')).text);v=requests.Session();v.headers['X-App']='1';v.post(B+'login',json=dict(username='viewer01',password='own-pass-99'));print('viewer',v.post(B+'move',json=dict(password='own-pass-99')).status_code)
u=s.post(B+'move',json=dict(password='admin-pass-1')).json();print(u['url'][:24],u['open']);C=u['url'].rsplit('/',1)[1];U='http://localhost:8080/m/'+C
for x in ['/data','/app','']:
  r=requests.get('http://localhost:8080/m/'+'a'*16+x);print('wrong code',r.status_code,r.text[:60].strip())
print('wrong post',requests.post('http://localhost:8080/m/'+'a'*16+'/done').status_code)
a=dump(B,s);open('/tmp/lx/i.sh','wb').write(requests.get(U).content);t=time.time();r=sh('bash','/tmp/lx/i.sh');print(round(time.time()-t),'s')
P=json.load(open('/var/lib/laamumap/config.json'));print({k:v for k,v in P.items() if k not in('dbPassword','waiting','net')},P['net'],P['waiting']['mode']);B2=f"http://localhost:{P['port']}/api/";n=requests.Session();n.headers['X-App']='1';print('login new',n.post(B2+'login',json=dict(username='admin01',password='admin-pass-1')).status_code)
b=dump(B2,n);print('same',all(a[k]==b[k] for k in a if k not in('history','options')),{k:(a[k],b[k]) for k in a if a[k]!=b[k]});print(n.get(B2+'settings').json()['database'],n.get(B2+'settings').json()['net'])
# something new on the old one after the copy, then switch
ad=[x for x in s.get(B+'map').json()['shapes'] if (x['en'] or '').startswith('Sunset')][0]['id'];print('late',s.put(B+'address/'+ad,json=dict(en='Sunset late',dv='',details=[],meters=[])).status_code)
print('--- switch while site does answer');open('/tmp/lx/liveok','w').close();sh('laamumap','switch')if 0 else None
open("/tmp/lx/liveok","w").close();real=open('/var/lib/laamumap/move-from').read();sh('bash','-c','sed -i s#https://map.test/m#http://localhost:8080/m# /var/lib/laamumap/move-from; laamumap switch')
time.sleep(3);P=json.load(open('/var/lib/laamumap/config.json'));B2=f"http://localhost:{P['port']}/api/";print(P['net']['mode'],P['net']['host'],'waiting' in P)
print('new has late',any(x['en']=='Sunset late' for x in n.get(B2+'map').json().get('shapes',[])),n.get(B2+'internet').text);print('old',s.get(B+'internet').text,s.put(B+'address/'+ad,json=dict(en='x')).text)
print('new writes',n.put(B2+'address/'+ad,json=dict(en='Sunset two',dv='',details=[],meters=[])).status_code);sh('laamumap','status');sh('laamumap','switch');sh('bash','/tmp/lx/i.sh')
print(open('/tmp/lx/log').read()[-900:],os.path.exists('/tmp/lx/left') and open('/tmp/lx/left').read()[:500])
