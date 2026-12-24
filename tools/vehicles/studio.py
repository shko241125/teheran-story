"""Batch visual validation of original vehicle graphics in a neutral studio.

blender -b -t 1 --factory-startup --python-exit-code 1 -P studio.py -- \
  --file art/vehicles/hatch.blend --out art/vehicles/review/hatch

Add --lineup to inspect the three uncompressed cars side-by-side at
their true relative sizes. The starting file must be hatch.glb.
"""
import bpy,sys,math,argparse
from pathlib import Path
from mathutils import Vector as V
from PIL import Image,ImageDraw

ap=argparse.ArgumentParser()
ap.add_argument('--file',type=Path,required=True)
ap.add_argument('--out',type=Path,required=True)
ap.add_argument('--samples',type=int,default=4)
ap.add_argument('--threads',type=int,default=1)
ap.add_argument('--width',type=int,default=640)
ap.add_argument('--views',nargs='+',default=['back','chase','side','front','head','roof','door','rim'])
ap.add_argument('--double-sided',action='store_true',help='Allow rear-facing polygons normally culled in the game.')
ap.add_argument('--driver',type=Path,help='Optional uncompressed Isol glTF, previewed in the Drive action.')
ap.add_argument('--lineup',action='store_true',help='Stage the fleet at true relative scale.')
args=ap.parse_args(sys.argv[sys.argv.index('--')+1:])
args.out=args.out.resolve();args.out.mkdir(parents=True,exist_ok=True)
if args.file.suffix=='.blend':
    bpy.ops.wm.open_mainfile(filepath=str(args.file.resolve()))
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.file.resolve()))
k=args.file.stem.split('-')[0]
l,h={'hatch':(4.08,1.50),'sport':(4.78,1.43),'van':(5.05,2.02)}[k]
scene=bpy.context.scene
def linked(data,name,loc):
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj);obj.location=loc;return obj
def aim(obj,target):
    obj.rotation_euler=(V(target)-obj.location).to_track_quat('-Z','Y').to_euler()
driver=bpy.data.objects.get('seat_driver')
hip=driver.location.copy() if driver else V((-.39,.07,.505))
if args.driver:
    if not driver:raise ValueError('The traffic variant has no articulated cabin.')
    bpy.ops.import_scene.gltf(filepath=str(args.driver.resolve()))
    rig=bpy.data.objects['isol_Rig']
    rig.animation_data.action=next(ac for ac in bpy.data.actions if ac.name.startswith('Drive'))
    bpy.data.objects['Backpack'].hide_render=True
    rig.location+=hip-V((0,0,.932))
    scene.frame_set(3)
    # Created by tools/vehicles/belt.ts from the shipped seat and torso
    # coordinates. Keep every clip aligned with the interactive game.
    belt=args.file.parent/'seatbelt.json'
    if belt.exists():
        import json
        data=json.loads(belt.read_text())[k]
        woven=bpy.data.meshes.new('Webbing')
        woven.from_pydata(data['points'],[],[f[:3] for f in data['faces']])
        mesh=linked(woven,'Three point belt',hip)
        shades={}
        for face,poly in zip(data['faces'],woven.polygons):
            key=tuple(face[3])
            if key not in shades:
                mat=bpy.data.materials.new('Webbing '+str(len(shades)))
                mat.use_nodes=True
                shader=mat.node_tree.nodes.get('Principled BSDF')
                shader.inputs['Base Color'].default_value=(*key,1)
                shader.inputs['Roughness'].default_value=.89
                shades[key]=len(shades)
                mesh.data.materials.append(mat)
            poly.material_index=shades[key]
            poly.use_smooth=True
        woven.update()
if args.lineup:
    if args.file.name!='hatch.glb':raise ValueError('Use the uncompressed hatch.glb as the starting file.')
    dirs=[('hatch',(-.04,-1.61,0),-30),('sport',(-4.38,1.63,0),212),('van',(4.31,1.94,0),146)]
    for idx,(model,loc,heading) in enumerate(dirs):
        old=set(scene.objects) if idx else set()
        if idx:bpy.ops.import_scene.gltf(filepath=str(args.file.with_name(model+'.glb').resolve()))
        parents=[o for o in scene.objects if o not in old and o.parent is None]
        root=linked(None,'Review '+model,loc)
        for obj in parents:obj.parent=root
        root.rotation_euler.z=math.radians(heading)
    args.views=['lineup']
