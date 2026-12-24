import {story} from './driver'
import {writeFile} from 'node:fs/promises'
const results=[]
for(let kind=0;kind<3;kind++)for(const side of [false,true]){
 const {g,path}=await story(side,kind,false)
 const result={kind,side,ending:g.page,stage:g.state.stage,at:[g.player.x,g.player.z],seconds:g.time,awards:g.state.badges}
 console.log(JSON.stringify(result))
 results.push(result)
 if(g.page!=='ending')process.exitCode=1
 if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/path-'+kind+(side?'-alley':'-highway')+'.json',JSON.stringify(path))
}
if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/results.json',JSON.stringify(results,null,2))
