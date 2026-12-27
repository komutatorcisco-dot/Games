# Стадион сверху для матча карьеры. Запуск: blender -b --factory-startup -P stadium.py -- out.png ширина сэмплы
# Камера смотрит строго вниз, поэтому точки поля ложатся на картинку линейно: 110 x 170 метров, центр поля в центре кадра.
import bpy, sys, math, random
A=sys.argv[sys.argv.index('--')+1:]; OUT,WID,SPL=A[0],int(A[1]),int(A[2]); random.seed(7); R=random.random; U=random.uniform
[bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; S=bpy.context.scene; C=bpy.context.collection
def mat(n,c,ro=.8,em=0,attr=False):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=ro
    if em: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=em
    if attr:
        a=t.nodes.new('ShaderNodeVertexColor'); a.layer_name='Col'; t.links.new(a.outputs[0],b.inputs['Base Color'])
        if em: t.links.new(a.outputs[0],b.inputs['Emission Color'])
    return m
class B: # много коробок одним объектом, цвет у каждой свой
    def __init__(s): s.v=[]; s.f=[]; s.c=[]
    def box(s,x,y,z,a,b,h,c,rz=0,top=1):
        n=len(s.v); co,si=math.cos(rz),math.sin(rz)
        for zz,k in((z,1),(z+h,top)):
            for i,j in((-1,-1),(1,-1),(1,1),(-1,1)):
                px,py=i*a/2*k,j*b/2*k; s.v.append((x+px*co-py*si,y+px*si+py*co,zz))
        s.f+=[(n+4,n+5,n+6,n+7),(n,n+1,n+5,n+4),(n+1,n+2,n+6,n+5),(n+2,n+3,n+7,n+6),(n+3,n,n+4,n+7)]; s.c+=[c]*5
    def done(s,name,m):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); L=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); k=0
        for p,c in zip(me.polygons,s.c):
            for _ in p.loop_indices: L.data[k].color=(*c,1); k+=1
        me.materials.append(m); o=bpy.data.objects.new(name,me); C.objects.link(o); return o
def plane(name,x,y,z,a,b,m):
    me=bpy.data.meshes.new(name); me.from_pydata([(x-a/2,y-b/2,z),(x+a/2,y-b/2,z),(x+a/2,y+b/2,z),(x-a/2,y+b/2,z)],[],[(0,1,2,3)]); me.materials.append(m); o=bpy.data.objects.new(name,me); C.objects.link(o); return o
