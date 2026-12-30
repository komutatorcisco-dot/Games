# Листы лиц на зелёном (3×2 или 4×2) → портреты для карьеры 208×240. python3 -I sheets.py папка_листов папка_вывода план.json
# план: {"порядок":["лист.png",...], "группы":{"s":["2.4",...]}} — «лист.ячейка»; номер в группе = номер файла
import sys,json,os
import numpy as np
from PIL import Image,ImageFilter
src,out,plan=sys.argv[1:4];P=json.load(open(plan));files=P['порядок'];C={}
def sheet(n):
    if n in C:return C[n]
    im=Image.open(os.path.join(src,files[n])).convert('RGB');W,H=im.size;a=np.asarray(im).astype(np.float32);r,g,b=a[...,0],a[...,1],a[...,2]
    k=g-np.maximum(r,b);bg=np.median(k[4:20]);al=np.clip(1-(k-8)/(bg*.62-8),0,1);al[k<8]=1
    g2=np.minimum(g,np.maximum(r,b)+2);a2=np.stack([r,g2,b],-1);A1=al[...,None]
    f=np.where(A1>.05,np.clip((a2-(1-A1)*np.array([0,40,20]))/np.maximum(A1,.3),0,255),0);f=np.where(A1>.97,a2,np.minimum(f,a2*1.15))
    A=Image.fromarray((al*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.6))
    # сколько колонок: в верхней четверти считаем отдельные головы
    row=(al[int(H*.12):int(H*.3)]>.5).mean(0)>.35;edge=np.flatnonzero(np.diff(row.astype(int))==1);runs=sum(1 for e in edge if row[e+1:e+90].all())
    C[n]=(Image.fromarray(np.dstack([np.clip(f,0,255).astype(np.uint8),np.asarray(A)]),'RGBA'),4 if runs>=4 else 3);return C[n]
def cell(n,i):
    im,c=sheet(n);W,H=im.size;m=4;o=im.crop((i%c*W//c+m,i//c*H//2+m,(i%c+1)*W//c-m,(i//c+1)*H//2-m));al=np.asarray(o.getchannel('A'))>90
    ys=np.flatnonzero(al.sum(1)>14);y0,y1=ys[0],ys[-1]+1;h=y1-y0;hd=np.flatnonzero(al[y0+int(h*.15):y0+int(h*.5)].mean(0)>.5);cx=(hd[0]+hd[-1])//2   # по центру головы
    # высота кадра от ширины головы (с ушами), чтобы подбородок и шея всегда были целы; плечи не берём
    hw=hd[-1]-hd[0]+1;rw=al[y0:y1].sum(1);sh=np.flatnonzero(rw[int(hw*1.1):]>hw*1.12);H9=min(round(hw*1.56),h,(int(hw*1.1)+int(sh[0])+3) if len(sh) else h);H9=max(H9,round(hw*1.36));w=round(H9*104/120);q=Image.new('RGBA',(w,H9));q.paste(o.crop((cx-w//2,y0,cx-w//2+w,y0+H9)),(0,0));return q.resize((208,240),Image.LANCZOS)
for g,L in P['группы'].items():
    for k,t in enumerate(L):
        n,i=map(int,t.split('.'));cell(n,i).save(f'{out}/{g}{k}.webp',quality=86,method=6)
print({n:v[1] for n,v in sorted(C.items())})
