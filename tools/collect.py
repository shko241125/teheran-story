#!/usr/bin/python3
"""Download snapshots from official open data forms. Run from repository root.
The raw layers are cached outside the static site, keeping personal data out of the build.
"""
from pathlib import Path
import sys,os,json,hashlib
from osgeo import ogr
DATA=Path(os.getenv('CITY_DATA','/workspace/data'))
DATA.mkdir(exist_ok=True,parents=True)
import requests,re,html,io,zipfile,csv,collections,math
from pyproj import Transformer
from osgeo import ogr
def read(ident,seq,inf,kind):
 u='https://data.seoul.go.kr/dataList/OA-'+str(ident)+'/'+kind+'/1/datasetView.do'
 link='https://datafile.seoul.go.kr/bigfile/iot/inf/nio_download.do?&useCache=false'
 r=requests.post(link,data={'infId':f'OA-{ident}','seqNo':'','seq':seq,'infSeq':inf},timeout=150,headers={'Referer':u,'Origin':'https://data.seoul.go.kr'})
 print(ident,r.status_code,len(r.content),r.headers.get('Content-Type'))
 if r.status_code!=200 or 'text/html' in r.headers.get('Content-Type',''):return None
 return r.content
def table(bb):
 if not bb:return []
 try: text=bb.decode('utf-8-sig')
 except UnicodeDecodeError:text=bb.decode('cp949',errors='replace')
 return list(csv.reader(io.StringIO(text)))
import requests,io,csv,collections as co,re,time
def getreg():
 url='https://datafile.seoul.go.kr/bigfile/iot/sheet/csv/download.do'
 hdr={'Origin':'https://data.seoul.go.kr','Referer':'https://data.seoul.go.kr/dataList/OA-22424/S/1/datasetView.do'}
 q=dict(srvType='S',infId='OA-22424',serviceKind='1',pageNo='1',gridTotalCnt='24543',ssUserId='SAMPLE_VIEW',strWhere='',strOrderby='',filterCol='SGG_CD_NM',txtFilter='강남구')
 r=requests.post(url,data=q,headers=hdr,timeout=165);print('register',r.status_code,len(r.content),r.headers.get('Content-Type'))
 rows=list(csv.DictReader(io.StringIO(r.content.decode('cp949',errors='replace'))))
 assert len(rows)>20000
 return rows

