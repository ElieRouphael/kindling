// Everything personal stays on this phone, in localStorage. Nothing here holds deck text: a saved card is a
// reference to its deck, so a backup never contains the library.
const read = (key,empty)=>{ try { return JSON.parse(localStorage.getItem('kindling.'+key)) ?? empty } catch { return empty } }
const write = (key,value)=>localStorage.setItem('kindling.'+key,JSON.stringify(value))
const flag = (key,fallback)=>(localStorage.getItem('kindling.'+key) ?? fallback)==='on'

export const today = ()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date())
export const shift = (day,n)=>new Date(Date.parse(day+'T12:00Z')+n*864e5).toISOString().slice(0,10)
// A short fingerprint finds a saved card again if its deck is later reordered.
export function sig(text) {
  let a=0xdeadbeef, b=0x41c6ce57
  for (let i=0;i<text.length;i++) {
    const c=text.charCodeAt(i)
    a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677)
  }
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909)
  b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909)
  return (4294967296*(2097151&b)+(a>>>0)).toString(36)
}
const token = ()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(36).padStart(2,'0')).join('')

// Saved cards, notes and stashes.
export const saved = ()=>read('saved',{})
export const stashes = ()=>read('stashes',[])
export function keep(id,h) {
  const all=saved()
  if (all[id]) return
  all[id]={t:Date.now(),h}
  write('saved',all)
  enrol(id)
}
export function drop(id) {
  const all=saved(), cards=reviews()
  delete all[id]
  if (!cards[id]?.a) delete cards[id]
  write('saved',all); write('review',cards)
}
export function note(id,text) {
  const all=saved()
  if (!all[id]) return
  if (text.trim()) all[id].n=text.slice(0,2000); else delete all[id].n
  write('saved',all)
}
export function compose(heading,text,stash,id='own:'+token()) {
  const all=saved(), was=all[id]
  all[id]={t:Date.now(),s:stash?[stash]:[],...was,own:{heading:heading.trim().slice(0,160),text:text.trim().slice(0,2000)}}
  write('saved',all)
  enrol(id)
  return id
}
export function addStash(name) {
  const all=stashes(), id=token()
  all.push({id,name:name.trim().slice(0,60),t:Date.now()})
  write('stashes',all)
  return id
}
export function renameStash(id,name) {
  const all=stashes(), stash=all.find(s=>s.id===id)
  if (stash && name.trim()) { stash.name=name.trim().slice(0,60); stash.t=Date.now(); write('stashes',all) }
}
export function removeStash(id) {
  const cards=saved()
  for (const card of Object.values(cards)) if (card.s) card.s=card.s.filter(s=>s!==id)
  write('saved',cards)
  write('stashes',stashes().filter(s=>s.id!==id))
}
export function toggleStash(card,stash) {
  const all=saved(), entry=all[card]
  if (!entry) return
  const list=new Set(entry.s)
  if (list.has(stash)) list.delete(stash); else list.add(stash)
  entry.s=[...list]
  write('saved',all)
}

// Review: each right answer moves a card one step along, each miss sends it back to the start.
const steps = [1,3,7,14,30,60,120]
export const reviews = ()=>read('review',{})
export const termsOn = ()=>flag('terms','on')
export function enrol(id,auto=false) {
  const all=reviews()
  if (all[id]) return
  all[id]={b:0,due:shift(today(),1),...(auto?{a:1}:{})}
  write('review',all)
}
// A key term added on finishing a deck only counts while that setting is on, unless it was also saved.
const active = (id,card,kept)=>!card.a || kept[id] || termsOn()
export function due() {
  const all=reviews(), kept=saved(), day=today()
  return Object.keys(all).filter(id=>all[id].due<=day && active(id,all[id],kept)).sort((x,y)=>all[x].due.localeCompare(all[y].due) || x.localeCompare(y))
}
export function nextDue() {
  const all=reviews(), kept=saved()
  return Object.keys(all).filter(id=>active(id,all[id],kept)).map(id=>all[id].due).sort()[0]
}
export function grade(id,good) {
  const all=reviews(), card=all[id]
  if (!card) return
  card.b=good?Math.min(card.b+1,steps.length):0
  card.due=good?shift(today(),steps[card.b-1]):today()
  card.n=(card.n||0)+1
  write('review',all)
  bump('r')
}
export function forget(id) {
  const all=reviews()
  delete all[id]
  write('review',all)
}