parts=[o for o in scene.objects if o.type=='MESH' and o.name not in ('Backpack','Isol')]
if not args.double_sided:
    # Cycles ignores regular backface culling. Emulate the glTF default
    # to check exterior and interior surfaces before releasing the mesh.
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.use_backface_culling:continue
        tree=mat.node_tree
        for out in list(tree.nodes):
            if out.type!='OUTPUT_MATERIAL' or not out.inputs['Surface'].is_linked:continue
            src=out.inputs['Surface'].links[0].from_socket
            mix=tree.nodes.new('ShaderNodeMixShader')
            geometry=tree.nodes.new('ShaderNodeNewGeometry')
            clear=tree.nodes.new('ShaderNodeBsdfTransparent')
            tree.links.new(geometry.outputs['Backfacing'],mix.inputs[0])
            tree.links.new(src,mix.inputs[1]);tree.links.new(clear.outputs[0],mix.inputs[2])
            tree.links.new(mix.outputs[0],out.inputs['Surface'])
scene.render.engine='CYCLES'
scene.cycles.device='CPU';scene.cycles.samples=args.samples
scene.cycles.use_denoising=False
scene.cycles.max_bounces=5;scene.cycles.transparent_max_bounces=6
scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=3
scene.cycles.use_adaptive_sampling=False;scene.cycles.sample_clamp_indirect=3.
scene.cycles.caustics_reflective=False;scene.cycles.caustics_refractive=False
scene.render.resolution_x=args.width;scene.render.resolution_y=round(args.width*(.49 if args.lineup else .625));scene.render.resolution_percentage=100
scene.render.threads_mode='FIXED';scene.render.threads=max(1,args.threads)
scene.render.use_persistent_data=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
scene.world=bpy.data.worlds.new('Soft daylight');scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.68,.77,.9,1);bg.inputs[1].default_value=.39
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
def area(loc,target,size,shape=(1.,1.,1.),power=300):
    a=bpy.data.lights.new('Studio panel','AREA');a.shape='RECTANGLE';a.color=shape
    a.energy=power*(.8 if args.lineup else 1);a.size=size[0];a.size_y=size[1]
    ob=linked(a,'panel',loc);aim(ob,target)
    return ob
area((-4.2,2.4,5.9),(0,0,.8),(4.4,3.1),(1,.93,.81),720)
area((4,.1,3.8),(0,0,1),(2.3,5.7),(.73,.86,1.),460)
area((-1,-4,3.6),(0,0,.8),(5.,1.9),(1,.96,.86),320)
area((0,.5,6.4),(0,0,0),(1.1,4.2),(1,.99,.94),300)
# Fill the otherwise unlit passenger compartment only on close-ups.
side_fill=area(hip+V((-1.31,.036,.66)),hip+V((0,.1,.26)),(.84,.67),(1,.91,.82),38)
roof_fill=area(hip+V((.23,.34,.696)),hip+V((0,.23,.31)),(.37,.25),(.82,.91,1.),5.6)
if args.lineup:
    area((-5.9,-.7,4.5),(-3.5,1,.9),(2.1,5.8),(.68,.79,1),390)
    area((6.3,-.1,5.2),(3,1.5,.8),(2.2,5.9),(1,.89,.73),500)
    area((0,6.8,5),(0,1,1),(9.5,1.7),(.75,.89,1),1080)
