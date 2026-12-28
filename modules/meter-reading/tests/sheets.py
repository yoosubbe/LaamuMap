# Three kinds of Excel for screens.cjs, from invented houses on a test map: only names, names with a reader, and the printed list.
import requests,openpyxl,os
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';a=requests.Session();a.headers['X-App']='1';assert a.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).ok
u={x['id']:x for x in a.get(B+'houses').json()['houses']};n={}
for x in u.values():n[(x['en'] or '').lower()]=n.get((x['en'] or '').lower(),0)+1
H=[x['en'] for x in u.values() if x['en'] and n[x['en'].lower()]==1 and x['e']+x['w']][:8]
def out(f,R):
  w=openpyxl.Workbook();[w.active.append(r) for r in R];w.save('/tmp/'+f)
out('names.xlsx',[[h] for h in H[:5]]);out('readers.xlsx',[['House','Reader']]+[[h,'owner01' if i%2 else 'taker01'] for i,h in enumerate(H)])
out('printed.xlsx',[['South Area 9'],['#','Sub','Address','Type','Meter No','Pre Reading Date','Pre Reading']]+[[i+1,'1%010d'%(880000+i),'SAND HOUSE %d (1.PH)'%i,'D','8812%04d'%i,'2026-11-20',100+i] for i in range(4)])
print(H)
