(()=>{
'use strict'
const $=s=>document.querySelector(s)
const page=document.documentElement,progress=$('#read-progress'),end=$('.site-end')
const scroll=$('#unseal'),letter=$('#letter'),bird=$('#ascension'),aerie=$('.aerie')
const quiet=()=>page.classList.contains('still')
const wisp=$('.guide'),lantern=wisp.querySelector('.lantern')
const bundle=wisp.querySelector('.wind-thread')
const threads=[...wisp.querySelectorAll('path[stroke]')]
let fire=0,delay=0,stopBurst,celebrated=false
const center=el=>{
  const {left,top,width,height}=el.getBoundingClientRect()
  return [left+width/2,top+height/2]
}
function stopLight(){
  clearTimeout(delay)
  cancelAnimationFrame(fire)
  wisp.setAttribute('hidden','')
  stopBurst?.()
}
// The luminous brush follows a new curve at each size. The three lines have
// different tail lengths. They are only redrawn during the two brief flights.
function trace(path,time,done){
  if(quiet()||document.hidden)return
  // The SVG is fixed to the viewport. Keep its trail and luminous tip
  // registered to the same ink when a short screen scrolls the letter.
  const offset=letter.open?letter.scrollTop:0
  let shift=0
  bundle.removeAttribute('transform')
  wisp.style.opacity='0'
  wisp.removeAttribute('hidden')
  for(const thread of threads)thread.setAttribute('d',path)
  const distance=threads[0].getTotalLength()
  const start=performance.now()
  function paint(now){
    if(quiet()||document.hidden)return stopLight()
    const t=Math.max(0,Math.min(1,(now-start)/time))
    const u=t*t*(3-2*t),head=u*distance
    const pt=threads[0].getPointAtLength(head)
    const intensity=Math.min(1,t*9,(1-t)*6)
    const dy=letter.open?offset-letter.scrollTop:0
    if(shift!==dy){
      bundle.setAttribute('transform','translate(0 '+dy+')')
      shift=dy
    }
    lantern.setAttribute('transform','translate('+pt.x+' '+(pt.y+dy)+') rotate('+(u*265)+')')
    wisp.style.opacity=intensity
    threads.forEach((line,i)=>{
      const length=Math.min(head,(i===2?176:i===1?88:48)*intensity)
      line.setAttribute('stroke-dasharray',length+' '+(distance+2))
      line.setAttribute('stroke-dashoffset',length-head)
    })
    if(t<1)fire=requestAnimationFrame(paint)
    else{
      wisp.setAttribute('hidden','')
      done?.()
    }
  }
  fire=requestAnimationFrame(paint)
}
function burst(id,x,y,power){
  if(quiet())return
  stopBurst?.()
  stopBurst=window.fjpmGold?.($(id),x,y,power)
}
function prepare(){
  if(!bird.hasAttribute('src'))bird.src=bird.dataset.src
  window.fjpmFlight?.warm()
}
if('IntersectionObserver' in window){
  const warm=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){prepare();warm.disconnect()}
  },{rootMargin:'650px'})
  warm.observe(end)
}
// The socket has its final footprint from the first layout. Only a real
// finish releases the scroll. We fly the same SVG, then return it to the
// button, without moving focus, scrolling the page or cloning a control.
const offer=$('.night-offer'),socket=scroll.querySelector('.keepsake'),roll=socket.querySelector('img')
const signal=detail=>document.dispatchEvent(new CustomEvent('scroll-award',{detail}))
let settling=0,impact=0
function seatScroll(interrupt=false){
  if(offer.hidden&&celebrated)return
  if(interrupt&&!offer.hidden){
    signal('cancel')
    stopLight()
  }
  clearTimeout(impact)
  clearTimeout(settling)
  if(roll.parentNode!==socket)socket.appendChild(roll)
  offer.hidden=true
  offer.classList.remove('struck')
  scroll.classList.remove('awaiting')
  celebrated=true
}
function positionScroll(){
  const box=socket.getBoundingClientRect()
  const width=Math.min(430,innerWidth*.705,innerHeight*.76)
  if(!box.width||box.top>innerHeight||box.bottom<0||width<=0)return false
  offer.style.setProperty('--gift-width',width+'px')
  offer.style.setProperty('--land-x',box.left+box.width/2-innerWidth*.5+'px')
  offer.style.setProperty('--land-y',box.top+box.height/2-innerHeight*.51+'px')
  offer.style.setProperty('--land-scale',box.width/width)
  return true
}
function arrive(here){
  if(letter.open||celebrated)return
  if(!here){
    if(!offer.hidden)seatScroll(true)
    return
  }
  if(!offer.hidden||document.hidden||$('dialog[open]'))return
  prepare()
  page.classList.add('gilded')
  if(quiet()||matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active)').matches||!window.requestAnimationFrame)return seatScroll()
  const [x,y]=center($('.steed'))
  if(!positionScroll())return seatScroll()
  const px=innerWidth*.5,py=innerHeight*.51
  offer.appendChild(roll)
  offer.hidden=false
  signal('draw')
  const spread=Math.min(230,innerWidth*.23)
  trace(`M${x} ${y} C${x-spread} ${y+48} ${px-spread*1.1} ${py-85} ${px-spread*.36} ${py-32}
    S${px+spread*.38} ${py+40} ${px} ${py}`,710)
  impact=setTimeout(()=>{
    if(offer.hidden)return
    if(document.hidden||quiet()||$('dialog[open]'))return seatScroll(true)
    offer.classList.add('struck')
    signal('strike')
    burst('#arrival',px,py,1)
  },720)
  // Independent of animationend, including when a browser drops CSS
  // animations during a change of visibility or motion preferences.
  settling=setTimeout(()=>seatScroll(),2180)
}
function interrupted(){
  if(!offer.hidden)seatScroll(true)
  stopLight()
}
function resumeArrival(){
  if(progress.classList.contains('finished'))arrive(true)
}

