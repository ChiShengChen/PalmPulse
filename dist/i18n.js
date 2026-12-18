import {english} from './en.js'

// Translate at the presentation boundary. The worker, quality checks, site IDs
// and numeric exports always use the same data, regardless of the UI language.
const containsText=/[\p{Script=Han}，、。]/u
const escapePattern=s=>s.replace(/[.*+?^$(){}[\]\\]/g,'\\$&')
const phrases=new RegExp(Object.keys(english).sort((a,b)=>b.length-a.length).map(escapePattern).join('|'),'gu')
let language='zh-Hant'

function formatMessage(s){
  // Sentence templates whose word order depends on the locale.
  let match=/^較參考值 86 (高|低) (.+) BPM$/.exec(s)
  if(match)return match[2]+' BPM '+(match[1]==='高'?'above':'below')+' the 86 BPM reference'
  match=/^([A-D])(?:、([A-D]))? 區訊號不足$/.exec(s)
  if(match)return 'Weak signal in '+match[1]+(match[2]?' and '+match[2]:'')
  match=/^([A-D]) 區過小。/.exec(s)
  if(match)return 'Region '+match[1]+' '+english[s.slice(2)]
  match=/^(A、B|A|B) 區有效像素不足。/.exec(s)
  if(match)return 'Too few valid pixels in '+match[1].replace('、',' and ')+'. Choose evenly lit skin or check the skin filter.'
  match=/^第\s*(\d+)\s*列需有時間和振幅兩個數字。$/.exec(s)
  if(match)return 'Row '+match[1]+' must contain two numbers for time and amplitude.'
  // Other messages join catalog phrases with changing counts, times or units.
  // Match complete phrases first so shorter labels cannot split a sentence.
  return s.replace(phrases,key=>' '+english[key]+' ')
    .replace(/[ \t　]+/g,' ').replace(/ +([.,%])/g,'$1')
    .replace(/ *\n */g,'\n').trim()
}

export function translate(value,locale=language){
  if(locale!=='en'||typeof value!=='string'||!containsText.test(value))return value
  const key=value.trim()
  const result=Object.hasOwn(english,key)?english[key]:formatMessage(key)
  return value.replace(key,()=>result)
}

export function localize(key,value){return translate(value)}
export function locale(){return language}
export function resolveLanguage(query,saved,browser){
  for(const tag of [query,saved,browser]){
    if(/^en(?:-|$)/i.test(tag))return 'en'
    if(/^zh(?:-|$)/i.test(tag))return 'zh-Hant'
  }
  return 'zh-Hant'
}

// Live traces, dialogs, help, option lists and SVG labels share the same
// reversible text binding. Never replace DOM elements, editable values or HTML.
const attrs=['aria-label','aria-description','aria-valuetext','title','placeholder','alt','label','data-name']
export function bindLanguage(doc,Observer){
  const originals=new WeakMap()
  const root=doc.documentElement
  const config={subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs}
  function apply(node,key){
    const current=key?node.getAttribute(key):node.data
    const memory=originals.get(node)
    const last=memory?.get(key)
    if(!last&&(language!=='en'||!current||!containsText.test(current)))return
    const source=last&&last.rendered===current?last.source:current
    const rendered=translate(source)
    if(source!==rendered){
      if(!memory)originals.set(node,new Map())
      originals.get(node).set(key,{source,rendered})
    }else memory?.delete(key)
    if(current===rendered)return
    if(key)node.setAttribute(key,rendered)
    else node.data=rendered
  }
  function visit(node){
    if(node.nodeType===3){apply(node,'');return}
    if(node.nodeType!==1||node.matches('script,style,noscript,code,textarea,[translate="no"]'))return
    for(const attr of attrs)if(node.hasAttribute(attr))apply(node,attr)
    if(node.matches('meta[name="description"]'))apply(node,'content')
    for(const child of node.childNodes)visit(child)
  }
  const observer=new Observer(records=>{
    observer.disconnect()
    try{
      for(const record of records){
        if(record.type==='attributes')apply(record.target,record.attributeName)
        else if(record.type==='characterData')apply(record.target,'')
        else for(const node of record.addedNodes)visit(node)
      }
    }finally{observer.observe(root,config)}
  })
  return next=>{
    observer.disconnect()
    language=next
    root.lang=next
    visit(root)
    if(next==='en')observer.observe(root,config)
  }
}

export function setupLanguage(){
  const button=document.getElementById('language')
  const render=bindLanguage(document,MutationObserver)
  const url=new URL(location.href),storageKey='palmpulse.language'
  let saved
  try{saved=localStorage.getItem(storageKey)}catch{/* Storage is optional for local files. */}
  function select(next){
    render(next)
    const en=next==='en'
    button.lang=en?'zh-Hant':'en'
    button.textContent=en?'繁中':'English'
    button.title=en?'切換至繁體中文':'Switch to English'
    button.setAttribute('aria-label',button.title)
  }
  select(resolveLanguage(url.searchParams.get('lang'),saved,navigator.language))
  button.onclick=()=>{
    select(language==='en'?'zh-Hant':'en')
    try{localStorage.setItem(storageKey,language)}catch{/* Private browsing. */}
    try{
      const current=new URL(location.href)
      current.searchParams.set('lang',language)
      history.replaceState(history.state,'',current.href)
    }catch{/* Some file viewers do not allow URL changes. */}
    window.dispatchEvent(new Event('palmpulse-language'))
  }
}
