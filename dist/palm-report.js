import {safe,fmt,traces,colors} from './studio-plots.js'
import {eventAverage} from './palm-math.js'

export function htmlReport(d,review,stats,events){
  const {r,m}=d
  const origin=r.attribution||((r.synthetic||!['video','finger','import'].includes(r.id))?'模擬訊號 · Simulation':'本機訊號 · Local signal')
  const e=eventAverage(stats.pairs,events.map(v=>v.time))
  const table=(a,b)=>'<tr><th>'+a+'</th><td>'+safe(b)+'</td></tr>'
  const fig=(title,arr)=>'<h2>'+title+'</h2>'+traces(title,[[arr,colors[0]]])
  const series=stats.dynamics.intervals
  const data=stats.dynamics
  const sorted=stats.pairs.map(v=>v.rate).sort((a,b)=>a-b)
  const iqr=[.25,.75].map(q=>fmt(sorted[Math.floor(q*sorted.length)],2)).join(' – ')
  const rows=[
    ['來源 Source',r.id+' · '+r.kind],['取樣 Sampling',fmt(r.fs,2)+' Hz · '+fmt(r.x.length/r.fs,2)+' s · t₀ '+fmt(r.origin||0,3)+' s'],
    ['原始逐拍 Original',fmt(m.bpm,2)+' BPM · n = '+m.beats.length],
    ['校閱後 Reviewed',fmt(stats.bpm,2)+' BPM · n = '+stats.count],
    ['間期脈率四分位範圍 Rate IQR',iqr+' BPM'],
    ['修訂 / 排除區間 Edits / omitted spans',review.log.length+' / '+review.omit.length],
    ['半高寬 / 上升時間 Width / rise',fmt(m.metrics.width.value)+' / '+fmt(m.metrics.crest.value)+' ms'],
    ['時間戳 Timing',r.approx?'近似 · Approximate':'依訊號時間軸 · As supplied'],
    ['最長連續序列 Longest run',series.length+' IBI · '+fmt(data.seconds,2)+' s'],
    ['DFA α₁ / α₂',fmt(data.dfa?.alpha1?.slope,3)+' / '+fmt(data.dfa?.alpha2?.slope,3)],
    ['有效事件 Accepted events',e.trials.length+' / '+events.length]]
  return `<!doctype html><html lang="zh-Hant"><meta charset="UTF-8"><meta name="viewport" content="width=device-width">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
  <title>PalmPulse 7.0 · 訊號報告 Signal report</title><style>
  body{font:15px/1.55 system-ui;color:#142a3c;margin:3vw auto;max-width:710px;padding:16px}header{color:#117266;letter-spacing:.12em}
  h1{font-size:26px}h2{font-size:18px;break-after:avoid}svg{width:100%;max-height:236px;break-inside:avoid}
  table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #d3dfe4;text-align:left;padding:7px;overflow-wrap:anywhere}p{overflow-wrap:anywhere}small{color:#526479}
  </style><header>PALMPULSE 7.0　 /　 ${new Date().toISOString().slice(0,10)}</header>
  <h1>脈波校閱報告 · Pulse review</h1><p>${safe(origin)}</p><table>${rows.map(a=>table(...a)).join('')}</table>
  ${fig('平均波形 · Original mean shape　0–100%',m.mean)}
  ${series.length?fig('連續間期 · Consecutive IBI (ms)　'+series.length+' beats',series):''}
  ${e.trials.length&&e.mean.every(Number.isFinite)?fig('事件反應 · Mean Δ BPM (−5 to +10 s)',e.mean):''}
  <h2>方法與限制 · Methods & limitations</h2>
  <p>原始值來自通過品質篩選的脈波。校閱值用整數樣本峰距換算每分鐘脈率後取中位數，剔除跨越排除區段或 250–2500 ms 以外的間期。波形形態取自原始分析。事件以各自前 5 秒為基準，追蹤後 10 秒。</p>
  <p>Original results use accepted pulse cycles. The reviewed rate is the median of sample-based instantaneous rates after rejecting intervals outside 250–2500 ms and those crossing exclusions. Shape metrics use the original analysis. Event windows span 5 s before to 10 s after onset.</p>
  <p>時間不確定、動作與缺值可能使估計失真。僅供研究與教學。 Timing uncertainty, motion and missing samples can distort estimates. For research and education only. No diagnostic interpretation.</p>
  <small>只涵蓋當前脈波，未納入外部間期、其他訊號或模型。 Current pulse signal only. External intervals, other recordings and models are excluded.</small></html>`
}