// The day log counts what was done, never what was read.
export const days = ()=>read('days',{})
export function bump(field,by=1) {
  const all=days(), day=all[today()] ??= {}
  day[field]=(day[field]||0)+by
  write('days',all)
}
// A card counts once a day, however often it is opened.
export function seen(deck,pos) {
  const all=days(), now=today(), day=all[now] ??= {}
  const list=(day.v ??= {})[deck] ??= []
  if (list.includes(pos)) return false
  list.push(pos)
  day.c=(day.c||0)+1
  for (const key in all) if (key!==now) delete all[key].v
  write('days',all)
  return true
}
export const units = day=>(day?.c||0)+(day?.r||0)+(day?.q||0)
export const goals = [0,5,10,20,30]
export const goal = ()=>{ const value=read('goal',10); return goals.includes(value)?value:10 }
export const setGoal = value=>write('goal',goals.includes(value)?value:10)
export function goalStreak() {
  const all=days(), target=goal()
  if (!target) return 0
  let total=0, day=today()
  if (units(all[day])>=target) total++
  for (day=shift(day,-1);units(all[day])>=target;day=shift(day,-1)) total++
  return total
}

// Test questions: the last answer decides whether a question comes back in the daily quiz.
export const qlog = ()=>read('qlog',{})
export function answered(deck,n,right) {
  const all=qlog(), entry=all[deck+'?'+n] ??= {r:0,w:0}
  if (right) entry.r++; else entry.w++
  entry.ok=right?1:0
  entry.d=today()
  write('qlog',all)
}
// Records answers from before this log existed, without counting them twice.
export function recall(found) {
  const all=qlog(), keys=Object.keys(found).filter(key=>!all[key])
  if (!keys.length) return
  for (const key of keys) all[key]={r:found[key]?1:0,w:found[key]?0:1,ok:found[key]?1:0}
  write('qlog',all)
}
export const daily = ()=>read('daily',{})
export const setDaily = value=>write('daily',value)

// Where an unfinished deck was left.
export const progress = ()=>read('progress',{})
export function mark(id,i,n) {
  const all=progress()
  if (n) all[id]={i,n,t:Date.now()}; else delete all[id]
  write('progress',all)
}

export const rates = [['Slow',.85],['Normal',1],['Fast',1.2]]
export const rate = ()=>{ const value=read('rate',1); return rates.some(r=>r[1]===value)?value:1 }
export const setRate = value=>write('rate',value)
export const setTerms = on=>localStorage.setItem('kindling.terms',on?'on':'off')
// Whether cards show their plainer version when they carry one.
export const simple = ()=>flag('simple','off')
export const setSimple = on=>localStorage.setItem('kindling.simple',on?'on':'off')
// The best result of each course's final test.
export const tests = ()=>read('tests',{})
export function setTest(key,right,total) {
  const all=tests(), best=all[key]
  if (best && best.right/best.total>=right/total) return
  all[key]={right,total,d:today()}
  write('tests',all)
}
// The chosen voice belongs to this phone, so it stays out of the backup.
export const voice = ()=>localStorage.getItem('kindling.voice') ?? ''
export const setVoice = value=>localStorage.setItem('kindling.voice',String(value).slice(0,300))

