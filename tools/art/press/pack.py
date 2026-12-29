# Кадры сцены пресс-конференции → base, mask (что красится в цвет клуба), heads и их маски. Запуск из папки с f{i}_{0,1}.png
import json,sys
import numpy as np
from PIL import Image
out=sys.argv[1];F=json.load(open('F.json'));X0,Y0,X1,Y1=216,128,584,432;W,H=X1-X0,Y1-Y0
def calm(im):
    a=np.asarray(im.convert('RGB')).astype(np.float32);hsv=np.asarray(im.convert('HSV')).astype(np.float32);h=hsv[...,0]*360/255
    k=(np.clip((h-206)/6,0,1)*np.clip((262-h)/8,0,1)*np.clip(hsv[...,1]/60,0,1))[...,None];g=a.mean(-1,keepdims=True)
    t=g*np.array([.86,.95,1.2]);a=a*(1-k)+(a*.12+t*.88)*k*.8+a*0
    yy=np.arange(a.shape[0])[:,None,None];desk=np.clip((yy-734)/8,0,1)*k;a=a*(1-.35*desk);return np.clip(a,0,255)
A=[Image.open(f'f{i}_0.png').convert('RGB') for i in range(len(F))];B=[Image.open(f'f{i}_1.png').convert('RGB') for i in range(len(F))]
m=lambda i:np.clip(np.asarray(B[i]).astype(np.float32)-np.asarray(A[i]).astype(np.float32)-2,0,255).mean(-1)*1.1
Image.fromarray(calm(A[2]).astype(np.uint8)).save(out+'/base.webp',quality=84,method=6)
Image.fromarray(np.clip(m(2),0,255).astype(np.uint8)).save(out+'/mask.webp',quality=70,method=6)
C=4;R=(len(F)+C-1)//C;h=Image.new('RGB',(C*W,R*H));k=Image.new('L',(C*W,R*H))
for i in range(len(F)):
    b=(X0,Y0,X1,Y1);p=(i%C*W,i//C*H);h.paste(Image.fromarray(calm(A[i]).astype(np.uint8)).crop(b),p);k.paste(Image.fromarray(np.clip(m(i),0,255).astype(np.uint8)).crop(b),p)
h.save(out+'/heads.webp',quality=80,method=6);k.save(out+'/headm.webp',quality=60,method=6)

# портрет самого тренера сцены
N0,N1=[Image.open(f'n_{i}.png').convert('RGB') for i in (0,1)]
from PIL import ImageFilter
d=np.abs(np.asarray(A[2]).astype(np.float32)-np.asarray(N0).astype(np.float32)).max(-1);al=Image.fromarray(((d>9)*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(.8))
f=A[2].copy();f.putalpha(al);w=round(266*104/120);x=390-w//2;f=f.crop((x,134,x+w,400))
f.resize((208,240),Image.LANCZOS).save(sys.argv[2] if len(sys.argv)>2 else 'p0.webp',quality=88,method=6)
