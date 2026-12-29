# Лист лиц на зелёном фоне (сетка 3×2) → вырезанные портреты. python3 -I faces.py лист.webp папка имя1 … имя6
import sys
import numpy as np
from PIL import Image,ImageFilter
im=Image.open(sys.argv[1]).convert('RGB');out=sys.argv[2];names=sys.argv[3:];W,H=im.size
a=np.asarray(im).astype(np.float32);r,g,b=a[...,0],a[...,1],a[...,2]
k=g-np.maximum(r,b)                      # насколько пиксель зелёный
bg=np.median(k[:20]);al=np.clip(1-(k-8)/(bg*.62-8),0,1);al[k<8]=1
g2=np.minimum(g,np.maximum(r,b)*1.0+2);a2=np.stack([r,g2,b],-1)   # убрать зелёный отсвет с волос
f=np.where(al[...,None]>.05,np.clip((a2-(1-al[...,None])*np.array([0,40,20]))/np.maximum(al[...,None],.3),0,255),0)
f=np.where(al[...,None]>.97,a2,np.minimum(f,a2*1.15))
A=Image.fromarray((al*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.6))
rgba=Image.fromarray(np.dstack([np.clip(f,0,255).astype(np.uint8),np.asarray(A)]),'RGBA')
for i,n in enumerate(names):
    c=rgba.crop((i%3*W//3,i//3*H//2,(i%3+1)*W//3,(i//3+1)*H//2));bb=c.getchannel('A').point(lambda v:255 if v>90 else 0).getbbox();c=c.crop(bb)
    h=c.height;w=round(h*104/120);x=(c.width-w)//2;c=c.crop((x,0,x+w,h));c=c.crop((0,0,w,h-2)).resize((260,300),Image.LANCZOS);c.save(f'{out}/{n}.webp',quality=88,method=6)
