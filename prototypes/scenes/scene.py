# сцены Atelier/V2 без чужих эмблем и имён: клубный материал светло-серый (игра красит его в цвет клуба) + маска этого материала
import bpy,sys
S,only=sys.argv[-2],sys.argv[-1].split(',')
def gpu(sc):
    p=bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX','CUDA'):
        try:
            p.compute_device_type=t; p.get_devices()
            for d in p.devices: d.use=(d.type==t)
            sc.cycles.device='GPU'; return
        except Exception: pass
SRC={'office':('zip-atelier/office/office.blend',3,(900,1260),['Dynamo','Woven indigo']),'locker':('zip-atelier/locker/locker.blend',3,(900,1260),['Dynamo','Woven indigo']),'tunnel':('zip-atelier/tunnel/tunnel.blend',3,(900,1260),['Dynamo','Woven indigo']),
 'hall':('zip-atelier/hall/hall.blend',0,(1200,760),['Dynamo','Woven indigo']),'gear':('zip-atelier/gear/gear.blend',0,(1200,760),['Dynamo','Woven indigo']),'sign':('zip-atelier/sign/sign.blend',3,(900,1260),['Dynamo','Woven indigo']),
 'campus':('zip-v2/CampusV2/CampusV2.blend',-1,(1200,900),['Dynamo','Woven indigo'])}
for s in only:
    f,cam,(w,h),club=SRC[s]
    bpy.ops.wm.open_mainfile(filepath=f"{S}/{f}",use_scripts=False); sc=bpy.context.scene; r=sc.render
    if cam>=0:
        c=[o for o in bpy.data.objects if o.type=='CAMERA']; c.sort(key=lambda o:o.name); sc.camera=c[cam]
    else: sc.frame_set(int(sc.frame_start+(sc.frame_end-sc.frame_start)*.66))
    for o in bpy.data.objects:
        if o.name.startswith('Crest') or (o.type=='FONT' and not (s=='campus' and o.data.body in('АКАДЕМИЯ','МЕДЦЕНТР'))): o.hide_render=True
        elif s=='sign' and o.type in('MESH','CURVE') and (o.name.startswith('Shirt') or (lambda q:abs(sum(v.x for v in q)/8)<.72 and .0<sum(v.y for v in q)/8<.6 and sum(v.z for v in q)/8>1.25)([o.matrix_world@__import__('mathutils').Vector(c) for c in o.bound_box])): o.hide_render=True
        elif o.type=='MESH' and any(m.material and m.material.name.startswith('Club crest') for m in o.material_slots): o.hide_render=True
    for m in bpy.data.materials:
        if m.name.split('.')[0] in club and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED':
                    i=n.inputs['Base Color']
                    for l in list(i.links): m.node_tree.links.remove(l)
                    i.default_value=(.62,.62,.62,1) if m.name.startswith('Dynamo') else (.3,.3,.3,1)
        if m.name in('Midnight leather','Midnight leather.001') and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED' and not n.inputs['Base Color'].links:
                    v=n.inputs['Base Color'].default_value; g=(v[0]+v[1]+v[2])/3; n.inputs['Base Color'].default_value=(g*.92,g*.97,g*1.15,1)
    r.engine='CYCLES'; gpu(sc); sc.cycles.samples=160; sc.cycles.use_denoising=True; r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; r.image_settings.file_format='PNG'; r.use_motion_blur=False
    r.filepath=f"{S}/rn/{s}.png"; bpy.ops.render.render(write_still=True)
    if s=='locker': print('@@пол',[(o.name,[x.material.name for x in o.material_slots if x.material]) for o in bpy.data.objects if o.type=='MESH' and o.dimensions[0]>4][:8])
    # маска клубного цвета
    on=bpy.data.materials.new('on'); off=bpy.data.materials.new('off')
    for m,v in((on,1),(off,0)):
        m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(v,v,v,1); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0])
    for o in bpy.data.objects:
        if o.type=='LIGHT': o.hide_render=True
        for sl in getattr(o,'material_slots',[]): sl.material=on if sl.material and (sl.material.name.split('.')[0] in club or sl.material.name=='on') else off
    sc.world=None; sc.cycles.samples=24; sc.cycles.use_denoising=False; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=0; sc.use_nodes=False
    r.filepath=f"{S}/rn/{s}-m.png"; bpy.ops.render.render(write_still=True); print('@@ готово',s)
