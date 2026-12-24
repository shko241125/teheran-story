#!/usr/bin/python3
"""Build the distributable, local metre-scale game database and surface tiles."""
import math,json,os,struct,random,hashlib,zlib
from pathlib import Path
import numpy as np
import shapely as sh
from shapely import box,Point,LineString,Polygon
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points
from collections import Counter,defaultdict

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/city'
CACHE=Path(os.getenv('CITY_DATA','/workspace/data'))
D=json.loads((CACHE/'intermediate.json').read_text())
CITS=json.loads((OUT/'cits.json').read_text())
T=D['terrain']
GRID=np.array(T['height'])
PLAY=LineString([[-1113,0],[1422,0]]).buffer(300,quad_segs=32)
LAND=box(-1760,-800,2080,800)
STREET=box(-1600,-560,1920,560)
SIM=PLAY.buffer(80)
STORE=PLAY.buffer(260)
rnd=random.Random(217)
def rnd2(p):
 return np.round(p,2).tolist()
def xy(g):
 return rnd2(g.coords)
def union(lst):
 return sh.union_all(lst,grid_size=.02)
def parts(g):
 if g.geom_type in ['Polygon','LineString']:yield g
 elif hasattr(g,'geoms'):
  for q in g.geoms:yield from parts(q)
def clamp(x,a,b):return min(b,max(x,a))
def center(x):
 a=arteries[0][1]
 return float(np.interp(x,*zip(*a)))
def side(i,z):
 a=arteries[i][1]
 return float(np.interp(z,*zip(*[(b,a) for a,b in a])))
def near_main(x,z):
 for i,(name,L,width,lanes) in enumerate(arteries):
  if abs(x-side(i,z) if i else z-center(x))<width/2+6:return i
 return -1

# Stitch the two OSM one-way roads by taking the surveyed intersection
# alignment from T-Data. Simplify transverse lanes and keep the real bends.
nodes=CITS['route']['nodes']
main=[(-1810,3),(-1450,1.85)]+[(n['x'],n['z'] if n['name']!='선릉역' else .3) for n in reversed(nodes)]+[(1555,-5.3),(1740,-5),(2150,57)]
arteries=[
 ('테헤란로',main,32.8,4),
 ('논현로',[(-1024,-810),(-1061,-370),(-1063,-206),(-1065,0),(-1066,158),(-1065,410),(-1071,825)],23,3),
 ('언주로',[(-502,-830),(-508,-301),(-509,-188),(-509.5,0),(-512,269),(-508,815)],30,4),
 ('선릉로',[(-126,-830),(-75,-470),(-9,-363),(35,-299),(57,-256),(73,-210),(80,-165),(79.6,0),(77,160),(76,408),(83,805)],15.4,2),
 ('삼성로',[(770,-840),(794,-199),(802.5,0),(808,168),(813,283),(830,810)],23,3),
 ('영동대로',[(1376,-830),(1406,-304),(1420.8,-6.3),(1432,178),(1438,327),(1434,815)],44,6)]
# Aligned left and right curb offsets. A playable central refuge is reserved on the avenue.
roads=[]
for i,(n,cs,w,lanes) in enumerate(arteries):
 roads.append(dict(name=n,xy=rnd2(cs),w=w,c=int(i>0),lanes=lanes))
base_lines=[LineString(r['xy']) for r in roads]
junctions=[j for j in CITS['junctions'] if j['main']]
refuges=[]
for a,b in zip([-1590]+[j['x'] for j in sorted(junctions,key=lambda j:j['x'])],[j['x'] for j in sorted(junctions,key=lambda j:j['x'])]+[1830]):
 change=lambda x: 45 if abs(x-1420)<45 else 35 if min(abs(x-k) for k in [-1065,-509,80,802,1068])<10 else 16
 x0,x1=round(a+change(a),2),round(b-change(b),2)
 if x1-x0>16:refuges.append([x0,x1])