// Milestones are counted from what is already on the phone.
const ladder = [
  ['decks',[1,10,25,50,100,250],n=>n===1?'First deck finished':n+' decks finished'],
  ['courses',[1,5],n=>n===1?'First course finished':n+' courses finished'],
  ['streak',[3,7,30,100],n=>n+' days in a row on goal'],
  ['saved',[1,25,100],n=>n===1?'First card saved':n+' cards saved'],
  ['stashes',[1],()=>'First stash'],
  ['own',[1],()=>'First card of your own'],
  ['reviews',[1,50,250,1000],n=>n===1?'First review':n+' reviews'],
  ['right',[10,100,500],n=>n+' questions right'],
  ['perfect',[1],()=>'A perfect daily quiz']
]
export function totals(finished,courses=0) {
  const log=Object.values(days()), kept=Object.entries(saved()), answers=Object.values(qlog())
  const sum=field=>log.reduce((n,day)=>n+(day[field]||0),0)
  return {decks:finished,courses,streak:goalStreak(),saved:kept.length,stashes:stashes().length,own:kept.filter(([id])=>id.startsWith('own:')).length,
    reviews:sum('r'),cards:sum('c'),right:answers.reduce((n,a)=>n+a.r,0),wrong:answers.reduce((n,a)=>n+a.w,0),perfect:read('perfect',0)}
}
export const perfect = ()=>write('perfect',read('perfect',0)+1)
export function milestones(count) {
  const earned=read('miles',{})
  return ladder.flatMap(([key,rungs,label])=>rungs.map(need=>({key:key+need,label:label(need),need,have:Math.min(count[key],need),date:earned[key+need]})))
}
// Returns the milestones reached since the last call. The first call on a phone records the ones already reached.
export function award(count) {
  const earned=read('miles',null) ?? {}, first=localStorage.getItem('kindling.miles')===null, fresh=[]
  for (const mile of milestones(count)) if (!earned[mile.key] && count[mile.key.replace(/\d+$/,'')]>=mile.need) {
    earned[mile.key]=today()
    fresh.push(mile.label)
  }
  if (fresh.length || first) write('miles',earned)
  return first?[]:fresh
}

