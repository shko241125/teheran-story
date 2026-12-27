"""Build and inspect the Teheran-ro cast.
Example:
blender -b --factory-startup -t 1 --python-exit-code 1 --python make_actors.py -- \
    --actor isol --save --export --inspect full:Idle:0:0 full:Run:7:155

Review frame numbers always use 30 Hz regardless of the stored sampling rate.
The output directory defaults to the caller's working directory. Authoring inputs
are the adjacent Python sources. Only the exported GLBs are required at runtime.
"""
import os, sys, argparse, json, struct
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from actor_geometry import *
import actor_expression as expression
from actor_motion import *
import actor_portrait as portrait

def new_cast(name,partial):
    hero=name in ('isol','isol-day')
    if name=='dawn-rider':
        from roadster import create
        return create(name)
    if name in ('minseo','taeseong'):
        from cast217 import create
        return create(name,partial)
    woman=name in ('isol','citizen_f')
    table=rest_skeleton(hero,hero)
    if name=='isol-day':
        from offshift import thumb_rig
        thumb_rig(table,True)
    rig=build_rig(name,expression.rig(table) if hero else table)
    if hero:
        from isol_workwear import textile_texture,textile_uv
        mats={'Weave':material('Isol_Weave',.81,color_tex=textile_texture(),repeat=True),'Tech':material('Isol_Tech',.42),
              'Skin':material('Isol_Skin',.63),'Metal':material('Isol_Alloy',.3,.62),
              'Hair':material('Isol_Hair',.55,color_tex=portrait.painted_fibres(isol=True)),**portrait.portrait_materials("Isol")}
        hero_body=Mesh("Isol")
        meshes=[hero_body]
        portrait.isol_head(hero_body,name=='isol')
        if not partial and name=='isol-day':
            from offshift import dress_day, coffee
            dress_day(hero_body)
            meshes.extend([coffee(1),coffee(-1)])
        elif not partial:
            from isol_workwear import dress_han
            pack=Mesh('Backpack')
            dress_han(hero_body,pack)
            meshes.append(pack)
        textile_uv(meshes)
    else:
        from citizen import pedestrian
        mats={'Shirt':material('Citizen_Shirt',.80),'Trousers':material('Citizen_Trousers',.8),
              'Weave':material('Citizen_Accessories',.7),'Portrait':material('Citizen_Portrait',.64,color_tex=portrait.painted_skin('woman' if woman else 'courier' if name=='courier' else 'man'))}
        body=Mesh('Citizen_F' if woman else 'Courier' if name=='courier' else 'Citizen_M')
        pedestrian(body,woman,name=='courier')
        meshes=[body]
    objects=[m.realise(rig,mats) for m in meshes]
    return rig,table,objects

def export(name,out,credit='Teheran-ro Blackout • original Seoul cast'):
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',
        export_copyright=credit,
        export_texcoords=True,export_normals=True,export_tangents=False,
        export_vertex_color='MATERIAL',export_materials='EXPORT',export_cameras=False,
        export_yup=True,export_animations=True,export_frame_range=False,export_frame_step=1,
        export_force_sampling=True,export_animation_mode='ACTIONS',export_optimize_animation_size=True,
        export_anim_single_armature=True,export_skins=True,export_all_influences=False,
        export_def_bones=False,export_morph=name=='isol-han',export_morph_normal=True,
        export_morph_animation=False,export_try_sparse_sk=False,export_try_omit_sparse_sk=False,export_lights=False,export_extras=False)
    from actor_glb import optimize
    optimize(out/(name+'.glb'))
    b=(out/(name+'.glb')).read_bytes()
    j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
    print('Export',name,'bytes',len(b),'clips',[a.get('name') for a in j.get('animations',[])],
          'skins',len(j.get('skins',[])), 'meshes',[(a['name'],len(a['primitives'])) for a in j['meshes']],
          'texture count',len(j.get('images',[])),flush=True)

def illuminate(scene,samples):
    scene.render.engine='CYCLES'
    scene.cycles.samples=samples
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=3
    scene.cycles.diffuse_bounces=2
    scene.cycles.glossy_bounces=2
    scene.render.threads_mode='FIXED';scene.render.threads=1
    scene.cycles.device='CPU'
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.film_transparent=False
    scene.view_settings.view_transform='AgX'
    try:scene.view_settings.look='AgX - Medium High Contrast'
    except:pass
    scene.view_settings.exposure=-.15
    scene.world=bpy.data.worlds.new('Day sky')
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes['Background']
    bg.inputs[0].default_value=(.45,.56,.67,1);bg.inputs[1].default_value=.82
    cam=bpy.data.cameras.new('Review Camera')
    cam.type='ORTHO';cam.clip_start=.01
    obj=bpy.data.objects.new('Review Camera',cam);scene.collection.objects.link(obj)
    scene.camera=obj
    def lamp(centre,energy,size,color):
        d=bpy.data.lights.new('Studio',type='AREA')
        d.shape='DISK';d.size=size;d.energy=energy;d.color=color
        ob=bpy.data.objects.new('Studio',d);scene.collection.objects.link(ob)
        ob.location=centre
        ob.rotation_euler=(V((0,0,1.18))-ob.location).to_track_quat('-Z','Y').to_euler()
    lamp((2.5,3.5,4.6),320,2.7,(1,.87,.74))
    lamp((-2.8,1.8,2.4),118,3.2,(.76,.86,1))
    lamp((.45,-2.8,3.1),245,2.2,(.92,.96,1))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.0015))
    floor=bpy.context.object
    m=bpy.data.materials.new('Review ground')
    m.diffuse_color=(.225,.295,.35,1)
    floor.data.materials.append(m)
    return obj

