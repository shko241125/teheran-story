"""Bake CC0 foliage at three azimuths for roadside tree cards. Run in Blender."""
from pathlib import Path
import os,sys,math,json
import bpy
from mathutils import Vector
src=Path(os.getenv('CITY_DATA','/workspace/data'))/'trees'
dest=src/'lod'
dest.mkdir(exist_ok=True)
for key in ['tree_small_02','island_tree_02']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 scene=bpy.context.scene
 bpy.ops.import_scene.gltf(filepath=str(src/key/(key+'.gltf')))
 meshes=[m for m in scene.objects if m.type=='MESH']
 bb=[m.matrix_world @ Vector(p) for m in meshes for p in m.bound_box]
 mins=[min(v[k] for v in bb) for k in range(3)]
 maxs=[max(v[k] for v in bb) for k in range(3)]
 center=Vector([(a+b)/2 for a,b in zip(mins,maxs)])
 dia=max((b-a) for a,b in zip(mins,maxs))*1.16
 print('Tree',key,'meshes',[(v.name,len(v.data.polygons)) for v in meshes],mins,maxs,'dia',dia,flush=True)
 scene.render.engine='CYCLES'
 scene.cycles.samples=20
 scene.cycles.max_bounces=2
 scene.cycles.use_denoising=False
 scene.cycles.transparent_max_bounces=3
 scene.render.resolution_x=768;scene.render.resolution_y=768;scene.render.resolution_percentage=100
 scene.render.image_settings.file_format='PNG'
 scene.render.image_settings.color_mode='RGBA'
 scene.render.film_transparent=True
 scene.world=bpy.data.worlds.new('Sky');scene.world.use_nodes=True
 scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.82,.93,1,1)
 scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.68
 bpy.ops.object.light_add(type='SUN')
 sun=bpy.context.object
 sun.data.energy=3.95;sun.data.angle=.19
 sun.rotation_euler=Vector((.32,.69,-1.18)).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add()
 cam=scene.camera=bpy.context.object
 cam.data.type='ORTHO';cam.data.ortho_scale=dia;cam.data.clip_end=400
 for i in range(3):
  yaw=i*math.pi/3
  cam.location=center+Vector((math.sin(yaw),-math.cos(yaw),-.012))*dia*2.1
  cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
  scene.render.filepath=str(dest/(key+'-'+str(i)+'.png'))
  bpy.ops.render.render(write_still=True)
 (dest/(key+'.json')).write_text(json.dumps(dict(diameter=dia,min=mins,max=maxs)))

