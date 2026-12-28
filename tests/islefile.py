# New things of 2.8.0: an island as an SVG file, and the changed file back into the app. After islands.py: it uses the invented drawing on Kahdhoo and gives Maandhoo one.
import requests,os,math,time,json,re
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';bad=[];n=0
def S(u=None,p=None):
  s=requests.Session();s.headers['X-App']='1'
  if u:r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
def no(t,r,code=400,word=''):ok(t,r.status_code==code and word in r.text,(r.status_code,r.text[:200]))
a=S('admin01','admin-pass-1')
def user(name,rights):
  r=a.post(B+'users',json=dict(username=name,password='first-pass-1',rights=rights));s=S()
  if not s.post(B+'login',json=dict(username=name,password='first-pass-1')).ok:return S(name,'own-pass-99')
  s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return S(name,'own-pass-99')
get=lambda:a.get(B+'map').json()
def mine(i,m=None):return {s['id']:s['p'] for s in (m or get())['shapes'] if s.get('i',1)==i}
def names(i):return {u['id']:(u.get('en'),u.get('dv')) for u in get()['shapes'] if u.get('i',1)==i}
def near(P,Q,d=.5):return len(P)==len(Q) and all(math.dist(p,q)<d for p,q in zip(P,Q))
def down(i,s=a):return s.get(B+'map.svg'+(f'?island={i}' if i else ''))
def up(i,svg,word=None,s=a):
  r=s.post(B+f'drawings?island={i}',data=svg.encode(),headers={'X-Name':'changed.svg'})
  if not r.ok:return r
  for _ in range(300):
    j=a.get(B+'drawings').json()
    if j['state']!='working':break
    time.sleep(.3)
  return j
def save(j,**o):r=a.post(B+'drawings/add',json=dict(id=j['id'],**o));ok('saved',r.ok,r.text);return r.json() if r.ok else {}
# The layer Map of a file: its text before, inside and after.
def parts(t):
  i=t.index('data-name="Map"');i=t.index('>',i)+1;d=0
  for m in re.finditer(r'<g\b[^>]*?(/?)>|</g>',t[i:]):
    if m[0]=='</g>':
      if d==0:return t[:i],t[i:i+m.start()],t[i+m.start():]
      d-=1
    elif not m[1]:d+=1
K,M9=2,3;before=mine(K);nm=names(K);fon=mine(1)

# ---------- who may do it ----------
for t,s in(('nobody',S()),('without the right',user('fileno',['names','map'])) ):no('download: '+t,down(K,s),401 if t=='nobody' else 403);no('all: '+t,down('all',s),401 if t=='nobody' else 403)
u=user('filesee',['mapsvg']);ok('download with the right',down(K,u).ok);no('but no upload',up(K,'<svg></svg>',s=u),403);no('no such island',down(99),404)

# ---------- the file ----------
r=down(K);svg=r.text;ok('Kahdhoo',r.ok and 'Kahdhoo map' in r.headers['Content-Disposition'],r.headers);A,X,Z=parts(svg);ok('layers',all(f'data-name="{w}"' in svg for w in('Map','Addresses','Credits','Businesses')),re.findall('inkscape:label="([^"]*)"',svg));ok('credit','OpenStreetMap' in svg and 'Copernicus Sentinel' in svg);ok('no other island','Testhouse' in svg and 'F Testhouse' not in svg)
r=down('all');ok('all of them',r.ok and 'All islands' in r.headers['Content-Disposition']);al=r.text;ok('all have their houses','Testhouse' in al)
j=up(K,al);ok('all islands does not go back',j['state']=='error' and 'only to look at' in j['error'],j);j=up(M9,svg);ok('the file of another island',j['state']=='error' and 'Kahdhoo' in j['error'],j)
r=a.post(B+'mapfile',data=svg.encode(),headers={'X-Name':'x.svg'})
if r.ok:
  for _ in range(200):
    j=a.get(B+'mapfile').json()
    if j['state']!='working':break
    time.sleep(.3)
  ok('nor as the map of Fonadhoo',j['state']=='error' and 'Kahdhoo' in j['error'],j)
else:ok('nor as the map of Fonadhoo','Kahdhoo' in r.text,r.text)

# ---------- unchanged ----------
j=up(K,svg);s=j['summary'];ok('the same file: nothing changes',s.get('again') and (s['changed'],s['fresh'],s['gone'])==(0,0,0) and s['same']==len(before),(s,len(before)));save(j);ok('every plot is where it was',mine(K)==before,[(k,before[k],v) for k,v in mine(K).items() if v!=before.get(k)][:2]);ok('every name',names(K)==nm)

