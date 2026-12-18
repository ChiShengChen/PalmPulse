// No reference, participant, device or site information enters this module.
// Each input is a complete 10 s channel at 30 Hz. Missing channels stay null.
import {assess} from './checks.js'
import {corr} from './spectral.js'
import {validation} from './validation.js'

export function channelCandidates(channels){
  if(channels.length!==3)throw Error('RGB')
  const analyses=channels.map(x=>x&&assess(x))
  return analyses.map((a,i)=>{
    if(!a)return null
    const others=analyses.filter((v,j)=>v&&i!==j)
    const support=others.map(v=>Math.exp(-.5*((v.bpm-a.bpm)/4)**2))
    const align=others.map(v=>Math.abs(corr(v.filtered,a.filtered)))
    const half=Math.round(900/a.bpm)
    const halfCycle=corr(a.filtered.slice(0,-half),a.filtered.slice(half))
    const features=[...a.features,Number(i===1),Number(i===2),others.length,
      Math.max(0,...support),support.reduce((s,v)=>s+v,0),
      Math.max(0,...align),Math.max(0,...others.map((v,j)=>support[j]*v.periodic)),halfCycle]
    if(!features.every(Number.isFinite))return null
    return {channel:'RGB'[i],bpm:a.bpm,features,redScore:score(a.features,validation.model)}
  })
}
function score(v,model){
  const {center,scale,weights,bias}=model
  const z=v.reduce((sum,f,j)=>sum+(f-center[j])/scale[j]*weights[j],bias)
  return 1/(1+Math.exp(-z))
}

export function chooseChannel(candidates,model){
  const rows=candidates.map(a=>a&&({channel:a.channel,bpm:a.bpm,score:score(a.features,model)}))
  const ranked=rows.filter(Boolean).sort((a,b)=>b.score-a.score)
  const best=ranked[0]
  const conflict=ranked.some(v=>v.score>=best.score-.08&&Math.abs(best.bpm-v.bpm)>8)
  // Suppress a tied pair with conflicting rates even at a permissive cutoff.
  const reason=ranked.length<2?'channels':conflict?'conflict':null
  return {rows,channel:best?.channel??null,score:best?.score??null,
    candidate:reason?null:best.bpm,reason}
}
