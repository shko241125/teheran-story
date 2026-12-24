#!/usr/bin/python3
"""Finish the district mask. Unclipped relation members preserve large
rivers whose outer rings extend far outside the regional PBF extract."""
from collections import defaultdict
import numpy as np
from PIL import Image,ImageDraw
import shapely as sh
from osmium import SimpleHandler
from ingest import pos,D

pbf=str(D/'Seoul.osm.pbf')
class Rivers(SimpleHandler):
 def __init__(self):
  super().__init__()
  self.refs=defaultdict(list)
 def relation(self,r):
  if r.tags.get('name') in ['한강','탄천'] and r.tags.get('natural')=='water':
   for m in r.members:self.refs[m.ref].append((r.id,m.role))
class Lines(SimpleHandler):
 def __init__(self,refs):
  super().__init__()
  self.refs=refs
  self.lines=defaultdict(list)
 def way(self,w):
  if w.id not in self.refs:return
  p=[pos(n.lon,n.lat) for n in w.nodes if n.location.valid()]
  for key in self.refs[w.id]:
   if len(p)>=2:self.lines[key].append(p)

def main():
 lookup=Rivers()
 lookup.apply_file(pbf)
 banks=Lines(lookup.refs)
 banks.apply_file(pbf,locations=True)
 img=Image.open(D/'skyfield.png')
 W,H=img.size
 clip=sh.box(-W*2,-H*2,W*2,H*2)
 mask=Image.new('L',img.size,0)
 for code in sorted({r[0] for r in banks.lines}):
  river=Image.new('L',img.size,0)
  ink=ImageDraw.Draw(river)
  for role,on in [('outer',255),('inner',0)]:
   edge=sh.line_merge(sh.MultiLineString(banks.lines[(code,role)]))
   for part in sh.get_parts(edge):
    if not part.intersects(clip):continue
    if not part.is_closed:
     a,b=part.coords[0],part.coords[-1]
     # Only bridge the clipped ends if the entire chord stays off texture.
     if sh.LineString([a,b]).intersects(clip):raise ValueError('Unmatched bank inside the displayed region')
    coords=[(round(x*.25+W*.5),round(z*.25+H*.5)) for x,z in part.coords]
    ink.polygon(coords,fill=on)
  mask.paste(255,mask=river)
 color=np.asarray(img)
 road=np.all(color==[79,96,110],axis=2)|np.all(color==[95,108,116],axis=2)
 water=np.asarray(mask).copy()
 water[road]=0
 print('rivers',int((water>0).sum()),'pixels',int((water>0).sum())*16,'square metres')
 img.paste((73,124,150),mask=Image.fromarray(water))
 img.save(D/'waterfront.png')

if __name__=='__main__':main()
