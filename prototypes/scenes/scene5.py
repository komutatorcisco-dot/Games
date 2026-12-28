# сцены 2: спонсоры, шкафчик, футболка в руках, выход команд, проводы, табло состава. Без эмблем, имён и лиц.
# маска: красный — цвет клуба на стенах, зелёный — основной цвет формы (в тоннеле хозяева), синий — отделка (в тоннеле гости)
import bpy,sys,math
from mathutils import Vector
S,only,smp=sys.argv[-3],sys.argv[-2].split(','),int(sys.argv[-1])
def gpu(sc):
    p=bpy.context.preferences.addons['cycles'].preferences
    for t in('OPTIX','CUDA'):
        try:
            p.compute_device_type=t; p.get_devices()
            for d in p.devices: d.use=(d.type==t)
            sc.cycles.device='GPU'; return
        except Exception: pass
SRC={'sponsor':('zip-atelier/sponsor/sponsor.blend',(1200,640)),'bay':('zip-atelier/locker/locker.blend',(900,1260)),'reveal':('zip-v2/Reveal/Reveal.blend',(1080,1920)),'teams':('zip-atelier/tunnel/Teams.blend',(900,1260)),'bye':('zip-atelier/tunnel/Teams.blend',(1200,860)),'gate':('zip-atelier/tunnel/Teams.blend',(900,1260)),'gone':('zip-atelier/tunnel/Teams.blend',(1200,860)),'lineup':('zip-atelier/lineup/lineup.blend',(900,1260))}
base=lambda m:m.name.split('.')[0]
def box(o):
    q=[o.matrix_world@Vector(c) for c in o.bound_box]; return sum(q,Vector())/8
def flat(m,v,rough=None):
    m.use_nodes=True
    for n in m.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':
            i=n.inputs['Base Color']
            for l in list(i.links): m.node_tree.links.remove(l)
            i.default_value=(v,v,v,1)
def jersey():
    with bpy.data.libraries.load(f"{S}/zip-v2/KitV2/KitV2.blend") as (a,b): b.objects=['Match jersey']
    o=b.objects[0]; bpy.context.scene.collection.objects.link(o); o.animation_data_clear(); return o
def mid(o,z):
    bpy.context.view_layer.update(); o.location.z+=z-box(o).z
def look(c,p,t,lens):
    c.animation_data_clear(); c.parent=None
    for k in list(c.constraints): c.constraints.remove(k)
    c.location=p; c.rotation_mode='XYZ'; c.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); c.data.lens=lens; c.data.dof.use_dof=False; c.data.sensor_fit='AUTO'
