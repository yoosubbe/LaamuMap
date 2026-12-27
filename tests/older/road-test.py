import json,cv2,numpy as np,re
m=json.load(open('/tmp/map.json'));P=[np.array(s['p'],float) for s in m['shapes']]
A=np.vstack(P);print('shapes',A.min(0),A.max(0));B=m['background']
print(B.keys(),{k:(len(v) if hasattr(v,'__len__') else v) for k,v in B.items()})
R=0.5;x0,y0=A.min(0)-250;x1,y1=A.max(0)+250;W,H=int((x1-x0)*R),int((y1-y0)*R);print(W,H)
im=np.full((H,W,3),255,np.uint8);occ=np.zeros((H,W),np.uint8)
t=lambda p:np.round((p-[x0,y0])*R*16).astype(np.int32)
import collections
print(collections.Counter((l.get('f'),l.get('s')) for l in B['lines']))
for l in B['lines']:
    n=[float(v) for v in re.findall(r'-?\d+\.?\d*(?:e-?\d+)?',l['d'])];q=np.array(n[:len(n)//2*2]).reshape(-1,2)
    f=l.get('f')
    if f and f.startswith('#'):
        c=tuple(int(f[i:i+2],16) for i in(5,3,1));cv2.fillPoly(im,[t(q)],c,16,4)
    cv2.polylines(im,[t(q)],'Z' in l['d'],(60,60,200),1,16,4)
for p in P: cv2.fillPoly(im,[t(p)],(214,243,255),16,4);cv2.polylines(im,[t(p)],True,(60,60,60),1,16,4)
cv2.imwrite('/tmp/roads.png',im);s=1800/max(W,H);cv2.imwrite('/tmp/roads_s.png',cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA))
