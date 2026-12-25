#!/usr/bin/python3
"""City-scale light fields from metre-space building roof and terrain data.

R = diffuse ambient access, G = upper boundary of the building shadow
volume in world space, B = ground elevation. Positive z points down the
raster. No third-party photography or commercial map tiles are used.
"""
from pathlib import Path
import json,os,math,sys
import numpy as np
from scipy.ndimage import distance_transform_edt,map_coordinates,gaussian_filter
from osgeo import gdal,ogr
gdal.UseExceptions()
ROOT=Path(__file__).resolve().parents[1]
src=json.loads((ROOT/'public/city/world.json').read_text())
W,H=4096,1280
x0,z0=-1600.,-550.
scale=3520/W
raster=gdal.GetDriverByName('MEM').Create('',W,H,1,gdal.GDT_Float32)
raster.SetGeoTransform([x0,scale,0,z0,0,scale])
vector=ogr.GetDriverByName('Memory').CreateDataSource('blocks')
layer=vector.CreateLayer('height',None,ogr.wkbPolygon)
layer.CreateField(ogr.FieldDefn('height',ogr.OFTReal))
for obj in src['buildings']:
 ring=ogr.Geometry(ogr.wkbLinearRing)
 for a,b in obj['xy']:ring.AddPoint_2D(a,b)
 ring.CloseRings();shape=ogr.Geometry(ogr.wkbPolygon);shape.AddGeometry(ring)
 feature=ogr.Feature(layer.GetLayerDefn());feature.SetField('height',obj['h'])
 feature.SetGeometry(shape);layer.CreateFeature(feature);feature=None
gdal.RasterizeLayer(raster,[1],layer,options=['ATTRIBUTE=height'])
h=raster.GetRasterBand(1).ReadAsArray()
t=src['terrain']
zz,xx=np.mgrid[:H,:W].astype('f')
xx=x0+(xx+.5)*scale;zz=z0+(zz+.5)*scale
terrain=map_coordinates(np.array(t['height'],dtype='f'),[(zz-t['z'])/t['step'],(xx-t['x'])/t['step']],order=1,mode='nearest')
del xx,zz
# Ambient light access. The diffuse term has a contact component and
# a broad sky occlusion estimate at three different urban scales.
distance=distance_transform_edt(h==0).astype('f')*scale
sky=np.ones_like(terrain)
for sigma in (5,16,42):
 walls=np.minimum(1,h/(sigma*1.3))
 sky-=gaussian_filter(walls,sigma/scale)*.225
ao=np.clip(sky*(1-.38*np.exp(-distance/2.2)-.103*np.exp(-distance/11.0)),.28,1)
# A directional horizon sweep. Eastward advance is exactly one texel
# per two rows. Shadow height permits actors to move in and out of shade.
roof=np.where(h>1,terrain+h,-12.)
horizon=roof.copy()
dawn='--dawn' in sys.argv
if dawn:
 # Summer morning, 06:17 KST, 37.50 N 127.05 E. A declination of
 # 23.45 degrees and a -94.02 degree hour angle give an elevation of
 # 11.03 degrees, approximately parallel to the axis of the avenue.
 # Rotate from east/north into the local survey frame, then trace the
 # envelope back from the east, including the small northward drift.
 lat,dec,angle=map(math.radians,[37.50,23.45,-94.02])
 E=-math.cos(dec)*math.sin(angle)
 N=math.cos(lat)*math.sin(dec)-math.sin(lat)*math.cos(dec)*math.cos(angle)
 Y=math.sin(lat)*math.sin(dec)+math.cos(lat)*math.cos(dec)*math.cos(angle)
 X=.93367*E+.35813*N
 Z=.35813*E-.93367*N
 print('Dawn XYZ',X,Y,Z)
 for u in range(W-2,-1,-1):
  slip=round((u+1)*Z/X)-round(u*Z/X)
  a,b=max(0,-slip),H-max(0,slip)
  horizon[a:b,u]=np.maximum(roof[a:b,u],horizon[a+slip:b+slip,u+1]-scale*(Y/X))
else:
 for v in range(H-2,-1,-1):
  u=v%2
  n=W-u
  horizon[v,:n]=np.maximum(roof[v,:n],horizon[v+1,u:]-scale*1.675)
# Avoid high-frequency steps when viewed at shallow grazing angles.
shadow=(horizon>terrain)&(h==0)
print('shadow area',np.round(shadow.sum()/np.sum(h==0),3),'ground range',round(float(terrain.min()),1),round(float(terrain.max()),1))
for a,b in [(1280,1580),(590,1250),(-230,500),(-1240,-240)]:
 print('westbound',a,b,round(float(shadow[int((-11-z0)/scale),int((a-x0)/scale):int((b-x0)/scale)].mean()),3))
# Bake the two fields as a compressed parameter texture. The scene uses
# a separate live map for trees, street props and skinned geometry.
pixels=np.stack((ao*255,horizon+10,(terrain+10)*3.7),axis=2)
packed=np.rint(np.clip(pixels,0,255)).astype(np.uint8)
folder=Path(os.getenv('CITY_DATA','/workspace/data'))
folder.mkdir(exist_ok=True,parents=True)
(folder/('dawn.rgb' if dawn else 'lightfield.rgb')).write_bytes(packed.tobytes())
print('Prepared RGB parameter grid',packed.shape)
