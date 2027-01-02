import requests
import os;B=os.environ.get('FM_URL','http://localhost:8080')+'/api/'
a=requests.Session();a.headers['X-App']='1';a.post(B+'login',json=dict(username='admin01',password='admin-pass-1'))
for n in('owner01','taker01'):
  a.post(B+'users',json=dict(username=n,password='first-pass-1',rights=['read','meter-reading.view','meter-reading.mylist']));s=requests.Session();s.headers['X-App']='1';s.post(B+'login',json=dict(username=n,password='first-pass-1'));s.post(B+'password',json=dict(old='first-pass-1',password='own-pass-99'))