for s in only:
    f,(w,h)=SRC[s]; bpy.ops.wm.open_mainfile(filepath=f"{S}/{f}",use_scripts=False); sc=bpy.context.scene; r=sc.render
    cam=sorted([o for o in bpy.data.objects if o.type=='CAMERA'],key=lambda o:o.name)
    sc.frame_set({'reveal':60,'teams':44,'bye':44}.get(s,1)); part={}; crop=None
    for o in bpy.data.objects:
        if o.name.startswith('Crest') or o.type=='FONT' or (o.type=='MESH' and any(m.material and base(m.material).startswith('Club crest') for m in o.material_slots)): o.hide_render=True
    if s=='sponsor':
        for o in bpy.data.objects:
            if o.type=='MESH' and (o.name.startswith('Shirt') or (o.name.startswith('Lathe') and box(o).z>1.3)): o.hide_render=True
        for o in bpy.data.objects:
            if o.type in('MESH','CURVE') and box(o).z>1.35 and abs(box(o).x)<.45 and abs(box(o).y)<.25 and max(o.dimensions)<.75 : o.hide_render=True
        j=jersey(); j.location=(0,0,1.72); j.rotation_euler=(0,0,0); mid(j,1.74); sc.camera=cam[0]; look(cam[0],(-.4,-2.75,1.74),(-.4,0,1.74),50)
    if s=='bay':
        b=next(o for o in bpy.data.objects if o.name.startswith('Bay 1 ')); kids=[o for o in b.children_recursive]; sh=next(o for o in kids if o.name.startswith('Shirt')); c=box(sh); print('@@ shirt',c,sh.dimensions)
        for o in kids:
            d=box(o)-c
            if o.type in('MESH','CURVE') and any(m.material and base(m.material) in('Knit','Dynamo') for m in o.material_slots) and abs(d.z)<.62 and Vector((d.x,d.y)).length<.6: o.hide_render=True
            elif o.type!='FONT': print('@@ bay',o.name,[m.material.name for m in o.material_slots if m.material],[round(v,2) for v in box(o)],[round(v,2) for v in o.dimensions])
        j=jersey(); j.scale=(1.3,)*3; j.location=(c.x,c.y,c.z+.06); a=math.atan2(c.x,c.y); j.rotation_euler=(0,0,math.pi-a); mid(j,1.86)
        rt=Vector((math.cos(a),-math.sin(a),0))*.3; j.location+=rt
        for o in kids:
            d=box(o)-c
            if o.type in('MESH','CURVE') and Vector((d.x,d.y)).length<.3 and .2<d.z<.75 and max(o.dimensions)<.6: print('@@ hang',o.name,[round(v,2) for v in o.dimensions]); m=o.matrix_world.copy(); m.translation+=rt; o.matrix_world=m
        sc.camera=cam[0]; look(cam[0],(0,0,1.62),(c.x,c.y,1.62+.02),42)
    if s=='reveal':
        crop=(.40,.86)
        for o in bpy.data.objects:
            if 'Hair' in o.name: o.hide_render=True
    if s in('gate','gone'):
        for o in bpy.data.objects:
            if o.name.startswith('JG_') and o.type!='ARMATURE': o.hide_render=True
        sc.camera=cam[3]; look(cam[3],(0,-3.0 if s=='gate' else -3.5,1.5),(0,3,1.36),22 if s=='gate' else 27)
    if s in('teams','bye'):
        for o in bpy.data.objects:
            if o.name.startswith('JG_Player'):
                n=int(o.name[-3:]); part[o.name]=(0,1,0) if n%2 else (0,0,1)
                for sl in o.material_slots:
                    k=base(sl.material)
                    if k in('shirt','socks'): flat(sl.material,.66)
                    elif k=='shorts': flat(sl.material,.09)
            if s=='bye' and (o.name.startswith('JG_')) and o.type!='ARMATURE':
                root=o
                while root.parent: root=root.parent
                if root.name!='Lane': o.hide_render=True
        if s=='bye':
            e=bpy.data.objects['Lane']; e.animation_data_clear(); e.location=(.42,-.6,e.location.z)
        sc.camera=cam[3]; look(cam[3],(0,-3.0 if s=='teams' else -3.5,1.5),(0,3,1.36),22 if s=='teams' else 27)
    if s=='lineup':
        sc.camera=cam[3]
        for o in bpy.data.objects:
            if o.type=='MESH' and any(m.material and base(m.material)=='Ivory' for m in o.material_slots): o.hide_render=True
    for m in bpy.data.materials:
        k=base(m)
        if k=='Dynamo': flat(m,.62)
        elif k in('front','back') and s in('sponsor','bay','reveal'): flat(m,.72)
        elif k=='Woven indigo': flat(m,.3)
        elif k=='Midnight leather' and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED' and not n.inputs['Base Color'].links:
                    v=n.inputs['Base Color'].default_value; g=(v[0]+v[1]+v[2])/3; n.inputs['Base Color'].default_value=(g*.92,g*.97,g*1.15,1)
    r.engine='CYCLES'; gpu(sc); sc.cycles.samples=smp; sc.cycles.use_denoising=True; r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; r.image_settings.file_format='PNG'; r.use_motion_blur=False
    if crop: r.use_border=True; r.use_crop_to_border=True; r.border_min_x=0; r.border_max_x=1; r.border_min_y=1-crop[1]; r.border_max_y=1-crop[0]
    r.filepath=f"{S}/rn3/{s}.png"; bpy.ops.render.render(write_still=True)
    M={}
    def em(c):
        if c not in M:
            m=bpy.data.materials.new('mask'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); q=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],q.inputs[0]); M[c]=m
        return M[c]
    todo=[]
    for o in bpy.data.objects:
        if o.type=='LIGHT': o.hide_render=True
        for i,sl in enumerate(getattr(o,'material_slots',[])):
            if not sl.material: continue
            k=base(sl.material); c=(0,0,0)
            if o.name.startswith('Match jersey'): c=(0,1,0) if k in('front','back') else (0,0,1) if k=='Dynamo' else c
            elif o.name in part: c=part[o.name] if k in('shirt','socks') else c
            elif k in('Dynamo','Woven indigo') : c=(1,0,0)
            todo.append((sl,o,c))
    for sl,o,c in todo: 
        sl.link='OBJECT'; sl.material=em(c)
    sc.world=None; sc.cycles.samples=24; sc.cycles.use_denoising=False; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=0; sc.view_settings.gamma=1; sc.use_nodes=False
    r.filepath=f"{S}/rn3/{s}-m.png"; bpy.ops.render.render(write_still=True); print('@@ готово',s)