# газон: полосы, крошка, вытоптанные места у ворот и в центре
g=bpy.data.materials.new('grass'); g.use_nodes=True; t=g.node_tree; N=t.nodes; K=t.links.new; b=next(x for x in N if x.type=='BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value=.85
geo=N.new('ShaderNodeNewGeometry'); sep=N.new('ShaderNodeSeparateXYZ'); K(geo.outputs['Position'],sep.inputs[0])
def math_(op,a,bb=None):
    n=N.new('ShaderNodeMath'); n.operation=op
    for i,v in enumerate((a,bb)):
        if v is None: continue
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: K(v,n.inputs[i])
    return n.outputs[0]
def noise(sc,de=6,ro=.6):
    n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=de; n.inputs['Roughness'].default_value=ro; K(geo.outputs['Position'],n.inputs['Vector']); return n.outputs[0]
def mix(f,a,c,typ='MIX'):
    n=N.new('ShaderNodeMixRGB'); n.blend_type=typ
    for i,v in enumerate((f,a,c)):
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        elif isinstance(v,tuple): n.inputs[i].default_value=(*v,1)
        else: K(v,n.inputs[i])
    return n.outputs[0]
wob=math_('MULTIPLY',math_('SUBTRACT',noise(.8),.5),.5)
st=math_('GREATER_THAN',math_('PINGPONG',math_('ADD',math_('ADD',sep.outputs[1],52.5),wob),5.833),2.9166)
st=math_('GREATER_THAN',math_('SINE',math_('MULTIPLY',math_('ADD',math_('ADD',sep.outputs[1],52.5),wob),math.pi/5.8333)),0)
st2=math_('GREATER_THAN',math_('SINE',math_('MULTIPLY',math_('ADD',math_('ADD',sep.outputs[0],34),wob),math.pi/5.6667)),0); base=mix(st,(.034,.098,.022),(.066,.156,.034)); base=mix(math_('MULTIPLY',st2,.16),base,(.085,.19,.045)); big=noise(.09,3); base=mix(math_('MULTIPLY',big,.55),base,(.075,.125,.032)); fine=noise(7,8,.8); base=mix(math_('MULTIPLY',math_('GREATER_THAN',fine,.56),.35),base,(.105,.19,.055)); base=mix(math_('MULTIPLY',math_('LESS_THAN',fine,.43),.4),base,(.022,.06,.010))
def blob(cx,cy,rx,ry):
    x=math_('DIVIDE',math_('SUBTRACT',sep.outputs[0],cx),rx); y=math_('DIVIDE',math_('SUBTRACT',sep.outputs[1],cy),ry); d=math_('SQRT',math_('ADD',math_('MULTIPLY',x,x),math_('MULTIPLY',y,y))); return math_('MAXIMUM',math_('SUBTRACT',1,d),0)
worn=math_('ADD',math_('ADD',blob(0,51,6,5),blob(0,-51,6,5)),math_('ADD',math_('MULTIPLY',blob(0,0,5,5),.6),math_('ADD',math_('MULTIPLY',blob(31,0,3,34),.35),math_('ADD',blob(0,41.5,1.6,1.6),blob(0,-41.5,1.6,1.6)))))
wf=math_('MULTIPLY',math_('MULTIPLY',worn,.55),noise(1.6,8,.75)); wf=math_('MINIMUM',wf,.4); base=mix(wf,base,(.12,.15,.05)); K(base,b.inputs['Base Color'])
bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.5; bp.inputs['Distance'].default_value=.12; K(fine,bp.inputs['Height']); K(bp.outputs[0],b.inputs['Normal'])
plane('ground',0,0,0,77,115,g)
conc=mat('conc',(.115,.12,.13),.9); outer=mat('outer',(.055,.085,.035),1); plane('conc',0,0,-.03,92,136,conc); plane('out',0,0,-.06,260,320,outer)
# разметка с неровным краем
ln=bpy.data.materials.new('line'); ln.use_nodes=True; tt=ln.node_tree; bb=next(x for x in tt.nodes if x.type=='BSDF_PRINCIPLED'); bb.inputs['Base Color'].default_value=(.80,.84,.78,1); nn=tt.nodes.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value=9; nn.inputs['Detail'].default_value=6; gg=tt.nodes.new('ShaderNodeNewGeometry'); tt.links.new(gg.outputs['Position'],nn.inputs['Vector']); rr=tt.nodes.new('ShaderNodeMapRange'); rr.inputs[1].default_value=.30; rr.inputs[2].default_value=.52; tt.links.new(nn.outputs[0],rr.inputs[0]); tt.links.new(rr.outputs[0],bb.inputs['Alpha'])
LW=.24
def seg(x0,y0,x1,y1): plane('l',(x0+x1)/2,(y0+y1)/2,.02,abs(x1-x0)+LW,abs(y1-y0)+LW,ln)
def rect(x0,y0,x1,y1): seg(x0,y0,x1,y0); seg(x0,y1,x1,y1); seg(x0,y0,x0,y1); seg(x1,y0,x1,y1)
def arc(cx,cy,r,a0,a1,n=72):
    v=[];f=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n
        for q in(r-LW/2,r+LW/2): v.append((cx+q*math.cos(a),cy+q*math.sin(a),.021))
    f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)]; me=bpy.data.meshes.new('a'); me.from_pydata(v,[],f); me.materials.append(ln); C.objects.link(bpy.data.objects.new('a',me))
rect(-34,-52.5,34,52.5); seg(-34,0,34,0); arc(0,0,9.15,0,math.tau); arc(0,0,.18,0,math.tau,16)
for d in(1,-1):
    y=52.5*d; rect(-20.16,y,20.16,y-16.5*d) ; rect(-9.16,y,9.16,y-5.5*d); arc(0,y-11*d,.18,0,math.tau,16); h=math.acos(5.5/9.15); m0=-math.pi/2*d; arc(0,y-11*d,9.15,m0-h,m0+h)
    for e in(1,-1): a0={(1,1):math.pi,(-1,1):-math.pi/2,(1,-1):math.pi/2,(-1,-1):0}[(e,d)]; arc(34*e,y,1,a0,a0+math.pi/2,20)
