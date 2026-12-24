"""Local geometric audit of the raw Blender GLBs. Requires NumPy."""
from pathlib import Path
import sys
import hashlib
import json
import struct
import numpy as np

ART = Path(sys.argv[1] if len(sys.argv)>1 else 'art/vehicles').resolve()
PACKED = Path(sys.argv[2] if len(sys.argv)>2 else 'public/models').resolve()
RIGS = json.loads((ART / 'vehicle-rigs.json').read_text())

def inspect(path):
    payload = path.read_bytes()
    magic, version, size, json_length = struct.unpack_from('<4sIII', payload, 0)
    assert magic == b'glTF' and version == 2 and size == len(payload)
    g = json.loads(payload[20:20+json_length])
    block = payload[28+json_length:]
    def read_accessor(i):
        a = g['accessors'][i]
        v = g['bufferViews'][a['bufferView']]
        dtype = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        components = {'VEC2':2, 'VEC3':3, 'VEC4':4, 'SCALAR':1}[a['type']]
        offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        assert 'byteStride' not in v or v['byteStride'] == np.dtype(dtype).itemsize * components
        return np.frombuffer(block, dtype=dtype, offset=offset, count=a['count']*components).reshape((-1,components))
    parents = {c:i for i,n in enumerate(g['nodes']) for c in n.get('children', [])}
    def origin(i):
        n = g['nodes'][i]
        assert 'matrix' not in n and 'rotation' not in n and 'scale' not in n
        pos = np.array(n.get('translation', [0,0,0]), dtype=np.float64)
        if i in parents: pos += origin(parents[i])
        return pos
    low = path.stem.endswith('-low')
    model = path.stem.split('-')[0]
    spec = RIGS['vehicles'][model]
    report = spec['low' if low else 'high']
    triangles = duplicates = degenerate = reversed_count = bad_normals = 0
    all_positions = []
    main_width = 0
    seen = set()
    for i,node in enumerate(g['nodes']):
        if 'mesh' not in node: continue
        for prim in g['meshes'][node['mesh']]['primitives']:
            assert prim.get('mode', 4) == 4
            p = read_accessor(prim['attributes']['POSITION']) + origin(i)
            n = read_accessor(prim['attributes']['NORMAL'])
            idx = read_accessor(prim['indices']).ravel().reshape((-1,3))
            assert np.isfinite(p).all() and np.isfinite(n).all()
            triangles += len(idx)
            all_positions.append(p)
            if node['name'] == 'Body' and not low:
                main_width = max(main_width, abs(p[:,0]).max()*2)
            a,b,c = (p[idx[:,j]] for j in range(3))
            normal = np.cross(b-a,c-a)
            area = np.linalg.norm(normal,axis=1)
            avg = n[idx[:,0]] + n[idx[:,1]] + n[idx[:,2]]
            reversed_count += int(np.sum(np.sum(normal*avg,axis=1)/(area+1e-12)<-.05))
            degenerate += int(np.sum(area < 1e-10))
            bad_normals += int(np.sum(np.abs(np.linalg.norm(n,axis=1)-1) > .001))
            # Identify overlapping duplicate triangles even across materials.
            xyz = [tuple(v) for v in np.rint(p*1e6).astype(np.int32)]
            for v0,v1,v2 in idx:
                key = tuple(sorted((xyz[v0],xyz[v1],xyz[v2])))
                if key in seen: duplicates += 1
                seen.add(key)
    cloud = np.concatenate(all_positions)
    size = np.ptp(cloud,axis=0)
    assert triangles == report['triangles']
    assert not (duplicates or degenerate or reversed_count or bad_normals)
    length,width,height = spec['dimensionsLWH']
    assert abs(size[2]-length) < .001 and abs(size[1]-height) < .002
    assert abs(cloud[:,1].min()) < .00001
    if not low: assert abs(main_width-width) < .00001
    web = (PACKED / path.name).read_bytes()
    return dict(model=path.stem, triangles=triangles, widthExcludingMirrors=None if low else round(float(main_width),6),
                lengthWidthWithMirrorsHeight=[round(float(x),6) for x in size[[2,0,1]]],
                duplicatedTriangles=duplicates, collapsedTriangles=degenerate, reversedNormals=reversed_count,
                nonUnitNormals=bad_normals, releaseSHA256=hashlib.sha256(web).hexdigest())
if __name__=='__main__':
    results = [inspect(ART / (name+suffix+'.glb')) for name in sorted(RIGS['vehicles']) for suffix in ('','-low')]
    assert len(results)==6
    print(json.dumps(results,indent=2))
