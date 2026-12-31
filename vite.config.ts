import {defineConfig} from 'vite'

export default defineConfig({
 build:{
  target:['es2022','safari16.4'],
  rolldownOptions:{
   input:{index:'index.html',iris:'iris.html',study:'character.html',fleet:'fleet.html'},
   output:{
    codeSplitting:{
     groups:[
      // The stand-alone iris viewer needs the pupil integrator and scalar helpers.
      {name:'optics',test:/src[\\/](?:math|view[\\/](?:eye-field|photometry))\.ts$/,priority:40},
      {name:'daylight',test:/src[\\/]view[\\/](?:daylight|buildings|light|sunrise)\.ts$/,priority:27},
      {name:'character',test:/src[\\/]view[\\/](?:hair|attention|complexion|dispatch|syllables)\.ts$/,priority:28},
      {name:'performers',test:/src[\\/](?:signal|delivery|daybreak|ui[\\/](?:signal|delivery|invitation|paint|recorder)|view[\\/](?:expression|dialogue|portrait|locomotion|fastwheel))\.ts$/,priority:24},
      {name:'three-core',test:/three[\\/]build[\\/]three\.core\.js/,priority:30},
      {name:'three-webgl',test:/node_modules[\\/]three[\\/]/,priority:10}
     ]
    }
   }
  }
 }
})
