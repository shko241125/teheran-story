#!/usr/bin/python3
"""Extract and join the geographic layers into a build-only local intermediate."""
import os,math,json,csv,re,zipfile,io,struct,sys
from pathlib import Path
from collections import defaultdict,Counter
from lxml import etree as et
from osgeo import gdal,ogr,osr
from pyproj import Transformer,CRS
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
import shapely as sh
from shapely.affinity import affine_transform
from shapely import Point,LineString,Polygon
D=Path(os.getenv('CITY_DATA','/workspace/data'))
T=Transformer.from_crs(4326,5186,always_xy=True)
C,S=.93367,.35813
X0,Y0=204259.5656339416,544977.6856929135
def loc(e,n):
 e-=X0;n-=Y0
 return [round(e*C+n*S,2),round(e*S-n*C,2)]
def pos(x,y):
 x=float(x);y=float(y)
 return loc(*T.transform(x,y)) if 125<x<130 else loc(x,y)
def within(p,pad=0):
 x,z=p
 return math.hypot(z,max(0,x-1422,-1113-x))<=300+pad
def number(s):
 try:return float(str(s).removesuffix('m').strip())
 except:return 0
def table(key):
 t=(D/f'{key}.csv').read_bytes()
 try:t=t.decode('utf-8-sig')
 except UnicodeDecodeError:t=t.decode('cp949',errors='replace')
 return list(csv.reader(io.StringIO(t)))[1:]
def xlsx(filename,sheet):
 with zipfile.ZipFile(D/(str(filename)+'.xlsx')) as z:
  ss=[]
  if 'xl/sharedStrings.xml' in z.namelist():
   with z.open('xl/sharedStrings.xml') as f:
    for _,item in et.iterparse(f,events=('end',),tag='{*}si'):
     ss.append(''.join(item.itertext()))
     item.clear()
  with z.open(f'xl/worksheets/sheet{sheet}.xml') as f:
   for _,row in et.iterparse(f,events=('end',),tag='{*}row'):
    cells={}
    for cell in row.findall('{*}c'):
     v=cell.findtext('{*}v')
     if v is not None:cells[re.sub('[0-9]','',cell.get('r'))]=ss[int(v)] if cell.get('t')=='s' else v
    yield cells
    row.clear()
def read_ground():
 # Interpolate a smoothed, game-scale surface in our local frame. No raw survey layers leave cache.
 import shapefile
 with zipfile.ZipFile(D/'22241.zip') as z:
  samples=[]
  for tag in ('F002','F001'):
   path=next(n[:-4] for n in z.namelist() if n.endswith(tag+'.shp'))
   proj=CRS.from_wkt(z.read(path+'.prj').decode())
   tr=Transformer.from_crs(proj,5186,always_xy=True)
   reader=shapefile.Reader(**{e:io.BytesIO(z.read(path+'.'+e)) for e in ['shp','dbf','shx']})
   for obj in reader.iterShapeRecords(bbox=(201000,443000,207000,448000)):
    h=float(obj.record['HEIGHT'])
    if h<3 or h>150:continue
    prev=None
    for x,y in obj.shape.points:
     if not (201000<x<207000 and 443000<y<448000):continue
     uv=loc(*tr.transform(x,y))
     if within(uv,400) and (prev is None or math.dist(prev,uv)>45):
      prev=uv;samples.append([*uv,h])
   print(tag,'samples cumulative',len(samples))
 a=np.array(samples)
 assert len(a)>125
 from scipy.ndimage import gaussian_filter
 # Resample locally to avoid transmitting the survey.
 xx=np.arange(-1760,2081,20)
 zz=np.arange(-800,801,20)
 coords=np.stack(np.meshgrid(xx,zz),axis=-1).reshape(-1,2)
 rbf=RBFInterpolator(a[:,:2],a[:,2],neighbors=36,smoothing=3e3,degree=1)
 g=rbf(coords).reshape(len(zz),len(xx))
 g=gaussian_filter(g.clip(14,82),1.3)
 g=(g-17.5)
 # limit side slopes on wide arterial
 for i,z in enumerate(zz):
  if abs(z)<90:g[i]=g[40]+(g[i]-g[40])*min(1,abs(z)/90)
 print('arterial elevations',g[40,::10].round(1))
 return {'x':-1760,'z':-800,'step':20,'height':np.round(g,2).tolist()}