ways=[]
for ident,name,kind,p,cs in D['roads']:
 if name in [x[0] for x in arteries] and kind in ['secondary','primary']:continue
 if (p.get('tunnel') or p.get('layer','0').startswith('-')):continue
 if p.get('access') in ['private','no'] or p.get('motor_vehicle')=='no' or p.get('motorcar')=='no':continue
 if kind in ['path','steps','footway','cycleway','pedestrian']:continue
 orig=LineString(cs)
 if not orig.intersects(STREET):continue
 for seg in parts(orig.intersection(STREET)):
  if seg.length<2:continue
  if kind in ['primary','tertiary','secondary']:c,w,lanes=2,8.5,1
  elif kind.startswith(('primary_','secondary_','tertiary_')):c,w,lanes=3,5.8,0
  elif kind=='service':c,w,lanes=4,4.35,0
  else:c,w,lanes=3,6.15,0
  if p.get('oneway')=='yes':w-=.32
  if name in ['테헤란로51길','테헤란로43길','선릉로93길','테헤란로47길']:w=max(7.15,w)
  if name in ['테헤란로87길'] and seg.centroid.y<0:w=13.8;lanes=2
  if p.get('lanes','0').isdigit() and int(p.get('lanes','0'))>=3:w=max(w,int(p['lanes'])*3.1)
  if p.get('width','').replace('.','').isdigit() and c>2:
   try:w=clamp(float(p['width']),4.2,9.5)
   except ValueError:pass
  coords=list(seg.coords)
  # Reach relocated centre lines without changing the geometry past the sidewalk.
  for head in [True,False]:
   if not head:coords.reverse()
   x,z=coords[0];x2,z2=coords[1]
   dx,dz=x-x2,z-z2;length=max(.01,math.hypot(dx,dz))
   if abs(z-center(x))<22 and abs(dz)>.4*length and dz*(center(x)-z)>0:
    coords.insert(0,(x,center(x)+math.copysign(.32,dz)))
   else:
    for i in range(1,len(arteries)):
     d=side(i,z)-x
     if abs(d)<arteries[i][2]*.5+11 and abs(dx)>.44*length and dx*d>0:
      coords.insert(0,(x+d+math.copysign(.32,dx),z));break
   if not head:coords.reverse()
  q=LineString(coords).simplify(.13)
  if q.length<3.5:continue
  ways.append(dict(id=ident,name=name,w=round(w,2),c=c,one=p.get('oneway')=='yes',lanes=lanes,xy=xy(q)))
roads.extend(ways)
lines=[LineString(r['xy']) for r in roads]
index=sh.STRtree(lines)
def nearroad(p,threshold=75,maxcls=4):
 matches=[]
 for j in index.query(p.buffer(threshold)):
  if roads[j]['c']>maxcls:continue
  d=lines[j].distance(p)
  if d<threshold:matches.append((abs(d-roads[j]['w']*.5),int(j),d))
 if matches:return min(matches)
 return (1e9,-1,1e9)
def roadframe(j,p):
 ln=lines[j];s=ln.project(p)
 a=ln.interpolate(max(s-1,0));b=ln.interpolate(min(s+1,ln.length));q=ln.interpolate(s)
 dx,dz=(b.x-a.x),(b.y-a.y);l=max(.01,math.hypot(dx,dz));dx/=l;dz/=l
 side=1 if (p.x-q.x)*-dz+(p.y-q.y)*dx>=0 else -1
 return q.x,q.y,-dz*side,dx*side,math.atan2(dz,dx)
print('Road segments',Counter(r['c'] for r in roads),sum(l.intersection(PLAY).length for l in lines))
surfaces=[]
for c in [0,1,2,3,4]:
 buffers=[]
 for line,road in zip(lines,roads):
  if road['c']==c:buffers.append(line.buffer(road['w']*.5,quad_segs=4,join_style=1))
 surfaces.append(union(buffers).intersection(STREET))
# Fictional roadside service bays for the parking exercises.
bays=json.loads((ROOT/'src/bays.json').read_text())
for bay in bays:
 x,z,s=bay['x'],bay['z'],bay['side']
 pocket=Polygon([(x+s*u,z+s*v) for u,v in [(-37,-4),(-23,2.08),(13,2.08),(21,-4)]])
 surfaces[0]=union([surfaces[0],pocket])
