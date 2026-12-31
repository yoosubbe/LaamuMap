# English names compared with a printed map (2.10.1). After an update from a version before it, on a map with the drawing of Gan. It prints no names. names2023.py save x.json before the update, check x.json after it.
import json,os,requests,sys
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';a=requests.Session();a.headers['X-App']='1';a.post(B+'login',json=dict(username='admin01',password='admin-pass-1'));m=a.get(B+'map').json();S={s['id']:[s.get('en'),s.get('dv'),s['p']] for s in m['shapes']};bad=0
if sys.argv[1]=='save':
  # One name that a person already corrected, and one that a person said is right: both must stay.
  F=json.load(open(os.path.join(os.path.dirname(__file__),'../main-app/app/gan.json')))['fixes']['L'];L=a.get(B+'names').json()['open'];k=lambda x:(x['dv'],x['en']);X=[x for x in L if any((d,e)==k(x) and e!=r for _,d,e,r in F)];a.post(B+f"names/{X[0]['id']}",json=dict(en='Person Name'));a.post(B+f"names/{X[1]['id']}",json=dict(en=X[1]['en']))
  S={s['id']:[s.get('en'),s.get('dv'),s['p']] for s in a.get(B+'map').json()['shapes']};json.dump(dict(S=S,mine=[[X[0]['dv'],'Person Name'],[X[1]['dv'],X[1]['en']]],open=len(L)),open(sys.argv[2],'w'));print('saved',len(S));sys.exit()
def ok(n,c,x=''):
  global bad;bad+=not c;print('ok ' if c else 'BAD',n,'' if c else x)
o=json.load(open(sys.argv[2]));F=json.load(open(os.path.join(os.path.dirname(__file__),'../main-app/app/gan.json')))['fixes'];W={(d,e):r for _,d,e,r in F['L']};O=o['S'];ch={i for i in O if O[i][0]!=S[i][0]}
ok('only English names changed',all(O[i][1:]==S[i][1:] for i in O) and set(O)==set(S));ok('only the listed ones',all(W.get((O[i][1],O[i][0]))==S[i][0] for i in ch),len(ch));ok('many names',len(ch)>80,len(ch));ok('what a person wrote stays',all(any(s[1]==d and s[0]==e for s in S.values()) for d,e in o['mine']))
n=a.get(B+'names').json();D=[x for x in n['done'] if x['by']==F['src']];ok('they are in the list of checked names',len(D)>140,len(D));print('   ',len(ch),'plots changed,',len(D),'names compared,',len(n['open']),'left of',o['open'])
x=next(x for x in D if x['was']!=x['en']);ok('it can be put back',a.post(B+f"names/{x['id']}",json=dict(again=True)).ok and any(s.get('en')==x['was'] and s.get('dv')==x['dv'] for s in a.get(B+'map').json()['shapes']));ok('and again',a.post(B+f"names/{x['id']}",json=dict(en=x['en'])).ok)
print('ALL OK' if not bad else f'{bad} BAD');sys.exit(bad>0)
