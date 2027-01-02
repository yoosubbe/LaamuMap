# The contact number of each meter. On a map from an older version: tests/same.py save before.json, update to this version, then: contact.py before.json
# Everything is invented. FM_URL points it to another address.
import requests,os,sys,json
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=[]
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:400]);c or bad.append(n)
a=S('admin01','admin-pass-1');get=lambda s,i:s.get(B+'address/'+i).json()
U={u['username']:u['id'] for u in a.get(B+'users').json()}
def user(n,R):
  j=dict(username=n,password='first-pass-1',rights=R)
  r=a.put(B+'users/%d'%U[n],json=j) if n in U else a.post(B+'users',json=j);assert r.ok,r.text
  s=S(n,'first-pass-1');s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return S(n,'own-pass-99')
sees=user('sees01',['details','meter-reading.list','addmeters','meter-reading.edit','meter-reading.delete']);blind=user('blind01',['meter-reading.list','addmeters','meter-reading.edit','meter-reading.delete']);only=user('only01',['meter-reading.list'])
old={}
for k,v in json.load(open(sys.argv[1])).items():
  t=[x['value'] for x in v['body'].get('details',[]) if x['label'].lower()=='contact number' and x['value']] if k.startswith('admin01 address/') and v['code']==200 else []
  if t and v['body'].get('meters'):i=k.split('/')[1];old[i]=(t[0].replace(' ',''),get(a,i)['meters'])
ok('houses with an old number',len(old)>5,len(old))
ok('every meter got the number of its house',all(m['phone']==t.replace(' ','') for t,M in old.values() for m in M),old)
i=next(k for k,(t,M) in old.items() if len(M)>1);t,M=old[i];m=M[0];base=dict(kind=m['kind'],number=m['number'],label=m['label'],fee=m['fee'],sub=m['sub'] or '')
ok('without details no number',all('phone' not in x for x in get(blind,i)['meters']+get(only,i)['meters']))
ok('public gets no meters',all(k not in requests.get(B+'address/'+i).text for k in ('phone','meters',t)))
r=sees.put(B+'meters/%d'%m['id'],json=dict(base,phone='700 0001'));N={x['id']:x for x in get(a,i)['meters']};ok('change one number',r.ok and N[m['id']]['phone']=='7000001' and N[M[1]['id']]['phone']==t,r.text)
r=blind.put(B+'meters/%d'%m['id'],json=dict(base,label='Shop',phone='7999999'));x=[x for x in get(a,i)['meters'] if x['id']==m['id']][0];ok('someone without the right keeps the number',r.ok and x['phone']=='7000001' and x['label']=='Shop',x)
r=blind.put(B+'address/%s/meters'%i,json=dict(meters=[dict(id=x['id'],kind=x['kind'],number=x['number'],label=x['label'],fee=x['fee']) for x in get(blind,i)['meters']]));y=get(a,i)['meters'];ok('an older phone keeps number and Sub',r.ok and [(q['phone'],q['sub']) for q in y]==[(q['phone'],q['sub']) for q in N.values()],y)
ok('letters refused',sees.put(B+'meters/%d'%m['id'],json=dict(base,phone='call me')).status_code==400);ok('right needed',only.put(B+'meters/%d'%m['id'],json=base).status_code==403);ok('sign in needed',requests.put(B+'meters/%d'%m['id'],json=base,headers={'X-App':'1'}).status_code==401)
r=sees.put(B+'meters/%d'%m['id'],json=dict(base,phone=''));ok('emptied',r.ok and not [x for x in get(a,i)['meters'] if x['id']==m['id']][0]['phone'],r.text)
r=sees.post(B+'address/%s/meters'%i,json=dict(meters=[dict(kind='water',number='9W000777',label='',fee=False,sub='777',phone='7000002')]));k=r.json().get('ids',[0])[0];x=[x for x in get(a,i)['meters'] if x['id']==k];ok('new meter with number and Sub',x and x[0]['phone']=='7000002' and x[0]['sub']=='777',r.text)
n=len(get(a,i)['meters']);r=sees.put(B+'meters/%d'%k,json=dict(remove=True));ok('remove one meter only',r.ok and len(get(a,i)['meters'])==n-1,r.text)
ok('no numbers in the history of meters',not any(p in str([h for h in a.get(B+'history').json() if 'eter' in h.get('action','')]) for p in ('7000001','7000002')))
print('ALL OK' if not bad else 'BAD %s'%bad)
