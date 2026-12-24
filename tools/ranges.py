#!/usr/bin/python3
"""Cache two Skadi tiles for ridges outside Seoul. No network at runtime.
Mapzen Terrain Tiles via AWS. SRTM and GMTED2010 data courtesy of the
U.S. Geological Survey. See public/credits.html for attribution."""
import gzip
import requests
import numpy as np
from ingest import D
from concurrent.futures import ThreadPoolExecutor

def grab(k):
 key='N37E'+str(k)+'.hgt.gz'
 target=D/key
 if target.is_file():body=target.read_bytes()
 else:
  url='https://elevation-tiles-prod.s3.amazonaws.com/skadi/N37/'+key
  reply=requests.get(url,timeout=120)
  reply.raise_for_status()
  body=reply.content
 raw=gzip.decompress(body)
 assert len(raw)==2*3601**2
 if not target.is_file():target.write_bytes(body)
 values=np.frombuffer(raw,dtype='>i2')
 print(key,len(body),values.min(),values.max(),np.sum(values<-300))

if __name__=='__main__':
 with ThreadPoolExecutor(2) as pool:list(pool.map(grab,[126,127]))
