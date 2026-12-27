import requests,time,subprocess,json,os,signal
P=json.load(open('/var/lib/laamumap/config.json'))['port'];B=f'http://localhost:{P}/api/'
def sh(*a):r=subprocess.run(['unshare','-m','bash','/tmp/lx/ns.sh',*a],capture_output=True,text=True,timeout=280);print((r.stdout+r.stderr)[-500:].strip(),'exit',r.returncode)
for i in range(6):sh('laamumap','restart')
s=requests.Session();s.headers['X-App']='1';print(s.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).status_code)
def upd(z,want):
  print(s.post(B+'update',headers={'X-Password':'admin-pass-1'},data=open(z,'rb').read()).text)
  for i in range(60):
    time.sleep(1)
    try:
      j=s.get(B+'settings',timeout=3).json()
      if i>4 and 'version' in j:print(i,j['version'],'failed',j['failed'],j['database'][:5]);break
    except Exception:pass
upd('/tmp/u172.zip','');h=[x['id'] for x in s.get(B+'map').json()['shapes'] if x['en']][0];r=requests.get(f'http://localhost:{P}/og/{h}.png');print('share picture',r.status_code,len(r.content));upd('/tmp/u173.zip','')
subprocess.run('pkill -9 -u laamumap',shell=True);time.sleep(1);open('/tmp/lx/pid','w').close();print('pid file left',os.path.exists('/var/lib/laamumap/database/postmaster.pid'));open('/var/lib/laamumap/database/postmaster.pid','r+').write('1\n') if os.path.exists('/var/lib/laamumap/database/postmaster.pid') else None
sh('systemctl','start');time.sleep(5);sh('laamumap','status');print(requests.get(B+'state').status_code)
sh('timeout','20','laamumap','reset-admin');sh('laamumap','status')
