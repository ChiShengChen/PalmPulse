import {region} from './sites.js'
// Pure signal-processing code. No DOM, network or persistent storage.
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const TAU=Math.PI*2, abs=Math.abs, sq=x=>x*x
const MIN_BPM=45,MAX_BPM=180,REF_TOLERANCE=3.5
const mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length)
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/Math.max(1,a.length))
const quantile=(a,f)=>{const b=Array.from(a).sort((x,y)=>x-y);return b[Math.floor(f*(b.length-1))]||0}
const mix=(x,y,a)=>x+(y-x)*a
const fill=(n,fn)=>Array.from({length:n},(_,k)=>fn(k))
export const skin=(r,g,b)=>r>36 && g>22 && g<246 && b>12 && r>=g*1.019 && r>b*1.045 && r-g<120 && r-b<159 && b>.29*r && b<g*1.16 && g>.38*r

// Downsample to blocks of 5x5. Use the largest centrally weighted connected skin
// component. The extractor is color-based, not an anatomical hand detector.
export function dimensions(w,h){
  const factor=36/Math.max(w,h)
  return [Math.max(10,Math.round(w*factor))*5, Math.max(10,Math.round(h*factor))*5]
}
export function extract(data,w,h,time){
  const W=w/5,H=h/5,L=W*H
  const count=new Uint8Array(L),sums=new Float32Array(3*L),state=new Uint8Array(L)
  let light=0
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const r=data[k],g=data[k+1],b=data[k+2]
    light+=g
    if(!skin(r,g,b))continue
    const i=((y/5)|0)*W+((x/5)|0)
    sums[3*i]+=r;sums[3*i+1]+=g;sums[3*i+2]+=b;count[i]++
  }
  let sum=0,score=0,region=[],cx=0,cy=0
  for(let i=0;i<L;i++){
    if(state[i] || count[i]<11)continue
    const queue=[i];state[i]=1
    let sx=0,sy=0,n=0
    for(let k=0;k<queue.length;k++){
      const j=queue[k],x=j%W,y=(j/W)|0,c=count[j]
      n+=c;sx+=x*c;sy+=y*c
      for(const next of [x>0?j-1:-1,x<W-1?j+1:-1,j-W,j+W]){
        if(count[next]>=11 && !state[next]){state[next]=1;queue.push(next)}
      }
    }
    const s=n/(1+4*(sq((sx/n+.5)/W-.5)+sq((sy/n+.5)/H-.55)))
    if(s>score){sum=n;region=queue;cx=sx/n;cy=sy/n;score=s}
  }
  const zones=new Float32Array(15),weights=new Uint32Array(5),zoneIndex=new Uint8Array(L)
  const green=new Uint16Array(L),map=new Float32Array(L).fill(NaN),mask=new Uint8Array(L)
  const radius=Math.sqrt(sum/25)*.18
  let bgR=0,bgG=0,bgB=0,bgCount=0
  for(const i of region){
    mask[i]=1
    const k=3*i,c=count[i],dx=i%W-cx,dy=((i/W)|0)-cy
    if(c<16)continue
    green[i]=Math.round(256*sums[k+1]/c)
    map[i]=Math.log(2*sums[k+1]/(sums[k]+sums[k+2]))
    // Exclude mixed edge blocks. Five disjoint regions move with the centroid.
    if(c<22)continue
    const z=dx*dx+dy*dy<radius*radius?0:1+(dx>0?1:0)+(dy>0?2:0)
    zoneIndex[i]=z+1
    weights[z]+=c
    for(let m=0;m<3;m++)zones[3*z+m]+=sums[k+m]
  }
  for(let z=0;z<5;z++)if(weights[z])for(let k=0;k<3;k++)zones[3*z+k]/=weights[z]
  // Use non-skin blocks to check both chromatic and achromatic flicker.
  for(let i=0;i<L;i++)if(!count[i]){
    const k=4*((5*Math.floor(i/W)+2)*w+5*(i%W)+2)
    if(data[k+1]>25&&data[k+1]<239){
      bgR+=data[k];bgG+=data[k+1];bgB+=data[k+2];bgCount++
    }
  }
  return {time,W,H,cx,cy,cover:sum/(w*h),light:light/(w*h),zones,weights,mask,map,green,zoneIndex,
    bg:bgCount>L*.06&&bgR>0&&bgB>0?Math.log(2*bgG/(bgR+bgB)):NaN,
    // Brightness of the same reference. Chroma alone misses flicker that dims
    // all three channels together.
    bgLight:bgCount>L*.06?Math.log((bgR+bgG+bgB)/(3*bgCount)):NaN}
}

