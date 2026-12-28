// Reads a card aloud with a voice installed on the phone. This app sends nothing anywhere itself.
export const supported = 'speechSynthesis' in self && 'SpeechSynthesisUtterance' in self
let turn = 0, current
export function stop() {
  turn++
  current = null
  if (supported) speechSynthesis.cancel()
}
// English voices, those kept on the phone first. A voice marked as online may send the text it reads to its service.
export function voices() {
  if (!supported) return []
  const rank = voice=>(voice.localService?0:2)+(/^en[-_]GB/i.test(voice.lang)?0:1)
  return speechSynthesis.getVoices().filter(voice=>/^en([-_]|$)/i.test(voice.lang)).sort((a,b)=>rank(a)-rank(b) || a.name.localeCompare(b.name))
}
// The reader's choice, else the phone's default voice when it is kept on the phone, else another voice that is.
function pick(choice) {
  const all = voices()
  return all.find(voice=>voice.voiceURI===choice) ?? all.find(voice=>voice.default && voice.localService) ?? all.find(voice=>voice.localService)
}
// Calls done() when the text has been spoken, or done(reason) when the phone could not speak it.
export function say(text,{rate=1,voice=''},done) {
  const busy = supported && (speechSynthesis.speaking || speechSynthesis.pending)
  stop()
  const mine = turn
  const speak = ()=>{
    if (mine!==turn) return
    current = new SpeechSynthesisUtterance(text)
    const chosen = pick(voice)
    if (chosen) current.voice = chosen
    current.lang = chosen?.lang ?? 'en-GB'
    current.rate = rate
    current.onend = ()=>{ if (mine===turn) done() }
    current.onerror = event=>{ if (mine===turn && !['interrupted','canceled'].includes(event.error)) done(event.error || 'failed') }
    speechSynthesis.speak(current)
  }
  // Some phones drop a sentence that is queued while the last one is still being cancelled.
  if (busy) setTimeout(speak,80); else speak()
}
// A breath between cards. Pausing or stopping cancels it.
export function wait(ms,done) {
  const mine = turn
  setTimeout(()=>{ if (mine===turn) done() },ms)
}
// Short maths is read in words, the way a person would say it. Anything unknown, or too long to follow by ear,
// is named instead of spelled out. A card can carry its own spoken text for those.
const greek = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi chi psi omega'.split(' ')
const named = {times:'times',cdot:'times',div:'divided by',pm:'plus or minus',leq:'is at most',le:'is at most',geq:'is at least',ge:'is at least',neq:'is not equal to',ne:'is not equal to',
  approx:'is about',sim:'is distributed as',propto:'is proportional to',in:'in',notin:'not in',to:'to',rightarrow:'to',Rightarrow:'implies',implies:'implies',mapsto:'maps to',leftarrow:'becomes',gets:'becomes',
  infty:'infinity',partial:'partial',nabla:'del',mid:'given',ldots:'and so on',dots:'and so on',cdots:'and so on',ell:'l',top:'transpose',prime:'prime',forall:'for all',exists:'there exists',
  cup:'union',cap:'intersection',subset:'subset of',land:'and',lor:'or',equiv:'is equivalent to',ll:'is much less than',gg:'is much greater than',varepsilon:'epsilon',varphi:'phi',vartheta:'theta'}
