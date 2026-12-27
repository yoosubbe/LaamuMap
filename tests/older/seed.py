import sys;sys.path.insert(0,'/home/claude/win');import shim
import requests,uuid,base64,datetime,io
from PIL import Image,ImageDraw
B='http://localhost:8080/api/';s=requests.Session();s.headers['X-App']='1';s.post(B+'login',json=dict(username='admin01',password='admin-pass-1'))
m=s.get(B+'map').json();by={x['en']:x for x in m['shapes'] if x['en']};cat={c['name']:c['id'] for c in m['categories']}
s.post(B+'many',json=dict(ids=[x['id'] for x in m['shapes'] if x['h'] and not x['c'] and int(x['id'][1:])<1754],category=cat['House']))
im=Image.new('RGB',(1200,900),'#b9ab98');d=ImageDraw.Draw(im);d.rectangle((300,200,900,700),fill='#eceff0');d.rectangle((420,360,780,460),fill='#17191b');im.save('/tmp/meter.jpg');b=base64.b64encode(open('/tmp/meter.jpg','rb').read()).decode()
fid={d['label']:d['id'] for d in s.get(B+'address/'+by['Ihaa']['id']).json()['details']}
now=datetime.datetime.now(datetime.timezone.utc)
for k,n in enumerate(['Ihaa','Redbee','Iramaage','Fisherman','Autumn','Rihi','Rooh','Newmoon','Binaa','Ithaa']):
  a=by[n];r=s.put(B+'address/'+a['id'],json=dict(en=n,dv=a['dv'] or '',c=cat['House'],details=[dict(id=fid['Owner'],value='Sample Name'),dict(id=fid['Owner number'],value='700 0000'),dict(id=fid['Status'],value='Occupied')],meters=[dict(kind='electricity',label='',number=f'E-1{k:02}'),dict(kind='water',label='',number=f'W-1{k:02}')]))
  M=s.get(B+'address/'+a['id']).json()['meters']
  for back in (2,1):
    for q in M:print(s.post(B+'readings',json=dict(id=str(uuid.uuid4()),meter=q['id'],value=str((3000 if q['kind']!='water' else 200)+(3-back)*(200 if q['kind']!='water' else 17)+k*3),at=(now-datetime.timedelta(days=28*back)).isoformat(),photo=b,loc=dict(lat=1.83,lng=73.5,acc=7))).status_code,end=' ')
  if k>4:
    for q in M[:2 if k!=6 else 1]:s.post(B+'readings',json=dict(id=str(uuid.uuid4()),meter=q['id'],value=str((3600 if q['kind']!='water' else 252)+k*3),at=now.isoformat(),photo=b,loc=dict(lat=1.83,lng=73.5,acc=7)))
q=s.get(B+'address/'+by['Fisherman']['id']).json()['meters'][0];s.post(B+'readings',json=dict(id=str(uuid.uuid4()),meter=q['id'],value='12',at=now.isoformat(),photo=b,loc=dict(lat=1.83,lng=73.5,acc=7)))
