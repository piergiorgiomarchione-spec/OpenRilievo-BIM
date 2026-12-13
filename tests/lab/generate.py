"""Generate reproducible synthetic benchmarks, no photographs or network required."""
from pathlib import Path
import numpy as np, random, json, hashlib
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
p=Path(__file__).parent/'inputs';p.mkdir(exist_ok=True)
h,w=432,640
u,v=np.meshgrid(np.linspace(-np.pi,np.pi,1024,endpoint=False),np.linspace(np.pi/2,-np.pi/2,512,endpoint=False))
x,y=np.cos(u),np.sin(u);r=2/np.maximum(abs(x),abs(y));z=1.5+r*np.tan(v)
front=(x>=abs(y))&(z>=0)&(z<=2.7);ix=(w*(.5+y[front]*r[front]/4)).astype(int).clip(0,639);iy=(h*(1-z[front]/2.7)).astype(int).clip(0,431)
base=np.uint8(np.where((z<0)[:,:,None],[167,123,89],np.where((z>2.7)[:,:,None],[245,242,230],np.where((x<0)[:,:,None],[205,195,186],[225,211,198]))))
data=[]
for i in range(1000):
 g=random.Random(13730+i);n=np.random.default_rng(i);a=g.randint
 col=g.choice([(239,226,209),(212,219,218),(238,234,217),(197,187,172),(174,195,209),(249,248,241)])
 im=Image.new('RGB',(w,h),col);d=ImageDraw.Draw(im);labels=[]
 d.rectangle((0,421,639,431),fill='#b5aa9b')
 def mark(k,x,y,l,h):labels.append([k,x,y,l,h])
 if i%20 not in [0,1,2,3,4,5]:
  X=a(12,99);W=a(111,157);Y=a(78,116)
  c=g.choice(['#a77347','#774634','#e5dfd4','#c18855'])
  d.rectangle((X,Y,X+W,431),fill=c,outline='#73503a',width=7)
  d.rectangle((X+9,Y+8,X+W-8,431),outline='#a68b70',width=2)
  d.rectangle((X+W-37,262,X+W-12,267),fill='#282524');mark('door',X,Y,W,432-Y)
 if i%20 not in [0,1,6,7,8]:
  X=a(348,437);W=a(134,min(218,624-X));Y=a(38,93);H=a(162,213)
  d.rectangle((X,Y,X+W,Y+H),fill='#aed6e4',outline='#fafafa',width=9)
  for _ in range(90):
   xx=a(X+10,X+W-18);yy=a(Y+H//2,Y+H-18)
   d.ellipse((xx,yy,xx+7,yy+7),fill=g.choice(['#659167','#a6b55a','#b1d49d']))
  d.line((X+W//2,Y,X+W//2,Y+H),fill='white',width=10)
  d.rectangle((X-6,Y+H,X+W+6,Y+H+6),fill='#b7a993');mark('window',X,Y,W,H)
  if i%3:
   T=max(314,Y+H+14)
   for xx in range(X+4,X+W-8,12):d.rounded_rectangle((xx,T,xx+11,410),5,fill='#faf6eb',outline='#adaba5',width=2)
   mark('radiator',X+4,T,W-12,410-T)
 if i%4 in [1,2] and i%20:
  X=a(264,316);Y=a(353,392)
  d.rectangle((X,Y,X+20,Y+12),fill='#332f29');mark('outlet_503',X,Y,20,12)
 if i%5 in [2,3]:
  X=a(261,309);Y=a(75,146);d.rounded_rectangle((X,Y,X+33,Y+14),3,fill='#302922');mark('wall_sconce',X,Y,33,14)
 if i%20 in [1,3,4,5]:
  X=17;Y=a(254,294);c=g.choice(['#c79264','#577477','#887769'])
  d.rounded_rectangle((X,Y,X+226,415),14,fill=c,outline='#514b42',width=2)
  for x0 in [X+16,X+114]:d.rounded_rectangle((x0,Y+8,x0+96,362),10,fill=c,outline='#635754',width=3)
  d.line((X,366,X+226,366),fill='#4c473f',width=3);mark('sofa',X,Y,226,415-Y)
 im=ImageEnhance.Brightness(im).enhance(g.uniform(.76,1.08))
 if i%3==0:im=im.filter(ImageFilter.GaussianBlur(g.uniform(.35,1.25)))
 pano=i%4==(i//4)%4
 if pano:
  buf=base.copy();buf[front]=np.asarray(im)[iy,ix];im=Image.fromarray(buf)
 else:
  buf=Image.new('RGB',(840,568),'#c6aa93');buf.paste(im,(100,68));im=buf
 f=p/f'{i:04d}.jpg';im.save(f,quality=a(65,96))
 data.append(dict(id=i,mode='360' if pano else 'wall',split='holdout' if i>=800 else 'dev',objects=labels,sha256=hashlib.sha256(f.read_bytes()).hexdigest()))
(p/'cases.json').write_text(json.dumps(data))
