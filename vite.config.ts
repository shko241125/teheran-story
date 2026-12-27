import {defineConfig} from 'vite'

export default defineConfig({
 build:{
  target:['es2022','safari16.4'],
  rolldownOptions:{
   output:{
    codeSplitting:{
     groups:[
      {name:'daylight',test:/src[\\/]view[\\/](?:daylight|buildings|light|sunrise)\.ts$/,priority:27},
      {name:'character',test:/src[\\/]view[\\/](?:hair|attention|complexion|dispatch|syllables)\.ts$/,priority:28},
      {name:'performers',test:/src[\\/](?:signal|delivery|daybreak|ui[\\/](?:signal|delivery|invitation|paint|recorder)|view[\\/](?:expression|dialogue|portrait|locomotion|fastwheel)|math)\.ts$/,priority:24},
      {name:'three-core',test:/three[\\/]build[\\/]three\.core\.js/,priority:30},
      {name:'three-webgl',test:/node_modules[\\/]three[\\/]/,priority:10}
     ]
    }
   }
  }
 }
})
