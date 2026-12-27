import sys;sys.path.insert(0,'/home/claude/win');import shim
import requests,time,json,uuid,base64,io,datetime,openpyxl
B='http://localhost:8080/api/';H={'X-App':'1'};F=[]
def ck(n,c,i=''):
  if not c:F.append(n);print('FAIL',n,i)
def S(u=None,p='own-pass-99'):
  s=requests.Session();s.headers.update(H)
  if u:r=s.post(B+'login',json=dict(username=u,password=p));ck('login '+u,r.status_code==200,r.text)
  return s
a=S('admin01','admin-pass-1')
if a.get(B+'state').json()['version']!='1.9.0':
  print(a.post(B+'update',data=open('/tmp/u190.zip','rb').read(),headers={'X-Password':'admin-pass-1'}).json());time.sleep(13)
print(a.get(B+'state').json()['version'])
U={x['username']:x for x in a.get(B+'users').json()};print({k:len(v['rights']) for k,v in U.items()})
m=a.get(B+'map').json();ck('areas',len(m['shapes'])==1748,len(m['shapes']));cat={c['name']:c['id'] for c in m['categories']};by={s['en']:s for s in m['shapes'] if s['en']}
ck('cats auto',by['Mosque']['c']==cat['Mosque'] and by['Pre school 1']['c']==cat['School'] and by['Kurigamu gaburusthan']['c']==cat['Graveyard'] and not by['Aavehi']['c'])
ck('no block',not any('b' in s for s in m['shapes']))
av=by['autumn Villa']['id'];d=a.get(B+'address/'+av).json();ck('kept data',len(d['meters'])==3 and any(x['value']=='SECRETOWNER' for x in d['details']) and any(x['kind']=='phone' for x in d['details']))
V,RD,E,BA=S('viewer01'),S('reader01'),S('editor01'),S('basic01')
exp=dict(viewer01=['details','meters'],reader01=['meters','read'],basic01=[])
for k,v in exp.items():ck('rights '+k,U[k]['rights']==v,U[k]['rights'])
# public
P=requests.Session();ck('public off',P.get(B+'map').status_code==401 and P.get(B+'address/'+av).status_code==401)
ck('only settings right',E.put(B+'public',json=dict(on=True)).status_code==403);ck('on',a.put(B+'public',json=dict(on=True)).status_code==200)
r=P.get(B+'map');t=r.text;ck('public map',r.status_code==200 and r.headers.get('Content-Encoding')=='gzip');ck('public map clean','readingColors' not in t and '"u"' not in t and 'SECRET' not in t)
t=P.get(B+'address/'+av).text;ck('public house',set(json.loads(t))=={'id','en','dv','n','h','c','pl','g'},t)
for x in ['users','fields','history','settings','month','checks','mapversions','meters/1','readings.xlsx','photos','lists','lists/example.xlsx','lines/removed','options','gmap']:ck('public '+x,P.get(B+x).status_code==401)
for q,x in [('put','address/'+av),('post','readings'),('post','places'),('post','many')]:ck('public w '+x,getattr(requests,q)(B+x,json={},headers=H).status_code==401)
# each right alone
one={'details':[('get','address/'+av,'SECRETOWNER')]}
T=dict(edit=('put','address/x9'),read=('post','readings'),check=('get','checks'),people=('get','users'),map=('get','mapversions'),fields=('get','fields'),history=('get','history'),settings=('get','settings'))
probe=[('put','address/p99999/meters','addmeters'),('post','address/p99999/meters','addmeters'),('put','address/p99999/door','edit'),('put','address/p99999/shop','edit'),('put','roads/9','edit'),('put','lists/own','read'),('put','address/p99999','edit'),('post','places','edit'),('post','many','edit'),('post','import/save','import'),('post','readings','read'),('get','checks','check'),('get','readings.xlsx','check'),('get','users','people'),('post','users','people'),('get','mapfile','map'),('get','mapversions','map'),('get','fields','fields'),('post','categories','fields'),('get','history','history'),('get','settings','settings'),('put','settings','settings'),('put','internet','settings'),('put','public','settings'),('get','meters/99999','meters'),('get','photos','photos'),('put','photos/00000000-0000-4000-8000-000000000000','photos'),('get','lists','assign'),('post','lists/copy','assign'),('get','lists/1','assign'),('post','lines','lines'),('put','options','settings'),('put','signin','settings'),('put','place','map'),('put','unit','map'),('get','points','map'),('post','points','map'),('put','points/1','map'),('get','corrections','edit'),('put','corrections/1','edit')]
R=['details','edit','import','photos','addphotos','meters','addmeters','read','check','assign','people','map','lines','fields','history','settings'];need=dict(addmeters=['meters'],**{'import':['details']},read=['meters'],check=['meters'],assign=['meters'])
a.post(B+'users',json=dict(username='solo',password='first-pass',rights=[]));sid=[x['id'] for x in a.get(B+'users').json() if x['username']=='solo'][0];s=S('solo','first-pass');s.post(B+'password',json=dict(old='first-pass',password='own-pass-99'))
for one in R:
  a.put(B+f'users/{sid}',json=dict(rights=[one]));have=set([one]+need.get(one,[]))
  got=[x['rights'] for x in a.get(B+'users').json() if x['username']=='solo'][0];ck('deps '+one,set(got)==have,got)
  for q,x,r in probe:
    if x in('settings','internet','public','options','signin','place','unit') and q=='put' and r in have:continue
    c=getattr(s,q)(B+x,**({} if q=='get' else dict(json={}))).status_code;ck(f'{one}: {q} {x} {c}',(c!=403)==(r in have))
  t=s.get(B+'address/'+av).text;ck(one+' owner',('SECRETOWNER' in t)==('details' in have));ck(one+' meters',('E-0002' in t)==('meters' in have))
  c=s.get(B+'month').status_code;ck(one+' month',(c==200)==bool(have&{'read','check'}))
  if one=='history':ck('history hides owner','SECRETOWNER' not in s.get(B+'history').text)
