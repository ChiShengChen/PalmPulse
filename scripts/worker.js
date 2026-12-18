// Generated worker is scoped to this deployment. Never cache user input or other origins.
const prefix='palmpulse:'+self.registration.scope+':'
const name=prefix+VERSION
const absolute=s=>new URL(s,self.registration.scope).href
const files=new Set(ASSETS.map(absolute))
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const store=await caches.open(name)
  await store.addAll([...files].map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==name)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const u=new URL(e.request.url)
  if(u.origin!==self.location.origin)return
  if(e.request.mode==='navigate'&&[absolute('./'),absolute('index.html')].includes(u.origin+u.pathname)){
    e.respondWith((async()=>{
      const hit=await (await caches.open(name)).match(absolute('index.html'))
      try{return await fetch(e.request)}catch{return hit||Response.error()}
    })())
  }else if(files.has(u.href)){
    e.respondWith(caches.open(name).then(cache=>cache.match(e.request)).then(x=>x||fetch(e.request)))
  }
})
