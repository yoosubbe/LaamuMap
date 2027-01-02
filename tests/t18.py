# Before the first run: python3 make_test_list.py /tmp/slist.jpg (everything on it is invented)
import requests,json,io,time
import os;B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=[]
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  if not c:bad.append(n);print('BAD',n,str(x)[:600])
a=S('admin01','admin-pass-1')
# the number stands on the meters (Meter reading 1.2.0), or on the house (before)
called=lambda d:any(m.get('phone') or m.get('contact') for m in d['meters']) or any(x['label']=='Contact number' and x['value'] for x in d['details'])
# accounts of our own
names={}
for n,R in dict(owner01=['read','meter-reading.view','meter-reading.mylist','meter-reading.dash','meter-reading.list'],taker01=['read','meter-reading.view','meter-reading.mylist','meter-reading.dash','meter-reading.list'],adder01=['prelist','addmeters'],plain01=['meter-reading.list','meter-reading.houses']).items():
  U={u['username']:u for u in a.get(B+'users').json()}
  r=(a.put(B+'users/%d'%U[n]['id'],json=dict(rights=R,password='first-pass-1')) if n in U else a.post(B+'users',json=dict(username=n,password='first-pass-1',rights=R)));ok('acc '+n,r.ok,r.text)
  s=S(n,'first-pass-1');s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));names[n]=S(n,'own-pass-99')
