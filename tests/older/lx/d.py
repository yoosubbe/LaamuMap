import requests
B='http://localhost:8080/api/';s=requests.Session();s.headers['X-App']='1';s.post(B+'login',json=dict(username='admin01',password='admin-pass-1'))
C=s.post(B+'move',json=dict(password='admin-pass-1')).json()['url'].rsplit('/',1)[1]
r=requests.get(f'http://localhost:8080/m/{C}/data',stream=True)
try:print(r.status_code,len(r.raw.read()))
except Exception as e:print(e)