const calls = {log:'log',ln:'natural log',exp:'exp',sin:'sine',cos:'cosine',tan:'tangent',max:'max',min:'min',arg:'arg',det:'determinant',dim:'dimension',Pr:'probability'}
const big = {sum:'the sum',prod:'the product',int:'the integral',lim:'the limit'}
const marks = {hat:'hat',widehat:'hat',bar:'bar',overline:'bar',tilde:'tilde',dot:'dot'}
const fonts = ['mathrm','text','textrm','operatorname','mathit','textit','textbf','mathbf','mathbb','mathcal','boldsymbol','bm','mathsf','mathtt']
const spaces = ['quad','qquad','left','right','big','Big','bigl','bigr','Bigl','Bigr','displaystyle','textstyle','limits','nolimits']
const signs = {'+':'plus','-':'minus','=':'equals','<':'is less than','>':'is greater than','*':'times','/':'over','!':'factorial',',':','}
function mathWords(tex) {
  let i=0, called=0
  const fail=()=>{ throw Error('unreadable') }
  const blank=()=>{ while (tex[i]===' ' || tex[i]==='~') i++ }
  const command=()=>{ const name=/^[A-Za-z]+/.exec(tex.slice(i))?.[0] ?? tex[i] ?? fail(); i+=name.length; return name }
  // The words of a braced group, or of the single thing that follows.
  const arg=()=>{
    blank()
    if (tex[i]!=='{') return unit().words
    i++
    const words=run('}')
    i++
    return words
  }
  function unit() {
    blank()
    const c=tex[i]
    if (c===undefined || c==='}' || c==='&' || c==='^' || c==='_') fail()
    if (/[0-9]/.test(c)) { const n=/^[0-9]+(\.[0-9]+)?/.exec(tex.slice(i))[0]; i+=n.length; return {words:[n]} }
    if (/[A-Za-z]/.test(c)) { i++; return {words:[c],name:true} }
    if (c==='{') { i++; const words=run('}'); i++; return {words} }
    if (c==="'") { i++; return {words:['prime']} }
    if (c==='(' || c==='[') return {words:[c]}
    if (c==='|') {
      i++
      if (called) return {words:['given']}
      const words=run('|')
      i++
      return {words:['the absolute value of',...words]}
    }
    if (signs[c]) { i++; return {words:[signs[c]]} }
    if (c!=='\\') fail()
    i++
    if (/[,;:! ]/.test(tex[i])) { i++; return {words:[]} }
    const name=command()
    if (spaces.includes(name)) return {words:[]}
    if (greek.includes(name.toLowerCase())) return {words:[name.toLowerCase()],name:true}
    if (named[name]) return {words:[named[name]]}
    if (calls[name]) return {words:[calls[name]],name:true}
    if (big[name]) return {words:[big[name]],big:name}
    if (marks[name]) return {words:[...arg(),marks[name]],name:true}
    if (name==='vec') return {words:['vector',...arg()],name:true}
    if (name==='frac' || name==='dfrac' || name==='tfrac') {
      const top=arg(), bottom=arg()
      return {words:top.length+bottom.length>6?['the fraction,',...top,', over',...bottom,',']:[...top,'over',...bottom]}
    }
    if (name==='binom') { const n=arg(), k=arg(); return {words:[...n,'choose',...k]} }
    if (name==='sqrt') {
      blank()
      if (tex[i]==='[') { if (tex.slice(i,i+3)!=='[3]') fail(); i+=3; return {words:['the cube root of',...arg()]} }
      return {words:['the square root of',...arg()]}
    }
    if (fonts.includes(name)) {
      blank()
      const word=/^\{([A-Za-z][A-Za-z ]+)\}/.exec(tex.slice(i))
      if (!word) return {words:arg(),name:true}
      i+=word[0].length
      return {words:[word[1].trim()],name:true}
    }
    fail()
  }
  // One thing with what is attached to it: powers, subscripts, and the brackets of f(x).
  function term(before) {
    const base=unit()
    let words=base.words, name=base.name
    if (words[0]==='(' || words[0]==='[') {
      const close=words[0]==='('?')':']'
      i++
      if (before) called++
      const inside=run(close)
      if (before) called--
      i++
      words=before?['of',...inside,',']:['open bracket',...inside,'close bracket']
      name=false
    }
    let sub, sup
    for (blank();tex[i]==='^' || tex[i]==='_' || tex[i]==="'";blank()) {
      const mark=tex[i++]
      if (mark==="'") { words=[...words,'prime']; continue }
      const raw=/^\s*(\{[^{}]*\}|\\[A-Za-z]+|.)/.exec(tex.slice(i))?.[1].replace(/[{}\s]/g,'')
      const value=arg()
      if (mark==='_') sub=value
      else sup={value,raw}
    }
    if (base.big) {
      if (base.big==='lim') return {words:['the limit',...(sub?['as',...sub.map(word=>word==='to'?'goes to':word)]:[]),'of']}
      return {words:[...words,...(sub && sup?['from',...sub,'to',...sup.value]:sub?['over',...sub]:[]),'of']}
    }
    if (sub) words=[...words,'sub',...sub]
    if (sup) words=[...words,...({2:['squared'],3:['cubed'],'-1':['inverse'],'\\top':['transpose'],T:['transpose'],'*':['star'],'\\prime':['prime']}[sup.raw] ?? ['to the power',...sup.value])]
    return {words,name:name && !sub && !sup}
  }
  function run(stop) {
    const out=[]
    let before=false
    for (blank();i<tex.length && tex[i]!==stop;blank()) {
      const next=term(before)
      out.push(...next.words)
      before=!!next.name
    }
    if (stop && tex[i]!==stop) fail()
    return out
  }
  return run()
}
// The spoken form of one formula, or nothing when it is unknown or longer than the ear can follow.
export function mathAloud(tex,limit=12) {
  try {
    const words=mathWords(tex).filter(Boolean)
    if (!words.length || words.filter(word=>word!==',').join(' ').split(' ').length>limit) return ''
    return words.join(' ').replace(/ ,/g,',').replace(/,+/g,',').replace(/^,\s*|,\s*$/g,'')
  } catch { return '' }
}
export const plain = text=>String(text).replace(/\$\$([^$]+)\$\$/g,(_,tex)=>' '+(mathAloud(tex,14) || 'an equation, shown on the card')+'. ')
  .replace(/\$([^$]+)\$/g,(_,tex)=>' '+(mathAloud(tex) || 'a formula')+' ').replace(/\s+([.,;:!?])/g,'$1').replace(/\.{2,}/g,'.').replace(/\s+/g,' ').trim()
// One sentence at a time, so that a pause resumes at the sentence it interrupted.
export const lines = texts=>texts.filter(Boolean).flatMap(text=>plain(text).split(/(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)).filter(Boolean)
