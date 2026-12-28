# The same house name on two islands. Only on a throwaway test map: it changes the islands of its houses.
# FM_SQL is a command that runs the SQL given as its last word on that map's database. On a main app before 2.5.0 it adds the column itself.
import requests,sys,subprocess,os,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from make_pdf import make_pdf
B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';a=requests.Session();a.headers['X-App']='1';assert a.post(B+'login',json=dict(username='admin01',password='admin-pass-1')).ok
sql=lambda s:subprocess.run(os.environ['FM_SQL'].split()+[s],capture_output=True,text=True).stdout.strip()
def ok(n,c,x=''):print('ok ' if c else 'BAD',n,'' if c else str(x)[:400])
norm=lambda s:re.sub(r"[\s'’\"().,_/-]+",'',(s or '').lower())
sql('ALTER TABLE addresses ADD COLUMN IF NOT EXISTS location_id int NOT NULL DEFAULT 1; UPDATE addresses SET location_id=1')
mt=a.get(B+'metered').json();m=a.get(B+'map').json();H=[u for u in m['shapes'] if u.get('en') and not u.get('g')];K=[norm(u['en']) for u in H]
F=[u for u in H if u['id'] not in mt and re.match(r'^[A-Za-z ]+$',u['en']) and len(norm(u['en']))>7 and K.count(norm(u['en']))==1 and not sql("SELECT 1 FROM addresses WHERE place_id IS NULL AND lower(name_en)=lower('%s') AND id<>'%s'"%(u['en'],u['id']))]
x,y,z=F[:3];rows=[('91%05d'%i,u['en'].upper()+' (1.PH)','D','77%06d'%i,'01-12-2026','100') for i,u in enumerate((x,y))]
make_pdf('/tmp/isl.pdf','Pre Reading List 12/2026',rows);R=a.post(B+'prelist/read',data=open('/tmp/isl.pdf','rb').read()).json()
chk=lambda:a.post(B+'printed/check',json=dict(lists=[dict(kind='electricity',title='t',rows=R['rows'])])).json()
c=chk();ok('both on one island',c['same']['houses']==2,c)
sql("UPDATE addresses SET location_id=2 WHERE id='%s'"%x['id']);c=chk();ok('PDF: the one on the other island is not used',c['same']['houses']==1 and c['none']['houses']==1 and c['like']['houses']==0,c)
sql("UPDATE addresses SET name_en='%s',location_id=2 WHERE id='%s'"%(y['en'],z['id']));c=chk();ok('PDF: same name on two islands is no question',c['same']['houses']==1 and c['like']['houses']==0,c)
P=dict(name='L',rows=[dict(n=i+1,name=u['en'],no='88%06d'%i,sub='92%05d'%i,kind='electricity',doubt=[]) for i,u in enumerate((x,y))]);r=a.post(B+'prelist/check',json=P);j=r.json();h=j.get('houses',[]);ok('paper list',len(h)==2 and any(o['id'] is None and not o.get('ask') for o in h) and any(o['id']==y['id'] for o in h),j)
import io,zipfile
def sheet(L):
  f=io.BytesIO();W=zipfile.ZipFile(f,'w');W.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
  W.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
  W.writestr('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>')
  W.writestr('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
  W.writestr('xl/worksheets/sheet1.xml','<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+''.join('<row r="%d"><c r="A%d" t="inlineStr"><is><t>%s</t></is></c></row>'%(i+1,i+1,t) for i,t in enumerate(L))+'</sheetData></worksheet>');W.close();return f.getvalue()
r=a.post(B+'lists/preview',data=sheet(['House',x['en'],y['en']]));t=r.text;ok('Excel list',r.ok and y['id'] in t and x['id'] not in t and z['id'] not in t,t)
W=a.get(B+'printed/open');ok('names that wait',W.ok,W.text);ok('houses page',a.get(B+'houses').ok)
r=a.post(B+'printed/save',json=dict(lists=[dict(kind='electricity',title='t',rows=R['rows'])]));ok('saved',r.ok,r.text)
got=sql("SELECT m.address_id,a.location_id FROM meters m JOIN addresses a ON a.id=m.address_id WHERE m.active AND m.meter_number IN ('77000000','77000001') AND m.meter_number LIKE '77%06d' OR m.active AND m.meter_number='77000001' ORDER BY m.meter_number"%0);ok('saved in its own island',y['id']+'|1' in got and x['id'] not in got and z['id'] not in got,(got,x['id'],y['id'],z['id']))
sql("UPDATE addresses SET location_id=2 WHERE id IN (SELECT address_id FROM meters)");c=chk();ok('most meters on island 2: the names there count',c['same']['houses']>=1,c)
