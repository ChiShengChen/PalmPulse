// Build the public comparison from *aggregate* counts only. Keep private records local.
import fs from 'node:fs'
import {summarizeTrial} from '../dist/trial-stats.js'
const rows=JSON.parse(fs.readFileSync(process.argv[2]))
const all={}
const subjects=new Set(rows.map(w=>w.subject))
if(rows.length!==288||subjects.size!==16||[...subjects].some(id=>!/^S(0[5-9]|1[0-9]|20)$/.test(id)))throw Error('Locked set only')
if(new Set(rows.map(w=>[w.subject,w.state,w.view,w.start].join('.'))).size!==288)throw Error('Duplicate window')
for(const view of ['all','front','left','right']){
  for(const state of ['all','before','after']){
    const use=rows.filter(w=>(view==='all'||w.view===view)&&(state==='all'||w.state===state))
    const expected=(view==='all'?3:1)*(state==='all'?2:1)*3
    if(![...subjects].every(k=>use.filter(w=>w.subject===k).length===expected))throw Error('Unbalanced strata')
    all[view+'_'+state]=summarizeTrial(use)
  }
}
const data=JSON.stringify(all,(_,v)=>typeof v==='number'?+v.toFixed(7):v)
const doc='// MCD-rPPG (Egorov et al., ACM MM 2025, DOI 10.1145/3746027.3758255), CC BY 4.0. Derived aggregate results. See research/VALIDATION7.md.\nexport const evidence7='+data+'\n'
if(process.argv.includes('--write'))fs.writeFileSync(new URL('../dist/trial-evidence.js',import.meta.url),doc)
else if(doc!==fs.readFileSync(new URL('../dist/trial-evidence.js',import.meta.url),'utf8'))throw Error('Evidence differs')
console.table(all.all_all.all)
console.log('Δ per 100 eligible, 95% cluster intervals')
for(const [k,p] of Object.entries(all.all_all.pairs))console.log(k,p.delta,p.interval,p.common)
