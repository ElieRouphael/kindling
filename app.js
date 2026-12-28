import {icon} from './icons.js'
import * as device from './device.js'
import * as store from './store.js'
import * as voice from './listen.js'

const $ = selector => document.querySelector(selector)
const main = $('#main'), modal = $('dialog')
const categories = {
  Story:['story','book'], Concept:['concept','idea'], Portrait:['portrait','person'],
  Experiment:['experiment','lab'], 'Myth vs reality':['myth','book'], Practice:['practice','practice']
}
// Research cards carry LaTeX between dollar signs. The pipeline validates the same split.
const rich = s=>escape(s).replace(/\$\$([^$]+)\$\$|\$([^$]+)\$/g,(_,block,inline)=>
  `<span class="tex${block?' display':''}" role="math">${block ?? inline}</span>`)
let mathReady
function typeset(root=main) {
  const formulas=[...root.querySelectorAll('.tex:not(.done)')]
  if (!formulas.length) return
  mathReady ??= new Promise((ok,fail)=>{
    const sheet=Object.assign(document.createElement('link'),{rel:'stylesheet',href:'math/katex.min.css'})
    const script=Object.assign(document.createElement('script'),{src:'math/katex.min.js',onload:ok,onerror:fail})
    document.head.append(sheet,script)
  })
  mathReady.then(()=>{
    for (const el of formulas) {
      if (!el.isConnected) continue
      const tex=el.textContent
      el.setAttribute('aria-label',tex)
      try {
        self.katex.render(tex,el,{displayMode:el.classList.contains('display'),output:'html',throwOnError:false,strict:'ignore',maxExpand:100})
        // The bundled KaTeX leaves these two widths to the stylesheet API, which the content policy allows.
        for (const svg of el.querySelectorAll('svg[preserveAspectRatio="xMinYMin"]')) svg.style.width=svg.getAttribute('width')
      } catch { el.textContent=tex }
      // Shrink a displayed equation that is wider than the card. Below 70% it scrolls sideways instead.
      if (el.scrollWidth>el.clientWidth) el.style.fontSize=Math.max(.7,(el.clientWidth-2)/el.scrollWidth)+'em'
      el.classList.add('done')
    }
  }).catch(()=>{ mathReady=null })
}
// Research figures arrive as a short list of marks. Each one is built as an SVG node, never parsed as markup.
const SVG='http://www.w3.org/2000/svg'
const tones=['ink','muted','accent','blue','green']
function node(name,attrs,cls) {
  const el=document.createElementNS(SVG,name)
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,String(v))
  if (cls) el.setAttribute('class',cls)
  return el
}
function drawFigures() {
  for (const holder of main.querySelectorAll('.fig:not(.done)')) {
    const fig=sketch
    holder.classList.add('done')
    if (!fig || !Array.isArray(fig.marks)) continue
    const num=v=>Number.isFinite(+v)?+v:0
    const height=Math.min(220,Math.max(80,num(fig.height)))
    const svg=node('svg',{viewBox:'0 0 320 '+height,role:'img','aria-label':String(fig.alt ?? '')})
    for (const m of fig.marks.slice(0,80)) {
      const p=Array.isArray(m.p)?m.p.map(num):[]
      const stroke=m.c==='none'?'s-none':'s-'+(tones.includes(m.c)?m.c:'ink')
      const fill=m.fill==='paper'?'f-paper':tones.includes(m.fill)?'f-'+m.fill+(m.soft?' soft':''):'f-none'
      const look=stroke+' '+fill+' w'+String([1,1.5,2,3].includes(m.w)?m.w:1.5).replace('.','')+(m.dash?' dash':'')
      if (m.t==='line') {
        svg.append(node('line',{x1:p[0],y1:p[1],x2:p[2],y2:p[3]},look))
        const length=Math.hypot(p[2]-p[0],p[3]-p[1])
        if (m.arrow && length) {
          const ux=(p[2]-p[0])/length, uy=(p[3]-p[1])/length, bx=p[2]-ux*8, by=p[3]-uy*8
          svg.append(node('path',{d:`M${p[2]} ${p[3]}L${bx-uy*3.6} ${by+ux*3.6}L${bx+uy*3.6} ${by-ux*3.6}Z`},'head '+stroke))
        }
      }
      else if (m.t==='rect') svg.append(node('rect',{x:p[0],y:p[1],width:Math.max(0,p[2]),height:Math.max(0,p[3]),rx:num(m.r)},look))
      else if (m.t==='circle') svg.append(node('circle',{cx:p[0],cy:p[1],r:Math.max(0,p[2])},look))
      else if (m.t==='path' && /^M[MLHVCQAZ0-9 .-]*$/.test(m.d)) svg.append(node('path',{d:m.d},look))
      else if (m.t==='text') {
        const label=node('text',{x:p[0],y:p[1]},`t-${tones.includes(m.c)?m.c:'ink'} ${['start','middle','end'].includes(m.a)?m.a:'start'} z${['s','m','l'].includes(m.size)?m.size:'m'}${m.i?' it':''}${m.b?' bd':''}`)
        label.textContent=String(m.s ?? '')
        svg.append(label)
      }
    }
    holder.prepend(svg)
  }
}
const escape = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const today = store.today
const format = (day,long=false)=>new Date(day+'T12:00Z').toLocaleDateString('en-GB',{
  day:'numeric',month:long?'long':'short',...(long?{weekday:'long'}:{year:'numeric'}),timeZone:'Europe/Paris'
})
const stored = key=>JSON.parse(localStorage.getItem('kindling.'+key)||'[]')
const save = (key,set)=>localStorage.setItem('kindling.'+key,JSON.stringify([...set]))
const dark = ()=>document.documentElement.dataset.mode==='dark'
const button = (action,glyph,label,classes='',withText=false,extra='')=>
  `<button class="${classes}" data-do="${action}" aria-label="${escape(label)}" title="${escape(label)}" ${extra}>${glyph?icon(glyph):''}${withText?escape(label):''}</button>`
const view = ()=>location.hash.slice(1).split('/')[0] || 'home'
const deckId = d=>d.rid ?? d.archiveId ?? d.date
const kind = d=>d.rid?(d.section==='science'?['science'+(d.tone?' tone'+d.tone:''),'lab']:['paper','paper']):categories[d.type]
const scores = ()=>JSON.parse(localStorage.getItem('kindling.quiz')||'{}')
const streaks = ()=>localStorage.getItem('kindling.streaks')!=='off'
const visible = d=>Date.parse(d.publishAt)<=Date.now()
function art(figure) {
  // The first eleven prints use custom layouts. Later sheets are 4 by 4.
  const id=Number(figure)
  let classes='a'+id
  if (id===0 || id===10) classes+=' full'
  if (id>=11) {
    const tile=id-11
    classes=`plate p${1+Math.floor(tile/16)} col${tile%4} row${Math.floor(tile/4)%4}`
  }
  return `<div aria-hidden="true" class="art ${classes}"></div>`
}
const typeLabel = (d,label=d.rid?d.topic:d.type)=>`<span class="type">${icon(kind(d)[1],17)}${escape(label)}</span>`
let phoneId, all=[], index=[], papers=[], shown=[], deck, pos=0, favourites, finished, filter='', loaded=false, loading
let toastTimer, toastUntil=0, timer, routeSerial=0, latestRead='', originView='archive', originHash='archive'
let query='', corpus, drill, pending, dirty=false
// Listening is off, on, paused by the reader, or held while test questions are on screen.
let listening='off', spot=0, spotKey=''
let courses=[], sketch=null
const memo=new Map()
const parts = ()=>location.hash.slice(1).split('/').map(part=>{ try { return decodeURIComponent(part) } catch { return part } })
const plural = (n,word,many=word+'s')=>n+' '+(n===1?word:many)
const cardId = (d,card)=>deckId(d)+'#'+card.ref
const everyDeck = ()=>[...index,...shown.flatMap(t=>t.decks)]
const entryOf = id=>everyDeck().find(d=>deckId(d)===id)
// A deck may name its subject. Until every deck does, the topic or category stands in.
const subjectOf = d=>d.subject ?? (d.rid?d.topic:d.category)
const link = d=>'#'+(d.rid?'paper/'+d.rid:'read/'+deckId(d))
const places = {home:'Home',archive:'Archive',favourites:'Saved',saved:'Saved',research:'Research',science:'Discover',search:'Search',subjects:'Subjects',you:'Progress',courses:'Course'}
const back = ()=>`<a class="return" href="#${escape(originHash)}">${icon('back')} ${places[originView] ?? 'Archive'}</a>`
function origin(name=view()) {
  originView=name
  originHash=location.hash.slice(1) || name
}
// Today's goal as a ring. The numbers are attributes, since the content policy allows no inline style.
const ring = (done,goal,size)=>`<svg class="ring" width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><circle class="track" cx="18" cy="18" r="15.5"/>${
  goal?`<circle class="fill" cx="18" cy="18" r="15.5" stroke-dasharray="${(Math.min(1,done/goal)*97.4).toFixed(1)} 97.4" transform="rotate(-90 18 18)"/>`:''}</svg>`
