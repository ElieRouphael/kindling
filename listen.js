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
// Equations are not read out symbol by symbol. A lone symbol keeps its letters, anything longer is named.
export const plain = text=>String(text).replace(/\$\$[^$]+\$\$/g,' an equation, shown on the card. ')
  .replace(/\$([^$]+)\$/g,(_,tex)=>/^[A-Za-z0-9\s+=.,-]{1,12}$/.test(tex)?tex:' a formula ').replace(/\s+/g,' ').trim()
// One sentence at a time, so that a pause resumes at the sentence it interrupted.
export const lines = texts=>texts.filter(Boolean).flatMap(text=>plain(text).split(/(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)).filter(Boolean)
