# Names and meters are two calls now. Old tests send both at once.
import requests,re
_p=requests.Session.put
def put(self,url,json=None,**k):
  if json and re.search(r'/address/p\d+$',url) and 'meters' in json:
    j=dict(json);m=j.pop('meters');r=_p(self,url,json=j,**k)
    return _p(self,url+'/meters',json=dict(meters=m),**k) if r.status_code==200 else r
  return _p(self,url,json=json,**k)
requests.Session.put=put
