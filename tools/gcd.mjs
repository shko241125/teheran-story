// The public repo contains the integration, never an OpenGame asset pack.
// https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md
import http from 'node:http'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises'
import {strict as assert} from 'node:assert'

http.setGlobalProxyFromEnv?.()
const host='https://characters.opengame.io'
const protocol='2025-06-18'
const id='marek-jankowski'
const digest='1134e7c4ac7d82e520c7218ab15c05fa7384012f080effcc75ad45ec3e9ce0a8'
const clips=['breathing_idle','waving','thumbs_up']
const output='public/models/mission/ss05.glb'


async function call(name,args){
 assert.ok(['list_types','search_characters','get_character','list_animations','get_animation'].includes(name))
 let seq=0,session
 async function rpc(method,params,notify=false){
  const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'}
  if(seq)headers['MCP-Protocol-Version']=protocol
  if(session)headers['Mcp-Session-Id']=session
  const res=await fetch(host+'/mcp',{method:'POST',headers,signal:AbortSignal.timeout(30000),
   body:JSON.stringify({jsonrpc:'2.0',id:notify?undefined:++seq,method,params})})
  if(!res.ok)throw Error('MCP '+method+' HTTP '+res.status)
  session=res.headers.get('mcp-session-id')??session
  if(notify){await res.body?.cancel();return}
  const msg=await res.json()
  if(msg.error)throw Error(msg.error.message)
  assert.equal(msg.id,seq)
  return msg.result
 }
 const hello=await rpc('initialize',{protocolVersion:protocol,capabilities:{},clientInfo:{name:'teheran-story',version:'1.0.0'}})
 assert.equal(hello.protocolVersion,protocol)
 await rpc('notifications/initialized',undefined,true)
 const result=await rpc('tools/call',{name,arguments:args})
 if(result.isError)throw Error(result.content[0].text)
 return result.structuredContent??JSON.parse(result.content[0].text)
}

async function source(id,digest,animated=false){
 const cache='.cache/'+digest+'.glb'
 let bytes=await readFile(cache).catch(e=>{if(e.code!=='ENOENT')throw e})
 if(!bytes){
  const data=await call('get_character',{id,include_image:false})
  const url=new URL((animated?data.model_with_animations:data.model).glb)
  assert.equal(data.id,id)
  assert.equal(url.origin,host)
  const res=await fetch(url,{signal:AbortSignal.timeout(90000)})
  if(!res.ok)throw Error('OpenGame model HTTP '+res.status)
  bytes=Buffer.from(await res.arrayBuffer())
  assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,'Review the changed upstream preset before updating the pin.')
  await mkdir('.cache',{recursive:true})
  await writeFile(cache,bytes)
 }
 assert.equal(createHash('sha256').update(bytes).digest('hex'),digest)
 return bytes
}

async function guide(bytes){
 const {NodeIO}=await import('@gltf-transform/core')
 const {ALL_EXTENSIONS}=await import('@gltf-transform/extensions')
 const {prune,meshopt,textureCompress,resample}=await import('@gltf-transform/functions')
 const {MeshoptEncoder}=await import('meshoptimizer')
 const {default:sharp}=await import('sharp')
 await MeshoptEncoder.ready
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
 const doc=await io.readBinary(bytes)
 const root=doc.getRoot()
 for(const a of root.listAnimations())if(!clips.includes(a.getName())){
  // Also release the sampler references, otherwise unused tracks keep their binary data.
  for(const channel of a.listChannels())channel.dispose()
  for(const sampler of a.listSamplers())sampler.dispose()
  a.dispose()
 }
 assert.deepEqual(root.listAnimations().map(a=>a.getName()).sort(),[...clips].sort())
 await doc.transform(prune(),resample(),textureCompress({encoder:sharp,resize:[1024,1024],targetFormat:'jpeg',quality:88}),
  meshopt({encoder:MeshoptEncoder,level:'medium'}))
 const baked=await io.writeBinary(doc)
 await mkdir('public/models/mission',{recursive:true})
 await writeFile(output+'.tmp',baked)
 await rename(output+'.tmp',output)
 console.log('Samseong guide',id,bytes.length,'->',baked.length,'bytes',clips)
}

const [name,json='{}']=process.argv.slice(2)
if(name==='cast'){
 const {bakeCast}=await import('./actors/avenue.ts')
 await bakeCast(await source(id,digest,true))
}else if(name==='guide'||name==='game'){
 const motion=await source(id,digest,true)
 await guide(motion)
 if(name==='game'){
  const {bakeStreet}=await import('./gcd-street.mjs')
  await bakeStreet(source,motion)
 }
}
else console.log(JSON.stringify(await call(name??'list_types',JSON.parse(json)),null,2))
