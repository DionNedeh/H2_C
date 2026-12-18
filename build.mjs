import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const { outputFiles:[bundle] } = await build({
  entryPoints:['src/main.js'], target:['es2020'], format:'iife',
  define:{__QA__:process.argv.includes('--qa')?'true':'false'},
  bundle:true,write:false,minify:true,loader:{'.png':'dataurl'},legalComments:'none'
})
const journal=await readFile('src/journal.css','utf8')
const cover=await readFile('assets/nyx-and-luna-title.png','base64')
const luna=await readFile('src/luna.css','utf8')
const wayfinding=await readFile('src/wayfinding.css','utf8')
const template=(await readFile('src/page.html','utf8')).replace('/*journal*/',()=>journal+luna+wayfinding+
  '\n#loading,.lunaIcon,#records .stamp.lunaIcon{background-image:url("data:image/png;base64,'+cover+'")}')
const license=await readFile('node_modules/three/LICENSE','utf8')
const page=template.replace('<!--game-->',()=> '<!-- Three.js\n'+license+'-->\n<script>'+bundle.text+'</script>')
const dir=process.argv.includes('--qa')?'.qa':'docs'
await mkdir(dir,{recursive:true})
await writeFile(dir+'/index.html',page)
console.log(dir+'/index.html',Buffer.byteLength(page),'bytes')
