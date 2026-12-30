# 2.10.0: the new drawing of Gan in place of the three older ones. All data is invented.
#   newgan.py prepare   on a map of 2.9.0 with its own gan.json, after setup_fresh.py: puts houses, meters, a door, a business, a joined place, a divided block, a line and points on Gan
#   newgan.py check     on the same map after the update
# The files of Gan are not public: the test takes the plots from main-app/app/gan.json (tools/gan.mjs) and prints only numbers.
import requests,os,sys,json,math,re
H=os.environ.get('FM_URL','http://localhost:8080');B=H+'/api/';F=os.environ.get('FM_STATE','/tmp/newgan.json');bad=[];n=0
G=json.load(open(os.path.join(os.path.dirname(__file__),'../main-app/app/gan.json')))
def S(u=None,p='admin-pass-1'):
  s=requests.Session();s.headers['X-App']='1'
  if u:r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,str(x)[:300])
a=S('admin01');pub=S();get=lambda s=a:s.get(B+'map').json();mid=lambda P:[sum(p[k] for p in P)/len(P) for k in (0,1)]
def inside(P,x,y):
  o=False;j=len(P)-1
  for i in range(len(P)):
    if (P[i][1]>y)!=(P[j][1]>y) and x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0]:o=not o
    j=i
  return o
def away(P,x,y):
  if inside(P,x,y):return 0
  d=1e9
  for i in range(len(P)):
    (x0,y0),(x1,y1)=P[i-1],P[i];l=(x1-x0)**2+(y1-y0)**2;t=max(0,min(1,((x-x0)*(x1-x0)+(y-y0)*(y1-y0))/(l or 1)));d=min(d,math.hypot(x-x0-t*(x1-x0),y-y0-t*(y1-y0)))
  return d
