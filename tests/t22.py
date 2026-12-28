# New things of 2.2.0, after setup_fresh.py, t18.py and fill.py: View is the same for everyone, the colours, and the map file with layers. All data is invented.
import requests,os,re,time,sys,json
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=[];n=0
def S(u=None,p=None):
  s=requests.Session();s.headers['X-App']='1'
  if u:r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
def layers(x):return {m[1]:x[m.start():m.start()+x[m.start():].index('\n</g>\n')] for m in re.finditer(r'<g id="[^"]+" data-name="([^"]+)" inkscape',x)}
a=S('admin01','admin-pass-1');public=S()
M=a.get(B+'map').json();x=next(s for s in M['shapes'] if s['en'] and not s['g']);d=a.get(B+'address/'+x['id']).json();a.put(B+'address/'+x['id'],json=dict(en=x['en'],dv='ރީތިގެ',n=d['n'],h=True,c=d['c']));ok('coast is sent',(M.get('coast') or '').startswith('M'));P=public.get(B+'map')
if P.ok:ok('the public gets the coast',P.json().get('coast')==M['coast'])
r=a.get(B+'map.svg');ok('admin gets the file',r.status_code==200 and 'attachment' in r.headers['Content-Disposition']);L=layers(r.text)
ok('layers in order',list(L)==['Sea and land','Map','Road names','Addresses','Businesses','Meters','Electricity','Fiber','Water','Sewerage'],list(L))
ok('same size as the drawing','viewBox="0 0 10343.82 9466.92"' in r.text);ok('names in both languages','Coral Shade' in L['Addresses'] and 'ރީތިގެ' in L['Addresses'])
ok('meter numbers','88000001' in L['Meters'],L['Meters'][:300]);ok('cables',L['Electricity'].count('<path')==1 and L['Water'].count('<path')==1);ok('a removed line and samples stay out',L['Fiber'].count('<path')==0)
ok('no owner or contact number',not any(x in r.text for x in('Invented Owner','7000009')))
def user(name,rights):
  a.post(B+'users',json=dict(username=name,password='first-pass-1',rights=rights));s=S()
  if not s.post(B+'login',json=dict(username=name,password='first-pass-1')).ok:return S(name,'own-pass-99')
  s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'));return S(name,'own-pass-99')
ok('public refused',public.get(B+'map.svg').status_code==401);ok('editor refused',user('svgno',['edit','map']).get(B+'map.svg').status_code==403)
f=user('svgonly',['mapsvg']).get(B+'map.svg');ok('only the right mapsvg',f.status_code==200,f.text[:200]);L2=layers(f.text);ok('no meters or cables without their rights',not set(L2)&{'Meters','Electricity','Fiber','Water','Sewerage'},list(L2));ok('no meter number anywhere','88000001' not in f.text)
h=a.get(B+'history').text;ok('written in the history','Map file downloaded' in h)
# The downloaded file goes back in: the same plots, no marks as plots, the lines are known again.
u=a.post(B+'mapfile',data=r.content,headers={'X-Name':'back.svg'});ok('upload',u.ok,u.text[:200])
for i in range(120):
  j=a.get(B+'mapfile').json()
  if j['state']!='working':break
  time.sleep(1)
m=j.get('summary') or {};print({k:(len(v) if isinstance(v,(list,dict)) else v) for k,v in m.items()} or j)
ok('every plot is found again',m.get('fresh')==0 and m.get('goneCount',9)<=1 and len(m.get('unsure',[]))==0,(m.get('fresh'),m.get('goneCount'),m.get('unsure')))
print('ALL OK' if not bad else bad,n)
