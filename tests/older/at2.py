import requests,openpyxl,io,json
B='http://localhost:8080/api/';H={'X-App':'1'};F=[]
def ck(n,c):
  if not c:F.append(n);print('FAIL',n)
def S():s=requests.Session();s.headers.update(H);return s
a=S();ck('state setup',a.get(B+'state').json()['setup'])
ck('map needs sign-in',a.get(B+'map').status_code==401)
ck('csrf',requests.post(B+'setup',json=dict(username='evil',password='x'*9)).status_code==403)
ck('origin',a.post(B+'setup',json={},headers={'Origin':'http://evil.com'}).status_code==403)
ck('host',a.get(B+'state',headers={'Host':'evil.com'}).status_code==403)
ck('short pw',a.post(B+'setup',json=dict(username='admin01',password='abc')).status_code==400)
ck('setup',a.post(B+'setup',json=dict(username='admin01',password='admin-pass-1')).status_code==200)
ck('setup twice',a.post(B+'setup',json=dict(username='z1',password='admin-pass-1')).status_code==409)
m=a.get(B+'map').json();ck('1744',len(m['shapes'])==1744)
av=next(s for s in m['shapes'] if s['en']=='autumn Villa')['id'];b2=next(s for s in m['shapes'] if s['en']=='Autumn')['id']
u={'admin':a}
for l in ['basic','viewer','reader','editor']:
  ck('mk '+l,a.post(B+'users',json=dict(username=l+'01',password='first-pass',level=l)).status_code==200)
  s=S();ck('in '+l,s.post(B+'login',json=dict(username=l.upper()+'01',password='first-pass')).status_code==200)
  ck('forced '+l,s.get(B+'map').status_code==403)
  ck('pw '+l,s.post(B+'password',json=dict(old='first-pass',password='own-pass-99')).status_code==200);u[l]=s
ck('dup user',a.post(B+'users',json=dict(username='BASIC01',password='first-pass',level='basic')).status_code==409)
det=a.get(B+'address/'+av).json()['details'];fid={d['label']:d['id'] for d in det}
body=dict(en='autumn Villa',dv='އޯޓަމް ވިލާ',b='B-181',n='',h=True,details=[dict(id=fid['Owner'],value='SECRETOWNER'),dict(id=fid['Owner number'],value='7000000'),dict(id=fid['Status'],value='Occupied')],meters=[dict(kind='electricity',label='Ground floor',number='E-0001'),dict(kind='electricity',label='First floor',number='E-0002'),dict(kind='water',label='',number='W-0001')])
ck('edit',u['editor'].put(B+'address/'+av,json=body).status_code==200)
exp={'basic':(0,0,0,0),'viewer':(1,1,0,0),'reader':(0,1,0,0),'editor':(1,1,1,0),'admin':(1,1,1,1)}
for l,(d,mt,e,ad) in exp.items():
  s=u[l];t=s.get(B+'address/'+av).text
  ck(l+' owner',('SECRETOWNER' in t)==bool(d) and ('7000000' in t)==bool(d));ck(l+' meters',('E-0002' in t)==bool(mt))
  ck(l+' map leak','SECRET' not in s.get(B+'map').text and '"u"' not in (s.get(B+'map').text if not e else ''))
  ck(l+' edit',(s.put(B+'address/'+av,json=body).status_code==200)==bool(e))
  ck(l+' import',(s.post(B+'import/preview',data=b'x').status_code==400)==bool(e)and(e or s.post(B+'import/save',json={}).status_code==403))
  for p in ['users','fields','history','settings']:ck(l+' '+p,(s.get(B+p).status_code==200)==bool(ad))
  for me,p in [('post','users'),('put','users/1'),('post','fields'),('put','fields/1'),('put','settings')]:
    c=getattr(s,me)(B+p,json={}).status_code;ck(f'{l} {me} {p} {c}',(c==400)if ad else c==403)
ck('meter dup',a.put(B+'address/'+b2,json=dict(en='Autumn',b='B-181',meters=[dict(kind='water',number='W-0001')])).status_code==409)
ck('bad choice',a.put(B+'address/'+b2,json=dict(en='Autumn',b='B-181',details=[dict(id=fid['Status'],value='zz')])).status_code==400)
ck('sql',a.put(B+'address/'+b2,json=dict(en="Autumn'); DROP TABLE users;--",b='B-181')).status_code==200)
a.put(B+'address/'+b2,json=dict(en='Autumn',b='B-181'))
U=a.get(B+'users').json();aid=next(x['id'] for x in U if x['level']=='admin')
ck('last admin',a.put(B+f'users/{aid}',json=dict(level='basic')).status_code==400)
vid=next(x['id'] for x in U if x['level']=='viewer');a.put(B+f'users/{vid}',json=dict(level='viewer',active=False));ck('disabled',u['viewer'].get(B+'map').status_code==401);a.put(B+f'users/{vid}',json=dict(level='viewer'))
wb=openpyxl.Workbook();w=wb.active;w.append(['Block','Plot number','English name','Dhivehi name','Owner','Junk']);w.append(['B-56',224,'Sample A','ސިނަމާ','Own A','q']);w.append(['181','','Ihaa','އިހާ',None,None]);w.append(['','','Nowhere',None,None,None]);f=io.BytesIO();wb.save(f)
r=u['editor'].post(B+'import/preview',data=f.getvalue()).json();print(r)
ck('import match',[bool(x.get('id')) for x in r.get('rows',[])]==[True,True,False]);ck('import save',u['editor'].post(B+'import/save',json=dict(rows=r['rows'])).json().get('saved')==2)
x=S();c=[x.post(B+'login',json=dict(username='nobody',password='bad-password')).status_code for _ in range(7)];ck(f'throttle {c}',c[-1]==429)
ck('traversal',requests.get('http://localhost:8080/..%2fserver.js').status_code==404 and requests.get('http://localhost:8080/server.js').status_code==404)
import time
ck('busy port',a.put(B+'settings',json=dict(port=8099,lan=False)).status_code==200);time.sleep(1.5)
ck('moved',requests.get('http://localhost:8099/api/state').status_code==200)
s=a.put('http://localhost:8099/api/settings',json=dict(port=json.load(open('/tmp/fmdata/config.json'))['dbPort'],lan=False));ck('db port refused',s.status_code==400)
a.put('http://localhost:8099/api/settings',json=dict(port=8080,lan=False));time.sleep(1.5);ck('back',requests.get(B+'state').status_code==200)
print('hist',len(a.get(B+'history').json()));print('FAILED' if F else 'ALL OK',F)
