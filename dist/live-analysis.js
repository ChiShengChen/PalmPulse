// Samples are measured from the current image only. No generated fallback is
// used for camera or file data. The demo is an explicit, separate source.
import {compare} from './pigment.js'
export const MAX_SECONDS=600
export const TARGET_HZ=12
export const MAX_GAP=.48
export const views=['a','b','diff']
export function sampleFrame(f,points,radius,t,mask=true){
  const c=compare(f,points,radius)
  const pair=c.ok&&!c.overlap
  const state=!c.a.ok&&!c.b.ok?'invalid_ab':!c.a.ok?'invalid_a':!c.b.ok?'invalid_b':c.overlap?'overlap':c.notice?'lighting':'ok'
  const read=x=>x.ok?[x.ei,x.mi]:[null,null]
  return {
    t,a:read(c.a),b:read(c.b),diff:pair?[c.ei,c.mi]:[null,null],state,
    light:c.light??null,coverage:[c.a.fraction,c.b.fraction],
    points:points.flat(),radius,mask,w:f.w,h:f.h
  }
}
export function warnings(sample,view){
  if(!sample)return ''
  const issues={
    tracking:'追蹤中斷，已暫停記錄色差。請核對兩區位置。',
    invalid_ab:'兩區的有效像素不足，請將皮膚移到圓圈內。',
    invalid_a:'A 區有效像素不足，請調整位置或光線。',
    invalid_b:'B 區有效像素不足，請調整位置或光線。',
    overlap:'兩區重疊，請移開其中一區再比較。',
    lighting:'兩區亮度差距大，暗度差可能來自陰影。'
  }
  if(view!=='diff'&&sample[view][0]!=null)return ''
  return issues[sample.state]||''
}
export class History{
  constructor(){this.clear()}
  clear(){this.rows=[];this.index=0}
  push(row){
    if(!Number.isFinite(row.t)||row.t<0||row.t<=(this.last?.t??-1))return false
    this.rows.push(row)
    while(this.rows[this.index].t<row.t-MAX_SECONDS||this.rows.length-this.index>MAX_SECONDS*TARGET_HZ+1)this.index++
    if(this.index>512){this.rows=this.rows.slice(this.index);this.index=0}
    return true
  }
  get last(){return this.rows.at(-1)}
  get size(){return this.rows.length-this.index}
  window(seconds){
    const cutoff=(this.last?.t||0)-seconds
    let j=this.rows.length
    while(j>this.index&&this.rows[j-1].t>=cutoff)j--
    return this.rows.slice(j)
  }
  rate(){
    const recent=this.window(2)
    return recent.length<2?null:(recent.length-1)/(recent.at(-1).t-recent[0].t)
  }
  csv(source){
    const rows=['source,elapsed_s,ei_a,mi_a,ei_b,mi_b,delta_ei,delta_mi,status,valid_a,valid_b,log2_luma_ratio,ax,ay,bx,by,radius_fraction,skin_mask,width_px,height_px']
    const fmt=x=>Number.isFinite(x)?Number(x.toFixed(6)):''
    for(let j=this.index;j<this.rows.length;j++){
      const r=this.rows[j]
      rows.push([source,fmt(r.t),...r.a.map(fmt),...r.b.map(fmt),...r.diff.map(fmt),r.state,...r.coverage.map(fmt),fmt(r.light),...r.points.map(fmt),r.radius,Number(r.mask),r.w,r.h].join(','))
    }
    return '\ufeff'+rows.join('\r\n')
  }
}
export function stats(rows,view,channel){
  let min=Infinity,max=-Infinity,count=0
  for(const row of rows){
    const value=row[view][channel]
    if(value==null)continue
    min=Math.min(min,value);max=Math.max(max,value);count++
  }
  if(!count)return {min:null,max:null,span:null,count,lo:-1,hi:1}
  const span=max-min,mid=(min+max)/2
  // The minimum range avoids turning sensor-level noise into large spikes.
  const half=Math.max(1,Math.ceil(span*.65*5)/5)
  return {min,max,count,span,lo:mid-half,hi:mid+half}
}

// Reproducible RGB modulation of the illustration. Only the simulation calls
// these functions. All channels still pass through the same ROI code.
export function demoSource(pixels,w,h){
  const weights=new Float32Array(w*h)
  for(let i=0;i<weights.length;i++){
    const x=i%w/w,y=Math.floor(i/w)/h
    weights[i]=.26+.46*Math.cos(4*x+2*y)+1.28*Math.exp(-((x-.65)**2+(y-.18)**2)*13)
  }
  return {pixels,weights}
}
export function demoFrame(seed,dst,t){
  const tau=Math.PI*2
  const p=tau*(1.12*t+.034*Math.sin(t*2.4))
  const e=4.7*Math.sin(p)+2.4*Math.sin(p*2-.55)+1.5*Math.sin(.87*t)
  const m=3.4*Math.sin(t*2.15+.25)+2.8*Math.sin(t*3.74)+1.21*Math.sin(p-.4)
  const {pixels,weights}=seed
  for(let i=0,j=0;i<weights.length;i++,j+=4){
    const s=weights[i]
    dst[j]=pixels[j]+s*m
    dst[j+1]=pixels[j+1]+s*(.55*m-e)
    dst[j+2]=pixels[j+2]+s*.42*m
    dst[j+3]=pixels[j+3]
  }
}