const doneToday = ()=>store.units(store.days()[today()])
// Cards due for review, leaving out any whose deck is no longer in the library.
const dueNow = ()=>store.due().filter(id=>id.startsWith('own:') || entryOf(id.split('#')[0]))
// A course lists its decks in order. Decks not yet published are counted, never named.
function chapters(course) {
  const decks=course.decks.map(entryOf).filter(Boolean)
  return {decks,coming:course.decks.length-decks.length,read:decks.filter(d=>finished.has(deckId(d))).length}
}
const complete = course=>{ const {decks,coming,read}=chapters(course); return decks.length>0 && !coming && read===decks.length }
const tally = ()=>store.totals(finished.size,courses.filter(complete).length)
// A milestone waits for the message on screen to finish before it is announced.
function celebrate() {
  const fresh=store.award(tally())
  if (fresh.length) setTimeout(()=>toast('Milestone: '+fresh.at(-1)),Math.max(0,toastUntil-Date.now()))
}
function toast(text) {
  clearTimeout(toastTimer)
  const notice = $('#message')
  if (modal.open) modal.append(notice)
  else document.body.append(notice)
  notice.textContent=text
  toastUntil=Date.now()+3600
  toastTimer=setTimeout(()=>$('#message').textContent='',3600)
}
function streak() {
  let total=0
  // Completing either edition counts once for its scheduled day.
  const readDates=new Set(index.filter(d=>finished.has(deckId(d))).map(d=>d.date))
  for (const [i,d] of index.filter(d=>!d.archiveId).entries()) {
    if (readDates.has(d.date)) total++
    else if (i!==0 || d.date!==today()) break
  }
  return total
}
// Each research track keeps its own streak. Days without a paper never break it.
function paperStreak(track) {
  let total=0
  for (const [i,d] of track.decks.entries()) {
    if (finished.has(d.rid)) total++
    else if (i!==0 || d.date!==today()) break
  }
  return total
}
function header() {
  const count=streak(), goal=store.goal(), done=doneToday()
  const now=['read','paper'].includes(view())?originView:view()
  const current={favourites:'saved',subjects:'archive',courses:'archive'}[now] ?? now
  const kept=['saved','saved/stashes'].find(tab=>tab===localStorage.getItem('kindling.kept')) ?? 'favourites'
  $('nav').innerHTML=[['home','home','Home'],['archive','archive','Archive'],['research','paper','Research'],['science','lab','Discover'],[kept,'bookmark','Saved','saved']].map(
    ([page,glyph,label,key=page])=>`<a href="#${page}" ${current===key?'aria-current="page"':''}>${icon(glyph)}${label}</a>`).join('')
  // The flame opens the progress page. Its ring fills as today's goal is met.
  $('#tools').innerHTML=`<a id="streak" href="#you" title="Your progress" aria-label="Your progress${streaks()?', '+count+' deck streak':''}${goal?', '+Math.min(done,goal)+' of '+goal+' today':''}">
    <span class="dial">${ring(done,goal,34)}${icon(streaks()?'fire':'chart',17)}</span>${streaks()?`<b>${count}</b><span class="label">deck streak</span>`:''}</a>
    <i></i><a class="tool" href="#search" title="Search" aria-label="Search">${icon('search')}</a>${button('mode',dark()?'sun':'moon','Use '+(dark()?'light':'dark')+' mode','tool')}
    ${button('settings','settings','Settings','tool')}`
  $('meta[name=theme-color]').content=dark()?'#161c24':'#faf9f5'
}
function dialog(title,body) {
  if (listening==='on') listen('paused')
  if (modal.querySelector('#message')) document.body.append($('#message'))
  modal.innerHTML=`<div class="dialog-top"><h2 id="modal-heading">${title}</h2>${button('close','close','Close','tool')}</div>`+body
  if (!modal.open) modal.showModal()
}
function setupBody(push) {
  return `<p>This phone keeps its own reading key. Only share its registration privately with the owner of Kindling.</p>
    <div class="row"><div><strong>Morning notifications</strong><small>08:00 Paris time on deck days</small></div>
    ${button('push','bell',push?'Turn off':'Turn on','secondary',true,device.pushSupport()?'':'disabled')}</div>
    ${device.pushSupport()?'<small>After a change, send your updated registration.</small>':'<small>Notifications need a configured push key and a supported browser.</small>'}
    <div class="actions">${button('share','share','Share registration','primary',true)}${button('copy','copy','Copy registration','secondary',true)}</div>
    <small>Key fingerprint · ${phoneId.match(/.{4}/g).join(' ')}</small>`
}
async function settings() {
  const push=await device.subscription()
  const choose=(name,label,options,value)=>`<label class="filter"><select data-set="${name}" aria-label="${label}">${options.map(([text,v])=>
    `<option value="${escape(v)}" ${v===value?'selected':''}>${escape(text)}</option>`).join('')}</select>${icon('down',16)}</label>`
  // Voices can share a name, so repeats are numbered. One marked online may send what it reads to its service.
  const names=new Map(), heard=voice.voices().map(v=>{
    const n=(names.get(v.name) ?? 0)+1
    names.set(v.name,n)
    return [v.name+(n>1?' '+n:'')+(v.localService?'':' (online)'),v.voiceURI]
  })
  dialog('This phone',setupBody(push)+`<hr><div class="row"><div><strong>Streaks</strong><small>Show reading streaks in the header and on the lists</small></div>
    ${button('streaks','fire',streaks()?'Hide':'Show','secondary',true)}</div>
  <div class="row"><div><strong>Daily goal</strong><small>Cards read, reviewed or answered in a day</small></div>
    ${choose('goal','Daily goal',store.goals.map(g=>[g?g+' a day':'No goal',g]),store.goal())}</div>
  <div class="row"><div><strong>Key terms in review</strong><small>Finishing an in-depth deck adds its key terms to your review</small></div>
    ${button('term-review','cards',store.termsOn()?'Turn off':'Turn on','secondary',true)}</div>
  ${voice.supported?`<div class="row"><div><strong>Listening</strong><small>Decks are read by a voice installed on this phone</small></div>
    ${button('voice-test','speaker','Test','secondary',true)}</div>
    <div class="row pickers">${heard.length?choose('voice','Voice',[['Automatic voice',''],...heard],heard.some(v=>v[1]===store.voice())?store.voice():''):''}
    ${choose('rate','Listening speed',store.rates,store.rate())}</div>`:''}
  <hr><div class="row"><strong>Offline library</strong>${button('refresh','refresh','Check for decks','secondary',true)}</div>
  <small>Once opened, decks are available offline. Clearing browser data also removes the reading key, saved cards, notes and progress.</small>
  <hr><div class="row"><div><strong>Backup</strong><small>Saved cards, notes, stashes and progress in one file. Decks and the reading key stay out of it, so a new phone still needs approval.</small></div></div>
  <div class="actions">${button('backup','download','Save a backup','secondary',true)}${button('restore','upload','Restore a backup','secondary',true)}</div>`)
}
async function locked() {
  document.body.classList.remove('reading')
  const push=await device.subscription()
  main.innerHTML=`<section class="pairing"><div class="a3 art"></div><div><h1>Unlock Kindling</h1>
    ${setupBody(push)}<hr>${button('refresh','refresh','Check for access','secondary',true)}</div></section>`
}
function errorScreen(message) {
  document.body.classList.remove('reading')
  main.innerHTML=`<section class="empty">${icon('lock',32)}<h1>Can’t open Kindling</h1><p>${message}</p>${button('retry','refresh','Try again','primary',true)}</section>`
}
function refreshDates() {
  index=all.filter(visible).reverse()
  shown=papers.map(t=>({...t,decks:t.decks.filter(visible).reverse()}))
  clearTimeout(timer)
  const next=[...all,...papers.flatMap(t=>t.decks)].filter(d=>!visible(d)).sort((a,b)=>Date.parse(a.publishAt)-Date.parse(b.publishAt))[0]
  if (next) timer=setTimeout(()=>sync(),Math.max(100,Math.min(86400000,Date.parse(next.publishAt)-Date.now()+30)))
}
async function sync(force=false) {
  if (loading) return loading
  loading=(async()=>{
    try {
      const was=JSON.stringify([all,papers,courses]), old=index[0]?.date, seen=shown.map(t=>t.decks.length).join()
      const result=await device.read('index')
      if (!Array.isArray(result)) throw Error('bad index')
      all=result
      // The research manifest is optional. A library without one simply shows an empty section.
      try {
        const {tracks}=await device.read('research')
        papers=tracks.map(t=>{
          const section=t.section==='science'?'science':'research'
          return {key:t.key,name:t.name,section,decks:t.decks.map(d=>({...d,rid:t.key+'-'+d.date,trackName:t.name,section}))}
        })
        // Tracks that share the second section each get their own colour.
        papers.filter(t=>t.section==='science').forEach((t,i)=>{ for (const d of t.decks) d.tone=i })
        // Every track's streak has its own colour, so it is never mistaken for another.
        for (const section of ['research','science']) papers.filter(t=>t.section===section).forEach((t,i)=>{ t.hue=section[0]+i })
      } catch { /* Keep the last manifest read in this session. */ }
      // Courses are optional too: named lists of decks, read in order.
      try {
        const file=await device.read('courses'), text=v=>typeof v==='string' && v
        courses=(Array.isArray(file?.courses)?file.courses:[]).filter(c=>c && /^[A-Za-z0-9][\w-]{0,39}$/.test(c.key) && text(c.name) && Array.isArray(c.decks))
          .map(c=>({key:c.key,name:c.name,about:text(c.about) || '',decks:[...new Set(c.decks.filter(text))],test:Array.isArray(c.test)?c.test:[]}))
      } catch { /* A library without courses shows none. */ }
      refreshDates()
      const change=was!==JSON.stringify([all,papers,courses]) || old!==index[0]?.date || seen!==shown.map(t=>t.decks.length).join()
      if (change) { memo.clear(); corpus=null }
      const keep=loaded && !force && !change
      loaded=true
      if (!keep) await route()
      else header()
      if (force) toast(navigator.onLine?'Library checked':'Showing saved decks offline')
    } catch (e) {
      if (e.message==='unpaired' || e.message==='missing') {
        loaded=false
        await locked()
        if (force) toast('This phone is still waiting for access.')
      } else if (!loaded) errorScreen('Check your connection. The first visit needs internet access and an approved key.')
      else if (force) toast('Couldn’t refresh. Your saved decks are still available.')
    }
  })().finally(()=>{loading=null})
  return loading
}
function library() {
  const saved=view()==='favourites'
  const list=index.filter(d=>(saved?favourites.has(deckId(d)):true) && (!filter || filter===d.type))
  if (saved && !filter) {
    list.push(...shown.flatMap(t=>t.decks).filter(d=>favourites.has(d.rid)))
    list.sort((a,b)=>b.date.localeCompare(a.date))
  }
  main.innerHTML=`<div class="page-head"><h1>${saved?'Saved':'Archive'}</h1>
    <label class="filter"><select aria-label="Filter by type"><option value="">All types</option>
    ${Object.keys(categories).map(t=>`<option ${t===filter?'selected':''}>${t}</option>`).join('')}</select>${icon('down',16)}</label></div>
    ${saved?keptTabs('favourites'):archiveTabs('archive')}
    ${list.length?`<div class="shelf">${list.map(entry).join('')}</div>`:
    `<div class="empty">${icon(saved?'heart':'archive',34)}<h2>${filter?'No decks of this type':saved?'No favourite decks yet':'No decks yet'}</h2>
      <p>${filter?'Try a different filter.':saved?'Tap the heart on any deck to save it on this phone.':'New decks arrive on Monday, Wednesday, Friday and Sunday.'}</p>
      ${filter?button('clear','','Show all types','secondary',true) : ''}</div>`}
  `
  $('select').onchange=e=>{filter=e.target.value;library()}
}
function entry(d) {
  const left=store.progress()[deckId(d)], state=finished.has(deckId(d))?'Read':left?'Card '+(left.i+1)+' of '+left.n:''
  if (d.rid) return `<article class="entry paper ${kind(d)[0]}">
    <a href="#paper/${d.rid}"><div class="entry-copy"><div>${typeLabel(d)}<small>${format(d.date)}</small></div>
    <h2>${escape(d.title)}</h2><small>${escape(d.paper ?? d.concept ?? '')}</small>
    <small>${[d.authors,!['research','science'].includes(view()) && d.trackName,state].filter(Boolean).map(escape).join(' · ')}</small></div></a>
    ${heart(d.rid)}</article>`
  return `<article class="entry ${categories[d.type][0]}">
    <a href="#read/${deckId(d)}">${art(d.art)}<div class="entry-copy"><div>${typeLabel(d)}<small>${format(d.date)}</small></div>
    <h2>${escape(d.title)}</h2><small>${escape(d.category)}${d.archiveId?' · Earlier edition':''}${state && ' · '+state}</small></div></a>
    ${heart(deckId(d))}</article>`
}
const tabs = (list,current)=>`<div class="tabs">${list.map(([hash,label])=>`<a href="#${hash}" ${hash===current?'aria-current="true"':''}>${label}</a>`).join('')}</div>`
const archiveTabs = current=>tabs([['archive','By date'],['subjects','By subject'],...(courses.length?[['courses','Courses']]:[])],current)
// The Saved tab reopens on the list used last.
function keptTabs(current) {
  localStorage.setItem('kindling.kept',current)
  return tabs([['favourites','Decks'],['saved','Cards'],['saved/stashes','Stashes']],current)
}
// Both sections have one tab per track. The second one also filters a track by subject.
function researchList(section='research') {
  const science=section==='science'
  const tracks=shown.filter(t=>t.section===section)
  const [,first,second]=location.hash.split('/').map(decodeURIComponent)
  const memory='kindling.track'+(science?'.'+section:'')
  const wanted=first || localStorage.getItem(memory)
  const track=tracks.find(t=>t.key===wanted) || tracks[0]
  if (track) localStorage.setItem(memory,track.key)
  const count=track?paperStreak(track):0
  const subjects=science && track?[...new Set(track.decks.map(d=>d.topic))].sort():[]
  const subject=subjects.includes(second)?second:''
  const list=track?track.decks.filter(d=>!subject || d.topic===subject):[]
  const tabs=tracks.length>1?tracks.map(t=>`<a href="#${section}/${t.key}" ${t===track?'aria-current="true"':''}>${escape(t.name)}</a>`):[]
  const chips=subjects.length>1?[['','All'],...subjects.map(t=>[t,t])].map(([value,label])=>
    `<a href="#${section}/${track.key}${value?'/'+encodeURIComponent(value):''}" ${value===subject?'aria-current="true"':''}>${escape(label)}</a>`):[]
  main.innerHTML=`<div class="page-head"><h1>${science?'Discover':'Research'}</h1>
    ${track && streaks()?`<span class="chip hue-${track.hue}">${icon('fire',17)}<b>${count}</b> ${escape(track.name)} streak</span>`:''}</div>
    ${tabs.length?`<div class="tabs">${tabs.join('')}</div>`:''}
    ${chips.length?`<div class="subjects">${chips.join('')}</div>`:''}
    ${list.length?`<div class="shelf">${list.map(entry).join('')}</div>`:
    `<div class="empty">${icon(science?'lab':'paper',34)}<h2>${science?'No decks yet':'No papers yet'}</h2>
      <p>${science?'New ideas arrive through the week, explained with pictures.':'New papers arrive on Tuesday, Thursday and Saturday, explained in depth.'}</p>
      ${button('refresh','refresh','Check for decks','secondary',true)}</div>`}`
}
function heart(id) {
  const saved=favourites.has(id)
  return button('heart','heart',saved?'Remove from favourites':'Add to favourites','heart circle',false,
    `aria-pressed="${saved}" data-id="${id}"`)
}
function drawCard(direction='') {
  if (!deck || !visible(deck)) return
  const d=deck, card=d.cards[pos], length=d.cards.length, id=deckId(d)
  const end=pos===length-1
  if (end && !finished.has(id)) {
    finished.add(id)
    save('finished',finished)
    store.bump('d')
    // The key terms of an in-depth deck come back in review from the next day.
    if (d.rid && store.termsOn()) d.terms.forEach((_,n)=>store.enrol(id+'#t'+n,true))
  }
  // An unfinished deck reopens where it was left.
  store.mark(id,pos,finished.has(id) || !pos?0:length)
  if (store.seen(id,pos)) {
    if (store.goal() && doneToday()===store.goal()) toast('Daily goal reached')
    celebrate()
  }
  header()
  // A pause resumes at its sentence. A new card starts at its heading.
  if (spotKey!==id+'#'+pos) {
    spotKey=id+'#'+pos
    spot=0
  }
  if (listening==='on' && card.role==='quiz') {
    listening='held'
    voice.stop()
    toast('Listening waits while you answer the test questions.')
  } else if (listening==='held' && card.role!=='quiz') listening='on'
  const kept=card.ref && !!store.saved()[cardId(d,card)]
  const paper=!!d.rid, show=paper?rich:escape
  // A card may carry a plainer version of its text, with a figure of its own.
  const plainer=store.simple() && card.simple
  sketch=plainer && card.simple.figure?card.simple.figure:paper && card.figure?card.figure:null
  const quiz=card.role==='quiz', picked=quiz?scores()[deckId(d)]?.[card.n]:undefined
  const cue=quiz?'Question '+(card.n+1)+' of '+d.quiz.length:card.role==='source'?'Source':card.role==='takeaway'?(paper?'What next':'Try this'):paper?(card.section ?? d.trackName):d.category
  const isRead=view()==='read' || paper
  main.innerHTML=`<div class="page-head">
    ${isRead?back():
    `<h1>${d.date===today()?'Today’s deck':'Latest deck'}</h1>`}
    <time datetime="${d.date}">${icon('calendar',17)}${format(d.date,true).replace(/^(\S+) /,'<span class="wk">$1 </span>')}</time>
    ${isRead?'':`<a class="tool grow" href="${link(d)}" title="Read full screen" aria-label="Read full screen">${icon('expand')}</a>`}</div>
    <section class="reader ${kind(d)[0]}">
      <article class="card ${card.role}${paper?' deep':''}" aria-label="Card ${pos+1} of ${length}">
        <div class="progress" aria-hidden="true">${d.cards.map((_,i)=>`<span class="${i<=pos?'filled':''}"></span>`).join('')}</div>
        ${heart(deckId(d))}
        <div class="sheet ${direction}" aria-live="polite" aria-atomic="true">
          <div class="copy">
            <div class="eyebrow">${typeLabel(d)}<i></i>${escape(cue)}</div>
            <h2 class="${card.heading.length>34?'long':''}">${paper?rich(card.heading):escape(card.heading)}</h2>
            ${sketch?`<figure class="fig"><figcaption>${escape(sketch.caption ?? '')}</figcaption></figure>`:''}
            ${quiz?`<div class="options">${card.options.map((o,i)=>`<button data-do="answer" data-i="${i}" ${picked===undefined?'':'disabled'} class="${picked===undefined?'':i===card.answer?'right':i===picked?'wrong':''}">${show(o)}</button>`).join('')}</div>
            ${picked===undefined?'':`<p class="why"><b>${picked===card.answer?'Correct.':'Not quite.'}</b> ${show(card.why)}</p>`}`:
            `<p>${show(plainer?card.simple.text:card.text)}</p>
            ${card.simple?button('simple','idea',plainer?'Show the full version':'Explain it simply','pill plain',true,`aria-pressed="${!!plainer}"`):''}`}
            ${paper && d.paper && card.role==='hook'?`<small class="cite"><b>${escape(d.paper)}</b>${escape(d.authors)}</small>`:''}
            ${card.role==='source' && card.url?.startsWith('https://')?`<a class="source-link" href="${escape(card.url)}" target="_blank" rel="noopener noreferrer">Read the original ${icon('external',18)}</a>`:''}
          </div>${paper || quiz || (plainer && sketch)?'':art(card.figure ?? d.art)}
        </div>
      </article>
      <div class="below">
        <span class="hint">Tap or swipe to move</span>
        <div class="controls">
          ${card.ref?button('keep','bookmark',kept?'Saved. Add a note or a stash':'Save this card','circle side',false,`aria-pressed="${kept}"`):'<span class="side"></span>'}
          ${button('previous','back','Previous card','circle prev',false,pos===0?'disabled':'')}
          <span class="counter"><b>${pos+1}</b><i>/</i>${length}</span>
          ${button('next',end?'check':'next',end?'Finish deck':'Next card','circle next')}
          ${voice.supported?listenButton():'<span class="side"></span>'}
        </div>
        <div class="links">${paper && d.terms?.length?button('terms','book','Key terms','report',true):''}${button('report','flag','Report this deck','report',true)}</div>
      </div>
    </section>`
  if (view()==='home') main.insertAdjacentHTML('beforeend',todayBlock(id))
  gestures($('.card'))
  drawFigures()
  typeset()
  narrate()
}
function listenButton() {
  const [glyph,label]={off:['speaker','Listen to this deck'],on:['pause','Pause listening']}[listening] ?? ['play','Resume listening']
  return button('listen',glyph,label,'circle side',false,`aria-pressed="${listening!=='off'}"`)
}
function listen(state) {
  listening=state
  if (state!=='on') voice.stop()
  const control=$('[data-do=listen]')
  if (control) control.outerHTML=listenButton()
}
// Reads the card aloud a sentence at a time, then turns to the next one until the test questions or the end.
function narrate() {
  if (listening!=='on') return
  const card=deck.cards[pos], shown=store.simple() && card.simple?card.simple:card
  const parts=voice.lines([card.section==='Definition' && 'Definition.',card.heading,shown.aloud ?? shown.text])
  if (spot>=parts.length) {
    if (pos>=deck.cards.length-1) return listen('off')
    return voice.wait(450,()=>{
      if (listening!=='on') return
      pos++
      drawCard('forward')
    })
  }
  voice.say(parts[spot],{rate:store.rate(),voice:store.voice()},failed=>{
    if (listening!=='on') return
    if (failed) {
      listen('off')
      toast('This phone can’t read aloud right now.')
      return
    }
    spot++
    narrate()
  })
}
// What waits today, and the decks left unfinished.
function todayBlock(skip) {
  const waiting=dueNow().length, quiz=store.daily(), mine=quiz.date===today()
  const asked=mine?quiz.items.length:0, answers=mine?quiz.picks.filter(v=>v!=null).length:0
  const open=Object.entries(store.progress()).map(([id,left])=>[entryOf(id),left]).filter(([d])=>d && !finished.has(deckId(d)) && deckId(d)!==skip)
    .sort((a,b)=>b[1].t-a[1].t).slice(0,3)
  return `<section class="today"><div class="grid">
    <a class="tile" href="#review">${icon('cards',22)}<div><strong>Review</strong><small>${waiting?plural(waiting,'card')+' due':'Nothing due today'}</small></div></a>
    <a class="tile" href="#quiz">${icon('quiz',22)}<div><strong>Daily quiz</strong><small>${asked && answers===asked?'Done for today':asked?answers+' of '+asked+' answered':'From decks you’ve finished'}</small></div></a>
    ${courses.map(course=>[course,chapters(course)]).filter(([,c])=>c.read && c.read<c.decks.length).slice(0,1).map(([course,c])=>
      `<a class="tile" href="#courses/${course.key}">${icon('stack',22)}<div><strong>${escape(course.name)}</strong><small>${c.read} of ${c.decks.length} decks read</small></div></a>`).join('')}
    </div>${open.length?`<h2 class="sub">Jump back in</h2><div class="shelf">${open.map(([d])=>entry(d)).join('')}</div>`:''}</section>`
}
// The paper's key terms, available from any card.
function glossary() {
  dialog('Key terms',`<dl class="terms">${deck.terms.map(t=>`<dt>${rich(t.term)}</dt><dd>${rich(t.text)}</dd>`).join('')}</dl>`)
  typeset(modal)
}
function gestures(card) {
  let start
  card.onpointerdown=e=>{
    if (e.button===0 && e.isPrimary && !e.target.closest('button,a')) start=[e.clientX,e.clientY,e.pointerId]
  }
  card.onpointercancel=()=>{start=null}
  card.onpointerup=e=>{
    if (!start || e.pointerId!==start[2]) return
    const [x,y]=start
    start=null
    if (Math.abs(e.clientY-y)>45) return
    const dx=e.clientX-x
    if (Math.abs(dx)>32) move(dx<0?1:-1)
    else if (Math.abs(dx)<12) move(e.clientX-card.getBoundingClientRect().left>card.clientWidth*.44?1:-1)
  }
}
function move(step) {
  if (!deck || !$('.card') || modal.open || !['home','read','paper'].includes(view())) return
  if (pos+step<0) return
  if (pos+step>=deck.cards.length) {
    const mine=scores()[deckId(deck)] || [], total=deck.quiz?.length, waiting=dueNow().length
    const course=originView==='courses' && courses.find(c=>c.key===originHash.split('/')[1])
    const onward=course && chapters(course).decks.find(d=>!finished.has(deckId(d)))
    dialog('Deck complete',`<p>You’ve finished <strong>${escape(deck.title)}</strong>. Your progress is saved on this phone.</p>
      ${total?`<p class="score">${mine.filter(v=>v!=null).length<total?'You skipped some questions. ':''}Questions right: <strong>${deck.quiz.filter((q,i)=>mine[i]===q.answer).length} of ${total}</strong></p>`:''}
      <div class="actions">${onward?`<a class="primary" href="${link(onward)}">${icon('next')}Next: ${escape(onward.title)}</a>`
        :course?`<a class="primary" href="#${escape(originHash)}">${icon('stack')}Back to the course</a>`
        :deck.rid?button('papers',kind(deck)[1],deck.section==='science'?'More '+deck.trackName.toLowerCase():'More papers','primary',true):button('archive','archive','Browse archive','primary',true)}${button('again','repeat','Read again','secondary',true)}
      ${waiting?`<a class="secondary" href="#review">${icon('cards')}Review ${plural(waiting,'card')}</a>`:''}</div>`)
    return
  }
  pos+=step
  drawCard(step>0?'forward':'backward')
}
// One place turns a library file into the cards the reader shows. Each written card keeps its place in the
// file as ref, so a saved card can be found again whatever is added around it.
function loadDeck(entry,fresh=false) {
  const name=deckId(entry)
  if (!fresh && memo.has(name)) return memo.get(name)
  const job=(async()=>{
    const next=await device.read(name,!fresh)
    const said=v=>typeof v==='string' && v.trim()?v:undefined
    let cards=next.cards.map((card,i)=>({...card,ref:String(i),aloud:said(card.aloud),
      simple:said(card.simple?.text)?{text:card.simple.text,aloud:said(card.simple.aloud),figure:Array.isArray(card.simple.figure?.marks)?card.simple.figure:undefined}:undefined}))
    if (entry.rid) {
      Object.assign(next,{rid:entry.rid,trackName:entry.trackName,section:entry.section,tone:entry.tone})
      // Each key term is also read once as a card, right after the opening question.
      const terms=Array.isArray(next.terms)?next.terms.filter(t=>t && typeof t.term==='string' && typeof t.text==='string'):[]
      next.terms=terms
      cards=[cards[0],...terms.map((t,n)=>({role:'body',section:'Definition',heading:t.term,text:t.text,ref:'t'+n})),...cards.slice(1)]
    }
    // Test questions come after the takeaway and before the source.
    const text=v=>typeof v==='string' && v
    next.quiz=(Array.isArray(next.quiz)?next.quiz:[]).filter(q=>q && text(q.q) && text(q.why) && Array.isArray(q.options) && q.options.length>1 && q.options.every(text) && Number.isInteger(q.answer) && q.answer>=0 && q.answer<q.options.length)
    next.cards=[...cards.slice(0,-1),
      ...next.quiz.map((q,n)=>({role:'quiz',heading:q.q,text:'',options:q.options,answer:q.answer,why:q.why,n})),cards.at(-1)]
    if (deckId(next)!==name || next.date!==entry.date || next.publishAt!==entry.publishAt || next.title!==entry.title || !visible(next)) throw Error()
    return next
  })()
  memo.set(name,job)
  job.catch(()=>{ if (memo.get(name)===job) memo.delete(name) })
  return job
}
async function route() {
  if (!loaded) return
  const serial=++routeSerial
  if (!['review','quiz'].includes(view()) && !(view()==='courses' && parts()[2]==='test')) drill=null
  // A deck opened to be read takes the whole screen.
  document.body.classList.toggle('reading',['read','paper'].includes(view()))
  header()
  if (['archive','favourites'].includes(view())) {
    origin()
    return library()
  }
  if (['research','science'].includes(view())) {
    origin()
    return researchList(view())
  }
  const pages={saved:keptPage,subjects:subjectsPage,search:searchPage,you:youPage,review:reviewPage,quiz:quizPage,courses:coursesPage}
  if (pages[view()]) {
    if (!['review','quiz'].includes(view()) && parts()[2]!=='test') origin()
    return pages[view()](serial)
  }
  if (view()==='home') origin('home')
  const [,requested,wanted]=['read','paper'].includes(view())?parts():[]
  const entry=view()==='paper'?shown.flatMap(t=>t.decks).find(d=>d.rid===requested):
    requested?index.find(d=>deckId(d)===requested):index.find(d=>!d.archiveId)
  if (!entry) {
    main.innerHTML=`<div class="empty"><h1>This deck isn’t available yet</h1><p>Check for new decks or choose an earlier one.</p>
      ${button('refresh','refresh','Check for decks','primary',true)}${button('archive','archive','Archive','secondary',true)}</div>`
    return
  }
  // A paper opened from the archive or the other section returns to its own section.
  if (entry.rid && ['archive','research','science'].includes(originView)) originView=originHash=entry.section
  const name=deckId(entry)
  if (!deck || deckId(deck)!==name) main.innerHTML='<p class="loading">Opening deck…</p>'
  try {
    const next=await loadDeck(entry,true)
    if (serial!==routeSerial) return
    // A link from a saved card or a search result opens on that card. Otherwise an unfinished deck resumes.
    const jump=wanted===undefined?-1:next.cards.findIndex(card=>card.ref===wanted)
    pos=jump>=0?jump:latestRead===name?pos:finished.has(name)?0:store.progress()[name]?.i ?? 0
    if (pos>=next.cards.length) pos=0
    if (jump>=0) history.replaceState(null,'','#'+view()+'/'+name)
    latestRead=name
    deck=next
    drawCard()
  } catch {
    if (serial===routeSerial) main.innerHTML=`<div class="empty"><h2>Deck unavailable</h2><p>Connect to the internet to download this deck, then try again.</p>${button('refresh','refresh','Try again','primary',true)}${button('archive','archive','Archive','secondary',true)}</div>`
  }
}
// Saved cards, notes and stashes. A saved card is kept as a reference and read from its deck each time.
const dayOf = ms=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date(ms))
const ownLabel = ()=>`<span class="type">${icon('pencil',17)}Your card</span>`
async function resolve(id) {
  const meta=store.saved()[id]
  if (id.startsWith('own:')) return meta?.own?{id,heading:meta.own.heading,text:meta.own.text}:null
  const [name,ref]=id.split('#'), entry=entryOf(name)
  if (!entry) return null
  try {
    const d=await loadDeck(entry)
    // The fingerprint finds the card again if cards were added before it. A corrected card is found by its place.
    const same=card=>card.ref && store.sig(card.heading+'\n'+card.text)===meta?.h
    const card=d.cards.find(card=>card.ref===ref && (!meta?.h || same(card))) ?? d.cards.find(same) ?? d.cards.find(card=>card.ref===ref)
    return card?{id,entry,ref:card.ref,heading:card.heading,text:card.text,paper:!!entry.rid,term:card.ref[0]==='t'}:null
  } catch { return null }
}
function idea(id,card) {
  const meta=store.saved()[id] ?? {}, names=store.stashes().filter(s=>meta.s?.includes(s.id)).map(s=>s.name)
  const show=card?.paper?rich:escape
  return `<article class="entry idea ${card?.entry?kind(card.entry)[0]:'own'}"><div class="entry-copy">
    ${card?`<div>${card.entry?typeLabel(card.entry):ownLabel()}<small>${card.entry?escape(card.entry.title):format(dayOf(meta.t))}</small></div>
      <h2>${show(card.heading)}</h2><p class="clamp">${show(card.text)}</p>`
    :`<h2>This card isn’t on the phone</h2><p class="clamp">Its deck hasn’t been downloaded yet. Connect to the internet and open Saved again.</p>`}
    ${meta.n?`<p class="note">${icon('pencil',15)}<span>${escape(meta.n)}</span></p>`:''}
    ${names.length?`<div class="pills">${names.map(name=>`<span class="pill">${escape(name)}</span>`).join('')}</div>`:''}
    </div>${button('card','',card?'Open the card '+card.heading:'Open this saved card','cover',false,`data-id="${escape(id)}"`)}</article>`
}
async function keptPage(serial) {
  const [,sub,sid]=parts()
  if (sub==='stashes') return stashList()
  const stash=sub==='stash'?store.stashes().find(s=>s.id===sid):null
  if (sub==='stash' && !stash) return location.replace('#saved/stashes')
  const all=store.saved(), waiting=dueNow().length
  const ids=Object.keys(all).filter(id=>!stash || all[id].s?.includes(stash.id)).sort((a,b)=>all[b].t-all[a].t)
  if (stash) localStorage.setItem('kindling.kept','saved/stashes')
  main.innerHTML=(stash?`<div class="page-head"><a class="return" href="#saved/stashes">${icon('back')} Stashes</a>
      <span class="links">${button('stash-rename','pencil','Rename','report',true,`data-id="${escape(stash.id)}"`)}${button('stash-delete','trash','Delete','report',true,`data-id="${escape(stash.id)}"`)}</span></div>
      <h1 class="title">${escape(stash.name)}</h1>`
    :`<div class="page-head"><h1>Saved</h1></div>${keptTabs('saved')}`)+
    `<div class="actions bar">${waiting?`<a class="primary" href="#review">${icon('cards')}Review ${plural(waiting,'card')}</a>`:''}
      ${button('write','pencil','Write a card','secondary',true,stash?`data-stash="${escape(stash.id)}"`:'')}</div>
    ${ids.length?'<p class="loading">Opening saved cards…</p>':`<div class="empty">${icon('bookmark',34)}<h2>${stash?'This stash is empty':'No saved cards yet'}</h2>
      <p>${stash?'Open a saved card and choose this stash, or write a card of your own.':'Tap the bookmark under any card to keep it here, with a note if you like.'}</p></div>`}`
  if (!ids.length) return
  const cards=await Promise.all(ids.map(resolve))
  if (serial!==routeSerial) return
  $('.loading').outerHTML=`<div class="shelf">${ids.map((id,i)=>idea(id,cards[i])).join('')}</div>`
  typeset()
}
function stashList() {
  const kept=Object.values(store.saved()), list=store.stashes()
  main.innerHTML=`<div class="page-head"><h1>Saved</h1></div>${keptTabs('saved/stashes')}
    <div class="actions bar">${button('stash-create','plus','New stash','secondary',true)}</div>
    ${list.length?`<div class="grid">${list.map(s=>`<a class="tile" href="#saved/stash/${escape(s.id)}">${icon('stack',22)}<div><strong>${escape(s.name)}</strong>
      <small>${plural(kept.filter(card=>card.s?.includes(s.id)).length,'card')}</small></div></a>`).join('')}</div>`
    :`<div class="empty">${icon('stack',34)}<h2>No stashes yet</h2><p>A stash gathers saved cards around one subject or project. A card can sit in several.</p></div>`}`
}
async function cardDialog(id) {
  const card=await resolve(id), meta=store.saved()[id]
  if (!meta) return
  const show=card?.paper?rich:escape, here=card?.entry && deck && ['home','read','paper'].includes(view()) && deckId(deck)===deckId(card.entry)
  dialog(card && !card.entry?'Your card':'Saved card',`
    ${card?`<div class="quote ${card.entry?kind(card.entry)[0]:'own'}">${card.entry?`<small>${escape(card.entry.title)}</small>`:''}<h3>${show(card.heading)}</h3><p>${show(card.text)}</p></div>`
      :'<p>Its deck hasn’t been downloaded to this phone yet.</p>'}
    <label class="field">Your note<textarea data-note="${escape(id)}" maxlength="2000" placeholder="Why it matters to you">${escape(meta.n ?? '')}</textarea></label>
    <div class="field">Stashes<div class="pills">${store.stashes().map(s=>button('stash-toggle','',s.name,'pill',true,
      `aria-pressed="${!!meta.s?.includes(s.id)}" data-id="${escape(id)}" data-stash="${escape(s.id)}"`)).join('')}
      ${button('stash-new','plus','New stash','pill add',true,`data-id="${escape(id)}"`)}</div></div>
    <div class="actions">${card?.entry && !here?`<a class="primary" href="${link(card.entry)}/${card.ref}">${icon('book')}Open in its deck</a>`:''}
      ${card && !card.entry?button('write','pencil','Edit','primary',true,`data-id="${escape(id)}"`):''}
      ${button('unkeep','trash','Remove','secondary',true,`data-id="${escape(id)}"`)}</div>`)
  typeset(modal)
}
function writeDialog(id,stash) {
  const own=id?store.saved()[id]?.own:null
  dialog(own?'Edit your card':'Write a card',`<p>A thought of your own, kept beside the cards you save.</p>
    <label class="field">Heading<input type="text" data-own="heading" maxlength="160" value="${escape(own?.heading ?? '')}" autocomplete="off" data-enter="write-save"></label>
    <label class="field">Text<textarea data-own="text" maxlength="2000">${escape(own?.text ?? '')}</textarea></label>
    <div class="actions">${button('write-save','check','Save card','primary',true,`${own?`data-id="${escape(id)}"`:''} ${stash?`data-stash="${escape(stash)}"`:''}`)}</div>`)
  $('[data-own=heading]').focus()
}
function ask(title,value,action,extra='') {
  dialog(title,`<label class="field">Name<input type="text" data-name maxlength="60" value="${escape(value)}" autocomplete="off" data-enter="${action}"></label>
    <div class="actions">${button(action,'check','Save','primary',true,extra)}</div>`)
  $('[data-name]').select()
}
// A second tap confirms anything that removes the reader's own work.
function sure(target,question) {
  if (target.dataset.sure) return true
  target.dataset.sure='1'
  target.classList.add('danger')
  target.setAttribute('aria-label',question)
  target.lastChild.textContent=question
  return false
}

