"""Small post-export pass for these animated Blender GLBs.

No compression extension or decoder is required. Retained positions and rotations
use full precision. Vertex weights use a normalized byte vector summing to
exactly 255. The resulting GLB remains compatible with Blender and Three.js.
"""
from pathlib import Path
import struct,json,math

F32=5126
U16=5123
U8=5121

def read_glb(path):
    data=Path(path).read_bytes()
    magic,version,total,n,tag=struct.unpack_from('<4sIII4s',data,0)
    assert magic==b'glTF' and version==2 and tag==b'JSON' and len(data)==total
    doc=json.loads(data[20:20+n])
    count,tag=struct.unpack_from('<I4s',data,20+n)
    assert tag==b'BIN\0' and len(data)==28+n+count
    return doc,memoryview(data)[28+n:]

def write_glb(path,g,blob):
    js=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4)
    blob+=b'\0'*(-len(blob)%4)
    Path(path).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(blob),len(js),b'JSON')
        +js+struct.pack('<I4s',len(blob),b'BIN\0')+blob)

def optimize(path):
    g,blob=read_glb(path)
    assert len(g['buffers'])==1
    accs=g['accessors']
    views=g['bufferViews']
    def data(a):
        bv=views[a['bufferView']]
        assert not a.get('byteOffset') and 'byteStride' not in bv and 'sparse' not in a
        offset=bv.get('byteOffset',0)
        return blob[offset:offset+bv['byteLength']]
    updates={}
    refs=[]
    def use(obj,key):
        refs.append((obj,key))
    def packed(ia,lo,hi):
        a=accs[ia]
        assert a['componentType']==F32 and not a.get('normalized')
        assert 'min' not in a and 'max' not in a
        b=data(a)
        if lo=='COLOR_0':
            # Linear RGB8 can posterize dark fabrics. Store the colour at 16-bit
            # precision with opaque alpha to satisfy the 4-byte alignment rule.
            assert a['type']=='VEC3'
            out=bytearray()
            for r,g,b in struct.iter_unpack('<3f',b):
                out.extend(struct.pack('<4H',round(r*65535),round(g*65535),round(b*65535),65535))
            a['type']='VEC4'
        elif lo=='TEXCOORD_0':
            # Normalized UVs keep sub-texel precision on the local portrait and
            # hair atlases. Repeating fabric coordinates remain full floats.
            assert a['type']=='VEC2'
            out=bytearray()
            for u,v in struct.iter_unpack('<2f',b):
                if min(u,v)<0 or max(u,v)>1:return
                out.extend(struct.pack('<2H',round(u*65535),round(v*65535)))
        elif lo=='WEIGHTS_0':
            assert a['type']=='VEC4'
            joints=accs[hi]
            assert joints['componentType']==U8
            slots=bytearray(data(joints))
            out=bytearray()
            for iv,w in enumerate(struct.iter_unpack('<4f',b)):
                # Quantize nonzero influences without creating dangling joint IDs.
                v=[round(x*255) for x in w]
                v[max(range(4),key=v.__getitem__)]+=255-sum(v)
                for i,x in enumerate(v):
                    if not x:slots[iv*4+i]=0
                out.extend(v)
            updates[joints['bufferView']]=slots
        else:raise ValueError(lo)
        a['normalized']=True
        a['componentType']=U8 if lo=='WEIGHTS_0' else U16
        updates[a['bufferView']]=out

    # Remove Blender's identity-parent skin warning while preserving all named nodes.
    for scene in g['scenes']:
        roots=scene['nodes']
        for parent in tuple(roots):
            n=g['nodes'][parent]
            if set(n).issubset({'name','children'}) and 'children' in n:
                for j in tuple(n['children']):
                    if 'skin' in g['nodes'][j]:
                        roots.append(j)
                        n['children'].remove(j)

    for skin in g['skins']:use(skin,'inverseBindMatrices')
    for mesh in g['meshes']:
        for p in mesh['primitives']:
            a=p['attributes']
            mat=g['materials'][p['material']]['pbrMetallicRoughness']
            use_uv=g['materials'][p['material']].get('name') in ('Han_Locks','Han_Detail')
            if not use_uv and 'baseColorTexture' not in mat:a.pop('TEXCOORD_0',None)
            for morph in p.get('targets',[]):
                # Blender evaluates split normals on every primitive. Only
                # fingers deform, keep inert target positions for glTF parity.
                if mesh.get('name')=='Han_Isol' and g['materials'][p['material']]['name']!='Han_Detail':
                    base=accs[morph['POSITION']]
                    assert not any(base['min']+base['max'])
                    morph.pop('NORMAL',None)
                for key in morph:use(morph,key)
            for key in a:use(a,key)
            use(p,'indices')
            packed(a['WEIGHTS_0'],'WEIGHTS_0',a['JOINTS_0'])
            packed(a['COLOR_0'],'COLOR_0',0)
            if 'TEXCOORD_0' in a:packed(a['TEXCOORD_0'],'TEXCOORD_0',0)

    # Drop a property only when every clip matches the underlying node pose.
    # Keeping a consistent channel set prevents a stale value after cross-fading.
    defaults={'rotation':(0,0,0,1),'translation':(0,0,0),'scale':(1,1,1)}
    def target(c):
        t=c['target']
        return t['node'],t['path']
    varying=set()
    for ani in g['animations']:
        for c in ani['channels']:
            key=target(c)
            if key in varying:continue
            i,p=key
            orig=g['nodes'][i].get(p,defaults[p])
            a=accs[ani['samplers'][c['sampler']]['output']]
            assert a['componentType']==F32
            for vector in struct.iter_unpack('<%df'%len(orig),data(a)):
                sign=-1 if p=='rotation' and sum(x*y for x,y in zip(vector,orig))<0 else 1
                if any(abs(x-sign*y)>2.5e-6 for x,y in zip(vector,orig)):
                    varying.add(key)
                    break
    # Slower non-locomotion clips have far fewer degrees of change per second.
    # Test a small set of uniform grids instead of creating per-joint timelines.
    # Keep full rate on foot strikes, transitions, and any fast-changing eyelid.
    # The per-channel bound is 0.05 mm or 0.00018 rad. Endpoints are preserved.
    subsets={}
    def thin(original,stride):
        key=original,stride
        if key in subsets:return subsets[key]
        src=accs[original];raw=data(src)
        rowlen=len(raw)//src['count']
        chunk=b''.join(raw[i*rowlen:(i+1)*rowlen] for i in range(0,src['count'],stride))
        view=dict(views[src['bufferView']],byteLength=len(chunk))
        updates[len(views)]=chunk
        copy=dict(src,count=len(chunk)//rowlen,bufferView=len(views))
        views.append(view)
        subsets[key]=len(accs)
        accs.append(copy)
        return subsets[key]
    def simplify(clip,samp,kind):
        if clip not in ('Idle','Repair','Drive','Ride') or samp.get('interpolation')=='STEP':return
        src=accs[samp['output']]
        count=src['count']
        if count<8:return
        rot=kind=='rotation'
        n=4 if rot else 3
        rows=list(struct.iter_unpack('<%df'%n,data(src)))
        limit=(.000089 if rot else .00005)**2
        def passes(stride):
            for i in range(0,count-1,stride):
                a=rows[i];b=rows[i+stride]
                if rot and sum(x*y for x,y in zip(a,b))<.986:return False
                for k in range(1,stride):
                    s=k/stride
                    approx=[x+(y-x)*s for x,y in zip(a,b)]
                    inv=1/math.sqrt(sum(x*x for x in approx)) if rot else 1
                    if sum((x*inv-y)**2 for x,y in zip(approx,rows[i+k]))>limit:return False
            return True
        for stride in (12,10,8,6,5,4,3,2):
            if (count-1)%stride or not passes(stride):continue
            samp['input']=thin(samp['input'],stride)
            samp['output']=thin(samp['output'],stride)
            return
    for ani in g['animations']:
        channels=[];samplers=[]
        for ch in ani['channels']:
            if target(ch) not in varying:continue
            samp=ani['samplers'][ch['sampler']]
            simplify(ani['name'],samp,ch['target']['path'])
            use(samp,'input');use(samp,'output')
            ch['sampler']=len(samplers)
            channels.append(ch);samplers.append(samp)
        ani['channels']=channels
        ani['samplers']=samplers
    # Reindex referenced accessors and buffer views. Binary identity de-duplicates
    # repeated constant keyframes and the timeline shared by individual joints.
    ids=sorted(set(obj[k] for obj,k in refs))
    lookup={old:new for new,old in enumerate(ids)}
    for obj,k in refs:obj[k]=lookup[obj[k]]
    g['accessors']=[accs[i] for i in ids]
    store=bytearray()
    final=[]
    used={}
    for a in g['accessors']+g.get('images',[]):
        idx=a['bufferView'];view=views[idx]
        if idx in updates:chunk=bytes(updates[idx])
        else:chunk=bytes(data(a))
        identity=(view.get('target'),chunk)
        if identity in used:
            a['bufferView']=used[identity]
            continue
        store.extend(b'\0'*(-len(store)%4))
        item=dict(view,byteOffset=len(store),byteLength=len(chunk))
        store.extend(chunk)
        a['bufferView']=used[identity]=len(final)
        final.append(item)
    g['bufferViews']=final
    g['buffers'][0]['byteLength']=len(store)
    write_glb(path,g,store)
    print('Packed',path.name,'size',path.stat().st_size,'tracks per clip',len(varying),flush=True)