X=B(); L=B(); P=B(); T=B(); Q=B()
# рекламные щиты светятся
LED=[(.012,.018,.035),(.016,.026,.05)] # щиты одного тёмного цвета, буквы белые
def led(x,y,a,b):
    n=max(1,round(max(a,b)/7)); hz=a>b
    for i in range(n):
        q=(i-(n-1)/2)*(a if hz else b)/n; c=LED[(i*5+int(abs(x)+y))%2]; L.box(x+(q if hz else 0),y+(0 if hz else q),0,(a/n-.12) if hz else .5,.5 if hz else (b/n-.12),1.0,c)
        for j in range(5): L.box(x+((q+(j-2)*.75) if hz else 0),y+(0 if hz else q+(j-2)*.75),1.0,.42 if hz else .22,.22 if hz else .42,.02,tuple(min(1,.95 if sum(c)<1.6 else .05) for _ in range(3)))
for e in(1,-1): led(38.3*e,0,.5,104)
for d in(1,-1): led(-20,56.9*d,26,.5); led(20,56.9*d,26,.5); 
# трибуны: ступени, проходы, кресла и болельщики
SEAT=[(.05,.09,.20),(.06,.11,.25)]; SK=[(.62,.40,.27),(.50,.30,.19),(.74,.52,.38),(.24,.13,.08)]; HR=[(.03,.02,.015),(.10,.05,.02),(.32,.20,.08),(.02,.02,.02)]; CL=[(.75,.75,.75),(.05,.05,.07),(.55,.05,.05),(.08,.14,.45),(.75,.42,.04),(.16,.18,.20),(.30,.34,.40),(.75,.65,.12),(.10,.30,.14)]
def stand(kind,sg,rows,start,half,dep=.92,rise=.52,full=.86):
    for r in range(rows):
        q=start+r*dep; z=1.3+r*rise+(2.2 if r>=11 else 0); gap=(2.4 if r>=11 else 0); q+=gap
        def pt(u,v): return (sg*v,u) if kind=='s' else (u,sg*v)
        x,y=pt(0,q); a,bz=(dep,2*half) if kind=='s' else (2*half,dep); X.box(x,y,0,a,bz,z,(.30,.31,.33) if r%2 else (.26,.27,.29))
        if r==10: xx,yy=pt(0,q+dep*1.75); a2,b2=(2.4,2*half) if kind=='s' else (2*half,2.4); X.box(xx,yy,0,a2,b2,z+.4,(.36,.37,.39))
        u=-half+.4
        while u<half-.3:
            k=(u+half)%13.0
            if k<1.3: # проход
                if r%1==0: x,y=pt(u+.1,q); X.box(x,y,z,.9 if kind=='s' else .25,.25 if kind=='s' else .9,.03,(.75,.62,.10)) if k<.55 else None
                u+=.55; continue
            x,y=pt(u,q+.18); X.box(x,y,z,.42 if kind=='s' else .46,.46 if kind=='s' else .42,.34,SEAT[r%2])
            if R()<full:
                x,y=pt(u+U(-.05,.05),q+U(-.08,.1)); c=random.choice(CL); f=U(.7,1.15); c=tuple(min(1,i*f) for i in c); up=R()<.22; hh=1.0 if up else .72; rz=U(-.4,.4)+(math.pi/2 if kind=='s' else 0)
                P.box(x,y,z+.12,.50,.30,hh,c,rz,.8); sk=random.choice(SK); P.box(x-sg*.02 if kind=='s' else x,y,z+.12+hh,.23,.25,.27,random.choice(HR),rz,.75)
                if up and R()<.5:
                    for e in(-1,1): P.box(x+math.cos(rz)*.3*e,y+math.sin(rz)*.3*e,z+hh-.1,.12,.12,.75,sk,rz)
                if R()<.012: P.box(x,y,z+2.1,1.9,1.1,.03,random.choice([(.75,.75,.75),(.8,.4,.03),(.05,.15,.6),(.7,.05,.05)]),U(0,3))
            u+=.55
for e in(1,-1): stand('s',e,21,41.6,48); stand('e',e,24,61.2,31)
# крыша над дальними рядами и фермы
for e in(1,-1):
    for i in range(16): X.box(57.6*e,-45+i*6,16.5,7.6,5.8,.22,(.50,.53,.57) if i%2 else (.44,.47,.51)); Q.box(55.6*e,-48+i*6,16.0,12,.22,.5,(.75,.76,.78))
    for i in range(10): X.box(-28+i*6.2,81.8*e,17.5,6,9,.22,(.50,.53,.57) if i%2 else (.44,.47,.51)); Q.box(-31+i*6.2,79.2*e,17,.22,13,.5,(.75,.76,.78))
    for i in range(12): T.box(51.0*e,-44+i*8,16.2,.7,1.5,.3,(1,.94,.75))