// Review: one card at a time, heading first. Cards answered wrong return before the session ends.
async function reviewPage(serial) {
  if (drill?.kind!=='review') drill={kind:'review',queue:dueNow().slice(0,20),done:0,open:false}
  let card
  while (drill.queue.length && !(card=await resolve(drill.queue[0]))) drill.queue.shift()
  if (serial!==routeSerial) return
  if (!card) {
    const left=dueNow().length, next=store.nextDue()
    main.innerHTML=`<div class="page-head">${back()}</div><div class="empty">${icon('cards',34)}<h2>${drill.done?'Review complete':'Nothing to review today'}</h2>
      <p>${drill.done?plural(drill.done,'card')+' reviewed.'+(left?' '+plural(left,'more card')+' can be reviewed today.':next?' The next ones return on '+format(next,true)+'.':'')
        :left?'The decks of the cards due today aren’t on this phone yet. Connect to the internet and try again.'
        :next?'Your next cards return on '+format(next,true)+'.'
        :'Save a card, or finish an in-depth deck, and it returns here after a day, then three, then a week, for as long as you remember it.'}</p>
      ${drill.done && left?button('review-more','cards','Keep going','primary',true):''}<a class="secondary" href="#quiz">${icon('quiz')}Daily quiz</a></div>`
    return
  }
  const show=card.paper?rich:escape, note=store.saved()[card.id]?.n
  main.innerHTML=`<div class="page-head">${back()}<span class="chip">${icon('cards',17)}<b>${drill.queue.length}</b> to go</span></div>
    <section class="reader ${card.entry?kind(card.entry)[0]:'own'}">
      <article class="card deep flash" ${drill.open?'':'data-do="reveal" role="button" tabindex="0" aria-label="Show the answer"'}>
        <div class="sheet"><div class="copy" aria-live="polite">
          <div class="eyebrow">${card.entry?typeLabel(card.entry):ownLabel()}<i></i>${card.term?'Key term':card.entry?'Saved card':'Written by you'}</div>
          ${card.entry?`<small class="from">${escape(card.entry.title)}</small>`:''}
          <h2>${show(card.heading)}</h2>
          ${drill.open?`<p>${show(card.text)}</p>${note?`<p class="note">${icon('pencil',15)}<span>${escape(note)}</span></p>`:''}`
            :'<p class="prompt">Say what you remember, then check.</p>'}
        </div></div>
      </article>
      <div class="below"><div class="controls wide">${drill.open?button('grade','repeat','Again','secondary',true,'data-good="0"')+button('grade','check','Got it','primary',true,'data-good="1"')
        :button('reveal','','Show the answer','primary',true)}</div></div>
    </section>`
  typeset()
}

