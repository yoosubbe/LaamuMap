import requests
B='http://localhost:8080/api/';s=requests.Session();s.headers['X-App']='1';s.post(B+'login',json=dict(username='admin01',password='admin-pass-1'))
for p in s.get(B+'map').json()['places']:s.post(B+f"places/{p['id']}/split")
