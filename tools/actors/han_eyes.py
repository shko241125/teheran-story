"""Anatomical eyeballs for Han Isol in Blender millimetres (+Y forward).

The expression solver provides a shared gaze target, not an eye origin.
The vertex shader in han-eyes.ts uses these dimensions for the two pivots.
"""
from math import pi,sin,cos,asin,sqrt
from mathutils.bvhtree import BVHTree
from actor_geometry import V,clamp,smooth,tint,shade,wmix

CX,CY,CZ=28.9,55.95,1589.9
RX,RY,RZ=16.8,11.7,12.5
WIDTH=14.2


def surface(x,z):
    disc=1-((abs(x)-CX)/RX)**2-((z-CZ)/RZ)**2
    return CY+RY*sqrt(max(0,disc))


def bounds(x):
    t=(abs(x)-CX)/WIDTH
    arc=clamp(1-t*t)**.76
    seam=CZ-1.54+1.33*t
    return arc,seam+4.93*arc,seam-2.84*arc


def socket(p):
    # Recess the projected eye into the orbital cavity. No new UV seam
    # around the brow, tear duct or lower lid on the source skin.
    x,y,z=p
    if y<49 or abs(z-CZ)>13 or abs(abs(x)-CX)>17:return
    arc,high,low=bounds(x)
    inner=smooth(WIDTH+1.45,WIDTH-1.34,abs(abs(x)-CX))
    inner*=smooth(high+2.46,high-.46,z)*smooth(low-3.1,low+.89,z)
    p.y-=inner*max(0,y-surface(x,z)+2.27)


def globe(mesh,s):
    # Polar rings bound the pupil, iris fibres, limbus and the rear shell.
    n=32
    rings=[[] for _ in range(15)]
    for i in range(n):
        a=-i*2*pi/n
        u,v=cos(a),sin(a)
        length=sqrt((u/RX)**2+(v/RZ)**2)
        edge=.22+.56*(.5+.5*sin(11*a+s*1.12))+.15*cos(19*a)
        iris=shade(tint('382421','613b29',clamp(edge)),.79-.19*v)
        white=shade('c7b8b8',.86-.16*v)
        rows=[(asin(r*length),col) for r,col in [
            (2.27,'19131a'),(2.62,'2c191b'),(3.07,iris),(4.67,iris),
            (5.05,'432625'),(5.43,'302224'),(5.71,'584a49'),
            (5.98,white),(8.65,white),(10.82,shade(white,.89))]]
        rows.extend([(1.22,'b69c94'),(1.55,'a27a6c'),(2.0,'774945'),
                     (2.41,'693f3f'),(2.79,'503335')])
        for row,(angle,col) in zip(rings,rows):
            r=sin(angle)/length
            p=(s*CX+u*r,CY+RY*cos(angle),CZ+v*r)
            # Tools without the in-game shader move the cornea directly.
            # Anchor the sclera and blend outwards over the iris.
            weight=smooth(8.25,1.35,r) if angle<pi/2 else 0
            row.append(mesh.pt(p,wmix('Head','FaceGaze',weight),col))
    front=mesh.pt((s*CX,CY+RY,CZ),'FaceGaze','130f15')
    back=mesh.pt((s*CX,CY-RY,CZ),'Head','432a2a')
    for i in range(n):
        k=(i+1)%n
        mesh.poly([front,rings[0][i],rings[0][k]],'Eyes')
        mesh.poly([back,rings[-1][k],rings[-1][i]],'Eyes')
    mesh.grid(rings,mat='Eyes')


def eyes(mesh,bm):
    tree=BVHTree.FromBMesh(bm)
    for s in (-1,1):
        globe(mesh,s)
        for sign,profile in [(1,[
            (-.40,.48,1,'392326'),(.01,.65,1,'2a1c20'),(.52,.63,.98,'482827'),
            (.82,.58,.94,'a46d60'),(1.63,.47,.71,'d39f8d'),
            (2.6,.42,.37,'c69883'),(3.28,.20,.09,'bc8f7d'),(3.85,.08,.04,'c59c88'),(4.81,-.13,0,'cfa999'),(5.5,-.57,0,'d0ac9b')]),
            (-1,[(.00,.38,.95,'a46b5e'),(.34,.54,.98,'bb8372'),(.78,.40,.86,'c08876'),
                 (1.27,.36,.61,'d0a290'),(2.02,.18,.29,'d4ac9a'),(2.85,.01,.11,'d6b09f'),(3.72,-.22,.03,'c79a86'),(4.91,-.79,0,'c39a88')])]:
            rows=[[] for _ in profile]
            for i in range(37):
                t=i/18-1
                x=s*CX+t*(WIDTH+3.7)
                arc,high,low=bounds(x)
                fade=smooth(WIDTH+3.7,WIDTH-.25,abs(x-s*CX))
                for row,(off,depth,travel,colour) in zip(rows,profile):
                    z=(high if sign>0 else low)+sign*off
                    src=((x/.939)-2.4,200,(z-1590)/.91+1566)
                    hit,normal,_,_=tree.ray_cast(src,(0,-1,0))
                    original=(hit.y-24)*.936
                    skin=original+depth-.76*(1-fade)
                    rim=surface(x,z)+depth
                    y=skin+(rim-skin)*fade*smooth(3.62,.55,off)
                    y=max(y,rim+.16,skin-.51)
                    edge=smooth(WIDTH-.83,WIDTH+1.38,abs(x-s*CX))
                    pigment=tint(colour,'bc9180',edge)
                    merge=max(edge,smooth(1.6,4.25,off))
                    pigment=tint(pigment,'cfa791' if sign>0 else 'd1a28d',merge*.46)
                    weight=arc*travel
                    if sign>0:
                        w=wmix('Head','Blink',weight)
                    else:
                        w=wmix('Head','FaceLids',weight)
                    idx=mesh.pt((x,y,z),w,shade(pigment,.95+.05*arc))
                    # Blend the geometric rim into the source face under
                    # direct lighting, even where the skin UV breaks.
                    if merge>0:mesh.normal_targets[idx]=(normal,.86*merge)
                    row.append(idx)
            mesh.grid(rows,False,mat='Detail',flip=sign<0)
            if sign>0:lashes(mesh,rows[1],s)
    mesh.track('eyeballs and eyelids')


def lashes(mesh,rim,s):
    # Tiny tapered fans turn outward towards the temple. Bind each strand
    # to its own point on the margin so no lashes slide during a blink.
    for i in range(30):
        u=i/29
        k=18+s*(u*24-10.6)
        a=int(k)
        origin=mesh.verts[rim[a]].lerp(mesh.verts[rim[a+1]],k-a)
        arc=bounds(origin.x)[0]
        length=(.60+.77*u+.21*cos(i*13.76+s))*smooth(-.24,.26,u)
        rows=[]
        for t in (0,.55,1):
            drift=s*(.29+1.18*u+.36*sin(i*5.9))*t
            center=origin+length*V((drift,2.03*t,.63*t*t+.23*t))
            weight=wmix('Head','Blink',arc)
            color=tint('2b191b','684834',t*t)
            span=.104-.08*t
            rows.append([mesh.pt(center+V((dx,0,0)),weight,color) for dx in (-span,span)])
        mesh.grid(rows,False,mat='Detail')