# ---------- changed: one plot larger, one gone, two new ----------
svg=down(K).text;A,X,Z=parts(svg);LAST='M 792 692 L 852 692 L 852 772 L 792 772 Z';ok('the lines are readable',X.count('M 60 60 L 120 60 L 120 140 L 60 140 Z')==1 and X.count(LAST)==1,X[:300]);tr=re.search(r'transform="[^"]*"',X)[0];Q=[float(v) for v in re.findall(r'-?[\d.]+(?:e-?\d+)?',tr)]
def word(x,y,t):return f'<text transform="translate({Q[0]*x+Q[2]*y+Q[4]:.2f} {Q[1]*x+Q[3]*y+Q[5]:.2f}) rotate({math.degrees(math.atan2(Q[1],Q[0])):.2f})" font-size="6" font-family="Arial">{t}</text>'
own=lambda P:min(before,key=lambda k:sum(math.dist(p,q) for p in before[k] for q in P))
T=lambda x,y:'M'+' '.join(f'{v}' for v in(x,y,'L',x+60,y,'L',x+60,y+80,'L',x,y+80,'Z')).replace(' L','L')
new=f'<path d="{T(60,800)}" {tr} fill="none" stroke="#231f20" stroke-width="1"/><path d="{T(140,800)}" {tr} fill="none" stroke="#231f20" stroke-width="1"/>'+word(70,845,'New isle house')
X2=X.replace('M 60 60 L 120 60 L 120 140 L 60 140 Z','M 40 60 L 120 60 L 120 140 L 40 140 Z').replace(LAST,'')+new
gone9=max((u for u in nm if (nm[u][0] or '').startswith('Testhouse')),key=lambda u:int(re.sub(r'\D','',nm[u][0]) or 0))
j=up(K,A+X2+Z);s=j['summary'];ok('it counts the changes',(s['changed'],s['fresh'],s['gone'])==(1,2,1),s);ok('says which name goes',s['goneNames']==[nm[gone9][0]],(s['goneNames'],nm[gone9]));ok('nothing is saved yet',mine(K)==before)
def left():return {t:a.get(B+t).text for t in('businesses',)}
save(j);now=mine(K);same=[k for k in before if k in now and now[k]==before[k]];ch=[k for k in before if k in now and now[k]!=before[k]];ok('only one plot is different',len(ch)==1 and nm[ch[0]][0]=='Testhouse 1',[nm[k] for k in ch]);ok('all others are untouched',len(same)==len(before)-2,len(same));ok('the last one left the map',gone9 not in now)
fr=[k for k in now if k not in before];ok('two new plots',len(fr)==2,fr);nn=names(K);ok('the new one has its name',sorted(str(nn[k][0]) for k in fr)==['New isle house','None'],[nn[k] for k in fr]);ok('Fonadhoo is the same',mine(1)==fon);ok('names are the same',all(nn[k]==nm[k] for k in before if k in nn))
def area(P):return abs(sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(P,P[1:]+P[:1])))/2
f9=area(now[ch[0]])/area(before[ch[0]]);ok('a third wider now',1.31<f9<1.36,f9)
t=a.get(B+'history').text;ok('in the history','Drawing changed with a file' in t and 'Map file downloaded' in t)
# The name of the one that left is not lost: it is listed or comes back with the older drawing.
d=next(i for i in a.get(B+'islands').json()['islands'] if i['id']==K)['drawings'][0]['id'];V=a.get(B+f'drawings/{d}/versions').json();ok('older versions',len(V)>=2 and V[0]['plots']==len(before),V);no('older ones: not without the right',S().get(B+f'drawings/{d}/versions'),401)
# The drawing moves while someone works on the file: the file still fits.
svg=down(K).text;at3=mine(K);r=a.get(B+f'points?d={d}').json();P9=(r if isinstance(r,list) else r.get('points',[]));nudged=False
if P9:
  q=next(iter(P9));r=a.put(B+f"points/{q['id']}",json=dict(remove=True));nudged=r.ok and mine(K)!=at3
j=up(K,svg);s=j['summary'];ok('after it moved'+('' if nudged else ' (did not)'),(s['changed'],s['fresh'],s['gone'])==(0,0,0),s);at4=mine(K);save(j);ok('it stays in the new place',mine(K)==at4)
V=a.get(B+f'drawings/{d}/versions').json();v=[x for x in V if x['plots']==len(before)][0];r=a.post(B+f"drawings/{d}/versions/{v['id']}/use");ok('put back',r.ok,r.text);b2=mine(K);ok('the first plots are back',set(b2)==set(before) and names(K)==nm,(len(b2),len(before)))
no('an unknown one',a.post(B+f'drawings/{d}/versions/99999/use'),404)
# Two people: a file that was read already is used once.
no('used once',a.post(B+'drawings/add',json=dict(id=j['id'])),409)

