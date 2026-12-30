# same.py save before.json   on the old version,   same.py check before.json   after the update. Everything a person could see must still be there.
import requests,sys,json,os,hashlib,time
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/'
def S(u,p):
  s=requests.Session();s.headers['X-App']='1';r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text;return s
WHO=[('admin01','admin-pass-1')]+[(n,'own-pass-99') for n in ('owner01','taker01','adder01','plain01','import01')]
o={}
def get(s,n,p):
  r=s.get(B+p)
  if r.status_code==429:time.sleep(61);r=s.get(B+p) # so many questions in one minute are only allowed to people who are signed in
  o[n+' '+p]=dict(code=r.status_code,body=r.json() if 'json' in r.headers.get('content-type','') else hashlib.sha256(r.content).hexdigest() if 'xlsx' not in p else 'xlsx')
for n,p in WHO+[('public',None)]:
  s=S(n,p) if p else requests.Session();s.headers['X-App']='1';get(s,n,'map');m=o[n+' map']['body']
  for x in ('state','users','fields','history','options','houses','month','checks','lists','corrections','photos','lines/removed','points','mapversions','metered','readings.xlsx','settings','logo'):get(s,n,x)
  ids=[x['id'] for x in m['shapes']+m['places']+m.get('loose',[])]
  for i in ids if n in('admin01','public') else ids[::15]:get(s,n,'address/'+i)
  if n=='admin01':
    for k in [k for k in list(o) if k.startswith('admin01 address/')]:
      for f in o[k]['body'].get('photos',[]):get(s,n,'photos/'+f['id'])
      for t in o[k]['body'].get('meters',[]):
        get(s,n,'meters/%d'%t['id'])
        for r in t['h'] or []:
          if r['photo']:get(s,n,'readings/%s/photo'%r['id'])
if sys.argv[1]=='save':json.dump(o,open(sys.argv[2],'w'));print('saved',len(o));sys.exit()
b=json.load(open(sys.argv[2]));bad=0
def less(x,y,at):
  # Everything from before must be there. More is allowed in objects.
  # Since 2.1.0 the contact number of a house stands on its meters, or beside the name when it has none.
  if isinstance(x,dict) and isinstance(y,dict) and 'details' in x and 'details' in y and at.endswith('.body'):
    new={d['id']:d for d in y['details']};L=[]
    for d in x['details']:
      # Since 2.2.0 the box "Status" is the mark of the house.
      if d['label']=='Status' and d['id'] not in new:
        if d['value'] and {'Occupied':'live','Empty':'empty','Under construction':'build'}.get(d['value'])!=y.get('st'):L.append(at+'.details Status lost')
        continue
      if d['id'] in new:L+=less(d,new[d['id']],at+'.details')
      elif d['label']=='Contact number':
        if d['value'] and not(y.get('contact')==d['value'] or y.get('meters') and all(m.get('phone') for m in y['meters'])):L.append(at+' contact number lost')
      else:L.append(at+'.details '+d['label']+' missing')
    return L+less({k:v for k,v in x.items() if k!='details'},{k:v for k,v in y.items() if k!='details'},at)
  if isinstance(x,dict) and isinstance(y,dict):return [q for k in x for q in (less(x[k],y[k],at+'.'+k) if k in y else [at+'.'+k+' missing'])]
  if isinstance(x,list) and isinstance(y,list):
    if at.endswith('rights'):return [] if set(x)<=set(y) else [at+' rights lost']
    if len(x)!=len(y):return ['%s %d -> %d'%(at,len(x),len(y))]
    return [q for i,(u,v) in enumerate(zip(x,y)) for q in less(u,v,at+'[%d]'%i)]
  return [] if x==y else ['%s: %s -> %s'%(at,str(x)[:60],str(y)[:60])]
for k in b:
  L=less(b[k],o.get(k,{}),k)
  if L:bad+=1;print(*L[:4],sep='\n')
print('compared',len(b),'different',bad)