U={u['username']:u['id'] for u in a.get(B+'users').json()};mi,tk,ad,pl=[names[k] for k in ('owner01','taker01','adder01','plain01')]
t=time.time();P=a.post(B+'prelist/read',data=open('/tmp/slist.jpg','rb').read());ok('photo',P.ok,P.text);P=P.json();print('photo',round(time.time()-t,1),'s',P['title'],P['who'],len(P['rows']))
ok('no right',pl.post(B+'prelist/read',data=b'x').status_code==403);ok('junk',a.post(B+'prelist/read',data=b'x'*900).status_code==400);ok('junk jpg',a.post(B+'prelist/read',data=b'\xff\xd8\xff'+b'x'*900).status_code==400)
rows=P['rows'];name='North Area 1'
# the reader first: nothing is known yet, so all of it waits
C=tk.post(B+'prelist/check',json=dict(rows=rows,who='Hassaan')).json();ok('reader check',C['full'] is False and C['unknown']==41 and C['owner'] is None and 'readers' not in C,{k:v for k,v in C.items() if k not in('rows','houses')})
def save(s,C,**k):return s.post(B+'prelist/save',json=dict(dict(name=name,who='Hassaan',rows=C['rows'],houses=[dict(id=h['id'],name=h.get('title') or h['name'],rows=h['rows']) for h in C['houses']]),**k))
r=save(tk,C,to='me');ok('reader save',r.ok and r.json()['left']==41 and r.json()['meters']==0,r.text)
ok('reader cannot give',save(tk,C,to=U['owner01']).status_code==403)
H=a.get(B+'houses').json();ok('waiting shown',len(H['waiting'])==1 and H['waiting'][0]['n']==41,H['waiting']);ok('waiting hidden',pl.get(B+'houses').json()['waiting']==[]);ok('waiting no right',tk.get(B+'prelist/waiting/%d'%H['waiting'][0]['id']).status_code==403)
W=a.get(B+'prelist/waiting/%d'%H['waiting'][0]['id']).json()
C=a.post(B+'prelist/check',json=dict(rows=W['rows'],who='Hassaan')).json();asks=[(h['name'],h.get('ask')) for h in C['houses'] if h.get('ask')];print(len(C['houses']),'houses',asks)
ok('grouped',len(C['houses'])==27 or len(C['houses'])==26,[h['name'] for h in C['houses']]);bh=[h for h in C['houses'] if h['name']=='Sea View'][0];ok('sea view 3',len(bh['rows'])==3,bh);ok('tombasy ask',('Tombasy 2','same') in asks or ('Tombasy','same') in asks,asks)
z=[h for h in C['houses'] if h.get('ask')=='same'][0]
for i in z['rows']:C['rows'][i]['name']='Tombasee'
C=a.post(B+'prelist/check',json=dict(rows=C['rows'],who='Hassaan')).json();ze=[h for h in C['houses'] if h['name']=='Tombasee'][0];ok('tombasee 3',len(ze['rows'])==3,ze)
n0=a.get(B+'state').json();r=save(a,C,waiting=H['waiting'][0]['id']);ok('add waiting',r.ok,r.text);r=r.json();print(r);ok('41 added',r['added']==41 and r['readings']==41 and r['fresh']==len(C['houses']),r)
ok('waiting gone',a.get(B+'houses').json()['waiting']==[]);ok('again 409',save(a,C,waiting=H['waiting'][0]['id']).status_code==409)
M=tk.get(B+'month').json();ok('taker list',len(M['lists'])==1 and M['lists'][0]['name']==name and M['lists'][0]['from']=='Hassaan' and len(M['lists'][0]['ids'])==41,M['lists']);w=[m for m in M['meters'] if m['no']=='16A600123'][0];ok('four decimals',w['lv']==763.2791 and w['lm']=='2026-11' and w['sub']=='19000000101',w)
order=[next(m['no'] for m in M['meters'] if m['id']==i) for i in M['lists'][0]['ids']]
# again: nothing doubles
C=a.post(B+'prelist/check',json=dict(rows=rows,who='Hassaan')).json();ok('all known',C['unknown']==0 and all(h['id'] for h in C['houses']),[(h['name'],h['id']) for h in C['houses'] if not h['id']]);r=save(a,C,to=U['owner01'],owner=U['owner01']).json();ok('no doubles',r['added']==0 and r['fresh']==0 and r['readings']==0 and r['kept']==0,r)
C=a.post(B+'prelist/check',json=dict(rows=rows,who='HASSAAN ')).json();ok('remembered',C['owner'] and C['owner']['username']=='owner01',C['owner'])
C2=mi.post(B+'prelist/check',json=dict(rows=rows,who='Hassaan')).json();ok('his own',C2['owner']['id']==C2['me']);g=mi.get(B+'month').json();ok('given named',g['lists'][0]['own'] is False and len(g['lists'][0]['ids'])==41 and g['given'],g['lists'])
r=save(mi,C2,to='me',mine=True);ok('reader own known',r.ok and r.json()['left']==0 and r.json()['list'],r.text)
L=a.get(B+'lists').json();p=[x for x in L['people'] if x['username']=='taker01'][0];ok('assigner sees',p['lists'][0]['from']=='Hassaan',p);X=a.get(B+'history').json();ok('history',any(e['action']=='Reading list taken over' for e in X),[e['action'] for e in X[:6]])
# reading counts on both
import re
from PIL import Image
b=io.BytesIO();Image.effect_noise((400,300),40).convert('RGB').save(b,'JPEG')
import base64,uuid
mid=w['id'];r=tk.post(B+'readings',json=dict(id=str(uuid.uuid4()),meter=mid,value='770.1234',at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),photo=base64.b64encode(b.getvalue()).decode(),loc=dict(lat=1.8,lng=73.5,acc=5)));ok('read loose',r.ok,r.text)
g=mi.get(B+'month').json();ok('done on both',[m for m in g['meters'] if m['id']==mid][0]['v']==770.1234)
import openpyxl
x=mi.get(B+'lists/named.xlsx',params=dict(m=g['month'],own=0,name=name));ok('export',x.ok,x.text[:200]);R=list(openpyxl.load_workbook(io.BytesIO(x.content)).active.values);ok('export rows',len(R)==42 and R[1][1]=='19000000101' and R[1][7]==770.1234 and R[0][2]=='Address',R[:3]);ok('no phone for readers','7042445' not in str(R));xa=a.get(B+'lists/named.xlsx',params=dict(m=g['month'],u=U['owner01'],own=0,name=name));ok('phone for details','7042445' in str(list(openpyxl.load_workbook(io.BytesIO(xa.content)).active.values)));ok('others list',mi.get(B+'lists/named.xlsx',params=dict(m=g['month'],u=U['taker01'],name=name)).status_code==403)
# the exported file goes in again
C=a.post(B+'prelist/read',data=xa.content);ok('excel back',C.ok and len(C.json()['rows'])==41,C.text[:300]);C=a.post(B+'prelist/check',json=dict(rows=C.json()['rows'],who='')).json();ok('excel known',C['unknown']==0,C['unknown'])
wb=openpyxl.Workbook();s=wb.active
for q in [['PRE-READING LIST'],['North Area 2',None,None,None,None,None,None,'Hassaan'],['#','Sub','Address','Type','Meter No','Pre Reading Date','Pre Reading','Reading','Date'],[1,19000000900,'TEST HOUSE (3.PH) 7000001','B',99112233,'20-11-20',12.5],[2,19000000901,'TEST HOUSE 2 (1.PH) 7000001','D','99112234','20-11-20',7],[3,19000000900,'TEST HOUSE 7000001','D','W99A1','20-11-20',3.1234]]:s.append(q)
f=io.BytesIO();wb.save(f);C=a.post(B+'prelist/read',data=f.getvalue()).json();ok('excel title',C['title']=='North Area 2' and C['who']=='Hassaan' and [x['date'] for x in C['rows']]==['2026-11-20']*3,C);T=ad.post(B+'prelist/check',json=dict(rows=C['rows'],who='Hassaan')).json();ok('one house',len(T['houses'])==1,T['houses']);r=ad.post(B+'prelist/save',json=dict(name='A2',who='Hassaan',rows=T['rows'],houses=T['houses']));ok('adder no list',r.ok and r.json()['list'] is None and r.json()['readings']==0 and r.json()['waiting']==3,r.text);ok('adder cannot take',ad.post(B+'prelist/save',json=dict(name='A2',rows=T['rows'],houses=T['houses'],to='me')).status_code==403)
# replaced meter
C['rows'][0]['no']='99119999';T=a.post(B+'prelist/check',json=dict(rows=C['rows'],who='')).json();ok('number ask',T['rows'][0]['ask']=='number' and T['rows'][0]['old']['no']=='99112233',T['rows'][0]);T['rows'][0]['swap']=True;r=save(a,T,who='').json();H={h['en']:h for h in a.get(B+'houses').json()['houses']};ok('swapped',H['Test House']['e']==2 and '99119999' in str(H['Test House']['nos']),H['Test House'])
C['rows'][0]['no']='99119990';T=a.post(B+'prelist/check',json=dict(rows=C['rows'],who='')).json();T['rows'][0]['fix']=True;r=save(a,T,who='').json();H={h['en']:h for h in a.get(B+'houses').json()['houses']};ok('fixed number',r['added']==0 and '99119990' in str(H['Test House']['nos']) and '99119999' not in str(H['Test House']['nos']),[r,H['Test House']])
ok('name again',a.post(B+'prelist/check',json=dict(rows=C['rows'],who='',name='Northh Area 1')).json()['title']==name and 'title' not in a.post(B+'prelist/check',json=dict(rows=C['rows'],who='',name='Northh Area 3')).json())
# privacy
pub=requests.get(B+'map',headers={'X-App':'1'});j=pub.json();ok('public map',pub.ok and 'loose' not in j and 'Tombasee' not in pub.text,pub.status_code);ok('public house',requests.get(B+'address/'+H['Tombasee']['id']).status_code==404);ok('public houses',requests.get(B+'houses').status_code==401);v=S('basic01','own-pass-99') if False else None
ok('plain sees names',any(x['en']=='Tombasee' for x in pl.get(B+'map').json()['loose']));ok('plain no contact','details' not in pl.get(B+'address/'+H['Tombasee']['id']).json());d=a.get(B+'address/'+H['Tombasee']['id']).json();ok('contact',called(d) and len(d['meters'])==3,d)
# assign: to an empty plot, to a named one, and rename
mp=a.get(B+'map').json();S0=[s for s in mp['shapes'] if not s['g'] and s['h']];nam=[s for s in S0 if s['en'] and s['en']!='Redbee'];emp=[s for s in mp['shapes'] if not s['g'] and not s['en'] and not s['dv'] and len(s['p'])<9];hid={k:v['id'] for k,v in H.items()}
ok('assign right',mi.post(B+'houses/%s/assign'%hid['Tombasee'],json=dict(to=emp[0]['id'])).status_code==403);r=a.post(B+'houses/%s/assign'%hid['Tombasee'],json=dict(to=emp[0]['id']));ok('assign empty',r.ok,r.text);d=a.get(B+'address/'+emp[0]['id']).json();ok('moved',d['en']=='Tombasee' and len(d['meters'])==3 and called(d),d);ok('old gone',a.get(B+'address/'+hid['Tombasee']).status_code==404);ok('public now',requests.get(B+'address/'+emp[0]['id']).json()['en']=='Tombasee')
q=nam[5];r=a.post(B+'houses/%s/assign'%hid['Pearl House'],json=dict(to=q['id']));ok('named asks',r.status_code==409,r.text);r=a.post(B+'houses/%s/assign'%hid['Pearl House'],json=dict(to=q['id'],name='same'));d=a.get(B+'address/'+q['id']).json();ok('same',r.ok and d['en']==q['en'] and len(d['meters'])>=1,[r.text,d['en'],q['en']])
q2=nam[6];r=a.post(B+'houses/%s/assign'%hid['Pebble'],json=dict(to=q2['id'],name='new'));ok('rename',r.ok and a.get(B+'address/'+q2['id']).json()['en']=='Pebble',r.text);ok('twice',a.post(B+'houses/%s/assign'%q2['id'],json=dict(to=emp[1]['id'])).status_code==409)
C=a.post(B+'prelist/check',json=dict(rows=rows,who='Hassaan')).json();ok('still known',C['unknown']==0 and sum(1 for h in C['houses'] if h.get('placed'))==3,[(h['name'],h.get('placed')) for h in C['houses'] if h.get('placed')])
M=tk.get(B+'month').json();ok('list survives',len(M['lists'][0]['ids'])==41);ok('order',[next(m['no'] for m in M['meters'] if m['id']==i) for i in M['lists'][0]['ids']]==order)
r=tk.put(B+'lists/own',json=dict(month=M['month'],meters=M['lists'][0]['ids'][:40]));ok('names stay',len(tk.get(B+'month').json()['lists'][0]['ids'])==40)
ok('remove read house',a.put(B+'houses/%s'%hid['Lantern'],json=dict(remove=True)).status_code==409);ok('remove',a.put(B+'houses/%s'%hid['Test House'],json=dict(remove=True)).ok);ok('removed',a.get(B+'address/'+hid['Test House']).status_code==404);ok('remove placed',a.put(B+'houses/%s'%q2['id'],json=dict(remove=True)).status_code==404)
ok('remove list',tk.put(B+'lists/named',json=dict(month=M['month'],name=name)).json()['removed']==40);ok('remove others',tk.put(B+'lists/named',json=dict(month=M['month'],user=U['owner01'],own=False,name=name)).status_code==403)
print('ALL OK' if not bad else 'FAILED',bad)
