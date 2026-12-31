(()=>{
'use strict'
const $=q=>document.querySelector(q)
const all=q=>Array.from(document.querySelectorAll(q))
const listen=(q,fn)=>all(q).forEach(el=>el.addEventListener('click',e=>fn(el,e)))
const html=document.documentElement
// Fetch alongside the brush sequence so the renderer can be ready for the
// gold burst. Still artwork and forced colors never need a guide.
function deferKabuto(url,model){
  if(!url||!model||!window.IntersectionObserver||!window.MutationObserver)return
  const quiet=matchMedia('(forced-colors:active)')
  let started=false
  const watch=new MutationObserver(schedule)
  function schedule(){
    if(started||document.hidden||quiet.matches||html.matches('.still,.priming'))return
    started=true
    watch.disconnect()
    document.removeEventListener('visibilitychange',schedule)
    if(quiet.removeEventListener)quiet.removeEventListener('change',schedule)
    else quiet.removeListener(schedule)
    const script=document.createElement('script')
    script.src=url
    script.dataset.model='./'+model
    script.fetchPriority=html.classList.contains('opening')?'auto':'low'
    document.head.appendChild(script)
  }
  watch.observe(html,{attributes:true,attributeFilter:['class']})
  document.addEventListener('visibilitychange',schedule)
  if(quiet.addEventListener)quiet.addEventListener('change',schedule)
  else quiet.addListener(schedule)
  // This script is deferred. The anchors exist even while a slow image or audio file is loading.
  schedule()
}
deferKabuto(document.currentScript?.dataset.guide,document.currentScript?.dataset.model)
const ink=$('.ink-name')
const textName=()=>$('#hero-title').classList.add('text-only')
ink.addEventListener('error',textName)
if(ink.complete&&!ink.naturalWidth)textName()
const index=$('#site-index'),finder=$('#finder')
const settings=$('[data-action=motion]'),replay=$('[data-action=opening]'),reprise=$('[data-reprise]')
const horse=$('.steed')
// Resolve the OS preference once. A deliberate choice here also applies
// to Chrome's CSS effects, the garden, the guide and the footer.
const contrast=matchMedia('(forced-colors: active)')
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
const enable=$('#motion-enable')
let choice=null
try{choice=localStorage.getItem('fjpm.still')}catch{}
function setMotion(startup=false){
  const explicit=choice==='0'||choice==='1'
  const quiet=contrast.matches||(explicit?choice==='1':systemMotion.matches)
  html.classList.toggle('motion-on',!quiet&&explicit)
  // A shared, stationary seal has already applied the preference inline.
  // Its visitor may have chosen one playback before this deferred script.
  const waiting=startup===true&&!explicit&&!contrast.matches&&html.classList.contains('quiet-entry')
  if(!waiting)html.classList.toggle('still',quiet)
  settings.setAttribute('aria-pressed',String(quiet))
  settings.querySelector('span').textContent=contrast.matches?'High contrast':quiet?'Enable motion':'Reduce motion'
  settings.disabled=contrast.matches
  enable.hidden=contrast.matches||!quiet
  reprise.hidden=replay.hidden=contrast.matches
  reprise.querySelector('span').textContent=replay.querySelector('span').textContent=quiet?'Play opening once':'Replay opening'
  if(quiet){
    if(!waiting)fjpmOpening.finish()
    stopRide()
  }
  document.dispatchEvent(new CustomEvent('fjpm-motion',{detail:{enabled:!quiet,explicit}}))
}
function chooseMotion(enabled){
  choice=enabled?'0':'1'
  try{localStorage.setItem('fjpm.still',choice)}catch{}
  setMotion()
}
setMotion(true)
settings.onclick=()=>chooseMotion(html.classList.contains('still'))
for(const query of [contrast,systemMotion]){
  if(query.addEventListener)query.addEventListener('change',setMotion)
  else query.addListener(setMotion)
}
window.addEventListener('storage',event=>{
  if(event.key==='fjpm.still'||event.key===null){
    choice=event.newValue
    setMotion()
  }
})
const nav=all('.mast nav a')
const sections=all('main>section')
const map={socials:'about',experience:'about',skills:'about',achievements:'news'}
const returnTop=$('#return-top')
const reading=$('#read-progress')
// Each loop meets a loaded forefoot, where the horse can gather its legs
// under the body. The last landing pose is the first frame of breathing.
let ticking=false,lastY=null,lastStride=0,longStep=false,activeSection
const stride=horse.querySelector('.stride')
function stopRide(){
  horse.classList.remove('running','starting','settling','windy','returning')
  horse.style.removeProperty('--stream')
}
function land(){
  horse.classList.add('settling')
  horse.style.removeProperty('--stream')
}
function startRide(){
  // A new impulse can arrive halfway through landing. Reuse the same pose
  // and play out of it rather than cutting to a fully extended animal.
  const landing=horse.classList.contains('settling')&&stride.getAnimations
    &&stride.getAnimations().find(a=>a.animationName==='land')
  const progress=landing&&landing.effect?.getComputedTiming?.().progress
  horse.classList.remove('running','settling')
  horse.classList.add('starting','windy')
  if(Number.isFinite(progress)){
    const launch=stride.getAnimations().find(a=>a.animationName==='push-off')
    if(launch)launch.currentTime=(1-progress)*launch.effect.getTiming().duration
  }
  longStep=false
}
stride.addEventListener('animationend',e=>{
  if(e.animationName==='push-off'&&horse.classList.contains('starting')){
    horse.classList.remove('starting')
    horse.classList.add('running')
    // A single wheel notch only wants one short step, not a full gallop.
    if(!longStep&&performance.now()-lastStride>85)land()
  }else if(e.animationName==='land'&&horse.classList.contains('settling')){
    horse.classList.remove('settling','running')
  }
})
stride.addEventListener('animationiteration',e=>{
  if(e.animationName==='gallop'&&horse.classList.contains('running')&&performance.now()-lastStride>85)land()
})
// Keep the wind moving as it fades. At zero opacity it can stop painting.
horse.addEventListener('transitionend',e=>{
  if(e.propertyName==='opacity'&&e.target.matches('.slipstream')&&!horse.matches('.running,.starting')){
    horse.classList.remove('windy')
  }
})
function ride(position,height){
  const dy=position-lastY
  if(Math.abs(dy)<1)return
  lastY=position
  if(html.classList.contains('still')||document.hidden)return
  lastStride=performance.now()
  horse.classList.toggle('returning',dy<0)
  if(!horse.matches('.running,.starting')||horse.classList.contains('settling'))startRide()
  longStep=longStep||Math.abs(dy)>height*.5
  horse.style.setProperty('--stream',Math.min(1.26,.72+Math.abs(dy)/120).toFixed(2))
}
function track(){
  // Wait until the covered chapters can contribute their actual heights.
  // ResizeObserver schedules another read as the scene is laid out.
  if(html.classList.contains('covered')&&window.ResizeObserver){ticking=false;return}
  // Read the viewport once before writing to the animated header. Clamp
  // overscroll so a rubber-band rebound does not turn the horse around.
  const height=innerHeight,range=Math.max(1,html.scrollHeight-height)
  const position=Math.max(0,Math.min(scrollY,range))
  if(lastY===null)lastY=position
  const complete=range-position<=2
  let id='hero'
  for(const section of sections){
    if(section.getBoundingClientRect().top>height*.32)break
    id=section.id
  }
  const current=map[id]||id
  if(activeSection!==current){
    activeSection=current
    for(const a of nav){
      if(a.hash==='#'+current)a.setAttribute('aria-current','location')
      else a.removeAttribute('aria-current')
    }
  }
  reading.style.setProperty('--travel',(position/range*100).toFixed(3)+'%')
  const hideReturn=position<height*.82
  if(returnTop.hidden!==hideReturn)returnTop.hidden=hideReturn
  if(!hideReturn){
    const charge=String(complete?100:Math.round(100*position/range))
    if(returnTop.dataset.charge!==charge){
      returnTop.dataset.charge=charge
      returnTop.style.setProperty('--charge',charge)
    }
  }
  if(complete!==reading.classList.contains('finished')){
    reading.classList.toggle('finished',complete)
    reading.dispatchEvent(new CustomEvent('journey-end',{detail:complete}))
  }
  if(complete){
    lastY=position
    // Let the final stride finish naturally at the gate.
    horse.classList.remove('returning')
  }else ride(position,height)
  ticking=false
}
function queueTrack(){if(!ticking){ticking=true;requestAnimationFrame(track)}}
window.addEventListener('scroll',queueTrack,{passive:true})
window.addEventListener('resize',queueTrack)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopRide()
  else{lastY=scrollY;queueTrack()}
})
// Publication filters, news and accordions can change the travel distance.
if('ResizeObserver' in window)new ResizeObserver(queueTrack).observe(document.body)
queueTrack()
if('IntersectionObserver' in window){
  // Pause the atmospheric motion when reading the rest of the site.
  const wind=new IntersectionObserver(([entry])=>{
    entry.target.classList.toggle('in-view',entry.isIntersecting)
  })
  wind.observe($('.plate:first-child'))
  const observer=new IntersectionObserver(entries=>{
    for(const item of entries)if(item.isIntersecting){
      item.target.classList.add('arrived'); observer.unobserve(item.target)
    }
  },{rootMargin:'0px 0px -3%'})
  all('.site-end,.section-head,.study-title,.study-scene,.cord-print,.profile-directory,.expert-portrait,.contact-scene,.career-list,.pub-reading,.impact-record,.bio-grid,.news-story')
    .forEach(node=>observer.observe(node))
}
enable.onclick=()=>{chooseMotion(true);playOpening(true)}
reprise.onclick=replay.onclick=()=>playOpening(false)
function playOpening(ask){
  index.close()
  fjpmOpening.finish()
  if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)
  toggleShow(false)
  current=0
  syncPortrait()
  window.scrollTo({top:0,behavior:'instant'})
  $('#hero-title').focus({preventScroll:true})
  html.classList.add('opening')
  fjpmOpening.play(ask)
}
listen('#index-toggle',()=>index.showModal())
listen('[data-dismiss],#site-index a',el=>el.closest('dialog').close())
all('.sheet').forEach(d=>d.addEventListener('click',e=>{
  const r=d.getBoundingClientRect()
  if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
}))
listen('[data-action=saved]',()=>{index.close();window.showReadingList()})
listen('[data-library]',(el,e)=>{
  if(e.metaKey||e.ctrlKey)return
  e.preventDefault();if(!el.dataset.library){$('#all-clear-filters').click();location.hash='works';return}window.openLibrary();$('[data-pub-type="'+el.dataset.library+'"]').click()
})
listen('[data-query]',(el,e)=>{e.preventDefault();window.openLibrary(el.dataset.query)})
listen('[data-gallery]',el=>window.openGallery(el.dataset.gallery))
const topicButtons=all('.study-choices button')
function chooseStudy(n,fromButton=false){
  topicButtons.forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',i===n)
    const study=$('#study-'+i)
    if(i===n&&study.hidden)study.classList.toggle('struck',fromButton&&!html.classList.contains('still'))
    study.hidden=n!==i
  })
}
topicButtons.forEach((btn,i)=>btn.addEventListener('click',()=>chooseStudy(i,true)))
chooseStudy(0)
const frame=$('#study-0')
const changeView=frame.querySelector('[data-model-view]')
function modelView(enabled){
  frame.classList.toggle('concept',enabled)
  changeView.setAttribute('aria-expanded',String(enabled))
  changeView.querySelector('span').textContent=enabled?'Back to research':'Explore the model'
  frame.querySelector('.model-caption').hidden=!enabled
  frame.querySelector('.model-notes').hidden=!enabled
  frame.querySelector('.model-intro').hidden=enabled
  frame.querySelector('.study-scene').hidden=enabled
}
changeView.onclick=()=>modelView(!frame.classList.contains('concept'))
listen('button[data-scale]',button=>{
  const stage=button.dataset.scale
  frame.dataset.scale=stage
  for(const option of all('button[data-scale]'))option.setAttribute('aria-pressed',option===button?'true':'false')
  for(const p of all('.model-notes [data-explain]'))p.hidden=p.dataset.explain!==stage
})

