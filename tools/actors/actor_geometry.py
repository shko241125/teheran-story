"""Small mesh helpers for the original Teheran-ro cast. Author in mm, Blender in m.
World axes are +Z up, +Y forward. The glTF exporter maps forward to -Z.
"""
from math import sin, cos, pi, tau, atan2, sqrt, floor, exp, radians, acos
from functools import lru_cache
from bisect import bisect_right
import bpy
from mathutils import Vector as V, Quaternion as Q, Matrix

X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
ORIGIN = V((0,0,0))
def clamp(t, lo=0.0, hi=1.0):
    return max(lo, min(hi, t))

def ease(t):
    t = clamp(t)
    return t*t*(3-2*t)

def smooth(a,b,t):
    return ease((t-a)/(b-a))

def gauss(t, center=0, sigma=1):
    return exp(-0.5*((t-center)/sigma)**2)

def sgnpow(t,n):
    return (abs(t)**n) * (1 if t>=0 else -1)

def lerp(a,b,t):
    return a*(1-t)+b*t

@lru_cache(maxsize=512)
def hexsrgb(value):
    h=value.lstrip('#')
    return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))

def rgb(c):
    return hexsrgb(c) if isinstance(c,str) else c

def shade(c,v):
    return tuple(clamp(a*v) for a in rgb(c))

def tint(c,t,amount):
    return tuple(clamp(lerp(a,b,amount)) for a,b in zip(rgb(c),rgb(t)))

def wmix(a,b,t):
    if t<=0.001:return a
    if t>=0.999:return b
    weights={}
    for source,s in [(a,1-t),(b,t)]:
        for k,f in ((source,1),) if isinstance(source,str) else source.items():
            if f*s>0.001:weights[k]=weights.get(k,0)+s*f
    return weights

def series(z, anchors):
    """Smoothstep blend between neighbouring weights."""
    for (a,x),(b,y) in zip(anchors,anchors[1:]):
        if z<b:
            return wmix(x,y,smooth(a,b,z))
    return anchors[-1][1]

def axisrot(axis,deg):
    return Q(axis,radians(deg))

def curve(profile,z,linear=False):
    """Cubic Hermite samples of monotonic height profiles; endpoints never extrapolate."""
    if z<=profile[0][0]: return profile[0][1:]
    if z>=profile[-1][0]:return profile[-1][1:]
    i=bisect_right(profile, z, key=lambda p:p[0])-1
    pre=profile[max(0,i-1)]; a=profile[i]; b=profile[i+1]; post=profile[min(len(profile)-1,i+2)]
    length=b[0]-a[0]; t=(z-a[0])/length
    if linear: return tuple(lerp(aa,bb,t) for aa,bb in zip(a[1:],b[1:]))
    c0=1-t*t*(3-2*t); c1=1-c0
    ca=(1-t)**2*t*length/(b[0]-pre[0]); cb=(t-1)*t*t*length/(post[0]-a[0])
    return tuple(c0*aa+c1*bb+ca*(bb-pp)+cb*(qq-aa) for pp,aa,bb,qq in zip(pre[1:],a[1:],b[1:],post[1:]))

def spline(points,n=2):
    table=[(j,*v) for j,v in enumerate(points)]
    return [V(curve(table,j/n)) for j in range((len(points)-1)*n+1)]

def basis(z,preferred=X):
    z=V(z).normalized()
    if abs(z.dot(preferred))>.98:preferred=Y if abs(z.y)<.95 else Z
    x=(preferred-z*preferred.dot(z)).normalized()
    return x,z.cross(x),z

