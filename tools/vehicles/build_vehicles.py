"""Original parametric road vehicles for Teheran Blackout. Blender 4.3+.

From the project root, with Pillow and Noto Sans CJK KR installed:
  blender -b --factory-startup -t 1 --python-exit-code 1 \
    -P tools/vehicles/build_vehicles.py -- --work art/vehicles
  node tools/vehicles/pack_vehicles.mjs art/vehicles public/models

Use VEHICLE_KO_FONT to choose a different Korean font path. The raster
graphics are packed in each Blender file and high-detail glTF asset.
The default lettering uses Noto Sans CJK KR Bold, SIL Open Font License 1.1
(https://github.com/notofonts/noto-cjk). No font binaries are distributed.

World convention: Blender X right, Y forward, Z up. q is distance aft of the
nose. glTF export rotates the forward axis to -Z. Body origin is the footprint
centre at tyre contact height. All distance units are metres. No downloaded
models are used. GT reference dimensions and sources are in docs/GT.md.
"""
import argparse
import json
import math
import os
import sys
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from math import sin, cos, pi, sqrt, exp, copysign, radians, atan2, acos
from mathutils import Vector as V
import bpy
from PIL import Image, ImageDraw, ImageFont

TAU=2*pi
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
O=V((0,0,0))
def lin(a=0,b=1,n=2): return [a+(b-a)*i/n for i in range(n+1)]
def mix(a,b,u): return a+(b-a)*u
def clamp(x,lo=0.,hi=1.):return max(lo,min(hi,x))
def ease(x):
    t=clamp(x); return t*t*(3.-2.*t)
def bell(t):return exp(-t*t)
def interp(knots,x):
    # Slope-limited cubic Hermite interpolation preserves the shoulder and
    # intentional flats without oscillating between profile stations.
    if x<=knots[0][0]:return knots[0][1]
    if x>=knots[-1][0]:return knots[-1][1]
    k=next(j for j in range(len(knots)-1) if knots[j+1][0]>=x)
    x0,y0=knots[k]; x1,y1=knots[k+1]
    m=(y1-y0)/(x1-x0)
    def slope(j):
        if j==0 or j==len(knots)-1:return m
        a,b,c=knots[j-1:j+2]
        m1=(b[1]-a[1])/(b[0]-a[0]);m2=(c[1]-b[1])/(c[0]-b[0])
        return 2*m1*m2/(m1+m2) if m1*m2>0 else 0
    t=(x-x0)/(x1-x0)
    return mix(y0,y1,ease(t))+(x1-x0)*(slope(k)*t*(1-t)**2-slope(k+1)*t*t*(1-t))
def signedpow(t,p):return copysign(abs(t)**p,t)
@lru_cache(None)
def rgba(h):
    if h.startswith('#'):h=h[1:]
    def lin(v):return v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
    return tuple(lin(int(h[j:j+2],16)/255) for j in (0,2,4))+(1.,)
def P(x,q,h):return V((x,L/2-q,h))
def D(x,q,h):return V((x,-q,h))
def rootname(side):return 'L' if side<0 else 'R'
def door(side):return 'door_'+rootname(side)
def wheel(side,i):return 'wheel_'+('F' if i==0 else 'R')+rootname(side)
def caliper(side,i):return 'caliper_'+('F' if i==0 else 'R')+rootname(side)

# Painted finish, glazing and lights are deliberately separate materials so
# the runtime can tint fleets and modulate the brake circuits independently.
PAINT='Paint'; GLASS='Window'; ROOF='Obsidian'; BRAKE='Brake'; LAMP='Lamp'
TAG='Graphics'; RUB='Rubber'
def colour(col,mat='Trim'):return (mat,col)
def metal(col):return ('Alloy',col)
BLACK=colour('101319'); GAP=colour('080c11'); DARK=colour('232832')
RUBBER=colour('171a20',RUB); CHROME=metal('b8c4ce'); INOX=metal('77838e')
RIM=metal('e1e6ec'); GUN=metal('465461')
RED=colour('ae0a21'); REFLECT=colour('ff302b'); AMBER=colour('ff8819')
WHITE=colour('e3edf4'); TEAL=colour('008c91'); AQUA=colour('33e0d2')
SEAT=colour('22282f'); BOLSTER=colour('343d49')
TEALDEEP=colour('164545')

# Reference measurements are millimetres. Keep the local axle and cabin
# datums shared with the simulator. Transfer ratios, not absolute hardpoints.
GT_SALOON=(5052,1937,1423,2950)
GT_COUPE=(4542,1852,1302,2450,1597,1551)
def gt_backlight():
    # Project the difference in wheelbase fraction onto the existing
    # four-door roof. Split it across the glass transition and deck.
    delta=GT_SALOON[3]/GT_SALOON[0]-GT_COUPE[3]/GT_COUPE[0]
    return round(4.246+4.78*delta*.63,3)

SPECS={
  'hatch':dict(model='온새 EV',name='ONSAE',code='EV',plate='21빛 0221',
      dim=(4.08,1.77,1.50),wheelbase=2.56,front=.82,r=.325,tyre=.218,track=.753,
      seat=(-.390,.505,-.070),paint='ffac16',base=.145,
      glass=(1.08,1.941,3.406,3.948), doors=(1.234,2.304,3.288),
      belt=[(0,.749),(.21,.796),(.71,.869),(1.28,.904),(2.13,.923),(2.69,.95),(3.33,1.002),(3.76,1.028),(4.08,.997)],
      top=[(0,.749),(.21,.796),(.71,.869),(1.08,.896),(1.22,.982),(1.56,1.226),(1.92,1.390),(2.22,1.432),(2.55,1.440),(3.07,1.428),(3.43,1.391),(3.62,1.336),(3.86,1.115),(3.948,1.015),(4.08,.997)]),
  'sport':dict(model='선율 GT',name='SEONYUL',code='GT',plate='27빛 0417',
      dim=(4.78,1.88,1.43),wheelbase=2.88,front=.94,r=.35,tyre=.254,track=.80,
      seat=(-.410,.465,-.045),paint='1362c5',base=.125,
      glass=(1.338,2.224,3.108,gt_backlight()),doors=(1.414,2.625,3.727),
      belt=[(0,.546),(.16,.664),(.39,.772),(.81,.844),(1.17,.835),(1.338,.842),(1.44,.848),(2.28,.859),
            (2.83,.888),(3.29,.947),(3.75,1.011),(4.05,1.003),(gt_backlight(),.954),(4.57,.914),(4.70,.864),(4.78,.813)],
      top=[(0,.546),(.25,.728),(.91,.841),(1.338,.842),(1.48,.905),(1.83,1.14),(2.08,1.272),
           (2.34,1.346),(2.61,1.370),(2.96,1.347),(3.29,1.295),(3.62,1.214),(3.93,1.117),
           (4.17,1.022),(gt_backlight(),.954),(4.73,.847),(4.78,.813)]),
  'van':dict(model='이음 V',name='IEUM',code='V',plate='30빛 0219',
      dim=(5.05,1.95,2.02),wheelbase=3.12,front=.93,r=.36,tyre=.247,track=.83,
      seat=(-.445,.805,-.765),paint='e8edea',base=.195,
      glass=(.636,1.315,4.862,5.04),doors=(1.356,2.215,3.726),
      belt=[(0,.884),(.32,1.016),(.75,1.082),(1.40,1.086),(2.28,1.116),(4.65,1.121),(5.05,1.092)],
      top=[(0,.884),(.32,1.016),(.636,1.078),(.81,1.321),(1.12,1.812),(1.315,1.932),(1.58,1.955),(2.88,1.960),(4.62,1.950),(4.82,1.915),(4.946,1.735),(5.02,1.235),(5.04,1.095),(5.05,1.092)])}
B='Body'

class Mesh:
    def __init__(self,origin):
        self.o=origin
        self.v=[];self.f=[];self.m=[];self.c=[];self.uv=[];self.smooth=[];self.custom={}
    def vertex(self,p):
        i=len(self.v);self.v.append(tuple(p-self.o));return i
    def face(self,indices,material,smooth=False,target=None,uv=None):
        idx=list(indices)
        # Corner triangles at the ends of the glazing and at the wheel
        # housings have coincident parametric edges. Collapse those edges
        # before export so the graphics driver never shades a zero-area face.
        if uv is None:
            idx=[i for j,i in enumerate(idx) if self.v[i]!=self.v[idx[j-1]]]
            if len(idx)<3:return
            a,b,c=(V(self.v[i]) for i in idx[:3])
            if (b-a).cross(c-a).length_squared<1e-20:
                if len(idx)==3:return
                idx=[idx[0],idx[2],idx[3]]
                a,b,c=(V(self.v[i]) for i in idx)
                if (b-a).cross(c-a).length_squared<1e-20:return
        if target is not None:
            a,b,c=(V(self.v[i]) for i in idx[:3])
            if (b-a).cross(c-a).dot(target)<0:
                idx.reverse()
                if uv is not None:uv=uv[::-1]
        if isinstance(material,str):mat,col=material,'ffffff'
        else:mat,col=material
        if LOW and mat!=PAINT:
            col={GLASS:'1c2a37',ROOF:'101a25',BRAKE:'e6202b',LAMP:'d8eeff',TAG:'efefee'}.get(mat,col)
            mat='Trim'
        if not LOW and mat==RUB and self.o.length_squared<1e-8:mat='Trim'
        self.f.append(idx);self.m.append(mat);self.c.append(rgba(col));self.smooth.append(smooth)
        if uv:self.uv.append((len(self.f)-1,uv))
    def emit(self,name):
        me=bpy.data.meshes.new(name+' geometry')
        used=sorted({i for face in self.f for i in face})
        remap={old:new for new,old in enumerate(used)}
        me.from_pydata([self.v[i] for i in used],[],[[remap[i] for i in face] for face in self.f])
        ordered=dict.fromkeys(self.m)
        for i,mat in enumerate(ordered):
            me.materials.append(MATS[mat]);ordered[mat]=i
        me.polygons.foreach_set('material_index',[ordered[k] for k in self.m])
        me.polygons.foreach_set('use_smooth',self.smooth)
        if any(x in self.m for x in ('Trim','Alloy',RUB)):
            cd=me.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='CORNER')
            cols=[v for f,col in zip(self.f,self.c) for _ in f for v in col]
            cd.data.foreach_set('color',cols)
        if self.uv:
            uv=me.uv_layers.new(name='Atlas',do_init=False)
            for idx,coords in self.uv:
                for i,c in zip(me.polygons[idx].loop_indices,coords):uv.data[i].uv=c
        me.validate(verbose=False);me.update()
        if self.custom:
            me.normals_split_custom_set_from_vertices([self.custom.get(i,(0,0,0)) for i in used])
        obj=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(obj)
        obj.location=self.o;return obj

def mesh(obj):
    obj=B if LOW else obj
    if obj not in meshes:meshes[obj]=Mesh(pivots.get(obj,O))
    return meshes[obj]
def poly(pts,m,target=None,obj=B,smooth=False,uv=None):
    me=mesh(obj);me.face([me.vertex(p) for p in pts],m,smooth,target,uv)
def grid(rows,m,target=None,obj=B,loop=False,smooth=True,flip=False):
    # Normals are oriented once on the middle quad of a strip. This keeps
    # the winding continuous even where the shoulder doubles back.
    me=mesh(obj)
    rows=list(rows);ni=len(rows);nj=len(rows[0])
    if ni<2 or nj<2:return
    if target is not None:
        i=(ni-1)//2;j=(nj-1)//2
        u=rows[i+1][j]-rows[i][j];v=rows[i][j+1]-rows[i][j]
        align=u.cross(v).dot(target)
        if abs(align)<1e-12:
            for near in range(nj-2,-1,-1):
                du=rows[i+1][near]-rows[i][near];dv=rows[i][near+1]-rows[i][near]
                align=du.cross(dv).dot(target)
                if abs(align)>1e-12:break
        flip=align<0
    ids=[[me.vertex(p) for p in row] for row in rows]
    for i in range(ni-1):
        for j in range(nj if loop else nj-1):
            jp=(j+1)%nj
            inds=[ids[i][j],ids[i+1][j],ids[i+1][jp],ids[i][jp]]
            if flip:inds.reverse()
            mat=m(i,j) if callable(m) else m
            if mat is not None:me.face(inds,mat,smooth)
    return ids

def tri_fan(pts,centre,normal,m,obj=B):
    me=mesh(obj);c=me.vertex(centre);idx=[me.vertex(v) for v in pts]
    for j in range(len(idx)):me.face([c,idx[j-1],idx[j]],m,False,normal)
def frame(axis):
    u=axis.normalized()
    v=(Z if abs(u.z)<.86 else X).cross(u).normalized()
    return u,v,u.cross(v)
def lathe(c,axis,profile,m,obj=B,n=24,caps=False):
    # Radial profile advances along axis. The front and rear cap normals
    # are independent from the chamfers to preserve sharp flange edges.
    u,v,w=frame(axis)
    ring=[v*cos(i*TAU/n)+w*sin(i*TAU/n) for i in range(n)]
    g=[[c+u*a+r*t for t in ring] for a,r in profile]
    grid(g,m,obj=obj,loop=True,flip=True)
    if caps:
        for j,k in ((0,-1),(-1,1)):
            tri_fan(g[j],c+u*profile[j][0],u*k,m if not callable(m) else m(0 if j==0 else len(profile)-2,0),obj)
def cyl(a,b,r,m,obj=B,n=14,r2=None):
    if (b-a).length<1.e-6:return
    lathe(a,b-a,[(0,r),((b-a).length,r if r2 is None else r2)],m,obj,n,True)
def tube(pts,r,m,obj=B,n=6,closed=False):
    pts=[pt for j,pt in enumerate(pts) if j==0 or (pt-pts[j-1]).length>1.e-6]
    if len(pts)<2:return
    axes=[]
    for i in range(len(pts)):
        p=pts[(i+1)%len(pts)] if closed or i<len(pts)-1 else pts[i]
        q=pts[i-1] if closed or i else pts[i]
        axes.append((p-q).normalized())
    v=frame(axes[0])[1];rows=[]
    for i,(p,a) in enumerate(zip(pts,axes)):
        v=(v-a*a.dot(v)).normalized()
        w=a.cross(v)
        rad=r(i) if callable(r) else r
        rows.append([p+rad*(v*cos(j*TAU/n)+w*sin(j*TAU/n)) for j in range(n)])
    if closed:rows.append(rows[0])
    grid(rows,m,obj=obj,loop=True,flip=True)
def beam(a,b,width,depth,m,obj=B,up=Z):
    ax=(b-a).normalized();uy=ax.cross(up)
    if uy.length<1.e-6:uy=ax.cross(Y)
    uy.normalize()
    box((a+b)*.5,((b-a).length,width,depth),m,obj,axes=(ax,uy,ax.cross(uy)))
def box(c,size,m,obj=B,axes=(X,Y,Z),bevel=0):
    # Chamfered solids from six faces and twelve edge strips, avoiding
    # modifiers and the cost of hundreds of individual Blender objects.
    a,b,d=(axis.normalized() for axis in axes)
    basis=[a,b,d];ex=[s/2 for s in size]
    bevel=min(bevel,min(ex)*.85) if not LOW else 0
    def corner(sign,face):
        return c+sum((e*si*(s-(bevel if j!=face else 0)) for j,(e,si,s) in enumerate(zip(basis,sign,ex))),V((0.,0.,0.)))
    def signset(i,si,j,sj,k,sk):
        v=[0]*3;v[i]=si;v[j]=sj;v[k]=sk;return v
    for i in range(3):
        j,k=(i+1)%3,(i+2)%3
        for si in (-1,1):
            poly([corner(signset(i,si,j,sj,k,sk),i) for sj,sk in ((-1,-1),(1,-1),(1,1),(-1,1))],m,basis[i]*si,obj)
            if bevel:
                for sj in (-1,1):
                    p=signset(i,si,j,sj,k,-1);q=signset(i,si,j,sj,k,1)
                    poly([corner(p,i),corner(q,i),corner(q,j),corner(p,j)],m,basis[i]*si+basis[j]*sj,obj)
    if bevel:
        for i in (-1,1):
            for j in (-1,1):
                for k in (-1,1):
                    poly([corner((i,j,k),f) for f in range(3)],m,a*i+b*j+d*k,obj)
