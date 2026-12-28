# A trial: finds the coast from the drawing, for the wish 'colours that look like a map'. Needs opencv and svgpathtools. Reads /tmp/m.json (the answer of /api/map), writes /tmp/land.json.
import json,re,cv2,numpy as np,math
m=json.load(open('/tmp/m.json'));K=.5;X0,Y0=300,3900;W,H=int(9900*K),int(2600*K)
wall=np.zeros((H,W),np.uint8);T=lambda P:np.round((np.array(P,float)-[X0,Y0])*K*16).astype(np.int32)
for s in m['shapes']:cv2.fillPoly(wall,[T(s['p'])],255,shift=4)
from svgpathtools import parse_path
def subs(d):
  for q in re.split(r'(?=M)',d):
    q=q.strip()
    if q:
      p=parse_path(q);P=[]
      for g in p:
        n=1 if type(g).__name__=='Line' else 8
        P+=[(g.point(i/n).real,g.point(i/n).imag) for i in range(n)]
      if len(p):P.append((p[-1].end.real,p[-1].end.imag))
      if P:yield P
for l in m['background']['lines']:
  for P in subs(l['d']):
    if l.get('f'):cv2.fillPoly(wall,[T(P)],255,shift=4)
    cv2.polylines(wall,[T(P)],False,255,2,shift=4)
r=30;e=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(r*K)+1,)*2)
big=cv2.dilate(wall,e(r));sea=big.copy();cv2.floodFill(sea,None,(3,3),128);sea=(sea==128).astype(np.uint8)*255
sea=cv2.dilate(sea,e(r));land=255-sea;cv2.fillPoly(land,[T([(5617,4819),(5638,4989),(5040,5077),(5013,4885),(5230,4855),(5139,4209),(5206,4199),(5297,4831),(5613,4786)])],0,shift=4);land=cv2.morphologyEx(land,cv2.MORPH_OPEN,e(5))
def cont(M,eps=1.2,amin=300):
  C,h=cv2.findContours(M,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);return ''.join('M'+' L'.join('%.0f %.0f'%(p[0][0]/K+X0,p[0][1]/K+Y0) for p in cv2.approxPolyDP(c,eps,True))+'Z' for c in C if cv2.contourArea(c)>amin)
ls=cv2.GaussianBlur(land,(0,0),2);soft=lambda d,b:(cv2.GaussianBlur(cv2.dilate(land,e(d)),(0,0),b)>127).astype(np.uint8)*255
o=dict(land=cont((ls>127).astype(np.uint8)*255),sand=cont(soft(16,6)),reef=cont(soft(110,30)),reef2=cont(soft(260,60)))
json.dump(o,open('/tmp/land.json','w'));print({k:len(v) for k,v in o.items()})
cv2.imwrite('/srv/shots/a.png',cv2.resize(land,(W//3,H//3)))