def inspect(name,dsc,rig,actions,objects,out,samples,width, imported=False):
    scene=bpy.context.scene
    camera=illuminate(scene,samples)
    for desc in dsc:
        kind,clip,frame,angle,*tilt=desc.split(':')
        if clip!='Base':
            rig.animation_data.action=actions[clip]
            scene.frame_set(round(float(frame)*scene.render.fps/HZ))
        else:
            rig.data.pose_position='REST'
        if clip!='Base':rig.data.pose_position='POSE'
        for obj in objects:
            if obj.name.startswith('Coffee'):obj.hide_render=clip not in ('Carry','Hold','Serve','Accept','Enjoy','Enjoying','Collect','Salute') or (obj.name=='CoffeeR' and (clip in ('Enjoy','Salute') or clip=='Serve' and float(frame)>=51)) or (clip=='Accept' and float(frame)<51)
            if obj.name.startswith('Backpack'):obj.hide_render=clip in ('Drive','Enter','Exit','Ride','Settle')
        zones={
           'coffee':(.822,.37,1.13,1),'grip':(.55,.41,1.166,1),'cane':(2.48,.51,.90,.818),'wrist':(.53,.34,.92,1),
           'face':(.353,.008,1.588,1),'head':(.443,-.030,1.56,1.02),
           'bust':(.843,-.02,1.33,1.14),'kit':(.687,-.04,1.29,1.06),
           'boot':(.615,.055,.252,1.04),'hip':(.761,-.01,.819,1.1),
           'full':(1.885,0,.864,1.85),'pose':(2.14,0,.864,1.35),
           'drive':(1.42,.284,1.099,1.07),'hand':(.482,.046,.828,1),
        }
        size,y,z,ratio=zones[kind]
        aspect=ratio
        scene.render.resolution_x=width;scene.render.resolution_y=round(width*aspect)
        a=radians(float(angle));e=radians(float(tilt[0]) if tilt else (1 if kind=='face' else 4.5))
        camera.data.ortho_scale=size
        centre=V((0,y,z))
        pos=V((sin(a)*cos(e),cos(a)*cos(e),sin(e)))*4
        camera.location=centre+pos
        camera.rotation_euler=(-pos).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(out/(name+'_'+desc.replace(':','_')+'.png'))
        bpy.ops.render.render(write_still=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--actor',choices=['dawn-rider','isol','isol-day','citizen','citizen_f','courier','minseo','taeseong'],default='isol')
    parser.add_argument('--partial',action='store_true')
    parser.add_argument('--save',action='store_true')
    parser.add_argument('--export',action='store_true')
    parser.add_argument('--out',type=Path,default=Path.cwd())
    parser.add_argument('--inspect',nargs='*',default=[])
    parser.add_argument('--width',type=int,default=470)
    parser.add_argument('--samples',type=int,default=6)
    parser.add_argument('--reload',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    out=args.out.resolve()
    out.mkdir(exist_ok=True,parents=True)
    names=TIMINGS if args.actor=='isol' else ('Idle','Walk','Ride')
    performance=pose
    if args.actor=='dawn-rider':
        from roadster import motions
        names,performance=motions()
    if args.actor=='isol-day':
        from offshift import motions
        names,performance=motions()
    if args.actor in ('minseo','taeseong'):
        from cast217 import motions
        names,performance=motions(args.actor)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if args.reload:
        bpy.context.scene.render.fps=HZ
        bpy.ops.import_scene.gltf(filepath=str(out/(args.actor+'.glb')))
        rig=next(ob for ob in bpy.data.objects if ob.type=='ARMATURE')
        objects=[ob for ob in bpy.data.objects if ob.type=='MESH']
        for tr in rig.animation_data.nla_tracks:tr.mute=True
        acts={key:next(ac for ac in bpy.data.actions if ac.name.startswith(key)) for key in names}
        print('reopened',[(ac.name,tuple(ac.frame_range)) for ac in acts.values()],flush=True)
    else:
        rig,table,objects=new_cast(args.actor,args.partial)
        acts=animate(rig,table,names,performance)
        for ob in bpy.context.selected_objects:ob.select_set(False)
        rig.select_set(True)
        bpy.context.view_layer.objects.active=rig
        if args.save:
            bpy.context.preferences.filepaths.save_version=0
            bpy.ops.wm.save_as_mainfile(filepath=str(out/(args.actor+'.blend')),compress=True)
        if args.export:export(args.actor,out)
    if args.inspect:inspect(args.actor,args.inspect,rig,acts,objects,out,args.samples,args.width,args.reload)
if __name__=='__main__':main()