// Backup: one file with what this phone remembers. The reading key never leaves the phone.
const sets = ['favourites','finished'], name = /^[A-Za-z0-9][\w.:#?-]{0,79}$/, date = /^\d{4}-\d\d-\d\d$/
const whole = (v,max=1e9)=>Number.isInteger(v) && v>=0 && v<=max
const text = (v,max)=>typeof v==='string' && v.length<=max
const record = v=>v && typeof v==='object' && !Array.isArray(v)
const pick = (source,test,key=name)=>Object.fromEntries(Object.entries(record(source)?source:{}).filter(([k,v])=>key.test(k) && test(v)).slice(0,20000))
export function backup() {
  const data={}
  for (const key of [...sets,'quiz','saved','stashes','review','qlog','progress','days','goal','miles','perfect','rate','tests']) {
    const value=read(key,null)
    if (value!==null) data[key]=value
  }
  for (const day of Object.values(data.days ?? {})) delete day.v
  for (const key of ['streaks','terms','simple']) if (localStorage.getItem('kindling.'+key)) data[key]=localStorage.getItem('kindling.'+key)
  return {app:'kindling',v:1,exported:new Date().toISOString(),data}
}
// Reads a backup file as untrusted text and keeps only the fields this app writes.
export function inspect(raw) {
  if (raw.length>4e6) throw Error('size')
  const file=JSON.parse(raw)
  if (file?.app!=='kindling' || file.v!==1 || !record(file.data)) throw Error('format')
  const d=file.data, out={}
  for (const key of sets) out[key]=(Array.isArray(d[key])?d[key]:[]).filter(v=>text(v,80) && name.test(v)).slice(0,20000)
  out.quiz=pick(d.quiz,v=>Array.isArray(v) && v.length<=50 && v.every(n=>n===null || whole(n,20)))
  out.saved=Object.fromEntries(Object.entries(pick(d.saved,v=>record(v) && whole(v.t,1e14))).map(([id,v])=>[id,{t:v.t,
    ...(text(v.h,16)?{h:v.h}:{}),...(text(v.n,2000) && v.n?{n:v.n}:{}),
    ...(Array.isArray(v.s)?{s:v.s.filter(s=>text(s,40) && name.test(s)).slice(0,100)}:{}),
    ...(record(v.own) && text(v.own.heading,160) && text(v.own.text,2000)?{own:{heading:v.own.heading,text:v.own.text}}:{})}])
    .filter(([id,v])=>!id.startsWith('own:') || v.own))
  out.stashes=(Array.isArray(d.stashes)?d.stashes:[]).filter(s=>record(s) && text(s.id,40) && name.test(s.id) && text(s.name,60) && s.name && whole(s.t,1e14))
    .slice(0,500).map(s=>({id:s.id,name:s.name,t:s.t}))
  out.review=Object.fromEntries(Object.entries(pick(d.review,v=>record(v) && whole(v.b,steps.length) && text(v.due,10) && date.test(v.due)))
    .map(([id,v])=>[id,{b:v.b,due:v.due,...(whole(v.n)?{n:v.n}:{}),...(v.a?{a:1}:{})}]))
  out.qlog=Object.fromEntries(Object.entries(pick(d.qlog,v=>record(v) && whole(v.r) && whole(v.w))).map(([id,v])=>[id,{r:v.r,w:v.w,ok:v.ok?1:0,...(text(v.d,10) && date.test(v.d)?{d:v.d}:{})}]))
  out.progress=Object.fromEntries(Object.entries(pick(d.progress,v=>record(v) && whole(v.i,500) && whole(v.n,500) && whole(v.t,1e14))).map(([id,v])=>[id,{i:v.i,n:v.n,t:v.t}]))
  out.days=Object.fromEntries(Object.entries(pick(d.days,record,date)).map(([day,v])=>[day,Object.fromEntries(['c','r','q','d'].filter(k=>whole(v[k],1e5)).map(k=>[k,v[k]]))]))
  out.miles=pick(d.miles,v=>text(v,10) && date.test(v))
  out.tests=Object.fromEntries(Object.entries(pick(d.tests,v=>record(v) && whole(v.right,500) && whole(v.total,500) && v.total>0 && v.right<=v.total && text(v.d,10) && date.test(v.d)))
    .map(([key,v])=>[key,{right:v.right,total:v.total,d:v.d}]))
  if (goals.includes(d.goal)) out.goal=d.goal
  if (whole(d.perfect,1e6)) out.perfect=d.perfect
  if (rates.some(r=>r[1]===d.rate)) out.rate=d.rate
  for (const key of ['streaks','terms','simple']) if (d[key]==='on' || d[key]==='off') out[key]=d[key]
  return {exported:text(file.exported,30)?file.exported:'',data:out}
}
// Adds a backup to what is already here, so nothing on this phone is lost.
export function restore(d) {
  for (const key of sets) write(key,[...new Set([...read(key,[]),...d[key]])])
  write('quiz',{...d.quiz,...read('quiz',{})})
  const newer=(mine,theirs)=>{ for (const [id,v] of Object.entries(theirs)) if (!mine[id] || v.t>mine[id].t) mine[id]=v; return mine }
  write('saved',newer(saved(),d.saved))
  write('progress',newer(progress(),d.progress))
  const shelves=stashes()
  for (const stash of d.stashes) {
    const mine=shelves.find(s=>s.id===stash.id)
    if (!mine) shelves.push(stash); else if (stash.t>mine.t) Object.assign(mine,stash)
  }
  write('stashes',shelves)
  const cards=reviews()
  for (const [id,v] of Object.entries(d.review)) if (!cards[id] || (v.n||0)>(cards[id].n||0)) cards[id]=v
  write('review',cards)
  const answers=qlog()
  for (const [id,v] of Object.entries(d.qlog)) if (!answers[id] || v.r+v.w>answers[id].r+answers[id].w) answers[id]=v
  write('qlog',answers)
  const log=days()
  for (const [day,v] of Object.entries(d.days)) {
    const mine=log[day] ??= {}
    for (const [k,n] of Object.entries(v)) mine[k]=Math.max(mine[k]||0,n)
  }
  write('days',log)
  write('miles',{...d.miles,...read('miles',{})})
  const results=tests()
  for (const [key,v] of Object.entries(d.tests)) if (!results[key] || v.right/v.total>results[key].right/results[key].total) results[key]=v
  write('tests',results)
  write('perfect',Math.max(read('perfect',0),d.perfect||0))
  if (localStorage.getItem('kindling.goal')===null && 'goal' in d) write('goal',d.goal)
  if (localStorage.getItem('kindling.rate')===null && 'rate' in d) write('rate',d.rate)
  for (const key of ['streaks','terms','simple']) if (!localStorage.getItem('kindling.'+key) && d[key]) localStorage.setItem('kindling.'+key,d[key])
}