trunk=union(surfaces[:2])
asphalt=union(surfaces).buffer(1.8,quad_segs=3).buffer(-1.8,quad_segs=3).simplify(.07)
asphalt=sh.set_precision(asphalt,.02)
alleys=sh.difference(asphalt,trunk,grid_size=.02)
walk=sh.difference(STREET,asphalt,grid_size=.02)
parks=sh.intersection(union([sh.make_valid(Polygon(p)) for p in D['parks']]).buffer(0),walk,grid_size=.02)
asphalt1=asphalt.buffer(.66,quad_segs=2)
asphalt2=asphalt.buffer(1.36,quad_segs=2)
for q in [asphalt,asphalt1,asphalt2,trunk,walk,parks,PLAY]:sh.prepare(q)
B=[];shapes=[];orig_count=Counter()
for b in D['buildings']:
 g=Polygon(b['xy'])
 if not g.is_valid:g=g.buffer(0)
 if g.is_empty or not STORE.intersects(g) and (g.area<450 and b['h']<20):continue
 if g.geom_type!='Polygon':g=max(parts(g),key=lambda p:p.area)
 if g.area<10:continue
 x,z=g.centroid.coords[0]
 if PLAY.contains(g.centroid):orig_count[b['m']]+=1
 if asphalt1.intersects(g):
  # Shave where the playable road buffer includes part of a building footprint.
  pp=list(parts(g.difference(asphalt1)))
  if not pp:continue
  new=max(pp,key=lambda p:p.area)
  if new.area<g.area*.24 or new.area<11:continue
  g=new.simplify(.18)
 if g.is_empty or g.geom_type!='Polygon':continue
 if not SIM.intersects(g):g=g.simplify(1.2)
 if g.geom_type!='Polygon':continue
 h,l=b['h'],b['l']
 if b['id']=='74056386':h=54.4;l=11
 if b['id']=='837196099':h=25;l=4
 avenue=abs(z-center(x))<85
 prime=avenue or min(abs(x-side(i,z)) for i in range(1,6))<40
 if not h and not l:
  if g.area>5500:l=rnd.randint(4,8)
  elif prime and g.area>500:l=rnd.randint(12,22)
  elif g.area>700:l=rnd.randint(7,14)
  elif b['k']=='house' or g.area<65:l=rnd.randint(1,3)
  elif prime:l=rnd.randint(4,9)
  elif g.area>220:l=rnd.randint(4,7)
  else:l=rnd.randint(2,5)
 if not h:h=round(l*(3.05 if b['k']=='apartments' else 3.48 if l<8 else 3.95)+.86,1)
 if not l:l=max(1,round(h/(4.05 if h>32 else 3.6)))
 l=clamp(int(l),max(1,math.floor(h/6.2)),max(1,math.floor(h/2.45)))
 g=orient(g,sign=1)
 rec=dict(id=b['id'],h=round(h,2),l=l,m=b['m'],xy=xy(g.exterior)[:-1])
 if b['k']!='yes':rec['k']=b['k']
 if b['name']:rec['name']=b['name']
 B.append(rec);shapes.append(g)
print('Height basis before cuts',orig_count)
tree=sh.STRtree(shapes)
def obstacle(p,d=0):
 return len(tree.query(p,predicate='dwithin',distance=d))!=0
def objectFrame(item,offset,extra=0):
 x,z=item[:2];p=Point(x,z)
 _,i,d=nearroad(p,60,1)
 if i<0 or abs(d-roads[i]['w']/2)>19:_,i,d=nearroad(p,60,3)
 if i<0:return [x,z,0,0]
 a,b,nx,nz,t=roadframe(i,p)
 off=roads[i]['w']/2+offset
 if not extra:off=max(off,d)
 return [round(a+nx*off,2),round(b+nz*off,2),round(nx,4),round(nz,4)]
stairs=[[*objectFrame(e,e[4]*.5+1),*e[2:]] for e in D['stairs']]
# Several route records refer to a shared physical shelter. Deduplicate
# on the projected curb, without collapsing independently named bays.
buses=[]
for e in D['buses']:
 rec=[*objectFrame(e,2.65,True),e[2]]
 if not any(math.dist(rec[:2],b[:2])<5.0 and rec[2]*b[2]+rec[3]*b[3]>.9 for b in buses):
  buses.append(rec)
# Crosswalks from the city's point layer. Draw the primary ones from stop lines.
cross=[]
for x,z,k in D['crossings']:
 p=Point(x,z)
 if any(math.hypot(x-j['x'],z-j['z'])<(52 if j['main'] else 32) for j in CITS['junctions']):continue
 options=[]
 for i in index.query(p.buffer(10)):
  if roads[i]['c']>=4:continue
  d=lines[i].distance(p)
  if d>5.5:continue
  if abs(z-center(x))<28 and i==0 and not k:continue
  options.append((d,int(i)))
 if not options:continue
 _,i=min(options)
 a,b,nx,nz,t=roadframe(i,p)
 if any(math.hypot(a-u[0],b-u[1])<5.2 for u in cross):continue
 cross.append([round(a,2),round(b,2),round(t,4),roads[i]['w'],k])