// Daily quiz: up to five questions from finished decks. Questions answered wrong are asked first.
async function question([id,n]) {
  const entry=entryOf(id)
  if (!entry) return null
  try {
    const q=(await loadDeck(entry)).quiz[n]
    return q?{entry,q}:null
  } catch { return null }
}
// Answers given before the quiz log existed are added to it once their deck is open.
async function backfill() {
  const mine=scores(), log=store.qlog(), found={}
  await Promise.all(Object.keys(mine).map(async id=>{
    const picks=Array.isArray(mine[id])?mine[id]:[], entry=entryOf(id)
    if (!entry || !picks.some((pick,n)=>pick!=null && !log[id+'?'+n])) return
    try {
      const d=await loadDeck(entry)
      picks.forEach((pick,n)=>{ if (pick!=null && d.quiz[n] && !log[id+'?'+n]) found[id+'?'+n]=pick===d.quiz[n].answer })
    } catch { /* The deck is counted when it is next on the phone. */ }
  }))
  store.recall(found)
}
async function chooseQuestions() {
  await backfill()
  const log=store.qlog(), pool=[]
  await Promise.all(everyDeck().filter(d=>finished.has(deckId(d))).map(async entry=>{
    try {
      (await loadDeck(entry)).quiz.forEach((_,n)=>{
        const past=log[deckId(entry)+'?'+n]
        pool.push({item:[deckId(entry),n],missed:past?.ok===0,last:past?.d ?? '',order:Math.random()})
      })
    } catch { /* A deck that is not on the phone adds no questions today. */ }
  }))
  const oldest=(a,b)=>a.last.localeCompare(b.last) || a.order-b.order
  const missed=pool.filter(q=>q.missed).sort(oldest).slice(0,3)
  return [...missed,...pool.filter(q=>!missed.includes(q)).sort(oldest)].slice(0,5).sort((a,b)=>a.order-b.order).map(q=>q.item)
}
async function quizPage(serial) {
  let state=store.daily()
  if (state.date!==today() || !Array.isArray(state.items)) {
    main.innerHTML='<p class="loading">Choosing today’s questions…</p>'
    const items=await chooseQuestions()
    if (serial!==routeSerial) return
    state={date:today(),items,picks:[],ok:[]}
    if (items.length) store.setDaily(state)
  }
  if (!state.items.length) {
    main.innerHTML=`<div class="page-head">${back()}</div><div class="empty">${icon('quiz',34)}<h2>No questions yet</h2>
      <p>Finish a deck that ends with test questions. From then on, a short mixed quiz waits here every day.</p><a class="secondary" href="#archive">${icon('archive')}Browse the archive</a></div>`
    return
  }
  if (!['quiz','retry'].includes(drill?.kind)) {
    const first=state.items.findIndex((_,i)=>state.picks[i]==null)
    drill={kind:'quiz',at:first<0?state.items.length:first}
  }
  const retry=drill.kind==='retry', list=retry?drill.queue:state.items.map((_,i)=>i)
  if (drill.at>=list.length) {
    const total=state.items.length, right=state.ok.filter(Boolean).length, log=store.qlog()
    const missed=state.items.filter(item=>log[item.join('?')]?.ok===0).length
    if (right===total && !state.perfect) {
      state.perfect=1
      store.setDaily(state)
      store.perfect()
      celebrate()
    }
    main.innerHTML=`<div class="page-head">${back()}</div><div class="empty">${icon('quiz',34)}<h2>${right} of ${total} right today</h2>
      <p>${missed?plural(missed,'question')+' to try again. A missed question also returns in later quizzes until you get it right.'
        :'A new set arrives tomorrow, drawn from every deck you have finished.'}</p>
      ${missed?button('daily-retry','repeat','Retry '+plural(missed,'missed question'),'primary',true):''}<a class="secondary" href="#review">${icon('cards')}Review</a></div>`
    return
  }
  const i=list[drill.at], found=await question(state.items[i])
  if (serial!==routeSerial) return
  if (!found) {
    // The deck left the phone or the library. The question is passed over.
    if (!retry) { state.picks[i]=-1; state.ok[i]=0; store.setDaily(state) }
    drill.at++
    return quizPage(serial)
  }
  const {entry,q}=found, picked=retry?drill.picks[i]:state.picks[i], show=entry.rid?rich:escape
  main.innerHTML=`<div class="page-head">${back()}<span class="chip">${icon('quiz',17)}<b>${drill.at+1}</b> of ${list.length}${retry?' to retry':''}</span></div>
    <section class="reader ${kind(entry)[0]}">
      <article class="card deep quiz still"><div class="sheet"><div class="copy" aria-live="polite">
        <div class="eyebrow">${typeLabel(entry)}<i></i>${retry?'Second try':'Daily quiz'}</div>
        <small class="from">${escape(entry.title)}</small>
        <h2>${show(q.q)}</h2>
        <div class="options">${q.options.map((o,k)=>`<button data-do="daily-answer" data-i="${k}" ${picked==null?'':'disabled'} class="${picked==null?'':k===q.answer?'right':k===picked?'wrong':''}">${show(o)}</button>`).join('')}</div>
        ${picked==null?'':`<p class="why"><b>${picked===q.answer?'Correct.':'Not quite.'}</b> ${show(q.why)}</p>`}
      </div></div></article>
      <div class="below"><div class="controls wide">${picked==null?'':button('daily-next','next',drill.at+1<list.length?'Next question':'See the score','primary',true)}</div></div>
    </section>`
  typeset()
}

