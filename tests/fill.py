# After setup_fresh.py and t18.py: puts one of everything on the map, all invented. same.py then compares before and after an update.
import requests,base64,io,os,uuid,time
from PIL import Image
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/'
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
a=S('admin01','admin-pass-1');tk=S('taker01','own-pass-99')
def go(m,p,**k):
  r=(k.pop('s',a)).request(m,B+p,**k);assert r.ok,(p,r.status_code,r.text[:300]);return r.json()
def jpg(n):
  b=io.BytesIO();Image.effect_noise((400,300),n).convert('RGB').save(b,'JPEG');return base64.b64encode(b.getvalue()).decode()
M=go('GET','map');P=[s for s in M['shapes'] if not s['g'] and s['h']];nam=[s for s in P if s['en']][20:];emp=[s for s in P if not s['en'] and not s['dv']][10:]
cat={c['icon']:c['id'] for c in M['categories']}
go('PUT','options',json=dict(fix=dict(on=True,public=True),prices=[{'from':'2026-01','steps':[[100,1.5],[200,2]],'above':3,'discount':.1,'fee':20}],lines=dict(electricity=True,details=False)))
h=nam[0]['id'];d=go('GET','address/'+h)
go('PUT','address/'+h,json=dict(en='Coral Shade',dv=d['dv'],n='7',h=True,c=cat.get('shop'),details=[dict(id=d['details'][0]['id'],value='Invented Owner'),dict(id=d['details'][1]['id'],value='7000009')]))
go('PUT','address/%s/shop'%h,json=dict(public=True,phone='7000008',week='08:00-22:00',friday='closed',note='Test shop'))
for i,s in enumerate((1,2)):go('POST','photos',json=dict(id=str(uuid.uuid4()),address=h,slot=s,photo=jpg(20+i)))
go('PUT','address/%s/meters'%nam[1]['id'],json=dict(meters=[dict(kind='electricity',label='Shop',number='88000001'),dict(kind='water',label='',number='88W00002')]))
go('POST','places',json=dict(ids=[nam[1]['id'],emp[0]['id']],en='Joined Garden'))
go('POST','corrections',json=dict(kind='name',address=nam[2]['id'],en='Better Name'));go('POST','corrections',json=dict(kind='name',address=nam[3]['id'],note='Something is wrong here'))
s=nam[4];c=[sum(p[i] for p in s['p'])/len(s['p']) for i in (0,1)];go('POST','corrections',json=dict(kind='door',address=s['id'],x=c[0],y=c[1]));go('POST','corrections',json=dict(kind='road',x=c[0]+60,y=c[1],why='Road work'))
for k,n in (('electricity','Main cable'),('water','Pipe 1')):go('POST','lines',json=dict(k=k,n=n,p=[[c[0],c[1]],[c[0]+200,c[1]],[c[0]+200,c[1]+100]],d='0.8',s='50 mm',m='Copper',y='2020'))
l=go('POST','lines',json=dict(k='fiber',n='Old one',p=[[c[0],c[1]],[c[0],c[1]+90]]));go('PUT','lines/%s'%l['id'],json=dict(remove=True));go('PUT','samples',json=dict(on=True))
go('PUT','place',json=dict(place=dict(a=.05,b=.002,tx=100,ty=200)));go('PUT','unit',json=dict(unit=.1))
go('POST','fields',json=dict(label='Roof',kind='choice',choices=['Tin','Concrete']));go('POST','categories',json=dict(name='Cafe test',color='#ffcc88',icon='food'));go('PUT','readingcolors',json=dict(done='#22aa66',partly='#eecc33',todo='#cc4444'))
go('PUT','signin',json=dict(title='My island map',note='Hello there'))
m=[x for x in go('GET','month',s=tk)['meters'] if x['v'] is None]
for i,x in enumerate(m[:6]):go('POST','readings',s=tk,json=dict(id=str(uuid.uuid4()),meter=x['id'],value=str((x['lv'] or 0)+10+i),at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),photo=jpg(30+i),**(dict(loc=dict(lat=1.8,lng=73.5,acc=5)) if i%2 else dict(why='No signal'))))
R=['read','import'];go('POST','users',json=dict(username='import01',password='first-pass-1',rights=['import','lines','fields']));i1=S('import01','first-pass-1');go('POST','password',s=i1,json=dict(old='first-pass-1',password='own-pass-99'))
print('filled',len(m))
