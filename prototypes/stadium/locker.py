# Раздевалка для экрана перерыва: blender -b --factory-startup -P locker.py -- out.webp ширина сэмплы
import bpy,math,random,sys
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]; OUT,WD,SM=a[0],int(a[1]),int(a[2]); random.seed(5)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S=bpy.context.scene; C=S.collection
def mat(n,c,r=.5,m=0,e=0,ec=None):
    x=bpy.data.materials.new(n); x.use_nodes=True; b=next(q for q in x.node_tree.nodes if q.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m
    if e: b.inputs['Emission Color'].default_value=(*(ec or c),1); b.inputs['Emission Strength'].default_value=e
    return x
def box(p,s,m,bv=.0,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=bpy.context.object; o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
    return o
def mesh(v,f,m,loc,rot=(0,0,0),th=.03,sub=2):
    d=bpy.data.meshes.new('m'); d.from_pydata(v,[],f); o=bpy.data.objects.new('m',d); C.objects.link(o); o.location=loc; o.rotation_euler=rot; d.materials.append(m)
    q=o.modifiers.new('s','SOLIDIFY'); q.thickness=th; q=o.modifiers.new('u','SUBSURF'); q.levels=q.render_levels=sub
    for p in d.polygons: p.use_smooth=True
    return o
wall=mat('wall',(.035,.04,.05),.6); wood=mat('wood',(.075,.08,.095),.42); inn=mat('in',(.028,.031,.038),.55); seat=mat('seat',(.16,.17,.19),.38); fl=mat('fl',(.035,.038,.045),.16); steel=mat('steel',(.6,.62,.66),.25,1)
led=mat('led',(1,1,1),.5,0,9,(1,.93,.82)); kit=mat('kit',(.72,.74,.78),.75); kit2=mat('kit2',(.10,.11,.13),.7); num=mat('num',(.05,.055,.065),.6); boot=mat('boot',(.55,.57,.62),.3); tow=mat('tow',(.6,.62,.66),.95)
box((0,2.3,1.6),(12,.1,3.6),wall); box((0,0,-.05),(12,8,.1),fl); box((0,0,3.45),(12,8,.1),wall)
def shirt(x,y,z,n):
    # футболка на вешалке спиной к нам
    w,h=.27,.37; v=[(-w,0,-h),(0,0,-h-.01),(w,0,-h),(-w,0,0),(0,0,0),(w,0,0),(-w*.98,0,h*.62),(0,0,h*.62),(w*.98,0,h*.62),(-.1,0,h),(0,0,h*.95),(.1,0,h),(-w-.2,0,h*.22),(-w-.13,0,h*.02),(w+.2,0,h*.22),(w+.13,0,h*.02),(-w*.75,0,h*.9),(w*.75,0,h*.9)]
    v=[(p[0],.018*math.sin(p[0]*17+n)+random.uniform(-.008,.008),p[2]) for p in v]
    f=[(0,1,4,3),(1,2,5,4),(3,4,7,6),(4,5,8,7),(6,7,10,9),(7,8,11,10),(6,9,16),(8,17,11),(6,16,12,13),(8,15,14,17)]
    mesh(v,f,kit,(x,y,z),th=.05)
    t=bpy.data.curves.new('t','FONT'); t.body=str(n); t.size=.42; t.align_x='CENTER'; t.align_y='CENTER'; t.extrude=.004; t.offset=.008; o=bpy.data.objects.new('t',t); C.objects.link(o); o.location=(x,y-.062,z-.06); o.rotation_euler=(math.pi/2,0,0); t.materials.append(num)
    box((x,y+.02,z+h+.05),(.012,.012,.12),steel)
N=[4,8,10,9,7,3,11]; W=1.02
for i,n in enumerate(N):
    x=(i-3)*W; box((x,2.22,1.45),(W-.06,.04,2.5),inn)
    for e in(-1,1): box((x+e*(W/2-.015),1.95,1.45),(.045,.6,2.56),wood,.008)
    box((x,1.95,2.28),(W-.05,.58,.045),wood,.008); box((x,1.95,2.72),(W-.0,.6,.05),wood,.008); box((x,1.70,2.245),(W-.16,.02,.014),led); box((x,1.93,.56),(W-.03,.66,.11),seat,.03); box((x,2.0,.25),(W-.05,.5,.5),wood,.01)
    shirt(x,1.98,1.62,n); box((x,2.02,2.06),(.7,.02,.02),steel)
    for e in(-1,1): box((x+e*.09,1.83,.655),(.085,.27,.075),boot,.032); box((x+e*.09,1.90,.71),(.075,.12,.09),boot,.03)
    box((x+.18,1.95,2.36),(.3,.3,.1),tow,.03); box((x-.2,1.95,2.37),(.22,.28,.13),kit2,.04); box((x,1.647,2.72),(.34,.012,.05),steel)
# лавка и мяч по центру
box((0,.35,.42),(2.7,.42,.07),seat,.02)
for e in(-1,1): box((e*1.1,.35,.2),(.07,.34,.4),steel,.01)
for i in range(4): bpy.ops.mesh.primitive_cylinder_add(radius=.035,depth=.22,location=(.55+i*.11,.35,.565)); bpy.context.object.data.materials.append(kit if i%2 else tow); bpy.ops.object.shade_smooth()
for x in(-2.4,0,2.4): box((x,.6,3.38),(1.5,.16,.03),led)
def area(p,t,e,s,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('l',l); o.location=p; o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o)
area((0,-1.4,3.2),(0,2,1.3),120,2.2,(1,.93,.84)); area((-3.6,.2,2.6),(0,2,1),45,1.2,(.7,.82,1)); area((3.6,.2,2.6),(0,2,1),45,1.2,(1,.86,.7))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); co.location=(0,-3.3,1.55); co.rotation_euler=(Vector((0,2,1.42))-co.location).to_track_quat('-Z','Y').to_euler(); cam.lens=37; cam.dof.use_dof=True; cam.dof.focus_distance=5.2; cam.dof.aperture_fstop=2.4; S.camera=co
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; next(q for q in w.node_tree.nodes if q.type=='BACKGROUND').inputs[0].default_value=(.01,.012,.016,1)
S.render.engine='CYCLES'; S.cycles.samples=SM; S.cycles.use_denoising=True
try:
    P=bpy.context.preferences.addons['cycles'].preferences
    for k in('OPTIX','CUDA','HIP','ONEAPI'):
        try: P.compute_device_type=k
        except TypeError: continue
        P.get_devices()
        if any(d.type==k for d in P.devices):
            for d in P.devices: d.use=d.type==k
            S.cycles.device='GPU'; break
except Exception as e: print('без видеокарты',e)
S.view_settings.view_transform='AgX'
S.render.resolution_x=WD; S.render.resolution_y=int(WD*.86); S.render.resolution_percentage=100; S.render.image_settings.file_format='WEBP'; S.render.image_settings.quality=84; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('ГОТОВО')
