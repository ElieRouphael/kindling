const bytes = str => Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0))
let db, pair, spki, id
let vapid
function storage(action, key, value) {
  return new Promise((ok,fail)=>{
    const tx = db.transaction('vault',action === 'get' ? 'readonly' : 'readwrite')
    const store = tx.objectStore('vault')
    const request = action === 'get' ? store.get(key) : store[action](value,key)
    tx.oncomplete = () => ok(request.result)
    tx.onabort = () => fail(tx.error)
  })
}
export async function connect() {
  db = await new Promise((ok,fail)=>{
    const r = indexedDB.open('kindling-v1',1)
    r.onupgradeneeded = () => r.result.createObjectStore('vault')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fail(r.error)
  })
  pair = await storage('get','pair')
  if (!pair) {
    const generated = await crypto.subtle.generateKey({
      name:'RSA-OAEP',hash:'SHA-256',modulusLength:3072,
      publicExponent:new Uint8Array([1,0,1])
    },false,['encrypt','decrypt'])
    try { await storage('add','pair',generated) } catch { /* Another tab may have registered first. */ }
    pair = await storage('get','pair')
  }
  const key = await crypto.subtle.exportKey('spki',pair.publicKey)
  spki = btoa(String.fromCharCode(...new Uint8Array(key)))
  id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',key)).slice(0,16),
    n=>n.toString(16).padStart(2,'0')).join('')
  return id
}

async function decrypt(name,env) {
  if (env.v !== 1 || !env.keys?.[id]) throw Error('unpaired')
  const raw = await crypto.subtle.decrypt({name:'RSA-OAEP'},pair.privateKey,bytes(env.keys[id]))
  const aes = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
  const additionalData = new TextEncoder().encode('kindling:v1:'+name)
  const data = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(env.iv),additionalData},aes,bytes(env.box))
  return JSON.parse(new TextDecoder().decode(data))
}

// Only store authenticated ciphertext. Never replace a good cache with a failed fetch.
// Search, saved cards and review open many decks at once, so they take the copy on the phone when there is one.
export async function read(name,saved=false) {
  let env = saved ? await storage('get',name) : null
  if (!env) try {
    const options = {cache:'no-store',signal:AbortSignal.timeout(6000)}
    const res = await fetch('./library/'+name+'.json', options)
    if (!res.ok) throw Error(res.status === 404 ? 'missing' : 'network')
    env = await res.json()
  } catch (error) {
    env = await storage('get',name)
    if (!env) throw error
  }
  const parsed = await decrypt(name,env)
  await storage('put',name,env)
  return parsed
}

export async function setupPush() {
  try {
    const res = await fetch('./library/config.json',{cache:'no-store',signal:AbortSignal.timeout(4500)})
    if (res.ok) {
      vapid = (await res.json()).vapid
      await storage('put','vapid',vapid)
    }
  } catch { vapid = await storage('get','vapid') }
}
export function pushSupport() {
  return !!(vapid && 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator)
}
export async function subscription() {
  if (!pushSupport()) return null
  return (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
}
export async function togglePush() {
  if (!pushSupport()) throw Error('Push is unavailable here.')
  if (Notification.permission === 'default') await Notification.requestPermission()
  if (Notification.permission !== 'granted') throw Error('Allow notifications in Chrome’s site settings first.')
  const sw = await navigator.serviceWorker.ready
  const existing = await sw.pushManager.getSubscription()
  if (existing) { await existing.unsubscribe(); return false }
  await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(vapid)})
  return true
}
export async function registration() {
  return JSON.stringify({spki,push:(await subscription())?.toJSON() || null})
}
