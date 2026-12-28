const version = 'kindling-shell-13'
const root = self.registration.scope
const assets = ['./','index.html','app.css','theme.js','app.js','device.js','store.js','listen.js','icons.js','app.webmanifest',
  'fonts/newsreader.woff2','fonts/dm-sans.woff2','icons/mark.svg','icons/192.png','icons/512.png',
  'icons/mask.png','art/01.webp','art/prints.webp','art/10.webp',
  ...Array.from({length:8},(_,i)=>'art/plate'+(i+1)+'.webp'),
  'math/katex.min.js','math/katex.min.css',...['AMS-Regular','Caligraphic-Bold','Caligraphic-Regular','Fraktur-Bold',
  'Fraktur-Regular','Main-Bold','Main-BoldItalic','Main-Italic','Main-Regular','Math-BoldItalic','Math-Italic',
  'SansSerif-Bold','SansSerif-Italic','SansSerif-Regular','Script-Regular','Size1-Regular','Size2-Regular',
  'Size3-Regular','Size4-Regular','Typewriter-Regular'].map(font=>'math/KaTeX_'+font+'.woff2')].map(p=>new URL(p,root).href)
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
  const research = data.research===true
  event.waitUntil(self.registration.showNotification(data.title,{
    body:research?'New in-depth decks are ready.':'Today’s Kindling deck is ready.', icon:new URL('icons/192.png',root).href,
    tag:'kindling-'+(research?'research-':'')+data.date,data:{date:data.date,hash:research?'research':'read/'+data.date}
  }))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const hash = event.notification.data.hash ?? 'read/'+event.notification.data.date
  const url = root+'#'+hash
  event.waitUntil((async()=>{
    const tabs = await self.clients.matchAll({type:'window',includeUncontrolled:true})
    const tab = tabs.find(t=>t.url.startsWith(root))
    if (tab) {
      tab.postMessage({hash})
      try { await tab.focus() } catch { /* Some clients block window activation. */ }
    } else await self.clients.openWindow(url)
  })())
})