# ---------- a split block ----------
big=next(k for k in b2 if names(K)[k][0]=='Testhouse 20');P=b2[big];mid=lambda p,q,f=.5:[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];r=a.post(B+f'address/{big}/divide',json=dict(lines=[[*mid(P[0],P[1]),*mid(P[-2],P[-1])]],parts=[dict(en='Testhouse 20'),dict(en='File part')]))
if ok('split',r.ok,r.text) or r.ok:
  sp=mine(K);svg=down(K).text;j=up(K,svg);s=j['summary'];ok('a split block is no change',(s['changed'],s['fresh'],s['gone'])==(0,0,0),s);save(j);x=mine(K);ok('both parts stay',set(x)==set(sp) and all(near(x[k],sp[k]) for k in sp),(len(x),len(sp)))
  A,X,Z=parts(svg);j=up(K,A+X.replace(LAST,'')+Z);s=j['summary'];ok('another plot goes, the parts stay',(s['changed'],s['fresh'],s['gone'])==(0,0,1),s);save(j);x=mine(K);ok('the parts are there',set(sp)-set(x)=={gone9},set(sp)-set(x));V=a.get(B+f'drawings/{d}/versions').json()
  r=a.post(B+f"drawings/{d}/versions/{V[0]['id']}/use");ok('back again',r.ok and set(mine(K))==set(sp),r.text);r=a.post(B+f'address/{big}/undivide',json={});ok('joined',r.ok,r.text);old=[v for v in a.get(B+f'drawings/{d}/versions').json()];r=a.post(B+f"drawings/{d}/versions/{old[0]['id']}/use");ok('an older one with another split is refused',r.status_code==409 and 'split' in r.text,(r.status_code,r.text))

# ---------- names from the file ----------
svg=down(K).text;A,X,Z=parts(svg);w=word(70,90,'Renamed house');h1=next(k for k,v in names(K).items() if v[0]=='Testhouse 1')
j=up(K,A+X+w+Z);save(j);ok('names stay as they are',names(K)[h1][0]=='Testhouse 1');j=up(K,A+X+w+Z);save(j,names=True);ok('or come from the file',names(K)[h1][0]=='Renamed house',names(K)[h1]);a.put(B+f'address/{h1}',json=dict(en='Testhouse 1',dv=nm[h1][1] or ''))

# ---------- an island without a drawing ----------
r=down(M9);t=r.text;ok('Maandhoo without a drawing',r.ok and 'Maandhoo map' in r.headers['Content-Disposition']);A,X,Z=parts(t);w,h=[float(v) for v in re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"',t).groups()]
R=lambda x,y,e:f'<rect x="{x}" y="{y}" width="60" height="50" fill="none" stroke="#231f20" stroke-width="1"/><text x="{x+5}" y="{y+25}" font-size="6" font-family="Arial">{e}</text>'
j=up(M9,A+''.join(R(w/2+i*60,h/2,f'Maan house {i+1}') for i in range(5))+Z);s=j['summary'];ok('read, with its place',j['state']=='ready' and s['placed'] and s['plots']==5 and s['named']==5,j);save(j,name='Maandhoo');x=mine(M9);ok('five plots',len(x)==5,len(x));m=get()['place'];c=[sum(p[k] for P in x.values() for p in P)/sum(len(P) for P in x.values()) for k in(0,1)];X9,Y9=m['a']*c[0]-m['b']*c[1]+m['tx'],m['b']*c[0]+m['a']*c[1]+m['ty'];lng=X9/256*360-180;lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*Y9/256))));ok('on Maandhoo',1.868<lat<1.89 and 73.518<lng<73.54,(lat,lng))
svg=down(M9).text;j=up(M9,svg);s=j['summary'];ok('and round again',s.get('again') and (s['changed'],s['fresh'],s['gone'])==(0,0,0),s);a.post(B+'drawings/discard');dm=next(i for i in a.get(B+'islands').json()['islands'] if i['id']==M9)['drawings'][0]['id'];r=a.put(B+f'drawings/{dm}',json=dict(remove=True));ok('removed again',r.ok,r.text)
ok('Fonadhoo is still the same',mine(1)==fon)
print('ALL OK' if not bad else 'WRONG: '+', '.join(bad),n,'checks')
