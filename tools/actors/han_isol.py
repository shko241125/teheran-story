"""Adapt the supplied han_isol.glb in Blender. Work in mm, +Y forward.

The measurements and UV landmarks below are specific to this file. Read only
the packed vertex/index buffers and image. Keep the user's source untouched.
"""
import argparse
import hashlib
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
import bmesh
import numpy as np
from math import sin,cos
from mathutils.bvhtree import BVHTree
from han_eyes import socket,eyes
from actor_geometry import Mesh,V,curve,smooth,gauss,wmix,series,material,clamp,tint
from actor_glb import read_glb
from actor_motion import rest_skeleton,build_rig,animate,TIMINGS,side
from actor_expression import rig as facial_rig
from isol_workwear import torso_w,arm_w
from isol_uniform import leg_w
from offshift import thumb_rig
import han_grip
from fit_isol import author_view
from make_actors import export

DIGEST='5ed28f04ac3807b9eab07919cfa66b780fe158021ba9e24b789bf8033d33001b'

def surface(path,out):
    if hashlib.sha256(path.read_bytes()).hexdigest()!=DIGEST:
        raise ValueError('Use the original han_isol.glb. Landmarks are specific to this mesh.')
    doc,buf=read_glb(path)
    def view(i):
        v=doc['bufferViews'][i]
        off=v.get('byteOffset',0)
        return buf[off:off+v['byteLength']]
    def values(i):
        a=doc['accessors'][i]
        dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']),dtype=dtype).reshape(a['count'],-1)
    prim=doc['meshes'][0]['primitives'][0]
    pos=values(prim['attributes']['POSITION'])[:,[0,2,1]]*[1000,-1000,1000]
    uv=values(prim['attributes']['TEXCOORD_0']).copy()
    uv[:,1]=1-uv[:,1]
    tri=values(prim['indices']).reshape(-1,3)
    # Collapse on the continuous surface. UVs remain per corner, including
    # seams. Prefer keeping the lips, eyes and fingers over flat fabric.
    unique,ids=np.unique(pos,axis=0,return_inverse=True)
    geo=bpy.data.meshes.new('Source surface')
    geo.from_pydata(unique.tolist(),[],ids.reshape(-1)[tri].tolist())
    layer=geo.uv_layers.new(name='Source UV')
    layer.data.foreach_set('uv',uv[tri].ravel())
    geo.update()
    obj=bpy.data.objects.new('Source surface',geo)
    bpy.context.collection.objects.link(obj)
    priority=obj.vertex_groups.new(name='Reduction')
    for i,(x,y,z) in enumerate(unique):
        if z>1462 and y>44 and abs(x)<70:priority.add([i],.18,'REPLACE')
        elif z<924 and abs(x)>390:priority.add([i],.48,'REPLACE')
        else:priority.add([i],1.,'REPLACE')
    dec=obj.modifiers.new('Cloth reduction','DECIMATE')
    dec.ratio=.40
    dec.vertex_group=priority.name
    dec.vertex_group_factor=1
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.modifier_apply(modifier=dec.name)
    bm=bmesh.new()
    bm.from_mesh(geo)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(geo)
    band=[f for f in bm.faces if any(abs(v.co.x)<35 and v.co.y>68 and abs(v.co.z-1493)<12 for v in f.verts)]
    edges=set(e for f in band for e in f.edges)
    print('mouth faces',len(band),flush=True)
    bmesh.ops.bisect_plane(bm,geom=band+list(edges)+list(set(v for e in edges for v in e.verts)),dist=.0001,
                           plane_co=(0,0,1493),plane_no=(0,0,1))
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    bm.verts.index_update()
    bm.normal_update()
    print('Reduced surface',len(bm.verts),len(bm.faces),flush=True)
    tmp=out/'han-color.jpg'
    with tmp.open('xb') as f:f.write(view(doc['images'][0]['bufferView']))
    try:
        image=bpy.data.images.load(str(tmp))
        image.pack()
        image.filepath_raw='//han-color.jpg'
    finally:
        tmp.unlink()
    return bm,image

