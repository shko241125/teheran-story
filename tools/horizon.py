#!/usr/bin/python3
"""Build-only Seoul terrain and distant landmarks. Requires the public
archives from collect.py. Runtime coordinates use the playable city's grid.
"""
from pathlib import Path
from collections import Counter
from osgeo import gdal,osr
from pyproj import CRS,Transformer
import io,math,zipfile,shapefile,json,sys,struct,gzip
import numpy as np
from scipy.ndimage import gaussian_filter,map_coordinates
from scipy.spatial import cKDTree
import shapely as sh
from shapely.affinity import affine_transform
from ingest import C,S,X0,Y0,D,number,pos

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/city'
STEP=36
N=830
DECK=D/'ranges36.npy'
TOWERS=D/'far-towers.json'
LOWRISE=D/'low-rise.json'

def regional():
 # Mapzen Terrain Tiles via AWS (SRTM and GMTED2010, USGS). Project
 # the 1 arcsecond outer surface into the same metre grid as the roads.
 proj=Transformer.from_crs(5186,4326,always_xy=True)
 def raw(k):
  gz=gzip.decompress((D/('N37E%d.hgt.gz'%k)).read_bytes())
  return np.frombuffer(gz,dtype='>i2').reshape(3601,3601)
 heights=np.hstack([raw(126)[:,:-1],raw(127)]).astype('f4')
 axis=np.arange(-N,N+1)*STEP
 atlas=np.zeros((len(axis),len(axis)))
 for i in range(0,len(axis),48):
  x,z=np.meshgrid(axis,axis[i:i+48])
  lng,lat=proj.transform(X0+C*x+S*z,Y0+S*x-C*z)
  u=(lng-126)*3600;v=(38-lat)*3600
  assert v.min()>=0 and u.min()>=0 and v.max()<=3600 and u.max()<=7200
  atlas[i:i+48]=map_coordinates(heights,[v,u],order=1)
 return gaussian_filter(atlas.clip(0,1400),1.13)

def raster():
 # Process full extents. Retain crests, and avoid overweighting long,
 # tightly traced contour segments by thinning points within each line.
 with zipfile.ZipFile(D/'22241.zip') as archive:
  points=[]
  for tag in ('F002','F001'):
   path=next(n[:-4] for n in archive.namelist() if n.endswith(tag+'.shp'))
   source=CRS.from_wkt(archive.read(path+'.prj').decode())
   tr=Transformer.from_crs(source,5186,always_xy=True)
   reader=shapefile.Reader(**{e:io.BytesIO(archive.read(path+'.'+e)) for e in ['shp','dbf','shx']})
   for obj in reader.iterShapeRecords():
    try:h=float(obj.record['HEIGHT'])
    except (ValueError,TypeError):continue
    if h<0 or h>1000:continue
    px=pz=-999
    for x,z in obj.shape.points:
     if (x-px)**2+(z-pz)**2<16**2:continue
     points.append((x,z,h))
     px,pz=x,z
   print(tag,len(reader),'cumulative observations',len(points),flush=True)
 a=np.array(points)
 e,n=tr.transform(a[:,0],a[:,1])
 e-=X0;n-=Y0
 a[:,0]=e*C+n*S;a[:,1]=e*S-n*C
 tree=cKDTree(a[:,:2])
 axis=np.arange(-N,N+1)*STEP
 grid=np.empty((len(axis),len(axis)))
 ridges=regional()
 for i in range(0,len(axis),28):
  xz=np.stack(np.meshgrid(axis,axis[i:i+28]),axis=-1)
  d,idx=tree.query(xz,k=14,workers=1)
  weights=1/(39+d**2)
  estimate=(a[idx,2]*weights).sum(axis=-1)/weights.sum(axis=-1)
  # Blend SRTM into gaps beyond the municipal boundary. Closer to
  # the district only use contour and spot heights from the city.
  gap=np.clip((d[:,:,0]-182)/364,0,1)
  gap*=np.clip((np.linalg.norm(xz,axis=2)-4650)/800,0,1)
  gap=gap*gap*(3.-2*gap)
  grid[i:i+28]=estimate*(1-gap)+gap*ridges[i:i+28]
 grid=gaussian_filter(grid,.55)
 print('elevations',np.percentile(grid,[1,15,50,75,96,99,100]),flush=True)
 np.save(DECK,grid.astype('f4'))
 return grid