poles={}
for x,z,kind,pid,heading in D['signals']:
 if pid not in poles:poles[pid]=[round(x,2),round(z,2),kind]
# Deduplicate street trees and leave space at furniture, portals and pedestrian crossings.
trees=[];cells=defaultdict(list)
def plant(x,z,kind,scale,sep):
 cell=(math.floor(x/8),math.floor(z/8))
 if any(math.hypot(x-a,z-b)<sep for i in [-1,0,1] for j in [-1,0,1] for a,b in cells[cell[0]+i,cell[1]+j]):return
 cells[cell].append([x,z]);trees.append([round(x,2),round(z,2),kind,round(scale,2)])
portals=sh.STRtree([Point(k[:2]) for k in stairs+buses])
for x,z,k in D['trees']:
 if abs(z-center(x))<5 and any(a+5<x<b-5 for a,b in refuges):
  plant(x,center(x),k if k else 1,.68+rnd.random()*.19,8);continue
 p=Point(x,z)
 if asphalt1.contains(p):
  _,i,d=nearroad(p,26,1)
  if i<0 or abs(roads[i]['w']/2-d)>6:continue
  a,b,nx,nz,t=roadframe(i,p)
  x=a+nx*(roads[i]['w']/2+1.5);z=b+nz*(roads[i]['w']/2+1.5);p=Point(x,z)
 if asphalt1.contains(p) or obstacle(p,1.9) or len(portals.query(p,predicate='dwithin',distance=5.5)):continue
 plant(x,z,k,.78+.36*rnd.random(),4.2)
public_tree_count=len(trees)
# Fill the parks. The extra greenery here is scenography.
for p in parts(parks):
 if p.area<60:continue
 x0,z0,x1,z1=p.bounds
 if not STORE.intersects(p):continue
 sh.prepare(p)
 for _ in range(min(3600,int(p.area/59))):
  x=rnd.uniform(x0,x1);z=rnd.uniform(z0,z1);q=Point(x,z)
  if p.contains(q) and not asphalt2.contains(q) and not obstacle(q,2):plant(x,z,rnd.choice([0,1,2,3]),.8+.55*rnd.random(),5.8)
# Retain the connected road network for route finding. Snap to 4 cm.
segments=sh.node(sh.set_precision(sh.MultiLineString([q for ln in lines for q in parts(ln.intersection(PLAY.buffer(2))) if q.length>1]),.04))
graph=[]
for line in parts(segments):
 if line.length<.04:continue
 rid=int(index.nearest(line.interpolate(.5, normalized=True)))
 graph.append([rid,xy(line)])
world=dict(version=1,license='ODbL-1.0',attribution='© OpenStreetMap contributors / 서울특별시 / 소상공인시장진흥공단',terrain=T,buildings=B,roads=roads,refuges=refuges,graph=graph,stairs=stairs,buses=buses,cross=cross,signals=list(poles.values()),trees=trees,
 parks=[xy(q.exterior) for q in parts(parks.simplify(.4)) if q.area>50],stats=dict(footprints=sum(PLAY.contains(g.centroid) for g in shapes),treeSamples=public_tree_count,sourceCrossings=len(D['crossings']),signalHeads=len(D['signals']),beforeCuts=orig_count,heights=Counter(b["m"] for b,g in zip(B,shapes) if PLAY.contains(g.centroid))))
OUT.mkdir(exist_ok=True,parents=True)
(OUT/'world.json').write_text(json.dumps(world,ensure_ascii=False,separators=(',',':')))
print('World',len(B),len(trees),len(cross),len(graph),world['stats'])


def height(x,z):
 u=(x-T['x'])/20;v=(z-T['z'])/20
 i=clamp(int(u),0,GRID.shape[1]-2);j=clamp(int(v),0,GRID.shape[0]-2)
 a=clamp(u-i,0.,1.);b=clamp(v-j,0.,1.)
 if a+b<1:return GRID[j,i]*(1-a-b)+GRID[j,i+1]*a+GRID[j+1,i]*b
 return GRID[j+1,i+1]*(a+b-1)+GRID[j+1,i]*(1-a)+GRID[j,i+1]*(1-b)
