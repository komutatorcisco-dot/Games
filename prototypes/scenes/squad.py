# Игрок из набора ChatGPT (V3/Squad.blend, сам он из prototypes/shot/assets/player.glb) → два лёгких файла для карьеры.
# blender -b --factory-startup --disable-autoexec -P squad.py -- <Squad.blend> <папка выхода>
import bpy,sys
src,out=sys.argv[-2:]
CUT={'hi':dict(Ch38_Hair=.5,Ch38_Shoes=.45,Ch38_Shorts=.45,Ch38_Shirt=.7),'lo':dict(Ch38_Body=.3,Ch38_Hair=.12,Ch38_Shoes=.15,Ch38_Shorts=.14,Ch38_Shirt=.3,Ch38_Socks=.5)}
TEX={'hi':{'Ch38_1001_Diffuse':1024,'Ch38_1001_Normal':512,'Ch38_1002_Diffuse':256},'lo':{'Ch38_1001_Diffuse':256}}
for k in ('hi','lo'):
    bpy.ops.wm.open_mainfile(filepath=src,use_scripts=False)
    for m in bpy.data.materials:
        t=m.node_tree
        for n in list(t.nodes):
            if n.type=='TEX_IMAGE' and n.image and n.image.name.split('.')[0] not in TEX[k]: t.nodes.remove(n)
        for n in list(t.nodes):
            if n.type in('MATH','SEPARATE_COLOR') or (n.type=='NORMAL_MAP' and not n.inputs['Color'].links): t.nodes.remove(n)
    for i in bpy.data.images:
        if i.name in TEX[k]: i.scale(TEX[k][i.name],TEX[k][i.name])
    for o in list(bpy.data.objects):
        if o.type!='MESH': continue
        if k=='lo':
            if o.name=='Ch38_Eyelashes': bpy.data.objects.remove(o,do_unlink=True); continue
            if o.data.shape_keys: o.shape_key_clear()
        r=CUT[k].get(o.name)
        if r:
            bpy.context.view_layer.objects.active=o
            m=o.modifiers.new('d','DECIMATE'); m.ratio=r; bpy.ops.object.modifier_move_to_index(modifier='d',index=0); bpy.ops.object.modifier_apply(modifier='d')
        print('@@',k,o.name,len(o.data.polygons))
    bpy.ops.export_scene.gltf(filepath=f'{out}/squad-{k}.glb',export_format='GLB',export_animations=True,export_animation_mode='SCENE',export_frame_range=True,export_force_sampling=True,export_image_format='WEBP',export_image_quality=82,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=13)
