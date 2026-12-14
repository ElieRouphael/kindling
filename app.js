import {icon} from './icons.js'
import * as device from './device.js'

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
    const fig=deck?.cards[pos]?.figure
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
const today = ()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date())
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
let toastTimer, timer, routeSerial=0, latestRead='', originView='archive'
function toast(text) {
  clearTimeout(toastTimer)
  const notice = $('#message')
  if (modal.open) modal.append(notice)
  else document.body.append(notice)
  notice.textContent=text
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
  const count=streak()
  const current=['read','paper'].includes(view())?originView:view()
  $('nav').innerHTML=[['home','home','Home'],['archive','archive','Archive'],['research','paper','Research'],['science','lab','Discover'],['favourites','heart','Favourites']].map(
    ([page,glyph,label])=>`<a href="#${page}" ${current===page?'aria-current="page"':''}>${icon(glyph)}${label}</a>`).join('')
  $('#tools').innerHTML=`${streaks()?`<button id="streak" data-do="streak" aria-label="${count} deck streak">${icon('fire',21)}<b>${count}</b><span>deck streak</span></button>
    <i></i>`:''}${button('mode',dark()?'sun':'moon','Use '+(dark()?'light':'dark')+' mode','tool')}
    ${button('settings','settings','Settings','tool')}`
  $('meta[name=theme-color]').content=dark()?'#161c24':'#faf9f5'
}
function dialog(title,body) {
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
  dialog('This phone',setupBody(push)+`<hr><div class="row"><div><strong>Streaks</strong><small>Show reading streaks in the header and on the lists</small></div>
    ${button('streaks','fire',streaks()?'Hide':'Show','secondary',true)}</div>
  <hr><div class="row"><strong>Offline library</strong>${button('refresh','refresh','Check for decks','secondary',true)}</div>
  <small>Once opened, decks are available offline. Clearing browser data also removes the reading key, favourites and streak.</small>`)
}
async function locked() {
  const push=await device.subscription()
  main.innerHTML=`<section class="pairing"><div class="a3 art"></div><div><h1>Unlock Kindling</h1>
    ${setupBody(push)}<hr>${button('refresh','refresh','Check for access','secondary',true)}</div></section>`
}
function errorScreen(message) {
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
      const was=JSON.stringify([all,papers]), old=index[0]?.date, seen=shown.map(t=>t.decks.length).join()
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
      refreshDates()
      const change=was!==JSON.stringify([all,papers]) || old!==index[0]?.date || seen!==shown.map(t=>t.decks.length).join()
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
  main.innerHTML=`<div class="page-head"><h1>${saved?'Favourites':'Archive'}</h1>
    <label class="filter"><select aria-label="Filter by type"><option value="">All types</option>
    ${Object.keys(categories).map(t=>`<option ${t===filter?'selected':''}>${t}</option>`).join('')}</select>${icon('down',16)}</label></div>
    ${list.length?`<div class="shelf">${list.map(entry).join('')}</div>`:
    `<div class="empty">${icon(saved?'heart':'archive',34)}<h2>${filter?'No decks of this type':saved?'No favourites yet':'No decks yet'}</h2>
      <p>${filter?'Try a different filter.':saved?'Tap the heart on any deck to save it on this phone.':'New decks arrive on Monday, Wednesday, Friday and Sunday.'}</p>
      ${filter?button('clear','','Show all types','secondary',true) : ''}</div>`}
  `
  $('select').onchange=e=>{filter=e.target.value;library()}
}
function entry(d) {
  if (d.rid) return `<article class="entry paper ${kind(d)[0]}">
    <a href="#paper/${d.rid}"><div class="entry-copy"><div>${typeLabel(d)}<small>${format(d.date)}</small></div>
    <h2>${escape(d.title)}</h2><small>${escape(d.paper ?? d.concept ?? '')}</small>
    <small>${[d.authors,view()==='favourites' && d.trackName,finished.has(d.rid) && 'Read'].filter(Boolean).map(escape).join(' · ')}</small></div></a>
    ${heart(d.rid)}</article>`
  return `<article class="entry ${categories[d.type][0]}">
    <a href="#read/${deckId(d)}">${art(d.art)}<div class="entry-copy"><div>${typeLabel(d)}<small>${format(d.date)}</small></div>
    <h2>${escape(d.title)}</h2><small>${escape(d.category)}${d.archiveId?' · Earlier edition':''}${finished.has(deckId(d))?' · Read':''}</small></div></a>
    ${heart(deckId(d))}</article>`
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
  const d=deck, card=d.cards[pos], length=d.cards.length
  const end=pos===length-1
  if (end && !finished.has(deckId(d))) {
    finished.add(deckId(d))
    save('finished',finished)
    header()
  }
  const paper=!!d.rid, show=paper?rich:escape
  const quiz=card.role==='quiz', picked=quiz?scores()[deckId(d)]?.[card.n]:undefined
  const cue=quiz?'Question '+(card.n+1)+' of '+d.quiz.length:card.role==='source'?'Source':card.role==='takeaway'?(paper?'What next':'Try this'):paper?(card.section ?? d.trackName):d.category
  const isRead=view()==='read' || paper
  const back={favourites:'Favourites',research:'Research',science:'Discover'}[originView] || 'Archive'
  main.innerHTML=`<div class="page-head">
    ${isRead?`<a class="return" href="#${originView}">${icon('back')} ${back}</a>`:
    `<h1>${d.date===today()?'Today’s deck':'Latest deck'}</h1>`}
    <time datetime="${d.date}">${icon('calendar',17)}${format(d.date,true)}</time></div>
    <section class="reader ${kind(d)[0]}">
      <article class="card ${card.role}${paper?' deep':''}" aria-label="Card ${pos+1} of ${length}">
        <div class="progress" aria-hidden="true">${d.cards.map((_,i)=>`<span class="${i<=pos?'filled':''}"></span>`).join('')}</div>
        ${heart(deckId(d))}
        <div class="sheet ${direction}" aria-live="polite" aria-atomic="true">
          <div class="copy">
            <div class="eyebrow">${typeLabel(d)}<i></i>${escape(cue)}</div>
            <h2 class="${card.heading.length>34?'long':''}">${paper?rich(card.heading):escape(card.heading)}</h2>
            ${paper && card.figure?`<figure class="fig"><figcaption>${escape(card.figure.caption ?? '')}</figcaption></figure>`:''}
            ${quiz?`<div class="options">${card.options.map((o,i)=>`<button data-do="answer" data-i="${i}" ${picked===undefined?'':'disabled'} class="${picked===undefined?'':i===card.answer?'right':i===picked?'wrong':''}">${show(o)}</button>`).join('')}</div>
            ${picked===undefined?'':`<p class="why"><b>${picked===card.answer?'Correct.':'Not quite.'}</b> ${show(card.why)}</p>`}`:
            `<p>${paper?rich(card.text):escape(card.text)}</p>`}
            ${paper && d.paper && card.role==='hook'?`<small class="cite"><b>${escape(d.paper)}</b>${escape(d.authors)}</small>`:''}
            ${card.role==='source' && card.url?.startsWith('https://')?`<a class="source-link" href="${escape(card.url)}" target="_blank" rel="noopener noreferrer">Read the original ${icon('external',18)}</a>`:''}
          </div>${paper || quiz?'':art(card.figure ?? d.art)}
        </div>
      </article>
      <div class="below">
        <span class="hint">Tap or swipe to move</span>
        <div class="controls">
          ${button('previous','back','Previous card','circle prev',false,pos===0?'disabled':'')}
          <span class="counter"><b>${pos+1}</b><i>/</i>${length}</span>
          ${button('next',end?'check':'next',end?'Finish deck':'Next card','circle next')}
        </div>
        <div class="links">${paper && d.terms?.length?button('terms','book','Key terms','report',true):''}${button('report','flag','Report this deck','report',true)}</div>
      </div>
    </section>`
  gestures($('.card'))
  drawFigures()
  typeset()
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
  if (!deck || !$('.card') || modal.open) return
  if (pos+step<0) return
  if (pos+step>=deck.cards.length) {
    const mine=scores()[deckId(deck)] || [], total=deck.quiz?.length
    dialog('Deck complete',`<p>You’ve finished <strong>${escape(deck.title)}</strong>. Your progress is saved on this phone.</p>
      ${total?`<p class="score">${mine.filter(v=>v!=null).length<total?'You skipped some questions. ':''}Questions right: <strong>${deck.quiz.filter((q,i)=>mine[i]===q.answer).length} of ${total}</strong></p>`:''}
      <div class="actions">${deck.rid?button('papers',kind(deck)[1],deck.section==='science'?'More '+deck.trackName.toLowerCase():'More papers','primary',true):button('archive','archive','Browse archive','primary',true)}${button('again','repeat','Read again','secondary',true)}</div>`)
    return
  }
  pos+=step
  drawCard(step>0?'forward':'backward')
}
async function route() {
  if (!loaded) return
  const serial=++routeSerial
  header()
  if (['archive','favourites'].includes(view())) {
    originView=view()
    return library()
  }
  if (['research','science'].includes(view())) {
    originView=view()
    return researchList(view())
  }
  const requested=['read','paper'].includes(view())?location.hash.split('/')[1]:null
  const entry=view()==='paper'?shown.flatMap(t=>t.decks).find(d=>d.rid===requested):
    requested?index.find(d=>deckId(d)===requested):index.find(d=>!d.archiveId)
  if (!entry) {
    main.innerHTML=`<div class="empty"><h1>This deck isn’t available yet</h1><p>Check for new decks or choose an earlier one.</p>
      ${button('refresh','refresh','Check for decks','primary',true)}${button('archive','archive','Archive','secondary',true)}</div>`
    return
  }
  if (entry.rid && originView!=='favourites') originView=entry.section
  const name=deckId(entry)
  if (!deck || deckId(deck)!==name) main.innerHTML='<p class="loading">Opening deck…</p>'
  try {
    const next=await device.read(name)
    if (serial!==routeSerial) return
    if (entry.rid) {
      Object.assign(next,{rid:entry.rid,trackName:entry.trackName,section:entry.section,tone:entry.tone})
      // Each key term is also read once as a card, right after the opening question.
      const terms=Array.isArray(next.terms)?next.terms.filter(t=>t && typeof t.term==='string' && typeof t.text==='string'):[]
      next.terms=terms
      next.cards=[next.cards[0],...terms.map(t=>({role:'body',section:'Definition',heading:t.term,text:t.text})),...next.cards.slice(1)]
    }
    // Test questions come after the takeaway and before the source.
    const text=v=>typeof v==='string' && v
    next.quiz=(Array.isArray(next.quiz)?next.quiz:[]).filter(q=>q && text(q.q) && text(q.why) && Array.isArray(q.options) && q.options.length>1 && q.options.every(text) && Number.isInteger(q.answer) && q.answer>=0 && q.answer<q.options.length)
    next.cards=[...next.cards.slice(0,-1),
      ...next.quiz.map((q,n)=>({role:'quiz',heading:q.q,text:'',options:q.options,answer:q.answer,why:q.why,n})),next.cards.at(-1)]
    if (deckId(next)!==name || next.date!==entry.date || next.publishAt!==entry.publishAt || next.title!==entry.title || !visible(next)) throw Error()
    pos=latestRead===name?pos:0
    if (pos>=next.cards.length) pos=0
    latestRead=name
    deck=next
    drawCard()
  } catch {
    if (serial===routeSerial) main.innerHTML=`<div class="empty"><h2>Deck unavailable</h2><p>Connect to the internet to download this deck, then try again.</p>${button('refresh','refresh','Try again','primary',true)}${button('archive','archive','Archive','secondary',true)}</div>`
  }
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
      case 'streak':
        dialog('Your reading streak',`<p>You’re on a <strong>${streak()} deck streak</strong>. Reach the source card to finish a deck. Read consecutive releases to keep your streak going.</p>
          <p>New decks arrive on Mondays, Wednesdays, Fridays and Sundays. Days between releases never break your streak.</p>`); break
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
      case 'streaks': localStorage.setItem('kindling.streaks',streaks()?'off':'on'); await settings(); header(); if (['research','science'].includes(view())) researchList(view()); break
      case 'answer': {
        const card=deck.cards[pos], all=scores()
        if (card?.role!=='quiz' || all[deckId(deck)]?.[card.n]!=null) break
        const mine=all[deckId(deck)] ?? []
        mine[card.n]=Number(target.dataset.i)
        all[deckId(deck)]=mine
        localStorage.setItem('kindling.quiz',JSON.stringify(all))
        drawCard(); break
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
modal.addEventListener('close',()=>{ if (modal.querySelector('#message')) document.body.append($('#message')) })
modal.addEventListener('click',e=>{
  if (e.target!==modal) return
  const rect=modal.getBoundingClientRect()
  if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) modal.close()
})
document.addEventListener('keydown',e=>{
  if (e.key==='ArrowRight') move(1)
  if (e.key==='ArrowLeft') move(-1)
})
window.addEventListener('hashchange',()=>{ filter='';modal.close();route();scrollTo(0,0) })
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
