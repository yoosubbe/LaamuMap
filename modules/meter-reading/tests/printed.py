# The printed lists of all meters as PDF: electricity, water and net meters. On a test map with house names (setup_fresh.py, t18.py, mk_users.py). Everything is invented, the PDFs too: see make_pdf.py.
import requests,os,time,uuid,re,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from make_pdf import make_pdf
U=os.environ.get('FM_URL','http://localhost:8080');B=U+'/api/';bad=[];T=str(int(time.time()))[-6:];day=time.strftime('%d-%m-20',time.gmtime(time.time()-864e2*2));now=lambda:time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
def S(u,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
def ok(n,c,x=''):
  print('ok ' if c else 'BAD',n,'' if c else str(x)[:500]);c or bad.append(n)
norm=lambda s:re.sub(r"[\s'’\"().,_/-]+",'',(s or '').lower());a,pub=S('admin01','admin-pass-1'),requests.Session();pub.headers['X-App']='1'
Mp=a.get(B+'map').json();H=[u for u in Mp['shapes'] if u.get('en') and not u.get('g')];keys=[norm(u['en']) for u in H];free=[u for u in Mp['shapes'] if u.get('h') and not u.get('en') and not u.get('dv') and not u.get('g')]
def far(x,y):
  p=list(range(len(y)+1))
  for i,c in enumerate(x,1):
    q=[i]
    for j,d in enumerate(y,1):q.append(min(p[j]+1,q[-1]+1,p[j-1]+(c!=d)))
    p=q
  return p[-1]
# Four houses whose names stand alone, also with one letter less.
mt=a.get(B+'metered').json();alone=[u for u in H if u['id'] not in mt and len(norm(u['en']))>7 and re.match(r"^[A-Za-z ]+$",u['en']) and keys.count(norm(u['en']))==1 and all(abs(len(k)-len(norm(u['en'])))>3 or far(k,norm(u['en']))>4 for k in keys if k!=norm(u['en']))][:5];assert len(alone)==5,len(alone);A1,A2,A3,A4,A5=alone;less=lambda s:s[:3]+s[4:]
ac=lambda i:'9%s%04d'%(T,i);no=lambda i:'8%s%02d'%(T,i);Z='Zorblax Villa '+T[-3:]+'q';W='Quillfen Hut '+T[-3:]+'q'
E=[(ac(1),A1['en'].upper()+' (1.PH) 7000001','D',no(1),day,'100'),(ac(2),A1['en'].upper()+' 2 (3.PH) 7000002','B',no(2),day,'200'),(ac(3),less(A2['en']).upper()+' (1.PH) 7000003','D',no(3),day,'300'),(ac(4),Z.upper()+' (1.PH) 7000004','D',no(4),day,'400'),(ac(5),W.upper()+' (THE VERY LONG WORDS OF IT) (1.PH) 7000005','MSQ',no(5),day,'500'),
   (ac(6),'NEW '+Z.upper()+' HOUSE (3.PH)','STELCO',no(6),day,'600'),(ac(7),A3['en'].upper()+' (1.PH)','D','DM-'+T[-4:],day,'0'),(ac(8),A4['en'].upper()+' (1.PH)','D',no(8),day,'800'),(ac(9),A5['en'].upper()+' (SHOP) (1.PH)','B',no(9),day,'900')]+[(ac(100+i),'BLO%s%sWIM (1.PH) 7111111'%(''.join(chr(65+int(c)) for c in T),chr(65+i//26)*2+chr(65+i%26)*3),'D',no(20+i),day,str(1000+i)) for i in range(40)]
Wt=[(ac(1),A1['en'].upper()+' 7000001','D','16A'+T,day,'12.3456'),(ac(4),Z.upper()+' 7000004','D','16B'+T,day,'5.5'),(ac(8),A4['en'].upper(),'D','16B'+T,'01-01-20','7.25')]
Nt=[(ac(1),A1['en'].upper()+' 7000001','D',no(1),day,'40'),(ac(8),A4['en'].upper(),'D',no(77),day,'50')]
P=sys.argv[1]+'/%s' if len(sys.argv)>1 else '/tmp/printed-%s-';
if len(sys.argv)>1:P=P.replace('%s','%.0s') # only makes the three PDFs in this folder, for printed.cjs
make_pdf(P%T+'e.pdf','Pre Reading List 12/2026',E);make_pdf(P%T+'w.pdf','Water Pre Reading List 12/2026',Wt);make_pdf(P%T+'n.pdf','NetMeter Pre Reading List 12/2026',Nt)
if len(sys.argv)>1:sys.exit()
rd=lambda k,s=a:s.post(B+'prelist/read',data=open(P%T+k+'.pdf','rb').read());R={k:rd(k).json() for k in 'ewn'};ok('the kinds',[R[k].get('pdf') for k in 'ewn']==['electricity','water','net'],R);r=R['e']['rows'];ok('all rows, on two pages',len(r)==len(E) and R['e']['missing']==0,len(r))
ok('one row',r[0]['name'].lower()==A1['en'].lower() and r[0]['ph']==1 and r[0]['phone']=='7000001' and r[0]['no']==no(1) and r[0]['sub']==ac(1) and r[0]['last']=='100' and r[0]['type']=='D',r[0]);ok('an address in two lines',r[4]['phone']=='7000005' and norm(W) in norm(r[4]['name']) and r[4]['type']=='MSQ',r[4]);ok('a number one line lower',r[5]['type']=='STELCO' and r[5]['no']==no(6) and r[5]['last']=='600' and 'stelco' not in r[5]['name'].lower(),r[5]);ok('the dash stays',r[6]['no']=='DM-'+T[-4:],r[6])
ok('only with the rights',rd('e',S('taker01')).ok and all(S('taker01').post(B+'printed/'+k,json=dict(lists=[])).status_code==403 for k in ('check','save')) and pub.post(B+'prelist/read',data=b'%PDF-1.4').status_code==401);ok('a broken PDF says so',a.post(B+'prelist/read',data=b'%PDF-1.4 nothing').status_code==400)
L=lambda *k:dict(lists=[dict(kind=R[x]['pdf'],title=R[x]['title'],rows=R[x]['rows']) for x in k]);c=a.post(B+'printed/check',json=L('n')).json();ok('net meters before their meters',c['lost']==2,c)
c=a.post(B+'printed/check',json=L('e','w','n')).json();ok('the three groups',c['same']['meters']>=7 and c['like']['meters']>=1 and c['none']['meters']>=38 and c['net']==2 and c['lost']==0,{k:(v if not isinstance(v,dict) else v['meters']) for k,v in c.items()})
def save(*k):x=a.post(B+'printed/save',json=L(*k));assert x.ok,x.text;return x.json()
s1=save('w');s2=save('e');s3=save('n');ok('water first, then electricity',s1['added']==3 and s2['added']==len(E) and s3['net']==2 and s3['lost']==0,(s1,s2,s3));AL=lambda:{m['number']:m for m in a.get(B+'meters').json()};M=AL()
ok('the same name goes to its house',M[no(1)]['a']==A1['id'] and M[no(2)]['a']==A1['id'] and M['16A'+T]['a']==A1['id'] and M[no(9)]['a']==A5['id'],(M[no(1)],M[no(2)],M[no(9)],A5['id']));ok('Sub, contact number, last reading',M[no(1)]['sub']==ac(1) and M[no(1)]['phone']=='7000001' and M[no(1)]['v']==100 and M['16A'+T]['v']==12.3456,M[no(1)])
ok('one Sub, one house',M[no(4)]['a']==M['16B'+T]['a'] and M[no(8)]['a']==A4['id'],(M[no(4)],M['16B'+T]));two=[m for k,m in M.items() if k.startswith('16B'+T)];ok('a number that is there twice waits',len(two)==2 and all(m['look'] for m in two) and {m['sub'] for m in two}=={ac(4),ac(8)},two)
ok('a DM number stays as it is',M['DM-'+T[-4:]]['look'] is None and M[no(1)]['look'] is None);ok('net meters',M[no(1)]['net'] and M[no(1)]['back']==40 and M[no(8)]['net'] and M[no(8)]['look'] and no(77) in M[no(8)]['look'] and not M[no(2)]['net'],M[no(8)])
again=save('e','w','n');ok('the same lists again add nothing',again['added']==0 and again['readings']==0 and len(AL())==len(M),again)
OP=lambda:{w['name'].lower():w for w in a.get(B+'printed/open').json()};O=OP();q=O.get(less(A2['en']).lower());ok('almost the same is asked',q and q['maybe']==[A2['id']],q);z=O.get(Z.lower());ok('no house with this name',z and not z['maybe'] and z['e']==1 and z['w']==1,z)
x=a.put(B+'printed/'+q['id'],json={'not':q['maybe']});ok('no, another house',x.ok and OP()[q['name'].lower()]['maybe']==[]);x=a.put(B+'printed/'+q['id'],json=dict(to=A2['id']));M=AL();ok('changed the mind',x.ok and M[no(3)]['a']==A2['id'] and M[no(3)]['ln'].lower()==less(A2['en']).lower() and q['name'].lower() not in OP(),x.text)
# A block without a name: the meters go there, the name stays out of the public map.
F=free[0]['id'];w9=O[[k for k in O if k.startswith(W.lower())][0]];x=a.put(B+'printed/'+w9['id'],json=dict(to=F));M=AL();ok('a block is chosen',x.ok and M[no(5)]['a']==F and [s for s in a.get(B+'map').json()['shapes'] if s['id']==F][0].get('en') is None,(x.text,F,M[no(5)],w9))
def leaks(s):return [p for p in ['map','address/'+F,'address/'+A2['id'],'search?q=quillfen'] if any(t in s.get(B+p).text.lower() for t in ['quillfen',less(A2['en']).lower(),Z.lower(),'list_name','"ln"',no(5)])]
ok('nothing of it without signing in',leaks(pub)==[],leaks(pub));pl=[u for u in a.get(B+'users').json() if u['username']=='plain01'][0];a.put(B+'users/%s'%pl['id'],json=dict(rights=[]));ok('nor for someone without the right',leaks(S('plain01'))==[],leaks(S('plain01')));a.put(B+'users/%s'%pl['id'],json=dict(rights=pl['rights']));ok('done is done',a.put(B+'printed/'+w9['id'],json=dict(to=F)).status_code==409)
# A house on the map gets the name: its meters go there by themselves.
G=free[1]['id'];x=a.put(B+'address/'+G,json=dict(en=Z,dv='',n=None,c=None,h=True));assert x.ok,x.text;t0=time.time()
while time.time()-t0<14 and AL()[no(4)]['a']!=G:time.sleep(.5)
M=AL();ok('a new name binds by itself',M[no(4)]['a']==G and M['16B'+T]['a']==G and Z.lower() not in OP(),M[no(4)]);ok('it is in the history','Meters went to their house' in a.get(B+'history').text)
nm=[k for k in OP() if k.startswith('blo'+''.join(chr(97+int(c)) for c in T))];G2,G3=free[2]['id'],free[3]['id'];w=OP()[nm[0]];[a.put(B+'address/'+g,json=dict(en=w['name'],dv='',n=None,c=None,h=True)) for g in(G2,G3)];ids=lambda:OP().get(nm[0])
time.sleep(7);w=ids();ok('one of two new houses is not guessed later',w is None or {G2,G3}<=set(w['maybe']),(w,G2,G3))
w=OP()[nm[5]];a.put(B+'address/'+free[4]['id'],json=dict(en=less(w['name']),dv='',n=None,c=None,h=True));time.sleep(7);ok('only almost the same waits for a person',OP()[nm[5]]['maybe']==[free[4]['id']],OP().get(nm[5]))
# The codes stay, and get a name and a category.
M=AL();ok('the codes stay as printed',M[no(5)]['ctype']=='MSQ' and M[no(6)]['ctype']=='STELCO' and M[no(1)]['cn']=='Domestic' and M['DM-'+T[-4:]]['number'].startswith('DM-'),M[no(5)])
x=a.put(B+'meters/codes/MSQ',json=dict(name='Prayer '+T,category='Mosque'));M=AL();ok('a name for a code',x.ok and M[no(5)]['cn']=='Prayer '+T and M[no(5)]['cc']=='Mosque' and not M[no(5)]['own'],(x.text,M[no(5)]));x=a.put(B+'meters/codes/DM',json=dict(name='Dee',category=''));ok('DM is in the number',AL()['DM-'+T[-4:]]['cn']=='Dee' and AL()[no(1)]['cn']=='Domestic',x.text);a.put(B+'meters/codes/DM',json={})
x=a.put(B+'meters/code',json=dict(ids=[M[no(6)]['id']],name='Pump',category='New kind'));y=AL()[no(6)];ok('a name for one meter',x.ok and y['cn']=='Pump' and y['cc']=='New kind' and y['own'] and y['ctype']=='STELCO' and 'New kind' in a.get(B+'meters/codes').json()['used'],(x.text,y));save('e');ok('the next list does not change it',AL()[no(6)]['cn']=='Pump' and AL()[no(5)]['cn']=='Prayer '+T)
a.put(B+'meters/code',json=dict(ids=[M[no(6)]['id']]));ok('like its code again',AL()[no(6)]['cn'] is None and not AL()[no(6)]['own']);ok('the codes need rights',pub.get(B+'meters/codes').status_code==401 and S('taker01').put(B+'meters/codes/MSQ',json=dict(name='x')).status_code==403 and pub.put(B+'meters/code',json=dict(ids=[1])).status_code==401);ok('no code name in public','prayer' not in pub.get(B+'map').text.lower() and 'prayer' not in pub.get(B+'address/'+F).text.lower())
# To check, and the switch.
m=M[no(8)];x=a.put(B+'meters/%d/right'%m['id'],json={});save('e','n');ok('checked stays checked',x.ok and AL()[no(8)]['look'] is None);m=M[no(2)];f=dict(kind='electricity',number=m['number'],sub=m['sub'],label=m['label'],fee=m['fee']);a.put(B+'meters/%d'%m['id'],json=dict(f,net=True));y=AL()[no(2)]['net'];a.put(B+'meters/%d'%m['id'],json=f);ok('net meter is switched on, and an older phone does not change it',y and AL()[no(2)]['net'])
# Two numbers. Another house, whose reading of this month is removed first.
i=M[no(8)]['id'];h=a.get(B+'meters/%d'%i).json()['h'];[a.put(B+'readings/'+r['id'],json=dict(remove=True)) for r in h];sub=lambda **k:a.post(B+'readings',json=dict(dict(id=str(uuid.uuid4()),meter=i,value='850',at=now(),loc=dict(lat=1.8,lng=73.5,acc=5)),**k))
x=sub(back='60');mo={m['id']:m for m in a.get(B+'month').json()['meters']}[i];ok('both numbers',x.ok and 'noback' not in x.json()['flags'] and mo['v']==850 and mo['b']==60 and mo['net'],(x.text,mo));rid=mo['r'];x=a.put(B+'readings/%s/fix'%rid,json=dict(value='851',back='61'));mo={m['id']:m for m in a.get(B+'month').json()['meters']}[i];ok('fixed',x.ok and mo['v']==851 and mo['b']==61,(x.text,mo))
x=a.put(B+'readings/%s/fix'%rid,json=dict(value='852'));mo={m['id']:m for m in a.get(B+'month').json()['meters']}[i];ok('an older phone keeps the second number',x.ok and mo['b']==61,(x.text,mo));ok('a word is refused',sub(back='abc').status_code==400);x=sub();ok('without the second number someone looks',x.ok and 'noback' in x.json()['flags'] and x.json()['status']=='check',x.text)
ch=[c for c in a.get(B+'checks').json() if c['meter']==i];x=a.put(B+'readings/'+[c for c in ch if 'noback' in c['flags']][0]['id'],json=dict(value='850',back='63'));ok('checked with both',x.ok and AL()[no(8)]['back']==63,(x.text,ch))
v=str(uuid.uuid4());j=M['DM-'+T[-4:]]['id'];n2=M[no(2)]['id'];a.post(B+'readings/visits',json=dict(id=v,meter=n2,kind='photo',value='210',back='9',at=now(),loc=None,why='x'));mo={m['id']:m for m in a.get(B+'month').json()['meters']}[n2];h=a.get(B+'meters/%d'%n2).json()['h'];ok('confirm later keeps both',mo['r'] or mo['vis'] and mo['vis']['back']==9,mo)
x=a.get(B+'readings.xlsx');ok('Excel',x.ok and x.content[:2]==b'PK');[os.remove(P%T+k+'.pdf') for k in 'ewn'];print('ALL OK' if not bad else 'BAD: %s'%bad);sys.exit(1 if bad else 0)