def distant():
 skip={str(b['id']) for b in json.loads((OUT/'world.json').read_text())['buildings']}
 gdal.UseExceptions()
 ds=gdal.OpenEx(str(D/'Seoul.osm.pbf'),gdal.OF_VECTOR,allowed_drivers=['OSM'],open_options=['INTERLEAVED_READING=YES','TAGS_FORMAT=JSON','MAX_TMPFILE_SIZE=900','COMPRESS_NODES=YES'])
 for l in ds:l.SetSpatialFilterRect(126.906,37.398,127.189,37.615)
 a,b=osr.SpatialReference(),osr.SpatialReference()
 a.ImportFromEPSG(4326);b.ImportFromEPSG(5186)
 for sr in [a,b]:sr.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
 tr=osr.CoordinateTransformation(a,b)
 towers=[];low=[];total=0
 while True:
  f,layer=ds.GetNextFeature()
  if not f:break
  if layer.GetName()!='multipolygons' or not (f['building'] or f['man_made']=='tower'):continue
  total+=1
  ident=f['osm_way_id'] or f['osm_id']
  if ident in skip:continue
  v=f['other_tags']
  t=json.loads(v) if v and ('height' in v or 'building:levels' in v) else {}
  levels=number(t.get('building:levels'))
  height=number(str(t.get('height')).removesuffix(' meters'))
  h=height if height>0 else levels*(3.02 if f['building']=='apartments' else 3.59)
  if h>630 or 0<h<7.5:continue
  g=f.GetGeometryRef()
  if not g:continue
  g.Transform(tr)
  if g.IsEmpty():continue
  x0,x1,y0,y1=g.GetEnvelope()
  e,n=(x0+x1)*.5-X0,(y0+y1)*.5-Y0
  x,z=e*C+n*S,e*S-n*C
  distance=math.hypot(max(-1113-x,x-1422,0),max(0,abs(z)-300))
  if distance<280 or distance>13500:continue
  # Additional OSM blocks occupy gaps below the skyline. Drawing their
  # boxes is reserved for the high aerial viewpoints.
  extra=h>0 and (h<14 or h<min(164,distance*.015+5))
  if extra and (distance>8400 or h<min(87,4+.0053*distance)):continue
  if not h and (distance>4600 or (x1-x0)*(y1-y0)<(54+.095*distance)):continue
  q=sh.from_wkb(bytes(g.ExportToWkb()),on_invalid='ignore')
  if q is None or q.is_empty:continue
  q=affine_transform(q,[C,S,S,-C,-X0*C-Y0*S,-X0*S+Y0*C])
  if not q.is_valid or q.area<46:continue
  if not h:
   if q.area<60+.079*distance:continue
   if f['building'] not in ['yes','apartments','residential','commercial','office','hotel']:continue
   extra=distance>2300 or q.area<86+.23*distance or (x1-x0)*(y1-y0)<(60+.22*distance)
   # Fill gaps in the mid-distance using existing footprints only.
   # Keep estimated heights modest to avoid fictitious landmarks.
   scale=1 if f['building']=='apartments' else .75
   h=min(43,max(9,math.sqrt(q.area)*(.68+int(ident)%37*.016)*scale))
   if h<min(24,4+distance*.009):extra=True
   if extra:
    h=min(h,max(10,math.sqrt(q.area)*.62))
    if h<min(21,5.6+distance*.0027):continue
  p=sh.oriented_envelope(q)
  if p.geom_type!='Polygon':continue
  r=np.array(p.exterior.coords)
  u=r[1]-r[0];v=r[2]-r[1]
  w=np.linalg.norm(u);b=np.linalg.norm(v)
  if min(w,b)<3 or max(w,b)>190 and h<60:continue
  if w<b:w,b,u=b,w,v
  angle=math.atan2(u[1],u[0])%math.pi
  if extra and (max(w,b)>124 or q.area<.51*w*b):continue
  (low if extra else towers).append((round(p.centroid.x),round(p.centroid.y),round(w,1),round(b,1),
                 round(angle,4),round(h,1),int(levels),int(height>0),ident,f['name'] or '',f['building'] or ''))
 print('total',total,'tall',len(towers),Counter('height' if k[7] else 'levels' if k[6] else 'inferred' for k in towers),flush=True)
 for rec in sorted(towers,key=lambda a:-a[5])[:20]:print(rec)
 TOWERS.write_text(json.dumps(towers,ensure_ascii=False))
 LOWRISE.write_text(json.dumps(low,ensure_ascii=False))
 print('lower blocks',len(low),Counter('height' if k[7] else 'levels' if k[6] else 'inferred' for k in low),flush=True)
 return towers


