cd /home/claude/win; (bash relive.sh; python3 /tmp/up.py /tmp/u120.zip /tmp/u130.zip /tmp/u140.zip /tmp/u150.zip /tmp/u160.zip /tmp/u171.zip /tmp/u180.zip /tmp/u190.zip; python3 t16.py; python3 seed.py; python3 resplit.py) >/dev/null 2>&1
python3 -c "
import requests
s=requests.Session();s.headers['X-App']='1';A='http://localhost:8080/api/';s.post(A+'login',json=dict(username='admin01',password='admin-pass-1'));s.put(A+'options',json=dict(search=False));L=s.get(A+'lists').json()
[s.put(A+'lists/%d'%p['id'],json=dict(month=L['month'])) for p in L['people']]"
python3 n_ui7.py 2>&1 | grep -vE "agent-proxy|google.com|^If a host|^Allowed|^Use the Read|^  File \"/usr|^    |^       "
