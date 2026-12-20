import {words,fmt,safe,colors,traces,heat,cascade,orbit,river,scatter} from './studio-plots.js'
import {agreement} from './studio-math.js'
import {ecgAudit} from './ecg-audit.js'
import {evidence} from './studio-evidence.js'
const t=words
export const btn=(a,title,on=false,extra='')=>`<button type="button" data-do="${a}" ${on?'aria-pressed="true"':''} ${extra}>${title}</button>`
export const bar=(items,active,tag='tab')=>'<div class="ps-switch">'+items.map(([k,l])=>btn(tag+':'+k,l,k===active)).join('')+'</div>'
export const card=(title,body,cls='')=>`<section class="ps-card ${cls}"><h2>${title}</h2>${body}</section>`
export const note=v=>'<p class="ps-note">'+v+'</p>'
export const row=(a,b)=>'<div class="ps-row"><span>'+a+'</span><span>'+b+'</span></div>'
export const metric=(pairs)=>'<dl class="ps-metrics">'+pairs.map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
export const table=(header,rows)=>'<div class="ps-table"><table><thead><tr>'+header.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(line=>'<tr>'+line.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
export const opt=(items,active)=>items.map(([k,v])=>`<option value="${safe(k)}" ${k===active?'selected':''}>${safe(v)}</option>`).join('')
export const range=(id,min,max,value,step=1)=>`<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${({psBeat:t('逐拍游標','Beat cursor'),psYaw:t('轉向','Rotation'),psTilt:t('傾斜','Tilt'),psCut:t('品質門檻','Quality threshold'),psMoment:t('影片時間','Video time'),psIndex:t('區間','Segment')})[id]}">`
export const legend=labels=>'<div class="ps-legend">'+labels.map((v,k)=>'<span><i style="background:'+colors[k]+'"></i>'+v+'</span>').join('')+'</div>'
export const axis=(x,y)=>row(x,y)
export const timing=t=>fmt(t,2)+' s'
export const chartNames=()=>[['carpet',t('逐拍熱圖','Beat carpet')],['waterfall',t('3D 瀑布','Waterfall')],['shape',t('形態分布','Morphology')],['river',t('諧波河流','Harmonics')],['orbit',t('相位軌跡','Phase orbit')],['matrix',t('相似矩陣','Similarity')]]
export function beatChart(d){
  const {m,stats:v,beat:i,chart}=d,b=m.beats[i],n=m.beats.length
  d.targets=null
  if(!v)return ''
  const ordinal=idx=>'#'+m.beats[idx].ordinal
  const name=chartNames().find(r=>r[0]===chart)[1]
  let figure='',control='',axisText='',detail=''
  if(chart==='carpet'||chart==='matrix'){
    const matrix=chart==='matrix',data=heat(name,matrix?v.similarity:v.x,i,matrix)
    figure=data.html
    axisText=axis(matrix?t('橫縱軸均為採用拍','Both axes · retained beats'):t('橫軸 · 正規化單拍 0–100%','x · normalized cycle 0–100%'),ordinal(0)+' → '+ordinal(n-1))
    detail=note((matrix?t('相關係數','Pearson r'):t('相對振幅','Relative amplitude'))+' · '+fmt(data.lo,2)+' <span class="ps-ramp"></span> '+fmt(data.hi,2))
    if(matrix){
      const matches=v.similarity[i].map((score,k)=>({score,k})).filter(v=>v.k!==i).sort((a,b)=>b.score-a.score)
      detail+=row(t('最接近','Closest')+' '+ordinal(matches[0].k)+' · '+fmt(matches[0].score,3),btn('beat:'+matches.at(-1).k,t('看差異最大拍','Most dissimilar')+' '+ordinal(matches.at(-1).k)))
    }
  }else if(chart==='waterfall'){
    figure=cascade(v.x,i,d.yaw,d.tilt)
    axisText=axis(t('橫軸 · 拍內時間','x · cycle'),t('深度 · 拍序　高度 · 振幅','Depth · order, height · amplitude'))
    detail=`<div class="ps-twin"><label>${t('轉向','Rotation')}${range('psYaw',-32,32,d.yaw)}</label><label>${t('傾斜','Tilt')}${range('psTilt',20,50,d.tilt)}</label></div>`
  }else if(chart==='shape'){
    control=bar([['pca','PCA'],['umap','UMAP']],d.layout,'projection')
    const pca=d.layout==='pca',points=pca?v.coord.xy:v.umap()
    const s=scatter(name,[{points,color:colors[0]}],[],i)
    figure=s.html;d.targets=s.points
    axisText=axis(pca?'PC1 · '+fmt(100*v.coord.variance[0])+'%':'UMAP 1',pca?'PC2 · '+fmt(100*v.coord.variance[1])+'%':'UMAP 2')
    detail=note(t('每一點是一個採用拍。點選可比較原始形狀。投影只反映本次樣本。','Each dot is one retained beat. Tap to compare shapes. Coordinates are specific to this recording.'))
  }else if(chart==='river'){
    if(!v.maxOrder)return note(t('時間戳不穩，已停用逐拍諧波。','Harmonics require reliable timestamps.'))
    figure=river(v.power,i)
    axisText=axis(ordinal(0)+' → '+ordinal(n-1),t('單拍能量占比','Within-beat energy')+' · 0–100%')
    detail=legend(v.power[i].map((a,j)=>'H'+(j+1)+' '+fmt(a)+'%'))+note(t('依各拍原始取樣數限制可比較的階數。顯示正規化波形能量，與 Cₙ 的基線比值不同。','Order is limited by the original samples per beat. Normalized shape energy differs from baseline ratios Cₙ.'))
  }else{
    if(d.r.approx||d.r.missing?.length)return note(t('時間戳不穩，已停用相位軌跡。','Phase withheld for uncertain timing.'))
    figure=orbit(name,v.orbit,i)
    axisText=axis(t('實部 · 濾波波形','Real · filtered'),t('虛部 · Hilbert 轉換','Imaginary · Hilbert'))
    detail=note(t('藍色為其他拍，金點為目前這一拍的起點。','Blue shows other beats. Gold marks the start of this beat.'))
  }
  return `<div class="ps-duo">
    ${card(name,control+'<div id="psFigure" class="ps-touch">'+figure+'</div>'+axisText+detail)}
    ${card(t('單拍對照','Compare beats')+' · '+ordinal(i),legend([t('所選拍','Selected'),t('中位拍','Median')])+
      traces('Beat '+ordinal(i),[[b.shape,colors[0],2.7],[m.mean,colors[1],1.7,true]],null,170)+axis('0%', '100%')+
      metric([[t('拍長','Duration'),fmt(b.ms,0)+' ms'],[t('上升','Rise'),fmt(b.crest,0)+' ms'],[t('相似度','Pearson r'),fmt(b.corr,3)]])+
      row(t('位置','Position')+' · '+timing(b.start),d.r.id==='video'?btn('jump',t('回到影片','Open video')):t('半高寬','Width')+' '+fmt(b.width,0)+' ms')+
      note(t('畫面只排列通過品質檢查的心搏，編號跳號表示中間有拍被排除。','Only retained beats are displayed. Gaps in beat numbers indicate exclusions.')))}
    </div>`
}
export function beatView(d){
  if(!d.stats)return note(t('這段訊號沒有足夠的可靠單拍。請更換資料，或回到分區圖檢查訊號。','Too few reliable beats. Check the region map or select another source.'))
  const beat=d.m.beats[d.beat]
  return bar(chartNames(),d.chart,'chart')+
    `<div class="ps-guide"><div id="psSeekPlot">${traces('PPG',[[d.m.guide,colors[0]]],beat.start*d.r.fs/d.r.x.length,88)}</div>
    <div class="ps-cursor">${btn('prev','−',false,'aria-label="'+t('上一拍','Previous beat')+'"')}${range('psBeat',0,d.m.beats.length-1,d.beat)}${btn('next','+',false,'aria-label="'+t('下一拍','Next beat')+'"')}<output id="psWhen">#${beat.ordinal} · ${timing(beat.start)}</output></div></div><div id="psCharts">${beatChart(d)}</div>`
}
export function agreementPlot(data,title,scope){
  const x=data
  const graph=x.n?scatter(title,[{points:x.xy,color:colors[0]}],[
    ...((x.limits||[]).map(y=>({y,color:colors[2]}))),{y:x.bias,color:colors[1]}]):null
  return card(title,(graph?graph.html+axis(t('橫軸 · 兩法平均 BPM','x · mean BPM'),t('縱軸 · 估值 − 參考 BPM','y · estimate − reference BPM'))+
    metric([['n',x.n],['MAE',fmt(x.mae,2)],['Bias',fmt(x.bias,2)]]):note(t('沒有可用配對。','No eligible pairs.')))+
    (x.limits?note(t('橘線 · 一致性界限','Orange · limits of agreement')+' '+x.limits.map(v=>fmt(v,2)).join(' – ')+' BPM'):'')+note(scope))
}
export function evidenceView(d){
  const data=evidence[d.ref],idx=d.cut,series=Object.values(data.curves).map((arr,k)=>({
    color:colors[k],points:arr.filter(v=>v[1]).map(v=>[100*v[1]/evidence.n,v[2]])}))
  const p=scatter('Coverage × MAE',series,[],-1,true)
  const curve=card(t('通過率與誤差','Coverage vs. error'),legend(['R','G','RGB'])+p.html+
    axis(t('橫軸 · 通過率 %','x · coverage %'),t('縱軸 · MAE (BPM)','y · MAE (BPM)'))+
    row(t('品質門檻','Score cutoff'),fmt(idx*.05,2))+range('psCut',0,19,idx)+
    table([t('通道','Method'),t('通過','Kept'),'%','MAE'],Object.entries(data.curves).map(([label,a])=>[label,a[idx][1],fmt(a[idx][1]*100/evidence.n),fmt(a[idx][2],2)]))+
    note(t('每個點代表一種門檻。只計通過片段的誤差。分母為全部 1,176 段。','Each point represents a cutoff. Error is conditional on acceptance. Coverage uses all 1,176 windows.')))
  const plot=agreementPlot(agreement(data.pairs),'Bland–Altman · RGB ≥ 0.70',
    t('固定使用通過 0.70 的 95 段。同一受試者有重複觀測，界限僅描述樣本分布。','Fixed set of 95 windows at 0.70. Repeated observations per participant. Limits are descriptive.'))
  const interval=card(t('誤差範圍校準','Interval calibration'),
    row('RGB ≥ 0.70',evidence.calibrationIDs+' + '+evidence.testIDs+' IDs')+
    table([t('名目','Target'),'± BPM',t('涵蓋','Hits'),'%'],data.intervals.map(r=>[Math.round(r.nominal*100)+'%',fmt(r.radius,2),r.hits+' / '+r.total,fmt(100*r.hits/r.total)]))+
    note(t('6 人的 52 個通過段估計絕對誤差分位數，另 6 人的 43 段檢查涵蓋率。重用 4.1 留出組，不能套用到個人手機或手掌影片。','Absolute residual quantiles from 52 retained windows in six IDs, checked on 43 in six others. Reuses the 4.1 holdout. Not calibrated for an individual phone or palm video.')))
  const audit=card('BIDMC · PPG × ECG',
    row(t('有效參考時段','Eligible windows'),ecgAudit.eligible+' / '+ecgAudit.total)+
    table([t('方法','Method'),'n','MAE',t('共同 MAE','Shared')],['beat','spectral'].map((key,i)=>[i?t('頻譜','Spectral'):t('逐拍','Beat'),ecgAudit[key].n,fmt(ecgAudit[key].mae,3),fmt(ecgAudit.shared.mae[i],3)]))+
    note(t('53 筆監視器紀錄，424 分鐘。以同步 ECG 自動抓峰作為對照，共同通過 1,898 段。單位為 BPM，未驗證手掌影片。','53 monitor records, 424 minutes. Reference from automatic ECG peaks. 1,898 shared windows. Errors in BPM. Palm video remains untested.')))
  return bar([['target',t('發布心率','Published HR')],['qrs',t('ECG 標記重算','ECG annotations')]],d.ref,'ref')+
    '<div class="ps-duo">'+curve+plot+interval+audit+'</div>'+note('BUT PPG 2.0.0 · Nemcova et al. · doi:10.13026/tn53-8153 · CC BY 4.0 / BIDMC 1.0.0 · Pimentel et al. · doi:10.13026/C2208R · ODC-By 1.0')
}
