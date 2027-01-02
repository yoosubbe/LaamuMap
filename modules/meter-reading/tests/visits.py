# Own houses only, Confirm later, No access, a reading without a photo, and who sees everyone. On a test map after setup_fresh.py and t18.py. Everything is invented.
import requests,os,time,uuid,base64,io,json,datetime as D
from PIL import Image,ImageDraw,ImageFont
U=os.environ.get('FM_URL','http://localhost:8080');B=U+'/api/';bad=[];T=str(int(time.time()))[-6:]
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:400]);c or bad.append(n)
def photo(t=None):
  i=Image.new('RGB',(900,700),'#d8dcdc');d=ImageDraw.Draw(i)
  if t:d.rectangle((200,250,700,380),fill='#1c2226');d.text((230,265),t,fill='white',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',88))
  b=io.BytesIO();i.save(b,'JPEG',quality=80);return b.getvalue()
b64=lambda b:base64.b64encode(b).decode();now=lambda:time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime());ID=lambda:str(uuid.uuid4())
a,r1,r2,pub=S('admin01','admin-pass-1'),S('owner01'),S('taker01'),requests.Session()
H=[]
for u in reversed(a.get(B+'map').json()['shapes']):
  if len(H)<3 and u.get('h') and not a.get(B+'address/'+u['id']).json().get('meters'):H.append(u)