export function uniform(frames,n,read){
  const out=new Float64Array(n),p=frames.filter(f=>Number.isFinite(read(f)))
  if(!p.length)return out
  const start=frames[0].time,step=(frames.at(-1).time-start)/(n-1)
  for(let i=0,j=0;i<n;i++){
    const t=start+i*step
    while(j+1<p.length&&p[j+1].time<t)j++
    const a=p[j],b=p[j+1]||a,ratio=clamp((t-a.time)/(b.time-a.time||1),0,1)
    out[i]=mix(read(a),read(b),ratio)
  }
  return out
}
// 1.6 s, temporally normalized POS (Wang et al.), tapered overlap-add.
export function pos(rgb,fs){
  const n=rgb[0].length,len=Math.round(1.6*fs),hop=Math.max(1,Math.floor(len/9))
  const a=new Float64Array(len),b=new Float64Array(len)
  const pulse=new Float64Array(n),weight=new Float64Array(n)
  for(let start=0;start<=n-len;start+=hop){
    const [r,g,bl]=rgb.map(v=>mean(v.subarray(start,start+len))||1)
    for(let j=0;j<len;j++){
      const i=start+j,G=rgb[1][i]/g,B=rgb[2][i]/bl
      a[j]=G-B;b[j]=G+B-2*rgb[0][i]/r
    }
    const alpha=clamp(rms(a)/(rms(b)+1e-8),0,5)
    for(let j=0;j<len;j++){
      const w=.54-.46*Math.cos(TAU*j/(len-1))
      pulse[start+j]+=w*(a[j]+alpha*b[j]);weight[start+j]+=w
    }
  }
  return pulse.map((x,i)=>x/(weight[i]||1))
}
// Forward/reverse Butterworth sections for an offline, zero-phase bandpass.
function section(x,hz,fs,high){
  const k=Math.tan(Math.PI*hz/fs),norm=1/(1+Math.SQRT2*k+k*k)
  const a0=(high?1:k*k)*norm,a1=(high?-2:2)*a0,b1=2*(k*k-1)*norm,b2=(1-Math.SQRT2*k+k*k)*norm
  let x1=x[0],x2=x1,y1=high?0:x1,y2=y1
  for(let i=0;i<x.length;i++){
    const v=x[i],y=a0*(v+x2)+a1*x1-b1*y1-b2*y2
    x2=x1;x1=v;y2=y1;y1=y;x[i]=y
  }
}
export function band(x,fs){
  for(let p=0;p<2;p++){section(x,.68,fs,true);section(x,3.15,fs,false);x.reverse()}
  return x
}
export function robust(x){
  const m=quantile(x,.5),s=quantile(x.map(v=>abs(v-m)),.5)*1.4826+1e-8
  return x.map(v=>clamp((v-m)/s,-3.5,3.5))
}
export function spectrum(x,fs,low=MIN_BPM){
  const y=x.map((v,i)=>v*(.5-.5*Math.cos(TAU*i/(x.length-1))))
  const power=[]
  let best=0,peak=0
  for(let bpm=low;bpm<=MAX_BPM;bpm+=.5){
    const phase=TAU*bpm/(60*fs),cs=Math.cos(phase),sn=Math.sin(phase)
    let re=0,im=0,c=1,s=0
    for(let i=0;i<y.length;i++){
      re+=y[i]*c;im+=y[i]*s
      const prev=c;c=c*cs-s*sn;s=s*cs+prev*sn
    }
    const p=re*re+im*im
    if(p>peak){peak=p;best=bpm}
    power.push(p)
  }
  const margin=Math.max(3,84*fs/x.length)
  let near=0,total=0,other=0
  for(let k=0;k<power.length;k++){
    total+=power[k]
    if(abs(low+k*.5-best)<=margin)near+=power[k]
    else other=Math.max(other,power[k])
  }
  return {bpm:best,fraction:near/(total+1e-20),ratio:peak/(other+1e-20)}
}
const reasons={
  short:'有效片段太短。請錄製至少 10 秒，建議 20–30 秒。',
  sparse:'有效取樣率太低或有影格缺漏。請保持頁面開啟並改用較低解析度的影片。',
  dark:'畫面太暗，請讓柔和的光線均勻照亮取樣部位。',
  region:'找不到足夠的皮膚。請調整選區或靠近鏡頭，保留一部分純色背景。',
  reference:'選區幾乎全是膚色，缺少背景可檢查閃爍。請讓畫面保留一部分受光均勻的純色背景。',
  motion:'取樣部位或鏡頭移動過大，請固定位置後重拍。',
  flat:'未偵測到足夠的色度變化。請確認使用連續拍攝的原始影片。',
  unstable:'各區或不同時段的脈動不一致。請保持取樣部位穩定，避免忽明忽暗的光線。',
  light:'偵測到與背景同步的光線變化。請換用穩定、無閃爍的光源。'
}
export function analyze(frames,duration,withMap=true,autoCover=.059){
  const n=frames.length,start=frames[0]?.time||0,span=(frames.at(-1)?.time||0)-start
  const fs=span>0?(n-1)/span:0
  const target=frames[0]?.target||region()
  const result={duration,fs,start,span,target,bpm:null,quality:'不足',signal:new Float32Array(Math.max(n,2)),frames,reason:'',zones:0}
  function fail(code){result.code=code;result.reason=reasons[code];return result}
  if(span<9.55)return fail('short')
  if(fs<9||frames.some((f,i)=>i&&f.time-frames[i-1].time>.6))return fail('sparse')
  if(mean(frames.map(f=>f.light))<15)return fail('dark')
  const {W,H}=frames[0],boxed=!!target.roi
  if(boxed&&frames.filter(f=>f.cover>=.97&&!Number.isFinite(f.bgLight)).length>n*.12)return fail('reference')
  const good=frames.filter(f=>f.cover>=(boxed ? .15:autoCover)&&(f.cover<.97||boxed&&Number.isFinite(f.bgLight)))
  if(good.length<n*.88)return fail('region')
  const jitter=frames.slice(1).map((f,i)=>Math.hypot((f.cx-frames[i].cx)/W,(f.cy-frames[i].cy)/H))
  const shift=good.map(f=>Math.hypot((f.cx-good[0].cx)/W,(f.cy-good[0].cy)/H))
  const area=frames.map(f=>f.cover)
  result.motion={jitter:quantile(jitter,.9),shift:quantile(shift,.9)}
  if(quantile(jitter,.9)>.023||quantile(shift,.9)>.13||quantile(area,.9)/quantile(area,.1)>1.45)return fail('motion')
  // Nearly frozen H.264 frames can leave a periodic residue after POS.
  // Use changes in the original 8-bit zone means, before normalization.
  const changes=[]
  for(let i=1;i<n;i++){
    const a=frames[i-1],b=frames[i]
    let delta=0,count=0
    for(let z=0;z<5;z++)if(a.weights[z]>=60&&b.weights[z]>=60){
      for(let c=z*3;c<z*3+3;c++){delta+=abs(a.zones[c]-b.zones[c]);count++}
    }
    if(count)changes.push(delta/count)
  }
  if(!changes.length||quantile(changes,.75)<.002)return fail('flat')
  const waves=[]
  for(let z=0;z<5;z++){
    if(frames.filter(f=>f.weights[z]>=60).length<n*.9)continue
    const rgb=fill(3,c=>uniform(frames,n,f=>f.weights[z]>=60?f.zones[3*z+c]:NaN))
    const v=band(pos(rgb,fs),fs)
    if(rms(v)<.000043)continue
    const clean=robust(v)
    waves.push({clean,spec:spectrum(clean,fs)})
  }
  result.zones=waves.length
  if(waves.length<3)return fail('flat')
  const combined=new Float64Array(n)
  for(const w of waves){
    const weight=clamp(w.spec.fraction,.1,.6)
    for(let k=0;k<n;k++)combined[k]+=w.clean[k]*weight
  }
  result.signal=robust(combined)
  const spec=spectrum(result.signal,fs),bpm=spec.bpm
  const agree=waves.filter(w=>abs(w.spec.bpm-bpm)<=5&&w.spec.fraction>.14).length
  const early=spectrum(result.signal.subarray(0,Math.round(n*.56)),fs)
  const late=spectrum(result.signal.subarray(Math.round(n*.44)),fs)
  result.stats={...spec,agree,early:early.bpm,late:late.bpm}
  if(agree<3||spec.fraction<.24||spec.ratio<1.55||abs(early.bpm-bpm)>10||abs(late.bpm-bpm)>10)return fail('unstable')
  for(const field of ['bg','bgLight','cx','cy','cover']){
    if(frames.filter(f=>Number.isFinite(f[field])).length<n*.9)continue
    const raw=band(uniform(frames,n,f=>f[field]),fs)
    if(rms(raw)<({bg:.00035,bgLight:.002,cx:.065,cy:.065,cover:.002})[field])continue
    // Compression can put the second harmonic of a slow brightness change
    // in the pulse band. Extend only the brightness search to half MIN_BPM.
    const brightness=field==='bgLight'
    const ref=spectrum(robust(raw),fs,brightness?MIN_BPM/2:MIN_BPM)
    const sameRate=abs(ref.bpm-bpm)<REF_TOLERANCE
    // A faster background at twice the pulse rate alone cannot establish
    // that the slower pulse is an artifact.
    const harmonic=brightness&&abs(2*ref.bpm-bpm)<REF_TOLERANCE
    if(ref.fraction>.24&&(sameRate||harmonic))return fail(field==='bg'||brightness?'light':'motion')
  }
  result.quality=agree>=4&&spec.fraction>.48&&spec.ratio>2.4&&quantile(jitter,.9)<.012?'良好':'普通'
  result.bpm=bpm
  if(withMap)makeLocalMaps(result)
  return result
}
// Align each block to a reference centroid, bandpass its local log chroma,
// and retain a relative deviation only when the local series supports the
// measured frequency. Unsupported cells are transparent, never synthesized.
function makeLocalMaps(result){
  const {frames,fs,bpm}=result,n=frames.length,{W,H}=frames[0]
  const X=mean(frames.map(f=>f.cx)),Y=mean(frames.map(f=>f.cy))
  for(const f of frames){
    f.dx=Math.round(f.cx-X);f.dy=Math.round(f.cy-Y)
    f.local=new Float32Array(W*H)
  }
  const c=fill(n,i=>Math.cos(TAU*i*bpm/(60*fs))),s=fill(n,i=>Math.sin(TAU*i*bpm/(60*fs)))
  const idx=new Int32Array(n),values=new Float64Array(n),regular=new Float64Array(n)
  const from=new Uint16Array(n),frac=new Float32Array(n)
  for(let i=0,j=0;i<n;i++){
    const t=frames[0].time+i/fs
    while(j<n-2&&frames[j+1].time<t)j++
    from[i]=j;frac[i]=clamp((t-frames[j].time)/(frames[j+1].time-frames[j].time||1),0,1)
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let valid=0,prev=-1
    for(let i=0;i<n;i++){
      const f=frames[i],a=x+f.dx,b=y+f.dy
      const j=a>=0&&a<W&&b>=0&&b<H?a+W*b:-1
      const v=f.map[j]
      if(!Number.isFinite(v)){idx[i]=-1;continue}
      idx[i]=j;valid++
      for(let l=prev+1;l<i;l++)values[l]=prev<0?v:mix(values[prev],v,(l-prev)/(i-prev))
      prev=i;values[i]=v
    }
    if(valid<n*.72)continue
    for(let l=prev+1;l<n;l++)values[l]=values[prev]
    for(let i=0;i<n;i++)regular[i]=mix(values[from[i]],values[from[i]+1],frac[i])
    band(regular,fs)
    const sigma=rms(regular)
    if(sigma<.00005)continue
    let re=0,im=0
    for(let i=0;i<n;i++){re+=regular[i]*c[i];im+=regular[i]*s[i]}
    const energy=2*(re*re+im*im)/sq(sigma*n)
    if(energy<.028)continue
    const scale=clamp(Math.sqrt(energy)*2.6,.22,1)/(1.55*sigma)
    for(let i=0;i<n;i++)if(idx[i]>=0){
      const k=clamp(Math.round((frames[i].time-result.start)*fs),0,n-1)
      frames[i].local[idx[i]]=clamp(regular[k]*scale,-1,1)
    }
  }
}
export function sample(signal,i){
  const p=clamp(i,0,signal.length-1),a=Math.floor(p)
  return mix(signal[a],signal[a+1]??signal[a],p-a)
}