# giving rights
a.put(B+f'users/{sid}',json=dict(rights=['people','read']));aid=U['admin01']['id']
ck('cannot give more',s.put(B+f"users/{U['basic01']['id']}",json=dict(rights=['settings'])).status_code==403);ck('can give own',s.put(B+f"users/{U['basic01']['id']}",json=dict(rights=['read'])).status_code==200)
ck('no reset of stronger',s.put(B+f'users/{aid}',json=dict(rights=R,password='hacked-pass')).status_code==403);ck('no self raise',s.put(B+f'users/{sid}',json=dict(rights=R)).status_code==403)
ck('last all',a.put(B+f'users/{aid}',json=dict(rights=['people'])).status_code==400);ck('last off',a.put(B+f'users/{aid}',json=dict(rights=R,active=False)).status_code==400)
ck('editor+reader',a.put(B+f"users/{U['editor01']['id']}",json=dict(rights=['details','edit','addmeters','read'])).status_code==200)
# join
ring=[x for x in m['shapes'] if int(x['id'][1:])>1798];big=min(ring,key=lambda x:min(p[0] for p in x['p']));bx=[min(p[0] for p in big['p']),max(p[0] for p in big['p']),min(p[1] for p in big['p']),max(p[1] for p in big['p'])]
inn=[x['id'] for x in m['shapes'] if all(bx[0]-1<=p[0]<=bx[1]+1 and bx[2]-1<=p[1]<=bx[3]+1 for p in x['p'])];print('pitch parts',len(inn))
j=E.post(B+'places',json=dict(ids=inn,en='Football ground',dv='ފުޓްބޯޅަ ދަނޑު',category=cat['Sports or park'])).json();pid=j['id'];m=P.get(B+'map').json();ck('joined',any(p['id']==pid and p['c']==cat['Sports or park'] for p in m['places']) and sum(x['g']==pid for x in m['shapes'])==len(inn))
ck('join twice',E.post(B+'places',json=dict(ids=inn,en='x')).status_code==409);ck('join bad',E.post(B+'places',json=dict(ids=['p1'],en='x')).status_code==400)
ck('edit place',E.put(B+'address/'+pid,json=dict(en='Football ground',dv='',c=cat['Landmark'],details=[],meters=[dict(kind='water',number='W-77')])).status_code==200)
# upload keeps the place
svg=open('/home/claude/svg/s.svg','rb').read();r=a.post(B+'mapfile',data=svg,headers={'X-Name':'again.svg'});ck('upload',r.status_code==200,r.text)
while (q:=a.get(B+'mapfile').json())['state']=='working':time.sleep(1)
ck('all match',q['summary']['matched']==1748 and q['summary']['fresh']==0,q.get('summary') or q);ck('publish',a.post(B+'mapfile/publish',json=dict(id=q['id'])).status_code==200)
m=P.get(B+'map').json();ck('place survives',sum(x['g']==pid for x in m['shapes'])==len(inn) and m['background']['lines'] and not a.get(B+'mapversions').json()['orphans'],a.get(B+'mapversions').json()['orphans'])
sp=E.post(B+f'places/{pid}/split').json();x=E.get(B+'address/'+sp['id']).json();ck('split keeps',x['en']=='Football ground' and x['meters'][0]['number']=='W-77')
ck('many',E.post(B+'many',json=dict(ids=[x['id'] for x in m['shapes'][:500]],category=cat['House'])).json()['changed']==500)
# categories
ck('cat add',a.post(B+'categories',json=dict(name='Island office',color='CFE0FF',icon='gov')).status_code==200);ck('cat bad',a.post(B+'categories',json=dict(name='X',color='blue')).status_code==400);ck('cat dup',a.post(B+'categories',json=dict(name='HOUSE',color='#fff')).status_code==409)
ck('cat remove',a.put(B+f"categories/{cat['Utility']}",json=dict(remove=True)).status_code==200)
# readings
from PIL import Image as _I
_f=io.BytesIO();_I.new('RGB',(300,200),'grey').save(_f,'JPEG');jpg=base64.b64encode(_f.getvalue()).decode();now=datetime.datetime.now(datetime.timezone.utc)
def rd(meter,v,at=now,loc=dict(lat=1.8,lng=73.5,acc=8),s=RD,i=None,ph=jpg):return s.post(B+'readings',json=dict(id=i or str(uuid.uuid4()),meter=meter,value=v,at=at.isoformat(),photo=ph,loc=loc))
M=RD.get(B+'month').json()['meters'];mt=[x for x in M if x['a']==av][0]['id'];w2=[x for x in M if x['a']==av][1]['id']
old=now-datetime.timedelta(days=31)
_z=rd(mt,'1',s=S('viewer01'));ck('last month',rd(mt,'4298.3',old).json().get('status')=='accepted');i=str(uuid.uuid4());ck('ok',rd(mt,'4512,7',i=i).json()['status']=='accepted');ck('resend',rd(mt,'4512.7',i=i).json().get('again')==True)
ck('second',rd(mt,'4513').json()['flags']==['second']);ck('no loc',rd(w2,'10',loc=None).json()['flags']==['nolocation'])
for bad in [rd(mt,'abc'),rd(mt,'-5'),rd(mt,'5',ph='AAAA'),rd(mt,'5',at=now+datetime.timedelta(days=2)),rd(999999,'5')]:ck('bad reading',bad.status_code in(400,404),bad.text)
ck('viewer cannot',rd(mt,'5',s=V).status_code==403)
C=S('admin01','admin-pass-1');L=C.get(B+'checks').json();ck('checks',len(L)==2,len(L));z=[x for x in L if 'second' in x['flags']][0];ck('fix',C.put(B+'readings/'+z['id'],json=dict(value='4514')).status_code==200)
h=V.get(B+f'meters/{mt}').json();ck('history',[x['v'] for x in h['h']]==[4514,4298.3],h);ck('photo',V.get(B+f"readings/{h['h'][0]['id']}/photo").content[:3]==b'\xff\xd8\xff' and s.get(B+f"readings/{h['h'][0]['id']}/photo").status_code==200 and P.get(B+f"readings/{h['h'][0]['id']}/photo").status_code==401)
E2=E.put(B+'address/'+av,json=dict(en='=1+1',dv='އޯޓަމް ވިލާ',details=[],meters=[dict(id=x['id'],kind=x['k'],label=x['l'],number=x['no']) for x in M if x['a']==av]));ck('edit',E2.status_code==200,E2.text)
wb=openpyxl.load_workbook(io.BytesIO(C.get(B+'readings.xlsx').content));ws=wb.active;rows=list(ws.values);r=[x for x in rows if x[0]=='=1+1'];print(rows[0][:9],r[0][:12]);ck('excel',r and ws.cell(rows.index(r[0])+1,1).data_type in('s','inlineStr') and r[0][8]==215.7,r[0][8])
E.put(B+'address/'+av,json=dict(en='autumn Villa',dv='އޯޓަމް ވިލާ',details=[],meters=[dict(id=x['id'],kind=x['k'],label=x['l'],number=x['no']) for x in M if x['a']==av]))
wb=openpyxl.Workbook();w=wb.active;w.append(['English name','Dhivehi name','Category','Owner']);w.append(['Ihaa','އިހާ','house','Own I']);w.append(['Redbee','','Nonsense','']);w.append(['Zz','','','']);f=io.BytesIO();wb.save(f)
r=a.post(B+'import/preview',data=f.getvalue()).json();ck('import',[bool(x.get('id')) for x in r['rows']]==[True,True,False] and r['unknown']==['Nonsense'],r);ck('import save',a.post(B+'import/save',json=dict(rows=r['rows'])).json()=={'saved':2})
g=P.get('http://localhost:8080/').text;ck('og','og:image' in g and '{{' not in g);ck('og png',P.get('http://localhost:8080/og.jpg').headers['content-type']=='image/jpeg')
ck('off again',a.put(B+'public',json=dict(on=False)).status_code==200 and P.get(B+'map').status_code==401);a.put(B+'public',json=dict(on=True))
exec(open('/home/claude/win/t14b.py').read())
exec(open('/home/claude/win/t15b.py').read())
exec(open('/home/claude/win/t16b.py').read())
exec(open('/home/claude/win/t17b.py').read())
print('FAILED' if F else 'ALL OK',F)
