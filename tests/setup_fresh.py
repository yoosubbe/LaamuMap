# A brand-new map (tools/dev.sh) gets its first account and the public map, so t18.py and n_list.py can run.
import requests
import os;B=os.environ.get('FM_URL','http://localhost:8080')+'/api/';a=requests.Session();a.headers['X-App']='1'
print(a.post(B+'setup',json=dict(username='admin01',password='admin-pass-1')).status_code,a.put(B+'public',json=dict(on=True)).status_code,a.put(B+'options',json=dict(search=False,loc=False)).status_code)