# ворота: штанги, перекладина, сетка с провисом
GN=B()
def rod(a,b,w,c,o=None):
    # тонкий брусок между точками: два скрещённых прямоугольника
    o=o or GN; d=[b[i]-a[i] for i in range(3)]; l=math.sqrt(sum(q*q for q in d)); ax=(0,0,1) if abs(d[2])<.9*l else (1,0,0); u=[d[1]*ax[2]-d[2]*ax[1],d[2]*ax[0]-d[0]*ax[2],d[0]*ax[1]-d[1]*ax[0]]; m=math.sqrt(sum(q*q for q in u)); u=[q/m*w/2 for q in u]; v=[(d[1]*u[2]-d[2]*u[1])/l,(d[2]*u[0]-d[0]*u[2])/l,(d[0]*u[1]-d[1]*u[0])/l]
    n=len(o.v)
    for p in(a,b):
        for i,j in((-1,-1),(1,-1),(1,1),(-1,1)): o.v.append(tuple(p[k]+u[k]*i+v[k]*j for k in range(3)))
    o.f+=[(n,n+1,n+5,n+4),(n+1,n+2,n+6,n+5),(n+2,n+3,n+7,n+6),(n+3,n,n+4,n+7)]; o.c+=[c]*4
for d in(1,-1):
    y=52.5*d; W2=(.95,.95,.95); g3=4.6; D1,D2=1.5,3.0
    for e in(1,-1): rod((g3*e,y,0),(g3*e,y,2.7),.24,W2); rod((g3*e,y,2.7),(g3*e,y+D1*d,2.5),.10,W2); rod((g3*e,y+D1*d,2.5),(g3*e,y+D2*d,0),.09,W2); rod((g3*e,y,.05),(g3*e,y+D2*d,.05),.09,W2)
    rod((-g3-.12,y,2.7),(g3+.12,y,2.7),.24,W2); rod((-g3,y+D2*d,.05),(g3,y+D2*d,.05),.10,W2)
    P2=lambda k:(y+D1*d*k/.42,2.7-.35*math.sin(math.pi*k/.42)*.6-.2*k/.42) if k<=.42 else (y+(D1+(D2-D1)*(k-.42)/.58)*d,2.5*(1-(k-.42)/.58))
    for i in range(24):
        x=-g3+2*g3*i/23
        for j in range(12): a,b=P2(j/12),P2((j+1)/12); rod((x,a[0],a[1]),(x,b[0],b[1]),.035,(.85,.87,.9))
    for j in range(1,12): a=P2(j/12); rod((-g3,a[0],a[1]),(g3,a[0],a[1]),.035,(.85,.87,.9))
# скамейки запасных, судья, врачи, операторы, мячи
def man(x,y,c,rz=0,h=1.25): P.box(x,y,.1,.52,.32,h,c,rz,.85); P.box(x,y,.1+h,.25,.27,.28,random.choice(HR),rz,.75)
for d,c in((1,(.75,.32,.03)),(-1,(.05,.18,.55))):
    y=13*d; X.box(39.9,y,0,1.5,9.5,.12,(.12,.13,.15)); X.box(40.5,y,.1,.3,9.5,2.1,(.62,.66,.70)); X.box(40.2,y,2.1,1.0,9.6,.07,(.72,.78,.84))
    for i in range(9): man(39.55,y-4+i*1.0,c,math.pi/2,.8)
    man(36.6,y-3*d,(.03,.03,.04)); 
    for i in range(3): man(37.0+U(-.4,.4),(27+i*4)*d,(.75,.75,.1),U(0,3))
for i in range(26):
    d=random.choice((1,-1)); x=U(9,32)*random.choice((1,-1)); y=(58.6+U(-.3,.5))*d; man(x,y,(.55,.30,.04),0,.7); P.box(x,y-d*.6,.6,.16,.7,.16,(.02,.02,.02))