m=[a.post(B+'address/%s/meters'%h['id'],json=dict(meters=[dict(kind='electricity',number='7%s%d'%(T,i),label='',sub='')])).json()['ids'][0] for i,h in enumerate(H)]
M=r1.get(B+'month').json()['month'];users={u['username']:u['id'] for u in a.get(B+'users').json()}
def lst(s,L):r=s.put(B+'lists/own',json=dict(month=M,meters=L));assert r.ok,r.text
lst(r1,m[:2]);lst(r2,m[2:]);mon=lambda s:{x['id']:x for x in s.get(B+'month').json()['meters']}
v=lambda s,meter,**k:s.post(B+'readings/visits',json={**dict(id=ID(),meter=meter,at=now(),loc=dict(lat=1.8,lng=73.5,acc=5)),**k})
rd=lambda s,**k:s.post(B+'readings',json={**dict(id=ID(),at=now(),loc=dict(lat=1.8,lng=73.5,acc=5)),**k})
A,Q=mon(r1),mon(r2);ok('a reader gets only their own houses',m[0] in A and m[1] in A and m[2] not in A and m[2] in Q and m[0] not in Q,(list(A)[:9],m));ok('no other readers',not r1.get(B+'month').json().get('people'));E=a.get(B+'month').json();ok('the manager gets all',set(m)<={x['id'] for x in E['meters']} and E['all'] and {'owner01','taker01'}<={p['name'] for p in E['people']})
p=photo('004410');i=ID();x=v(r1,m[0],id=i,kind='photo',photo=b64(p));ok('photo to confirm later',x.ok,x.text);x=v(r1,m[0],id=i,kind='photo',photo=b64(p));ok('sent twice counts once',x.ok and x.json().get('again'),x.text)
A=mon(r1)[m[0]];ok('it is not done',A['r'] is None and A['vis']['kind']=='photo' and A['vis']['me'],A)
for n,s,c in(('own photo',r1,200),('manager',a,200),('another reader',r2,404),('not signed in',pub,401)):x=s.get(B+'readings/visits/%s/photo'%i);ok('photo: '+n,x.status_code==c,x.status_code)
x=r1.get(B+'readings/visits/%s/look'%i).json();ok('number read from the photo',x['value']=='4410',x);ok('another reader cannot confirm',rd(r2,visit=i,value='441').status_code==403)
j=ID();x=rd(r1,id=j,visit=i,value='441');ok('confirmed',x.ok,x.text);ok('confirmed twice is one',rd(r1,id=j,visit=i,value='441').json().get('again'));ok('someone else too late',rd(a,visit=i,value='442').status_code==409)
A=mon(r1)[m[0]];ok('done, with its photo',A['v']==441 and A['vis'] is None and A['ph'] and r1.get(B+'readings/%s/photo'%j).content==r1.get(B+'readings/visits/%s/photo'%i).content,A);ok('reading photo hidden from others',r2.get(B+'readings/%s/photo'%j).status_code==404)
h=lambda s:s.get(B+'address/'+H[0]['id']).json()['meters'][0];ok('readings hidden from others',h(r2)['hid'] and not h(r2)['h'] and h(r1)['h'] and h(a)['h'] and not r2.get(B+'meters/%d'%m[0]).json()['h'],h(r2))
ok('no access needs a reason',v(r1,m[1],kind='access').status_code==400);ok('other needs words',v(r1,m[1],kind='access',reason='other').status_code==400);x=v(r1,m[1],kind='access',reason='locked');ok('no access',x.ok and mon(r1)[m[1]]['vis']['reason']=='locked',x.text)
ok('confirm later needs something',v(r1,m[1],kind='photo').status_code==400);x=v(r1,m[1],kind='photo',value='12.5');ok('a number without a photo can wait',x.ok and mon(r1)[m[1]]['vis']['value']==12,x.text)
old=(D.datetime.now(D.timezone.utc)-D.timedelta(seconds=90)).strftime('%Y-%m-%dT%H:%M:%SZ');x=v(r1,m[1],kind='access',reason='nobody',at=old);ok('older work does not push it away',x.ok and mon(r1)[m[1]]['vis']['kind']=='photo',x.text)
ok('the number is a must',rd(r1,meter=m[1],value='').status_code==400);x=rd(r1,meter=m[1],value='13.5');A=mon(r1)[m[1]];ok('the photo is not a must',x.ok and A['v']==13 and A['vis'] is None and not A['ph'],(x.text,A));ok('a broken photo is refused',rd(r2,meter=m[2],value='5',photo='AAAA').status_code==400)
last=(D.datetime.now(D.timezone(D.timedelta(hours=5))).replace(day=1)-D.timedelta(days=2)).strftime('%Y-%m-%dT07:00:00Z');k=ID();x=v(r2,m[2],id=k,kind='photo',photo=b64(photo()),at=last);L=r2.get(B+'month').json();ok('a photo of last month still waits',x.ok and [y['id'] for y in L['left']]==[k] and mon(r2)[m[2]]['vis'] is None,(x.text,L['left']))
ok('a photo without a number',r2.get(B+'readings/visits/%s/look'%k).json()['value'] is None);x=rd(r2,visit=k,value='90');ok('counts for its own month',x.ok and mon(r2)[m[2]]['lv']==90 and not r2.get(B+'month').json()['left'],x.text)
k=ID();v(r2,m[2],id=k,kind='photo',photo=b64(photo()));ok('others cannot remove it',r1.put(B+'readings/visits/'+k,json=dict(remove=True)).status_code==403);ok('removed',r2.put(B+'readings/visits/'+k,json=dict(remove=True)).ok and mon(r2)[m[2]]['vis'] is None)
x=r2.post(B+'readings/look?meter=%d'%m[2],data=photo('000957'));ok('look while reading',x.ok and x.json()['value'] in('95','957'),x.text);ok('reading photos needs the right',S('plain01').post(B+'readings/look?meter=%d'%m[2],data=p).status_code==403)
x=a.post(B+'meters/look',data=photo('70412345'));ok('number of a new meter',x.ok and x.json()['value']=='70412345',x.text)
a.put(B+'users/%s'%users['taker01'],json=dict(rights=['read','meter-reading.all']));Q=S('taker01').get(B+'month').json();ok('a chosen person sees everyone',set(m)<={y['id'] for y in Q['meters']} and Q.get('people'),list(Q))
a.put(B+'users/%s'%users['taker01'],json=dict(rights=['read','meter-reading.mylist','meter-reading.view','meter-reading.list','meter-reading.dash']));ok('and not after it is taken away',m[0] not in mon(S('taker01')))
c=a.get(B+'map').json()['readingColors'];ok('four colours',{'todo','confirm','access','done'}<=set(c),c);t=pub.get(B+'map').text+pub.get(B+'address/'+H[0]['id']).text;ok('nothing for people who are not signed in','readingColors' not in t and '"meters"' not in t and pub.get(B+'month').status_code==401)
ok('excel',a.get(B+'readings.xlsx').ok);print('ALL OK' if not bad else 'BAD %s'%bad)
