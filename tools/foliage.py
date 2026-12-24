"""Collect two CC0 tree models to use for baking foliage LODs, with no runtime requests."""
from pathlib import Path
import requests,os,hashlib
from concurrent.futures import ThreadPoolExecutor
root=Path(os.getenv('CITY_DATA','/workspace/data'))/'trees'
def get(job):
 target,d=job
 target.parent.mkdir(parents=True,exist_ok=True)
 if target.exists() and target.stat().st_size==d['size']:return
 with requests.get(d['url'],stream=True,timeout=180) as r:
  r.raise_for_status()
  with target.open('wb') as f:
   for chunk in r.iter_content(2**17): f.write(chunk)
 assert target.stat().st_size==d['size'],(target,target.stat().st_size,d['size'])
 print(target,d['size'])
jobs=[]
for key in ['tree_small_02','island_tree_02']:
 r=requests.get('https://api.polyhaven.com/files/'+key,timeout=40);r.raise_for_status()
 info=r.json()['gltf']['1k']['gltf']
 dest=root/key
 jobs.append((dest/(key+'.gltf'),info))
 for name,src in info['include'].items():
  assert '..' not in name and not name.startswith('/')
  jobs.append((dest/name,src))
with ThreadPoolExecutor(4) as pool:list(pool.map(get,jobs))

