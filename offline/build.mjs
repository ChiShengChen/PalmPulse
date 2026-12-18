// A small static packer for this app's named, acyclic ES modules.
// Fail on syntax we don't support instead of shipping a partially linked file.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'

const src=fileURLToPath(new URL('../dist/',import.meta.url))
const file=(name,enc='utf8')=>readFileSync(resolve(src,name),enc)
const asset=(name,mime)=>'data:'+mime+';base64,'+file(name,'base64')
const out=resolve(process.argv[2]||'build/PalmPulse-Offline.html')
const visited=new Set(),active=new Set(),parts=[]
const workerCodes=new Map()
function visit(name){
  if(visited.has(name))return
  if(active.has(name))throw Error('Circular import of '+name)
  active.add(name)
  let code=file(name).replace(/\r\n/g,'\n')
  code=code.replace(/^import\s*\{([\w,$ ]+)\}\s*from ['"]\.\/([\w.-]+\.js)['"]\s*$/gm,(_,bindings,child)=>{
    visit(child)
    return 'const {'+bindings+'}=modules['+JSON.stringify(child)+']\n'
  })
  const names=[]
  code=code.replace(/^export ((?:async )?(?:class|function|const)\s+)([\w$]+)/gm,(_,prefix,key)=>{
    names.push(key)
    return prefix+key
  })
  if(/^\s*(?:export|import)\b/m.test(code)||/\bimport\s*\(/.test(code))throw Error('Unsupported import or export in '+name)
  if(name==='lab-ui.js'||name==='foundation-ui.js'){
    const entry=name==='lab-ui.js'?'analysis-worker.js':'foundation-worker.js'
    const workerCode=workerCodes.get(entry)
    const token="new Worker('./"+entry+"',{type:'module'})"
    if(!code.includes(token))throw Error('Missing worker entry')
    code=code.replace(token,()=>"(()=>{const u=URL.createObjectURL(new Blob(["+JSON.stringify(workerCode)+"],{type:'text/javascript'}));try{return new Worker(u)}finally{URL.revokeObjectURL(u)}})()")
  }
  if(name==='app.js'){
    if(!code.includes("palm.src='palm.webp'"))throw Error('Missing sample image')
    code=code.replace("palm.src='palm.webp'","palm.src='"+asset('palm.webp','image/webp')+"'")
  }
  parts.push('modules['+JSON.stringify(name)+']=(()=>{\n'+code+'\nreturn {'+names.join(',')+'}\n})()')
  active.delete(name);visited.add(name)
}
for(const entry of ['analysis-worker.js','foundation-worker.js']){
  visit(entry)
  const workerCode='(()=>{\n"use strict"\nconst modules=Object.create(null)\n'+parts.join('\n')+'\n})()'
  new Script(workerCode)
  workerCodes.set(entry,workerCode)
  visited.clear();parts.length=0
}
visit('app.js')
const js='(()=>{\n"use strict"\nconst modules=Object.create(null)\n'+parts.join('\n')+'\n})()'
new Script(js)
if(/<\/script/i.test(js))throw Error('Inline script delimiter')
const digest=createHash('sha256').update(js).digest('base64')
const policy="default-src 'none'; connect-src 'none'; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'; img-src blob: data:; media-src blob: data:; style-src 'unsafe-inline'; script-src 'sha256-"+digest+"'"
let html=file('index.html').replace(/\r\n/g,'\n')
  .replace('<meta charset="utf-8">','<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="'+policy+'">')
  .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]+>/g,'')
  .replace(/<script src="install.js" defer><\/script>/g,'')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)">/g,(_,name)=>'<style>\n'+file(name)+'\n</style>')
  .replaceAll('mark.svg',asset('mark.svg','image/svg+xml'))
  .replace('<script type="module" src="app.js"></script>','')
  .replace(/<a href="https?:[^"]+"[^>]*>([^<]*)<\/a>/g,'$1')
  .replace('本機處理</span>','離線單機版</span>')
  .replace('<body>','<body>\n  <noscript>請將此檔案下載到裝置，在支援 JavaScript 的瀏覽器中開啟。<br>Download this file and open it in a browser with JavaScript enabled.</noscript>')
  .replace('</body>',()=>'<script>'+js+'</script>\n</body>')
if(/(?:src|href)="(?!data:)|@import\s|url\(\s*["']?https?:|<script[^>]+src=/i.test(html))throw Error('Unbundled asset')
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,html)
console.log('Standalone HTML · '+visited.size+' modules · '+Buffer.byteLength(html)+' bytes · '+out)
