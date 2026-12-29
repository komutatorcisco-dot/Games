import json,sys
from PIL import Image
J=sorted(sum([json.load(open(f'out/{x}.json')) for x in ['a','b','kick']],[]),key=lambda x:x['i'])
W=2048;x=y=h=0;P=[];A=[]
for j in J:
    im=Image.open(f"out/k{j['i']}.png").convert('RGBA');ms=Image.open(f"out/m{j['i']}.png").convert('RGBA');b=im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox();b=(max(0,b[0]-1),max(0,b[1]-1),b[2]+1,b[3]+1)
    P.append((j,im.crop(b),ms.crop(b),b))
order=sorted(P,key=lambda p:-p[1].height);pos={}
for p in order:
    w,hh=p[1].size
    if x+w+2>W: x=0;y+=h+2;h=0
    pos[p[0]['i']]=(x,y);x+=w+2;h=max(h,hh)
H=y+h;at=Image.new('RGBA',(W,H));mk=Image.new('RGB',(W,H))
out={}
for j,im,ms,b in P:
    X,Y=pos[j['i']];at.paste(im,(X,Y));mk.paste(ms.convert('RGB'),(X,Y))
    # сдвиг кадра от точки прицела камеры, в долях тангенса
    F=j['F'];hx=lambda k:[round(v,2) for v in j[k]]
    out.setdefault(j['set'],[]).append([X,Y,im.width,im.height,round((b[0]-700)/F,4),round((b[1]-450+j['oy'])/F,4),j['t']]+([round((j['l'][0]+j['r'][0])/2,2),round((j['l'][1]+j['r'][1])/2,2)] if j['set']!='kick' else []))
at.save('out/atlas.webp',quality=82,method=6,alpha_quality=88);mk.resize((W//2,H//2),Image.BOX).save('out/mask.webp',quality=70,method=6)
from PIL import ImageFilter,ImageEnhance,ImageDraw
bg=Image.open('out/bg.png').convert('RGB');CY=896
cr=ImageEnhance.Color(ImageEnhance.Brightness(bg.filter(ImageFilter.GaussianBlur(5))).enhance(.62)).enhance(.72);m=Image.new('L',bg.size,0);d=ImageDraw.Draw(m);d.rectangle((0,0,1500,CY),fill=255);bg=Image.composite(cr,bg,m)
bg.save('out/bg.webp',quality=76,method=6);po=Image.open('out/posts.png');bb=po.getchannel('A').getbbox();po.crop(bb).save('out/posts.webp',quality=85)
B=Image.new('RGBA',(1024,128));[B.paste(Image.open(f'out/ball{i}.png'),(i*128,0)) for i in range(8)];B.save('out/ball.webp',quality=85)
json.dump({'a':out,'posts':[bb[0]-600,bb[1]-300+200,bb[2]-bb[0],bb[3]-bb[1]]},open('out/pen.json','w'),separators=(',',':'))
print(W,H,{k:len(v) for k,v in out.items()});
s=Image.new('RGB',(1500,900),(40,60,70));a2=at.resize((900,int(H*900/W)));s.paste(a2,(0,0),a2);s.paste(bg.resize((600,720)),(900,0));p2=po.resize((600,300));s.paste(p2,(900,120),p2);s.paste(B.resize((600,75)),(900,760),B.resize((600,75)));s.save('sheet.png')
