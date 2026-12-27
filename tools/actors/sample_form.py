"""Extract section dimensions in mm from CC0 MakeHuman hm08 and MediaPipe.
Run with the local reference directory described in docs/FORM.md.
The generated file contains measurements only, never source geometry.
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('reference_directory',type=Path)
parser.add_argument('--check',action='store_true',help='compare hashes and measurements without writing')
args=parser.parse_args()
root=args.reference_directory
output=Path(__file__).with_name('form.json')
sources={}
def lines(name):
    data=(root/name).read_bytes()
    sources[name]=hashlib.sha256(data).hexdigest()
    return data.decode().splitlines()

def points(lines):
    return np.array([[float(n) for n in l.split()[1:4]] for l in lines if l.startswith('v ')])

source=lines('base.obj')
body=points(source)
for file,strength in [('asian-female-young',1),
                      ('universal-female-young-averagemuscle-averageweight',.32),
                      ('universal-female-young-averagemuscle-minweight',.47),
                      ('universal-female-young-maxmuscle-averageweight',.21)]:
    for line in lines(file+'.target'):
        if line.strip() and not line.startswith('#'):
            i,x,y,z=line.split()
            body[int(i)]+=strength*np.array([float(x),float(y),float(z)])

# Exclude proxy clothes, teeth, bones and other helper groups.
edges=set()
group=''
for line in source:
    if line.startswith('g '):group=line.strip()[2:]
    if group=='body' and line.startswith('f '):
        ring=[int(k.split('/')[0])-1 for k in line.split()[1:]]
        edges.update(tuple(sorted(pair)) for pair in zip(ring,ring[1:]+ring[:1]))
ids=np.array(sorted(edges))
heights=body[ids.ravel(),1]
body[:,1]-=np.min(heights)
body*=1710/np.ptp(heights)
def plane(h):
    a,b=body[ids[:,0]],body[ids[:,1]]
    hit=(a[:,1]<h)!=(b[:,1]<h)
    a,b=a[hit],b[hit]
    return a+(b-a)*((h-a[:,1])/(b[:,1]-a[:,1]))[:,None]
def section(z):
    p=plane(z)
    # Positive half only. Separate the A-pose arms from the ribcage.
    p=p[(p[:,0]>=-.01)&(p[:,0]<(166 if 1140<=z<=1270 else 217))]
    x=p[:,0]
    return [z,round(float(x.min()),2),round(float(x.max()),2),round(float(np.ptp(p[:,2])),2)]

def jaw(z):
    p=plane(z)
    p=p[(p[:,0]>=0)&(p[:,2]>40)]
    return [z,round(float(p[:,0].max()),2)]
face=points(lines('canonical_face_model.obj'))
def width(a,b):
    return round(float(np.linalg.norm(face[a]-face[b])*10),2)
result=dict(section=[section(z) for z in [185,240,280,320,360,400,440,480,500,540,600,650,700,
                                          735,770,790,815,840,865,890,925,950,980,1010,1040,1070,
                                          1100,1130,1160,1190,1220,1250,1270,1410,1450]],
            jaw=[jaw(z) for z in range(1490,1551,5)],
            landmarks=dict(eye=width(33,133),cheek=width(234,454),chin=width(136,365),
                           jaw=width(172,397),nose=width(129,358),mouth=width(61,291)),
            sha256=sources)
if args.check:
    if json.loads(output.read_text())!=result:
        raise SystemExit('Source hashes or measured sections differ from form.json')
    print('Verified',len(sources),'sources,',len(result['section']),'body sections,',
          len(result['jaw']),'jaw sections and',len(result['landmarks']),'facial distances')
else:
    output.write_text(json.dumps(result,indent=2)+'\n')