# Source body measured at outsole, ankle, knee, waist, shoulders, chin,
# pupils and crown. Local depths remove the lean in the source rest pose.
HEIGHT=[(-2,0),(100,96),(480,506),(780,821),(872,923),(1000,1021),
        (1156,1185),(1344,1392),(1410,1450),(1460,1495),(1493,1526),
        (1566,1590),(1697,1710),(1700,1713)]
CENTER=[(0,-10),(100,-12),(268,-34),(384,-30),(480,-9),(620,0),
        (750,-8),(871,-14),(1024,22),(1150,26),(1240,23),(1350,-20),
        (1425,-34),(1490,-26),(1570,-24),(1698,-22)]
LEG=[(0,152),(130,150),(300,139),(480,110),(650,96),(780,91),(876,80)]

def headpoint(x,y,z):
    return V(((x+2.4)*.939,(y-24)*.936,1590+.91*(z-1566)))

def face_weight(x,y,z,upper):
    if y<40 or z>1618:return 'Head'
    ax=abs(x+2.4)
    suffix='R' if x>-2.4 else 'L'
    if z>1576:
        t=smooth(6,17,ax)*smooth(62,43,ax)*smooth(1576,1582,z)*smooth(1607,1594,z)
        return wmix('Head','FaceBrow'+suffix,t)
    # Fan the mouth corner's pull up the cheekbone. Keep both the
    # lower-lid margin and the nose stable. Socket vertices interpolate
    # these same weights, so the skin still joins during a smile.
    malar=.31*gauss(ax,35,12)*gauss(z,1535,17)
    malar*=smooth(9,22,ax)*smooth(52,74,y)*smooth(1559,1545,z)
    if z>1544:
        lid=gauss(ax,32,14)*smooth(1550,1558,z)*smooth(1565,1560,z)
        return wmix(wmix('Head','FaceLids',lid),'FaceSmile'+suffix,malar)
    w='Head'
    if not upper:
        w=wmix(w,'FaceJaw',smooth(58,25,ax)*smooth(36,77,y))
    else:
        w=wmix(w,'FaceLip',smooth(25,11,ax)*smooth(1514,1497,z))
    cheek=.15*gauss(ax,33,10)*gauss(z,1512,10)
    smile=smooth(3,21,ax)*smooth(46,21,ax)*gauss(z,1495,11)
    return wmix(w,'FaceSmile'+suffix,clamp(smile+cheek+malar*(1.-smile)))

def arm(x,y,z,s):
    # Repose each sleeve and centre its lower section on the new cuff.
    e=side(s)
    t=(x-157)*.546+(1339-z)*.838
    lateral=(x-157)*.838+(z-1339)*.546
    section=[(-70,174,5,1448,28),(0,185,0,1393,31),(254,220,-18,1093,31),
             (507,241,17,842,9),(593,241,23,752,4),(673,223,25,677,1)]
    cx,cy,h,d=curve(section,t)
    point=V((s*(cx+lateral*.92),cy+(y-d)*.96,h+lateral*.09))
    point.x+=s*7*smooth(345,478,t)
    point.y+=21*smooth(345,478,t)
    w=arm_w(point.z,s) if t<456 else series(t,[(464,'Forearm'+e),(530,'Hand'+e)])
    return point,w