// Respond only to deliberate choices. No tracking, contact fields, search
// history or saved identifiers are used to choose the note.
const notes={
  collaboration:'What’s the question you keep coming back to? Tell me what you’ve tried and what still puzzles you. We might find a way to test it together.',
  consulting:'Where will your model run, and what would success look like there? We can compare speed, accuracy and cost for your application.',
  speaking:'If you’re planning a talk or a workshop, tell me who will be in the room and what you’d like them to be able to build by the end.',
  partnership:'If you have a project in mind, tell me who it would serve and what your team brings to it. Let’s find a first question we can answer together.',
  'study-0':'How well does a model trained on scans from one hospital work at another? If you’re asking that question too, I’d be glad to compare study designs.',
  'study-1':'How can speech models serve a wider range of speakers? I’d love to hear about the voices and languages in your study.',
  'study-2':'What would a grower do differently with one more reliable measurement? If a field trial comes to mind, I’d love to hear about it.',
  papers:'Which result would you like to build on? Send me the paper title and your idea. I’d be glad to explore it with you.'
}
let interest,topic
document.addEventListener('click',event=>{
  const target=event.target.closest('button,a')
  if(!target)return
  if(target.matches('.study-choices button'))interest=target.getAttribute('aria-controls')
  if(target.matches('[data-model-view],button[data-scale]'))interest='study-0'
  if(target.matches('[data-pub-save],[data-pub-cite]'))interest='papers'
})
function writeNote(){
  topic=$('[data-contact-preset]:checked')?.value||'collaboration'
  const key=topic==='collaboration'&&interest?interest:topic
  $('#thanks').textContent='I appreciate the time you’ve given my work. Now I’d love to hear about yours.'
  $('#invitation').textContent=notes[key]||notes.collaboration
  $('#collaborate').firstChild.nodeValue=({collaboration:'Discuss an idea',consulting:'Discuss a project',speaking:'Invite me to speak',partnership:'Explore a partnership'}[topic]||'Get in touch')+' '
}
function reveal(){
  stopLight()
  letter.scrollTop=0
  letter.classList.remove('unfurl')
  if(quiet())return
  // Restart the presentation without closing the accessible dialog.
  const distance=$('.brocade').offsetHeight/2
  letter.style.setProperty('--roll-distance',distance+'px')
  letter.classList.add('unfurl')
  delay=setTimeout(()=>{
    if(!letter.open||quiet()||document.hidden)return
    const art=bird.getBoundingClientRect(),heading=$('#gratitude').getBoundingClientRect()
    const [a,b]=center($('.gold-signature'))
    const x=art.left+art.width*.74,y=art.top+art.height*.32
    const u=heading.left,v=heading.top+heading.height*.78
    const right=heading.right
    burst('#awakening',x,y,1)
    trace(`M${x} ${y} Q${x-25} ${v+55} ${right} ${v}
      C${right-36} ${v-40} ${u-56} ${v-23} ${u} ${v+3}
      S${right+12} ${v-12} ${right} ${v+52}
      S${right-42} ${b-46} ${a} ${b}`,2450)
  },620)
}
function launch(){
  stopLight()
  window.fjpmFlight?.cancel()
  letter.classList.remove('unfurl')
  letter.scrollTop=0
  if(quiet()||!window.fjpmFlight)return reveal()
  window.fjpmFlight.launch(()=>reveal())
}
function unseal(){
  seatScroll(true)
  stopLight()
  prepare()
  writeNote()
  celebrated=true
  page.classList.add('gilded')
  aerie.append(bird)
  letter.append(wisp)
  $('#site-address').hidden=true
  $('.share-result').textContent=''
  letter.showModal()
  launch()
}
scroll.addEventListener('click',unseal)
$('#roll-up').onclick=()=>letter.close()
$('#reignite').onclick=launch
letter.onclick=event=>{
  if(event.target!==letter)return
  if(letter.classList.contains('soaring'))window.fjpmFlight.fastForward()
  else letter.close()
}
letter.addEventListener('close',()=>{
  if(letter.open)return
  window.fjpmFlight?.cancel()
  stopLight()
  letter.classList.remove('unfurl')
  document.body.append(wisp)
  end.append(bird)
  end.classList.add('awakened')
  window.fjpmFlight?.arm()
})
$('#collaborate').onclick=()=>{
  letter.close()
  window.openInquiry(topic)
}
$('#share-journey').onclick=async()=>{
  const address=$('link[rel="canonical"]').href
  const result=$('.share-result'),field=$('#site-address')
  field.hidden=true
  result.textContent=''
  if(navigator.share){
    try{
      await navigator.share({title:document.title,text:'Explore Dr. Francis Jesmar P. Montalbo’s illustrated AI studies, research code and opportunities to collaborate.',url:address})
      return
    }catch(e){if(e.name==='AbortError')return}
  }
  try{
    await navigator.clipboard.writeText(address)
    result.textContent='Site link copied.'
  }catch{
    field.hidden=false
    field.value=address
    field.select()
    result.textContent='Copy the selected link to share the site.'
  }
}
if(typeof letter.showModal==='function'){
  scroll.classList.add('awaiting')
  scroll.hidden=false
  // Keyboard and assistive technology users can go straight to the gift.
  scroll.addEventListener('focus',()=>seatScroll(true))
  roll.addEventListener('click',()=>{if(!offer.hidden)scroll.click()})
  document.addEventListener('close',resumeArrival,true)
  document.addEventListener('visibilitychange',()=>document.hidden?interrupted():resumeArrival())
  window.addEventListener('pageshow',resumeArrival)
  page.querySelector('[data-action=motion]')?.addEventListener('click',()=>{
    if(!offer.hidden)seatScroll(true)
  })
  progress.addEventListener('journey-end',e=>arrive(e.detail))
  if(progress.classList.contains('finished'))arrive(true)
  window.addEventListener('pagehide',interrupted)
  // Mobile toolbars change the viewport height during the last swipe.
  // Keep the reveal alive and refresh its landing point for the new height.
  window.addEventListener('resize',()=>{
    if(offer.hidden)return stopLight()
    if(!positionScroll())interrupted()
  })
}
})()
