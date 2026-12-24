/** Export the same fitted webbing that is rendered in WebGL into the
 * Blender gallery's coordinate frame, relative to the seat bone. */
import {Seatbelt} from '../../src/view/restraint'
import {CARS} from '../../src/drive'
import * as T from 'three'
import {writeFile} from 'node:fs/promises'
const out:Record<string,unknown>={}
const belt=new Seatbelt()
for(const [i,c] of CARS.entries()){
 belt.buckle(new T.Group(),i,true)
 const m=belt.geometry,p=m.getAttribute('position'),t=m.getAttribute('color'),indices=m.getIndex()!
 const points=[],faces=[]
 for(let j=0;j<p.count;j++)points.push([p.getX(j),-p.getZ(j),p.getY(j)])
 for(let j=0;j<indices.count;j+=3){
  const a=indices.getX(j)
  faces.push([a,indices.getX(j+1),indices.getX(j+2),[t.getX(a),t.getY(a),t.getZ(a)]])
 }
 out[c.id]={points,faces}
}
await writeFile(process.argv[2]||'art/vehicles/seatbelt.json',JSON.stringify(out))