// Search reads every deck on the phone once, in memory only. Nothing readable is written to storage.
const fold = text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
async function gather() {
  const docs=[], decks=everyDeck()
  let missing=0
  for (let i=0;i<decks.length;i+=6) await Promise.all(decks.slice(i,i+6).map(async entry=>{
    try {
      for (const card of (await loadDeck(entry)).cards) if (card.ref)
        docs.push({entry,ref:card.ref,heading:card.heading,text:card.text,term:card.ref[0]==='t',fold:fold(card.heading+' '+card.text)})
    } catch { missing++ }
  }))
  return {docs,missing}
}
function highlight(text,words) {
  const find=new RegExp('('+words.map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi')
  return String(text).replace(/\$+/g,'').split(find).map((part,i)=>i%2?'<mark>'+escape(part)+'</mark>':escape(part)).join('')
}
function subjects() {
  const groups=new Map()
  for (const d of everyDeck()) {
    const subject=subjectOf(d)
    if (subject) groups.set(subject,[...(groups.get(subject) ?? []),d])
  }
  return [...groups].sort((a,b)=>a[0].localeCompare(b[0]))
}
function searchPage() {
  main.innerHTML=`<div class="page-head"><h1>Search</h1></div>
    <label class="search">${icon('search')}<input type="search" value="${escape(query)}" placeholder="Titles, cards and key terms" aria-label="Search the library" autocomplete="off" enterkeyhint="search"></label>
    <div id="results"></div>`
  const input=$('.search input')
  input.oninput=()=>{ query=input.value; results() }
  results()
  if (!query) input.focus()
}
async function results() {
  const asked=query, words=fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) {
    const list=subjects()
    $('#results').innerHTML=list.length?`<h2 class="sub">Browse by subject</h2><div class="subjects">${list.map(([name,decks])=>
      `<a href="#subjects/${encodeURIComponent(name)}">${escape(name)} · ${decks.length}</a>`).join('')}</div>`:''
    return
  }
  const has=text=>{ const folded=fold(text); return words.every(word=>folded.includes(word)) }
  const decks=everyDeck().filter(d=>has([d.title,subjectOf(d),d.type,d.paper,d.authors,d.concept,d.trackName].filter(Boolean).join(' '))).slice(0,8)
  const shelf=decks.length?`<h2 class="sub">Decks</h2><div class="shelf">${decks.map(entry).join('')}</div>`:''
  if (!corpus) $('#results').innerHTML=shelf+'<p class="loading">Searching every card…</p>'
  const {docs,missing}=await (corpus ??= gather())
  if (asked!==query || view()!=='search' || !$('#results')) return
  const first=doc=>words.every(word=>fold(doc.heading).includes(word))?0:1
  const cards=docs.filter(doc=>words.every(word=>doc.fold.includes(word))).sort((a,b)=>first(a)-first(b) || b.entry.date.localeCompare(a.entry.date)).slice(0,40)
  $('#results').innerHTML=shelf+(cards.length?`<h2 class="sub">Cards</h2><div class="hits">${cards.map(doc=>{
    const at=Math.max(0,fold(doc.text).indexOf(words[0])-50)
    return `<a class="hit ${kind(doc.entry)[0]}" href="${link(doc.entry)}/${doc.ref}"><small>${doc.term?'Key term · ':''}${escape(doc.entry.title)}</small>
      <strong>${highlight(doc.heading,words)}</strong><span>${at?'…':''}${highlight(doc.text.slice(at,at+170),words)}${doc.text.length>at+170?'…':''}</span></a>` }).join('')}</div>`:'')
    +(decks.length || cards.length?'':`<div class="empty">${icon('search',34)}<h2>Nothing found</h2><p>Try fewer or different words.</p></div>`)
    +(missing?`<small class="fine">${plural(missing,'deck')} could not be searched because ${missing===1?'it is':'they are'} not on this phone yet.</small>`:'')
}
function subjectsPage() {
  const [,name]=parts(), groups=subjects(), mine=groups.find(([subject])=>subject===name)
  if (mine) {
    const list=[...mine[1]].sort((a,b)=>b.date.localeCompare(a.date))
    main.innerHTML=`<div class="page-head"><a class="return" href="#subjects">${icon('back')} Subjects</a><span class="chip"><b>${list.length}</b> ${list.length===1?'deck':'decks'}</span></div>
      <h1 class="title">${escape(name)}</h1><div class="shelf">${list.map(entry).join('')}</div>`
    return
  }
  main.innerHTML=`<div class="page-head"><h1>Archive</h1></div>${archiveTabs('subjects')}
    ${groups.length?`<div class="grid">${groups.map(([subject,list])=>{
      const read=list.filter(d=>finished.has(deckId(d))).length
      return `<a class="tile" href="#subjects/${encodeURIComponent(subject)}">${icon('tag',22)}<div><strong>${escape(subject)}</strong>
        <small>${plural(list.length,'deck')}${read?' · '+read+' read':''}</small></div></a>` }).join('')}</div>`
    :`<div class="empty">${icon('tag',34)}<h2>No subjects yet</h2><p>Subjects appear here as decks arrive.</p></div>`}`
}

