# The list of all meters: without a house, moving, taking off, deleting, and a right for each. On a test map after setup_fresh.py, t18.py and mk_users.py. Everything is invented. UPDATED=1: the map came from 1.5.0 or older.
import requests,os,time,uuid
U=os.environ.get('FM_URL','http://localhost:8080');B=U+'/api/';bad=[];T=str(int(time.time()))[-6:];n=[0]
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:400]);c or bad.append(n)
a,pub=S('admin01','admin-pass-1'),requests.Session();pub.headers['X-App']='1';E,V,D='meter-reading.edit','meter-reading.move','meter-reading.delete';users={u['username']:u for u in a.get(B+'users').json()}
def no():n[0]+=1;return '6%s%02d'%(T,n[0])
def rights(*r):x=a.put(B+'users/%s'%users['plain01']['id'],json=dict(rights=list(r)));assert x.ok,x.text;return S('plain01')
al=lambda s=a:{m['id']:m for m in s.get(B+'meters').json()};one=lambda h,s=a:s.get(B+'address/'+h).json()['meters']
mt=a.get(B+'metered').json();H=[u['id'] for u in reversed(a.get(B+'map').json()['shapes']) if u.get('h') and u['id'] not in mt][:4]
add=lambda h,k='electricity',**x:a.post(B+('address/%s/meters'%h if h else 'meters'),json=dict(meters=[dict(kind=k,number=no(),**x)]) if h else dict(kind=k,number=no(),**x)).json()['ids'][0]
W=[u for u in users.values() if 'addmeters' in u['rights']];os.environ.get('UPDATED') and ok('who could add keeps all four',W and all({E,V,D}<=set(u['rights']) for u in W),[(u['username'],u['rights']) for u in W])
f=add(None,sub='77',phone='7000001');m=al()[f];ok('a meter without a house',m['a'] is None and m['sub']=='77' and m['phone']=='7000001',m)
x=a.put(B+'meters/%d'%f,json=dict(kind='electricity',number=m['number'],sub='78',label='',phone='7000002'));m=al()[f];ok('edited without a house',x.ok and m['sub']=='78' and m['phone']=='7000002' and m['fee'],(x.text,m))
p,q=add(H[0]),add(H[0]);x=a.post(B+'readings',json=dict(id=str(uuid.uuid4()),meter=p,value='500',at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),loc=dict(lat=1.8,lng=73.5,acc=5)));ok('read once',x.ok,x.text)
M=a.get(B+'month').json()['month'];me=users['owner01']['id'];a.put(B+'lists/%s'%me,json=dict(month=M));L=[m['id'] for h in H[1:3] for m in one(h)]
r=add(H[1]);x=a.post(B+'lists/save',json=dict(month=M,rows=[dict(user=me,meter=r)]));ok('a list',x.ok,x.text)
x=a.put(B+'meters/move',json=dict(ids=[p],to=H[1]));A=al();ok('moved, with its reading',x.json()=={'moved':1} and A[p]['a']==H[1] and A[p]['v']==500,(x.text,A[p]));ok('one monthly fee in each house',A[q]['fee'] and A[r]['fee'] and not A[p]['fee'],(A[p],A[q],A[r]));ok('named again',A[p]['label']=='Meter 2',A[p])
g=lambda:{m['id'] for m in a.get(B+'lists/%s?m=%s'%(me,M)).json()};ok('joins the list of its new house',g()=={r,p},g())
x=a.put(B+'meters/move',json=dict(ids=[p],to=None));A=al();ok('taken off',x.ok and A[p]['a'] is None and A[p]['v']==500 and A[p]['label']=='Electricity',A[p]);ok('not on lists, in the month or on the map while it has no house',g()=={r} and p not in {m['id'] for m in a.get(B+'month').json()['meters']} and 'null' not in a.get(B+'metered').json() and [y['meters'] for y in a.get(B+'lists?m='+M).json()['people'] if y['id']==me]==[1],g())
ok('its history opens',a.get(B+'meters/%d'%p).json().get('h'));ok('the file still has its reading',a.get(B+'readings.xlsx').ok)
x=a.post(B+'readings',json=dict(id=str(uuid.uuid4()),meter=p,value='510',at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),loc=dict(lat=1.8,lng=73.5,acc=5)));ok('a late reading from a phone is not lost',x.ok,x.text)
x=a.put(B+'meters/move',json=dict(ids=[f,p,r],to=H[2]));A=al();ok('three together',x.json()=={'moved':3} and sum(A[i]['fee'] for i in(f,p,r))==1 and len({A[i]['label'] for i in(f,p,r)})==3 and not one(H[1]),[A[i] for i in(f,p,r)]);ok('back on the list',p in g(),g())
ok('the same house changes nothing',a.put(B+'meters/move',json=dict(ids=[p],to=H[2])).json()=={'moved':0});ok('an unknown house',a.put(B+'meters/move',json=dict(ids=[p],to='p999999')).status_code==404);ok('nothing chosen',a.put(B+'meters/move',json=dict(ids=[],to=H[2])).status_code==400);ok('the whole set or nothing',a.put(B+'meters/move',json=dict(ids=[p,99999999],to=H[0])).status_code==409 and al()[p]['a']==H[2])
# A printed list gives a meter without a house its house.
y=add(None);N=al()[y]['number'];a.put(B+'meters/move',json=dict(ids=[y],to=None));rows=[dict(n=1,name='Test Lagoon '+T,no=N,sub='9'+T,last='',date='',ph=1,type='D',phone='')];c=a.post(B+'prelist/check',json=dict(rows=rows,name='T'+T,who='')).json();x=a.post(B+'prelist/save',json=dict(name='T'+T,who='',rows=c['rows'],houses=[dict(id=o.get('id'),name=o['name'],rows=o['rows']) for o in c['houses']]));A=al();ok('a printed list gives it a house',x.ok and A.get(y,{}).get('a') and len([m for m in A.values() if m['number']==N])==1,(x.text,A.get(y)))
# Each right alone.
new=lambda:dict(kind='water',number=no());tries=dict(add=lambda s:s.post(B+'meters',json=new()),addhouse=lambda s:s.post(B+'address/%s/meters'%H[3],json=dict(meters=[new()])),edit=lambda s:s.put(B+'meters/%d'%q,json=dict(kind='electricity',number=al()[q]['number'],sub=str(n[0]*7+1),label='')),move=lambda s:s.put(B+'meters/move',json=dict(ids=[q],to=H[3] if al()[q]['a']!=H[3] else None)),delete=lambda s:s.put(B+'meters/delete',json=dict(ids=[add(H[3],'water')])),olddelete=lambda s:s.put(B+'meters/%d'%add(H[3],'water'),json=dict(remove=True)))
def whole(s):
  L=one(H[3]);keep=[dict(id=m['id'],kind=m['kind'],label=m['label'],number=m['number']) for m in L];return s.put(B+'address/%s/meters'%H[3],json=dict(meters=keep[:-1]))
