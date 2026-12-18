// Give the HTML, translated UI and worker one consistent set of asset URLs.
// Only the disposable Pages artifact is rewritten. Local and offline builds
// keep their original import paths.
import {readdirSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'

const src=new URL('../dist/',import.meta.url)
const out=new URL('../build/pages/',import.meta.url)
const files=new Map()
const hash=createHash('sha256')
for(const name of readdirSync(src).sort()){
  const bytes=readFileSync(new URL(name,src))
  files.set(name,bytes)
  hash.update(name).update(bytes)
}
const version=hash.digest('hex').slice(0,16)
mkdirSync(out,{recursive:true})
for(const [name,bytes] of files){
  // All local references are quoted filenames or relative module paths.
  // Exclude external documentation links, inline data and fragment targets.
  const output=/\.(html|js)$/.test(name)
    ?bytes.toString().replace(/(["'])(\.\/)?([\w.-]+\.(?:js|css|svg|webp))\1/g,
      (literal,quote,dir,asset)=>files.has(asset)?quote+(dir||'')+asset+'?v='+version+quote:literal)
    :bytes
  writeFileSync(new URL(name,out),output)
}
console.log('PalmPulse Pages build',version)
