from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
import random,json,hashlib,numpy as np
from pathlib import Path
p=Path('extra');p.mkdir(exist_ok=True);data=[]
for i in range(400):
 r=random.Random(i+2548);a=r.randint;hard=i>=240
 typ=['single','double','french_door','door','fancoil','blank'][i%6] if not hard else ['door','occluded','door','heat','heat','double','french_door','frame'][i%8]
 im=Image.new('RGB',(840,568),'#cfbda5');d=ImageDraw.Draw(im);d.rectangle((100,68,740,500),r.choice(['#f6eadb','#ddd8ca','#b3bab9','#ded3cc']))
 objs=[]
 if typ not in ['blank','fancoil','heat','frame']:
  w=a(110,150) if typ in ['single','door','occluded'] else a(176,243)
  if hard:w=a(116,173)
  x=a(120,715-w);y=a(125,170);b=a(305,370) if typ in ['single','double'] else 499
  obj='window' if typ in ['single','double'] else 'door' if typ=='occluded' else typ
  objs=[[obj,x-100,y-68,w,b-y]]
  if obj=='door':
   d.rectangle((x,y,x+w,b),r.choice(['#f2eee4','#533e30','#b97c42','#818284']),outline='#694d3d',width=7)
   d.rectangle((x+w-34,335,x+w-12,341),'#292727')
   if typ=='occluded':d.rectangle((x-6,401,x+w+6,500),'#5f635f')
  else:
   frame=r.choice(['#fafafa','#645548','#eeeeee'])
   d.rectangle((x,y,x+w,b),r.choice(['#98cadf','#bbe0ed','#eafbff'] if not hard else ['#eee7ce','#b2b4a1','#b2cada']),outline=frame,width=9)
   for _ in range(130 if not hard else 0):
    u=a(x+10,x+w-17);v=a((y+b)//2,b-16);d.ellipse((u,v,u+6,v+6),fill=r.choice(['#6b9556','#b0ce67','#6a9c39']))
   if typ!='single':d.line((x+w//2,y,x+w//2,b),frame,width=a(7,14))
 if typ=='fancoil':
  x=a(135,500);d.rectangle((x,389,x+186,487),'#f8f6f1',outline='#9b9180',width=2)
  for y in range(392,408,4):d.line((x+10,y,x+170,y),'#383838',2)
  objs=[['fancoil',x-100,321,186,98]]
 if typ=='heat':
  x=a(130,500);t=a(158,225);v=a(15,26);d.rounded_rectangle((x,t,x+v,t+2*v),4,r.choice(['#3a3434','#e5dcce']));objs=[['wall_sconce',x-100,t-68,v,2*v]]
  for u in range(x,x+150,15):d.rounded_rectangle((u,389,u+12,480),4,r.choice(['#c5c6cd','#ededea']),outline='#98948e',width=1)
  objs.append(['radiator',x-100,321,150,91])
 if typ=='frame':d.rectangle((245,130,420,300),'#a2765c',outline='#393639',width=7)
 if hard:im=Image.fromarray(np.uint8((np.array(im)*np.linspace(.58,1.15,840)[None,:,None]+np.random.default_rng(i).normal(0,4,(568,840,1))).clip(0,255)))
 f=p/f'{i:04d}.jpg';ImageEnhance.Brightness(im.filter(ImageFilter.GaussianBlur(r.random()*1.3))).enhance(r.uniform(.72,1.1)).save(f,quality=a(60,96))
 data.append(dict(id=i,mode='wall',type=typ,objects=objs,sha256=hashlib.sha256(f.read_bytes()).hexdigest()))
(p/'cases.json').write_text(json.dumps(data))