add(H[3],'water');tries['wholedelete']=whole
for name,R,may in(('see',['meter-reading.list'],()),('add',['meters','addmeters'],('add','addhouse')),('edit',['meters',E],('edit',)),('move',['meters',V],('move',)),('delete',['meters',D],('delete','olddelete','wholedelete')),('nothing',[],())):
  s=rights(*R);got={k:t(s).status_code for k,t in tries.items()};ok('right: '+name,all((c==200)==(k in may) and c in(200,403) for k,c in got.items()),got);ok('list: '+name,s.get(B+'meters').status_code==(200 if R else 403))
s=rights('meter-reading.list');Z=al(s);ok('no contact numbers without the right',not any(m.get('phone') for m in Z.values()));s=rights('read','meter-reading.list');Z=al(s);ok('a reader sees no readings of others',Z[p]['hid'] and Z[p]['v'] is None,Z[p])
ok('not signed in',pub.get(B+'meters').status_code==401 and pub.put(B+'meters/move',json=dict(ids=[p],to=None)).status_code==401);t=pub.get(B+'map').text;ok('nothing on the public map',N not in t and '"meters"' not in t)
a.put(B+'users/%s'%users['plain01']['id'],json=dict(rights=users['plain01']['rights']))
x=a.put(B+'meters/delete',json=dict(ids=[p,f]));ok('deleted, readings stay',x.json()=={'removed':2} and not {p,f}&set(al()) and a.get(B+'meters/%d'%p).json()['h'],x.text);h=a.get(B+'history').text;ok('in the history','Meters moved' in h and 'Meters taken off a house' in h and 'Meters removed' in h)
print('ALL OK' if not bad else 'BAD %s'%bad)
