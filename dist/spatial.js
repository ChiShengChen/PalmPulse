import {avg,sd,vec,tau,zscore} from './spectral.js'
import {band,clamp} from './rppg.js'
const rad=Math.PI/180
export function coupling(x,y,fs,hz,details=false){
  let real=0,imag=0,unitR=0,unitI=0,xx=0,yy=0,pieces=0
  const n=x.length,len=Math.min(Math.round(fs*4),Math.floor(n/2))
  const c=vec(len,i=>Math.cos(i*tau*hz/fs)*(.5-.5*Math.cos(tau*i/(len-1))))
  const s=vec(len,i=>-Math.sin(i*tau*hz/fs)*(.5-.5*Math.cos(tau*i/(len-1))))
  for(let i=0;i+len<=n;i+=Math.max(1,len>>1)){
    let a=0,b=0,d=0,e=0
    for(let j=0;j<len;j++){a+=c[j]*x[i+j];b+=s[j]*x[i+j];d+=c[j]*y[i+j];e+=s[j]*y[i+j]}
    const re=a*d+b*e,im=b*d-a*e,p=Math.hypot(re,im)
    if(p<1e-12)continue
    xx+=a*a+b*b;yy+=d*d+e*e;real+=re;imag+=im;unitR+=re/p;unitI+=im/p;pieces++
  }
  if(pieces<2)return {coherence:null,plv:null,phase:null,lag:null}
  let peak=-Infinity,lag=0
  const bound=Math.round(fs*.25/hz)
  for(let l=-bound;l<=bound;l++){
    let cross=0,p=0,q=0
    for(let j=bound;j<n-bound;j++){cross+=x[j+l]*y[j];p+=x[j+l]**2;q+=y[j]**2}
    const v=cross/(Math.sqrt(p*q)+1e-20)
    if(v>peak){peak=v;lag=l*1000/fs}
  }
  return {coherence:clamp((real**2+imag**2)/(xx*yy),0,1),plv:clamp(Math.hypot(unitR,unitI)/pieces,0,1),phase:Math.atan2(imag,real)/rad,lag,
    ...(details?{pieces,peak:clamp(peak,-1,1),bound}:{})}
}
export function maps(frames,fs,bpm){
  const {W,H}=frames[0],n=frames.length,f=bpm/60
  const X=avg(frames.map(z=>z.cx)),Y=avg(frames.map(z=>z.cy))
  const tx=frames.map(z=>Math.round(z.cx-X)),ty=frames.map(z=>Math.round(z.cy-Y))
  const start=frames[0].time,indices=vec(n,i=>i),frac=new Float64Array(n)
  for(let j=0,i=0;j<n;j++){
    const t=start+j/fs
    while(i<n-2&&frames[i+1].time<t)i++
    indices[j]=i;frac[j]=clamp((t-frames[i].time)/(frames[i+1].time-frames[i].time||1),0,1)
  }
  const cells=[],ref=new Float64Array(n)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const data=new Float64Array(n),green=new Float64Array(n)
    let prev=-1,used=0,visible=0,totalDiff=0
    for(let i=0;i<n;i++){
      const u=x+tx[i],v=y+ty[i]
      if(u<0||u>=W||v<0||v>=H)continue
      const j=u+v*W,val=frames[i].map[j],g=frames[i].green?.[j]
      if(!Number.isFinite(val)||!g)continue
      if(prev>=0){totalDiff+=Math.abs(g/256-green[prev]);visible++}
      for(let k=prev+1;k<i;k++){
        const a=prev<0?1:(k-prev)/(i-prev)
        data[k]=prev<0?val:data[prev]*(1-a)+val*a
        green[k]=prev<0?g/256:green[prev]*(1-a)+g/256*a
      }
      data[i]=val;green[i]=g/256;used++;prev=i
    }
    if(used<.8*n)continue
    for(let k=prev+1;k<n;k++){green[k]=green[prev];data[k]=data[prev]}
    const resample=a=>vec(n,j=>a[indices[j]]*(1-frac[j])+a[indices[j]+1]*frac[j])
    const z=band(resample(data),fs),dc=avg(green),g=band(resample(green),fs)
    if(sd(z)<.00005)continue
    for(let i=0;i<n;i++)ref[i]+=z[i]
    cells.push({x,y,z,g,dc,motion:totalDiff/Math.max(1,visible),coverage:used/n})
  }
  const ph=vec(n,i=>tau*f*i/fs),c=ph.map(Math.cos),s=ph.map(Math.sin)
  function amp(z){
    let a=0,b=0
    for(let i=0;i<n;i++){a+=c[i]*z[i];b+=s[i]*z[i]}
    return Math.hypot(a,b)*2/n
  }
  const points=[]
  for(const row of cells){
    const {x,y,z,g,dc,motion,coverage}=row,amplitude=amp(z)
    const energy=clamp(amplitude**2/(2*sd(z)**2),0,1-1e-8)
    if(energy<.028||cells.length<3)continue
    const m=[]
    for(let j=0;j<4;j++)m.push(sd(z.slice(Math.floor(j*n/4),Math.floor((j+1)*n/4))))
    const rest=ref.map((v,i)=>(v-z[i])/(cells.length-1))
    points.push({x,y,amplitude:amplitude*1000,acdc:100*amp(g)/dc,
      snr:10*Math.log10(energy/(1-energy)),variability:100*sd(m)/(avg(m)||1),motion,coverage,
      ...coupling(z,rest,fs,f)})
  }
  return {width:W,height:H,points,stepMs:1000/fs}
}
// Track the pair as a rigid displacement using two fixed, mean-subtracted
// green templates. No update on loss; the original templates prevent drift.
export function tracker(){
  let base=null,templates=null,dx=0,dy=0
  function reset(){base=null;dx=dy=0;templates=null}
  function follow(pixels,w,h,points,radius){
    const r=Math.max(4,Math.floor(Math.min(w,h)*radius*1.25)),step=Math.max(1,Math.floor(r/4))
    const limit=Math.max(3,Math.round(.036*Math.min(w,h)))
    if(!base){
      base=points.map(a=>[Math.round(a[0]*(w-1)),Math.round(a[1]*(h-1))])
      templates=base.map(([x,y])=>{
        const buf=[]
        for(let i=-r;i<=r;i+=step)for(let j=-r;j<=r;j+=step){
          if(x+j<0||x+j>=w||y+i<0||y+i>=h)continue
          buf.push([x+j,y+i,pixels[4*((y+i)*w+x+j)+1]])
        }
        return buf
      })
      return {points,ok:true,loss:0}
    }
    function loss(x,y){
      if(base.some(([a,b])=>a+x<0||a+x>=w||b+y<0||b+y>=h))return Infinity
      let worst=0
      for(const buf of templates){
        let total=0,ss=0
        for(const [u,v,ref] of buf){
          if(u+x<0||u+x>=w||v+y<0||v+y>=h)return Infinity
          const d=pixels[4*((v+y)*w+u+x)+1]-ref
          total+=d;ss+=d*d
        }
        worst=Math.max(worst,Math.sqrt(Math.max(0,ss/buf.length-(total/buf.length)**2))+.25*Math.abs(total/buf.length))
      }
      return worst+.08*Math.hypot(x-dx,y-dy)
    }
    let best=loss(dx,dy),bx=dx,by=dy
    const search=(u,v,f,k)=>{
      for(let x=u-f;x<=u+f;x+=k)for(let y=v-f;y<=v+f;y+=k){
        const e=loss(x,y)
        if(e<best){best=e;bx=x;by=y}
      }
    }
    search(dx,dy,limit,Math.max(1,Math.ceil(limit/5)));search(bx,by,3,1)
    if(best>15)return {points,ok:false,loss:best}
    dx=bx;dy=by
    return {points:base.map(([x,y])=>[(x+dx)/(w-1),(y+dy)/(h-1)]),ok:true,loss:best}
  }
  return {follow,reset}
}
