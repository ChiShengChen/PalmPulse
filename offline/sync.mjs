// The same phase, validation and lag implementation as the web app.
import {translate} from '../dist/i18n.js'
import {createReadStream,mkdirSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import {region} from '../dist/sites.js'
import {syncStudy,syncRanges,syncCSV,checkBoxes} from '../dist/sync.js'
const [,,input,dir,meta,lang='zh-Hant']=process.argv
const tr=value=>translate(value,lang)
const display=(key,v)=>tr(v)
const info=JSON.parse(meta)
let targets,groups
for await(const line of createInterface({input:createReadStream(input)})){
  const row=JSON.parse(line)
  if(!groups){
    targets=row.targets.map(t=>region(t.site,t.roi))
    checkBoxes(targets,row.width,row.height)
    groups=targets.map(()=>[])
    continue
  }
  if(row.length!==groups.length)throw Error('Missing regions')
  for(const [i,f] of row.entries()){
    f.bg??=NaN;f.bgLight??=NaN;f.target=targets[i]
    groups[i].push(f)
  }
}
const study=syncStudy(groups,'OpenCV',info.timestamp_fallback)
const write=(name,s)=>writeFileSync(join(dir,name),s)
const output=syncCSV(study,'pairs',tr)
const ranges=syncRanges(groups)
const wins=[output.split('\r\n')[0]]
if(ranges.length===1)wins.push(...output.split('\r\n').slice(1))
for(const {lo,hi} of ranges.slice(1)){
  const window=syncStudy(groups.map(g=>g.slice(lo,hi)),'OpenCV',info.timestamp_fallback)
  wins.push(...syncCSV(window,'pairs',tr).split('\r\n').slice(1))
}
mkdirSync(dir)
write('sync.json',JSON.stringify({...study,video:info},display))
write('pairs.csv','\ufeff'+output)
write('waves.csv','\ufeff'+syncCSV(study,'waves'))
write('windows.csv','\ufeff'+wins.join('\r\n'))
const fmt=(n,suffix='',scale=1)=>n==null?'—':+n.toFixed(scale)+suffix
const colors=['#54ebc9','#79b4ff','#ffb074','#cb9bff']
const waves=study.tracks.map((t,j)=>{
  const n=Math.min(study.n,Math.floor(4*study.fs)+1)
  const a=Math.floor((study.n-n)/2)
  const line=t.signal?t.signal.slice(a,a+n).map((v,i)=>[+(i*900/(n-1)).toFixed(2),+(100-28*v).toFixed(2)].join(',')).join(' '):''
  return '<polyline points="'+line+'" fill="none" stroke="'+colors[j]+'" stroke-width="2.4"/>'
}).join('')
const table=study.pairs.map(p=>'<tr>'+[p.from+' → '+p.to,fmt(p.phaseDeg,'°'),fmt(p.lagSamples),fmt(p.lagMs,' ms'),fmt(p.coherence,'',3),fmt(p.plv,'',3),fmt(p.corr,'',3),tr(p.reason||'通過')].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')
write('report.html',`<!doctype html><html lang="${lang==='en'?'en':'zh-Hant'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>PalmPulse · ${tr('同步比較')}</title>
<style>body{background:#0a111b;color:#e0ecfa;font:16px/1.6 system-ui,sans-serif;max-width:1000px;margin:5vh auto;padding:0 4vw}h1{color:#54ebc9}p{color:#acc0d6}section{overflow:auto;background:#121e2a;border-radius:16px;padding:18px}svg{width:100%;background:#0a1824}table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}td,th{border-bottom:1px solid #345;padding:12px 9px}b{display:inline-block;margin:0 28px 10px 0}</style>
<h1>PalmPulse · ${tr('同步比較')}</h1>
<p>OpenCV　${study.n} ${tr('格')}　${fmt(study.end-study.start,tr(' 秒'))}　${fmt(study.fs,' Hz',2)}　${tr('每格')} ${fmt(study.stepMs,' ms')}${info.truncated?tr('　限前 6 分鐘'):''}</p>
${study.tracks.map((t,i)=>'<b style="color:'+colors[i]+'">'+t.id+' '+tr(t.target.label)+'　'+fmt(t.bpm,' BPM')+'　'+tr(t.reason||t.quality)+'</b>').join('')}
<section><svg role="img" aria-label="${tr('影片中段的同步波形')}" viewBox="0 0 900 200">${waves}</svg>
<p>${tr('影片中段最多 4 秒的相對波形。下表使用全片，分窗結果另見 windows.csv。')}</p>
<table><thead><tr><th>${tr('方向')}</th><th>${tr('相位差')}</th><th>${tr('格數')}</th><th>${tr('相對延遲')}</th><th>${tr('相干性')}</th><th>PLV</th><th>${tr('相關峰值')}</th><th>${tr('品質')}</th></tr></thead><tbody>${table}</tbody></table></section>
<p>${tr(study.notice)}</p></html>`)
console.log(JSON.stringify({sites:groups.length,n:study.n}))