// Parametric signal lines: one small SVG, updated only on pointer movement.
const wave=$('.wave'),stage=$('.stage'),ridges=$('.ridges'),flight=$('.flight'),mist=$('.mist')
const paths=Array.from({length:43},()=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  wave.append(path)
  return path
})
function signal(dx=0,dy=0){
  // Move the wind and the mountains at different depths. Leave the subject fixed.
  flight.style.setProperty('--wind-x',(-dx*.24)+'px')
  flight.style.setProperty('--wind-y',(-dy*.17)+'px')
  mist.style.transform='translate('+(-dx*.33)+'px,'+(-dy*.12)+'px)'
  ridges.style.translate=(dx*.18)+'px '+(dy*.09)+'px'
  paths.forEach((p,i)=>{
    const k=i/42
    p.setAttribute('d',`M0 ${240+110*k} C${85+dx} ${90+dy-50*k} 170 ${145+305*k} 340 190 S${590+dx} ${-90+dy+450*k} 820 ${60+95*k}`)
  })
}
signal()
let raf
function queueSignal(x,y){
  if(raf)cancelAnimationFrame(raf)
  raf=requestAnimationFrame(()=>signal(x,y))
}
stage.onpointermove=e=>{
  if(e.pointerType!=='mouse'||html.classList.contains('still')||current!==0)return
  const box=stage.getBoundingClientRect()
  queueSignal(((e.clientX-box.left)/box.width-.5)*80,((e.clientY-box.top)/box.height-.5)*90)
}
stage.onpointerleave=()=>{if(current===0)queueSignal(0,0)}
const plates=all('.plate'),play=$('#reel-play')
let current=0,timer=0
function syncPortrait(){
  const plate=plates[current]
  const img=plate.querySelector('img')
  if(!img.hasAttribute('src'))img.src=img.dataset.src
  plates.forEach(el=>el.hidden=el!==plate)
  if(current!==0)queueSignal(0,0)
  $('.reel-label b').textContent='0'+(current+1)
  const link=$('#scene-link')
  link.href='#'+plate.dataset.go
  link.firstChild.nodeValue=plate.dataset.link+' '
}
function toggleShow(on){
  clearInterval(timer)
  $('.reel-label').setAttribute('aria-live',on?'off':'polite')
  timer=on?setInterval(()=>{
    if(document.hidden||$('dialog[open]')||stage.getBoundingClientRect().bottom<=0)return
    current=(current+1)%plates.length;syncPortrait()
  },5500):0
  play.classList.toggle('is-playing',on)
  play.title=on?'Pause slideshow':'Play slideshow'
  play.setAttribute('aria-label',play.title)
}
play.onclick=()=>toggleShow(!timer)
function turn(delta){
  toggleShow(false)
  current=(current+plates.length+delta)%plates.length
  syncPortrait()
}
listen('[data-slide]',el=>turn(Number(el.dataset.slide)))
listen('[data-credits]',()=>$('#image-credits').showModal())
listen('#scene-link',(link,e)=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  e.preventDefault()
  const href=link.hash
  toggleShow(false)
  if(href==='#research'){chooseStudy(0);modelView(false)}
  location.hash=href
})
listen('[data-action=speak]',()=>window.openInquiry('speaking'))
listen('[data-action=bio]',()=>{
  const bio=$('.bio-speaker')
  bio.open=true;bio.scrollIntoView({block:'center'});bio.querySelector('summary').focus({preventScroll:true})
})
function printProfile(){index.close();window.print()}
listen('[data-action=print]',printProfile)
$('.reel-controls').onkeydown=e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  e.preventDefault()
  turn(e.key==='ArrowLeft'?-1:1)
}