bpy.ops.mesh.primitive_plane_add(size=230,location=(0,0,-.002))
floor=bpy.context.object
m=bpy.data.materials.new('Basalt floor');m.use_nodes=True
nd=m.node_tree.nodes.get('Principled BSDF')
nd.inputs['Base Color'].default_value=(.068,.084,.108,1) if args.lineup else (.165,.185,.215,1)
nd.inputs['Roughness'].default_value=.34 if args.lineup else .46
floor.data.materials.append(m)
cam=linked(bpy.data.cameras.new('Review camera'),'camera',(0,0,0));scene.camera=cam
scale=(l/4.08)**.82
wheel_pos=bpy.data.objects.get('wheel_FL')
wh=wheel_pos.location.copy() if wheel_pos else V((-.753,1.22,.325))
pose={
    'lineup':((-.12,-17.8,5.65),(0,0,.78),48),
    'back':((-4.8,-6.60,2.70),(0,-.1,h*.46),61),
    'chase':((.0,-7.28,3.03),(0,-.48,h*.46),49),
    'side':((-8.45,.06,1.23),(0,0,h*.46),60),
    'front':((4.65,6.75,2.61),(0,.11,h*.43),61),
    'head':((0,6.75,1.26),(0,.22,h*.45),78),
    'roof':((-1.29,-2.74,8.4),(0,0,h*.42),51),
    'door':((-5.2,-5.92,2.95),(-.45,-.05,h*.47),55),
    'rim':((wh+V((-2.58,.55,.46)))/scale,wh+V((-.1,0,.063)),57),
    'steer':((wh+V((-2.67,-.93,.54)))/scale,wh+V((-.1,0,.063)),54),
    'cab':((hip+V((-1.86,-.49,.48)))/scale,hip+V((0,.156,.285)),36),
    'hands':((hip+V((.743,.164,.619)))/scale,hip+V((0,.435,.315)),24),
    'rear':((0,-5.17,1.08),(0,-1.17,.78),57),
    'tail':((2.95,-5.74,1.58),(0,-.45,.755),57),
    'bird':((-4.3,3.65,5.05),(0,0,.652),51)}
shots=[]
for v in args.views:
    side_fill.hide_render=v not in ('cab','hands')
    roof_fill.hide_render=v not in ('cab','hands')
    left=bpy.data.objects.get('door_L')
    if left:
        left.rotation_mode='XYZ'
        left.rotation_euler.z=math.radians(-62 if v in ('door','cab') else 0)
    for corner in ['FL','FR','RL','RR']:
        w=bpy.data.objects.get('wheel_'+corner)
        fixed=bpy.data.objects.get('caliper_'+corner)
        if not w or not fixed:continue
        turn=.672 if v=='steer' and corner[0]=='F' else 0
        roll=-1.86 if v=='steer' else 0
        w.rotation_mode='XYZ';w.rotation_euler=(roll,0,turn)
        fixed.rotation_mode='XYZ';fixed.rotation_euler=(-roll,0,0)
    pos,at,focal=pose[v]
    cam.location=(pos[0]*scale,pos[1]*scale,pos[2]*scale)
    aim(cam,at);cam.data.lens=focal;cam.data.clip_start=.04
    cam.data.shift_x=0;cam.data.shift_y=0
    bpy.context.view_layer.update()
    if v not in ('rim','steer','cab','hands'):
        # Project actual model geometry. A fixed horizontal-angle constraint
        # alone loses the lower bumper in the chase view of the van.
        points=[]
        inv=cam.matrix_world.inverted()
        for part in parts:
            transform=inv@part.matrix_world
            for vert in part.data.vertices:
                pos=transform@vert.co
                if pos.z<-.01:points.append((pos.x/-pos.z,pos.y/-pos.z))
        xlo=min(t[0] for t in points);xhi=max(t[0] for t in points)
        ylo=min(t[1] for t in points);yhi=max(t[1] for t in points)
        aspect=scene.render.resolution_y/scene.render.resolution_x
        fill=33.5 if args.lineup else 32.
        cam.data.lens=min(fill/(xhi-xlo),fill*aspect/(yhi-ylo))
        cam.data.shift_x=(xhi+xlo)*.5*cam.data.lens/36
        cam.data.shift_y=(yhi+ylo)*.5*cam.data.lens/36
    scene.render.filepath=str(args.out/(v+'.png'))
    bpy.ops.render.render(write_still=True)
    shots.append((v,scene.render.filepath))
    if len(args.views)==1:continue
    w=scene.render.resolution_x;ht=scene.render.resolution_y
    sheet=Image.new('RGB',(2*w,((len(shots)+1)//2)*ht),'#1a2026')
    draw=ImageDraw.Draw(sheet)
    for i,(name,path) in enumerate(shots):
        im=Image.open(path);x=i%2*w;y=i//2*ht;sheet.paste(im,(x,y))
        draw.rectangle((x+6,y+6,x+70,y+22),fill='#171b21')
        draw.text((x+10,y+7),name.upper(),fill='#e6e9ea')
    sheet.save(args.out/'contact.jpg',quality=94)