def fitted(p,upper):
    x,y,z=p
    ax=abs(x);s=1 if x>0 else -1
    e=side(s)
    h=curve(HEIGHT,z)[0]
    depth=curve(CENTER,z)[0]
    point=V((x,y+depth,h))
    w=torso_w(h)
    if z<1004:
        spread=curve(LEG,z)[0]
        dest=curve([(0,100),(90,100),(506,95),(932,88)],h)[0]
        point.x+=s*(dest-spread)*smooth(838,626,z)
        point.y+=curve([(0,-9),(119,-11),(269,0),(480,14),(640,3),(866,0)],z)[0]
        w=leg_w(s,h,point.x) if h<963 else torso_w(h)
        if z<144:
            # Flatten the load-bearing pads. Preserve the rolled toe and
            # match the heel and toe pivot distances of the game skeleton.
            point.y=(y+14)*.987-14
            point.z=max(0,z-4.3)+.14
            point.z+=4.16*smooth(56,137,z)
            w=wmix('Foot'+e,'Sole'+e,smooth(75,134,point.y)) if h<113 else leg_w(s,h)
    if z>728 and z<1414 and ax>85:
        blend=smooth(99,169,ax)*smooth(1412,1368,z)
        if z<1280:
            if z<1215:blend=float(ax>=(205 if z<1130 else 165))
            else:blend=smooth(135,171,ax)
        if blend>0:
            target,wt=arm(ax,y,z,s)
            point=point.lerp(target,blend)
            point.z-=23*smooth(104,218,abs(point.x))*smooth(1252,1357,z)
            w=wmix(w,wt,blend)
    if z>=1392 or z>1190 and y<-81 and ax<62:
        # The ponytail is contiguous with the collar in the reconstruction.
        # Fade to the upper back at the contact and keep the tip flexible.
        cutoff=curve([(1190,-93),(1282,-98),(1330,-88),(1385,-66),(1427,-48),(1460,-41),(1538,-82)],z)[0]
        hair=smooth(cutoff+3,cutoff-13,y)*smooth(67,43,ax)*smooth(1190,1203,z)
        if z>=1392:
            head=smooth(1402,1462,z)
            point=point.lerp(headpoint(x,y,z),head)
            w=series(z,[(1392,'Chest'),(1422,'Neck'),(1463,'Head')])
            if z>=1452:w=wmix(w,face_weight(x,y,z,upper),smooth(1452,1466,z))
        if hair>.001:
            point.y-=hair*(16*smooth(1434,1270,z)+7*smooth(1500,1380,z))
            tail=wmix('TailTip','Tail',smooth(1360,1514,z))
            tail=wmix(tail,'Head',smooth(1486,1554,z))
            w=wmix(w,wmix(tail,'Chest',.66*smooth(1460,1310,z)),hair)
    if isinstance(w,dict) and len(w)>4:
        w=dict(sorted(w.items(),key=lambda i:-i[1])[:4])
        w={k:v/sum(w.values()) for k,v in w.items()}
    return point,w