// Site finder: index local records and direct actions. No uploads or tracking.
const search=$('#find'),results=$('.find-results')
const entries=[]
function buildIndex(){
  if(entries.length)return
  function entry(label,category,keywords,go){entries.push({label,category,go,text:normalized(label+' '+keywords+' '+category)})}
  entry('Search publications','Library','papers DOI ISBN',()=>window.openLibrary())
  entry('Saved reading list','Library','bookmarks',()=>window.showReadingList())
  entry('Invite me to speak','Contact','talks keynote lecture',()=>window.openInquiry('speaking'))
  entry('Google Scholar metrics','Publications','stats statistics citations h-index hindex i10-index citation count',()=>{location.hash='scholar-metrics'})
  entry('World Top 1000 Scholar','Recognition','Scholarly Index certificate top1k top1000 top 5% computer science and information technology brain tumor COVID-19',()=>{location.hash='top1000'})
  entry('Print academic profile','Profile','cv resume pdf',printProfile)
  entry('Ask Francis AI','Assistant','research questions',()=>window.openFrancis())
  for(const a of all('#site-index a')){
    const id=a.hash.slice(1)
    const label=a.textContent.trim()
    entry(label,'Section',id==='works'?'bibliography papers source code':[...$('#'+id).querySelectorAll('h2,h3,h4')].map(h=>h.textContent).join(' '),()=>{location.hash=a.hash})
  }
  for(const [i,el] of all('.study').entries()){
    entry(el.querySelector('h3').textContent,'Research',el.textContent+' '+topicButtons[i].textContent,()=>{chooseStudy(i);location.hash='research'})
  }
  for(const topic of ['collaboration','consulting','partnership'])entry('Start a '+topic+' inquiry','Contact','email',()=>window.openInquiry(topic))
  for(const p of JSON.parse($('#pub-records').textContent))entry(p.title,String(p.year),[p.authors,p.journal,p.book,p.venue,p.doi,p.isbn,p.publisher].join(' '),()=>window.openLibrary(p.doi||p.isbn||p.title))
  for(const a of all('.profile-links a[target]'))entry(a.title,'Profile','social '+a.pathname,()=>a.click())
}
const normalized=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim()
function renderResults(){
  buildIndex()
  const tokens=normalized(search.value).split(' ')
  results.textContent=''
  const matches=entries.filter(item=>tokens.every(t=>item.text.includes(t)))
  for(const item of matches){
    const button=document.createElement('button'),small=document.createElement('small')
    button.textContent=item.label;small.textContent=item.category;button.append(small)
    button.onclick=()=>{finder.close();item.go()}
    results.append(button)
  }
  if(!matches.length)results.textContent='Try MRI, speech, code or a researcher’s name.'
  results.scrollTop=0
}
function find(){
  index.close();search.value='';renderResults();finder.showModal();search.focus()
}
listen('#site-find,[data-action=search]',find)
search.oninput=renderResults
finder.onkeydown=e=>{
  if(e.isComposing)return
  // Search fields otherwise consume the first Escape to clear a nonempty query.
  if(e.key==='Escape'){e.preventDefault();finder.close();return}
  if(e.key==='Enter'&&e.target===search){e.preventDefault();results.firstElementChild?.click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const items=[search,...results.children],i=items.indexOf(e.target)
  items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()
}
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!$('dialog[open]')){e.preventDefault();find()}
})