def upholstery(c,radii,axes,power,longitude,latitude):
    # Sample the same superellipsoid knots as the seat surface. Piping
    # follows polygon edges rather than crossing through the foam.
    u,v,w=axes;rx,ry,rz=radii
    e=signedpow(cos(latitude),power)
    return (c+u*rx*signedpow(cos(longitude),power)*e+
            v*ry*signedpow(sin(longitude),power)*e+w*rz*signedpow(sin(latitude),power))

def oval(c,rx,ry,rz,m,obj=B,n=16,h=6,p=1.,axes=(X,Y,Z)):
    u,v,w=axes
    rows=[]
    for b in lin(-pi*.4999,pi*.4999,h):
        e=signedpow(cos(b),p)
        rows.append([c+u*rx*signedpow(cos(a),p)*e+v*ry*signedpow(sin(a),p)*e+w*rz*signedpow(sin(b),p) for a in lin(0,TAU,n)[:-1]])
    grid(rows,m,obj=obj,loop=True,flip=True)

# Atlas generation is offline and deterministic. None of the graphic marks,
# lettering or number plates are copied from existing vehicles.
def atlas(work):
    size=1024
    tex=Image.new('RGB',(size,size),(230,233,230))
    fpath=os.environ.get('VEHICLE_KO_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
    def textline(y0,y1,txt,colour,bg,padding=.05,extra=False):
        im=Image.new('RGB',(size,y1-y0),bg);p=ImageDraw.Draw(im)
        font=ImageFont.truetype(fpath,150,index=1 if fpath.endswith('.ttc') else 0)
        b=p.textbbox((0,0),txt,font=font)
        temp=Image.new('RGB',(b[2]-b[0]+8,b[3]-b[1]+8),bg)
        ImageDraw.Draw(temp).text((4-b[0],4-b[1]),txt,font=font,fill=colour)
        scale=int((y1-y0)*padding)
        area=(scale*2,scale,size-scale*2,y1-y0-scale)
        if extra:area=(116,25,982,y1-y0-25)
        im.paste(temp.resize((area[2]-area[0],area[3]-area[1]),Image.Resampling.LANCZOS),area[:2])
        if extra:
            p.rectangle((0,0,82,y1-y0),fill='#1851a6')
            p.line([(16,78),(51,51),(51,80),(69,80),(33,113),(33,84),(16,84)],fill='#ffffff',width=6,joint='curve')
            p.text((14,141),'KR',font=ImageFont.truetype(fpath,34,index=1 if fpath.endswith('.ttc') else 0),fill='#ffffff')
            for xx in (99,998):
                p.ellipse((xx-6,111,xx+6,123),fill='#818890',outline='#f2f2ec',width=2)
        tex.paste(im,(0,y0))
    textline(0,224,C['plate'],'#09101a','#f1f4ed',extra=True)
    textline(230,346,'  '.join(C['name']),'#d9e3ee','#10161e',.15)
    if van:
        textline(355,550,'도시긴급정비','#ffffff','#008c91',.09)
        textline(562,697,'T E H E R A N    ·    R E S C U E','#ffffff','#164545',.11)
        textline(710,842,'전력복구지원','#0b383e','#dce6e4',.12)
    # Two displays share the final strip. The static cluster contains no
    # numeric speed indication, so it never disagrees with the live HUD.
    d=ImageDraw.Draw(tex)
    d.rectangle((0,854,1023,1023),fill='#0a1620')
    def glyph(x,y,text,n,fill='#e2e9ee',anchor='mm'):
        font=ImageFont.truetype(fpath,n,index=1 if fpath.endswith('.ttc') else 0)
        d.text((x,y),text,font=font,fill=fill,anchor=anchor)
    d.rectangle((4,861,305,1017),fill='#142638')
    for j in range(-2,10):
        d.line([(36*j,867),(36*j+72,1017)],'#29465e',3)
    for j in range(5):
        d.line([(8,897+j*34),(305,857+j*34)],'#29465e',3)
    d.line([(4,991),(103,968),(220,924),(305,906)],'#b7ebfa',10)
    d.line([(4,991),(103,968),(220,924),(305,906)],'#00bab4',6)
    for x,y in [(78,977),(142,954),(236,921)]:
        d.ellipse((x-7,y-7,x+7,y+7),fill='#f7f8f5',outline='#31e1c0',width=3)
    d.rectangle((6,863,129,897),fill='#0b141d')
    glyph(69,878,'테헤란로',22)
    d.polygon([(147,951),(179,924),(165,967),(158,953)],fill='#ffb634',outline='#eff6ff')
    d.rectangle((178,983,304,1015),fill='#132130')
    glyph(243,998,'복구 경로',18)
    for x in (425,907):
        d.arc((x-82,872,x+82,1036),156,348,'#49d9c3',8)
        d.arc((x-70,884,x+70,1024),156,348,'#297280',3)
        for t in lin(2.741,6.07,20):
            d.line([(x+r*cos(t),954+r*sin(t)) for r in (65,72)],'#b9d7da',2)
        glyph(x,949,'ECO' if x<500 else 'PWR',20)
    glyph(664,905,C['name']+'  '+C['code'],32)
    glyph(664,960,'R  E  A  D  Y',23,'#3be9ce')
    for j in range(18):
        d.rectangle((547+j*13,991,555+j*13,997),fill='#54dec8' if j<13 else '#34505c')
    if not van:
        # Only the service vehicle needs the full panel livery. Tightly
        # pack the compact and fastback atlases without resampling glyphs.
        tex.paste(tex.crop((0,854,1024,1020)),(0,346))
        tex=tex.crop((0,0,1024,512))
    path=work/(kind+'-marks.png');tex.save(path,optimize=True)
    im=bpy.data.images.load(str(path));im.name=kind+' graphics';im.pack();return im

def graphic(pts,band,target,obj=B,span=(.003,.997)):
    # quad order in the viewer plane: top-left, top-right, bottom-right, bottom-left
    a,b=[(0,224),(230,346),(355,550),(562,697),(710,842),(860,1018)][band]
    if not van and band==5:
        a-=508;b-=508
    height=1024 if van else 512
    t=1-(a+2)/height;d=1-(b-2)/height
    u,v=span
    poly(pts,TAG,target,obj,False,[(u,t),(v,t),(v,d),(u,d)])

def make_material(name,base,rough=.4,metallic=0,coat=0,glow=None,image=None,alpha=1,vertex=False):
    m=bpy.data.materials.new(name);m.use_nodes=True
    t=m.node_tree;bs=t.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=rgba(base)
    bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Coat Weight'].default_value=coat
    bs.inputs['Coat Roughness'].default_value=.115
    m.diffuse_color=rgba(base)
    if glow:
        bs.inputs['Emission Color'].default_value=rgba(glow[0]);bs.inputs['Emission Strength'].default_value=glow[1]
    if vertex:
        n=t.nodes.new('ShaderNodeVertexColor');n.layer_name='Tint'
        t.links.new(n.outputs[0],bs.inputs['Base Color'])
    if image:
        n=t.nodes.new('ShaderNodeTexImage');n.image=image
        t.links.new(n.outputs[0],bs.inputs['Base Color'])
    if alpha<1:
        bs.inputs['Alpha'].default_value=alpha
        m.surface_render_method='BLENDED';m.use_transparency_overlap=False
        m.use_backface_culling=True
    else:m.use_backface_culling=True
    MATS[name]=m

def materials(work):
    # Distant traffic stays on the smaller standard PBR shader.
    make_material(PAINT,C['paint'],.288 if LOW else .235,.38 if sport else .245,0 if LOW else .52)
    make_material('Trim','ffffff',.4,.18,vertex=True)
    if LOW:return
    make_material(RUB,'ffffff',.71,.015,vertex=True)
    make_material('Weave','ffffff',.834,0,vertex=True)
    make_material('Alloy','ffffff',.255,.74,vertex=True)
    make_material(GLASS,'183047',.115,.22,.3,alpha=.645)
    make_material(ROOF,'132030',.135,.35,.56)
    make_material(BRAKE,'d51822',.18,.2,.40,('ff1423',.65))
    make_material(LAMP,'beddee',.16,.04,.25,('a3d8ff',1.5))
    make_material(TAG,'ffffff',.37,.10,image=atlas(work))

# Sheet-metal design. A cross-section is shared by bonnet, flanks and
# fascias. The grille and lamp masks are evaluated on that curved surface.
@lru_cache(None)
def belt(q):return interp(C['belt'],q)
@lru_cache(None)
def beam_width(q):
    # Wide arches and a subtle waist between axles.
    a=(.141 if sport else .124 if hatch else .089)*exp(-q/(.16 if not van else .116))
    b=(.079 if not van else .054)*exp(-(L-q)/.139)
    pinch=(.023 if sport else .014 if hatch else .005)*bell((q-L*.515)/(.8 if not van else 1.25))
    fender=max(bell((q-x)/.42) for x in ax)
    # Net allowance for the arch ring / stainless trim, measured to the
    # outside of the bodywork. Mirrors extend beyond the rated width.
    fit=(.00618 if hatch else .00545 if sport else -.00948) if LOW else (.0047 if hatch else -.00022 if sport else -.00490)
    return W/2+fit-a-b-pinch-(.009 if not LOW else .003)*fender
SCULPT=[(0,-.082),(.08,-.052),(.13,-.035),(.26,-.026),(.44,-.022),(.6,-.019),(.738,-.003),(.8,0),(.856,-.002),(.90,-.009),(.96,-.028),(1,-.048)]
VSCULPT=[(0,-.052),(.075,-.028),(.15,-.017),(.31,-.012),(.48,-.016),(.64,-.008),(.82,0),(.91,-.009),(1,-.029)]
def bulge(q,z):
    t=clamp((z-base)/(belt(q)-base))
    offset=interp(VSCULPT if van else SCULPT,t)
    # A lower highlight flows up to the rear wheel opening.
    crease=mix(.20,.385,ease((q-ax[0]-.16)/(ax[1]-ax[0]-.31)))
    strength=ease((q-.07)/.43)*ease((L-q-.11)/.58)
    shape=(.003 if van else .018 if hatch else .026)*strength*(-bell((t-crease)/.086)+.92*bell((t-crease+.068)/.053))
    # A rolled highlight over a hollowed flank, tapering into the rear haunch.
    if not van:
        line=.811+.028*ease((q-ax[0])/(ax[1]-ax[0]))
        shape-=(.013 if hatch else .017)*bell((t-line+.082)/.086)*strength
        shape-=.004*bell((t-line-.07)/.047)*strength
    if sport:
        # Continuous tuck at the sill and the diffuser, and a deeper waist
        # between the wheel housings. Fade out before the axle hard points.
        between=ease((q-1.24)/.86)*ease((3.58-q)/.76)
        tail=ease((q-4.21)/.57)
        tuck=(.058*tail+.018*ease((.49-q)/.49))*ease((.54-t)/.54)
        offset-=.033*between*bell((t-.47)/.35)
        offset-=tuck+.016*tail*ease((t-.75)/.25)
        shape*=.56
    return beam_width(q)+offset+shape
# Front and rear plan curves share a section on the quarter panel. The
# derivative of the bow at the tip is matched to the adjacent bumper.
def gt_plan(u):
    return u*u*(.42+.58*abs(u))

def gt_corner(q):
    if q<L*.5:return .198*max(0,1-q/.697)**2
    return -.242*max(0,1-(L-q)/.797)**2

def gt_roll(q,z):
    # Roll the upper lip under the headlamps and tuck the lower valance
    # inboard. The number plate datums stay fixed on both LODs.
    front=q<L*.5
    d=q if front else L-q
    if d>=.65:return 0.
    t=clamp((z-base)/(belt(q)-base))
    if front:
        value=(.0261 if LOW else .05155)+.033*bell(t/.19)+.030*bell((t-1)/.2)
        value+=.048*max(0,(t-.63)/.37)**2+.036*ease((.21-t)/.21)
    else:
        value=-((.027 if LOW else .0525)+.05*bell(t/.18)+.012*bell((t-1)/.17))
        value-=.047*max(0,(t-.75)/.25)**2+.038*ease((.34-t)/.34)
    return value*bell(d/.385)*ease((.65-d)/.24)

def end_bow(q,z):
    if sport:return gt_corner(q)
    return (.089 if hatch else .080)*max(0,1-q/.48)**2 - (.071 if hatch else .064)*max(0,1-(L-q)/.47)**2
def retreat(q,z):
    if sport:return gt_roll(q,z)
    # Nose and tail curl back at both the bottom edge and bonnet.
    t=clamp((z-base)/(belt(q)-base))
    return ((.05155 if not LOW else .0261)+.033*bell(t/.19)+.021*bell((t-1)/.2))*max(0,1-q/.5)**2 - ((.0525 if not LOW else (.0316 if van else .027))+.05*bell(t/.18)+.012*bell((t-1)/.17))*max(0,1-(L-q)/.5)**2
def flank(q,z,s,off=0):
    return P(s*(bulge(q,z)+off),q+end_bow(q,z)+retreat(q,z),z)
def waist(q,s):return flank(q,belt(q),s)
@lru_cache(None)
def eave(q):
    z=belt(q)
    h=max(z,interp(C['top'],q)) if c0<q<c3 else z
    a=clamp((h-z)/max(.06,H-.06-z))
    lower=bulge(q,z)
    target=(W/2-(.179 if hatch else .236 if sport else .119))
    width=mix(lower,target,a)-(.015 if not van else .006)*4*a*(1-a)
    if sport:
        width-=a*(.038+.045*ease((q-2.72)/.97))
    width+=.014*bell((q-c3)/.25)*a
    return h,width,a
def upper(q,v,side,off=0):
    h,w,a=eave(q);z=belt(q)
    x=mix(bulge(q,z),w,v)+.017*sin(pi*v)*a+off
    if sport:
        x+=a*(.023*sin(pi*v)+.012*sin(pi*v*1.8))
    return P(side*x,q+end_bow(q,z)+retreat(q,z),mix(z,h,v))
def top(q,u,off=0):
    a=abs(u);h,w,t=eave(q)
    z=belt(q);y=q+end_bow(q,z)*(gt_plan(a) if sport else a*a)+retreat(q,z)
    if q<=c0:
        rise=(.022+.040*ease(q/c0))*(1-a*a)
        rise+=(.021*bell((a-.76)/.129)-.007*bell((a-.51)/.092))*sin(pi*q/c0)
        if sport:
            # The front lid drops between two distinct arch peaks. Blend to
            # zero at the bumper, the waist seam and the windshield.
            t=q/c0
            shoulder=(a**3*(1-a))/.10546875
            rise+=(.097*shoulder-.053*(1-a*a))*sin(pi*t)**.86
            rise-=.013*bell((a-.46)/.116)*sin(pi*t)
            rise+=.046*(1-a*a)*(1-ease(t))
            y+=.039*(1-a*a)*bell((q-.14)/.154)*sin(pi*q/c0)
        y-=.084*(1-a*a)*ease(q/c0)
    elif q>=c3:
        rise=mix(.055,.024,ease((q-c3)/(L-c3)))*(1-a*a)
        y+=.049*(1-a*a)*ease((L-q)/(L-c3))
    else:
        rise=(.06+.002*ease((c1-q)/(c1-c0))-.005*ease((q-c2)/(c3-c2)))*(1-a*a)
        y+=(-.084*ease((c1-q)/(c1-c0))+.049*ease((q-c2)/(c3-c2)))*(1-a*a)
        if van and q>c1+.15 and q<c2-.14:
            rise-=.009*bell((a-.71)/.055)*ease((q-c1-.15)/.2)*ease((c2-.14-q)/.2)
    if sport and q>c0:
        # Convex crown, radiused eaves and a tapered turtle deck.
        rise+=.036*a*a*(1-a**6)*ease((q-c0)/.65)*ease((L-q)/.33)
        rise+=.042*(1-a**2)*ease((q-c3)/(L-c3))
    if sport and c2<q<c3:
        rise+=.016*sin(pi*(q-c2)/(c3-c2))*bell((a-.906)/.158)*sin(pi*a)*3
    return P(w*u,y,h+rise+off)
def lower(q):
    for centre in ax:
        xx=abs(q-centre)
        if xx<arch_r+1e-7:return rad+sqrt(max(0,arch_r**2-xx**2))
    return base
def unique(values):
    # Avoid sliver faces from double-counting parametric breakpoints.
    result=[]
    for v in sorted(values):
        if not result or abs(result[-1]-v)>1e-5:result.append(v)
    return result
def body_stations():
    places=[0,L,d0,d1,d2,c0,c1,c2,c3,.16,L-.14]
    if hatch and not LOW:places+=[.012,.055,.098,.16,.20,.28,L-.014,L-.052,L-.105,L-.19,L-.305]
    if sport and not LOW:places+=[.013,.055,.119,.198,.385,.49,L-.016,L-.119,L-.201]
    if not LOW:places+=lin(0,L,32)+[.034,.079,.24,.34,L-.038,L-.074,L-.265]
    else:
        # At long range the same sparse stations must be shared across the
        # waist, glass and roof. Independent tessellation can open a bright
        # crack along a dark window when the LOD switches in direct sun.
        qend=L-.48 if hatch else L-.87 if sport else L-.23
        places+=lin(c0,c1,4)+lin(c1,c2,3)+lin(c2,c3,3)
        places+=[d0+.055,d1-.061,d1+.085,qend]
        if van:places+=[.9,d0-.044,d1+.105]
        else:places+=[d2-.080,d2+.009]
    for centre in ax:
        places+=[centre-arch_r-.002,centre+arch_r+.002]
        places+=[centre+arch_r*cos(a) for a in lin(0,pi,9 if LOW else 28)]
    return unique(places)
def shell():
    stations=body_stations()
    sills=[0,.298,.806,1] if LOW else [0,.055,.112,.16,.195,.234,.27,.34,.40,.49,.58,.66,.72,.769,.801,.849,.87,.90,.95,.98,1]
    for s in (-1,1):
        for a,b,owner in ((0,d0,B),(d0,d1,door(s)),(d1,L,B)):
            qs=[q for q in stations if a-.0001<=q<=b+.0001]
            grid([[flank(q,max(lower(q),mix(base,belt(q),u)),s) for u in sills] for q in qs],PAINT,X*s,owner)
            # Close the wheel-house and chassis underside. The front doors
            # end at a solid sill and leave an actual opening in the body.
            if LOW:
                for i,j in zip(qs,qs[1:]):
                    if lower(i)<=base and lower(j)<=base:continue
                    ar=min(ax,key=lambda q:abs(q-i))
                    p0=flank(i,lower(i),s);p1=flank(j,lower(j),s)
                    x=(W*.5-.303)*s
                    r0=V((x,p0.y,p0.z));r1=V((x,p1.y,p1.z))
                    poly([p0,p1,r1,r0],GAP,-Z)
                    poly([r0,r1,P(x,ar,base)],GAP,X*s)
                continue
            for i,j in zip(qs,qs[1:]):
                p0=flank(i,lower(i),s);p1=flank(j,lower(j),s)
                if lower(i)>base or lower(j)>base:
                    r0=V((s*(W*.5-.298),p0.y,p0.z));r1=V((s*(W*.5-.298),p1.y,p1.z))
                    poly([p0,p1,r1,r0],GAP,-Z)
                    poly([r0,r1,V((r1.x,r1.y,base)),V((r0.x,r0.y,base))],GAP,X*s)
                else:
                    poly([p0,p1,V((s*(W*.5-.34),p1.y,base)),V((s*(W*.5-.34),p0.y,base))],BLACK,-Z)
            if owner!=B:continue
            # A dark, non-reflective liner remains visible around the doors.
            bqs=[q for q in qs if q>=max(.33,c0-.06) and q<L-.23]
            if len(bqs)>=2:
                grid([[flank(q,z,s,-.068) for z in [max(base,.214),belt(q)]] for q in bqs],DARK,-X*s)
        side_windows(s,stations)
        if not LOW:
            arches(s)
            shutlines(s)
            inner_door(s)
            mirror(s)
        else:
            mirror_c=P(s*(W/2+.061),d0+.189,belt(d0+.16)+.079)
            box(mirror_c,(.173,.146,.098),ROOF)
            beam(flank(d0+.140,belt(d0+.14)-.028,s,-.035),mirror_c,.053,.046,BLACK)
            poly([mirror_c+V((x,-.074,h)) for x,h in [(-.066,-.035),(.066,-.035),(.066,.035),(-.066,.035)]],INOX,-Y)
            for q in [d1-.168,d2-.238]:
                c=flank(q,belt(q)-.146,s)
                box(c,(.012,.157,.031),GUN)
            if van:
                for qa,qb in [(.31,d0),(d0,d1),(d1,L-.17)]:
                    grid([[flank(q,z,s,.012) for z in [.818,.954]] for q in lin(qa,qb,6)],TEAL,X*s)
            if not van:
                # Tail and headlight quarter wraps remain readable at distance.
                for front in ([False] if sport else [False,True]):
                    foot=.224 if front else .302
                    def wp(q,z):
                        body_q=q if front else L-q
                        return flank(body_q,mix(base,belt(body_q),z),s,.015)
                    grid([[wp(q,v) for v in [mix(.755,.916,q/foot),mix(.900,.922,q/foot)]] for q in lin(0,foot,4)],LAMP if front else BRAKE,X*s)

        rocker(s)
    roof_panels(stations)
    underside=base+(.015 if van else -.003)
    box(P(0,L/2,underside),(W-.65,L-(.865 if sport else .27),.054),BLACK)
    if not LOW:
        # The drive pose places the driver's heels 311 mm below the H-point.
        # A dropped footwell and two pedals prevent clipping in the fastback.
        qhip=L/2+C['seat'][2]
        floor=C['seat'][1]-.311
        fore=qhip-.939
        box(P(0,(fore+d2)/2,floor-.029),(W-.37,d2-fore,.052),DARK)
        box(P(0,fore,(base+belt(d0))*.5),(W-.43,.142,belt(d0)-base-.055),BLACK)
        for s in (-1,1):
            leg=P(s*abs(C['seat'][0]),qhip-.04,floor)
            box(leg+Z*.045,(.398,.429,.098),BLACK,bevel=.014)
            for k in (-1,1):
                box(leg+X*k*.185+Z*.057,(.026,.545,.023),GUN,bevel=.006)
            if van:
                box(P(s*(W*.5-.23),(d0+d1)/2,.373),(.156,d1-d0,.233),DARK,bevel=.019)
                box(P(s*(W*.5-.113),(d0+d1)/2,.260),(.171,d1-d0,.041),BLACK,bevel=.014)
                for k in range(3):
                    box(P(s*(W*.5-.088-.026*k),(d0+d1)/2,.281),(.009,d1-d0-.075,.006),INOX)
        for s in (-1,1):
            pedal=P(C['seat'][0]+s*.113,qhip-.768,floor+.116)
            axis=(X,Y*.84+Z*.543,Z*.84-Y*.543)
            box(pedal,(.086 if s>0 else .127,.016,.114),GUN,axes=axis,bevel=.005)
            for k in range(-2,3):box(pedal+axis[2]*.019*k-axis[1]*.009,(.074,.005,.006),BLACK,axes=axis)
        box(P(0,ax[1]+.085,(base+belt(ax[1]))*.5),(W-.49,L-ax[1]-.39,belt(ax[1])-base-.07),DARK)
def arches(s):
    for qf in ax:
        def arc(r):
            return [(qf-r,base+.002)]+[(qf-r*cos(a),rad+r*sin(a)) for a in lin(0,pi,36)]+[(qf+r,base+.002)]
        fillet=[(arch_r-.004,-.012),(arch_r-.005,.004),(arch_r+.002,.012),(arch_r+.015,.013),(arch_r+.037,.002),(arch_r+.042,-.002)]
        surf=[[flank(q,z,s,off) for q,z in arc(r)] for r,off in fillet]
        grid(surf,lambda i,j:BLACK if (van or hatch) and i<3 or i<2 else PAINT,X*s)
        # Inboard tyre cavity.
        grid([[flank(q,z,s,off) for q,z in arc(arch_r-.005)] for off in [-.067,-.011]],GAP,-Z)
def rocker(s):
    q1=ax[0]+arch_r+.005;q2=ax[1]-arch_r-.005
    def add(q0,q3):
        pts=lin(q0,q3,2 if LOW else 13)
        def pixel(q,u,k):
            return flank(q,base+u,s,k*(.62 if van else 1))
        if LOW:profile=[(-.008,.02),(.075,.027)]
        else:profile=[(-.009,.002),(-.008,.055),(.021,.061),(.044,.048),(.066,.027),(.085,.004)]
        grid([[pixel(q,u,o) for u,o in profile] for q in pts],lambda i,j:BLACK if j<3 or LOW or van else PAINT,X*s)
        if not LOW and q3-q0>.75:
            trim=TEAL if van else INOX if sport else GUN
            grid([[pixel(q,.034+.007*v,.061) for v in [0,1]] for q in pts],trim,X*s)
    add(q1,q2)
    add(0,ax[0]-arch_r-.005);add(ax[1]+arch_r+.005,L)
def side_windows(s,stations):
    qend=L-.48 if hatch else L-.87 if sport else L-.23
    rearwin=qend-.15 if not van else qend-.46
    strips=[(c0,d0,B),(d0,d1,door(s)),(d1,c3,B)]
    for qa,qb,owner in strips:
        if qb<=qa:continue
        pts=[qa,qb,d0+.055,d1-.061,d1+.085,d2-.08,d2+.009,rearwin,qend,c1,c2]
        if van:pts.extend([.90,d0-.044,d1+.105,L-.11])
        if not LOW:pts.extend([d0+.033,d1-.052,d1+.076,d2-.069,d2-.001,qend-.02,c0+.021,qa+.004,qb-.004])
        qs=unique([q for q in pts if qa<=q<=qb]+lin(qa,qb,3 if LOW else max(3,int((qb-qa)*21))))
        if LOW:qs=[q for q in stations if qa-.0001<=q<=qb+.0001]
        vs=[0,.088,.915,1] if LOW else [0,.022,.04,.057,.075,.18,.34,.51,.68,.848,.892,.92,.943,.963,1.]
        def point(q,u):
            h,w,t=eave(q)
            # Increase the shoulder below the rear quarterlight.
            v=u+(.245 if not van else .045)*ease((q-d2+.14)/(.47 if not van else .4))*max(0,1-u)*min(1,u/.082)
            if hatch:
                # Rounded rear quarter window and rising lower edge of glass.
                arc=1-sqrt(max(0,1-clamp((q-qend+.255)/.255)**2))
                v+=.228*arc*ease(u/.063)*(1-v)
                v-=.162*arc*ease((1-u)/.109)*v
            if van and q<d0:v+=.03*min(1,u/.1)*(1-u)
            return upper(q,v,s)
        def mat(i,j):
            q=(qs[i]+qs[i+1])/2;v=(vs[j]+vs[j+1])/2
            if q<d0+(0 if LOW else .033) and (not van or q<.892):return PAINT
            if q>qend or van and q>d1+.10:return PAINT
            if v<.022 or v>.943:return PAINT
            if v<.04:return INOX if sport else BLACK
            if v<.075 or v>.892:return BLACK
            if d1-.061<q<d1+.085:return ROOF
            if q<d0+.055 and (not van or q>d0-.044):return BLACK
            if not van and d2-.08<q<d2+.009:return ROOF
            if not LOW and (q>qend-.02 or v<.075):return BLACK
            return GLASS
        grid([[point(q,v) for v in vs] for q in qs],mat,X*s,owner)
        if LOW:continue
        if owner==door(s):
            # Outward doors expose the reverse of the glass in the game.
            # Give each window a separate inset skin and complete head rail
            # so individual glTF primitives can retain single-sided culling.
            inner=[q for q in qs if d0+.054<=q<=d1-.060]
            if inner:
                grid([[point(q,v)-X*s*.0028 for v in [.075,.18,.51,.848,.892]] for q in inner],GLASS,-X*s,owner)
            for v0,v1 in [(0,.075),(.892,1)]:
                grid([[point(q,v)-X*s*.029 for v in [v0,v1]] for q in qs],BLACK,-X*s,owner)
                v=v1 if v0==0 else v0
                grid([[point(q,v)-X*s*d for d in [0,.030]] for q in qs],BLACK,Z if v0==0 else -Z,owner)
            grid([[point(q,1)-X*s*d for d in [0,.030]] for q in qs],BLACK,Z,owner)
            for a,b in [(d0,d0+.055),(d1-.061,d1)]:
                grid([[point(q,v)-X*s*.029 for v in lin(0,1,10)] for q in [a,b]],BLACK,-X*s,owner)
                q=b if a==d0 else a
                grid([[point(q,v)-X*s*d for v in lin(0,1,10)] for d in [0,.03]],BLACK,-Y if a==d0 else Y,owner)
            tube([point(q,.923)-X*s*.031 for q in qs],.0062,DARK,owner,n=6)
        else:
            # Fixed side glass and inner pillar finishings. Keep inner
            # surfaces separate from the hinged portion.
            vs1=[0,.075,.34,.68,.892,1]
            def lining(i,j):
                z=(vs1[j]+vs1[j+1])*.5
                jj=next(a for a in range(len(vs)-1) if vs[a]<=z<=vs[a+1])
                return GLASS if mat(i,jj)==GLASS else BLACK
            grid([[point(q,v)-X*s*.008 for v in vs1] for q in qs],lining,-X*s,owner)
        if qb>d0:
            vline=[q for q in qs if d0<=q<=qend]
            if len(vline)>1:
                tube([point(q,.056)+X*s*.004 for q in vline],.0046,CHROME if sport else GUN,owner,n=5)
    if van:
        # Recessed service panels and two-tone diagonal livery on the cargo box.
        q1=d1+.10;q2=L-.315
        def vanpt(q,v,k=.007):return upper(q,v,s,k)
        if not LOW:grid([[vanpt(q,v) for v in [.093,.69,.785]] for q in lin(q1,q2,10)],colour('dee6e5'),X*s)
        if not LOW:
            tube([vanpt(q,.799,.008) for q in lin(q1,q2,10)],.008,INOX,n=5)
            tube([vanpt(q,.075,.012) for q in lin(q1,q2,10)],.009,GUN,n=5)
            tube([vanpt(q1,v,.011) for v in lin(.075,.79,5)],.0065,GUN,n=5)
            tube([vanpt(q2,v,.011) for v in lin(.075,.79,5)],.0065,GUN,n=5)
        # Each ribbon cuts diagonally up the shoulders.
        for i,col in enumerate([TEAL,TEALDEEP,AQUA]):
            a=q2-.60+i*.154
            grid([[vanpt(a+.28*v+u*(.121 if i<2 else .058),.104+.658*v,.011) for u in [0,1]] for v in lin(0,1,2 if LOW else 8)],col,X*s)
        if not LOW:
            a=q1+.067;b=q2-.643
            u0,u1=(a,b) if s<0 else (b,a)
            for y0,y1,band in [(.398,.702,2),(.218,.394,3)]:
                graphic([vanpt(u0,y1,.019),vanpt(u1,y1,.019),vanpt(u1,y0,.019),vanpt(u0,y0,.019)],band,X*s)
def gt_strip():
    half=[0,.124,.236,.351,.46,.546,.62,.692,.749,.805,.846,.881,.913,.933,.96,.982,1]
    return [-u for u in half[:0:-1]]+half

def roof_panels(stations):
    us=(([0,.56,.915,1] if van else [0,.57,.811,.927,1]) if LOW else [0,.195,.36,.48,.547,.62,.709,.775,.816,.850,.896,.913,.933,.96,1])
    us=[-t for t in us[:0:-1]]+us
    if sport and not LOW:us=gt_strip()
    if LOW:qs=stations
    else:qs=unique(stations+lin(c0,c1,12 if sport else 15)+lin(c1,c2,13 if sport else 18)+lin(c2,c3,12)+[c0+.024,c1-.027,c1+.012,c1+.086,c2-.075,c2+.016,c3-.024,L-.026,.044])
    def surface(i,j):
        q=(qs[i]+qs[i+1])/2;u=abs((us[j]+us[j+1])/2)
        if q<c0 or q>c3:return PAINT
        if u>.93:return PAINT
        windshield=c0<q<c1
        if windshield or q>c2:
            if van and q>c2:return PAINT
            if u>.905 or (not LOW and min(abs(k-q) for k in (c0,c1,c2,c3))<.026):return ROOF
            return GLASS
        if van:return PAINT
        if u>.852:return PAINT
        if u>.814 or (not LOW and not c1+.085<q<c2-.075):return BLACK
        return ROOF
    skin=grid([[top(q,u) for u in us] for q in qs],surface,Z)
    if sport:
        gt_fold(skin[0],us,True)
        gt_fold(skin[-1],us,False)
    if LOW:
        if hatch:
            def rear_lip(u,t):
                return P(u*(.706+.028*t),c2-.046+.426*t,mix(top(c2-.046,u,-.005).z,1.441-.061*u*u,t)+.021*sin(pi*t))
            grid([[rear_lip(u,t) for t in [0,.46,1]] for u in lin(-1,1,6)],PAINT,Z)
            grid([[rear_lip(u,1)-Z*h for h in [0,.024]] for u in lin(-1,1,6)],BLACK,-Y)
            for s in (-1,1):
                grid([[rear_lip(s,t),top(c2-.046+.273*t,s,-.016)] for t in [0,.46,1]],PAINT,X*s)
        if sport:
            grid([[top(L-.22+.20*t,u,.006+.035*t) for t in [0,1]] for u in lin(-.926,.926,7)],ROOF,Z)
            grid([[top(L-.02,u,h) for h in (.003,.041)] for u in lin(-.926,.926,7)],BLACK,-Y)
        if van:
            box(P(0,1.253,1.958),(1.042,.139,.088),GUN)
            for s in (-1,1):box(P(s*.391,1.253,1.988),(.263,.146,.064),AMBER)
        return
    # Curved headliner, inside glass and rubber surrounds. With ordinary
    # backface culling an open door otherwise exposes the sky through the roof.
    inner_u=[-1,-.91,-.76,-.53,-.26,0,.26,.53,.76,.91,1]
    grid([[top(q,u,-.034) for u in inner_u] for q in lin(c1,c2,21)],DARK,-Z)
    for a,b,dir in [(c0,c1,-1),(c2,c3,1)]:
        qlist=[a]+lin(a+.026,b-.026,12)+[b]
        def inner_mat(i,j):
            if i in (0,len(qlist)-2) or j in (0,len(inner_u)-2):return BLACK
            if dir>0 and van:return DARK
            return GLASS
        grid([[top(q,u,-.004)+Y*dir*.005 for u in inner_u] for q in qlist],inner_mat,-Z+Y*dir)
        for s in (-1,1):
            tube([top(q,.931*s,-.025)+Y*dir*.015 for q in qlist],.023,BLACK,n=7)
    for q in (c1,c2):
        tube([top(q,u,-.029) for u in inner_u],.022,DARK,n=7)
    for s in (-1,1):
        # Vertical shut line on both sides of the bonnet with a high ridge.
        hood=lin(.013 if hatch else .076,c0-.008,18)
        if sport:
            hood=lin(.077,c0-.008,27)
            tube([top(q,s*(.425+.436*ease((q-.15)/(c0-.15))),.004) for q in hood],.0035,GAP,n=5)
            tube([top(.033+.044*(u/.425)**4,u,.005) for u in lin(0,.425*s,9)],.0035,GAP,n=5)
        else:
            tube([top(q,s*(.74+.134*ease(q/c0)),.001) for q in hood],.0035,GAP,n=5)
        tube([top(q,.94*s,.002) for q in lin(c0,c1,17)],.0047,BLACK,n=5)
        if van:
            tube([top(q,s*.815,.004) for q in lin(c1+.16,c2-.13,17)],.019,INOX,n=8)
        else:
            tube([top(q,s*.862,.002) for q in lin(c1,c2,14)],.0035,GAP,n=5)
        # Pair of black aerodynamic wipers just above the cowl.
        q=c0+.039
        blade=[top(q+.015+.014*t,s*.413+t*.355-.046,.010) for t in lin(-1,1,12)]
        arm0=top(c0+.014,s*.427+.196,.010)
        arm1=blade[5]+Z*.006
        beam(arm0,arm1,.013,.011,BLACK)
        cyl(arm0-Z*.007,arm0+Z*.005,.019,BLACK,n=9)
        tube(blade,.007,BLACK,n=5)

    if not van:
        # Shark-fin aerial is behind the tinted glazing.
        fin=top(c2-.047,0,.002)
        hfin=max(.027,min(.076,H-fin.z-.003))
        oval(fin+Z*.011,.037,.084,.017,BLACK,n=14,h=4)
        grid([[fin+V((s*.021*(1-t*.83),.062*(1-t)-.041*t,.012+(hfin-.012)*t)) for s in [-1,1]] for t in [0,1]],BLACK,Y)
        for s in [-1,1]:
            poly([fin+V((s*.021,.062,.012)),fin+V((s*.003,-.041,hfin)),fin+V((s*.02,-.066,.012))],BLACK,X*s)
        if hatch:
            # A curved extension of the roof, with a tapering black lower
            # surface, two swept end plates and a recessed stop strip.
            us=lin(-1,1,27)
            vs=lin(0,1,9)
            def wing(u,v,f=0):
                q=c2-.043+.424*v-.037*u*u*v
                crown=top(c2-.043,u,.003).z
                z=mix(crown,1.438-.061*u*u,v)+.021*sin(pi*v)
                thick=.022+.012*sin(pi*v)
                return P(u*(.710+.031*v),q,z-f*thick)
            for f in (0,1):
                grid([[wing(u,v,f) for v in vs] for u in us],PAINT if not f else ROOF,Z if not f else -Z)
            for v in [0,1]:
                grid([[wing(u,v,f) for f in (0,1)] for u in us],PAINT,Y if not v else -Y)
            for sgn in (-1,1):
                grid([[wing(sgn,v,f) for f in (0,1)] for v in vs],PAINT,X*sgn)
                # Last two ribs merge this blade into the C pillars.
                for a in [.878,.96]:
                    def foot(v):
                        q=c2-.019+.242*v
                        return top(q,a*sgn,-.005)
                    grid([[wing(a*sgn,.082+.61*v,1),foot(v)] for v in lin(0,1,8)],ROOF,X*sgn*(1 if a>.9 else -1))
                grid([[wing(a*sgn,.692,1),top(c2+.223,a*sgn,-.005)] for a in [.878,.96]],ROOF,-Y)
            grid([[wing(u,1,f)-Y*.002 for f in [.17,.88]] for u in lin(-.315,.315,12)],BRAKE,-Y)
            blade=[top(c3-.045-.038*t,t*.704-.39,.010) for t in lin(0,1,12)]
            tube(blade,.008,BLACK,n=6)
            pivot=top(c3-.025,.127,.016)
            beam(pivot,blade[5]+Z*.005,.020,.012,BLACK)
            cyl(top(c3-.025,.127,-.003),pivot,.017,BLACK,n=10)
        else:
            # Recessed panel with a single rigid carrier and concealed
            # slides. Its local origin is also the animation pivot.
            name='Aerofoil'
            pivots[name]=top(L-.29,0)
            us=lin(-.94,.94,32)
            def spoiler(u,t,h):
                q=L-.332+.266*t+(.02-.097*t)*u*u
                return top(q,u,h+.029*t*t+.004*sin(pi*t))
            for h,m,axis in [(.019,PAINT,Z),(.004,BLACK,-Z)]:
                grid([[spoiler(u,t,h) for t in lin(0,1,5)] for u in us],m,axis,name)
            for t,axis in [(0,Y),(1,-Y)]:
                grid([[spoiler(u,t,h) for h in [.004,.019]] for u in us],GUN,axis,name)
            for side in (-1,1):
                grid([[spoiler(.94*side,t,h) for h in [.004,.019]] for t in lin(0,1,5)],GUN,X*side,name)
                anchor=spoiler(.545*side,.509,.004)
                box(anchor-Z*.102,(.056,.048,.197),GUN,name,bevel=.006)
                box(anchor-Z*.11-Y*.024,(.030,.006,.174),BLACK,name)
                box(anchor-Z*.041,(.085,.064,.041),BLACK,bevel=.008)
            grid([[spoiler(u,1,h)-Y*.002 for h in [.005,.014]] for u in lin(-.263,.263,18)],BRAKE,-Y,name)
    else:
        # Recessed amber marker bar sitting in the roof lip. Individual
        # reflector cells remain visible from the front at daytime exposure.
        c=P(0,1.258,1.941)
        box(c,(1.131,.179,.053),GUN,bevel=.015)
        box(c+Z*.039,(1.116,.181,.050),BLACK,bevel=.014)
        for s in (-1,1):
            box(c+X*s*.413+Z*.049,(.291,.177,.058),colour('db6913'),bevel=.017)
            for j in range(5):
                box(c+X*s*(.301+.055*j)+Z*.049+Y*.007,(.048,.169,.060),AMBER,bevel=.009)
                box(c+X*s*(.303+.055*j)+Z*.049+Y*.094,(.037,.006,.017),colour('ffe994'),bevel=.002)
            # Mount into the leading edge of the roof behind the windscreen.
            box(c+X*s*.377-Z*.043-Y*.028,(.103,.099,.064),BLACK,bevel=.011)

def shutlines(s):
    # True door cut on the front doors, aft scribe for fixed rear doors.
    for q in (d0,d1,d2):
        z0=lower(q)+.04
        vline=[flank(q,z,s,.002) for z in lin(z0,belt(q),17)]
        vline+=[upper(q,v,s,.002) for v in lin(0,1,12)[1:]]
        tube(vline,.0049 if q!=d2 else .0042,GAP,n=5)
    tube([flank(q,lower(q)+.081,s,.002) for q in lin(d0,ax[1]-arch_r-.02,22)],.004,GAP,n=5)
    for i,q in enumerate([d1-.154,d2-.238]):
        obj=door(s) if i==0 else B
        z=belt(q)-(.137 if van else .145)
        centre=flank(q,z,s,-.002)
        oval(centre,.007,.101,.023,GAP,obj,n=16,h=5,p=.65)
        box(centre+X*s*.006,(.009,.162,.024),INOX if sport else PAINT,obj,bevel=.004)
        box(centre+X*s*.011+Y*.054,(.004,.023,.012),BLACK,obj,bevel=.001)
    # Pinched lower crease fades before the wheel opening.
    qs=lin(d0+.048,ax[1]-arch_r-.024,20)
    if van:
        for qa,qb,owner in ((.26,d0,B),(d0,d1,door(s)),(d1,L-.14,B)):
            pts=unique(lin(qa,qb,14)+[a for a in ax if qa<a<qb])
            for h0,h1,mat in [(.812,.967,TEAL),(.976,1.004,AQUA),(.779,.806,TEALDEEP)]:
                grid([[flank(q,z,s,.007) for z in lin(h0,h1,4)] for q in pts],mat,X*s,owner)
        c=flank((d0+d1)*.5,.591,s,.006)
        a,b=Y*(s*.342),Z*.059
        graphic([c-a+b,c+a+b,c+a-b,c-a-b],4,X*s,door(s))
        box(flank(3.15,1.079,s,.015),(.025,1.474,.024),INOX,bevel=.007)
    else:
        # Body-colour charging flap with a flush seam.
        if s==-1:
            q=ax[1]+.2;h=belt(q)-.154
            tube([flank(q+.087*signedpow(cos(t),.59),h+.071*signedpow(sin(t),.59),s,.002) for t in lin(0,TAU,24)[:-1]],.0031,GAP,n=5,closed=True)
def inner_door(s):
    obj=door(s)
    # Real interior panel thickness and sealed hinge/latch edges.
    qs=lin(d0,d1,14)
    grid([[flank(q,mix(base+.04,belt(q),t),s,-.086) for t in [0,.1,.4,.68,.9,1]] for q in qs],DARK,-X*s,obj)
    for q,norm in [(d0,Y),(d1,-Y)]:
        grid([[flank(q,z,s,d) for d in [-.086,-.003]] for z in lin(base+.01,belt(q),13)],BLACK,norm,obj)
        grid([[upper(q,v,s,d) for d in [-.036,0]] for v in lin(0,1,10)],BLACK,norm,obj)
    for j in (0,1):
        grid([[flank(q,belt(q) if j else base,s,d) for d in [-.086,.001]] for q in qs],BLACK,Z if j else -Z,obj)
    if not LOW:
        c=flank((d0+d1)*.5,belt((d0+d1)*.5)-.237,s,-.105)
        box(c,(.084,.582,.060),BOLSTER,obj,bevel=.021)
        box(c+Y*.078+Z*.116,(.032,.161,.035),INOX,obj,bevel=.010)
        box(c+Y*.112+Z*.033,(.062,.121,.015),GAP,obj,bevel=.005)
        # Inboard seal belongs to the frame, not to the moving door.
        tube([flank(q,base+.112,s,-.108) for q in qs],.023,BLACK,n=7)
        for q in [d0,d1]:
            tube([flank(q,v,s,-.09) for v in lin(base+.122,belt(q),11)],.024,BLACK,n=6)
            tube([upper(q,v,s,-.045) for v in lin(0,1,13)],.018,BLACK,n=7)
        tube([upper(q,1,s,-.038)-Z*.004 for q in lin(d0,d1,20)],.022,BLACK,n=8)
        # Recessed speaker grille, release pull and power-window switch.
        speaker=flank(d0+.176,base+.215,s,-.092)
        cyl(speaker,speaker-X*s*.011,.062,GUN,obj,n=18)
        cyl(speaker-X*s*.011,speaker-X*s*.014,.056,BLACK,obj,n=18)
        for j in range(-3,4):
            p=speaker-X*s*.016+Z*j*.013
            beam(p-Y*(.048-.005*abs(j)),p+Y*(.048-.005*abs(j)),.002,.003,DARK,obj)
        box(c+Y*.115+Z*.045-X*s*.021,(.023,.050,.010),GUN,obj,bevel=.003)
        box(c+Z*.127-X*s*.022+Y*.075,(.014,.097,.017),CHROME,obj,bevel=.005)
def wing(s):
    q=d0+.161
    c=flank(q,belt(q)-.033,s,.002)
    t=c+X*s*.088-Y*.055+Z*.135
    rx,ry,rz=(.111,.092,.123) if van else (.101,.080,.059)
    tilt=-s*.226
    axis=X*cos(tilt)+Y*sin(tilt)
    normal=X*sin(tilt)-Y*cos(tilt)
    return t+normal*(ry+.005),axis,normal,rx,rz

def mirror(s):
    obj=door(s);q=d0+.161
    c=flank(q,belt(q)-.033,s,.002)
    end=c+X*s*.062-Y*.055+Z*.112
    beam(c,end,.058,.05,BLACK,obj)
    t=end+X*s*.026+Z*.023
    shape=(.101,.080,.059) if not van else (.111,.092,.123)
    rx,ry,rz=shape
    oval(t,rx,ry,rz,ROOF,obj,n=20,h=9,p=.68)
    oval(t+Z*rz*.354+Y*.013,rx*.989,ry*.856,rz*.692,PAINT if not van else DARK,obj,n=17,h=6,p=.71)
    cen,width,norm,rx,rz=wing(s)
    oval(cen-norm*.013,rx*.967,.027,rz*.948,BLACK,obj,n=24,h=8,p=.52,axes=(width,-norm,Z))
    # A deep ring keeps the rear camera texture inside the housing at
    # shallow viewing angles. The glass face is flat and slightly recessed.
    def edge(a,b,d):
        return [cen+norm*d+width*(a*rx*signedpow(cos(t),.58))+Z*(b*rz*signedpow(sin(t),.58)) for t in lin(0,TAU,36)[:-1]]
    rim=[edge(.926,.943,.003),edge(.927,.934,.021),edge(.882,.903,.027),edge(.811,.762,.027),edge(.792,.744,.019)]
    grid(rim,lambda i,j:GUN if i==1 else BLACK,obj=obj,loop=True,flip=True)
    tri_fan(rim[-1],cen+norm*.019,norm,ROOF,obj)
    tube([t+X*s*rx*sin(a)+Y*ry*cos(a)+Z*.005 for a in lin(.24,1.29,10)],.0055,AMBER,obj,n=5)

def nose(u,t,front,off=0):
    q,sign=(0,1) if front else (L,-1)
    z=mix(base,belt(q),t)
    camber=(.022 if front else .024)*(1-u*u)*ease(t)
    if sport:
        camber+=(.046 if front else .042)*(1-u*u)*ease((t-.52)/.48)
    plan=gt_plan(u) if sport else u*u
    return P(bulge(q,z)*u,q+retreat(q,z)+end_bow(q,z)*plan-off*sign,z+camber)
def gt_fold(row,us,front):
    """One smooth reflection across the bumper/lid boundary. Average the
    tangent planes on either side in local space even at different LODs.
    Leave the lamp openings, door cuts and lower trim hard edged.
    """
    q=.017 if front else L-.017
    points=mesh(B).custom
    for i,u in zip(row,us):
        du=nose(min(1,u+.014),1,front)-nose(max(-1,u-.014),1,front)
        low=nose(u,1,front)-nose(u,.948,front)
        high=top(q,u)-nose(u,1,front)
        n=du.cross(low.normalized()+high.normalized()).normalized()
        points[i]=tuple(-n if front else n)

def gt_optics(s):
    # A swept, convex reflector and four individually hooded lights.
    # Parametrize in ground coordinates first and project each ring back
    # onto the same analytic fender that carries the bonnet.
    mid=GT_COUPE[4]/GT_COUPE[1]*W*.397
    r=.081*GT_SALOON[1]/GT_SALOON[0]*L
    def lens(x,y,h):
        q=.297+.194*y
        px=mid+.96*r*x+.028*y
        return top(q,s*px/eave(q)[1],h+.013+.021*max(0,1-x*x-y*y))
    def ring(a,r,h):return lens(cos(a)*r,sin(a)*r,h)
    axis=(Y*.85+Z).normalized()
    arcs=lin(0,TAU,12 if LOW else 36)
    def band(points,m):
        grid([[ring(a,r,h) for r,h in points] for a in arcs],m,axis)
    if not LOW:
        band([(1.139,-.032),(1.083,-.011),(1.043,.002),(1.014,.004)],PAINT)
        band([(1.014,.004),(.986,.006),(.946,.011)],GAP)
        band([(.946,.011),(.922,.016),(.895,.012)],CHROME)
        band([(.895,.012),(.868,.01),(.822,.005)],GUN)
    band([(.824 if not LOW else 1,.005),(.49,.006),(.001,.007)],BLACK)
    if not LOW:
        band([(.784,.008),(.759,.010)],INOX)
        for y in (-.351,.37):
            for x in (-.393,.393):
                def pad(w,d,z,m):
                    grid([[lens(x+a*w,y+b*d,z) for b in [-1,0,1]] for a in [-1,0,1]],m,axis)
                pad(.223,.177,.011,GUN)
                pad(.198,.144,.018,BLACK)
                pad(.147,.074,.022,LAMP)
        for a0,a1 in [(1.98,2.71),(.43,1.16),(-2.71,-1.98),(-1.16,-.43)]:
            grid([[ring(a,r,.014) for r in (.80,.856)] for a in lin(a0,a1,7)],LAMP,axis)
        # Glazed round projector, its milled bezel and blue lens.
        for a,b,z,m in [(.274,.197,.013,INOX),(.202,.151,.018,BLACK),(.157,.012,.025,metal('294759'))]:
            grid([[lens(cos(t)*k,sin(t)*k*.737,z) for k in [a,b]] for t in lin(0,TAU,19)],m,axis)
        grid([[lens(i,j,.028) for i in (-.082,.082)] for j in (.027,.066)],WHITE,axis)
    else:
        band([(.83,.017),(.65,.018)],LAMP)

def fascia(front):
    norm=Y if front else -Y
    us=lin(-1,1,10 if LOW else 44)
    if sport and not LOW:us=gt_strip()
    ts=[0,.35,.74,1] if LOW else [0,.08,.14,.22,.28,.38,.48,.58,.7,.74,.8,.87,.95,1]
    skin=grid([[nose(u,t,front) for t in ts] for u in us],PAINT,norm)
    if sport:gt_fold([row[-1] for row in skin],us,front)
    # Dark outer trim follows the bonnet profile to the leading corner.
    def patch(coeff,m,depth=.005,profile=1,both=False):
        for sign in ([-1,1] if both else [1]):
            coords=[]
            for (x0,y0,z0),(x1,y1,z1) in zip(coeff,coeff[1:]):
                count=max(1,int(abs(x0-x1)*(7 if LOW else 25)+.45))
                for v in lin(0,1,count)[:-1]:coords.append((sign*mix(x0,x1,v),mix(y0,y1,v),mix(z0,z1,v)))
            x,y,z=coeff[-1];coords.append((sign*x,y,z))
            grid([[nose(x,mix(y,z,t),front,depth) for t in lin(0,1,profile if not LOW else 1)] for x,y,z in coords],m,norm)
    def bead(line,r,m,off=.02,sym=False,n=5):
        if LOW:return
        for s in ([-1,1] if sym else [1]):
            pts=[]
            for a,b in zip(line,line[1:]):
                pts+=[nose(s*mix(a[0],b[0],t),mix(a[1],b[1],t),front,off) for t in lin(0,1,max(1,int(abs(a[0]-b[0])*22)))[:-1]]
            pts.append(nose(s*line[-1][0],line[-1][1],front,off))
            tube(pts,r,m,n=n)
    def tagpatch(center,t,width,ht,band,forward=.045):
        c=nose(center,t,front,forward)
        lr=X*(-1 if front else 1)*width/2
        ud=Z*ht/2
        graphic([c-lr+ud,c+lr+ud,c+lr-ud,c-lr-ud],band,norm)
    def join_corner(t0,t1,depth,side_offset,material):
        for sgn in (-1,1):
            grid([[nose(sgn,t,front,depth*cos(theta))+X*sgn*side_offset*sin(theta)
                     for t in lin(t0,t1,2 if not LOW else 1)] for theta in lin(0,pi/2,6 if not LOW else 2)],
                 material,(norm+X*sgn).normalized())
    if not van:
        if front and not sport:
            join_corner(.765,.898,.012,.008,ROOF)
            join_corner(.845,.879,.023,.013,LAMP)
            if not LOW:join_corner(.818,.841,.017,.014,AMBER)
        elif not front:
            join_corner(.733,.936,.010,.009,ROOF)
            join_corner(.788,.904,.015,.014,RED)
            join_corner(.865,.899,.022,.018,BRAKE)
    if not LOW:
        join_corner(.00,.135 if front else .167,.009,.015,BLACK)
    # Splitter, bumper and lower air guide are separate solids.
    strip=.135 if front else .229
    patch([(-1,.002,strip+.083),(-.77,-.008,strip+.035),(-.68,-.007,strip),(-.47,-.007,strip-.022),(0,-.009,strip),(.47,-.007,strip-.022),(.68,-.007,strip),(.77,-.008,strip+.035),(1,.002,strip+.083)],BLACK,.007,3)
    if not LOW:
        grid([[nose(u,.001,front,.039)-Z*.008,nose(u,.061,front,.019),nose(u,.117,front,.013)] for u in us],GUN if sport else BLACK,norm)
        grid([[nose(u,.001,front,.039)-Z*.008,nose(u,.001,front,-.171)-Z*.003] for u in us],GAP,-Z)
        for s in (-1,1):
            grid([[flank(q,base+h,s,.016 if h<.06 else .004) for h in [0,.058,.135]] for q in (lin(0,.30,8) if front else lin(L-.29,L,8))],BLACK,X*s)
    if front:
        if sport:
            # Elliptic ventilation openings, nested lips and deep air vanes.
            # The right and left halves sit on the same cambered bumper skin.
            def inlet(side,scale,depth,mat):
                cols=[]
                for a in lin(-pi/2,pi/2,8 if LOW else 24):
                    x=sin(a)
                    r=max(.002,cos(a))**.72
                    offset=.752 if side else 0
                    w=.215 if side else .547
                    middle=(.405+.034*x if side else .35)
                    h=(.213 if side else .217)*r*scale
                    u=offset+scale*w*x
                    cols.append((u,middle-h,middle+h))
                patch(cols,mat,depth,3 if side else 2,side)
            for side in [False,True]:
                if not LOW:inlet(side,1.035,.009,GUN)
                inlet(side,1,.014,GAP)
            patch([(-.531,.667,.67),(-.429,.647,.703),(-.24,.643,.727),(0,.645,.731),
                   (.24,.643,.727),(.429,.647,.703),(.531,.667,.67)],ROOF,.013,2)
            patch([(.546,.617,.624),(.613,.646,.671),(.721,.684,.716),(.805,.696,.731),
                   (.886,.694,.727),(.939,.68,.701),(.952,.667,.672)],LAMP,.021,1,True)
            if not LOW:
                for s in [-1,1]:
                    grid([[flank(q,belt(q)-h,s,.009) for h in [.122,.141]] for q in lin(.25,.395,6)],AMBER,X*s)
                for j in range(5):
                    t=.211+.070*j
                    half=.52*(1-abs((t-.35)/.217)**2)**.72
                    patch([(-half,t,t+.013),(half,t,t+.013)],DARK,.019)
                for j in range(4):
                    u=.623+.085*j
                    v=(u-.752)/.215
                    mid=.405+.034*v
                    dz=.186*(1-v*v)**.36
                    line=[(u-.026,mid+dz),(u-.011,mid+.07),(u+.019,mid-.083),(u+.036,mid-dz)]
                    grid_pts=[nose(x,y,True,.033) for x,y in line]
                    for s in (-1,1):
                        vane=[[V((s*(p.x+j),p.y+k,p.z)) for j,k in [(-.019,-.016),(0,0),(.011,-.002),(.027,-.019)]] for p in grid_pts]
                        grid(vane,DARK,Y)
                    bead(line,.0046,INOX,.035,True,4)
                bead([(.129,.124),(.453,.10),(.707,.122),(.853,.162),(.946,.234)],.005,GUN,.031,True)
        else:
            # Recessed radiator and triangular brake-cooling ducts.
            patch([(-.673,.148,.170),(-.619,.122,.309),(-.545,.118,.469),(-.46,.105,.492),(0,.103,.504),(.46,.105,.492),(.545,.118,.469),(.619,.122,.309),(.673,.148,.170)],GAP,.011,4)
            patch([(.653,.375,.456),(.742,.167,.533),(.895,.151,.606),(.948,.252,.581),(.972,.455,.550)],BLACK,.011,3,True)
            patch([(.680,.161,.19),(.782,.13,.209),(.904,.138,.503),(.943,.277,.558)],GUN,.016,2,True)
            if not LOW:
                for j in range(7):
                    x=.62-.017*j;t=.149+.044*j
                    patch([(-x,t,t+.012),(0,t,t+.012),(x,t,t+.012)],DARK,.017)
                for s in (-1,1):
                    for j in range(3):
                        x=s*(.762+.044*j)
                        a=nose(x,.247,front,.018);b=nose(x+.039*s,.511+.021*j,front,.018)
                        beam(a,b,.012,.012,GUN)
                bead([(.542,.478),(.628,.246),(.692,.158),(.837,.141)],.006,INOX,.019,True)
        # Thin daylight signature and a layered, stepped projector housing.
        if van:
            patch([(-1,.63,.865),(-.865,.615,.885),(0,.63,.895),(.865,.615,.885),(1,.63,.865)],ROOF,.008,3)
            patch([(-1,.534,.602),(0,.549,.618),(1,.534,.602)],TEAL,.012)
            patch([(.58,.74,.819),(.77,.733,.821),(.942,.73,.830)],LAMP,.020,1,True)
            patch([(.66,.68,.697),(.91,.648,.67)],AMBER,.018,1,True)
        elif sport:
            for s in (-1,1):gt_optics(s)
        else:
            patch([(-.46,.67,.779),(0,.697,.75),(.46,.67,.779)],ROOF,.011,2)
            patch([(.268,.73,.76),(.427,.656,.792),(.697,.64,.867),(.87,.651,.891),(.988,.754,.901),(.999,.832,.899)],ROOF,.013,3,True)
            if LOW:
                patch([(.569,.696,.732),(.78,.697,.762),(.883,.732,.768)],colour('b5d7ed'),.019,1,True)
            if not LOW:
                patch([(.522,.692,.742),(.747,.675,.795),(.93,.725,.805)],GUN,.017,2,True)
                for s in (-1,1):
                    for j in range(3):
                        c=nose(s*(.608+j*.113),.735 if j!=2 else .757,front,.021)
                        box(c,(.064,.017,.034),CHROME,bevel=.006)
                        box(c+Y*.011,(.046,.008,.024),LAMP,bevel=.003)
                bead([(.380,.717),(.451,.693),(.604,.689),(.831,.696)],.0037,INOX,.027,True)
            patch([(.339,.740,.754),(.517,.773,.814),(.810,.829,.864),(.966,.852,.883),(.995,.853,.88)],LAMP,.024,1,True)
            patch([(.914,.68,.716),(.975,.794,.864),(.993,.845,.876)],LAMP,.023,1,True)
            patch([(.423,.739,.756),(.555,.718,.752)],AMBER,.026,1,True)
        if not LOW and not sport:
            for s in (-1,1):
                def wrap(q,t,o):return flank(q,mix(base,belt(q),t),s,o)
                pp=lin(0,.295,11)
                grid([[wrap(q,h,.008) for h in [mix(.761,.937,q/.295),mix(.900,.938,q/.295)]] for q in pp],ROOF,X*s)
                grid([[wrap(q,h,.013) for h in [mix(.851,.926,q/.277),mix(.877,.936,q/.277)]] for q in pp[:-1]],LAMP,X*s)
                grid([[wrap(q,h,.014) for h in [mix(.818,.898,q/.277),mix(.843,.918,q/.277)]] for q in pp[:-1]],AMBER,X*s)
            # Give the centre shut line its own shallow groove.
            if hatch:
                tube([top(.013,u,.002) for u in lin(-.74,.74,44)],.0036,GAP,n=5)
            else:
                bead([(-.85,.982),(0,.989),(.85,.982)],.0036,GAP,.004)
    else:
        if van:
            patch([(-1,.36,.51),(0,.36,.51),(1,.36,.51)],TEAL,.012,2)
            patch([(-1,.519,.556),(1,.519,.556)],AQUA,.013)
            patch([(.738,.342,.992),(.948,.337,.985)],BLACK,.015,4,True)
            for t0,t1,mat in [(.375,.557,BRAKE),(.582,.656,WHITE),(.684,.754,AMBER),(.782,.961,BRAKE)]:
                patch([(.767,t0,t1),(.915,t0,t1)],mat,.021,2,True)
            # Split tailgate with two glazed cargo doors and a gasket.
            def winpt(q,u,o):
                v=top(q,u)
                return v-Y*o
            for s in (-1,1):
                for u0,u1,a,b,col,depth in [(.012,.876,L-.147,L-.020,BLACK,.012),(.052,.811,L-.138,L-.035,ROOF,.020)]:
                    grid([[winpt(q,u*s,depth) for u in lin(u0,u1,2 if LOW else 4)] for q in lin(a,b,7 if LOW else 9)],col,-Y)
                if not LOW:
                    c=nose(s*.504,.83,False,.024)
                    box(c,(.174,.039,.036),BLACK,bevel=.012)
            if not LOW:
                bead([(0,.271),(0,.99)],.005,GAP,.017)
                tagpatch(-.30,.696,.486,.085,4,.046)
                # Central high-mount stop lamp and concealed upper hinges.
                p=top(L-.182,0,.007)
                box(p,(.494,.056,.042),BLACK,bevel=.011)
                box(p-Y*.026,(.445,.014,.028),BRAKE,bevel=.005)
                for s in (-1,1):
                    for height in [.594,.895]:
                        p=nose(s*.686,height,False,.014)
                        box(p,(.064,.021,.044),GUN,bevel=.006)
                        cyl(p-Z*.032-Y*.011,p+Z*.032-Y*.011,.009,INOX,n=8)
                for h in [.115,.188]:
                    patch([(.791,h,h+.015),(.957,h,h+.025)],GUN,.012,1,True)
        else:
            # A black glass brow, broken pixel light guides and small,
            # recessed turn/reverse elements distinguish the rear silhouette.
            if sport:
                # A curved, edge-lit band just beneath the rear deck.
                patch([(-1,.733,.936),(-.846,.692,.947),(-.686,.69,.939),(-.397,.712,.92),(0,.72,.915),(.397,.712,.92),(.686,.69,.939),(.846,.692,.947),(1,.733,.936)],ROOF,.010,4)
                patch([(-1,.846,.911),(-.727,.84,.906),(0,.835,.901),(.727,.84,.906),(1,.846,.911)],colour('7e0921'),.014,1)
                patch([(-1,.865,.899),(-.777,.861,.894),(-.479,.864,.887),(0,.86,.884),(.479,.864,.887),(.777,.861,.894),(1,.865,.899)],BRAKE,.023)
                patch([(.41,.792,.808),(.699,.778,.809),(.908,.784,.836),(.994,.812,.843)],RED,.018,1,True)
                if not LOW:
                    for j in range(10):
                        u=.457+j*.047
                        patch([(u,.792,.807),(u+.029,.792,.813)],BRAKE if j>4 else REFLECT,.021,1,True)
                    patch([(.468,.727,.748),(.771,.728,.746)],WHITE,.018,1,True)
            else:
                patch([(-1,.733,.936),(-.814,.666,.926),(-.533,.655,.891),(-.405,.718,.879),(0,.74,.875),(.405,.718,.879),(.533,.655,.891),(.814,.666,.926),(1,.733,.936)],ROOF,.010,4)
                patch([(.373,.743,.777),(.60,.677,.864),(.827,.699,.893),(.985,.794,.903)],RED,.015,3,True)
                patch([(-1,.866,.899),(-.762,.841,.883),(-.39,.813,.854),(0,.81,.845),(.39,.813,.854),(.762,.841,.883),(1,.866,.899)],BRAKE,.022,1)
                patch([(.437,.738,.765),(.61,.712,.748),(.83,.729,.763),(.968,.814,.862),(.99,.87,.899)],BRAKE,.025,1,True)
                if not LOW:
                    patch([(.515,.765,.803),(.728,.772,.805),(.901,.799,.84)],GAP,.025,1,True)
                    for j in range(4):
                        u=.553+j*.064
                        patch([(u,.773,.785),(u+.031,.785,.822),(u+.047,.81,.825)],REFLECT,.028,1,True)
                    patch([(.48,.712,.726),(.584,.679,.694),(.645,.683,.697)],WHITE,.024,1,True)
            if not LOW:
                tagpatch(0,.773,.405,.037,1,.030)
                for s in (-1,1):
                    def wrap(q,t,o):return flank(L-q,mix(base,belt(L-q),t),s,o)
                    aa=.324 if hatch else .419
                    grid([[wrap(q,h,.009) for h in [mix(.728,.915,q/aa),mix(.939,.919,q/aa)]] for q in lin(0,aa,14)],ROOF,X*s)
                    grid([[wrap(q,h,.014) for h in [mix(.794,.91,q/aa),mix(.908,.918,q/aa)]] for q in lin(0,aa,14)],RED,X*s)
                    grid([[wrap(q,h,.018) for h in [mix(.865,.908,q/aa),mix(.898,.917,q/aa)]] for q in lin(0,aa,14)],BRAKE,X*s)
                    seam=[top(q,s*mix(.884,.81,ease((q-c3)/(L-c3))),.001) for q in lin(c3,L,10)]
                    tube(seam,.0037,GAP,n=6)
                    bead([(s*.81,.992),(s*.748,.898),(s*.714,.636),(s*.746,.357),(s*.684,.319),(0,.319)],.0035,GAP,.006)
                    # Genuine body-colour edge around the hatch.
                    tube([flank(L-.142-.037*t,belt(L-.142-.037*t)*(.871+.095*t),s,.014) for t in lin(0,1,5)],.003,GAP,n=5)
            # Spoiler edge, rear fog lamps and diffuser.
            patch([(.668,.268,.291),(.78,.263,.306),(.939,.313,.355),(.956,.349,.358)],RED,.014,1,True)
            if sport:
                patch([(-1,.006,.126),(-.92,.008,.218),(-.82,.006,.247),(-.68,.009,.229),(-.51,.009,.18),
                       (0,.006,.164),(.51,.009,.18),(.68,.009,.229),(.82,.006,.247),(.92,.008,.218),(1,.006,.126)],GAP,.015,3)
            else:
                patch([(-.68,.023,.135),(-.47,.027,.198),(0,.031,.208),(.47,.027,.198),(.68,.023,.135)],GAP,.014,2)
            if not LOW:
                for u in ([-.471,-.214,.214,.471] if sport else [-.545,-.372,-.20,.20,.372,.545]):
                    p=nose(u,.11,False,.019)
                    box(p,(.014,.118 if sport else .122,.090 if sport else .128),GUN,bevel=.003)
                for u in [-.675,-.464,.464,.675]:
                    p=nose(u,.3,False,.008)
                    cyl(p,p-Y*.005,.013,GUN,n=10)
                for s in (-1,1):
                    if sport:
                        # Paired, staggered tailpipes with rolled lips.
                        for j in range(2):
                            c=nose((.71+.163*j)*s,.133,False,.046-.01*j)
                            for a,b,m in [(.061,.05,GUN),(.051,.044,CHROME),(.044,.027,BLACK)]:
                                grid([[c+X*k*cos(t)+Z*k*.921*sin(t)-Y*(.009 if k>=.044 else -.003) for k in (a,b)] for t in lin(0,TAU,23)],m,-Y)
                            tri_fan([c+X*.027*cos(t)+Z*.0249*sin(t)+Y*.003 for t in lin(0,TAU,23)[:-1]],c+Y*.003,-Y,GAP)
                    elif s==1:
                        for j in range(3):
                            u=.78+j*.05
                            patch([(u,.112,.151),(u+.038,.18,.202)],GUN,.026,1,True)
            if not LOW:
                # Model name badge is built from short chrome strokes.
                shapes={
                  'E':[[(-1,1),(-1,-1)], [(-1,1),(1,1)], [(-1,0),(.72,0)],[(-1,-1),(1,-1)]],
                  'V':[[(-1,1),(0,-1),(1,1)]],
                  'G':[[ (.9,.7),(.5,1),(-.67,1),(-1,.64),(-1,-.65),(-.67,-1),(.92,-1),(.92,0),(0,0)]],
                  'T':[[(-1,1),(1,1)],[(0,1),(0,-1)]]}
                for j,char in enumerate(C['code']):
                    for stroke in shapes[char]:
                        pts=[nose(.553+j*.055+.020*x,.565+.024*y,False,.008) for x,y in stroke]
                        tube(pts,.0034,CHROME,n=6)
                eye=nose(0,.663,False,.013)
                cyl(eye,eye-Y*.012,.013,BLACK,n=12)
                cyl(eye-Y*.012,eye-Y*.014,.007,ROOF,n=12)
            # A shallow, trapezoidal number-plate pocket.
            patch([(-.438,.523,.606),(-.383,.416,.630),(0,.406,.642),(.383,.416,.630),(.438,.523,.606)],GUN if sport else DARK,.010,3)
    plate_h=.357 if front else .415 if van else .527
    face=nose(0,plate_h,front,.027)
    if LOW:
        poly([face+X*x+Z*z for x,z in [(-.247,-.054),(.247,-.054),(.247,.054),(-.247,.054)]],WHITE,norm)
        return
    box(face,(.564,.038,.141),BLACK,bevel=.012)
    box(face+norm*.019,(.533,.010,.118),INOX,bevel=.004)
    tagpatch(0,plate_h,.512,.108,0,.0525)
    if not front:
        for s in (-1,1):
            box(face+X*s*.177+Z*.074+norm*.006,(.047,.021,.011),WHITE,bevel=.003)
    else:
        c=top(.217,0,.007) if sport else nose(0,.604 if not van else .757,front,.025)
        # Original paired slanted bars, subtly raised above the nose.
        for s in (-1,1):
            if sport:beam(top(.238,.017*s-.014,.009),top(.188,.017*s+.014,.009),.012,.007,CHROME)
            else:beam(c+X*(s*.013-.009)-Z*.014,c+X*(s*.013+.009)+Z*.014,.009,.009,CHROME)

def make_wheel(s,i):
    obj=wheel(s,i);c=pivots[obj];u=X*s
    w=C['tyre']/2;r=rad;rr=(.745 if sport else .732 if hatch else .658)*r
    # Parametric sidewalls and shallow rounded tread shoulder.
    if LOW:
        lathe(c,u,[(-w,r*.87),(-w*.76,r),(w*.76,r),(w,r*.88),(w,rr)],RUBBER,obj,12)
        tri_fan([c+u*w+(Y*cos(a)+Z*sin(a))*rr for a in lin(0,TAU,12)[:-1]],c+u*w,u,colour('37424e'),obj)
        n=6 if van else 5
        for j in range(n):
            a=TAU*j/n
            pts=[c+u*(w+.002)+(Y*cos(a+t)+Z*sin(a+t))*rr*k for k,t in [(.092,-.27),(.965,-.089),(.947,.198),(.084,.38)]]
            poly(pts,CHROME,u,obj)
        tri_fan([c+u*(w+.004)+(Y*cos(a)+Z*sin(a))*rr*.233 for a in lin(0,TAU,6)[:-1]],c+u*(w+.004),u,INOX,obj)
        return
    profile=[(-w*.89,rr*.901),(-w,rr*1.14),(-w*.927,r*.947),(-w*.855,r*.991),(-w*.705,r),(-w*.265,r),(-w*.237,r*.994),(-w*.196,r),(w*.196,r),(w*.237,r*.994),(w*.265,r),(w*.705,r),(w*.855,r*.991),(w*.922,r*.969),(w*.99,r*.907),(w,r*.844),(w,rr*1.06),(w*.96,rr*.975)]
    lathe(c,u,profile,RUBBER,obj,48)
    lathe(c,u,[(-w*.90,rr*.928),(-w*.895,rr*.959),(w*.98,rr*.981),(w*1.016,rr*.96),(w*1.02,rr*.927),(w*.965,rr*.898),(w*.38,rr*.899)],lambda i,j:[GUN,GUN,CHROME,RIM,GUN,GUN][i],obj,48)
    # Reverse-facing barrel disc, barely visible from outside.
    lathe(c,u,[(-w*.78,rr*.912),(-w*.76,rr*.909)],GUN,obj,n=32,caps=True)
    for t in (.806,.943):
        radius=mix(rr,r,t*.88)
        side=.934 if t>.9 else .98
        lathe(c,u,[(w*side-.002,radius+.002),(w*side+.001,radius),(w*side-.002,radius-.002)],colour('242930',RUB),obj,42)
    # Narrow tread cuts follow the running direction. These are aligned on
    # both sides, so the longitudinal bands do not shimmer under rotation.
    for j in range(32):
        a=TAU*j/32
        for d in (-1,1):
            pts=[c+u*(w*axial*d)+(Y*cos(a+slant*d)+Z*sin(a+slant*d))*r*height for axial,slant,height in [(.29,-.006,1.00002),(.727,.024,1.00002),(.851,.039,.993),(.866,.058,.991),(.743,.046,1.00002),(.29,.015,1.00002)]]
            for h in (0,1):
                poly([pts[h],pts[h+1],pts[-h-2],pts[-h-1]],colour('0e1014',RUB),pts[0]-c,obj)
    # Floating brake rotor, ventilation dots and offset constant caliper.
    disc=rr*.805
    lathe(c,u,[(w*.403,disc*.98),(w*.444,disc),(w*.544,disc),(w*.566,disc*.95)],metal('818991'),obj,40,caps=True)
    lathe(c,u,[(w*.555,disc*.598),(w*.60,disc*.568)],GUN,obj,28,caps=True)
    for j in range(22):
        a=TAU*j/22
        v=Y*cos(a)+Z*sin(a);c1=c+u*w*.57+v*disc*.864
        poly([c1+(Z*sin(t)+Y*cos(t))*.0041 for t in lin(0,TAU,6)[:-1]],RUBBER,u,obj)
    ca=c+Y*disc*(-.91 if i==0 else .91)+u*w*.45
    # A separately counter-rotated caliper follows the uprights during
    # steering and suspension travel. Its pivot is the local wheel centre.
    fixed=caliper(s,i)
    box(ca,(.045,.075,.155),colour('d82816' if not van else '4b6973'),fixed,bevel=.015)
    for j in (-1,1):
        box(ca+u*.024+Z*.038*j,(.004,.059,.018),colour('a93722' if not van else '334751'),fixed,bevel=.001)
        cyl(ca+u*.025+Z*.054*j,ca+u*.029+Z*.054*j,.006,colour('492125'),fixed,n=6)
    box(ca+u*.024,(.003,.032,.008),colour('d3d5cd'),fixed,bevel=.001)
    # Milled twin spokes, swept turbine blades and short utility spokes
    # give each model a distinct rim even before the paint is applied.
    spokes=6 if van else 5
    for j in range(spokes):
        a=TAU*j/spokes
        for split in ([1] if van else [-1,1]):
            def spokept(radius,delta,axial):
                angle=a+s*(delta+(.089 if sport else -.034))
                return c+u*w*axial+(Y*cos(angle)+Z*sin(angle))*radius*rr
            # inner / outer pairs. The upper chamfer catches a second light.
            if van:
                stages=[(.226,0,.410,.841),(.401,0,.347,.925),(.794,.025,.194,1),(.939,.043,.155,.986)]
            elif sport:
                stages=([(.216,-.097,.244,.821),(.488,-.030,.149,.913),(.693,.085,.129,.969),(.871,.191,.156,1.027),(.945,.200,.178,.983)] if split==1 else
                        [(.213,-.273,.172,.735),(.464,-.274,.079,.784),(.671,-.303,.074,.836),(.942,-.127,.084,.928)])
            else:stages=[(.226,split*.102,.124,.821),(.467,split*.123,.115,.917),(.795,split*.25+.062,.055,1.017),(.940,split*.25+.081,.067,.985)]
            rows=[]
            for radius,delta,half,depth in stages:
                rows.append([spokept(radius,delta-half,depth-.205),spokept(radius,delta-half,depth-.022),spokept(radius,delta-half+.017,depth+.009),spokept(radius,delta+half-.014,depth),spokept(radius,delta+half,depth-.034),spokept(radius,delta+half,depth-.195)])
            grid(rows,lambda a,b:[GUN,CHROME,RIM if split==1 else INOX,INOX,GUN,GUN][b],u,obj,loop=True,smooth=False)
            if van:
                for offset in [-.081,.081]:
                    p=spokept(.654,offset,.975)
                    cyl(p,p+u*.002,.0084,GUN,obj,n=8)
            if sport and split==1:
                # Dark relief on the trailing face of each swept blade.
                grid([[spokept(radius,d+t*half,z+.009) for t in [.109,.782]] for radius,d,half,z in stages[1:]],GUN,u,obj,smooth=False)
    lathe(c,u,[(.043,rr*.293),(w*.775,rr*.293),(w*.872,rr*.261),(w*.907,rr*.235)],INOX,obj,28,caps=True)
    lathe(c,u,[(w*.915,.034),(w*.965,.031)],RUBBER,obj,20,caps=True)
    for j in range(5):
        a=TAU*j/5
        cen=c+(Y*cos(a)+Z*sin(a))*rr*.191
        lathe(cen,u,[(w*.898,.009),(w*.942,.008)],CHROME,obj,6,caps=True)
    for j in (-1,1):
        ctr=c+u*(w*.966)+Y*.006*j
        beam(ctr-Z*.012-Y*.006,ctr+Z*.012+Y*.006,.004,.004,CHROME,obj)

def center_mirror():
    sx,sy,sz=C['seat']
    forward=.606 if van else .431 if sport else .345
    height=.819 if van else .746
    return P(-.119 if hatch else -.072,L/2+sz-forward,sy+height)

def footwell(centre,dash,accent):
    """Closed inner wing, foot mats, passenger pocket and tunnel switchgear."""
    floor=C['seat'][1]-.311
    hip=L/2+C['seat'][2]
    # The high-floor service van carries its seats ahead of the loading
    # bulkhead. Its front wheel arches cut into the footwell. Form a second
    # skin facing inwards, with its own rounded rubber edge and inner cap.
    if van:
        profile=[(.604,.376),(.606,.397),(.617,.417),(.639,.428),(.9,.428)]
        arcs=lin(-.04,pi+.04,21)
        for s in [-1,1]:
            def ring(side,r):
                return [P(s*side,ax[0]-r*cos(a),rad+r*sin(a)) for a in arcs]
            grid([[v-Z*.268 for v in ring(.604,.376)],ring(.604,.376)],SEAT,-s*X)
            grid([ring(u,v) for u,v in profile],SEAT,Z)
            grid([ring(.65,.429),ring(.668,.429)],GUN,Z)
            for k in range(5):
                q=1.08+.036*k
                h=rad+math.sqrt(.428**2-(q-ax[0])**2)
                a=P(s*.752,q,h)
                beam(a-X*.062,a+X*.062,.009,.007,BLACK)
            # Lower the side kick panel to meet the top of the wheel tub.
            box(P(s*.825,1.08,.875),(.071,.489,.463),DARK,bevel=.016)
    # Soft-touch lower fascia with a passenger storage hatch and a recessed
    # handhold. A short closed riser joins the centre stack to the tunnel.
    lower=dash-Z*.166+Y*.016
    box(lower,(W-.34,.313,.168),DARK,bevel=.027)
    glove=lower+X*.392-Y*.163
    box(glove,(.415,.025,.142),GAP,bevel=.011)
    box(glove-Y*.014,(.406,.013,.132),SEAT,bevel=.006)
    box(glove+Z*.043-Y*.021,(.112,.007,.019),BLACK,bevel=.003)
    box(glove+Z*.048-Y*.025,(.093,.003,.005),GUN)
    stack=centre+Y*.574-Z*.106
    box(stack,(.259,.239,.404),DARK,bevel=.022)
    socket=stack-Y*.118+Z*.148
    box(socket,(.217,.014,.07),BLACK,bevel=.005)
    for s in [-1,1]:
        pin=socket+X*s*.072
        cyl(pin,pin-Y*.019,.022,GUN,n=10)
        cyl(pin-Y*.019,pin-Y*.021,.016,BLACK,n=10)
        box(pin-Y*.021,(.016,.003,.003),WHITE)
        box(socket+X*s*.022-Y*.008,(.023,.005,.009),GUN)
        box(socket+X*s*.022-Y*.011,(.019,.003,.006),GAP)
    for s in [-1,1]:
        mat=P(s*abs(C['seat'][0]),hip-.524,floor-.001)
        # Raised longitudinal ribs and a stitched hem sit below the shoe
        # soles. Seat guides remain visible behind the mat.
        box(mat,(.343,.599,.009),BLACK,bevel=.003)
        for i in range(-6,7):
            box(mat+X*(.022*i)+Y*.027+Z*.006,(.009,.446,.004),SEAT)
        for i in [-1,1]:
            box(mat+X*.156*i+Z*.006,(.004,.576,.004),BOLSTER)
        box(mat-Y*.272+Z*.006,(.311,.005,.005),BOLSTER)
    selector=centre+Y*.341
    box(selector+Z*.014,(.179,.194,.024),GUN,bevel=.011)
    box(selector+Z*.026,(.098,.149,.004),GAP)
    lathe(selector,Z,[(.028,.044),(.032,.045),(.047,.039),(.052,.039),(.063,.029),(.08,.026)],SEAT,n=12)
    for j in range(4):
        p=selector+X*.063+Y*(.055-.034*j)+Z*.028
        box(p,(.027,.022,.005),BLACK)
        box(p+Z*.003,(.017,.003,.002),accent if j==0 else WHITE)
    for s in [-1,1]:
        box(centre+X*.089*s+Y*.063+Z*.029,(.007,.231,.006),GUN)

def cockpit():
    if LOW:return
    sx,sy,sz=C['seat'];seat=P(sx,L/2+sz,sy)
    centre=seat-X*sx
    # Keep all upholstered surfaces in the same material pass. Colour,
    # ribs and contrasting seams vary between the three interiors.
    woven=lambda h:colour(h,'Weave')
    cloth=woven('212937' if van else '1b2130' if sport else '2e3540')
    insert=woven('3e4854' if van else '343944' if sport else '515c68')
    cord=woven('269595' if van else 'bd343b' if sport else 'd89830')
    # The driver and passenger use the same authored human attachment frame.
    for s in (-1,1):
        hip=centre+X*(s*abs(sx))
        h=hip-Z*.096
        box(h+Y*.073-Z*.059,(.471,.506,.117),cloth,bevel=.040)
        box(h+Y*.073-Z*.014,(.302,.486,.035),insert,bevel=.015)
        for k in (-1,1):
            pad=h+Y*.068+X*.191*k
            cover=(.059,.058,.24)
            oval(pad,*cover,cloth,n=12,h=8,p=.65,axes=(X,-Z,Y))
            tape=[upholstery(pad,cover,(X,-Z,Y),.65,pi*(9-k)/6,b) for b in lin(-pi*.4999,pi*.4999,8)[1:-1]]
            tube(tape,.0034,cord,n=5)
        tilt=radians(14)
        up=Z*cos(tilt)-Y*sin(tilt);fw=Y*cos(tilt)+Z*sin(tilt)
        axes=(X,fw,up)
        c=h-Y*.191+up*.295
        oval(c,.226,.073,.295,cloth,n=12,h=7,p=.427,axes=axes)
        box(c+fw*.064,(.316,.049,.542),insert,axes=axes,bevel=.021)
        for k in (-1,1):
            oval(c+X*k*.177+fw*.068,.042,.057,.246,cloth,axes=axes,n=12,h=8,p=.59)
            pad=c+X*k*.177+fw*.068
            tape=[upholstery(pad,(.042,.057,.246),axes,.59,pi*(3+k)/6,b) for b in lin(-pi*.4999,pi*.4999,8)[1:-1]]
            tube(tape,.0036,cord,n=5)
        # Quilted channels cross the cushions and backrests. The van
        # uses wide ribs, while the coupé has narrower transverse panels.
        for k in range(5 if sport else 4):
            v=(k-2 if sport else k-1.5)*(.073 if sport else .092)
            line=[-1,-.87,0,.87,1]
            grid([[c+X*(u*.142)+fw*(.0885+.006*(1-abs(a))*(1-u*u*.64))+up*(v+.033*a) for u in line] for a in [-1,-.54,0,.54,1]],insert,fw)
            grid([[h+X*(u*.139)+Z*(.0035+.006*(1-abs(a))*(1-u*u*.63))+Y*(v+.033*a+.074) for u in line] for a in [-1,0,1]],insert,Z)
        head=hip-Y*.349+Z*.596
        for k in (-1,1):cyl(head+X*.068*k-Z*.152,head+X*.068*k,.009,INOX,n=8)
        oval(head,.138,.073,.096,cloth,axes=axes,n=20,h=10,p=.514)
        tape=[upholstery(head,(.138,.073,.096),axes,.514,a,pi*.4999*.4) for a in lin(0,pi,10)[1:-1]]
        tube(tape,.00235,cord,n=5)
        # Pillar mounted belt cassette, flat webbing and sliding tongue.
        mount=upper(d1,.66,s,-.073)
        lower=flank(d1,base+.172,s,-.132)
        waist=flank(d1,belt(d1)-.028,s,-.135)
        anchor=mount+Z*.063
        if hatch:anchor-=X*(s*.04)
        beam(anchor,waist,.085,.035,SEAT,up=X)
        for a,b in [(mount,waist),(waist,lower)]:
            beam(a-X*.016*s,b-X*.016*s,.045,.004,woven('12181e'),up=X)
        box(mount-X*.022*s,(.052,.073,.076),SEAT,bevel=.011)
        tongue=waist*.74+mount*.26-X*.026*s
        box(tongue,(.023,.071,.035),BLACK)
        box(tongue+Y*.043,(.006,.038,.026),INOX)
        box(tongue+Y*.049-X*.004*s,(.003,.013,.012),GAP)
        # Seat belt clasp.
        box(hip-X*s*.254+Z*.014,(.027,.057,.082),BLACK,bevel=.007)
        box(hip-X*s*.254+Z*.059,(.025,.043,.013),REFLECT,bevel=.004)
    if not van:
        # Low bench and three independently upholstered rear supports.
        cr=P(0,ax[1]-.450,.469 if hatch else .448)
        box(cr,(W-.434,.442,.125),DARK,bevel=.046)
        box(cr-Y*.272+Z*.222,(W-.412,.15,.506),cloth,bevel=.063)
        for x in [-.423,0,.423]:
            oval(cr-Y*.284+Z*.542+X*x,.129,.064,.083,cloth,n=16,h=8,p=.55)
        for s in [-1,1]:
            # Close the gap beside the rear bench over the tyre.
            q0=ax[1]-.255
            box(P((W*.5-.21)*s,q0,.502),(.191,.542,.589),cloth,bevel=.053)
            box(cr+X*s*.372+Z*.065,(.323,.376,.041),insert,bevel=.018)
        if sport:
            # End the parcel shelf at the foot of the glass, inside the deck.
            box(P(0,(ax[1]+c3)/2,belt(c3)-.087),(W-.462,c3-ax[1],.052),DARK,bevel=.012)
        elif hatch:
            # The hatch's tapered tail has a shorter, narrower parcel shelf.
            box(P(0,ax[1]+.212,belt(L-.32)-.089),(W-.511,.387,.045),DARK,bevel=.016)
        else:
            box(P(0,(ax[1]+L-.12)/2,belt(L-.32)-.052),(W-.324,L-ax[1]-.160,.061),DARK,bevel=.012)
    else:
        box(P(0,d1+.128,1.101),(W-.252,.08,1.584),DARK,bevel=.024)
        box(P(0,d1+.073,1.524),(.812,.036,.351),ROOF,bevel=.011)
    # Sweeping dashboard and centre console.
    dash=centre+Y*.801+Z*.259
    box(dash,(W-.256,.36,.185),DARK,bevel=.066)
    grid([[dash+X*(u*(W-.25)*.5)+Y*.074+Z*.091,top(c0,u,-.013)] for u in lin(-1,1,18)],DARK,Z)
    box(dash-Y*.168-Z*.022,(W-.31,.049,.129),ROOF,bevel=.013)
    box(dash-Y*.198-Z*.002,(W-.35,.011,.012),INOX,bevel=.004)
    box(dash-Y*.211+Z*.100,(.320,.027,.180),BLACK,bevel=.011)
    for s in (-1,1):
        for i in range(3):
            box(dash+X*s*(W*.5-.265)-Y*.196+Z*(.019+i*.012),(.108,.018,.006),GUN)
    display=dash-Y*.226+Z*.10
    cluster=dash-Y*.182+Z*.092+X*sx
    box(cluster,(.346,.027,.111),BLACK,bevel=.009)
    for c,w,h,span in [(display,.287,.147,(.006,.298)),(cluster-Y*.015,.321,.081,(.309,.999))]:
        quad=[c+X*(w*i)+Z*(h*j) for i,j in [(-.5,.5),(.5,.5),(.5,-.5),(-.5,-.5)]]
        graphic(quad,5,-Y,span=span)
    box(centre+Y*.127-Z*.069,(.198,.709,.18),SEAT,bevel=.041)
    box(centre+Y*.067+Z*.03,(.185,.262,.069),BOLSTER,bevel=.026)
    cyl(centre+Y*.341,centre+Y*.341+Z*.092,.021,GUN,n=12)
    oval(centre+Y*.341+Z*.106,.044,.052,.051,BLACK,n=12,h=5,p=.75)
    # Steering rim, lower spoke and two thumb controls. The animation is
    # aligned to the same hip offset on all three cars.
    sc=seat+Z*.340+Y*.515
    topdir=Z*cos(radians(20))+Y*sin(radians(20));axdir=Y*cos(radians(20))-Z*sin(radians(20))
    cyl(sc,sc+axdir*.157,.052,DARK,n=18)
    obj='steering'
    pivots[obj]=sc
    # The rim, spokes, both paddles and switches use one shared pivot.
    # The column and turn-signal stalks stay on the chassis.
    base_axes=(X,axdir,topdir)
    accent=AQUA if van else colour('e83742') if sport else colour('ffbb36')
    footwell(centre,dash,accent)
    def rim(t,r=.176):
        return sc+(X*cos(t)+topdir*sin(t))*r
    tube([rim(t) for t in lin(0,TAU,64)[:-1]],.0175,BLACK,obj,n=12,closed=True)
    tube([rim(t,.176)-axdir*.0118 for t in lin(0,TAU,56)[:-1]],.0063,DARK,obj,n=6,closed=True)
    tube([rim(t,.176) for t in lin(pi*.476,pi*.524,5)],.0182,accent,obj,n=12)
    for s in (-1,1):
        p=sc+X*(s*.104)+topdir*.012
        box(p,(.109,.033,.042),DARK,obj,axes=base_axes,bevel=.009)
        box(p+topdir*.018-axdir*.013,(.087,.008,.006),GUN,obj,axes=base_axes)
        box(p+topdir*.0185-axdir*.017,(.054,.003,.0025),accent,obj,axes=base_axes)
        for i in range(3):
            key=p+X*((i-1)*.022)-axdir*.019
            box(key,(.019,.009,.024),BLACK,obj,axes=base_axes,bevel=.0028)
            box(key-axdir*.0056,(.009,.0012,.0018),WHITE,obj,axes=base_axes)
            if (i==2 and s>0) or (s<0 and i==0):
                box(key-axdir*.0056,(.0018,.0012,.009),WHITE,obj,axes=base_axes)
        if sport:
            lever=sc+X*(s*.121)+axdir*.041
            box(lever,(.026,.013,.098),INOX,obj,axes=base_axes,bevel=.005)
        arm=sc+axdir*.113
        beam(arm,arm+X*(s*.16)+topdir*.046,.017,.021,DARK)
        handle=arm+X*(s*.157)+topdir*.046
        box(handle,(.058,.027,.026),GAP,axes=base_axes,bevel=.006)
        box(handle+X*(s*.011),(2e-3,.0276,.0266),WHITE,axes=base_axes)
        beam(sc+X*(s*.039)-topdir*.025,sc+X*(s*.022)-topdir*.172,.024,.024,GUN,obj,up=axdir)
    oval(sc-axdir*.009,.076,.034,.066,DARK,obj,n=22,h=8,p=.725,axes=base_axes)
    oval(sc-axdir*.017,.068,.032,.058,BLACK,obj,n=20,h=6,p=.718,axes=base_axes)
    badge=sc-axdir*.052
    for s in (-1,1):
        beam(badge+X*s*.019+topdir*.009,badge+X*s*.002-topdir*.006,.0037,.0037,CHROME,obj)
        beam(badge+X*s*.018+topdir*.002,badge+X*s*.006-topdir*.009,.002,.003,CHROME,obj)
    for s in (-1,1):
        for t in lin(.64,1.21,10):
            mid=rim(t if s>0 else pi-t,.171)-axdir*.017
            beam(mid-X*(s*.001),mid+X*(s*.001)+topdir*.003,.0014,.0011,accent,obj)
    # A hood above the digital speed display, a strip of ambient light
    # and tactile hazard, audio and climate controls along the centre.
    box(cluster+Z*.058-Y*.011,(.365,.069,.013),BLACK,bevel=.004)
    for i in range(7):
        x0=(i-3)*.032
        key=dash+X*x0-Y*.21-Z*.033
        box(key,(.028,.014,.021),DARK,bevel=.003)
        box(key-Y*.008,(.013,.0018,.002),WHITE if i!=3 else REFLECT)
        if i==3:
            for s in (-1,1):beam(key-Y*.008+X*(s*.007),key-Y*.008+Z*.009,.0016,.0015,REFLECT)
    box(dash-Y*.205-Z*.005,(W-.35,.009,.004),accent)
    for s in (-1,1):
        key=dash+X*(s*.142)-Y*.215-Z*.034
        cyl(key,key-Y*.026,.021,INOX,n=16)
        cyl(key-Y*.026,key-Y*.028,.018,GAP,n=16)
        box(key-Y*.029+Z*.012,(.002,.002,.007),WHITE)
    # Close-up details remain part of the existing paint batches.
    # Defroster slots along the windscreen, edge seams and two nozzles.
    for s in (-1,1):
        p=dash+X*(s*.363)+Y*.063+Z*.094
        box(p,(.52,.051,.005),GAP,bevel=.002)
        for k in range(3):
            box(p+Y*(k-1)*.012+Z*.003,(.507,.004,.003),BOLSTER)
        for k in range(8):
            box(p+X*(-.228+.065*k)+Z*.003,(.004,.045,.004),DARK)
        vent=dash+X*(s*(W/2-.252))-Y*.198+Z*.032
        box(vent,(.132,.023,.056),GUN,bevel=.007)
        box(vent-Y*.012,(.122,.009,.048),GAP,bevel=.004)
        for k in range(4):
            box(vent-Y*.017+Z*(k-1.5)*.010,(.115,.007,.003),BOLSTER)
        box(vent-Y*.022-X*s*.024,(.027,.01,.007),CHROME,bevel=.003)
        # Lower vents, volume dial indicators and a moulded tray.
        vent=dash+X*s*.073-Y*.196-Z*.076
        box(vent,(.132,.029,.039),GAP,bevel=.005)
        for k in range(3):
            box(vent-Y*.015+Z*(k-1)*.009,(.123,.005,.003),GUN)
        for k in range(9):
            t=.23*pi+k*.315
            p=dash+X*(s*.142+.024*cos(t))-Y*.212+Z*(-.034+.024*sin(t))
            box(p,(.002,.006,.0016),WHITE if k!=4 else accent)
    box(dash+X*.364-Y*.171-Z*.064,(.356,.054,.097),DARK,bevel=.012)
    box(dash+X*.364-Y*.199-Z*.027,(.316,.005,.005),GAP)
    box(dash+X*.364-Y*.202-Z*.042,(.096,.009,.015),GUN,bevel=.004)
    for d in [-.077,-.09]:
        box(dash+Y*d+Z*.093,(W-.433,.002,.002),GAP)
    for k in range(82):
        span=(W-.446)/82
        box(dash+X*((k-40.5)*span)-Y*.084+Z*.093,(.009,.0015,.0015),colour('81705a') if hatch else colour('69717c'))
    # Electrical symbol on the horn cap, finger rests and leather facets.
    for s in (-1,1):
        thumb=sc+X*s*.126+topdir*.044
        beam(thumb-X*s*.009,thumb+X*s*.041+topdir*.031,.024,.014,BLACK,obj,up=axdir)
        for k in range(5):
            p=thumb+X*s*.013+topdir*.011-axdir*.009+topdir*k*.002
            beam(p,p+X*s*.014+topdir*.009,.001,.001,BOLSTER,obj,up=axdir)
    horn=badge-topdir*.028-axdir*.0002
    box(horn,(.019,.0014,.002),GUN,obj,axes=base_axes)
    for s in (-1,1):
        beam(horn+X*s*.008,horn+X*s*.012+topdir*.004,.001,.001,GUN,obj,up=axdir)
    # Central rear-view mirror and ceiling cross-member.
    cm=center_mirror()
    mount=top(L/2-cm.y+.045,0,-.016)+X*cm.x
    beam(cm+Y*.014,mount,.027,.024,BLACK)
    box(mount,(.070,.071,.025),GAP,bevel=.006)
    box(cm-Z*.036,(.042,.02,.018),GAP,bevel=.004)
    box(cm-Z*.039-Y*.010,(.008,.001,.002),AQUA)
    box(cm,(.249,.061,.081),BLACK,bevel=.026)
    box(cm-Y*.032,(.236,.012,.068),GAP,bevel=.005)
    box(cm-Y*.036,(.226,.005,.061),GUN,bevel=.002)
    for k in range(3):
        box(cm-Y*.034-Z*.036+X*(.033+k*.019),(.014,.004,.005),DARK)
    dome=top(c1+.17,0,-.045)
    box(dome,(.294,.18,.026),BLACK,bevel=.008)
    for s in (-1,1):
        box(dome+X*s*.09-Z*.015,(.074,.085,.008),WHITE,bevel=.003)

def setup(k,low):
    global C,L,W,H,ax,rad,base,c0,c1,c2,c3,d0,d1,d2,arch_r,kind,hatch,sport,van,LOW,pivots,meshes,MATS
    C=SPECS[k];kind=k;hatch=k=='hatch';sport=k=='sport';van=k=='van';LOW=low
    L,W,H=C['dim'];base=C['base']
    ax=[C['front'],C['front']+C['wheelbase']]
    rad=C['r'];arch_r=rad+.042;d0,d1,d2=C['doors'];c0,c1,c2,c3=C['glass']
    for f in [eave,belt,beam_width]:f.cache_clear()
    pivots={B:O}
    for s in (-1,1):
        pivots[door(s)]=flank(d0,belt(d0)-.315,s,-.068)
        for i in range(2):
            pivots[wheel(s,i)]=P(s*C['track'],ax[i],rad)
            if not LOW:pivots[caliper(s,i)]=pivots[wheel(s,i)]
    meshes={};MATS={}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.name=C['model']+(' traffic' if low else ' hero')
    bpy.context.preferences.filepaths.save_version=0

def hatch_form():
    """Shape the EV as a single shell before adding wheels and cockpit.

    Each patch, lamp, shut line and door is evaluated at the same point in
    vehicle space. Distances are in metres. Keep wheel centres, door pivots,
    H-point, tyre clearance and the mounting planes of both plates fixed.
    """
    for part in meshes.values():
        for i,(x,y,z) in enumerate(part.v):
            x+=part.o.x;y+=part.o.y;z+=part.o.z
            q=L*.5-y;u=abs(x)
            # Convex nose, with a lower leading edge and a higher outer rib.
            # Roll both bumper returns towards the tyres.
            # Fade the returns before the wheel opening. At glass height
            # the smooth falloff can extend farther along each quarter.
            rim=ease((z-.35)/.40)
            nose=ease((.417+.20*rim-q)/(.38+.172*rim))
            tail=ease((q-L+.31+.24*rim)/(.29+.198*rim))
            corner=ease((u-.289)/.54)
            dq=nose*(.111*corner+.067*ease((z-.45)/.325)+.046*ease((.31-z)/.195))
            dq-=tail*(.095*corner+.052*ease((z-.682)/.368)+.066*ease((.467-z)/.366))
            dz=-.116*bell((q-.019)/.535)*ease((z-.434)/.451)
            dz+=.026*bell((q-.59)/.328)*bell((u-.574)/.16)*ease((z-.685)/.178)
            dz-=.018*bell((q-.741)/.384)*bell(x/.344)*ease((z-.661)/.2)
            # Bow the bumper corners inward while preserving a parallel
            # mounting surface at the centre of the license plate.
            dx=-(.039*nose+.049*tail)*corner
            # Give the cabin a continuous arc and a narrower glass canopy.
            # Preserve the crown at the B pillar. Pull the A and C pillars
            # forward above the waistline without touching the mirrors.
            # Protect the planar mirror glass and its rig markers.
            canopy=ease((z-.971)/.41)*(1-ease((u-.777)/.056))
            dq-=.085*bell((q-1.364)/.41)*ease((z-.84)/.266)*(1-ease((u-.783)/.039))
            dq-=.144*ease((q-2.81)/.93)*canopy
            dz-=.082*ease((q-2.59)/1.23)*canopy
            dz-=.041*clamp(u/.73)**3*canopy
            dx-=.040*clamp(u/.706)**2*canopy
            part.v[i]=(x+copysign(1,x)*dx-part.o.x,y-dq-part.o.y,z+dz-part.o.z)


def export_vehicle(k,low,args):
    setup(k,low)
    out=args.out;work=args.work
    name=k+('-low' if low else '')
    materials(work)
    shell()
    for front in (True,False):fascia(front)
    if hatch:hatch_form()
    for s in (-1,1):
        for i in range(2):make_wheel(s,i)
    cockpit()
    for key,group in meshes.items():group.emit(key)
    if not low:
        for s in (-1,1):
            for i in range(2):
                fixed=bpy.data.objects[caliper(s,i)]
                fixed.parent=bpy.data.objects[wheel(s,i)]
                fixed.location=(0,0,0)
        glass_marker=bpy.data.objects.new('mirror_surface',None)
        bpy.context.collection.objects.link(glass_marker)
        glass_marker.location=center_mirror()-Y*.039
        for s in (-1,1):
            mount=bpy.data.objects.new('wing_L' if s<0 else 'wing_R',None)
            bpy.context.collection.objects.link(mount)
            cen,width,norm,rx,rz=wing(s)
            mount.location=cen+norm*.021
            mount.empty_display_size=.016
        glass_marker.empty_display_size=.016
        mark=bpy.data.objects.new('seat_driver',None);bpy.context.collection.objects.link(mark)
        sx,sy,sz=C['seat'];mark.location=P(sx,L/2+sz,sy);mark.empty_display_size=.08;mark.empty_display_type='PLAIN_AXES'
    # Keep the articulated assemblies separate from the fixed bodywork.
    bpy.context.view_layer.update()
    points=[o.matrix_world@v.co for o in bpy.context.scene.objects if o.type=='MESH' for v in o.data.vertices]
    def bounds():return [[min(p[j] for p in points),max(p[j] for p in points)] for j in range(3)]
    stats={o.name:sum(len(f.vertices)-2 for f in o.data.polygons) for o in bpy.context.scene.objects if o.type=='MESH'}
    print('MODEL:',name,'TRIANGLES:',stats,'TOTAL:',sum(stats.values()),'BOUNDS:',bounds(),flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(work/(name+'.blend')),compress=True)
    # Export to staging first so readers never see an incomplete GLB.
    stage=work/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(stage),export_format='GLB',export_apply=False,
        export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,
        export_vertex_color='MATERIAL',export_cameras=False,export_lights=False,
        export_copyright='Teheran Blackout | Original vehicle design. Graphics use Noto Sans CJK KR.',
        export_extras=False,export_image_format='AUTO',export_materials='EXPORT')
    if out and out!=work:
        temp=out/('.'+name+'.glb.stage')
        temp.write_bytes(stage.read_bytes());temp.replace(out/(name+'.glb'))
    return {'id':name,'tris':stats,'total':sum(stats.values()),'bounds':bounds(),'glb_bytes':stage.stat().st_size,
            'spec':C,'pivots':{o.name:[o.location.x,o.location.z,-o.location.y] for o in bpy.context.scene.objects}}
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,help='Optional additional folder for raw, uncompressed GLBs.')
    parser.add_argument('--work',type=Path,default=Path('art/vehicles'))
    parser.add_argument('--models',nargs='+',choices=list(SPECS),default=list(SPECS))
    parser.add_argument('--lod',choices=['both','hero','low'],default='both')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    args.work=args.work.resolve();args.work.mkdir(parents=True,exist_ok=True)
    if args.out:
        args.out=args.out.resolve();args.out.mkdir(parents=True,exist_ok=True)
    for key in args.models:
        for low in [False,True]:
            if args.lod!='both' and low!=(args.lod=='low'):continue
            report=export_vehicle(key,low,args)
            (args.work/(report['id']+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
