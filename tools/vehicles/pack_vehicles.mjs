/**
 * Offline finish step for Blender's output. Run from the project root:
 * node tools/vehicles/pack_vehicles.mjs /workspace/art/vehicles public/models
 * Only high-detail variants require EXT_meshopt_compression.
 */
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {NodeIO,Logger} from '@gltf-transform/core';
import {ALL_EXTENSIONS, EXTMeshoptCompression} from '@gltf-transform/extensions';
import {prune,reorder,weld,dedup} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';

const raw=path.resolve(process.argv[2]||'art/vehicles');
const output=path.resolve(process.argv[3]||'public/models');
assert.notEqual(raw,output,'Keep the artist exports and release directory separate.');
await mkdir(output,{recursive:true});
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder':MeshoptEncoder, 'meshopt.decoder':MeshoptDecoder
});
const manifest={
  axis:'Right handed glTF. Metres. +X right, +Y up, -Z forward. Ground-centred root.',
  frontDoors:{left:{name:'door_L',openY:-1.082104},right:{name:'door_R',openY:1.082104}},
  wheels:{
    rollAxis:'X',advanceRadiansPerMetre:'-1/radius',front:['wheel_FL','wheel_FR'],
    rear:['wheel_RL','wheel_RR'],turnAxis:'Y',eulerOrder:'YXZ',
    calipers:'Each wheel_XX owns caliper_XX at local [0,0,0]. Set caliper.rotation.x = -wheel.rotation.x after the wheel pose.',
    suspension:'Add the vertical suspension offset to the original local translation.y.'
  },
  seat:'seat_driver marks the pelvis pivot. Seat cushion is 0.095 m below it.',
  steeringWheel:{name:'steering',hipOffset:[0,.34,-.515],radius:.176,topTiltsForwardDegrees:20},
  lettering:{typeface:'Noto Sans CJK KR Bold',license:'SIL Open Font License 1.1',
    source:'https://github.com/notofonts/noto-cjk',format:'Embedded original raster artwork, no font files.'},
  materials:{Paint:'body tint',Trim:'fixed vertex colors',Alloy:'machined metal and wheels',
    Brake:'rear stop circuit',Lamp:'front daytime lights',Window:'tinted glass',
    Obsidian:'gloss black glass and roof',Graphics:'original signage and plate atlas',Rubber:'tyres',Weave:'seats, safety belts and piping'},
  vehicles:{}
};
const round=a=>a.map(x=>Math.round(x*1e6)/1e6||0);
for(const model of ['hatch','sport','van']){
  for(const low of [false,true]){
    const id=model+(low?'-low':'');
    const fname=id+'.glb';
    const report=JSON.parse(await readFile(path.join(raw,id+'.json'),'utf8'));
    const spec=report.spec;
    const doc=await io.read(path.join(raw,fname));
    doc.setLogger(new Logger(Logger.Verbosity.WARN));
    const root=doc.getRoot(), nodes=Object.fromEntries(root.listNodes().map(n=>[n.getName(),n]));
    if(!low){
      // Rear wheels use the same local mesh as the corresponding front
      // wheel. Distinct transforms remain available to the suspension rig.
      for(const side of ['L','R']){
        const front=nodes['wheel_F'+side],rear=nodes['wheel_R'+side];
        const fp=front.getMesh().listPrimitives(),rp=rear.getMesh().listPrimitives();
        assert.deepEqual(fp.map(p=>p.getIndices().getCount()),rp.map(p=>p.getIndices().getCount()));
        rear.setMesh(front.getMesh());
      }
    }
    const seen=new Set();
    for(const m of root.listMeshes()){
      for(const p of m.listPrimitives()){
        const mat=p.getMaterial().getName();
        if(mat!=='Graphics')p.setAttribute('TEXCOORD_0',null);
        const tint=p.getAttribute('COLOR_0');
        if(tint){
          if(!low && !['Trim','Rubber','Alloy','Weave'].includes(mat)){
            p.setAttribute('COLOR_0',null);
          }else if(!seen.has(tint)){
            // glTF color channels are linear. Preserve dark paint accents.
            const arr=tint.getArray();
            tint.setArray(Uint16Array.from(arr,x=>Math.round(Math.max(0,Math.min(1,x))*65535)));
            tint.setNormalized(true);
            seen.add(tint);
          }
        }
      }
    }
    await doc.transform(prune({keepAttributes:true,keepLeaves:true}),weld({overwrite:true}),
      reorder({encoder:MeshoptEncoder,target:'size',cleanup:false}),dedup({keepUniqueNames:true}),
      prune({keepAttributes:true,keepLeaves:true}));
    if(!low){
      // Preserve metre coordinates, avoid adding compensating node transforms.
      doc.createExtension(EXTMeshoptCompression).setRequired(true)
        .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
    }
    const bytes=await io.writeBinary(doc);
    // Reopen the exact distributed payload with meshopt enabled.
    const decoded=await io.readBinary(bytes);
    const r=decoded.getRoot(), names=r.listNodes().map(n=>n.getName());
    const actualNodes=Object.fromEntries(r.listNodes().map(n=>[n.getName(),round(n.getTranslation())]));
    const active=r.listMaterials().map(m=>m.getName());
    assert.ok(active.includes('Paint')&&active.includes('Trim'));
    if(low){
      assert.deepEqual(names,['Body']);
      assert.equal(active.length,2);
    }else{
      for(const label of ['Body','door_L','door_R','wheel_FL','wheel_FR','wheel_RL','wheel_RR','seat_driver','steering','mirror_surface','wing_L','wing_R']){
        assert.ok(actualNodes[label],id+' '+label);
        assert.deepEqual(actualNodes[label],round(report.pivots[label]??spec.seat));
      }
      for(const corner of ['FL','FR','RL','RR']){
        const wheel=r.listNodes().find(n=>n.getName()==='wheel_'+corner);
        assert.deepEqual(wheel.listChildren().map(n=>n.getName()),['caliper_'+corner]);
        assert.deepEqual(actualNodes['caliper_'+corner],[0,0,0]);
      }
      for(const mat of ['Brake','Lamp','Graphics','Window','Weave'])assert.ok(active.includes(mat),id+' '+mat);
      assert.deepEqual(r.listExtensionsRequired().map(x=>x.extensionName),['EXT_meshopt_compression']);
    }
    let tris=0,draws=0,bodyHalfWidth=0;
    const bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
    for(const node of r.listNodes()){
      assert.deepEqual(node.getScale(),[1,1,1]);
      assert.deepEqual(node.getRotation(),[0,0,0,1]);
      for(const p of node.getMesh()?.listPrimitives()||[]){
        const pos=p.getAttribute('POSITION').getArray(),n=p.getAttribute('NORMAL').getArray();
        if(p.getMaterial().getName()==='Weave'){
          const colors=p.getAttribute('COLOR_0');
          assert.ok(colors&&colors.getCount()===pos.length/3,id+' cloth colours');
          const array=colors.getArray();
          assert.ok(array.some(v=>v!==array[0]),id+' upholstery variation');
        }
        const t=node.getWorldTranslation();draws++;tris+=p.getIndices().getCount()/3;
        for(let i=0;i<pos.length;i++){
          assert.ok(Number.isFinite(pos[i])&&Number.isFinite(n[i]));
          const j=i%3,x=pos[i]+t[j];
          bounds[0][j]=Math.min(x,bounds[0][j]);bounds[1][j]=Math.max(x,bounds[1][j]);
          if(j===0 && node.getName()==='Body' && !low)bodyHalfWidth=Math.max(bodyHalfWidth,Math.abs(x));
        }
      }
    }
    assert.ok(tris>0 && tris<(low?4000:90000),id+' triangle budget');
    assert.ok(Math.abs(bounds[0][1])<.001,id+' tyre contact');
    assert.ok(Math.abs(bounds[1][1]-spec.dim[2])<.004,id+' height');
    assert.ok(Math.abs(bounds[1][2]-bounds[0][2]-spec.dim[0])<.006,id+' length');
    if(!low){
      assert.ok(Math.abs(bodyHalfWidth*2-spec.dim[1])<.001,id+' body width');
      assert.ok(Math.abs(actualNodes.wheel_RL[2]-actualNodes.wheel_FL[2]-spec.wheelbase)<1e-5,id+' wheelbase');
    }
    const result={url:'/models/'+fname,triangles:tris,draws,bytes:bytes.length,gzipBytes:gzipSync(bytes,{level:9}).length,
      textures:r.listTextures().map(t=>t.getSize()),
      gltfBoundsWithMirrors:bounds.map(round),nodes:actualNodes,
      children:Object.fromEntries(r.listNodes().filter(n=>n.listChildren().length).map(n=>[n.getName(),n.listChildren().map(c=>c.getName())])),
      extensionsRequired:r.listExtensionsRequired().map(e=>e.extensionName),
      materials:active};
    assert.ok(result.bytes<(low?150000:3000000));
    if(!low)manifest.vehicles[model]={name:spec.model,dimensionsLWH:spec.dim,wheelbase:spec.wheelbase,
      radius:spec.r,paintSRGB:'#'+spec.paint,high:result};
    else manifest.vehicles[model].low=result;
    const tmp=path.join(output,'.'+fname+'.staging');
    await writeFile(tmp,bytes);await rename(tmp,path.join(output,fname));
    console.log(id,tris+' triangles',draws+' draws',result.bytes+' bytes',result.gzipBytes+' gzip');
  }
}
await writeFile(path.join(raw,'vehicle-rigs.json'),JSON.stringify(manifest,null,2)+'\n');