def bind(mesh,bm):
    uv=bm.loops.layers.uv.active
    vertmap={};same={};row={}
    for face in bm.faces:
        if han_grip.trim(face):continue
        ids=[]
        for loop in face.loops:
            v=loop.vert
            x,y,z=v.co
            seam=abs(z-1493)<.001 and abs(x+2.4)<21.8 and y>85
            upper=face.calc_center_median().z>1493 if seam else z>=1493
            tex=tuple(loop[uv].uv)
            key=v.index,tex,upper
            if key not in vertmap:
                p,w=fitted(v.co,upper)
                socket(p)
                if seam:
                    p.z+=(.02 if upper else -.02)*smooth(21.8,16,abs(x+2.4))
                # Preserve the atlas. Tone down projection bleed near the
                # hairline and the underside of the gathered hair.
                hair=smooth(-55,-112,y)*smooth(1186,1230,z)*smooth(1575,1510,z)
                tone=tint('ffffff','c9b9b5',hair*.67)
                temple=smooth(53,67,abs(x))*smooth(1570,1591,z)*smooth(1642,1621,z)*smooth(89,65,y)
                tone=tint(tone,'b3a499',temple*.55)
                # Remove the pale collar that was projected up the nape.
                # The source hairline runs down and back above the ears.
                nape=smooth(1427,1448,z)*smooth(1476,1455,z)*smooth(-22,-44,y)*smooth(-80,-53,y)
                tone=tint(tone,'b59282',nape)
                swept=smooth(1571,1587,z-.63*(y-35))*smooth(1646,1616,z)
                swept*=smooth(46,62,abs(x))*smooth(16,31,y)*smooth(96,72,y)
                tone=tint(tone,'978777',swept*.46)
                idx=mesh.pt(p,w,tone,tex)
                vertmap[key]=idx
                same.setdefault((v.index,upper),[]).append(idx)
                if seam:row.setdefault(x,{})[upper]=idx
            ids.append(vertmap[key])
        mesh.poly(ids,'Atlas')
    # Avoid specular seams at UV islands by sharing normals after repose.
    if any(len(part)>1 for part in same.values()):
        normals=[V() for _ in mesh.verts]
        for a,b,c in mesh.faces:
            n=(mesh.verts[b]-mesh.verts[a]).cross(mesh.verts[c]-mesh.verts[a])
            for k in (a,b,c):normals[k]+=n
        for part in same.values():
            if len(part)>1:
                avg=sum((normals[k] for k in part),V()).normalized()
                for k in part:mesh.normal_targets[k]=(avg,1)
    mesh.track('supplied surface')
    lip=[pair for x,pair in sorted(row.items()) if len(pair)==2]
    print('Lip samples',len(lip),'row',len(row),flush=True)
    assert len(lip)>=9
    layers=[[] for _ in range(4)]
    for pair in lip:
        top,base=pair[True],pair[False]
        a,b=mesh.verts[top],mesh.verts[base]
        wh,wl=mesh.weights[top],mesh.weights[base]
        layers[0].append(mesh.pt(b,wl,'682d32'))
        layers[1].append(mesh.pt(b+V((0,-6,-1)),wl,'39171c'))
        layers[2].append(mesh.pt(a+V((0,-6,1)),wh,'34161b'))
        layers[3].append(mesh.pt(a,wh,'713539'))
    mesh.grid(layers,False,mat='Detail')
    # Only the upper edges appear through the smile.
    for x in (-12,-6,0,6,12):
        p=min((mesh.verts[r[True]] for r in lip),key=lambda v:abs(v.x-x))
        mesh.ell((x,p.y-3.8,p.z-.43),(3.66,1.40,2.08),'Head','e8d8c9',10,5,'Detail')
    mesh.track('oral cavity')

