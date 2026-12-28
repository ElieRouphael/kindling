// Reads a card aloud with the phone's own voice. Nothing is sent anywhere by this app.
export const supported = 'speechSynthesis' in self && 'SpeechSynthesisUtterance' in self
let turn = 0, current
export function stop() {
  turn++
  current = null
  if (supported) speechSynthesis.cancel()
}
// Calls done() when the text has been spoken, or done(reason) when the phone could not speak it.
export function say(text,rate,done) {
  stop()
  const mine = turn
  current = new SpeechSynthesisUtterance(text)
  current.lang = 'en-GB'
  current.rate = rate
  current.onend = ()=>{ if (mine===turn) done() }
  current.onerror = event=>{ if (mine===turn && !['interrupted','canceled'].includes(event.error)) done(event.error || 'failed') }
  speechSynthesis.speak(current)
}
// Equations are not read out symbol by symbol. Short ones keep their letters, longer ones are named.
export const plain = text=>String(text).replace(/\$\$[^$]+\$\$/g,' an equation, shown on the card. ')
  .replace(/\$([^$]+)\$/g,(_,tex)=>/^[\w\s+=.,-]{1,12}$/.test(tex)?tex:' a formula ').replace(/\s+/g,' ').trim()