def tiled_mesh():
 # Crop into 160-metre groups and align with the physics heightfield.
 # Quantized records are x,z centimetres in one tile and y millimetres-2.
 tiles=defaultdict(dict)
 def tile(x,z):return math.floor(x/160)*160,math.floor(z/160)*160
 def face(c,group,verts):
  if group not in tiles[c]:tiles[c][group]=({},[])
  vs,ix=tiles[c][group]
  for x,z,y in verts:
   key=(int(round((x-c[0])*100)),int(round((z-c[1])*100)),int(round(y*500)))
   if key not in vs:vs[key]=len(vs)
   ix.append(vs[key])
 def landMesh(coords,material,c):
  rise=.108 if material in (0,3) else 0.
  for a,b,d,_ in coords:
   if (b[0]-a[0])*(d[1]-a[1])>(d[0]-a[0])*(b[1]-a[1]):b,d=d,b
   face(c,material,[(x,z,height(x,z)+rise) for x,z in (a,b,d)])
 def triangulate(p):
  if p.is_empty:return []
  if p.geom_type=='Polygon' and len(p.exterior.coords)==4:return [list(p.exterior.coords)]
  if not p.is_valid:p=sh.make_valid(p)
  arr=sh.get_coordinates(sh.constrained_delaunay_triangles(p))
  return arr.reshape(-1,4,2)
 plots=[sh.difference(walk,parks,grid_size=.02),sh.intersection(trunk,asphalt,grid_size=.02),alleys,parks]
 for i,feature in enumerate(plots):
  print('Surface class',i,flush=True)
  sh.prepare(feature)
  for x in range(-1600,1920,160):
   for z in range(-640,640,160):
    t=box(x,z,x+160,z+160)
    if not feature.intersects(t):continue
    piece=feature.intersection(t)
    sh.prepare(piece)
    for sx in range(x,x+160,20):
     for sz in range(z,z+160,20):
      if sz<-560 or sz>=560:continue
      c=box(sx,sz,sx+20,sz+20)
      if not piece.intersects(c):continue
      a=(sx,sz);b=(sx+20,sz);d=(sx,sz+20);e=(sx+20,sz+20)
      if piece.covers(c):landMesh([(a,b,d,a),(b,e,d,b)],i,(x,z))
      else:
       for tri in [[a,b,d],[b,e,d]]:
        poly=piece.intersection(Polygon(tri))
        if poly.area>1e-4:landMesh(triangulate(poly),i,(x,z))
 # Curb walls and a pale top edge. Lift texture above the paving in the renderer.
 for path in parts(asphalt.boundary.segmentize(5.0)):
  pts=list(path.coords)
  for (x,z),(u,v) in zip(pts,pts[1:]):
   if abs(x+1600)<.05 or abs(x-1920)<.05 or abs(z)>=559.9:continue
   l=math.hypot(u-x,v-z)
   if l<.02:continue
   c=tile((x+u)/2,(z+v)/2)
   a=(x,z,height(x,z)+.116);b=(u,v,height(u,v)+.116)
   j=(x,z,a[2]-.165);k=(u,v,b[2]-.165)
   face(c,4,[a,b,k,a,k,j])
   nx,nz=(v-z)/l,-(u-x)/l
   if asphalt.contains(Point((x+u)/2+nx*.1,(z+v)/2+nz*.1)):nx,nz=-nx,-nz
   a1=(x+nx*.22,z+nz*.22,a[2]);b1=(u+nx*.22,v+nz*.22,b[2])
   face(c,4,[a,a1,b,b,b1,a1])
 with (OUT/'ground.bin').open('wb') as f:
  f.write(b'THR1')
  f.write(struct.pack('<I',sum(map(len,tiles.values()))))
  stats=Counter()
  for c,layers in sorted(tiles.items()):
   for mat,(verts,idx) in layers.items():
    stats[mat]+=len(idx)//3
    f.write(struct.pack('<hhHHI',*c,mat,len(verts),len(idx)))
    f.write(np.array(list(verts),dtype='<i2').tobytes())
    f.write(np.array(idx,dtype='<u2').tobytes())
  print('Mesh',stats,f.tell())
if __name__=='__main__' and not os.getenv('SKIP_MESH'):tiled_mesh()

