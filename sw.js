const version = 'kindling-shell-5'
const root = self.registration.scope
const assets = ['./','index.html','app.css','theme.js','app.js','device.js','icons.js','app.webmanifest',
  'fonts/newsreader.woff2','fonts/dm-sans.woff2','icons/mark.svg','icons/192.png','icons/512.png',
  'icons/mask.png','art/01.webp','art/prints.webp','art/10.webp',
  ...Array.from({length:8},(_,i)=>'art/plate'+(i+1)+'.webp')].map(p=>new URL(p,root).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const shell = await caches.open(version)
  await shell.addAll(assets.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys()) if (key.startsWith('kindling-shell-') && key!==version) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const request = event.request
  const url = new URL(request.url)
  url.hash = ''
  if (request.mode==='navigate') url.search = ''
  if (request.method!=='GET' || !assets.includes(url.href)) return
  event.respondWith(caches.open(version).then(async shell=>(await shell.match(url.href)) || fetch(request)))
})
self.addEventListener('push',event=>{
  const data = event.data?.json()
  if (!data || !/^\d{4}-\d\d-\d\d$/.test(data.date) || !(Date.parse(data.publishAt)<=Date.now())) return
  event.waitUntil(self.registration.showNotification(data.title,{
    body:'Today’s Kindling deck is ready.', icon:new URL('icons/192.png',root).href,
    tag:'kindling-'+data.date,data:{date:data.date}
  }))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const url = root+'#read/'+event.notification.data.date
  event.waitUntil((async()=>{
    const tabs = await self.clients.matchAll({type:'window',includeUncontrolled:true})
    const tab = tabs.find(t=>t.url.startsWith(root))
    if (tab) {
      tab.postMessage({open:event.notification.data.date})
      try { await tab.focus() } catch { /* Some clients block window activation. */ }
    } else await self.clients.openWindow(url)
  })())
})
