/**
 * Capture six directions of a real game intersection and bake them into a
 * single equirectangular reflection texture. Developer render only.
 */
export function reflectionProbe(qa,x,z,eye=1.34){
 const {district:view,city,game:g,director}=qa,renderer=view.renderer
 const width=renderer.domElement.width,height=renderer.domElement.height
 if(width!==height)throw Error('A square viewport is required')
 g.teleport({x,z,yaw:0})
 g.state.stage=10;g.state.mode='roam';g.marker=null
 director.frame(.3,true)
 const cast=director.cast
 for(const v of [...cast.cars,...cast.spare])if(v)v.root.visible=false
 for(const group of cast.crowd)for(const p of group)p.person.root.visible=false
 const cam=view.camera
 // A small overscan and off-axis pitch avoid a degenerate horizon through
 // the near plane on software-based texture derivatives. The inverse view
 // and projection below keep every cubemap edge aligned.
 cam.fov=90.7;cam.aspect=1;cam.position.set(x,city.height(x,z)+eye,z)
 cam.updateProjectionMatrix()
 const zoom=cam.projectionMatrix.elements[5]
 const gl=renderer.getContext()
 const buffers=[]
 for(const [sx,sy,sz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
  cam.up.set(0,sy?0:1,sy)
  cam.lookAt(x+sx,cam.position.y+sy,z+sz)
  cam.rotateX(-.003)
  view.draw(x,z)
  const pixels=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  buffers.push({pixels,m:cam.matrixWorldInverse.elements.slice()})
 }
 const w=width*4,h=width*2
 const output=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++){
  const latitude=(.5-(y+.5)/h)*Math.PI
  const c=Math.cos(latitude),dy=Math.sin(latitude)
  for(let i=0;i<w;i++){
   const longitude=((i+.5)/w-.5)*Math.PI*2
   const dx=c*Math.cos(longitude),dz=c*Math.sin(longitude)
   const mx=Math.abs(dx),my=Math.abs(dy),mz=Math.abs(dz)
   const id=mx>=my&&mx>=mz?(dx>0?0:1):my>=mz?(dy>0?2:3):(dz>0?4:5)
   const {pixels,m}=buffers[id],f=-zoom/(dx*m[2]+dy*m[6]+dz*m[10])
   const u=Math.min(width-1,Math.max(0,Math.floor((1+f*(dx*m[0]+dy*m[4]+dz*m[8]))*width/2)))
   const v=Math.min(height-1,Math.max(0,Math.floor((1+f*(dx*m[1]+dy*m[5]+dz*m[9]))*height/2)))
   const k=(v*width+u)*4,t=(y*w+i)*4
   for(let b=0;b<4;b++)output[t+b]=pixels[k+b]
  }
 }
 return {output,w,h}
}

/** Run in a disposable developer scene, before adding traffic or HUD.
 * reflectionProbe moves the player. Keep the view square (384x384).
 * 'write' consumes a raw RGBA frame and saves a 1536x768 WebP tile. */
export async function captureWest(qa,write){
 const {cast,goals}=qa.director
 const ensemble=cast.ensemble.visible,markers=goals.group.visible
 cast.ensemble.visible=goals.group.visible=false
 try{
  for(const [name,x,z] of [['seolleung',92,-4],['yeoksam',-1084,5],['center',-587,7]]){
   await write('probe-'+name+'.webp',reflectionProbe(qa,x,z,3.25))
  }
 }finally{
  cast.ensemble.visible=ensemble
  goals.group.visible=markers
 }
}
