# Test mode, a photo from the gallery, and a PDF as someone's own reading list. On a test map after setup_fresh.py and t18.py. Everything is invented.
import requests,os,sys,time,uuid,base64,io,tempfile
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from make_pdf import make_pdf
U=os.environ.get('FM_URL','http://localhost:8080');B=U+'/api/';bad=[];T=str(int(time.time()))[-6:]
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:500]);c or bad.append(n)
def photo(t='004410'):
  i=Image.new('RGB',(900,700),'#d8dcdc');d=ImageDraw.Draw(i);d.rectangle((200,250,700,380),fill='#1c2226');d.text((230,265),t,fill='white',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',88));b=io.BytesIO();i.save(b,'JPEG',quality=80);return b.getvalue()
b64=lambda b:base64.b64encode(b).decode();now=lambda:time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime());ID=lambda:str(uuid.uuid4())
a,r1,r2,pub=S('admin01','admin-pass-1'),S('owner01'),S('taker01'),requests.Session();a.put(B+'trial',json=dict(on=False));a.put(B+'trial',json=dict(remove=True))
H=[]
for u in reversed(a.get(B+'map').json()['shapes']):
  if len(H)<4 and u.get('h') and not a.get(B+'address/'+u['id']).json().get('meters'):H.append(u)
m=[a.post(B+'address/%s/meters'%h['id'],json=dict(meters=[dict(kind='electricity',number='6%s%d'%(T,i),label='',sub='11%s00%d'%(T,i))])).json()['ids'][0] for i,h in enumerate(H)]
MO=a.get(B+'month').json()['month'];loc=dict(lat=1.8,lng=73.5,acc=5)
def lst(s,L):r=s.put(B+'lists/own',json=dict(month=MO,meters=L));assert r.ok,r.text
lst(r1,m[:3]);lst(r2,m[3:]);real=lambda s:{x['id']:x for x in s.get(B+'month').json()['meters']};J=lambda s:s.get(B+'month?t=1').json();test=lambda s:{x['id']:x for x in J(s)['meters']}
rd=lambda s,**k:s.post(B+'readings',json={**dict(id=ID(),at=now(),loc=loc),**k});vs=lambda s,**k:s.post(B+'readings/visits',json={**dict(id=ID(),at=now(),loc=loc),**k})
xl=lambda:a.get(B+'readings.xlsx').content;import openpyxl
def sheet():
  w=openpyxl.load_workbook(io.BytesIO(xl())).active;return {str(r[5]):r[7] for r in w.iter_rows(min_row=2,values_only=True)}
R0=ID();x=rd(r1,id=R0,meter=m[0],value='500',prev=dict(id=ID(),value='450',date=MO[:4]+'-01-15'));ok('a real reading first',x.ok and x.json()['status']=='accepted',x.text);before=real(r1)[m[0]];hist=a.get(B+'address/'+H[0]['id']).json()['meters'];counts=lambda:[c for c in a.get(B+'settings').json()['counts'] if c[0]=='Readings'];C0=counts()
for n,s,c in (('a reader',r1,403),('not signed in',pub,401)):
  ok('switch: '+n,s.put(B+'trial',json=dict(on=True),headers={'X-App':'1'}).status_code==c and s.get(B+'trial',headers={'X-App':'1'}).status_code==c)
