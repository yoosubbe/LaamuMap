# My reading list, its Excel, asking a friend, and what someone who only reads may see. On a test map after setup_fresh.py and t18.py. Everything is invented.
import requests,os,time,uuid,io,sys
from openpyxl import load_workbook
from urllib.parse import unquote
U=os.environ.get('FM_URL','http://localhost:8080');B=U+'/api/';X=B+'x/meter-reading/';bad=[];T=str(int(time.time()))[-6:]
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:400]);c or bad.append(n)
a,r1,r2,pl,pub=S('admin01','admin-pass-1'),S('owner01'),S('taker01'),S('plain01'),requests.Session();pub.headers['X-App']='1'
was=a.get(B+'trial').json()['on'];a.put(B+'trial',json=dict(on=False));H=[]
for u in reversed(a.get(B+'map').json()['shapes']):
  if len(H)<4 and u.get('h') and (u.get('en') or u.get('dv')) and not a.get(B+'address/'+u['id']).json().get('meters'):H.append(u['id'])
def add(h,L):return a.post(B+'address/%s/meters'%h,json=dict(meters=[dict(kind=k,number='6%s%s'%(T,n),label='',sub='') for k,n in L])).json()['ids']
e1,w1=add(H[0],[('electricity','01'),('water','02')]);e2,w2=add(H[1],[('electricity','03'),('water','04')]);e3,=add(H[2],[('electricity','05')]);z,=add(H[3],[('electricity','06')]);mine=[e1,w1,e2,w2,e3]
id_={u['username']:u['id'] for u in a.get(B+'users').json()};M=r1.get(B+'month').json()['month']
for u in('owner01','taker01'):a.put(B+'lists/%s'%id_[u],json=dict(month=M))
def own(s,L):r=s.put(B+'lists/own',json=dict(month=M,meters=L));assert r.ok,r.text
own(r1,mine);own(r2,[]);G=dict(lat=1.8,lng=73.5,acc=5);now=lambda:time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime());ID=lambda:str(uuid.uuid4())
rd=lambda s,m,v:s.post(B+'readings',json=dict(id=ID(),at=now(),loc=G,meter=m,value=v));vis=lambda s,m,**k:s.post(B+'readings/visits',json=dict(id=ID(),at=now(),loc=G,meter=m,**k))
assert rd(r1,e1,'120.7').ok and vis(r1,w1,kind='access',reason='locked',note='Dog in the yard').ok and vis(r1,e2,kind='photo',value='44').ok
def xl(s,whose='mine',show='all'):
  r=s.get(X+'list.xlsx',params=dict(whose=whose,show=show))
  if not r.ok:return r.status_code,None,None
  R=list(load_workbook(io.BytesIO(r.content)).active.iter_rows(values_only=True));return unquote(r.headers['Content-Disposition']),R[0],R[1:]
