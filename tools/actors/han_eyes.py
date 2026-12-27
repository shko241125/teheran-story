"""Anatomical eyeballs for Han Isol in Blender millimetres (+Y forward).

The expression solver provides a shared gaze target, not an eye origin.
The vertex shader in han-eyes.ts uses these dimensions for the two pivots.
"""
from math import pi,sin,cos,asin,sqrt
import numpy as np
from mathutils.interpolate import poly_3d_calc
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


def cheek_surface(mesh,image):
    # Raycast onto the actual fitted cheek after the eye sockets are cut.
    # Every UV island has its own triangle corners in the fitted mesh.
    triangles=[]
    normals={}
    for tri,mat in zip(mesh.faces,mesh.face_mats):
        if mat!='Atlas':continue
        a,b,c=[mesh.verts[i] for i in tri]
        if a.y<28 or abs(a.z-CZ)>29 or abs(a.x)>63:continue
        triangles.append(tri)
        n=(b-a).cross(c-a).normalized()
        for i,p,q,r in zip(tri,(a,b,c),(b,c,a),(c,a,b)):
            normals.setdefault(i,V())
            normals[i]+=n*(q-p).angle(r-p,0.)
    for i,n in normals.items():
        n.normalize()
        if i in mesh.normal_targets:
            target,amount=mesh.normal_targets[i]
            normals[i]=n.lerp(target,amount).normalized()
    tree=BVHTree.FromPolygons(mesh.verts,triangles,all_triangles=True)
    if image is not None:
        w,h=image.size
        pixels=np.empty((h,w,4),np.float32)
        image.pixels.foreach_get(pixels.reshape(-1))
    def sample(x,z):
        hit,_,index,_=tree.ray_cast((x,200,z),(0,-1,0))
        if hit is None:raise ValueError('No fitted cheek at eyelid point')
        tri=triangles[index]
        bary=poly_3d_calc([mesh.verts[i] for i in tri],hit)
        normal=V()
        u=v=0.
        weights={}
        for i,t in zip(tri,bary):
            normal+=normals[i]*t
            u+=mesh.uv[i][0]*t
            v+=mesh.uv[i][1]*t
            binding=mesh.weights[i]
            if isinstance(binding,str):binding={binding:1.}
            for key,mass in binding.items():
                weights[key]=weights.get(key,0.)+mass*t
        color='d9bdb3'
        if image is not None:
            # Filter the high-frequency atlas to match this ring's spacing.
            # The packed JPEG is a byte image. Blender exposes these pixels
            # in sRGB already, the same space Mesh.pt writes to Color.
            # Applying the transfer curve twice creates a pale lid halo.
            ix=max(2,min(w-3,round(w*u-.5)))
            iy=max(2,min(h-3,round(h*v-.5)))
            rgb=pixels[iy-2:iy+3,ix-2:ix+3,:3].mean((0,1))
            color=tuple(rgb)
        return hit.y,normal.normalized(),weights,color
    return sample


def eyes(mesh,bm,image=None):
    # The original BMesh is kept in the authoring API. Resolve the seam
    # against the final, posed atlas vertices instead of the source scan.
    cheek=cheek_surface(mesh,image)
    for s in (-1,1):
        globe(mesh,s)
        for sign,profile in [(1,[
            (-.40,.48,1,'392326'),(.01,.65,1,'2a1c20'),(.59,.63,.98,'57312c'),
            (.82,.58,.94,'a46d60'),(1.63,.47,.71,'d39f8d'),
            (2.6,.42,.37,'c69883'),(3.28,.20,.09,'bc8f7d'),(3.85,.08,.04,'c59c88'),(4.81,-.13,0,'cfa999'),(5.5,-.57,0,'d0ac9b')]),
            (-1,[(.00,.38,.95,'b77970'),(.34,.54,.98,'c99587'),(.78,.40,.86,'c89685'),
                 (1.38,.43,.65,'d7ac9a'),(2.17,.31,.39,'dbb9aa'),(3.13,.18,.18,'d6b09f'),(4.15,-.13,.03,'c79a86'),(5.67,-.79,0,'c39a88')])]:
            rows=[[] for _ in profile]
            for i in range(37):
                t=i/18-1
                x=s*CX+t*(WIDTH+3.7)
                arc,high,low=bounds(x)
                fade=smooth(WIDTH+3.7,WIDTH-.25,abs(x-s*CX))
                for row,(off,depth,travel,colour) in zip(rows,profile):
                    z=(high if sign>0 else low)+sign*off
                    base,normal,binding,color=cheek(x,z)
                    edge=smooth(WIDTH-1.03,WIDTH+1.69,abs(x-s*CX))
                    # The moving margin has its own hue and curvature. The
                    # outer rows gradually join the underlying cheek surface.
                    feather=smooth(.77,3.12,off) if sign<0 else smooth(1.47,4.06,off)
                    merge=max(edge,feather)
                    rim=surface(x,z)+.16
                    skin=base-.38*(1-fade)
                    # A 0.74 mm smooth maximum keeps the tangent continuous
                    # where the sclera meets the lower orbital fold.
                    fillet=.185*max(0.,1-abs(rim-skin)/.74)**2
                    y=max(rim,skin)+depth+fillet-edge*.73*(1-fade)
                    pigment=tint(shade(colour,.95+.05*arc),color,merge)
                    target='Blink' if sign>0 else 'FaceLids'
                    w=wmix('Head',target,arc*travel)
                    w=wmix(w,binding,merge)
                    idx=mesh.pt((x,y,z),w,pigment)
                    blend=max(edge,smooth(.67,2.93,off) if sign<0 else feather)
                    if blend>0:mesh.normal_targets[idx]=(normal,blend)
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
        # Use the same interpolated weights as the adjacent lid edge.
        weight=wmix(mesh.weights[rim[a]],mesh.weights[rim[a+1]],k-a)
        length=(.43+.55*u+.13*cos(i*13.76+s))*smooth(-.24,.26,u)
        rows=[]
        for t in (0,.55,1):
            drift=s*(.29+1.18*u+.36*sin(i*5.9))*t
            center=origin+length*V((drift,2.03*t,.63*t*t+.23*t))
            color=tint('432325','9e7364',t*t)
            span=.178-.128*t
            rows.append([mesh.pt(center+V((dx,0,0)),weight,color) for dx in (-span,span)])
        mesh.grid(rows,False,mat='Detail')
