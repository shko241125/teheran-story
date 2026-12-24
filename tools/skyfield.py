#!/usr/bin/python3
"""Downsample an OSM land-use and road mask in the local building frame.

Values are uninterpreted sRGB paint, not photographic imagery. Only used
under the distant skyline. Covers 12,288 m by 8,192 m at 4 m per texel.
"""
import json
from collections import Counter
from pathlib import Path
from osgeo import gdal,osr
from PIL import Image,ImageDraw
from ingest import X0,Y0,C,S,D
from horizon import OUT

W,H=3072,2048
gdal.UseExceptions()
ds=gdal.OpenEx(str(D/'Seoul.osm.pbf'),gdal.OF_VECTOR,allowed_drivers=['OSM'],
 open_options=['INTERLEAVED_READING=YES','TAGS_FORMAT=JSON','MAX_TMPFILE_SIZE=900','COMPRESS_NODES=YES'])
for l in ds:l.SetSpatialFilterRect(126.966,37.434,127.142,37.575)
a,b=osr.SpatialReference(),osr.SpatialReference()
a.ImportFromEPSG(4326);b.ImportFromEPSG(5186)
for sr in [a,b]:sr.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
tr=osr.CoordinateTransformation(a,b)
def px(e,n):
 e-=X0;n-=Y0
 return int(round((e*C+n*S)*.25+W*.5)),int(round((e*S-n*C)*.25+H*.5))
def pairs(ring):
 return [px(u,v) for u,v,*_ in ring.GetPoints()]
bg=Image.new('RGB',(W,H),(138,147,144))
art=ImageDraw.Draw(bg)
green=(79,116,77)
roads=[]
river=(81,126,148)
blocks=[]
c=Counter()
widths={'motorway':4,'trunk':4,'primary':4,'secondary':3,'tertiary':3,'residential':1,
  'unclassified':1,'service':1,'primary_link':2,'secondary_link':2,'motorway_link':2,'trunk_link':2}
while True:
 f,layer=ds.GetNextFeature()
 if not f:break
 kind=layer.GetName()
 if kind=='lines':
  w=widths.get(f['highway'],0)
  if not w:continue
  q=f['other_tags'] or ''
  if 'tunnel' in q and json.loads(q).get('tunnel')=='yes':continue
  color=(79,96,110) if w>=3 else (95,108,116)
 elif kind=='multipolygons':
  if f['natural']=='water' or f['landuse']=='reservoir':color=river
  elif f['natural'] in ('scrub','wood','grassland') or f['leisure'] in ('park','garden','golf_course','pitch') or f['landuse'] in ('forest','grass','recreation_ground','cemetery'):color=green
  elif f['building'] and f['building']!='no':color=None
  elif f['landuse'] in ('retail','commercial','industrial'):color=(146,149,145)
  elif f['landuse']=='residential':color=(131,145,131)
  else:continue
 else:continue
 g=f.GetGeometryRef()
 if not g or g.IsEmpty():continue
 g.Transform(tr)
 x0,x1,y0,y1=g.GetEnvelope()
 u,v=px((x0+x1)*.5,(y0+y1)*.5)
 m=(x1-x0+y1-y0)*.15
 if u< -m or u>=W+m or v< -m or v>=H+m:continue
 if kind=='lines':
  roads.append((pairs(g),w,color));c['roads']+=1;continue
 if color is None and (x1-x0)*(y1-y0)<83:continue
 tone=140+int(f['osm_way_id'] or f['osm_id'])%38
 for poly in g:
  if not poly.GetGeometryCount():continue
  ring=pairs(poly.GetGeometryRef(0))
  if len(ring)<3:continue
  if color is None:
   blocks.append((ring,(tone,tone+4,tone+2)))
   c['blocks']+=1
  else:
   art.polygon(ring,fill=color)
   for i in range(1,poly.GetGeometryCount()):
    inner=pairs(poly.GetGeometryRef(i))
    if len(inner)>2:art.polygon(inner,fill=(138,147,144))
   c['parks' if color==green else 'water' if color==river else 'districts']+=1
for ring,col in blocks:
 art.polygon([(u-1,v-2) for u,v in ring],fill=(85,105,112))
for ring,col in blocks:art.polygon(ring,fill=col)
for points,w,col in sorted(roads,key=lambda l:l[1]):
 if len(points)>=2:art.line(points,fill=col,width=w)
# Preserve the game's continuous centre-line through the six intersections.
for road in json.loads((OUT/'world.json').read_text())['roads'][:6]:
 art.line([(round(x/4+W*.5),round(z/4+H*.5)) for x,z in road['xy']],width=round(road['w']/4),fill=(86,99,109))
print(c)
bg.save(D/'skyfield.png')
