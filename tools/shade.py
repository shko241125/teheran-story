#!/usr/bin/python3
"""Add municipal tree rows, coarse building shadows and park vegetation
for the three rooftop surveys. All coordinates are in the local frame."""
import json,math,struct
from collections import Counter
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter
from horizon import OUT,D

path=D/'waterfront.png'
img=Image.open(path).convert('RGB')
W,H=img.size
shade=Image.new('L',img.size,0)
AO=Image.new('L',img.size,0)
shadow=ImageDraw.Draw(shade)
contact=ImageDraw.Draw(AO)
def pixel(x,z):
 return round(W*.5+x*.25),round(H*.5+z*.25)

def base(pts,h):
 delta=(-.5*h/1.675,-h/1.675)
 footprint=[pixel(x,z) for x,z in pts]
 far=[pixel(x+delta[0],z+delta[1]) for x,z in pts]
 shadow.polygon(far,fill=255)
 for j,p in enumerate(footprint):
  shadow.polygon((p,footprint[j-1],far[j-1],far[j]),fill=255)
 contact.polygon(footprint,fill=255)

for b in json.loads((OUT/'world.json').read_text())['buildings']:
 base(b['xy'],b['h'])
raw=(OUT/'horizon.bin').read_bytes()
n,t,total=struct.unpack_from('<III',raw,4)
items=np.frombuffer(raw,dtype='<i2',offset=16+n*8+t*6).reshape(-1,8)
for x,z,_,h,w,d,a,code in items.astype('f8'):
 if abs(x)>W*2+180 or abs(z)>H*2+180:continue
 ca,sa=math.cos(a/10000),math.sin(a/10000)
 outline=[(x+(ca*k*w-sa*j*d)*.117,z+(sa*k*w+ca*j*d)*.117) for k,j in ((1,1),(-1,1),(-1,-1),(1,-1))]
 base(outline,h*.25)
for x,z,r,h in [(2493,-424,135,41),(2269,-73,99,23)]:
 u,v=pixel(x,z)
 for j in range(h):
  p,q=u-j*.074,v-j*.149
  shadow.ellipse((p-r*.25,q-r*.25,p+r*.25,q+r*.25),fill=255)
 contact.ellipse((u-r*.26,v-r*.26,u+r*.26,v+r*.26),fill=255)
print('cast',len(items),'buildings')
# Paint all known roadside crowns into the 4 m raster. Select a sparser
# set of clusters above it, according to distance from the play area.
field=np.asarray(img)
shade_field=ImageDraw.Draw(img)
rng=np.random.default_rng(45171)
def select_distance(x,z):
 return math.hypot(max(0,x-1422,-1113-x),z)
import shapely as sh
courts=json.loads((OUT/'venues.json').read_text())['rings']
no_tree=sh.unary_union([sh.Polygon(courts[k]).buffer(9) for k in ['stadium','baseball','gym','school','pool','south','samseong','bongeun','cheongdam1']]+[sh.Polygon(courts['practice']).minimum_rotated_rectangle.buffer(34)])
sh.prepare(no_tree)
def sports(x,z):
 return 1800<x<2900 and -1020<z<293 and sh.contains_xy(no_tree,x,z)
bins={}
trees=json.loads((D/'street-wood.json').read_text())
for x,z,species in trees:
 u,v=pixel(x,z)
 d=select_distance(x,z)
 if not (0<u<W-1 and 0<v<H-1) or sports(x,z):continue
 tint=[(80,111,80),(62,97,59),(99,123,70),(73,120,76)][species]
 shade_field.ellipse((u-1,v-1,u+1,v+1),fill=tint)
 size=12 if d<1840 else 19 if d<4150 else 32
 key=(x//size,z//size,size)
 bins.setdefault(key,[]).append((x,z,species))
plants=[]
for choices in bins.values():
 x,z,kind=choices[len(choices)//2]
 if select_distance(x,z)<470:continue
 width=min(16,6.3+1.9*len(choices)+rng.random()*2.8)
 height=(9.15 if kind!=3 else 7.35)+rng.random()*3.2
 plants.append((x,z,kind,width,height))
print('street clusters',len(plants))

# Park trees are scenic placement inside mapped green areas. Avoid
# buildings, sports grounds and the road mesh. Add a separate ridge of
# forest below Namsan, which is outside the land-use image.
green=np.all(field==[79,116,77],axis=2)
rows,cols=np.nonzero(green)
for j in rng.choice(len(rows),min(18920,len(rows)),replace=False):
 x,z=int(cols[j]*4-W*2),int(rows[j]*4-H*2)
 if abs(x)>5250 or abs(z)>3800 or select_distance(x,z)<456 or sports(x,z):continue
 if (x//16,z//16,16) in bins:continue
 bins[(x//16,z//16,16)]=True
 plants.append((x,z,4,13+rng.random()*12,6+rng.random()*9))
print('with park clusters',len(plants))
cache=np.load(D/'range-mesh.npz')
points=cache['nodes']
elev=LinearNDInterpolator(points[:,[0,2]],points[:,1])
x,z=rng.uniform(-3840,-2280,3900),rng.uniform(-7120,-6070,3900)
for i,h in enumerate(elev(x,z)):
 if h<136 or math.hypot(x[i]+3083,z[i]+6762)<36:continue
 plants.append((round(x[i]),round(z[i]),5,15+rng.random()*17,7+rng.random()*7))
print('with ridge forest',len(plants))
poses=np.array(plants)
ground=elev(poses[:,0],poses[:,1])
assert np.isfinite(ground).all()

with (OUT/'woodland.bin').open('wb') as out:
 out.write(struct.pack('<4sI',b'THF1',len(plants)))
 kinds=Counter()
 for (x,z,kind,w,h),y in zip(plants,ground):
  kinds[kind]+=1
  out.write(struct.pack('<hhhBB',x,z,round(y*4),round(w*4),
                        (int(kind)<<5)|int(min(31,round(h*2)))))
  u,v=pixel(x-h*.3,z-h*.59)
  if not (0<=u<W and 0<=v<H):continue
  r=w/8
  shadow.ellipse((u-r,v-r,u+r,v+r),fill=153)
 print('trees',kinds)
# Blend the projected footprint with a local falloff. Keep just enough
# contact shadow to separate the bottom metre from the background.
c=np.asarray(img).astype('f4')
fall=np.asarray(AO.filter(ImageFilter.GaussianBlur(3))).astype('f4')/255
cast=np.asarray(shade.filter(ImageFilter.GaussianBlur(.61))).astype('f4')/255
c*=1.-cast[:,:,None]*np.array([.425,.382,.292],dtype='f4')
c*=1.-fall[:,:,None]*.34
# Industrial roofs and forecourts vary slightly in reflectance.
noise=gaussian_filter(rng.normal(0,1,c.shape[:2]).astype('f4'),6)
c+=noise[:,:,None]*66
Image.fromarray(np.clip(c,0,255).astype('u1')).save(OUT/'skyfield.webp',quality=69,method=5)
for path in ['skyfield.webp','woodland.bin']:print(path,(OUT/path).stat().st_size)
