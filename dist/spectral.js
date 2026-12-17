// Frequencies are in Hz. All heat maps are row-major, low frequency first.
export const tau=2*Math.PI
export const vec=(n,f)=>Float64Array.from({length:n},(_,i)=>f(i))
export const avg=x=>x.reduce((a,b)=>a+b,0)/Math.max(1,x.length)
export const sd=x=>{const m=avg(x);return Math.sqrt(avg(x.map(t=>(t-m)**2)))}
export const zscore=x=>{const m=avg(x),d=sd(x)||1;return x.map(t=>(t-m)/d)}
export const median=x=>{const a=Array.from(x).sort((a,b)=>a-b);return (a[(a.length-1)>>1]+a[a.length>>1])/2}
export function corr(x,y){
  const a=zscore(x),b=zscore(y)
  return avg(a.map((v,i)=>v*b[i]))
}
export function fft(re,im,inv=false){
  const n=re.length
  if(!n||(n&(n-1))||im.length!==n)throw Error('FFT length')
  for(let i=1,j=0;i<n;i++){
    let k=n>>1
    for(;j&k;k>>=1)j^=k
    j^=k
    if(i<j){let u=re[i];re[i]=re[j];re[j]=u;u=im[i];im[i]=im[j];im[j]=u}
  }
  for(let m=2;m<=n;m*=2){
    const a=(inv?1:-1)*tau/m,c=Math.cos(a),s=Math.sin(a)
    for(let i=0;i<n;i+=m){
      let u=1,v=0
      for(let j=i;j<i+m/2;j++){
        const k=j+m/2,r=re[k]*u-im[k]*v,q=re[k]*v+im[k]*u
        re[k]=re[j]-r;im[k]=im[j]-q;re[j]+=r;im[j]+=q
        const old=u;u=u*c-v*s;v=old*s+v*c
      }
    }
  }
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
const size=n=>2**Math.ceil(Math.log2(Math.max(2,n)))
function power(x,fs,n){
  const a=new Float64Array(n),b=new Float64Array(n),m=avg(x)
  let scale=0
  for(let i=0;i<x.length;i++){
    const w=.5-.5*Math.cos(tau*i/(x.length-1))
    a[i]=(x[i]-m)*w;scale+=w*w
  }
  fft(a,b)
  return vec(n/2+1,i=>(a[i]**2+b[i]**2)*(i===0||i===n/2?1:2)/(fs*scale))
}
export function psd(x,fs,seconds=0,limit=4){
  const len=seconds?Math.min(x.length,Math.round(fs*seconds)):x.length
  if(len<4)return {df:0,power:[],count:0}
  const n=size(Math.max(len,fs*60)),p=new Float64Array(Math.min(n/2+1,1+Math.floor(n*limit/fs)))
  let count=0
  for(let j=0;j+len<=x.length;j+=Math.max(1,len>>1)){
    const spec=power(x.slice(j,j+len),fs,n)
    for(let i=0;i<p.length;i++)p[i]+=spec[i]
    count++
  }
  return {df:fs/n,power:Array.from(p,v=>v/count),count}
}
const grid=(h,w)=>Array.from({length:h},()=>Array(w).fill(0))
const f0=.4,f1=3.4,bins=61
export function stft(x,fs){
  const len=Math.min(x.length,Math.round(8*fs)),n=size(Math.max(len,fs*20))
  const cols=Math.max(2,Math.min(240,Math.round((x.length-len)/fs*4)+1)),out=grid(bins,cols)
  for(let j=0;j<cols;j++){
    const start=Math.round((x.length-len)*j/(cols-1)),p=power(x.slice(start,start+len),fs,n)
    for(let i=0;i<bins;i++)out[i][j]=p[Math.round((f0+i*.05)*n/fs)]||0
  }
  return {out,lo:f0,hi:f1,left:len/2/fs,right:(x.length-len/2)/fs}
}
// Morlet CWT in Fourier space. Reassign complex coefficients by phase velocity.
export function wavelets(x,fs){
  const n=size(x.length+Math.ceil(fs*12)),offset=Math.floor((n-x.length)/2)
  const real=new Float64Array(n),imag=new Float64Array(n),m=avg(x)
  for(let j=0;j<n;j++){
    const i=Math.abs(j-offset)%(2*x.length-2)
    real[j]=x[i<x.length?i:2*x.length-2-i]-m
  }
  fft(real,imag)
  const cols=Math.min(256,x.length),cwt=grid(bins,cols),sync=grid(bins,cols),qi=grid(bins,cols)
  for(let i=0;i<bins;i++){
    const hz=f0+.05*i,u=new Float64Array(n),v=new Float64Array(n)
    for(let k=1;k<n/2;k++){
      const w=Math.exp(-.5*(6*(k*fs/n/hz-1))**2)
      u[k]=real[k]*w;v[k]=imag[k]*w
    }
    fft(u,v,true)
    for(let j=0;j<cols;j++){
      const k=offset+Math.round(j*(x.length-1)/(cols-1)),p=u[k]**2+v[k]**2
      cwt[i][j]=p
      if(p<1e-14)continue
      const omega=Math.atan2(v[k+1]*u[k]-u[k+1]*v[k],u[k+1]*u[k]+v[k+1]*v[k])*fs/tau
      const b=Math.round((omega-f0)/.05)
      if(b>=0&&b<bins){sync[b][j]+=u[k]/hz;qi[b][j]+=v[k]/hz}
    }
  }
  for(let i=0;i<bins;i++)for(let j=0;j<cols;j++)sync[i][j]=sync[i][j]**2+qi[i][j]**2
  return {cwt,sync,lo:f0,hi:f1}
}
export function analytic(x,fs){
  const n=size(x.length+Math.min(x.length,Math.ceil(4*fs))),off=Math.floor((n-x.length)/2)
  const re=vec(n,j=>{const k=Math.abs(j-off)%(2*x.length-2);return x[k<x.length?k:2*x.length-2-k]}),im=new Float64Array(n)
  fft(re,im)
  for(let i=1;i<n;i++)if(i!==n/2){const k=i<n/2?2:0;re[i]*=k;im[i]*=k}
  fft(re,im,true)
  const a=vec(x.length,i=>Math.hypot(re[i+off],im[i+off])),phase=vec(x.length,i=>Math.atan2(im[i+off],re[i+off]))
  const hz=vec(x.length,i=>{const j=Math.min(i+1,x.length-1),p=phase[j]-phase[j-1];return Math.atan2(Math.sin(p),Math.cos(p))*fs/tau})
  return {a,hz,phase}
}
// Natural cubic envelope with reflected extreme values at both ends.
function envelope(x,sign){
  const k=[]
  for(let i=1;i<x.length-1;i++)if(sign*(x[i]-x[i-1])>0&&sign*(x[i]-x[i+1])>=0)k.push(i)
  if(k.length<2)return null
  const y=k.map(i=>x[i])
  k.unshift(-k[0]);k.push(2*(x.length-1)-k.at(-1))
  y.unshift(y[0]);y.push(y.at(-1))
  const a=new Float64Array(k.length),d=a.slice()
  for(let i=1;i<k.length-1;i++){
    const u=k[i]-k[i-1],v=k[i+1]-k[i],t=2*(u+v)-u*a[i-1]
    a[i]=v/t;d[i]=(6*((y[i+1]-y[i])/v-(y[i]-y[i-1])/u)-u*d[i-1])/t
  }
  for(let i=k.length-2;i>0;i--)d[i]-=a[i]*d[i+1]
  let j=0
  return vec(x.length,i=>{
    while(k[j+1]<i)j++
    const h=k[j+1]-k[j],b=(i-k[j])/h,u=1-b
    return u*y[j]+b*y[j+1]+h*h/6*((u**3-u)*d[j]+(b**3-b)*d[j+1])
  })
}
export function emd(x,count=5,gain=1){
  const modes=[],base=sd(x)
  let residual=x.slice()
  for(let k=0;k<count;k++){
    let z=residual
    for(let j=0;j<3;j++){
      const u=envelope(z,1),l=envelope(z,-1)
      if(!u||!l)return modes
      z=z.map((v,i)=>v-gain*(u[i]+l[i])/2)
    }
    if(sd(z)<Math.max(1e-10,base*1e-5))break
    modes.push(z);residual=residual.map((r,i)=>r-z[i])
  }
  return modes
}
// Two distinct sifting stages: carrier IMFs, then the amplitude IMFs of each.
// Soft bilinear bins deposit envelope power, never carrier power repeated per AM.
function deposit(out,r,c,w){
  const a=Math.floor(r),b=Math.floor(c)
  for(let j=a;j<=a+1;j++)for(let k=b;k<=b+1;k++)
    if(out[j]&&k>=0&&k<out[j].length)out[j][k]+=w*(1-Math.abs(r-j))*(1-Math.abs(c-k))
}
export function hilbertMaps(x,fs,gains=[1,1]){
  const cols=Math.min(256,x.length),hht=grid(bins,cols),hhsa=grid(61,bins)
  const modes=emd(x,5,gains[0]),edge=Math.round(fs*.75)
  for(const mode of modes){
    const {a,hz}=analytic(mode,fs)
    for(let i=edge;i<x.length-edge;i++)deposit(hht,(hz[i]-f0)/.05,(cols-1)*i/(x.length-1),a[i]**2)
    for(const env of emd(a,4,gains[1])){
      const b=analytic(env,fs)
      for(let i=edge;i<x.length-edge;i++)if(a[i]>1e-6&&b.hz[i]>0)
        deposit(hhsa,b.hz[i]*100,(hz[i]-f0)/.05,b.a[i]**2)
    }
  }
  return {hht,hhsa,lo:f0,hi:f1,modes:modes.map(v=>Array.from(v))}
}