def street_props():
 rows=table(22449)
 exits={(r[2],r[3]):[number(r[5]),r[7]] for r in rows if len(r)>7 and r[1]=='2' and r[2] in ['삼성','선릉','역삼']}
 buses=[];crossings=[];signals=[];trees=[]
 for r in xlsx(15067,1):
  try:
   p=pos(r['D'],r['E'])
   if within(p):buses.append([*p,r['C']])
  except (ValueError,KeyError):pass
 for r in table(22906):
  try:
   p=pos(r[6],r[7])
   if within(p):crossings.append([*p,int(r[9]=='Y')])
  except (ValueError,IndexError):pass
 for r in table(15546):
  try:
   p=pos(r[19],r[20])
   if within(p):signals.append([*p,r[5],r[9],r[23]])
  except (ValueError,IndexError):pass
 for r in xlsx(23040,23):
  if r.get('A')!='강남구' or r.get('C') in ['공분','']:continue
  try:
   p=pos(r['F'],r['G'])
   if within(p,70):
    name=r['C']
    trees.append([*p, 1 if '느티' in name else 2 if '은행' in name else 3 if '이팝' in name else 0])
  except (ValueError,KeyError):pass
 print('furniture',len(buses),len(crossings),len(signals),len(trees))
 return exits,dict(buses=buses,crossings=crossings,signals=signals,trees=trees)
def key(t):
 match=re.fullmatch(r'(\d+)(?:-(\d+))?',t.get('addr:housenumber',''))
 if match and t.get('addr:street'):return (t['addr:street'].replace(' ',''),int(match[1]),int(match[2] or 0))
