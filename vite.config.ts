import {defineConfig} from 'vite'

export default defineConfig({
 build:{
  target:['es2022','safari16.4'],
  rolldownOptions:{
   output:{
    codeSplitting:{
     groups:[
      {name:'three-core',test:/three[\\/]build[\\/]three\.core\.js/,priority:30},
      {name:'three-webgl',test:/node_modules[\\/]three[\\/]/,priority:10}
     ]
    }
   }
  }
 }
})