// Courses: decks in a set order, with a final test once every deck is read.
const sound = q=>q && [q.q,q.why].every(v=>typeof v==='string' && v) && Array.isArray(q.options) && q.options.length>1 && q.options.every(v=>typeof v==='string' && v)
  && Number.isInteger(q.answer) && q.answer>=0 && q.answer<q.options.length
async function coursesPage(serial) {
  const [,key,step]=parts(), course=courses.find(c=>c.key===key)
  if (!course) {
    main.innerHTML=`<div class="page-head"><h1>Archive</h1></div>${archiveTabs('courses')}
      ${courses.length?`<div class="shelf">${courses.map(c=>{
        const {decks,coming,read}=chapters(c), result=store.tests()[c.key]
        return `<a class="tile course" href="#courses/${c.key}">${icon('stack',24)}<div><strong>${escape(c.name)}</strong>${c.about?`<small>${escape(c.about)}</small>`:''}
          <progress max="${Math.max(1,decks.length)}" value="${read}" aria-label="Decks read"></progress>
          <small>${read} of ${plural(decks.length,'deck')} read${coming?' · '+coming+' more to come':''}${result?' · Final test '+result.right+' of '+result.total:''}</small></div></a>` }).join('')}</div>`
      :`<div class="empty">${icon('stack',34)}<h2>No courses yet</h2><p>A course gathers several decks in a reading order, with a test at the end.</p></div>`}`
    return
  }
  if (step==='test') return courseTest(course,serial)
  const {decks,coming,read}=chapters(course), result=store.tests()[course.key], next=decks.find(d=>!finished.has(deckId(d)))
  main.innerHTML=`<div class="page-head"><a class="return" href="#courses">${icon('back')} Courses</a><span class="chip"><b>${read}</b> of ${decks.length} read</span></div>
    <h1 class="title">${escape(course.name)}</h1>
    ${course.about?`<p class="about">${escape(course.about)}</p>`:''}
    ${next?`<div class="actions bar"><a class="primary" href="${link(next)}">${icon('next')}${read?'Continue':'Start'}: ${escape(next.title)}</a></div>`:''}
    <ol class="chapters">${decks.map((d,i)=>`<li><span class="step ${finished.has(deckId(d))?'done':''}">${finished.has(deckId(d))?icon('check',15):i+1}</span>${entry(d)}</li>`).join('')}</ol>
    ${coming?`<p class="fine">${plural(coming,'more deck')} will join this course.</p>`:''}
    <h2 class="sub">Final test</h2>
    ${complete(course)?`<div class="actions bar"><a class="${result?'secondary':'primary'}" href="#courses/${course.key}/test">${icon('quiz')}${result?'Take the test again':'Take the final test'}</a></div>
      ${result?`<p class="fine">Your best result: ${result.right} of ${result.total}, on ${format(result.d)}.</p>`:''}`
      :`<p class="fine">${coming && read===decks.length?'The test opens when every deck of the course has arrived.':'Read every deck of the course to open its test.'}</p>`}`
}
async function courseTest(course,serial) {
  const home=`<a class="return" href="#courses/${course.key}">${icon('back')} Course</a>`
  if (!complete(course)) return location.replace('#courses/'+course.key)
  if (drill?.kind!=='course' || drill.key!==course.key) {
    main.innerHTML='<p class="loading">Preparing the test…</p>'
    let items=course.test.filter(sound).map(q=>({q}))
    if (!items.length) {
      // A course without questions of its own is tested on ten drawn from its decks.
      const found=await Promise.all(chapters(course).decks.map(async entry=>{
        try { return (await loadDeck(entry)).quiz.map(q=>({q,entry})) } catch { return [] }
      }))
      items=found.flat().map(item=>[Math.random(),item]).sort((a,b)=>a[0]-b[0]).slice(0,10).map(pair=>pair[1])
    }
    if (serial!==routeSerial) return
    drill={kind:'course',key:course.key,items,at:0,picks:[]}
  }
  if (!drill.items.length) {
    main.innerHTML=`<div class="page-head">${home}</div><div class="empty">${icon('quiz',34)}<h2>No test yet</h2><p>This course and its decks carry no test questions.</p></div>`
    return
  }
  if (drill.at>=drill.items.length) {
    const total=drill.items.length, right=drill.items.filter((item,i)=>drill.picks[i]===item.q.answer).length
    if (!drill.kept) {
      drill.kept=true
      store.setTest(course.key,right,total)
      celebrate()
    }
    main.innerHTML=`<div class="page-head">${home}</div><div class="empty">${icon('medal',34)}<h2>${right} of ${total} right</h2>
      <p>${right===total?'Every answer right.':'The explanation under each answer shows what to read again.'} Your best result is kept on the course page.</p>
      <a class="primary" href="#courses/${course.key}">${icon('stack')}Back to the course</a></div>`
    return
  }
  const {q,entry:from}=drill.items[drill.at], picked=drill.picks[drill.at]
  const show=(from?from.rid:course.decks.some(id=>entryOf(id)?.rid))?rich:escape
  main.innerHTML=`<div class="page-head">${home}<span class="chip">${icon('quiz',17)}<b>${drill.at+1}</b> of ${drill.items.length}</span></div>
    <section class="reader ${from?kind(from)[0]:'own'}">
      <article class="card deep quiz still"><div class="sheet"><div class="copy" aria-live="polite">
        <div class="eyebrow">${from?typeLabel(from):`<span class="type">${icon('stack',17)}Course</span>`}<i></i>Final test</div>
        <small class="from">${escape(from?from.title:course.name)}</small>
        <h2>${show(q.q)}</h2>
        <div class="options">${q.options.map((o,k)=>`<button data-do="course-answer" data-i="${k}" ${picked==null?'':'disabled'} class="${picked==null?'':k===q.answer?'right':k===picked?'wrong':''}">${show(o)}</button>`).join('')}</div>
        ${picked==null?'':`<p class="why"><b>${picked===q.answer?'Correct.':'Not quite.'}</b> ${show(q.why)}</p>`}
      </div></div></article>
      <div class="below"><div class="controls wide">${picked==null?'':button('course-next','next',drill.at+1<drill.items.length?'Next question':'See the score','primary',true)}</div></div>
    </section>`
  typeset()
}
// Progress: today's goal, streaks, a calendar of reading days, totals and milestones.
function calendar(log,goal) {
  const now=today(), start=store.shift(now,-98-(new Date(now+'T12:00Z').getUTCDay()+6)%7)
  let cells='', active=0
  for (let i=0;i<105;i++) {
    const day=store.shift(start,i), n=store.units(log[day])
    if (n) active++
    cells+=`<i class="${day>now?'later':!n?'':goal && n>=goal?'l3':n>=(goal || 10)/2?'l2':'l1'}" title="${format(day)}${n?' · '+n:''}"></i>`
  }
  return `<div class="cal" role="img" aria-label="${plural(active,'active day')} in the last fifteen weeks">${cells}</div>
    <small class="legend"><i></i>Quiet<i class="l1"></i>Some<i class="l3"></i>${goal?'Goal met':'Most'}</small>`
}
async function youPage(serial) {
  await backfill()
  if (serial!==routeSerial) return
  const goal=store.goal(), done=doneToday(), count=tally(), asked=count.right+count.wrong, groups=new Map()
  store.award(count)
  for (const d of everyDeck()) {
    const label=d.rid?d.trackName:d.type
    const group=groups.get(label) ?? groups.set(label,{all:0,read:0,look:kind(d)[0]}).get(label)
    group.all++
    if (finished.has(deckId(d))) group.read++
  }
  // Every milestone reached, and the next one on each ladder.
  const next=new Set(), miles=store.milestones(count).filter(mile=>{
    const rung=mile.key.replace(/\d+$/,'')
    if (mile.date) return true
    if (next.has(rung)) return false
    return next.add(rung)
  })
  main.innerHTML=`<div class="page-head"><h1>Your progress</h1></div>
    <section class="goal"><div class="dial">${ring(done,goal,116)}<div><b>${done}</b><small>${goal?'of '+goal:'today'}</small></div></div>
      <div><h2>${!goal?plural(done,'card')+' today':done>=goal?'Goal reached today':plural(goal-done,'card')+' to go today'}</h2>
        <p>Reading a card, reviewing one or answering a quiz question each count as one.</p>
        <label class="filter"><select data-set="goal" aria-label="Daily goal">${store.goals.map(g=>`<option value="${g}" ${g===goal?'selected':''}>${g?'Goal: '+g+' a day':'No daily goal'}</option>`).join('')}</select>${icon('down',16)}</label></div>
    </section>
    ${todayBlock()}
    ${streaks()?`<h2 class="sub">Streaks</h2><div class="chips"><span class="chip">${icon('fire',17)}<b>${streak()}</b> deck streak</span>
      ${goal?`<span class="chip">${icon('fire',17)}<b>${count.streak}</b> ${count.streak===1?'day':'days'} on goal</span>`:''}
      ${shown.filter(t=>t.decks.length).map(t=>`<span class="chip hue-${t.hue}">${icon('fire',17)}<b>${paperStreak(t)}</b> ${escape(t.name)} streak</span>`).join('')}</div>
      <p class="fine">Reach the source card to finish a deck. Read consecutive releases to keep a deck streak going. Days between releases never break it.</p>`:''}
    <h2 class="sub">Last fifteen weeks</h2>${calendar(store.days(),goal)}
    <h2 class="sub">Totals</h2>
    <dl class="stats"><div><dt>Decks finished</dt><dd>${count.decks}</dd></div><div><dt>Cards saved</dt><dd>${count.saved}</dd></div>
      <div><dt>Reviews done</dt><dd>${count.reviews}</dd></div><div><dt>Questions right</dt><dd>${asked?Math.round(100*count.right/asked)+'%':'–'}</dd>${asked?`<small>${count.right} of ${asked}</small>`:''}</div></dl>
    ${groups.size?`<h2 class="sub">Decks read</h2><div class="bars">${[...groups].map(([label,group])=>`<div class="${group.look}"><span>${escape(label)}</span>
      <progress max="${group.all}" value="${group.read}" aria-label="${escape(label)}"></progress><small>${group.read} of ${group.all}</small></div>`).join('')}</div>`:''}
    <h2 class="sub">Milestones</h2>
    <div class="miles">${miles.map(mile=>`<div class="${mile.date?'won':''}">${icon('medal',24)}<div><strong>${escape(mile.label)}</strong>
      <small>${mile.date?format(mile.date):mile.have+' of '+mile.need}</small></div></div>`).join('')}</div>`
}
async function readBackup(file) {
  try {
    pending=store.inspect(await file.text())
    const d=pending.data, when=/^\d{4}-\d\d-\d\d/.test(pending.exported)?'Saved on '+format(pending.exported.slice(0,10),true)+'. ':''
    dialog('Restore this backup?',`<p>${when}It holds ${plural(Object.keys(d.saved).length,'saved card')}, ${plural(d.stashes.length,'stash','stashes')},
      ${plural(d.finished.length,'finished deck')} and ${plural(d.favourites.length,'favourite deck')}.</p>
      <p>Restoring adds them to what is already on this phone. Nothing here is removed.</p>
      <div class="actions">${button('restore-go','check','Restore','primary',true)}${button('close','','Cancel','secondary',true)}</div>`)
  } catch { toast('That file isn’t a Kindling backup.') }
}
async function share(text,title,copy=false) {
  if (!copy && navigator.share) {
    try { await navigator.share({text,title}); return }
    catch (e) { if (e.name==='AbortError') return }
  }
  if (copy && navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); toast('Registration copied'); return } catch {}
  }
  dialog(escape(title),`<p>Copy this message into your messaging app.</p><textarea aria-label="Message" readonly>${escape(text)}</textarea>`)
  $('textarea').select()
}

