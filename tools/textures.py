#!/usr/bin/python3
"""Fetch licensed CC0 assets into the offline asset cache, without hotlinking game assets."""
from pathlib import Path
import os,requests
from concurrent.futures import ThreadPoolExecutor
D=Path(os.getenv('CITY_DATA','/workspace/data'))/'materials'
D.mkdir(parents=True,exist_ok=True)
def fetch(k):
 s=requests.Session()
 s.headers.update({'User-Agent':'Teheran-ro-Blackout/1.0 (offline 3D game materials)'})
 r=s.get('https://api.polyhaven.com/files/'+k,timeout=30);r.raise_for_status()
 js=r.json()
 for m in (['hdri'] if 'hdri' in js else ['Diffuse','nor_gl','arm']):
  ext='hdr' if m=='hdri' else 'jpg'
  dim='2k' if k=='clean_asphalt' or m=='hdri' else '1k'
  asset=js[m][dim][ext]
  dest=D/(k+'_'+m+'.'+ext)
  if dest.exists() and dest.stat().st_size==asset['size']:continue
  body=s.get(asset['url'],timeout=80)
  body.raise_for_status()
  assert len(body.content)==asset['size']
  dest.write_bytes(body.content)
  print(dest.name,asset['size'])
with ThreadPoolExecutor(3) as pool:
 list(pool.map(fetch,['clean_asphalt','asphalt_02','grass_ground','qwantani_noon_puresky','concrete_pavement_03','granite_tile','kloofendal_38d_partly_cloudy_puresky','kloofendal_43d_clear_puresky','kloofendal_48d_partly_cloudy_puresky']))