def go(r,t):ok(t,r.ok,r.text);return r.json() if r.ok else {}
if sys.argv[1]=='prepare':
  M=get()
  if not M.get('place'):
    k=.449/(2*math.pi*6378137*math.cos(math.radians(1.8335))/256);A,D=k*math.cos(-.83),k*math.sin(-.83);s=math.sin(math.radians(1.8335));X,Y=(73.5215+180)/360*256,(.5-math.log((1+s)/(1-s))/(4*math.pi))*256
    go(a.put(B+'place',json=dict(place=dict(a=A,b=D,tx=X-A*4500+D*4900,ty=Y-D*4500-A*4900),how='gps')),'place')
  M=get();W={d['name']:d['id'] for i in a.get(B+'islands').json()['islands'] if i['id']==4 for d in i['drawings']};ok('three drawings',len(W)==3,W);names=[w['name'] for w in G['wards']]
  P={};ids={}
  for w,nm in enumerate(names):
    L=sorted((s for s in M['shapes'] if s.get('w')==W[nm]),key=lambda s:s['id']);ok(nm,len(L)==G['wards'][w]['n'],len(L))
    for i,s in enumerate(L):P[w,i]=s
  kind={};
  for new,w,o,k,ov,sure in G['pairs']:kind.setdefault((k,sure),[]).append((w,o,new))
  J={(w,o):new for new,w,o,k,ov,sure in G['pairs']};once=lambda L:[x for x in L if sum(1 for q in G['pairs'] if q[1]==x[0] and q[2]==x[1])==1 and sum(1 for q in G['pairs'] if q[0]==x[2])==1]
  same=[x for x in once(kind['same',1]) if P[x[0],x[1]].get('en')];pick=[same[i*len(same)//40] for i in range(40)]
  joined=[x for x in kind['joined',0]];by={}
  for x in joined:by.setdefault(x[2],[]).append(x)
  two=next(L for L in by.values() if len(L)>1 and len([q for q in G['pairs'] if q[0]==L[0][2]])==len(L));sp=[x for x in kind['split',0]];gone=[(w,i) for w,i in P if (w,i) not in J]
  T=dict(met=[],);no=70001
  def meter(id,tag):
    global no
    r=a.post(B+f'address/{id}/meters',json=dict(meters=[dict(kind='electricity',label=tag,number=str(no))]));no+=1;go(r,'meter '+tag);T['met'].append([id,str(no-1),tag])
  for x in pick[:12]:meter(P[x[0],x[1]]['id'],'same')
  for x in two[:2]:meter(P[x[0],x[1]]['id'],'joined')
  meter(P[sp[0][0],sp[0][1]]['id'],'split')
  for q in gone[:3]:meter(P[q]['id'],'gone')
  T['same']=[[P[x[0],x[1]]['id'],x[2]] for x in pick]
  h=P[pick[13][0],pick[13][1]];c=mid(h['p']);T['biz']=[h['id'],go(a.post(B+'businesses',json=dict(house=h['id'],en='Gan test shop',type='shop',public=True,x=c[0],y=c[1])),'business').get('id')]
  h=P[pick[14][0],pick[14][1]];c=h['p'][0];go(a.post(B+'corrections',json=dict(kind='door',address=h['id'],x=c[0],y=c[1])),'door');T['door']=h['id']
  h=P[pick[15][0],pick[15][1]];go(a.put(B+f"address/{h['id']}",json=dict(en='Written by hand',dv='')),'name');T['name']=h['id']
  h=P[pick[16][0],pick[16][1]];go(a.put(B+'marks',json=dict(ids=[h['id']],mark='build')),'mark');T['mark']=h['id']
  # Two neighbours become one place.
  near=None
  for x in pick[17:]:
    p=P[x[0],x[1]]
    for y in same:
      q=P[y[0],y[1]]
      if q is not p and y[0]==x[0] and min(away(q['p'],*v) for v in p['p'])<1:near=(p,q);break
    if near:break
  T['place']=go(a.post(B+'places',json=dict(ids=[near[0]['id'],near[1]['id']],en='Gan test school')),'joined place').get('id');T['two']=[near[0]['id'],near[1]['id']]
  used={i for i,*_ in T['met']}|set(T['two'])|{T['biz'][0],T['door'],T['name'],T['mark']}
  def across(p):  # from the middle of the longest side straight through
    i=max(range(len(p)),key=lambda i:math.dist(p[i-1],p[i]));(ax,ay),(bx,by_)=p[i-1],p[i];m=[(ax+bx)/2,(ay+by_)/2];l=math.dist(p[i-1],p[i]);nx,ny=(ay-by_)/l,(bx-ax)/l;best=None
    for j in range(len(p)):
      if j==i:continue
      (cx,cy),(dx,dy)=p[j-1],p[j];q=nx*(dy-cy)-ny*(dx-cx)
      if abs(q)<1e-9:continue
      r=((cx-m[0])*(dy-cy)-(cy-m[1])*(dx-cx))/q;t=((cx-m[0])*ny-(cy-m[1])*nx)/q
      if 0<=t<=1 and abs(r)>1 and (best is None or abs(r)<abs(best)):best=r
    return best and [*m,m[0]+nx*best,m[1]+ny*best]
  for x in same[::-1]:
    p=P[x[0],x[1]];e=across(p['p']) if p['id'] not in used else None
    if e:
      r=a.post(B+f"address/{p['id']}/divide",json=dict(lines=[e],parts=[dict(en='Part one'),dict(en='Part two')]))
      if r.ok:T['cut']=[p['id'],r.json()['ids'][1],x[2]];break
  ok('divided','cut' in T,r.text)
  p,q=P[pick[2][0],pick[2][1]],P[pick[3][0],pick[3][1]];l=[mid(p['p']),p['p'][0],q['p'][0],mid(q['p'])];go(a.post(B+'lines',json=dict(k='electricity',p=l)),'line');T['line']=[p['id'],q['id'],len(get().get('lines',[]))]
  g=pick[30];p=P[g[0],g[1]];go(a.post(B+'roadnames',json=dict(en='Gan test road',spots=[[*p['p'][0],0]])),'road');T['road']=p['id']
  go(a.post(B+'corrections',json=dict(kind='road',x=p['p'][0][0],y=p['p'][0][1],why='Road work')),'closed')
  T['all']=sorted(s['id'] for s in P.values());T['names']={s['id']:[s.get('en'),s.get('dv')] for s in P.values()};T['old']=[*W.values()]
  f=go(a.post(B+'mapfiles',json=dict(island=4)),'x') if False else {};json.dump(T,open(F,'w'))
else:
  T=json.load(open(F));M=get();Q=[s for s in M['shapes'] if s.get('i')==4];by={s['id']:s for s in Q};D=[d for i in a.get(B+'islands').json()['islands'] if i['id']==4 for d in i['drawings']];ok('one drawing',len(D)==1 and D[0]['name']=='Gan',D);ok('all plots',len(Q)==len(G['r']['plots'])+1,len(Q))
  L=a.get(B+'gan/check').json();why={c['id']:c for c in L};loose={x['id'] for x in M.get('loose',[])}
  # Where every plot of the drawing is now.
  O=[*by.values()];k=None
  def home(new):  # the house on a plot of the drawing: the one whose middle is closest, from two plots that are known
    return spot[new]
  A,C=T['same'][0],T['same'][-1];(x1,y1),(x2,y2)=(mid(G['r']['plots'][z[1]]['points']) for z in (A,C));(u1,v1),(u2,v2)=(mid(by[z[0]]['p']) for z in (A,C));dx,dy,du,dv=x2-x1,y2-y1,u2-u1,v2-v1;d2=dx*dx+dy*dy;aa,bb=(du*dx+dv*dy)/d2,(dv*dx-du*dy)/d2;at=lambda x,y:(u1+aa*(x-x1)-bb*(y-y1),v1+bb*(x-x1)+aa*(y-y1))
  far=[math.dist(at(*mid(G['r']['plots'][z[1]]['points'])),mid(by[z[0]]['p'])) for z in T['same'] if z[0] in by];ok('every sure house is on its own plot',len(far)>=40 and max(far)<.5,(len(far),max(far)))
  for id,no,tag in T['met']:
    h=a.get(B+f'address/{id}');m=[x for x in h.json().get('meters',[]) if x.get('number')==no] if h.ok else [];ok(f"meter {no} ({tag}) is on its house",len(m)==1,h.text[-150:]);ok(f'{tag}: on the map or on the list',id in by or id in loose and why.get(id,{}).get('why')=='none',(id in by,id in loose,why.get(id)))
    if tag in('split','joined'):ok(tag+' is on the list',id in why,id)
  gid=[i for i,_,t in T['met'] if t=='joined'];ok('joined: one has the plot, the other is on the list',sum(i in by for i in gid)==1,[i in by for i in gid])
  b=next((b for b in M['biz'] if b['id']==T['biz'][1]),None);ok('the business is in its house',b and b['a']==T['biz'][0] and inside(by[b['a']]['p'],b['x'],b['y']),b)
  d=by[T['door']];ok('the door is at its house',d.get('d') and away(d['p'],*d['d'])<8,d.get('d') and away(d['p'],*d['d']));ok('a name by hand stays',by[T['name']]['en']=='Written by hand',by[T['name']].get('en'));ok('the mark stays',by[T['mark']].get('st')=='build')
  p=next((p for p in M['places'] if p['id']==T['place']),None);ok('the joined place stays',p and p['en']=='Gan test school' and all(by[i].get('g')==T['place'] for i in T['two']),p)
  c=T['cut'];w=[at(*q) for q in G['r']['plots'][c[2]]['points']];ok('the divided block is divided again',all(i in by and max(away(w,*q) for q in by[i]['p'])<2 for i in c[:2]) and by[c[1]]['en']=='Part two',[i in by for i in c[:2]])
  l=[x for x in M['lines'] if x['k']=='electricity'];z=[x for x in l if len(x['p'])==4 and inside(by[T['line'][0]]['p'],*x['p'][0]) and inside(by[T['line'][1]]['p'],*x['p'][3])];ok('the cable still goes from house to house',len(z)==1 and len(l)>=1,[x['p'] for x in l][:2])
  r=[x for x in M['roads'] if x.get('en')=='Gan test road'];ok('the own road name is there, close to its house',len(r)==1 and away(by[T['road']]['p'],*r[0]['s'][0][:2])<12,r);ok('roads of the drawing',sum(x.get('i')==4 for x in M['roads'])>=180,len(M['roads']));ok('the closed road moved along',any(away(by[T['road']]['p'],c['x'],c['y'])<12 for c in M['closed']),M['closed'])
  lost=[i for i in T['all'] if a.get(B+f'address/{i}').status_code!=200 and any(T['names'][i])] if len(sys.argv)>2 else [];ok('no named house is lost',not lost,len(lost))
  # Extra details: off, then only for people with the right "Settings".
  a.put(B+'options',json=dict(details=False));m=S('mapper01','own-pass-99') if a.post(B+'users',json=dict(username='mapper01',password='first-pass-1',rights=['map','edit','editmap'])).ok and False else None
  ok('details are off',a.get(B+'options').json().get('details') is False and 'extra' not in get());r=a.put(B+'options',json=dict(details=True));E=get().get('extra',[]);ok('details on',len(E)==len(G['details']),len(E))
  k={x[0] for x in E};ok('four kinds',k=={'block','dot','plot','measure'},k);bx=[min(p[0] for s in Q for p in s['p']),max(p[0] for s in Q for p in s['p'])];ok('they lie on the drawing',sum(bx[0]-50<x[2]<bx[1]+50 for x in E)>len(E)*.98)
  a.put(B+'islands/4',json=dict(shown=True));a.put(B+'public',json=dict(on=True));a.post(B+'users',json=dict(username='gan.map',password='first-pass-1',rights=['map','edit','editmap']));s=S()
  if s.post(B+'login',json=dict(username='gan.map',password='first-pass-1')).ok:s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'))
  s=S('gan.map','own-pass-99');ok('not for someone without the right','extra' not in get(s) and 'details' not in s.get(B+'options').json() and s.put(B+'options',json=dict(details=True)).status_code==403);v=pub.get(B+'map');ok('not for the public',v.ok and '"extra"' not in v.text and len(v.json()['shapes'])>3000,v.text[:100]);ok('no word on the public map that must not be there','council' not in v.text.lower() and not re.search(r'\bmeter',v.text,re.I));a.put(B+'options',json=dict(details=False));a.put(B+'islands/4',json=dict(shown=False))
  # The list, and the older drawings.
  ok('the list has reasons',all(c['why'] in('none','split','joined','shape','name') for c in L),L[:1]);ok('fine takes a line away',not L or a.post(B+'gan/check',json=dict(id=L[0]['id'])).ok and len(a.get(B+'gan/check').json())==len(L)-1)
  V=a.get(B+f"drawings/{D[0]['id']}/versions").json();ok('the older drawings are kept',len(V)==1 and V[0]['plots']>1900,V)
  if '--back' in sys.argv:
    r=a.post(B+f"drawings/{D[0]['id']}/versions/{V[0]['id']}/use");ok('put back',r.ok,r.text);q=[s for s in get()['shapes'] if s.get('i')==4];ok('the old plots are there',len(q)==V[0]['plots'],len(q));V=a.get(B+f"drawings/{D[0]['id']}/versions").json();ok('and the new one again',a.post(B+f"drawings/{D[0]['id']}/versions/{V[0]['id']}/use").ok);q=get();ok('all as before',sorted((s['id'],str(s['p'])) for s in q['shapes'])==sorted((s['id'],str(s['p'])) for s in M['shapes']))
  print('to look at:',{k:sum(c['why']==k for c in L) for k in ('none','split','joined','shape','name')},'without a place:',len(loose))
print('ALL OK' if not bad else f'{len(bad)} WRONG',n)