def surface(grid):
 # Terrain is dense in the gullies. Start with a coarse mesh, and add
 # local maxima of the view-weighted interpolation error. Keep the
 # separate high-resolution road terrain untouched.
 from scipy.ndimage import maximum_filter
 from scipy.spatial import Delaunay
 from scipy.interpolate import LinearNDInterpolator
 v=np.arange(-N,N+1,dtype=int)
 ix,iz=np.meshgrid(v,v)
 x,z=ix*STEP,iz*STEP
 dx=np.maximum(np.maximum(-1113-x,x-1422),0)
 dist=np.hypot(dx,np.maximum(0,np.abs(z)-300))
 edge=np.maximum(np.maximum(-1600-x,x-1920),np.abs(z)-560)
 height=grid.astype('f8')-17.5
 height=np.clip(height,-17.5,850)
 # Stitch under the existing road mesh at its exact border. Keep the
 # distant surface a little lower, then blend into the regional DEM.
 local=json.loads((OUT/'world.json').read_text())['terrain']
 uv=np.stack([(z-local['z'])/local['step'],(x-local['x'])/local['step']])
 pavement=map_coordinates(np.array(local['height']),uv,order=1,mode='nearest')
 transition=np.clip((edge-18)/240,0,1)
 transition=transition*transition*(3.-2*transition)
 height=(1-transition)*(pavement-2.05)+transition*height
 height-=np.clip((dist-26100)/3600,0,1)*131
 gradz,gradx=np.gradient(gaussian_filter(height,1.32),STEP)
 gy=np.sqrt(1+gradz**2+gradx**2)
 threshold=np.clip(1.72+.00147*dist,2,34)
 ix=(ix+N);iz=(iz+N)
 keep=((ix%17==0)|(ix==N*2))&((iz%17==0)|(iz==N*2))
 keep|=(edge<208)&(ix%2==0)&(iz%2==0)
 keep|=edge<74
 useful=(height>-15)&(dist<28250)
 uv=np.stack((ix[useful],iz[useful]),axis=1)
 for j in range(11):
  nodes=np.stack((ix[keep],iz[keep]),axis=1)
  tri=Delaunay(nodes)
  interp=LinearNDInterpolator(tri,height[keep])
  err=np.zeros(grid.shape,dtype=float)
  delta=height[useful]-interp(uv)
  err[useful]=np.abs(delta)*np.where(delta>0,1.22,.86)/threshold[useful]
  unhandled=(err>1)&(~keep)
  print('simplify',j,len(nodes),'error pixels unresolved',unhandled.sum(),
         'height error p90..max',np.round(np.percentile(np.abs(delta),[90,99,100]),2).tolist(),flush=True)
  if np.sum(unhandled)<16 or j==10 or len(nodes)>=57000:break
  radius=max(3,11-2*j)
  add=(err==maximum_filter(err,radius))&unhandled
  if np.sum(add)>57000-len(nodes):
   scores=np.sort(err[add]);add&=(err>scores[len(scores)-(57000-len(nodes))])
  keep|=add
 n=len(nodes)
 assert n<64000,n
 nodes=np.column_stack([x[keep],height[keep],z[keep],-gradx[keep]/gy[keep],-gradz[keep]/gy[keep]])
 index=tri.simplices
 index=index[:,[0,2,1]]
 return nodes,index

def cache_surface():
 nodes,index=surface(np.load(DECK))
 np.savez(D/'range-mesh.npz',nodes=nodes,index=index)


def pack():
 cache=np.load(D/'range-mesh.npz')
 nodes,index=cache['nodes'],cache['index']
 assert index.max()<len(nodes)<65536
 x,y,z,nx,nz=nodes.T
 v=np.zeros(len(nodes),dtype=[('xyz','<i2',3),('n','i1',2)])
 v['xyz']=np.rint(np.stack([x,4*y,z],axis=-1))
 v['n']=np.rint(np.stack([nx,nz],axis=-1)*127)
 towers=json.loads(TOWERS.read_text())
 # Jamsil OSM node 12520558001, Namsan relation 19360917.
 # The tower stems are sculpted separately in the renderer.
 for coordinate,w,d,a,h,l,kind in [
  ((127.102679,37.512554),76,76,.45,555,123,'spire'),
  ((126.988222,37.551198),30,30,0,237,8,'mast')]:
  towers.append([*pos(*coordinate),w,d,a,h,l,1,'','',kind])
 first_low=len(towers)
 towers.extend(json.loads(LOWRISE.read_text()))
 uv=np.array([row[:2][::-1] for row in towers]).T
 # Interpolate the simplified display mesh for base alignment, including
 # along the blend between the municipal terrain and the road apron.
 from scipy.interpolate import LinearNDInterpolator
 height=LinearNDInterpolator(nodes[:,[0,2]],nodes[:,1])(uv[1],uv[0])
 assert np.isfinite(height).all()
 dest=OUT/'horizon.bin'
 kinds=Counter()
 with dest.open('wb') as f:
  f.write(struct.pack('<4sIII',b'THH1',len(nodes),len(index),len(towers)))
  f.write(v.tobytes())
  f.write(index.astype('<u2').tobytes())
  for i,((x,z,w,d,a,h,l,source,ident,_,kind),base) in enumerate(zip(towers,height)):
   shape=1 if kind in ['apartments','residential'] else 0
   if h>=175 and w>30:shape=2
   if kind=='spire':shape=3
   if kind=='mast':shape=4
   # OSM 238866254 is tagged building=yes as well as a pyramidal
   # lattice communications tower. Do not render it as a high-rise.
   if str(ident)=='238866254':shape=5
   source=2 if shape in [3,4] else 1 if source else 3 if l else 0
   kinds[source]+=1
   bits=(int(min(255,max(l,0)))<<8)|(128 if i>=first_low else 0)|(source<<4)|shape
   f.write(struct.pack('<7hH',*map(round,[x,z,base*4,h*4,w*4,d*4,a*10000]),bits))
 print('Horizon',len(v),len(index),len(towers),kinds,dest.stat().st_size)

if __name__=='__main__':
 tasks=sys.argv[1:] or ['raster','mesh','towers','pack']
 for task in tasks:
  {'raster':raster,'mesh':cache_surface,'towers':distant,'pack':pack}[task]()