nr=lambda R:sorted(x[3][-2:] for x in R)
f,h,R=xl(r1);D={x[3][-2:]:x for x in R};ok('the Excel has the own list',nr(R)==['01','02','03','04','05'] and 'My reading list, '+M in f and 'Read by' not in h,(f,h,R));ok('its columns',D['01'][6]==120 and D['01'][8]=='Done' and D['02'][8]=='No access' and D['02'][10]=='Door locked, Dog in the yard' and D['03'][8]=='To confirm' and D['04'][8]=='To read',D)
for show,want in dict(half=['01','02'],todo=['04','05'],confirm=['03'],access=['02'],done=['01'],today=['01']).items():ok('Excel of '+show,nr(xl(r1,show=show)[2])==want,xl(r1,show=show))
ok('a wrong filter',xl(r1,show='x')[0]==400);ok('not of others',xl(r1,'everyone')[0]==403 and xl(r1,'u:%s'%id_['taker01'])[0]==403 and pub.get(X+'list.xlsx').status_code==401)
f,h,R=xl(a,'u:%s'%id_['owner01']);ok('one reader, for who sees everyone',nr(R)==['01','02','03','04','05'] and h[-1]=='Read by' and [x for x in R if x[3][-2:]=='01'][0][-1]=='owner01',(f,h,R));f,h,R=xl(a,'everyone','access');ok('all readers',any(x[3]=='6%s02'%T for x in R) and 'All readers, no access' in f,(f,R))
# All meters: only what someone may see.
nums=lambda s:{m['id'] for m in s.get(B+'meters').json()};ok('a reader gets only the own list',nums(r1)==set(mine),len(nums(r1)));ok('nothing without a list',nums(r2)==set(),nums(r2));ok('who sees everyone gets all',set(mine+[z])<=nums(a));ok('who only looks keeps all',set(mine+[z])<=nums(pl));ok('Houses is not for readers',r1.get(B+'houses').status_code==403 and a.get(B+'houses').ok)
# Asking.
P=r1.get(X+'asks/people').json();ok('who can be asked: only names and islands',{p['name'] for p in P}>={'taker01','admin01'} and not {'owner01','plain01','adder01'}&{p['name'] for p in P} and all(set(p)=={'id','name','isles'} for p in P),P)
ask=lambda s,L,to='taker01',w='':s.post(X+'asks',json=dict(to=id_[to],meters=L,words=w));do=lambda s,i,d:s.put(X+'asks/%s'%i,json=dict(do=d))
ok('only the own list',ask(r1,[z]).status_code==409);ok('not to oneself',ask(r1,[w2],'owner01').status_code==400);ok('not to someone who does not read',ask(r1,[w2],'plain01').status_code==409);ok('not without the right',pl.post(X+'asks',json={}).status_code==403 and pub.get(X+'asks').status_code==401)
q=ask(r1,[w1,w2,e3],w='I am away until Sunday');ok('asked',q.ok and q.json()['n']==3,q.text);q=q.json()['id'];ok('not twice',ask(r1,[w2]).status_code==409)
A=r2.get(B+'month').json();k=A['asks']['to'][0];ok('the friend sees who, which and the words',k['name']=='owner01' and k['words']=='I am away until Sunday' and sorted(m['id'] for m in k['meters'])==sorted([w1,w2,e3]),k);ok('but no reading',all(set(m)=={'id','a','k','no'} for m in k['meters']) and not {m['id'] for m in A['meters']}&set(mine) and nums(r2)==set(),A['asks'])
ok('only the friend answers',do(r1,q,'accept').status_code==404 and do(a,q,'accept').status_code==404 and do(r2,q,'back').status_code==404);own(r2,[e3,z]);x=do(r2,q,'accept');ok('accepted',x.ok and x.json()['n']==3,x.text);ok('only once',do(r2,q,'accept').status_code==409 and do(r1,q,'back').status_code==409)
A=r2.get(B+'month').json();ok('on the list of the friend, apart',[(f['name'],sorted(f['ids'])) for f in A['friends']]==[('owner01',sorted([w1,w2]))] and sorted(A['plain'])==sorted([e3,z]),(A['friends'],A['plain']));ok('still on the own list too',set(mine)<=set(r1.get(B+'month').json()['own']));ok('All meters has it now',nums(r2)=={w1,w2,e3,z},nums(r2))
ok('Excel of the friend',nr(xl(r2,'f:owner01')[2])==['02','04'] and 'List of owner01' in xl(r2,'f:owner01')[0]);ok('Excel of the own list',nr(xl(r2)[2])==['05','06']);ok('Excel of both',nr(xl(r2,'all')[2])==['02','04','05','06'])
x=rd(r2,w2,'77');ok('reads for the friend',x.ok and 'notlisted' not in x.json()['flags'],x.text);k=r1.get(X+'asks').json()['from'][0];ok('the asker sees how far',k['state']=='accepted' and k['n']==3 and k['done']==1,k);ok('done for the asker too',[m['v'] for m in r1.get(B+'month').json()['meters'] if m['id']==w2]==[77])
day=lambda s,l:sum(d['n'] for d in s.get(X+'dash',params=dict(who='me',list=l)).json()['days']);ok('statistics of the friend\'s list',day(r2,'f:owner01')==1 and day(r2,'mine')==0,(day(r2,'f:owner01'),day(r2,'mine')));ok('dashboard: a wrong list',r2.get(X+'dash',params=dict(who='me',list='x')).status_code==400)
q=ask(r1,[e2]).json()['id'];ok('rejected',do(r2,q,'reject').ok and r1.get(X+'asks').json()['from'][0]['state']=='rejected' and e2 not in nums(r2));q=ask(r1,[e2]);ok('can be asked again',q.ok,q.text);q=q.json()['id'];ok('taken back',do(r1,q,'back').ok and not [k for k in r2.get(X+'asks').json()['to'] if k['state']=='waiting']);ok('too late to accept',do(r2,q,'accept').status_code==409)
# Next month: what a friend asked for this month does not come along.
y,m=map(int,M.split('-'));N='%d-%02d'%(y+m//12,m%12+1);x=r2.post(B+'lists/own/copy',json={'month':N,'from':M});ok('a copy leaves out what a friend asked for',x.ok and x.json()['copied']==2,x.text);r2.put(B+'lists/own',json=dict(month=N,meters=[]))
# Test mode: its own readings, and the name says so.
a.put(B+'trial',json=dict(on=True));f,h,R=xl(r1);ok('test mode has its own Excel',f.find('Test, My reading list')>0 and all(x[5] is None for x in R) and not any(x[6] in(120,77) for x in R),(f,R));a.put(B+'trial',json=dict(on=bool(was)))
L=a.get(B+'history').json() if a.get(B+'history').ok else [];t=str(L);ok('in the history',all(w in t for w in('Asked a friend to read meters','Accepted to read meters of a friend','Rejected to read meters of a friend','Request to a friend taken back')),t[:300])
own(r2,[]);sys.exit(print('BAD:',bad) or 1 if bad else print('All good'))
