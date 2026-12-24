#!/usr/bin/python3
"""Outline rings of the three Tancheon bridges and Jamsil sports park.
Only geometry and the IDs required to trace it back to OSM are retained.
Run against the same Seoul PBF used for the rest of the city."""
import json
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from pathlib import Path
from osmium import SimpleHandler
from shapely import Polygon,LineString,box
from shapely import get_parts,unary_union
from ingest import D,pos,number
import struct

rings={
 'stadium':[61189132,1329507400], 'aperture':[408754529],
 'stands':[1218468775], 'track':[988980366], 'pitch':[408754531],
 'baseball':[26254127], 'ballfield':[258133998],
 'outfield':[1351771308], 'infield':[1351771309], 'dirt':[1351771310],
 'gym':[76296795], 'school':[76296786], 'pool':[76296765],
 'practice':[641811261], 'south':[468996074],
 'samseong':[1384102027], 'bongeun':[1384102026], 'cheongdam1':[1384102024]
}
class Outlines(SimpleHandler):
 def __init__(self):
  super().__init__()
  self.wanted={ref for ids in rings.values() for ref in ids}
  self.paths={}
  self.roads=[]
  self.zone=unary_union([box(1840,-1480,3210,1150),box(2950,-860,5190,1450)])
  self.fields=box(1840,-1210,2920,490)
  self.river=box(90,-4200,5650,-730)
 def way(self,w):
  if w.id in self.wanted:
   self.paths[w.id]=[pos(n.lon,n.lat) for n in w.nodes]
  q=w.tags
  hw=q.get('highway')
  rail=q.get('railway') in ('rail','subway') and q.get('bridge')=='yes'
  if not hw and not rail:return
  if hw=='construction':hw=q.get('construction','secondary')
  road=(hw or 'rail').removesuffix('_link')
  link=road!=hw and not rail
  if road not in ('motorway','trunk','primary','secondary','tertiary','service','residential','rail'):return
  if q.get('tunnel') or q.get('layer','0').startswith('-'):return
  if len(w.nodes)<2 or not w.nodes[0].location.valid():return
  f=w.nodes[0]
  if not (127.01<f.lon<127.145 and 37.464<f.lat<37.566):return
  viaduct=q.get('bridge') in ('yes','viaduct','cantilever','beam')
  x,z=pos(f.lon,f.lat)
  local=road in ('residential','tertiary','service') or link
  if local and not (1250<x<3590 and -2010<z<980):return
  if not local and not viaduct and not (1360<x<5700 and -2190<z<2220):return
  xy=[pos(n.lon,n.lat) for n in w.nodes if n.location.valid()]
  if len(xy)<2:return
  path=LineString(xy)
  kind=3 if rail else 0 if local else 1 if road in ('secondary','primary') else 2
  one=q.get('oneway') in ('yes','1','-1') or kind==2
  lanes=number(q.get('lanes')) or (1 if rail or local else 4 if kind==2 or not one else 3)
  width=number(q.get('width')) or (4 if rail else max(5.1,lanes*3.42+.49))
  width=min(27,max(width,3.1))
  bounds=self.fields if local else self.zone
  if viaduct and (not local or road=='trunk'):bounds=unary_union([bounds,self.river])
  for piece in get_parts(path.intersection(bounds)):
   if piece.length<8 or piece.geom_type!='LineString':continue
   line=piece.simplify(.79)
   self.roads.append((line,kind,width,lanes,one,viaduct,w.id,q.get('name','')))

def decks(out,folder):
 # Embed road strips into the surface used at rooftop distances. A smooth
 # grade is interpolated for water crossings. Only the city proper drives.
 nodes=np.load(D/'range-mesh.npz')['nodes']
 grade=LinearNDInterpolator(nodes[:,[0,2]],nodes[:,1])
 paths=[]
 for line,kind,width,lanes,one,viaduct,idx,name in out.roads:
  points=np.array(line.segmentize(24 if viaduct else 21).coords)
  z=grade(points[:,0],points[:,1])
  z=np.round(z*4)/4
  if viaduct:
   t=np.arange(len(z))/(len(z)-1)
   # Three bridges have their own fascia and deck caps.
   if name in ('올림픽로','봉은사로') and 1800<points[:,0].mean()<2250:
    z[:]=3.02 if name=='올림픽로' else 2.7
   elif name=='올림픽대로' and 2050<points[:,0].mean()<2245:z[:]=3.45
   else:
    # Adjacent OSM ways on a river crossing share the same base
    # clearance. An overlapping extraction window prevents a missing
    # 40 m slice at the boundary between waterfront and city strips.
    clear=5.38 if kind in (1,3) and points[:,1].mean()<-250 else 1.45
    start,stop=max(clear,z[0]),max(clear,z[-1])
    z=np.maximum(z,np.interp(t,[0,.5,1],[start,.5*(start+stop)+min(1.66,line.length*.0034),stop]))
  else:
   if name in ('올림픽로','봉은사로','올림픽대로'):
    z=np.maximum(z,3.1 if name=='올림픽대로' else 2.69)
  flags=kind|(4 if viaduct else 0)|(8 if one else 0)|(min(15,int(lanes))<<4)
  geo=np.rint(np.column_stack((points[:,0]*4,points[:,1]*4,(z+.31)*4)))
  assert np.isfinite(geo).all() and abs(geo).max()<32767
  paths.append((flags,width,geo.astype('<i2'),idx))
 with (folder/'decks.bin').open('wb') as f:
  f.write(struct.pack('<4sI',b'THD1',len(paths)))
  for flags,width,geo,idx in paths:
   f.write(struct.pack('<BBHI',flags,round(width*8),len(geo),idx))
   f.write(geo.tobytes())
 print('Roads',len(paths),'viaducts',sum(1 for flags,*_ in paths if flags&4),'points',sum(len(g) for a,b,g,c in paths))

def main():
 out=Outlines()
 out.apply_file(str(D/'Seoul.osm.pbf'),locations=True)
 result={}
 for key,refs in rings.items():
  p=out.paths[refs[0]].copy()
  for ref in refs[1:]:
   way=out.paths[ref]
   if way[-1]==p[-1]:way=way[::-1]
   assert way[0]==p[-1],(key,ref)
   p.extend(way[1:])
  assert p[0]==p[-1],key
  geo=Polygon(p)
  assert geo.is_valid,key
  result[key]=p[:-1]
  print(key,len(p)-1,round(geo.area))
 dest=Path(__file__).resolve().parent.parent/'public/city/venues.json'
 obj={'credit':'© OpenStreetMap contributors','license':'ODbL-1.0','ways':rings,'rings':result}
 dest.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
 print(dest,dest.stat().st_size)
 decks(out,dest.parent)

if __name__=='__main__':main()
