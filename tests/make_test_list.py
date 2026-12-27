# Draws a photo-like pre-reading list with invented houses, numbers and phones. Used by t18.py and n_list.py.
import random,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
random.seed(7);out=sys.argv[1] if len(sys.argv)>1 else '/tmp/list.jpg'
H=[('LANTERN','D','we'),('OAK NOOK','D','e'),('RED HOUSE','D','e'),('MARBLE','D','we'),('PEARL HOUSE','D','e'),('SORRA','B','e'),('CORAL ROSE','D','we'),('NEWMOOM','D','e'),('KITE LIGHT','D','we'),('TOMBASY 2','D','e'),('TOMBASEE','D','we'),('MANTA','D','e'),('MANTA 2','D','e'),('SAFFRON','D','ew'),('SATURN','D','we'),('DRIFTWOOD','D','we'),('PALM INVESTMENT - OFFICE','B','e'),('PEBBLE','D','e'),('BISCOTTI','B','wE'),('ISLAND TELECOM (NORTH)','BS','e'),('ISLAND WELFARE CENTRE','G','we'),('STORE ROOM 2','G','e'),('OUTDOOR GYM','G','n'),('MANGO CORNER','B','e'),('ZEPHYR','D','ew'),('SEA VIEW','D','we'),('SEA VIEW 2','D','e'),('RAINBOW','B','E'),('MARLIN','D','e')]
phone={};sub=19000000100;rows=[];n=296;last={}
for name,t,k in H:
  b=name[:-2] if name.endswith(' 2') and name!='STORE ROOM 2' else name;b={'TOMBASY':'TOMBASEE'}.get(b,b);phone.setdefault(b,'70%05d'%random.randrange(99999));sub+=1
  for m in k:
    w=m=='w';no=('A' if random.random()<.3 else '')+'16A6%05d'%random.randrange(99999) if w else str(random.randrange(10**7,3*10**7));r='%.4f'%random.uniform(10,900) if w else str(random.randrange(99,150000));ph={'w':'','e':' (1.PH)','E':' (3.PH)','n':' (1.PH)'}[m]
    if not rows:no,r='16A600123','763.2791'
    rows.append((n,sub,name+ph+('' if m=='n' else ' '+phone[b]),t,no,('19' if n<302 else '20')+'-11-20',r));n+=1
F=lambda s,b=0:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
W=1871;top=250;h=46;im=Image.new('RGB',(W,2495),'#d9dbe2');d=ImageDraw.Draw(im);X=[90,170,400,900,980,1200,1370,1550,1700,1800]
d.text((740,60),'PRE-READING LIST',font=F(34,1),fill='#222');d.text((100,130),'North Area 1',font=F(26,1),fill='#222');d.text((1600,130),'Hassaan',font=F(26,1),fill='#222')
for i,t in enumerate(['#','Sub','Address','Type','Meter No','Pre Date','Pre Reading','Reading','Date']):d.text((X[i]+8,top-h+10),t,font=F(20,1),fill='#222')
for i,r in enumerate(rows):
  for c,v in enumerate(r):d.text((X[c]+9,top+i*h+11),str(v),font=F(20),fill='#33343c')
for i in range(len(rows)+2):d.line((X[0],top+(i-1)*h,X[-1],top+(i-1)*h),fill='#666',width=2)
for x in X:d.line((x,top-h,x,top+len(rows)*h),fill='#666',width=2)
im.rotate(2.6,resample=Image.BICUBIC,fillcolor='#8a8178').filter(ImageFilter.GaussianBlur(.7)).save(out,quality=88)
print(len(rows),'rows;',rows[0])
import json;json.dump(rows,open('/tmp/list-truth.json','w'))
