import {translate} from './i18n.js'
import {$} from './visuals.js'
import {ids} from './sync.js'
import {clamp} from './rppg.js'

export const inks=['#54ebc9','#79b4ff','#ffb074','#cb9bff']
const num=(n,d=1)=>Number.isFinite(n)?String(+n.toFixed(d)):'—'
const signed=(n,d=1)=>n==null?'—':(n>0?'+':'')+num(n,d)
const ink=id=>inks[ids.indexOf(id)]
const mark=id=>'<span class="sy-mark" style="--ink:'+ink(id)+'">'+id+'</span>'

// Schematic only. The built-in traces are synthetic and contain no patient image.
export function schematic(){
  $('syncArt').innerHTML=`<svg viewBox="0 0 360 280" role="img" aria-label="合成示範的三個位置。A 額頭、B 手腕、C 手指">
    <defs>
      <pattern id="syGrid" width="21" height="21" patternUnits="userSpaceOnUse"><path d="M21 0H0V21" stroke="#183340" fill="none" stroke-width="1"/></pattern>
      <linearGradient id="sySkin" x1=".15" y1="0" x2=".9" y2="1"><stop stop-color="#284b5a"/><stop offset="1" stop-color="#11202c"/></linearGradient>
      <linearGradient id="syFade" x2="0" y2="1"><stop offset=".76" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
      <mask id="syMask"><rect width="360" height="280" fill="url(#syFade)"/></mask>
    </defs>
    <rect width="360" height="280" fill="#0b1621"/><rect width="360" height="280" fill="url(#syGrid)"/>
    <g mask="url(#syMask)" stroke="#60889a" stroke-width="1.4" fill="url(#sySkin)" stroke-linejoin="round" stroke-linecap="round">
      <path d="M7 280L15 243Q18 226 38 218L87 199Q103 192 103 173V145H156V176Q156 194 176 202L207 211L233 280Z"/>
      <path d="M80 102Q68 95 71 110Q73 128 85 131L89 146Q92 155 110 170Q129 186 148 170Q169 154 172 142L175 131Q187 128 188 107Q189 98 179 102L180 78Q180 26 129 26Q78 26 78 78Z"/>
      <path fill="#172f40" d="M80 109Q65 65 82 41Q85 33 99 28Q120 10 147 21Q176 25 183 54Q189 81 178 109L172 83Q173 68 163 53Q135 63 96 52Q88 59 87 81Z"/>
      <path d="M209 282L221 198Q224 180 210 155L194 128C187 116 194 111 201 115Q209 119 215 130L219 133L215 67C214 52 226 51 228 65L233 108L234 50C235 35 247 35 247 50L248 107L252 60C254 46 265 48 265 62L263 115L271 83C274 71 285 74 283 87L277 138Q275 155 266 173Q260 188 263 209L271 282Z"/>
      <g fill="none" stroke="#7198a6" opacity=".85" stroke-width="1.1">
        <path d="M94 96Q102 90 119 95M140 95Q154 90 163 96M96 104Q105 108 118 104M141 104Q154 108 162 104M129 107L125 125L132 126M118 143Q130 146 141 143M95 201L123 224M163 200L139 224M44 225L110 235M151 235L190 227"/>
        <path d="M221 139Q238 146 233 166M230 120Q245 126 266 122M241 151Q252 142 267 142M226 178Q242 182 260 178M225 184Q238 187 257 184M237 76H244M237 90H244M219 87L226 86M255 89H261"/>
      </g>
    </g>
    ${[[129,76,17,44,'額頭'],[245,196,279,222,'手腕'],[241,55,279,26,'手指']].map(([x,y,a,b,name],i)=>{
      const u=a<x?a+62:a
      return '<g stroke="'+inks[i]+'" fill="none"><path d="M'+x+' '+y+' H'+((x+u)/2)+'L'+u+' '+b+'" opacity=".8"/><circle cx="'+x+'" cy="'+y+'" r="15" fill="'+inks[i]+'" fill-opacity=".13" stroke-opacity=".3"/><circle cx="'+x+'" cy="'+y+'" r="9"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="'+inks[i]+'"/><rect x="'+a+'" y="'+(b-13)+'" width="62" height="26" rx="7" fill="#0f202c" stroke-opacity=".45"/></g><text x="'+(a+8)+'" y="'+(b+5)+'" font-size="14" font-weight="600" fill="'+inks[i]+'">'+ids[i]+' '+name+'</text>'
    }).join('')}
  </svg>`
}