def geo():
 gdal.UseExceptions()
 ds=gdal.OpenEx(str(D/'Seoul.osm.pbf'),gdal.OF_VECTOR,allowed_drivers=['OSM'],open_options=['INTERLEAVED_READING=YES','TAGS_FORMAT=JSON','MAX_TMPFILE_SIZE=900','COMPRESS_NODES=YES'])
 for l in ds:l.SetSpatialFilterRect(127.020,37.488,127.080,37.522)
 a,b=osr.SpatialReference(),osr.SpatialReference()
 a.ImportFromEPSG(4326);b.ImportFromEPSG(5186)
 for sr in [a,b]:sr.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
 tr=osr.CoordinateTransformation(a,b)
 lod=sh.box(-1830,-790,2130,790)
 addr=[];poly=[];roads=[];stations=[];parks=[];lights=[]
 while True:
  f,ly=ds.GetNextFeature()
  if not f:break
  kind=ly.GetName()
  if kind not in ['points','lines','multipolygons']:continue
  if kind=='lines' and not f['highway']:continue
  if kind=='multipolygons' and (not f['building'] or f['building']=='no') and f['leisure']!='park' and f['landuse'] not in ['grass','cemetery','recreation_ground','forest']:continue
  g=f.GetGeometryRef()
  if not g:continue
  t=json.loads(f['other_tags'] or '{}')
  k=key(t)
  if kind=='points' and not k and t.get('railway')!='subway_entrance' and f['highway']!='street_lamp':continue
  g.Transform(tr)
  if kind=='points':
   p=loc(g.GetX(),g.GetY())
   if within(p,10):
    if k:addr.append((k,Point(p)))
    if t.get('railway')=='subway_entrance':stations.append([*p,f['ref']])
    if f['highway']=='street_lamp':lights.append(p)
   continue
  try:
   q=sh.from_wkb(bytes(g.ExportToWkb()))
   q=affine_transform(q,[C,S,S,-C,-X0*C-Y0*S,-X0*S+Y0*C])
   if not q.intersects(lod):continue
  except Exception: continue
  if kind=='lines':
   if f['highway'] not in ['primary','secondary','tertiary','residential','unclassified','living_street','service','primary_link','tertiary_link','secondary_link','footway','steps','path','cycleway','pedestrian']:continue
   props={k:t[k] for k in ['oneway','access','motor_vehicle','service','junction','tunnel','bridge','foot','lanes','width','layer','vehicle','motorcar'] if k in t}
   roads.append([f['osm_id'],f['name'] or '',f['highway'],props,np.round(q.coords,2).tolist()])
  else:
   for geom in sh.get_parts(sh.make_valid(q) if not q.is_valid else q):
    if geom.geom_type!='Polygon' or geom.area<9 or not geom.intersects(lod):continue
    if not f['building']:
     parks.append(np.round(geom.exterior.coords,2).tolist());continue
    p=geom.centroid
    if not lod.contains(p):continue
    poly.append((geom,k,number(t.get('height')),number(t.get('building:levels')),f['osm_way_id'] or f['osm_id'],f['name'] or '',f['building']))
 print('osm',len(poly),len(roads),len(addr))
 for k,coords in json.loads((D/'15083033.json').read_text()):
  for x,y in coords:addr.append((tuple(k),Point(pos(x,y))))
 reg=defaultdict(list)
 for r in json.loads((D/'22424.json').read_text()):
  k=(r['새주소도로코드명'].replace(' ',''),int(number(r['새주소주지번'])),int(number(r['새주소부지번'])))
  reg[k].append(r)
 tree=sh.STRtree([v for _,v in addr])
 seen=Counter();choose=[]
 for geom,k,*_ in poly:
  keys={addr[j][0] for j in tree.query(geom,predicate='contains')}
  if k:keys.add(k)
  pick=next(iter(keys)) if len(keys)==1 else None
  choose.append(pick);seen[pick]+=1
 buildings=[]
 for (g,k,h,l,id,name,kind),pick in zip(poly,choose):
  mode='osm' if h>0 else 'floors' if l>0 else 'estimate'
  near=within(g.centroid.coords[0])
  if near and pick and seen[pick]==1 and len(reg[pick])==1:
   r=reg[pick][0]
   area=number(r['건축면적'])
   if area>0 and .8<=g.area/area<=1.2:
    regH=number(r['높이']);regL=number(r['지상층수'])
    if regH>2.2 and (not h or abs(regH-h)<7):h=regH;mode='seoul'
    if regL>0 and (not l or abs(regL-l)<2):
     l=regL
     if not h:mode='floors'
  manual=[('강남파이낸스센터',202.65,45),('파르나스타워',183.48,38),('그랜드 인터콘티넨탈 호텔',111.63,33),('트레이드타워',228,54)]
  for s,height,floors in manual:
   if s in name and g.area>1100:h=height;l=floors;mode='landmark'
  if h and (h<2 or h>330):h=0
  if near and (g.area>2000 or h>100):print('tower',id,name,int(g.area),int(g.centroid.x),int(g.centroid.y),h,l,mode)
  buildings.append(dict(id=id,name=name,k=kind,h=h,l=l,m=mode,xy=np.round(g.simplify(.20).exterior.coords,2).tolist()))
 return dict(buildings=buildings,roads=roads,stairs=stations,parks=parks,lights=lights)
if __name__=='__main__':
 proj=geo()
 exits,furniture=street_props()
 for p in proj['stairs']:
  st=min([(1422,'삼성'),(0,'선릉'),(-1113,'역삼')],key=lambda j:abs(j[0]-p[0]))[1]
  w,canopy=exits.get((st,p[2]),[3.25,''])
  p.extend([st,w or 3.25,canopy])
 proj.update(furniture)
 proj['terrain']=read_ground()
 (D/'intermediate.json').write_text(json.dumps(proj,ensure_ascii=False,separators=(',',':')))
 print('OK')
