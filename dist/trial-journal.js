import {words,fmt} from './studio-plots.js'
import {btn,note,card,metric,table} from './studio-view.js'
import {median} from './spectral.js'
const t=words,key='palmpulse.usability.v7'
const tasks=()=>[
  ['map',t('找到光線干擾','Find flicker'),t('在五區地圖選擇有光線干擾的 10 秒片段。','Choose the 10 s segment affected by flicker on the five-region map.')],
  ['edit',t('找到峰值編輯器','Find the peak editor'),t('在分析頁開啟「校閱峰值」。','Open Edit peaks in Analyze.')],
  ['view',t('篩選相機視角','Filter a camera view'),t('在驗證頁只看正面相機的資料。','Show only the front camera on the validation page.')]
]
const scale=()=>[t('中止','Stopped'),t('困難','Difficult'),t('普通','Fair'),t('容易','Easy')]
export function journalRows(storage){
  const raw=JSON.parse(storage.getItem(key)||'[]')
  if(!Array.isArray(raw))throw Error('storage')
  return raw.slice(-100).filter(v=>v&&tasks().some(([k])=>v.task===k)&&
    /^\d{4}-\d\d-\d\d$/.test(v.day)&&Number.isFinite(v.seconds)&&v.seconds>=0&&
    [0,1,2,3].includes(v.rating)&&['en','zh'].includes(v.lang))
    .map(({day,task,seconds,rating,lang})=>({day,task,seconds,rating,lang}))
}
export function createJournal(go,render,save,d,lab,api){
  let active=null,confirm=false
  function panel(){
    let records=[]
    try{records=journalRows(localStorage)}catch{return note(t('無法讀取本機試用紀錄。','Local trial log unavailable.'))}
    const ready=!active&&api.video().demo
    const done=records.filter(x=>x.rating)
    const items=tasks().map(([k,label],j)=>btn('journal:'+k,(j+1)+' · '+label,false,ready?'':'disabled')).join('')
    return card(t('操作測試 · 自願記錄','Usability tasks · opt in'),
      note(t('選一個任務開始計時。完成後選難易度才會存到此裝置。中止也可選擇不留紀錄。','Choose a task to start timing. Rate the task to save on this device. You can stop or discard any attempt.'))+
      '<div class="ps-switch">'+items+'</div>'+
      (!api.video().demo?note(t('請重新開啟示範頁再測試，保留目前的影片。','Open a fresh demo tab to test without replacing this video.')):'')+
      note(t('最多保留 100 筆，只有 UTC 日期、介面語言、任務、耗時與難易度。不存影像、訊號或身分。計時包含切到其他分頁的時間。','Up to 100 entries with UTC date, language, task, elapsed time and rating. No images, signals or identity. Time includes background tabs.')))+
      card(t('本機試用紀錄','On this device'),metric([[t('嘗試','Attempts'),records.length],[t('完成','Completed'),done.length],
        [t('使用日數','Days'),new Set(records.map(x=>x.day)).size],[t('完成中位數','Median time'),done.length?fmt(median(done.map(x=>x.seconds)))+' s':'—']])+
        (records.length?table([t('日期','Date'),t('任務','Task'),'s',t('難易度','Rating')],records.slice(-10).reverse().map(r=>
          [r.day,tasks().find(([k])=>k===r.task)[1],fmt(r.seconds),scale()[r.rating]]))+
          '<div class="ps-switch">'+btn('journal:json',t('匯出 JSON','Export JSON'))+
          btn('journal:clear',confirm?t('再次按下刪除','Confirm deletion'):t('清空紀錄','Clear log'))+
          (confirm?btn('journal:cancel',t('取消','Cancel')):'')+'</div>':'')+
          note(t('同一人可以多次嘗試。這是操作紀錄，無法取代長期使用者研究。','One person may repeat tasks. This log records practice and does not establish long-term usability.')))
  }
  function banner(){
    if(!active)return ''
    const prompt=tasks().find(([k])=>k===active.task)[2]
    return '<div class="v7-task" role="status"><b>'+(!active.done?prompt:t('完成','Completed')+' · '+fmt(active.seconds)+' s')+
      '</b><div class="ps-switch">'+(active.done?[1,2,3].map(i=>btn('journal:'+i,scale()[i])).join(''):
        btn('journal:0',t('記錄中止','Log stop')))+btn('journal:discard',t('放棄且不記錄','Discard'))+'</div></div>'
  }
  function observe(event){
    if(!active||active.done)return
    if(event===({map:'part:2',edit:'desk:edit',view:'vview:front'})[active.task]){
      active.done=true
      active.seconds=Math.round((performance.now()-active.started)/10)/100
    }
  }
  function action(arg){
    if(arg==='json')return save('usability.json',{version:'7.0',attempts:journalRows(localStorage)})
    if(arg==='clear'){
      if(confirm){localStorage.removeItem(key);confirm=false}else confirm=true
      return render()
    }
    confirm=false
    if(arg==='cancel')return render()
    if(tasks().some(([k])=>k===arg)){
      if(active||!api.video().demo)return
      active={task:arg,started:performance.now(),lang:t('zh','en')}
      if(arg==='map')return go('explore')
      if(arg==='edit')return go('analysis')
      lab.source='public';lab.view='all';lab.state='all'
      return render()
    }
    if(!active)return
    if(arg!=='discard'){
      if(!/^[0-3]$/.test(arg)||Boolean(+arg)!==!!active.done)return
      const item={day:new Date().toISOString().slice(0,10),task:active.task,lang:active.lang,
        seconds:active.seconds??Math.round((performance.now()-active.started)/10)/100,rating:+arg}
      localStorage.setItem(key,JSON.stringify([...journalRows(localStorage),item].slice(-100)))
    }
    active=null;lab.source='log';d.study='trial'
    go('research')
  }
  return {panel,observe,banner,action}
}