export function drawBoxes(canvas,source,targets,active=-1){
  const w=source.videoWidth||source.width,h=source.videoHeight||source.height
  if(!w||!h)return
  const scale=1100/Math.max(w,h)
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
  const W=canvas.width,H=canvas.height,g=canvas.getContext('2d')
  g.drawImage(source,0,0,W,H)
  const unit=Math.min(W/400,H/210)
  targets.forEach(({roi:[x,y,a,b]},i)=>{
    x*=W;y*=H;a*=W;b*=H
    const color=inks[i]
    g.fillStyle=color+(i===active?'29':'0f');g.fillRect(x,y,a,b)
    g.strokeStyle=color;g.lineWidth=unit*(i===active?2.5:1.6);g.strokeRect(x,y,a,b)
    const size=unit*22
    g.fillStyle=color;g.fillRect(x,y,size,size)
    g.fillStyle='#081420';g.font='bold '+14*unit+'px Arial';g.textAlign='center'
    g.fillText(ids[i],x+size/2,y+size*.73)
    if(i===active){
      g.fillStyle=color
      for(const u of [x,x+a])for(const v of [y,y+b])g.fillRect(u-unit*2.5,v-unit*2.5,unit*5,unit*5)
    }
  })
}

export function drawPlot(r,stack,offset,span,cursor){
  const c=$('syncPlot'),w=c.clientWidth,h=c.clientHeight
  if(!r||!w||!h)return
  const scale=Math.min(2,window.devicePixelRatio||1)
  c.width=Math.round(w*scale);c.height=Math.round(h*scale)
  const g=c.getContext('2d');g.scale(scale,scale)
  const left=stack?27:12,right=w-13,H=h-30,lanes=stack?r.tracks.length:1
  const duration=Math.min(span,r.end-r.start)
  const X=t=>left+(right-left)*(t-offset)/duration
  g.font='12px system-ui';g.lineWidth=1
  for(let j=0;j<=8;j++){
    const t=offset+duration*j/8,x=X(t)
    g.strokeStyle='#233345';g.beginPath();g.moveTo(x,6);g.lineTo(x,H);g.stroke()
    if(j%2===0){
      g.textAlign=j===0?'left':j===8?'right':'center';g.fillStyle='#9bb0c5';g.fillText(num(r.start+t,2)+' s',x,H+20)
    }
  }
  for(let j=0;j<lanes;j++){
    const y=6+(H-6)*(j+.5)/lanes
    g.strokeStyle='#3a5062';g.beginPath();g.moveTo(left,y);g.lineTo(right,y);g.stroke()
    if(stack){g.fillStyle=inks[j];g.textAlign='left';g.fillText(ids[j],4,y+4)}
    else for(const dy of [-1,1]){
      g.strokeStyle='#203143';g.setLineDash([3,5]);g.beginPath();g.moveTo(left,y+dy*H*.23);g.lineTo(right,y+dy*H*.23);g.stroke();g.setLineDash([])
    }
  }
  g.save();g.beginPath();g.rect(left,0,right-left,H+3);g.clip()
  for(const [i,t] of r.tracks.entries()){
    if(!t.signal)continue
    const y=6+(H-6)*((stack?i:0)+.5)/lanes
    const py=v=>y-clamp(v,-2.4,2.4)*(H-6)*.192/lanes
    g.strokeStyle=inks[i];g.lineWidth=1.95;g.lineJoin='round';g.beginPath()
    for(let j=Math.floor(offset*r.fs);j<=Math.min(r.n-1,Math.ceil((offset+duration)*r.fs));j++)g.lineTo(X(j/r.fs),py(t.signal[j]))
    g.stroke()
  }
  g.restore()
  if(!r.tracks.some(t=>t.signal)){
    g.textAlign='center';g.fillStyle='#c3d2e1';g.fillText(translate('無通過品質檢查的波形'),w/2,h/2)
  }else if(cursor!=null){
    const k=clamp(Math.round((offset+duration*clamp((cursor-left)/(right-left),0,1))*r.fs),0,r.n-1)
    const x=X(k/r.fs)
    g.lineWidth=1;g.strokeStyle='#cedeef99';g.beginPath();g.moveTo(x,6);g.lineTo(x,H);g.stroke()
    const tw=91,tx=x+tw+12<w?x+7:x-tw-7
    g.fillStyle='#070f1bef';g.fillRect(tx,5,tw,24+19*r.tracks.length)
    g.textAlign='left';g.fillStyle='#fff';g.fillText((r.start+k/r.fs).toFixed(3)+' s',tx+9,22)
    r.tracks.forEach((t,i)=>{g.fillStyle=inks[i];g.fillText(t.id+'   '+signed(t.signal?.[k],2),tx+9,41+19*i)})
  }
}

