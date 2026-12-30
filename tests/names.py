# Names to check (2.10.0): the English names that the app wrote from the Dhivehi of a drawing. On a map with the drawing of Gan (setup_fresh.py, mk_users.py, and wait until Gan is there).
# It prints no names: they come from the drawing.
import os,requests,sys,time
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';bad=n0=0
def ok(n,c,x=''):
  global bad,n0;n0+=1;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else x)
def S(u=None,p='own-pass-99'):
  s=requests.Session();s.headers['X-App']='1'
  if u:r=s.post(B+'login',json=dict(username=u,password=p));assert r.ok,r.text
  return s
a=S('admin01','admin-pass-1');v=S()
for name,rights in(('namesyes',['edit','names']),('namesno',['mapsvg'])):
  if a.post(B+'users',json=dict(username=name,password='first-pass-1',rights=rights)).ok:s=S();s.post(B+'login',json=dict(username=name,password='first-pass-1'));s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'))
e=S('namesyes');get=lambda s=e:s.get(B+'names').json();post=lambda i,**k:e.post(B+f'names/{i}',json=k);sh=lambda:{s['id']:s for s in e.get(B+'map').json()['shapes']}
r=get();L=r['open'];c0=len(L);d0=len(r['done']);ok('hundreds of names',c0>500,c0);ok('houses and roads, guessed and by sound',{(x['kind'],x['how']) for x in L}=={(k,h) for k in('house','road') for h in('meaning','sound')});ok('the number for the menu',e.get(B+'names/count').json()['n']==c0)
ok('nobody without the right',S('namesno').get(B+'names').status_code==403 and S('namesno').post(B+f"names/{L[0]['id']}",json=dict(en='x')).status_code==403 and v.get(B+'names').status_code==401 and v.get(B+'names/count').status_code==401)
many=max((x for x in L if x['kind']=='house'),key=lambda x:x['n']);m0=sh();was={i for i,s in m0.items() if s.get('dv')==many['dv'] and s.get('en')==many['en']};ok('one line for several plots',many['n']>1 and len(was)>=many['n'],(many['n'],len(was)))
r=post(many['id'],en='  Test Name One ');ok('corrected on all of them',r.ok and r.json()['n']==many['n'] and r.json()['changed'],r.text);m1=sh();ok('on the map',all(m1[i]['en']=='Test Name One' and m1[i]['dv']==many['dv'] for i in was));ok('nothing else changed',all(m1[i].get('en')==s.get('en') for i,s in m0.items() if i not in was))
g=get();ok('it left the list',len(g['open'])==c0-1 and g['done'][0]['id']==many['id'] and g['done'][0]['was']==many['en'] and g['done'][0]['by']=='namesyes');ok('in the history','English name corrected' in a.get(B+'history').text)
one=next(x for x in g['open'] if x['kind']=='house');r=post(one['id'],en=one['en']);ok('right as it is',r.ok and not r.json()['changed'] and len(get()['open'])==c0-2);ok('no empty name',post(get()['open'][0]['id'],en=' ').status_code==400);ok('no other number',post(999999,en='x').status_code==404)
rd=next(x for x in g['open'] if x['kind']=='road');r=post(rd['id'],en='Test Magu');ok('a road too',r.ok and any(x['en']=='Test Magu' for x in e.get(B+'map').json()['roads']),r.text);ok('a road has its spot',len(rd['spot'])==3)
r=post(many['id'],again=True);ok('back on the list, with its first name',r.ok and many['id'] in [x['id'] for x in get()['open']] and all(sh()[i]['en']==many['en'] for i in was),r.text);post(rd['id'],again=True);post(one['id'],again=True)
x=next(x for x in get()['open'] if x['kind']=='house' and x['n']==1);s=sh()[x['at']];q=e.put(B+'address/'+x['at'],json=dict(en='Written elsewhere',dv=s['dv'],n=s.get('n') or '',h=True));ok('a name changed in the house window leaves the list',q.ok and x['id'] not in [y['id'] for y in get()['open']],q.text);ok('and is not changed from here',post(x['id'],en='Other').status_code==409)
e.put(B+'address/'+x['at'],json=dict(en=x['en'],dv=s['dv'],n=s.get('n') or '',h=True));ok('all as before',len(get()['open'])==c0 and len(get()['done'])==d0,(len(get()['open']),len(get()['done'])));t=v.get(B+'map').text;ok('the public gets nothing of the list','names_to_check' not in t and '"how"' not in t)
print('ALL OK' if not bad else f'{bad} BAD',n0);sys.exit(bad>0)