class Mesh:
    def __init__(self,name,material='Weave'):
        self.name=name
        self.material=material
        self.verts=[]
        self.faces=[]
        self.vertex_colors=[]
        self.weights=[]
        self.face_mats=[]
        self.uv=[]
        self.smooth=[]
        self.normal_targets={}
        self.stats=[]
        self._n=0
    def track(self,part):
        tot=self.tris
        self.stats.append((part,tot-self._n))
        self._n=tot
    @property
    def tris(self):
        return sum(len(f)-2 for f in self.faces)
    def pt(self,pos,w,c,uv=None):
        self.verts.append(V(pos))
        self.vertex_colors.append(rgb(c))
        self.weights.append(w)
        self.uv.append(uv or (0,0))
        return len(self.verts)-1
    def poly(self,idx,mat=None,flip=False,smoothing=True):
        idx=tuple(idx)
        self.faces.append(idx[::-1] if flip else idx)
        self.face_mats.append(mat or self.material)
        self.smooth.append(smoothing)
    def grid(self,rows,cyclic=True,caps=False,flip=False,mat=None,smoothing=True,select=None):
        """Rows & columns in +Z and clockwise (front +Y through +X), normal out."""
        for k,(prev,curr) in enumerate(zip(rows,rows[1:])):
            n=len(curr)
            assert len(prev)==n
            for i in range(n if cyclic else n-1):
                j=(i+1)%n
                if select is None or select(k,i):
                    self.poly((prev[i],curr[i],curr[j],prev[j]),mat,flip,smoothing)
        if caps:
            if caps is True or caps[0]:self.poly(rows[0],mat,flip,False)
            if caps is True or caps[1]:self.poly(rows[-1],mat,not flip,False)
    def loft(self,spec,n,w,c,mat=None,expo=1,caps=True,turn=0,deform=None,flip=False):
        """Profile entries are (z,x,y,radius_x,radius_y[,power]), ordered bottom to top."""
        rings=[]
        for k,entry in enumerate(spec):
            z,x,y,rx,ry=entry[:5]
            pwr=entry[5] if len(entry)>5 else expo
            row=[]
            for j in range(n):
                a=turn+tau*j/n
                p=V((x+rx*sgnpow(sin(a),pwr),y+ry*sgnpow(cos(a),pwr),z))
                if deform:p=deform(p,a,k)
                tw=w(p,a,k) if callable(w) else w
                tc=c(p,a,k) if callable(c) else c
                row.append(self.pt(p,tw,tc))
            rings.append(row)
        self.grid(rings,caps=caps,mat=mat,flip=flip)
        return rings
    def ell(self,center,rad,w,c,n=12,k=7,mat=None,rot=None,expo=1):
        """Ellipsoid with shared north and south vertices and no degenerate poles."""
        rx,ry,rz=rad; center=V(center); rows=[]
        def point(d,a,j):
            p=center+(rot@d if rot else d)
            return self.pt(p,w(p,a,j) if callable(w) else w,c(p,a,j) if callable(c) else c)
        low=point(V((0,0,-rz)),0,0)
        top=point(V((0,0,rz)),0,k)
        for iz in range(1,k):
            f=pi*(iz/k-.5)
            r=cos(f)**expo;z=rz*sgnpow(sin(f),expo)
            row=[]
            for j in range(n):
                a=tau*j/n
                row.append(point(V((rx*r*sgnpow(sin(a),expo),ry*r*sgnpow(cos(a),expo),z)),a,iz))
            rows.append(row)
        self.grid(rows,mat=mat)
        for j in range(n):
            self.poly((low,rows[0][j],rows[0][(j+1)%n]),mat)
            self.poly((top,rows[-1][(j+1)%n],rows[-1][j]),mat)
        return rows
    def tube(self,points,rad,w,c,n=6,mat=None,caps=True,guide=X,expo=1):
        """Transport an elliptical/round cross-section along a polyline."""
        points=[V(p) for p in points]
        axes=[];rings=[]
        x=V(guide)
        for j,p in enumerate(points):
            d=(points[min(len(points)-1,j+1)]-points[max(0,j-1)]).normalized()
            x,y,d=basis(d,x); axes.append((x,y,d))
            radius=rad[j] if isinstance(rad,list) else rad
            rx,ry=radius if isinstance(radius,tuple) else (radius,radius)
            row=[]
            for i in range(n):
                a=tau*i/n
                v=p+x*(rx*sgnpow(sin(a),expo))+y*(ry*sgnpow(cos(a),expo))
                wc=w(v,a,j) if callable(w) else w
                color=c(v,a,j) if callable(c) else c
                row.append(self.pt(v,wc,color))
            rings.append(row)
        self.grid(rings,mat=mat,caps=caps)
        return rings
    def box(self,center,size,w,c,r=0,mat=None,rot=None,s=1,bevel=True):
        """A soft rectangular block. Local X width, Y depth, Z height."""
        xx,yy,zz=[d*.5 for d in size]
        center=V(center)
        rr=max(0,min(r,min(xx,yy)*.985)); h=min(rr*.68,zz*.72) if bevel else 0
        if rr>0:
            shape=[]
            for i,(sx,sy) in enumerate(((1,1),(1,-1),(-1,-1),(-1,1))):
                for j in range(s+1):
                    a=(i+j/s)*pi*.5
                    shape.append((sx*(xx-rr)+rr*sin(a),sy*(yy-rr)+rr*cos(a)))
        else: shape=[(xx,yy),(xx,-yy),(-xx,-yy),(-xx,yy)]
        rows=[]
        for z,offset in ([(-zz,h),(-zz+h,0),(zz-h,0),(zz,h)] if h else [(-zz,0),(zz,0)]):
            row=[]
            for x,y in shape:
                delta=V((x*(1-offset/xx),y*(1-offset/yy),z))
                p=center+(rot@delta if rot else delta)
                row.append(self.pt(p,w(p,0,0) if callable(w) else w,c(p,0,0) if callable(c) else c))
            rows.append(row)
        self.grid(rows,mat=mat,caps=True,smoothing=rr>0)
        return rows
    def slab(self,perimeter,offset,w,c,mat=None):
        """Extrude a convex polygon through offset, automatically correcting winding."""
        p0,p1,p2=map(V,perimeter[:3])
        d=V(offset)
        flip=(p1-p0).cross(p2-p1).dot(d)>0
        rows=[[self.pt(V(p)+t*d,w,c) for p in perimeter] for t in (0,1)]
        self.grid(rows,caps=True,flip=flip,mat=mat,smoothing=False)
    def quad(self,points,w,c,mat=None,flip=False):
        self.poly([self.pt(p,w,c) for p in points],mat,flip,False)
    def realise(self,rig,mats):
        data=bpy.data.meshes.new(self.name)
        data.from_pydata([v*.001 for v in self.verts],[],self.faces)
        slots=list(dict.fromkeys(self.face_mats))
        for mat in slots:data.materials.append(mats[mat])
        for i,poly in enumerate(data.polygons):
            poly.material_index=slots.index(self.face_mats[i]);poly.use_smooth=self.smooth[i]
        data.update()
        if self.normal_targets:
            # Only override the rings that join a secondary skin surface.
            # A zero loop normal delegates all other shading to Blender.
            blended={}
            for k,(direction,weight) in self.normal_targets.items():
                blended[k]=data.vertices[k].normal.lerp(direction,weight).normalized()
            data.normals_split_custom_set([blended.get(loop.vertex_index,(0,0,0)) for loop in data.loops])
        if any(uv!=(0,0) for uv in self.uv):
            layer=data.uv_layers.new(name="Surface")
            for loop in data.loops:
                layer.data[loop.index].uv=self.uv[loop.vertex_index]
        attr=data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
        for i,col in enumerate(self.vertex_colors):
            attr.data[i].color_srgb=(*col,1)
        data.color_attributes.active_color=attr
        obj=bpy.data.objects.new(self.name,data)
        bpy.context.collection.objects.link(obj)
        groups={}
        for i,w in enumerate(self.weights):
            ws={w:1} if isinstance(w,str) else w
            total=sum(ws.values())
            assert 0.995<total<1.005 and len(ws)<=4,(ws,total)
            for name,amount in ws.items():
                if name not in groups:
                    assert name in rig.data.bones,name
                    groups[name]=obj.vertex_groups.new(name=name)
                groups[name].add([i],amount/total,'REPLACE')
        obj.parent=rig
        mod=obj.modifiers.new('Skin','ARMATURE');mod.object=rig
        print(self.name,self.tris,'triangles',len(self.verts),'verts',slots,'sections',self.stats,flush=True)
        return obj

def material(name,rough=.7,metal=.0,color='ffffff',color_tex=None,repeat=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    m.diffuse_color=(*rgb(color),1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    vc=tree.nodes.new('ShaderNodeVertexColor')
    vc.layer_name='Color';vc.location=(-430,160)
    output=vc.outputs[0]
    if color_tex:
        tex=tree.nodes.new('ShaderNodeTexImage')
        tex.image=color_tex;tex.location=(-770,20)
        tex.extension='REPEAT' if repeat else 'EXTEND'
        mul=tree.nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.location=(-140,230)
        tree.links.new(tex.outputs['Color'],mul.inputs[1]);tree.links.new(output,mul.inputs[2]);output=mul.outputs['Color']
    tree.links.new(output,bs.inputs['Base Color'])
    return m