export function showMetrics(r){
  $('syncRates').innerHTML=r.tracks.map(t=>'<div style="--ink:'+ink(t.id)+'"><div>'+mark(t.id)+t.target.label+
    '<small>'+t.quality+'</small></div><strong>'+num(t.bpm)+'</strong> <span>BPM</span></div>').join('')
  const labels=Object.fromEntries(r.tracks.map(t=>[t.id,mark(t.id)+t.target.label]))
  const col=(name,v)=>'<td data-name="'+name+'">'+v+'</td>'
  const rows=r.pairs.map(p=>{
    const lag=p.lagMs!=null?signed(p.lagMs)+' <small>ms</small>':p.lagSamples!=null?signed(p.lagSamples)+' 格':'—'
    const coh=p.coherence==null?'—':'<span class="sy-meter"><i style="width:'+100*p.coherence+'%"></i></span>'+p.coherence.toFixed(3)
    return '<tr><th scope="row">'+labels[p.from]+' <span>→</span> '+labels[p.to]+'</th>'+
      col('共同主頻',num(p.hz,3)+(p.hz?' Hz':''))+col('相位差',signed(p.phaseDeg)+(p.phaseDeg!=null?'°':''))+
      col('相對延遲','<b>'+lag+'</b>')+col('相干性',coh)+col('鎖相值',p.plv==null?'—':p.plv.toFixed(3))+
      col('相關峰值',num(p.corr,3))+'</tr>'
  }).join('')
  $('syncTable').innerHTML='<table><thead><tr><th>配對方向</th><th>共同主頻</th><th>相位差</th><th>相對延遲</th><th>相干性</th><th title="Phase Locking Value">鎖相值 PLV</th><th>相關峰值</th></tr></thead><tbody>'+rows+'</tbody></table>'
  const errors=r.tracks.filter(t=>t.reason).map(t=>t.id+' 區　'+t.reason)
  for(const p of r.pairs)if(p.reason&&p.status!=='quality')errors.push(p.from+' → '+p.to+'　'+p.reason)
  $('syncIssues').textContent=errors.join('\n')
  const timing={gaps:'時間軸缺格',estimated:'估算時間軸',low_rate:'低取樣率',measured:'共同時間軸'}[r.timing]
  $('syncMeta').textContent=r.n+' 格　·　'+num(r.fs,2)+' Hz　·　每格 '+num(r.stepMs)+' ms'
  $('syncInfo').textContent=timing+'　·　'+num(r.start,2)+' – '+num(r.end,2)+' 秒　·　正值表示箭頭右側波形較晚'
  $('syncFoot').textContent=(r.source==='simulation'?'示範使用三路合成訊號。':'')+r.notice
}
