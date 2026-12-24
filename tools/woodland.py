#!/usr/bin/python3
"""Build-only placement for aerial roadside vegetation. Use coordinates
and broad species group only. No municipal IDs are distributed."""
from pathlib import Path
from collections import Counter
from zipfile import ZipFile
from lxml import etree
from ingest import D,pos
import math,json,re

export=D/'street-wood.json'
def collect():
 plants=[]
 # Read the shared-string table once for all intersecting districts.
 with ZipFile(D/'23040.xlsx') as archive:
  words=[]
  with archive.open('xl/sharedStrings.xml') as f:
   for _,item in etree.iterparse(f,events=('end',),tag='{*}si'):
    words.append(''.join(item.itertext()))
    item.clear()
  districts=[2,3,4,5,20,21,22,23,24,25,26,27]
  for sheet in districts:
   before=len(plants)
   with archive.open(f'xl/worksheets/sheet{sheet}.xml') as stream:
    for _,row in etree.iterparse(stream,events=('end',),tag='{*}row'):
     record={}
     for cell in row.findall('{*}c'):
      key=cell.get('r')[0]
      if key not in 'CFG':continue
      value=cell.findtext('{*}v')
      if value is not None:record[key]=words[int(value)] if cell.get('t')=='s' else value
     row.clear()
     try:
      species=record['C'].strip()
      if not species or species in ['공분','결주','공분(빈자리)']:continue
      x,z=pos(record['F'],record['G'])
      if abs(x)>6350 or z>4250 or z< -6840:continue
      if math.hypot(max(0,x-1422,-1113-x),z)<395:continue
      kind=1 if '느티' in species else 2 if '은행' in species else 3 if '이팝' in species else 0
      plants.append([round(x),round(z),kind])
     except (KeyError,ValueError):continue
   print('sheet',sheet,len(plants)-before)
 print('roadside',len(plants),Counter(r[2] for r in plants))
 export.write_text(json.dumps(plants,separators=(',',':')))
if __name__=='__main__':collect()
