import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
import encode,{init as initEncoder} from '@jsquash/webp/encode.js'
import decode,{init as initDecoder} from '@jsquash/webp/decode.js'
import {nameStyles} from './policy.mjs'

// Retain the source PNGs (including their provenance) and only transcode
// the embedded copies. Check all four channels, even behind zero alpha.
async function codec(file){
  return WebAssembly.compile(await readFile(new URL(import.meta.resolve('@jsquash/webp/codec/'+file+'.wasm'))))
}
await initEncoder(await codec('enc/webp_enc'))
await initDecoder(await codec('dec/webp_dec'))
async function webp(path){
  const png=PNG.sync.read(await readFile(path))
  const packed=await encode(png,{lossless:1,exact:1,quality:90,method:6})
  const check=await decode(packed)
  if(check.width!==png.width||check.height!==png.height||!png.data.equals(Buffer.from(check.data)))
    throw Error('Lossless texture check failed for '+path)
  return Buffer.from(packed).toString('base64')
}
const textures={name:'textures',setup(plugin){
  plugin.onLoad({filter:/\.png$/},async({path})=>({
    contents:`import {imageURL} from './src/images.js'
      export default imageURL("${await webp(path)}")`,
    resolveDir:process.cwd(),loader:'js'
  }))
}}
const { outputFiles:[bundle] } = await build({
  entryPoints:['src/main.js'], target:['es2020'], format:'iife',
  define:{__QA__:process.argv.includes('--qa')?'true':'false'},
  bundle:true,write:false,minify:true,plugins:[textures],legalComments:'none'
})
if(/<\/script/i.test(bundle.text))throw Error('Unsafe closing script tag in bundle')
const hash=createHash('sha256').update(bundle.contents).digest('base64')
const journal=await readFile('src/journal.css','utf8')
// The title painting came as a WebP and goes into the page byte for byte.
const cover=(await readFile('assets/nyx-and-luna-title.webp')).toString('base64')
const luna=await readFile('src/luna.css','utf8')
const wayfinding=await readFile('src/wayfinding.css','utf8')
const photo=await readFile('src/photo.css','utf8')
const template=nameStyles((await readFile('src/page.html','utf8')).replace('SCRIPT_HASH',hash).replace('/*journal*/',()=>journal+luna+wayfinding+photo+
  '\n#loading,.lunaIcon,#records .stamp.lunaIcon{background-image:url("data:image/webp;base64,'+cover+'")}'))
const license=await readFile('node_modules/three/LICENSE','utf8')
const page=template.replace('<!--game-->',()=> '<!-- Three.js\n'+license+'-->\n<script>'+bundle.text+'</script>')
const dir=process.argv.includes('--qa')?'.qa':'docs'
await mkdir(dir,{recursive:true})
await writeFile(dir+'/index.html',page)
console.log(dir+'/index.html',Buffer.byteLength(page),'bytes')
