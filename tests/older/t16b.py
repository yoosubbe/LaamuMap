
import re as _re
U0='http://localhost:8080';h0=requests.get(U0+'/').text;bd=_re.search(r'/v/(\w+)/app\.js',h0)[1];r=requests.get(U0+f'/v/{bd}/app.js');ck('versioned file',r.status_code==200 and 'immutable' in r.headers['cache-control'] and 'boot()' in r.text);ck('other version gone',requests.get(U0+'/v/abcdef/app.js').status_code==404 and requests.get(U0+f'/v/{bd}/server.js').status_code==404 and requests.get(U0+f'/v/{bd}/..%2fserver.js').status_code==404)
ck('old start page',"location.reload" in requests.get(U0+'/app.js').text);sw=requests.get(U0+'/sw.js');ck('sw',bd in sw.text and '{{' not in sw.text and sw.headers['cache-control']=='no-store');ck('build header',P.get(B+'state').headers['x-build']==bd and '1.6' not in P.get(B+'state').text+h0)
for f in _re.findall(r"'([\w-]+\.(?:js|css))'",sw.text):ck('in shell '+f,requests.get(U0+f'/v/{bd}/{f}').status_code==200)
ck('loc needed',P.get(B+'state').json()['loc'] is True);opt(loc=False);ck('loc off',P.get(B+'state').json()['loc'] is False);opt(loc=True)
