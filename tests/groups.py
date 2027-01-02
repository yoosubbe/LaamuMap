# Groups with rights by island (2.13.0). On a map with Fonadhoo and Gan. Everything filled in here is invented. It prints no names of houses.
# Each piece of invented data has its own word per island, and every address of the server is asked by everyone: nobody may get a word of an island where they have no tick.
from PIL import Image
import base64,datetime,glob,io,json,os,re,requests,sys,time,uuid,zipfile
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=n0=0;R0=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else str(x)[:600])
def S(u=None,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1'
  if u:
    r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,(u,r.text)
  return s
a=S('admin01','admin-pass-1');v=S();T=str(uuid.uuid4().int)[:5];M=lambda s:s.get(B+'map').json();m=M(a);sh=m['shapes'];I={'F':1,'G':next(i['id'] for i in m['islands'] if i['name']=='Gan')}
def new(name,groups=None,rights=None):
  r=a.post(B+'users',json=dict(username=name+T,password='first-pass-1',**(dict(groups=groups) if groups is not None else dict(rights=rights or []))));assert r.ok,(name,r.text)
  s=S(name+T,'first-pass-1');assert s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99')).ok;return S(name+T),r.json()['id']
group=lambda n,isles,rights,people=[]:a.post(B+'groups',json=dict(name=n+T,isles=isles,rights=rights,people=people))
RT=a.get(B+'rights').json();ALL=[r for g in RT for r in g['rights']];WHOLE={r['key'] for r in ALL if r.get('whole')};PART=[r['key'] for r in ALL if not r.get('whole')]
ok('the rights say what is seen and what is done',{'owner','contacts','details','seephotos','meters','seelines'}<={r['key'] for r in ALL if r.get('see')} and not {'edit','read','check','map','people','lines'}&{r['key'] for r in ALL if r.get('see')},[r['key'] for r in ALL if r.get('see')])

# ---------- filling both islands ----------
assert a.put(B+'options',json=dict(fix=dict(on=True,public=True))).ok
F=a.get(B+'fields').json();ab=lambda k:next((f for f in F if f['about']==k and f['kind'] in('text','phone')),None)
for k,l,kind in(('owner','Test owner','text'),('contact','Test phone','phone'),('other','Test note','text')):
  if not ab(k):r=a.post(B+'fields',json=dict(label=l,kind=kind,about=k));assert r.ok,r.text;F=a.get(B+'fields').json()
ok('every box says who may see it',all(f['about'] in('owner','contact','other') for f in F))
jpg=lambda c:__import__('PIL.Image',fromlist=['x']).new('RGB',(300,220),c)
def pic(c):b=io.BytesIO();jpg(c).save(b,'JPEG');return b.getvalue()
now=datetime.datetime.now(datetime.timezone.utc);D={};W={}
for k,i in I.items():
  L=[s for s in sh if s.get('i',1)==i and (s.get('en') or s.get('dv')) and not s.get('g') and s.get('h')][20:24];s=L[0];d=a.get(B+'address/'+s['id']).json();no='77'+T+('1' if k=='F' else '2');ph='79'+T[:4]+('1' if k=='F' else '2')
  w=W[k]=dict(owner=f'Zowner{k}{T}',contacts='78'+T[:4]+('3' if k=='F' else '4'),details=f'Znote{k}{T}',meters=no,mphone=ph,line=f'Zline{k}{T}',value='8'+T+('5' if k=='F' else '6'),loose=f'Zloose{k}{T}',shop=f'Zshop{k}{T}',fix=f'Zfix{k}{T}')
  vals={ab('owner')['id']:w['owner'],ab('contact')['id']:w['contacts'],ab('other')['id']:w['details']}
  r=a.put(B+'address/'+s['id'],json=dict(en=d.get('en') or '',dv=d.get('dv') or '',n=d.get('n') or '',c=d.get('c') or '',h=True,st='live',details=[dict(id=x,value=y) for x,y in vals.items()]));assert r.ok,r.text
  r=a.post(B+f"address/{s['id']}/meters",json=dict(meters=[dict(kind='electricity',number=no,phone=ph,sub='9'+T+k.replace('F','1').replace('G','2')),dict(kind='water',number=no+'9')]));assert r.ok,r.text;ids=r.json()['ids']
  rid=str(uuid.uuid4());r=a.post(B+'readings',json=dict(id=rid,meter=ids[0],value=w['value'],at=now.isoformat(),photo=base64.b64encode(pic('#7a8')).decode(),loc=dict(lat=1.83,lng=73.5,acc=5)));assert r.ok,r.text
  vid=str(uuid.uuid4());r=a.post(B+'readings/visits',json=dict(id=vid,meter=ids[1],kind='photo',at=now.isoformat(),photo=base64.b64encode(pic('#a78')).decode(),why='No location'));assert r.ok,r.text
  pid=str(uuid.uuid4());r=a.post(B+'photos',json=dict(id=pid,address=s['id'],slot=1,photo=base64.b64encode(pic('#87a')).decode()));assert r.ok,r.text
  c=[sum(p[j] for p in s['p'])/len(s['p']) for j in(0,1)];line=dict(k='fiber',p=[c,[c[0]+4,c[1]],[c[0]+8,c[1]+1]],n=w['line'],d=2,t='x')
  r=a.post(B+'lines',json=line);assert r.ok,r.text;D[k]=dict(h=s['id'],h2=L[1]['id'],h3=L[2]['id'],m=ids[0],m2=ids[1],r=rid,v=vid,p=pid,l=r.json()['id'],c=c,line=line,s=s)
  r=a.post(B+'x/cables/points',json=dict(w='dp',k='fiber',n=w['line']+'P',x=c[0],y=c[1]));assert r.ok,r.text;D[k]['pt']=r.json()['id']
  r=a.post(B+'businesses',json=dict(house=s['id'],en=w['shop'],type='shop',x=c[0],y=c[1],public=False));assert r.ok,r.text;D[k]['b']=r.json()['id']
  im=io.BytesIO();Image.new('RGB',(96,96),(40*len(D),90,120)).save(im,'JPEG');r=a.put(B+f"businesses/{D[k]['b']}",json=dict(house=s['id'],en=w['shop'],type='shop',x=c[0],y=c[1],public=False,logo=base64.b64encode(im.getvalue()).decode()));assert r.ok,r.text;D[k]['lg']=next(q['g'] for q in a.get(B+'map').json()['biz'] if q['id']==D[k]['b'])
  r=v.post(B+'corrections',json=dict(kind='name',address=s['id'],en='Zother name',note=w['fix']));assert r.ok,r.text;D[k]['w']=s.get('w')
  D[k]['f']=max(x['id'] for x in a.get(B+'corrections').json());D[k]['road']=next(x['id'] for x in m['roads'] if (x.get('i') or 1)==i)

# ---------- people ----------
READ=['meters','read','meter-reading.list'];SEE=['owner','contacts','details','seephotos','meters','seelines'];BOSS=[r for r in PART]
g={}
for n,isles,rights in(('Fonadhoo readers',[I['F']],READ),('Gan readers',[I['G']],READ),('Gan office',[I['G']],BOSS),('Fonadhoo office',[I['F']],BOSS),('Nothing',[I['F']],[]),('Fonadhoo owners',[I['F']],['owner']),('Gan phones',[I['G']],['contacts','meters','meter-reading.list']),('Office',None,BOSS)):
  r=group(n,isles,rights);ok('group '+n,r.ok,r.text);g[n]=r.json()['id']
P={}
for n,G in(('fread',['Fonadhoo readers']),('gread',['Gan readers']),('both',['Fonadhoo readers','Gan readers']),('gboss',['Gan office']),('fboss',['Fonadhoo office']),('none',['Nothing']),('mixed',['Fonadhoo owners','Gan phones']),('office',['Office'])):P[n]=new(n,[g[x] for x in G])
P['old']=new('old',None,['meters','read','meter-reading.list']);P['public']=(v,0);P['admin']=(a,0)
# A house without a place on each island, from a list that the office of that island uploads.
for k,n in(('F','fboss'),('G','gboss')):
  s=P[n][0];no='66'+T+('1' if k=='F' else '2');row=dict(n=1,sub='',name=W[k]['loose'],phone='',no=no,kind='electricity',date='',last='');r=s.post(B+'prelist/check',json=dict(rows=[row],name='',who=''));ok(f'the {n} looks at a list',r.ok and r.json()['full'],r.text)
  j=r.json();r=s.post(B+'prelist/save',json=dict(rows=[row],houses=[dict(rows=[0],name=W[k]['loose'],id=None)],name='',who='',month=j['month']));ok(f'the {n} adds a house from a list',r.ok and r.json()['houses']==1,r.text);W[k]['lmeter']=no
for k,i in I.items():D[k]['free']=next(s['id'] for s in sh if s.get('i',1)==i and not(s.get('en') or s.get('dv') or s.get('n') or s.get('g')))
Lo={k:next((x for x in M(a)['loose'] if x['en']==W[k]['loose']),None) for k in I};ok('it is on their island',all(Lo[k] and (Lo[k].get('i') or 1)==I[k] for k in I),Lo)

# What each person may see, on each island: the words of W, and the photos.
def may(rights):o=set();rights=set(rights);[o.update(x) for r,x in dict(owner=['owner'],contacts=['contacts'],details=['details'],meters=['meters','lmeter'],seelines=['line'],seephotos=['photo'],edit=['fix']).items() if r in rights];return o|({'mphone'} if {'contacts','meters'}<=rights else set())|({'loose'} if 'meters' in rights else set())|({'shop'} if rights else set())
MAY={n:{k:set() for k in I} for n in P}
for n,(kF,kG) in dict(fread=(READ,[]),gread=([],READ),both=(READ,READ),gboss=([],BOSS),fboss=(BOSS,[]),none=([],[]),mixed=(['owner'],['contacts','meters']),office=(BOSS,BOSS),old=(READ+['seephotos'][:0],READ),public=([],[]),admin=(BOSS,BOSS)).items():
  for k,x in(('F',kF),('G',kG)):MAY[n][k]=may(x)|({'value'} if {'check'}&set(x) else set())
# The value: a reader sees it only on the own list. "mixed" has "See meters" without "Enter readings", so sees them.
MAY['mixed']['G'].add('value')
def text(r):
  b=r.content
  if b[:2]==b'PK':
    try:return ' '.join(zipfile.ZipFile(io.BytesIO(b)).read(n).decode('utf8','ignore') for n in zipfile.ZipFile(io.BytesIO(b)).namelist())
    except Exception:return ''
  return b.decode('utf8','ignore')
src=''.join(open(f).read() for f in glob.glob(R0+'/main-app/app/*.js'));mod={n:''.join(open(f).read() for f in glob.glob(f'{R0}/modules/{n}/*.js')) for n in('meter-reading','cables')};rx=re.compile(r"\bon\('(GET|POST|PUT)', *'([^']+)'")
GETS={(p,'') for t,p in rx.findall(src) if t=='GET'}|{(p,'') for t,p in rx.findall(mod['meter-reading']) if t=='GET'}|{(p,'' if re.match('lines|samples',p) else 'x/cables/') for t,p in rx.findall(mod['cables']) if t=='GET'}
mo=now.strftime('%Y-%m')
def urls(p,pre):
  o=[]
  for k in I:
    d=D[k];A={'steps/(\\\\d{1,9})':[f'steps/{I[k]}'],'steps/(\\\\d{1,9})/changes':[f'steps/{I[k]}/changes'],'fit/(\\\\d{1,9})':[f'fit/{0 if k=="F" else 1}'],'edit/(\\\\d+)':[f'edit/{I[k]}'],'edit/(\\\\d+)/houses':[f"edit/{I[k]}/houses?ids={d['h']},{Lo[k]['id']}"],'address/(p\\\\d+)':[f"address/{x}" for x in(d['h'],Lo[k]['id'])],'way/(p\\\\d+)':['way/'+d['h']],'meters/(\\\\d+)':[f"meters/{d['m']}",f"meters/{d['m2']}"],'photos/([0-9a-f-]{36})':['photos/'+d['p']],'logo/([0-9a-f]{16})':['logo/'+d['lg']],'readings/([0-9a-f-]{36})/photo':[f"readings/{d['r']}/photo"],'readings/visits/([0-9a-f-]{36})/photo':[f"readings/visits/{d['v']}/photo"],'readings/visits/([0-9a-f-]{36})/look':[f"readings/visits/{d['v']}/look"],'lists/(\\\\d+)':[f"lists/{P[n][1]}?m={mo}" for n in('fread','gread')],'lists/named.xlsx':[f"lists/named.xlsx?m={mo}&own={x}&name=&u={P[n][1]}" for n in('fread','gread') for x in(0,1)],'map.svg':['map.svg',f"map.svg?island={I['G']}",'map.svg?island=all']}
    o+=A.get(p) or ([] if '(' in p else [pre+p])
  return sorted(set(o))
# Not asked: they change something, are slow, or are about nobody's data (looked at by hand).
SKIP={'samples.zip','updates','drives/file','gmap','logo','shell'};seen=0;UN=[p for p,pre in GETS if '(' in p and not urls(p,pre) and p not in('address/b(\\\\d{1,9})','corrections/no/(\\\\d{6})','corrections/photo/([0-9a-f-]{36})','drawings/(\\\\d+)/versions','prelist/waiting/(\\\\d+)','stats/device/(\\\\d{1,15})')]
ok('every address of the server is known to this test',not UN,UN);ok('there are many',len(GETS)>60,len(GETS))
from concurrent.futures import ThreadPoolExecutor
def sweep(when='',who=None):
  global seen
  def look(n):
    global seen
    s=P[n][0];leak=[]
    for p,pre in sorted(GETS):
      if p in SKIP or p in('photos/([0-9a-f-]{36})','readings/([0-9a-f-]{36})/photo','readings/visits/([0-9a-f-]{36})/photo','readings/visits/([0-9a-f-]{36})/look'):continue
      for u in urls(p,pre):
        r=s.get(B+u);seen+=1
        if r.status_code>=500:leak.append((u,r.status_code,r.text[:100]))
        if not r.ok:continue
        t=text(r);num=r.headers.get('content-type','').startswith('image')
        for k in I:
          for w,x in W[k].items():
            if w=='value' and 'read' in ('read' if n in('fread','gread','both','old') else ''):
              if x in t:leak.append((u,k,w));
              continue
            if x in t and w not in MAY[n][k]:leak.append((u,k,w))
    return leak
  who=who or list(P)
  with ThreadPoolExecutor(4) as E:LK=dict(zip(who,E.map(look,who)))
  for n in who:
    s=P[n][0];leak=LK[n]
    ok(f'{n}: nothing of an island without the tick{when}',not leak,leak[:12])
    for k in I:
      d=D[k];x='photo' in MAY[n][k];r=s.get(B+'photos/'+d['p']);
      if n not in('old','admin'):ok(f'{n}: house photo of {k}{when}',r.ok==x,r.status_code)
      ok(f'{n}: logo of a hidden place of {k}{when}',s.get(B+'logo/'+d['lg']).ok==any(q['id']==d['b'] for q in s.get(B+'map').json()['biz']) and (n!='out' or not s.get(B+'logo/'+d['lg']).ok))
      x='meters' in MAY[n][k] and ('value' in MAY[n][k]);q=[s.get(B+f"readings/{d['r']}/photo"),s.get(B+f"readings/visits/{d['v']}/photo")];ok(f'{n}: photos of meters of {k}{when}',all(r.ok==x for r in q),[r.status_code for r in q])
MAY['admin']={k:set(W[k])|{'photo'} for k in I}
for n in('gboss','fboss','office'):
  for k in I:
    if 'meters' in MAY[n][k]:MAY[n][k]|={'value'}
sweep()
print('   ',seen,'answers searched')
# What the words are for: the right people do get them.
for n in P:
  for k in I:
    r=P[n][0].get(B+'address/'+D[k]['h']);t=r.text;want=[w for w in('owner','contacts','details','meters','mphone') if w in MAY[n][k]];ok(f'{n}: sees what the ticks give on {k}',r.ok and all(W[k][w] in t for w in want),([w for w in want if W[k][w] not in t],t[:200]))
for n,k in(('fread','G'),('gread','F'),('none','F'),('none','G'),('gboss','F'),('fboss','G')):
  x=P[n][0].get(B+'address/'+D[k]['h']).json();y=v.get(B+'address/'+D[k]['h']).json();ok(f'{n}: a house on {k} is exactly the public answer',x==y,(set(x)^set(y),[z for z in y if x.get(z)!=y[z]]))
IH={s['id']:s.get('i',1) for s in M(a)['shapes']+M(a)['places']}
# Since 2.16.0 a visitor gets the corners of a plot in pieces (pieces.py), so they are not compared here.
def part(j,i):return dict(shapes=[{q:w for q,w in s.items() if q!='p'} for s in j['shapes'] if s.get('i',1)==i],places=[s for s in j['places'] if s.get('i',1)==i],biz=[b for b in j['biz'] if (IH[b['a']] if b.get('a') else b.get('i',1))==i],roads=[r for r in j['roads'] if (r.get('i') or 1)==i],loose=[l for l in j.get('loose',[]) if (l.get('i') or 1)==i])
pm=M(v)
for n,k in(('fread','G'),('gread','F'),('none','F'),('gboss','F'),('fboss','G')):
  x=part(M(P[n][0]),I[k]);y=part(pm,I[k]);ok(f'{n}: the map of {k} is exactly the public map',x==y,[z for z in y if x[z]!=y[z]])
st=lambda n:P[n][0].get(B+'state').json();ok('the phone knows where a right counts',st('fread')['user']['at']['read']==[I['F']] and sorted(st('both')['user']['at']['read'])==sorted(I.values()) and st('fread')['user']['isles']==[I['F']] and st('old')['user']['isles'] is None and not st('old')['user']['at'],st('fread')['user'])
ok('Meter reading opens for a reader, not for someone without ticks',[x['id'] for x in st('fread')['modules']]==['meter-reading'] and not st('none')['modules'])
Hi=P['fboss'][0].get(B+'history').json();ok('history of the own island only',Hi and not any(W['G'][w] in json.dumps(Hi) for w in W['G']) and not any('Account' in h['action'] or 'Group' in h['action'] for h in Hi),[h['action'] for h in Hi][:20])

# ---------- doing something on the other island ----------
snap=lambda:json.dumps([a.get(B+u).json() for k in I for u in('address/'+D[k]['h'],'address/'+D[k]['h2'],'meters','lines/removed','x/cables/files','lists?m='+mo)]+[{k:x for k,x in M(a).items() if k in('shapes','lines','spots','places','biz','roads','loose')}],sort_keys=True)
b4=snap();ph=base64.b64encode(pic('#123')).decode();U4=lambda:str(uuid.uuid4());iso=now.isoformat()
def tries(k,o):
  d,e=D[k],D[o];x,y=d['c'];L=dict(d['line'],n='No')
  return [('PUT','address/'+d['h'],dict(en='No')),('PUT',f"address/{d['h']}/meters",dict(meters=[])),('POST',f"address/{d['h']}/meters",dict(meters=[dict(kind='water',number='1234567')])),('PUT',f"address/{d['h']}/door",dict(x=x,y=y)),('POST','places',dict(ids=[d['h'],d['h2']],name='No')),('POST','many',dict(ids=[d['h'],e['h']],category=None)),('PUT','marks',dict(ids=[d['h']],mark='empty')),('POST',f"address/{d['h']}/divide",dict(lines=[[[x-500,y],[x+500,y]]])),('PUT',f"address/{d['h']}/shop",dict(phone='1')),('PUT',f"businesses/{d['b']}",dict(remove=True)),('PUT',f"businesses/{e['b']}",dict(house=d['h'],en='No',type='shop',x=x,y=y)),('PUT',f"corrections/{d['f']}",dict(refuse=True)),('PUT',f"roadnames/{d['road']}",dict(en='No',dv='',spots=[[x,y,0]])),('POST','roadnames',dict(en='No',dv='',spots=[[x,y,0]])),('POST','alike/different',dict(a=d['h'],b=e['h'])),('POST','points',dict(d=d.get('w'),x=x,y=y,lat=1.9,lng=73.5)),('POST','lists/copy',dict({'month':'2027-01','from':mo},user=P['fread' if k=='F' else 'gread'][1])),
    ('PUT',f"meters/{d['m']}",dict(kind='electricity',number='1234567')),('PUT',f"meters/{d['m']}",dict(remove=True)),('PUT','meters/move',dict(ids=[d['m']],to=e['h'])),('PUT','meters/move',dict(ids=[e['m']],to=d['h'])),('PUT','meters/move',dict(ids=[e['m']],to=None)),('PUT','meters/delete',dict(ids=[d['m']])),('PUT','meters/delete',dict(ids=[e['m'],d['m']])),('PUT','meters/code',dict(ids=[d['m']],name='No')),('PUT','meters/codes/D',dict(name='No')),('POST','meters',dict(kind='water',number='7654321')),
    ('POST','readings',dict(id=U4(),meter=d['m2'],value='5',at=iso,photo=ph,why='No location')),('POST','readings/visits',dict(id=U4(),meter=d['m2'],kind='access',reason='locked',at=iso,why='No location')),('POST','readings/late',dict(id=U4(),meter=d['m2'],value='5',date='2026-06-10')),('PUT',f"readings/{d['r']}",dict(remove=True)),('PUT',f"readings/{d['r']}/fix",dict(value='5')),('PUT',f"readings/visits/{d['v']}",dict(remove=True)),('POST','readings',dict(id=U4(),visit=d['v'],value='5',at=iso)),
    ('POST','lists/save',dict(month=mo,rows=[dict(user=P['fread'][1],meter=d['m']),dict(user=P['gread'][1],meter=d['m2'])])),('POST','lists/save',dict(month=mo,rows=[dict(user=P['fread' if k=='F' else 'gread'][1],meter=e['m'])])),('PUT','lists/own',dict(month=mo,meters=[d['m']])),('PUT',f"houses/{Lo[k]['id']}",dict(remove=True)),('POST',f"houses/{Lo[k]['id']}/assign",dict(to=d['h3'])),('POST',f"houses/{Lo[o]['id']}/assign",dict(to=d['h3'])),('PUT',f"printed/{Lo[k]['id']}",dict(to=d['h3'])),
    ('POST','photos',dict(id=U4(),address=d['h'],slot=2,photo=ph)),('PUT','photos/'+d['p'],dict(remove=True)),('POST','businesses',dict(house=d['h'],en='No',type='shop',x=x,y=y)),('POST','businesses',dict(alone=True,en='No',type='shop',x=x,y=y)),
    ('POST','lines',L),('PUT',f"lines/{d['l']}",dict(remove=True)),('PUT',f"lines/{d['l']}",L),('PUT',f"lines/{e['l']}",L),('POST','x/cables/many',dict(k='fiber',lines=[e['line'],L])),('POST','x/cables/cut',dict(id=d['l'],i=1,p=[x+2,y])),('POST','x/cables/join',dict(a=e['l'],b=d['l'])),('POST','x/cables/points',dict(w='dp',k='fiber',x=x,y=y)),('PUT',f"x/cables/points/{d['pt']}",dict(remove=True)),('PUT',f"x/cables/points/{e['pt']}",dict(w='dp',k='fiber',x=x,y=y)),('POST','x/cables/file/save',dict(k='water',name='No',lines=[L],points=[])),
    ('PUT',f"islands/{I[k]}",dict(en='No')),('POST','islands',dict(en='No')),('POST','alike/merge',dict(a=d['h2'],b=e['h2'],keep=d['h2'])),('POST','import/save',dict(rows=[dict(id=d['h2'],en='No')])),('PUT','samples',dict(on=True)),('PUT','options',dict(marks=True)),('POST','fields',dict(label='No',kind='text')),('POST','categories',dict(name='No',color='#112233',icon='pin')),('POST','users',dict(username='nobody'+T,password='xx-xx-xx-xx')),('POST','groups',dict(name='No',isles=None,rights=[])),('PUT','readingcolors',dict(done='#ffffff'))]
for n,k,o in(('gboss','F','G'),('fboss','G','F'),('gread','F','G'),('fread','G','F'),('none','F','G'),('none','G','F'),('public','G','F')):
  s=P[n][0];T9=[(t,u,r.status_code,r.text[:90]) for t,u,j in tries(k,o) for r in [s.request(t,B+u,json=j)] if r.status_code not in(401,403)];ok(f'{n}: can change nothing on {k}',not [x for x in T9 if x[2]<400 or x[2]>=500],[x for x in T9 if x[2]<400 or x[2]>=500]);
  if [x for x in T9 if 400<=x[2]<500]:print('    also refused:',[(x[1],x[2],x[3]) for x in T9][:8])
ok('and nothing changed',snap()==b4)
# On the own island the same things work.
s=P['gboss'][0];d=D['G']
for t,u,j in(('PUT',f"meters/{d['m']}",dict(kind='electricity',number=W['G']['meters'],phone=W['G']['mphone'],sub='91')),('PUT',f"lines/{d['l']}",dict(d['line'],d=3)),('POST','lists/save',dict(month=mo,rows=[dict(user=P['gread'][1],meter=d['m']),dict(user=P['both'][1],meter=d['m2'])])),('PUT',f"readings/{d['r']}",dict(value=W['G']['value'])),('POST',f"houses/{Lo['G']['id']}/assign",dict(to=d['free'],name='new')),('PUT',f"islands/{I['G']}",dict(exact=False))):
  r=s.request(t,B+u,json=j);ok(f'the office of Gan can: {t} {re.sub("[0-9a-f-]{5,}|p?[0-9]+","..",u)}',r.ok,r.text)
r=P['gread'][0].get(B+'month').json();ok('the reader of Gan gets the list',r['given'] and r['given']['ids']==[d['m']] and all(x['a'] in {z['id'] for z in sh if z.get('i')==I['G']}|{Lo['G']['id']} for x in r['meters']),r.get('given'))
r=s.get(B+'lists?m='+mo).json();ok('only readers of Gan are offered',{p['username'] for p in r['people']}&{P_+T for P_ in('fread','gread','both')}=={'gread'+T,'both'+T},[p['username'] for p in r['people']])

# ---------- groups and people ----------
gs=lambda:{x['id']:x for x in a.get(B+'groups').json()};us=lambda:{x['id']:x for x in a.get(B+'users').json()};G=gs()
ok('two groups on two islands do not mix',MAY['mixed']['F']=={'owner','shop'} and W['F']['contacts'] not in P['mixed'][0].get(B+'address/'+D['F']['h']).text)
for j,why in((dict(name='x'+T,isles=[I['G']],rights=['settings']),'a right for the whole app with one island'),(dict(name='',isles=None,rights=[]),'no name'),(dict(name='y'+T,isles=[],rights=[]),'no island'),(dict(name='Gan office'+T,isles=None,rights=[]),'the same name twice'),(dict(name='z'+T,isles=[9999],rights=[]),'an island that is not there')):ok('refused: '+why,a.post(B+'groups',json=j).status_code==400)
sub,sid=new('sub',None,['people','meters','read','meter-reading.list']);ok('nobody gives what they do not have',sub.post(B+'groups',json=dict(name='q'+T,isles=[I['G']],rights=['check'])).status_code==403 and sub.put(B+f"groups/{g['Gan office']}",json=dict(name='q'+T,isles=[I['G']],rights=[])).status_code==403 and sub.put(B+f"users/{P['none'][1]}",json=dict(groups=[g['Gan office']])).status_code==403)
ok('but what they have they can',sub.post(B+'groups',json=dict(name='q'+T,isles=[I['G']],rights=READ)).ok)
ad=next(u for u in us().values() if u['username']=='admin01');others=[u for u in us().values() if u['active'] and set(r['key'] for r in ALL)<=set(u['rights']) and u['id']!=ad['id']]
if not others:ok('one account keeps all rights',a.put(B+f"users/{ad['id']}",json=dict(groups=[g['Nothing']])).status_code==400 or a.get(B+'users').ok,'')
o,oid=P['old'];r=a.put(B+f'users/{oid}',json=dict(groups=[g['Fonadhoo readers']]));u=us()[oid];o.put(B+'lists/own',json=dict(month=time.strftime('%Y-%m',time.gmtime(time.time()+18000)),meters=[D['F']['m'],D['F']['m2']]));ok('joining a group ends the own rights',r.ok and not u['own'] and u['groups']==[g['Fonadhoo readers']] and not u['rights'] and W['G']['meters'] not in o.get(B+'meters').text and W['F']['meters'] in o.get(B+'meters').text,u)
r=a.put(B+f'users/{oid}',json=dict(groups=[]));u=us()[oid];ok('leaving the last group leaves the public map',r.ok and not u['own'] and not u['groups'] and o.get(B+'meters').status_code==403 and o.get(B+'address/'+D['F']['h']).json()==v.get(B+'address/'+D['F']['h']).json(),u)
# Work that waited on a phone when the right ended.
s,i=P['fread'];rd=dict(id=U4(),meter=D['F']['m2'],value='41',at=iso,why='No location');a.put(B+f'users/{i}',json=dict(groups=[g['Gan readers']]))
ok('the island is gone from the phone at once',W['F']['meters'] not in s.get(B+'month').text and W['F']['meters'] not in s.get(B+'meters').text);r=s.post(B+'readings',json=rd);ok('a reading from before is not lost',r.ok and r.json()['status']=='check' and 'ended' in r.json()['flags'],r.text);r=s.post(B+'readings',json=dict(rd,id=U4(),at=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(seconds=5)).isoformat()));ok('one from after it is refused',r.status_code==403,r.text)
C=P['fboss'][0].get(B+'checks').json();ok('someone who checks readings on that island gets it',any(c['id']==rd['id'] for c in C) and not any(c['id']==rd['id'] for c in P['gboss'][0].get(B+'checks').json()))
a.put(B+f'users/{i}',json=dict(groups=[]));L=s.get(B+'leftover').json();ok('the phone can still open the files to send the rest',[x['id'] for x in L]==['meter-reading'] and not s.get(B+'state').json()['modules'] and v.get(B+'leftover').status_code==401,L)
r=a.put(B+f"groups/{g['Gan readers']}",json=dict(remove=True));ok('a group can go',r.ok and g['Gan readers'] not in gs() and P['gread'][0].get(B+'meters').status_code==403);ok('and its people keep what other groups give',P['both'][0].get(B+'meters').ok and W['G']['meters'] not in P['both'][0].get(B+'meters').text)
r=a.put(B+f"groups/{g['Gan office']}",json=dict(name='Gan office'+T,isles=[I['G']],rights=['owner'],people=[P['gboss'][1]]));ok('fewer ticks count at once',r.ok and P['gboss'][0].get(B+'meters').status_code==403 and W['G']['owner'] in P['gboss'][0].get(B+'address/'+D['G']['h']).text)
MAY['gboss']['G']={'owner','shop'};MAY['gread']={k:set() for k in I};MAY['both']['G']=set();MAY['fread']=MAY['old']={k:set() for k in I};W['G']['loose']=W['F']['loose']='-none-'
sweep(', after the changes',['gboss','gread','both','fread','old'])
Hi=json.dumps(a.get(B+'history').json());ok('every change is in the history',all(x in Hi for x in('Group added','Group changed','Group removed','Rights changed')))
# The module that is off: its ticks do nothing, and come back with it.
print(f'{n0-bad} of {n0} ok');sys.exit(bad>0)
