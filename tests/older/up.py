import requests,time,sys
s=requests.Session();s.headers['X-App']='1';L='http://localhost:8080/api/';s.post(L+'login',json=dict(username='admin01',password='admin-pass-1'))
for f in sys.argv[1:]:
  print(s.post(L+'update',headers={'X-Password':'admin-pass-1'},data=open(f,'rb').read()).text[:150]);time.sleep(14);print(s.get(L+'state').json().get('version'))
