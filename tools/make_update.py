# Makes the ZIP that is uploaded in the app: python3 make_update.py <release folder> <version> <out.zip> [module id]
# NOSIGN=1 leaves out the signature. Such a ZIP only works on the server computer itself.
import sys,os,json,hashlib,zipfile
a,v,o=sys.argv[1:4];m=(sys.argv[4:] or [None])[0];F={}
for r,_,fs in os.walk(a):
  for f in fs:
    if f.endswith(('.map','.d.ts','.d.cts','.d.mts')) or '/.bin' in r:continue
    p=os.path.join(r,f);n=os.path.relpath(p,a).replace(os.sep,'/');b=open(p,'rb').read()
    if n=='package.json' and not m:j=json.loads(b);j['version']=v;b=json.dumps(j,indent=2).encode()
    F[n]=b
with zipfile.ZipFile(o,'w',zipfile.ZIP_DEFLATED) as z:
  i=dict(app='laamumaps-module:'+m if m else 'fonadhoo-map',version=v,launcher=1,files={n:hashlib.sha256(b).hexdigest() for n,b in F.items()})
  import subprocess
  if os.environ.get('NOSIGN') is None:i['signature']=subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'sign.mjs')],input=json.dumps(i).encode(),capture_output=True,check=True).stdout.decode()
  z.writestr('update.json',json.dumps(i))
  for n,b in F.items():z.writestr(('module/' if m else 'app/')+n,b)
print(o,os.path.getsize(o),len(F))