def loose_hair(mesh,bm):
    # Trace the supplied hair volume from the occiput to the low tie and
    # out across the shoulders. The small free ends are separate strips
    # for the game's per-lock spring solver. The main volume stays skinned.
    tree=BVHTree.FromBMesh(bm)
    section=[(1200,-32,3),(1245,-15,24),(1300,-3,34),(1360,8,38),
             (1410,6,36),(1460,-2,31),(1490,-6,23),(1521,-6,15),(1550,-7,18)]
    for i in range(30):
        u=i/14.5-1
        phase=2.4*i
        rows=[]
        for k in range(39):
            t=k/38
            z=1557-t*(310+36*sin(phase)-17*abs(u))
            x,r=curve(section,z)
            x+=u*r+2.8*sin(t*9+phase)
            v=tree.ray_cast((x,-300,z),(0,1,0))[0]
            p,w=fitted(v,False)
            p.y-=(.8+1.15*sin(phase+t*10)+t*2.1)*smooth(0,.22,t)-.7
            radius=(.25+.42*(i%3==0))*(1-.88*t**5)
            c=tint('432822','926c51',.42+.19*sin(phase)+.14*sin(phase+t*7))
            rows.append([mesh.pt(p+V((s*radius,0,0)),w,c,((s+1)*.5,t)) for s in (-1,1)])
        mesh.grid(rows,False,mat='Locks')
    # Separate the silhouette from the opaque tail at the tie and lower
    # curve. Sweep each flyaway out and back, varying its length and tint.
    for s in (-1,1):
        for j in range(4):
            rows=[]
            for k in range(25):
                t=k/24
                phase=j*2.41+s*.67
                z=1557-t*(289+18*sin(phase))
                x,r=curve(section,z)
                x+=s*r*(.72+.051*j)+1.4*sin(phase+9*t)
                v=tree.ray_cast((x,-300,z),(0,1,0))[0]
                p,w=fitted(v,False)
                bow=sin(t*3.02)**1.4
                p.x+=s*bow*(3.2+1.92*j+2.8*sin(phase+8*t))
                p.y-=.45+bow*(3.8+2.9*cos(t*10+phase))
                c=tint('382224','956949',.4+.14*sin(phase+t*6))
                r=(.24+.047*j)*(1-.83*t**4)
                rows.append([mesh.pt(p+V((b*r,b*r*s*.68,0)),w,c,((b+1)*.5,t)) for b in (-1,1)])
            mesh.grid(rows,False,mat='Locks')
    # Short, finer strands cross the temples and end in front of the ears.
    for s in (-1,1):
        for j in range(9):
            rows=[]
            for k in range(26):
                t=k/25
                z=1641-(94+14*sin(j*2.27))*t
                y=74-50*smooth(-.1,.77,t)+j*1.16+2*sin(t*7+j)
                v=tree.ray_cast((s*180,y,z),(-s,0,0))[0]
                p=headpoint(*v)
                p.x+=s*(smooth(0,.4,t)*(1.36+.74*sin(5*t+j)+2*t**3)-.51)
                c=tint('5b3930','a17a65',.36+.24*cos(j*2.38))
                radius=(.32+.19*(j%3==1))*(1-.88*t**3)
                rows.append([mesh.pt(p+V((0,s*b*radius,0)),'Head',c,((b+1)*.5,t)) for b in (-1,1)])
            mesh.grid(rows,False,mat='Locks')
        # Overlap the temple UV seam with swept, fixed wisps. Their
        # combed roots follow Head, separate from the mobile long locks.
        for j in range(7):
            rows=[]
            for k in range(20):
                t=k/19
                y=80-60*t+2*sin(j+t*3)
                z=1610-29*t-6*sin(t*2.6)+1.73*j
                v=tree.ray_cast((s*180,y,z),(-s,0,0))[0]
                p=headpoint(*v)
                p.x+=s*(.2+.51*sin(t*3.14)+.33*cos(j+t*9))
                c=tint('3d2822','835e49',.31+.24*cos(j*2.7)+.16*sin(t*5))
                width=(.6+.66*(j%2))*sin(t*3.14+.001)**.65
                rows.append([mesh.pt(p+V((0,0,s*b*width)),'Head',c,((b+1)*.5,t)) for b in (-1,1)])
            mesh.grid(rows,False,mat='Locks')
    mesh.track('loose hair')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    out=args.output.resolve()
    out.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm,image=surface(args.source,out)
    table=rest_skeleton(True,True)
    thumb_rig(table,True)
    han_grip.finger_rig(table)
    rig=build_rig('isol-han',facial_rig(table))
    mesh=Mesh('Han_Isol')
    bind(mesh,bm)
    fingers=han_grip.hands(mesh,table)
    eyes(mesh,bm,image)
    loose_hair(mesh,bm)
    bm.free()
    mats={'Atlas':material('Han_Atlas',.77,color_tex=image),
          'Eyes':material('Han_Eyes',.49),'Detail':material('Han_Detail',.62),'Locks':material('Han_Locks',.58)}
    actor=mesh.realise(rig,mats)
    actor.data.validate(clean_customdata=False)
    actor.data.update()
    han_grip.pressure(actor,mesh,table,fingers)
    animate(rig,table,TIMINGS,han_grip.performance)
    export('isol-han',out,credit='Han Isol / supplied TripoSG asset adapted for Teheran-ro Blackout')
    author_view()
    bpy.context.view_layer.objects.active=actor
    actor.select_set(True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'isol-han.blend'),compress=True)

if __name__=='__main__':main()