document.addEventListener('click',async e=>{
  const target=e.target.closest('[data-do]')
  if (!target) return
  const action=target.dataset.do
  try {
    switch(action) {
      case 'mode':
        document.documentElement.dataset.mode=dark()?'light':'dark'
        localStorage.setItem('kindling.mode',document.documentElement.dataset.mode)
        header(); break
      case 'settings': await settings(); break
      case 'close': modal.close(); break
      case 'push':
        target.disabled=true
        try {
          const enabled=await device.togglePush()
          if (modal.open) await settings(); else await locked()
          toast((enabled?'Enabled. ':'Disabled. ')+'Send your updated registration.')
        } finally { target.disabled=false }
        break
      case 'share': case 'copy': await share(await device.registration(),'Kindling registration',action==='copy'); break
      case 'refresh': modal.close(); await device.setupPush(); await sync(true); break
      case 'retry': location.reload(); break
      case 'next': move(1); break
      case 'previous': move(-1); break
      case 'again': { modal.close();pos=0; const all=scores(); delete all[deckId(deck)]; localStorage.setItem('kindling.quiz',JSON.stringify(all)); drawCard();break }
      case 'archive': modal.close(); location.hash='archive'; break
      case 'papers': modal.close(); location.hash=deck?.section==='science'?'science':'research'; break
      case 'terms': glossary(); break
      case 'streaks': localStorage.setItem('kindling.streaks',streaks()?'off':'on'); await settings(); header(); if (['research','science'].includes(view())) researchList(view()); if (view()==='you') await route(); break
      case 'term-review': store.setTerms(!store.termsOn()); await settings(); break
      case 'backup': {
        const file=URL.createObjectURL(new Blob([JSON.stringify(store.backup())],{type:'application/json'}))
        const save=Object.assign(document.createElement('a'),{href:file,download:'kindling-backup-'+today()+'.json'})
        document.body.append(save)
        save.click()
        save.remove()
        setTimeout(()=>URL.revokeObjectURL(file),60000)
        toast('Backup saved with this phone’s downloads')
        break
      }
      case 'restore': {
        const input=Object.assign(document.createElement('input'),{type:'file',accept:'application/json,.json'})
        input.onchange=()=>input.files[0] && readBackup(input.files[0])
        input.click()
        break
      }
      case 'restore-go':
        if (!pending) break
        store.restore(pending.data)
        pending=null
        favourites=new Set(stored('favourites'))
        finished=new Set(stored('finished'))
        store.award(tally())
        // The deck on screen reopens at its restored place.
        latestRead=''
        modal.close()
        await route()
        toast('Backup restored')
        break
      case 'keep': {
        const card=deck.cards[pos], id=cardId(deck,card)
        if (store.saved()[id]) { await cardDialog(id); break }
        store.keep(id,store.sig(card.heading+'\n'+card.text))
        target.setAttribute('aria-pressed','true')
        target.title='Saved. Add a note or a stash'
        target.setAttribute('aria-label',target.title)
        toast('Card saved. Tap the bookmark again to add a note or a stash.')
        celebrate()
        break
      }
      case 'card': await cardDialog(target.dataset.id); break
      case 'simple': store.setSimple(!store.simple()); spot=0; drawCard(); break
      case 'course-answer': {
        if (drill.picks[drill.at]!=null) break
        drill.picks[drill.at]=Number(target.dataset.i)
        store.bump('q')
        header()
        await coursesPage(routeSerial)
        break
      }
      case 'course-next': drill.at++; await coursesPage(routeSerial); scrollTo(0,0); break
      case 'unkeep':
        if (!sure(target,'Remove for good?')) break
        store.drop(target.dataset.id)
        dirty=false
        modal.close()
        if (view()==='saved') await route()
        else if (['home','read','paper'].includes(view())) drawCard()
        toast('Card removed')
        break
      case 'write': writeDialog(target.dataset.id,target.dataset.stash); break
      case 'write-save': {
        const heading=modal.querySelector('[data-own=heading]').value.trim()
        if (!heading) { toast('Add a heading first.'); break }
        store.compose(heading,modal.querySelector('[data-own=text]').value,target.dataset.stash,target.dataset.id || undefined)
        dirty=false
        modal.close()
        if (view()==='saved') await route()
        toast('Card saved')
        celebrate()
        break
      }
      case 'stash-toggle':
        store.toggleStash(target.dataset.id,target.dataset.stash)
        target.setAttribute('aria-pressed',String(target.getAttribute('aria-pressed')!=='true'))
        dirty=true
        break
      case 'stash-new':
        target.outerHTML=`<span class="adder"><input type="text" data-name maxlength="60" placeholder="Stash name" aria-label="New stash name" autocomplete="off" data-enter="stash-save">${
          button('stash-save','check','Add','pill',true,`data-card="${escape(target.dataset.id)}"`)}</span>`
        $('[data-name]').focus()
        break
      case 'stash-create': ask('New stash','','stash-save'); break
      case 'stash-rename': ask('Rename this stash',store.stashes().find(s=>s.id===target.dataset.id)?.name ?? '','stash-save',`data-id="${escape(target.dataset.id)}"`); break
      case 'stash-save': {
        const name=modal.querySelector('[data-name]').value.trim()
        if (!name) { toast('Give the stash a name first.'); break }
        if (target.dataset.id) store.renameStash(target.dataset.id,name)
        else {
          const id=store.addStash(name)
          celebrate()
          if (target.dataset.card) {
            store.toggleStash(target.dataset.card,id)
            dirty=true
            await cardDialog(target.dataset.card)
            break
          }
        }
        modal.close()
        await route()
        break
      }
      case 'stash-delete':
        if (!sure(target,'Delete this stash?')) break
        store.removeStash(target.dataset.id)
        location.hash='saved/stashes'
        toast('Stash deleted. Its cards stay saved.')
        break
      case 'listen':
        if (listening==='on') { listen('paused'); break }
        if (deck.cards[pos].role==='quiz') { toast('Listening starts again after the test questions.'); break }
        listen('on')
        narrate()
        break
      case 'voice-test':
        voice.say('This is how a deck sounds at this speed.',{rate:store.rate(),voice:store.voice()},failed=>failed && toast('This phone can’t read aloud right now.'))
        break
      case 'reveal': drill.open=true; await reviewPage(routeSerial); break
      case 'grade': {
        const good=target.dataset.good==='1', id=drill.queue.shift()
        store.grade(id,good)
        if (good) drill.done++; else drill.queue.push(id)
        drill.open=false
        header()
        await reviewPage(routeSerial)
        if (store.goal() && doneToday()===store.goal()) toast('Daily goal reached')
        celebrate()
        break
      }
      case 'review-more': drill=null; await reviewPage(routeSerial); break
      case 'daily-answer': {
        const state=store.daily(), retry=drill.kind==='retry', i=retry?drill.queue[drill.at]:drill.at
        const found=await question(state.items[i]), pick=Number(target.dataset.i)
        if (!found || (retry?drill.picks[i]:state.picks[i])!=null) break
        const right=pick===found.q.answer
        if (retry) drill.picks[i]=pick
        else {
          state.picks[i]=pick
          state.ok[i]=right?1:0
          store.setDaily(state)
          store.bump('q')
        }
        store.answered(...state.items[i],right)
        header()
        await quizPage(routeSerial)
        if (!retry && store.goal() && doneToday()===store.goal()) toast('Daily goal reached')
        celebrate()
        break
      }
      case 'daily-next': drill.at++; await quizPage(routeSerial); scrollTo(0,0); break
      case 'daily-retry': {
        const state=store.daily(), log=store.qlog()
        drill={kind:'retry',queue:state.items.map((_,i)=>i).filter(i=>log[state.items[i].join('?')]?.ok===0),at:0,picks:{}}
        await quizPage(routeSerial)
        break
      }
      case 'answer': {
        const card=deck.cards[pos], all=scores()
        if (card?.role!=='quiz' || all[deckId(deck)]?.[card.n]!=null) break
        const mine=all[deckId(deck)] ?? []
        mine[card.n]=Number(target.dataset.i)
        all[deckId(deck)]=mine
        localStorage.setItem('kindling.quiz',JSON.stringify(all))
        store.answered(deckId(deck),card.n,mine[card.n]===card.answer)
        drawCard(); celebrate(); break
      }
      case 'report': await share('Kindling — '+deck.title+' ('+deck.date+')\nI spotted an issue on card '+(pos+1)+'. ', 'Report this deck'); break
      case 'clear': filter='';library();break
      case 'heart': {
        const id=target.dataset.id
        if (favourites.has(id)) favourites.delete(id); else favourites.add(id)
        save('favourites',favourites)
        if (view()==='favourites') library()
        else if (['research','science'].includes(view())) researchList(view())
        else target.outerHTML=heart(id)
        toast(favourites.has(id)?'Saved to favourites':'Removed from favourites')
        break
      }
    }
  } catch (error) { toast(action==='push'?error.message:'Couldn’t finish that action. Please retry.') }
})
modal.addEventListener('close',()=>{
  if (modal.querySelector('#message')) document.body.append($('#message'))
  // A note or a stash changed in the dialog shows on the list behind it.
  if (dirty && view()==='saved') route()
  dirty=false
})
document.addEventListener('input',e=>{
  if (!e.target.dataset?.note) return
  store.note(e.target.dataset.note,e.target.value)
  dirty=true
})
document.addEventListener('change',async e=>{
  const setting=e.target.dataset?.set
  if (setting==='goal') {
    store.setGoal(Number(e.target.value))
    header()
    if (view()==='you') await route()
  }
  if (setting==='rate') store.setRate(Number(e.target.value))
  if (setting==='voice') store.setVoice(e.target.value)
})
modal.addEventListener('click',e=>{
  if (e.target!==modal) return
  const rect=modal.getBoundingClientRect()
  if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) modal.close()
})
document.addEventListener('keydown',e=>{
  if (e.target.matches?.('input,textarea,select')) {
    if (e.key==='Enter' && e.target.dataset.enter) {
      e.preventDefault()
      e.target.closest('dialog,main').querySelector(`[data-do="${e.target.dataset.enter}"]`)?.click()
    }
    return
  }
  if ((e.key==='Enter' || e.key===' ') && e.target.matches?.('[role=button][data-do]')) {
    e.preventDefault()
    e.target.click()
  }
  if (e.key==='ArrowRight') move(1)
  if (e.key==='ArrowLeft') move(-1)
})
window.addEventListener('hashchange',()=>{ listen('off');filter='';modal.close();route();scrollTo(0,0) })
async function init() {
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(()=>toast('Offline setup failed. Reload to retry.'))
      navigator.serviceWorker.addEventListener('message',async event=>{
        const target=event.data?.hash ?? (event.data?.open && 'read/'+event.data.open)
        if (target) { await sync(true);location.hash=target }
      })
    }
    favourites=new Set(stored('favourites'))
    finished=new Set(stored('finished'))
    store.award(tally())
    // Phones list their voices a moment after the first request for them.
    if (voice.supported) {
      voice.voices()
      speechSynthesis.addEventListener?.('voiceschanged',()=>{ if (modal.open && $('[data-do=voice-test]') && !$('[data-set=voice]')) settings() })
    }
    phoneId=await device.connect()
    header()
    await device.setupPush()
    await sync()
    window.addEventListener('online',()=>sync())
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) sync()})
    setInterval(()=>{if (!document.hidden && navigator.onLine) sync()},300000)
  } catch {errorScreen('Use Chrome over HTTPS with site storage enabled to keep your key on this phone.')}
}
init()