for x,y in((-37,54.6),(37,-54.6),(-36.6,-54.3),(36.8,54.5)): X.box(x,y,0,1.4,1.4,1.1,(.08,.09,.1)); man(x+.3,y,(.05,.06,.3)); X.box(x-.4,y,1.1,.5,1.2,.45,(.02,.02,.02),.6)
for i in range(10): X.box(35.2 if i%2 else -35.4,U(-48,48),0,.32,.32,.6,(.80,.82,.86))
for i in range(14): man(36.4*random.choice((1,-1)),U(-46,46),(.70,.62,.05) if i%2 else (.1,.1,.12),U(0,3))
# углы: деревья, машины, дорожки
def tree(x,y,r):
    h=U(1.6,3); X.box(x,y,0,.4,.4,h,(.16,.09,.05))
    for i in range(5):
        a=U(0,6.28); q=0 if i==0 else r*.5; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r*(1 if i==0 else U(.5,.75)),location=(x+q*math.cos(a),y+q*math.sin(a),h+r*U(.3,.9))); o=bpy.context.object
        for v in o.data.vertices: v.co*=U(.82,1.16)
        o.data.materials.append(random.choice(LEAF))
LEAF=[mat('f%d'%i,c,.9) for i,c in enumerate([(.07,.16,.025),(.11,.20,.03),(.16,.22,.04),(.05,.12,.03)])]
for sx in(1,-1):
    for sy in(1,-1):
        plane('path',46*sx,65*sy,.0,22,3.4,mat('pv',(.34,.31,.27),.95)); plane('lawn',46*sx,56*sy,-.01,16,12,outer)
        for _ in range(13):
            x,y=U(37,56)*sx,U(60,84)*sy
            if abs(abs(y)-65)>2.7 and not(abs(x)<33): tree(x,y,U(1.0,2.1))
        for i in range(3):
            x,y=(39.5+i*3.4)*sx,55.8*sy
            if i==0 and sx*sy>0: X.box(x,y,0,2.1,4.9,1.9,(.80,.80,.78)); X.box(x,y,1.9,.6,2.2,.03,(.75,.04,.04)); X.box(x,y,1.9,1.7,.6,.031,(.75,.04,.04)); X.box(x,y+1.9*sy,1.9,1.5,.3,.2,(.05,.2,.9))
            elif i==1: X.box(x,y,0,1.9,4.3,.9,random.choice([(.70,.42,.04),(.35,.04,.04),(.06,.12,.30)])); X.box(x,y-.2,.9,1.6,2.1,.55,(.05,.06,.08),0,.85)
        for i in range(12): man(U(36.5,54)*sx,(65+U(-1.2,1.2))*sy,random.choice(CL),U(0,3))
        # угловой флажок
        X.box(34*sx,52.5*sy,0,.09,.09,1.6,(.9,.9,.9)); X.box((34-.32)*sx,52.5*sy,1.2,.55,.05,.4,(.9,.1,.05))
GN.done('goals',mat('goals',(1,1,1),.4,0,True)); X.done('built',mat('built',(1,1,1),.75,0,True)); L.done('led',mat('led',(1,1,1),.5,.9,True)); P.done('crowd',mat('crowd',(1,1,1),.8,0,True)); beams=Q.done('beams',mat('beams',(1,1,1),.6,0,True)); beams.visible_shadow=False; lamps=T.done('lamps',mat('lamps',(1,1,1),.5,3,True)); lamps.visible_shadow=False
# свет: низкое тёплое солнце и небо
sun=bpy.data.lights.new('sun','SUN'); sun.energy=4.5; sun.angle=.03; sun.color=(1,.87,.68); so=bpy.data.objects.new('sun',sun); so.rotation_euler=(math.radians(16),math.radians(27),math.radians(14)); C.objects.link(so)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); bg.inputs[0].default_value=(.42,.60,.95,1); bg.inputs[1].default_value=.5
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); Hc=175; co.location=(0,0,Hc); cam.sensor_fit='VERTICAL'; cam.angle=2*math.atan(85/Hc); cam.clip_end=500; S.camera=co
S.render.resolution_x=WID; S.render.resolution_y=round(WID*170/110); S.render.engine='CYCLES'; cy=S.cycles; cy.samples=SPL; cy.use_denoising=True; cy.max_bounces=5
try:
    pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
    for d in pr.devices: d.use=d.type=='OPTIX'
    cy.device='GPU'
except Exception as e: print('GPU',e)
S.view_settings.view_transform='AgX'
try: S.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)
S.view_settings.exposure=.25; S.render.image_settings.file_format='WEBP' if OUT.endswith('webp') else 'PNG'; S.render.image_settings.quality=84; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('ГОТОВО')