ok('off at first',J(r1).get('test') is None and test(r1)[m[0]]['v']==500);x=a.put(B+'trial',json=dict(on=True));ok('on',x.ok and x.json()['on']['since'],x.text)
t=test(r1);ok('every meter starts new, no previous reading',J(r1)['test'] and all(q['r'] is None and q['v'] is None and q['lv'] is None and q['lm'] is None and q['avg'] is None and q['vis'] is None for q in t.values()) and set(m[:3])<=set(t),t[m[0]]);ok('own houses only, also now',m[3] not in t);ok('older phones and the report keep the real ones',real(r1)[m[0]]['v']==500 and a.get(B+'month?m='+MO).json()['meters'] and not a.get(B+'month?m='+MO).json().get('test'))
i=ID();x=rd(r1,id=i,meter=m[0],value='12',test=True,photo=b64(photo()));ok('lower than the real one, and no question',x.ok and x.json()=={**x.json(),'status':'accepted','flags':[]},x.text);ok('sent twice counts once',rd(r1,id=i,meter=m[0],value='12',test=True).json().get('again'))
t=test(r1)[m[0]];ok('done in the test',t['v']==12 and t['ph'] and t['me'],t);ok('the real one did not change',real(r1)[m[0]]==before,(real(r1)[m[0]],before));ok('not in the house, not in the counts',a.get(B+'address/'+H[0]['id']).json()['meters']==hist and counts()==C0)
for n,s,c in (('own photo',r1,200),('manager',a,200),('another reader',r2,404),('not signed in',pub,401)):x=s.get(B+'readings/%s/photo'%i);ok('test photo: '+n,x.status_code==c,x.status_code)
x=r1.put(B+'readings/%s/fix'%i,json=dict(value='13'));ok('fixed',x.ok and test(r1)[m[0]]['v']==13 and test(r1)[m[0]]['was']==12,x.text);ok('someone else cannot fix',r2.put(B+'readings/%s/fix'%i,json=dict(value='14')).status_code==403)
p=ID();x=vs(r1,id=p,meter=m[1],kind='photo',photo=b64(photo()),test=True);ok('confirm later',x.ok and test(r1)[m[1]]['vis']['kind']=='photo' and real(r1)[m[1]]['vis'] is None,x.text);x=r1.get(B+'readings/visits/%s/look'%p).json();ok('number read from the photo',x['value']=='4410',x);ok('another reader cannot confirm',rd(r2,visit=p,value='441').status_code==403)
a.put(B+'trial',json=dict(on=False));j=ID();x=rd(r1,id=j,visit=p,value='441');ok('a test photo stays a test, also when the test is over',x.ok and x.json().get('test') and real(r1)[m[1]]['r'] is None,x.text);x=rd(r1,meter=m[2],value='77',test=True);ok('what a phone read during the test too',x.ok and real(r1)[m[2]]['r'] is None,x.text)
x=vs(r2,meter=m[3],kind='access',reason='locked',test=True);ok('no access',x.ok and real(r2)[m[3]]['vis'] is None,x.text);ok('off again, real ones are back',J(r1).get('test') is None and test(r1)[m[0]]==before)
a.put(B+'trial',json=dict(on=True));t=test(r1);ok('on again shows the test readings',t[m[1]]['v']==441 and t[m[2]]['v']==77);V=a.get(B+'trial').json();ok('the list for the office',V['n']==4 and {q['kind'] for q in V['list']}=={'read','access'},V);v=test(r2)[m[3]]['vis'];x=r2.put(B+'readings/visits/'+v['id'],json=dict(remove=True));ok('No access taken back',x.ok and test(r2)[m[3]]['vis'] is None,x.text)
E=sheet();ok('Excel has only the real one',E['6%s0'%T]==500 and E['6%s1'%T] is None and E['6%s2'%T] is None,[E.get('6%s%d'%(T,k)) for k in range(3)]);ok('nothing to check from the test',not any(c['meter'] in m and c['value'] in (12,13,441,77) for c in a.get(B+'checks').json()))
x=a.put(B+'trial',json=dict(remove=True));ok('deleted',x.ok and x.json()['removed']==5 and a.get(B+'trial').json()['any']==0 and test(r1)[m[0]]['r'] is None,x.text);ok('its photos too',r1.get(B+'readings/%s/photo'%i).status_code==404);a.put(B+'trial',json=dict(on=False));ok('the real one is still there',real(r1)[m[0]]==before)
# gallery
x=rd(r1,meter=m[1],value='300',loc=None,why='From gallery',photo=b64(photo()));ok('a photo from the gallery is looked at',x.json().get('flags')==['gallery'],x.text);x=rd(r1,meter=m[2],value='300',loc=None,why='From gallery');g=[c for c in a.get(B+'checks').json() if c['meter']==m[1]];ok('the one who checks sees it',g and g[0]['flags']==['gallery'],g);a.put(B+'readings/'+g[0]['id'],json={})
# a PDF as an own list
D=tempfile.mkdtemp();day=time.strftime('%d-%m-%y',time.gmtime(time.time()-40*864e5));rows=[('11%s00%d'%(T,i),'%s HOUSE %d'%(T,i),'D','6%s%d'%(T,i),day,'100') for i in (0,1,2)]+[('11%s009'%T,'%s NEW HOUSE'%T,'D','6%s9'%T,day,'100')]
make_pdf(D+'/e.pdf','Pre Reading List Electricity',rows);x=r2.post(B+'prelist/read',data=open(D+'/e.pdf','rb').read());j=x.json();ok('a reader can read a PDF',x.ok and j['pdf']=='electricity' and len(j['rows'])==4,x.text)
R=[{**q,'kind':'electricity'} for q in j['rows']];c=r2.post(B+'prelist/check',json=dict(rows=R,name='PDF '+T,who='')).json();ok('meters found by their number',[q.get('meter') for q in c['rows']]==[*m[:3],None] and c['unknown']==1,c['rows'])
x=r2.post(B+'prelist/save',json=dict(name='PDF '+T,who='',rows=c['rows'],houses=[dict(id=h['id'],name=h['name'],rows=h['rows']) for h in c['houses']],to='me',mine=True));L=r2.get(B+'month').json();ok('it is the own list',x.ok and set(m[:3])<=set(L['own']) and x.json()['left']==1,x.text);ok('a reader adds no meters','6%s9'%T not in a.get(B+'meters').text and '6%s0'%T in a.get(B+'meters').text)
R2=[{**q,'date':now()[:10]} for q in R];mm=lambda:r2.post(B+'prelist/check',json=dict(rows=R2,name='',who='')).json()['month'];ok('read this month already: the list is for the next one',mm()>MO,mm());a.put(B+'trial',json=dict(on=True));ok('in test mode it is for now',mm()==MO,mm());a.put(B+'trial',json=dict(on=False))
i=Image.new('RGB',(1200,1700),'white');i.save(D+'/s.pdf','PDF',resolution=150);x=r2.post(B+'prelist/read',data=open(D+'/s.pdf','rb').read());ok('a scanned PDF comes back as photos',x.ok and len(x.json().get('pages',[]))==1 and base64.b64decode(x.json()['pages'][0])[:2]==b'\xff\xd8',x.text[:300]);ok('not without signing in',pub.post(B+'prelist/read',data=b'%PDF-',headers={'X-App':'1'}).status_code==401)
lst(r1,[]);lst(r2,[]);print('ALL OK' if not bad else ('BAD',bad));sys.exit(bool(bad))