from concurrent.futures import ThreadPoolExecutor
def publicSource():
 import collections
 from pyproj import Transformer
 T=Transformer.from_crs(4326,5186,always_xy=True)
 points=[(127.063203,37.508827),(127.048174,37.504257),(127.036430,37.500658)]
 targets=['삼성','선릉','역삼']
 p=list(T.itransform(points))
 axis2=ogr.Geometry(ogr.wkbLineString)
 for x,y in p:axis2.AddPoint_2D(x,y)
 def inside(x,y):
  x,y=float(x),float(y)
  if 126<x<128 and 36<y<38: x,y=T.transform(x,y)
  if not (202900<x<205900 and 544270<y<545800):return False
  pt=ogr.Geometry(ogr.wkbPoint);pt.AddPoint_2D(x,y)
  return axis2.Distance(pt)<=300
 import requests, csv,io,zipfile
 host='https://www.data.go.kr'
 s=requests.Session()
 s.headers.update({'Referer':host+'/data/15083033/fileData.do','Origin':host})
 args=dict(publicDataPk='15083033',publicDataDetailPk='uddi:86f46f63-829a-46c1-abdd-d8e66846b6da',atchFileId='',fileDetailSn='1',publicDataTyCode='PR0051',url='/tcs/dss/selectFileDataDownload.do')
 r=s.post(host+args['url'],data=args,timeout=17)
 d=r.json()
 print('ok',d.get('status'),[k for k in d if 'file' in k.lower() or 'atch' in k.lower()])
 
 if not d['status']:raise SystemExit
 params={k:d[k] for k in ['atchFileId','fileDetailSn']}
 check=s.post(host+'/cmm/cmm/check-limit.json',data=params,timeout=18)
 check.raise_for_status()
 if check.json().get('needCaptcha') is not False:print('download user check required');raise SystemExit
 di=d['dataSetFileDetailInfo'];params['dataNm']=di['publicDataSj'] if di['publicDataTyDetailCode']=='DATY05' else di['dataNm']
 with s.get(host+'/cmm/cmm/fileDownload.do',params=params,stream=True,timeout=65) as resp:
  print('file',resp.status_code,resp.headers.get('Content-Type'),resp.headers.get('Content-Length'))
  if resp.status_code!=200 or 'text/html' in resp.headers.get('Content-Type',''):raise SystemExit
  data=io.BytesIO(resp.content)
 with zipfile.ZipFile(data) as z:
  files=[]
  for entry in z.infolist():
   try:name=entry.filename.encode('cp437').decode('cp949')
   except:name=entry.filename
   if '서울' in name and name.lower().endswith('.csv'):files.append((name,entry))
  print('Seoul file',[(n,e.compress_size) for n,e in files])
  if not files: print('no Seoul file',z.namelist()[:3]);raise SystemExit
  with z.open(files[0][1]) as f:
   row1=f.readline()
   try:enc='utf-8-sig';keys=next(csv.reader([row1.decode(enc)]))
   except:enc='cp949';keys=next(csv.reader([row1.decode(enc)]))
   print('headers',keys)
   points=collections.defaultdict(set);geo=collections.defaultdict(set);facilities=collections.Counter()
   for r in csv.DictReader(io.TextIOWrapper(f,encoding=enc,errors='replace',newline=''),fieldnames=keys):
    try:
     if r.get('시군구명')!='강남구' or not inside(r['경도'],r['위도']):continue
     addrkey=(r['도로명'].split()[-1],int(r['건물본번지']),int(r['건물부번지'] or 0))
     points[addrkey].add((r['경도'],r['위도']))
     geo[addrkey].add(r['건물관리번호'])
     facilities[r['상권업종대분류명']]+=1
    except (TypeError,ValueError):pass
 
   return {key:v for key,v in points.items() if len(geo[key])==1}
 

def collect(ident):
 p=DATA/(str(ident)+{15067:'.xlsx',23040:'.xlsx',22241:'.zip',22424:'.json',15083033:'.json','Seoul':'.osm.pbf'}.get(ident,'.csv'))
 if p.exists() and p.stat().st_size>3000:print(p,'in cache');return
 if ident=='Seoul':
  r=requests.get('https://download.bbbike.org/osm/bbbike/Seoul/Seoul.osm.pbf',timeout=180)
  r.raise_for_status()
  assert b'OSMHeader' in r.content[:40]
  contents=r.content
 elif ident==15083033:
  contents=json.dumps([[k,sorted(loc)] for k,loc in publicSource().items()],ensure_ascii=False).encode()
 elif ident==22424:
  fields=['새주소도로코드명','새주소주지번','새주소부지번','건축면적','주부속구분코드명','높이','지상층수','주용도코드명']
  contents=json.dumps([{k:e[k] for k in fields} for e in getreg()],ensure_ascii=False).encode()
 else:
  contents=read(ident,*{23040:(1,4,'F'),22534:(1,2,'S'),22449:(1,2,'F'),22906:(4,1,'S'),15546:(7,3,'S'),22241:(2,1,'F'),15067:(60,1,'S')}[ident])
 assert contents and len(contents)>3000, ident
 p.write_bytes(contents)
 print('read',p,round(len(contents)/1e6,3),'MB')
if __name__=='__main__':
 with ThreadPoolExecutor(3) as pool:
  requested=['Seoul',15083033,22424,23040,22241,22534,22449,22906,15546,15067]
  futures=[pool.submit(collect,ident) for ident in requested]
  for n,f in zip(requested,futures):
   try:f.result()
   except (SystemExit, Exception) as e:print('FAIL', n,repr(e))