// One media element keeps mute and volume stable across selections.
// Remember the visitor's choice, never permission to play or fetch audio.
const audio=$('#bgm-audio'),control=$('#audio-toggle'),tracks=$('#bgm-track')
const musicPlay=$('#bgm-play-toggle'),mute=$('#bgm-mute-toggle'),volume=$('#bgm-volume')
const musicStatus=$('#bgm-status'),musicKey='fjpm.sound.track'
let musicRequest=0
audio.volume=Number(volume.value)
function updatePlayer(){
  const playing=!audio.paused
  control.classList.toggle('playing',playing)
  musicPlay.classList.toggle('is-playing',playing)
  musicPlay.title=playing?'Pause':'Play'
  musicPlay.setAttribute('aria-label',musicPlay.title)
}
async function playMusic(){
  const request=++musicRequest
  musicStatus.textContent=''
  // Some native WebKit ports fetch a src even with preload=none.
  if(audio.getAttribute('src')!==audio.dataset.src||audio.error)audio.src=audio.dataset.src
  try{await audio.play()}
  catch(error){
    if(request!==musicRequest||error?.name==='AbortError')return
    audio.pause()
    musicStatus.textContent='This track could not play. Please try again.'
  }
  updatePlayer()
}
if(tracks&&tracks.options.length>1){
  const single=$('#bgm-single')
  if(single)single.hidden=true
  tracks.closest('.bgm-choice').hidden=false
  try{
    const saved=localStorage.getItem(musicKey)
    if(Array.from(tracks.options).some(item=>item.value===saved))tracks.value=saved
  }catch{}
  audio.dataset.src=tracks.value
  tracks.onchange=()=>{
    if(!tracks.value||tracks.value===audio.dataset.src)return
    const resume=!audio.paused
    musicRequest++
    audio.pause()
    audio.dataset.src=tracks.value
    musicStatus.textContent=''
    try{localStorage.setItem(musicKey,tracks.value)}catch{}
    if(resume)playMusic()
    else if(audio.hasAttribute('src')){
      audio.removeAttribute('src')
      audio.load()
    }
  }
}
musicPlay.onclick=()=>{
  if(audio.paused)playMusic()
  else{musicRequest++;audio.pause()}
}
audio.onplay=audio.onpause=updatePlayer
audio.onvolumechange=()=>{
  mute.classList.toggle('is-muted',audio.muted)
  mute.title=audio.muted?'Unmute':'Mute'
  mute.setAttribute('aria-label',mute.title)
}
mute.onclick=()=>audio.muted=!audio.muted
volume.oninput=()=>{audio.muted=false;audio.volume=Number(volume.value)}
})()
