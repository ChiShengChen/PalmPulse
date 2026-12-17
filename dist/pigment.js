// Within-frame colour contrasts. sRGB is an approximation for rendered camera
// data. These are not calibrated narrow-band readings or concentrations.
import {clamp,skin} from './rppg.js'
export function toLinear(x){
  const c=x/255
  return c<=0.04045?c/12.92:((c+.055)/1.055)**2.4
}
const linear=Float64Array.from({length:256},(_,i)=>toLinear(i))
export const mapLimit=[25,35]
export function indices(r,g){
  return [100*Math.log10(r/g),-100*Math.log10(r)]
}
const logs=Float64Array.from(linear,x=>x>0?100*Math.log10(x):0)
export function fields(rgba,w,h,mask=true,buffer=null){
  const n=w*h
  const {ei,mi,light,valid}=buffer?.w===w&&buffer.h===h?buffer:{
    ei:new Float32Array(n),mi:new Float32Array(n),light:new Float32Array(n),valid:new Uint8Array(n)
  }
  valid.fill(0)
  let count=0
  for(let k=0,i=0;i<n;i++,k+=4){
    const r=rgba[k],g=rgba[k+1],b=rgba[k+2]
    if(rgba[k+3]<250 || Math.max(r,g,b)>=250 || Math.min(r,g)<12 || (mask&&!skin(r,g,b)))continue
    const y=.2126*linear[r]+.7152*linear[g]+.0722*linear[b]
    if(y<.007||y>.92)continue
    ei[i]=logs[r]-logs[g];mi[i]=-logs[r];light[i]=y;valid[i]=1;count++
  }
  return {ei,mi,light,valid,w,h,count}
}
function median(values){
  const a=Float32Array.from(values).sort(),mid=a.length>>1
  return a.length%2?a[mid]:(a[mid-1]+a[mid])*.5
}
// Both areas must contain enough usable pixels. All statistics are computed
// from unsmoothed channels, independently of the display colour scale.
export function area(f,pt,radius){
  const {w,h}=f,x=pt[0]*(w-1),y=pt[1]*(h-1),r=Math.max(2,radius*Math.min(w,h))
  const e=[],m=[],l=[]
  let total=0
  for(let j=Math.floor(y-r);j<=Math.ceil(y+r);j++){
    for(let i=Math.floor(x-r);i<=Math.ceil(x+r);i++){
      if((i-x)**2+(j-y)**2>r*r)continue
      total++
      const k=i+j*w
      if(i<0||i>=w||j<0||j>=h||!f.valid[k])continue
      e.push(f.ei[k]);m.push(f.mi[k]);l.push(f.light[k])
    }
  }
  const count=e.length,fraction=count/Math.max(1,total)
  if(count<24||fraction<.6)return {ok:false,count,fraction}
  return {ok:true,count,fraction,ei:median(e),mi:median(m),light:median(l)}
}
export function compare(f,points,radius){
  const [a,b]=points.map(p=>area(f,p,radius))
  const dx=(points[0][0]-points[1][0])*f.w,dy=(points[0][1]-points[1][1])*f.h
  const overlap=Math.hypot(dx,dy)<radius*Math.min(f.w,f.h)*2
  if(!a.ok||!b.ok)return {a,b,ok:false,notice:(!a.ok&&!b.ok?'A、B':(!a.ok?'A':'B'))+' 區有效像素不足。請移到光線均勻的皮膚，或檢查膚色篩選。'}
  const light=Math.log2(a.light/b.light)
  const notice=overlap?'兩區重疊，請移開其中一區以比較不同位置。':Math.abs(light)>.55?'兩區亮度相差較大，暗度差可能來自陰影。請選擇光線相近的位置。':''
  return {a,b,ok:true,ei:a.ei-b.ei,mi:a.mi-b.mi,light,notice,overlap}
}
export function choosePoints(f,radius){
  const chosen=[]
  for(const goal of [[.50,.36],[.53,.63]]){
    let best=Infinity,point=goal
    for(let y=1;y<20;y++)for(let x=1;x<20;x++){
      const u=x/20,v=y/20
      const dist=(u-goal[0])**2+(v-goal[1])**2
      if(dist>=best)continue
      if(chosen.some(a=>Math.hypot((a[0]-u)*f.w,(a[1]-v)*f.h)<radius*Math.min(f.w,f.h)*2.3))continue
      let n=0
      for(const ix of [-1,0,1])for(const iy of [-1,0,1]){
        const xx=Math.round(u*(f.w-1)+ix*radius*Math.min(f.w,f.h)*.72)
        const yy=Math.round(v*(f.h-1)+iy*radius*Math.min(f.w,f.h)*.72)
        if(xx>=0&&xx<f.w&&yy>=0&&yy<f.h)n+=f.valid[xx+f.w*yy]
      }
      if(n>=8){point=[u,v];best=dist}
    }
    chosen.push(point)
  }
  return chosen
}
export const palettes=[
  [[255,243,220],[255,206,180],[251,130,119],[227,47,78],[117,9,50]],
  [[255,243,193],[247,198,130],[190,121,73],[112,58,46],[37,19,32]]
]
const lut=palettes.map(stops=>Array.from({length:501},(_,i)=>{
  const t=i/500*4,j=Math.min(3,Math.floor(t))
  return stops[j].map((v,k)=>Math.round(v+(stops[j+1][k]-v)*(t-j)))
}))
export function paintField(f,rgba,out,which,b){
  const values=which?f.mi:f.ei,ref=which?b.mi:b.ei
  const ramp=lut[which],scale=250/mapLimit[which]
  for(let i=0,k=0;i<values.length;i++,k+=4){
    if(!f.valid[i]||!b.ok){
      const gray=14+(rgba[k]+rgba[k+1]*2+rgba[k+2])*.046
      out[k]=gray*.8;out[k+1]=gray;out[k+2]=gray*1.23
    }else{
      const col=ramp[clamp(Math.round(250+(values[i]-ref)*scale),0,500)]
      for(let j=0;j<3;j++)out[k+j]=col[j]
    }
    out[k+3]=255
  }
}
