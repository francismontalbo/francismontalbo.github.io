// All assets are local. Nothing is fetched or decoded before a deliberate tap.
;(()=>{
'use strict'
const $=selector=>document.querySelector(selector)
const base=document.currentScript.src
const control=$('#audio-toggle'),panel=$('#sound-panel'),power=$('#landscape-toggle')
const status=$('.sound-status'),replay=$('#sound-replay'),opening=$('[data-reprise]')
const music=$('#bgm-audio'),reader=$('#work-reader'),nav=$('#site-nav nav'),retreat=$('#garden-full'),gardenStage=$('#garden .garden-stage')
const Audio=window.AudioContext||window.webkitAudioContext
function show(on){
  panel.hidden=!on
  control.setAttribute('aria-expanded',on)
  if(on){
    panel.scrollTop=0
    panel.querySelector('.panel-title button').focus({preventScroll:true})
  }
}
control.onclick=()=>show(panel.hidden)
panel.querySelector('.panel-title button').onclick=()=>{show(false);control.focus()}
document.addEventListener('click',e=>{
  if(!panel.hidden&&!e.target.closest('#sound-panel,#audio-toggle'))show(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.hidden){show(false);control.focus()}
})
document.addEventListener('focusin',e=>{
  if(!panel.hidden&&!panel.contains(e.target)&&e.target!==control)show(false)
})
let useMedia=!Audio||!window.fetch||location.protocol==='file:',bound=false
if(useMedia&&!document.createElement('audio').canPlayType?.('audio/mpeg')){
  panel.querySelector('.valley').hidden=true
  if(!music)control.hidden=true
  return
}

let native,ctx,master,wind,water,habitat,foley,enabled=false,ready=false,generation=0
let birdTimer,stopTimer,away=false,lastBird=-1
const buffers={},loads={},levels={},sources=new Set(),last={}
const files={pines:'art/sound/pines.mp3',water:'art/sound/water.mp3',gestures:'art/sound/gestures.mp3'}
if(replay)files.unseal='art/sound/unseal.mp3'
// Optional effects never block the opening or the main ambient tracks.
const optional={
  whisper:'art/sound/whisper.mp3',
  kiai:'art/sound/kiai.mp3',gate:'art/sound/gate-strike.mp3',bow:'art/sound/bow.mp3',impact:'art/sound/impact.mp3',
  hanabi:'art/sound/hanabi.mp3',
  garden:'art/sound/garden.mp3',hotaru:'art/sound/hotaru.mp3',pawl:'art/sound/pawl.mp3',makimono:'art/sound/makimono.mp3'
}
const soundURL=name=>new URL(optional[name]||files[name],base)
const rand=(min,max)=>min+Math.random()*(max-min)
const visible=()=>!document.hidden&&!away
const active=()=>enabled&&ready&&visible()

// Save levels, never permission to play. A new page always starts quietly.
for(const name of ['ambience','effects']){
  const input=$('#'+name+'-level'),key='fjpm.sound.'+name
  try{
    const saved=localStorage.getItem(key)
    if(saved!==null&&/^(100|[0-9]{1,2})$/.test(saved))input.value=saved
  }catch{}
  function read(){
    levels[name]=input.valueAsNumber/100
    input.nextElementSibling.textContent=input.value+'%'
    input.setAttribute('aria-valuetext',input.value+'%')
  }
  read()
  input.oninput=()=>{
    read()
    if(ready){
      mix()
      if(!levels[name])stopVoices(name)
      else if(name==='effects'){native?.warmHits();warmGarden();warmScroll();warmHanabi()}
      if(name==='ambience'&&!birdTimer)birds(2500)
    }
  }
  input.onchange=()=>{try{localStorage.setItem(key,input.value)}catch{}}
}

function bus(parent){
  const gain=ctx.createGain()
  gain.connect(parent)
  return gain
}
// Leave quiet transients and the sand untouched. Round only peaks from
// overlapping impacts, with no look-ahead delay or automatic make-up gain.
function outputCurve(){
  return Float32Array.from({length:1025},(_,i)=>{
    const x=i/512-1,over=Math.max(0,Math.abs(x)-.6)
    return x-Math.sign(x)*over*over/.8
  })
}
// Two short, damped pressure pulses. The first settles near 48 Hz. Its
// harmonics carry the same rhythm on speakers that roll off the low end.
// Render once per context, with a silent release at the last sample.
function pressure(data,hz){
  function strike(time,start,end,fall,level){
    const first=Math.round(time*hz)
    for(let i=first;i<data.length;i++){
      const t=(i-first)/hz
      const phase=2*Math.PI*(end*t+(start-end)*(1-Math.exp(-36*t))/36)
      const env=(1-Math.exp(-410*t))*Math.exp(-fall*t)
      const body=Math.sin(phase)+Math.exp(-6*t)*(
        .36*Math.sin(2*phase)+.25*Math.sin(3*phase)+.11*Math.sin(4*phase))
      data[i]+=level*env*body*Math.min(1,(data.length-i-1)/(hz*.05))
    }
  }
  strike(0,93,48,10,.78)
  strike(.185,87,56,15,.46)
}
// A split under tension has a sharp leading edge and several quieter
// failures. Short, staggered noise bursts leave room for the recording.
function fracture(data,hz){
  let seed=7182
  for(const [start,fall,amount] of [[0,115,.81],[.016,91,.51],[.037,58,.26],[.081,42,.15]]){
    let low=0,high=0,level=amount
    const decay=Math.exp(-fall/hz),first=Math.round(start*hz)
    for(let i=first;i<data.length&&level>.0002;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const noise=seed/2147483648-1
      high+=.82*(noise-high)
      low+=.14*(noise-low)
      data[i]+=(high-low)*level*Math.min(1,(i-first)/(hz*.00035))
      level*=decay
    }
  }
}
let pulse
function warmImpact(){
  if(pulse)return
  pulse=ctx.createBuffer(1,13440,24000)
  const data=pulse.getChannelData(0)
  pressure(data,pulse.sampleRate)
  fracture(data,pulse.sampleRate)
}
function create(early){
  ctx=early?.ctx||new Audio()
  let output=ctx.destination
  if(ctx.createWaveShaper){
    output=ctx.createWaveShaper()
    output.curve=outputCurve()
    output.connect(ctx.destination)
  }
  master=bus(output)
  master.gain.value=0
  habitat=bus(master)
  foley=bus(master)
  habitat.gain.value=foley.gain.value=0
  wind=bus(habitat)
  water=bus(habitat)
}
function load(name,early){
  if(!loads[name]){
    const request=early?.files[name]||fetch(soundURL(name))
    loads[name]=request.then(res=>{
      if(!res?.ok)throw Error('Unavailable audio')
      return res.arrayBuffer()
    }).then(bytes=>new Promise((resolve,reject)=>ctx.decodeAudioData(bytes,resolve,reject)))
      .then(buffer=>{
        if(name==='garden')gardenPadding=measurePadding(buffer)
        buffers[name]=buffer
      })
      .catch(error=>{delete loads[name];throw error})
  }
  return loads[name]
}
function fade(bus,value,time=.035){
  bus.gain.setTargetAtTime(value,ctx.currentTime,time)
}
// Walk from the ridge to the stream. The existing navigation supplies
// section changes, so there is no audio work per scroll or per frame.
const depth={hero:0,research:.14,about:.35,works:.58,news:.78,contact:1}
function mix(immediate=false){
  const current=nav?.querySelector('[aria-current="location"]')?.hash.slice(1)
  const d=depth[current]??.46
  const playing=music&&!music.paused&&!music.muted&&music.volume>0
  const reading=reader?.open
  const w=.94-.48*d,s=.36+.57*d
  // Let the dry grains sit in front of the stream. The fountain close-up
  // restores the water. Both sliders remain in charge of the final mix.
  const view=retreat?.open?retreat.dataset.view:null
  const bedLevel=view==='fountain' ? .82 : view==='sand' ? .24 :
    gardenStage?.classList.contains('live') ? .41 : 1
  const a=levels.ambience*(playing ? .54 : 1)*(reading ? .58 : bedLevel)
  const f=levels.effects*(playing ? .77 : 1)
  if(native)return native.mix(a,f,w,s)
  const settle=immediate ? .01 : 1.35
  fade(wind,w,settle)
  fade(water,s,settle)
  fade(habitat,a,immediate ? .01 : .09)
  fade(foley,f,immediate ? .01 : .035)
}

// Loop points sit inside real crossfaded audio, away from codec padding.
// The beds have different lengths, rates and starting phases.
function bed(name,out,length,rate){
  const src=ctx.createBufferSource()
  src.buffer=buffers[name]
  src.loop=true
  src.loopStart=.25
  src.loopEnd=.25+length
  src.playbackRate.value=rate
  src.connect(out)
  track(src,'bed',[])
  src.start(ctx.currentTime,.25+rand(0,length))
}
let hingeVoice
function track(src,group,nodes){
  const entry={src,group,nodes}
  sources.add(entry)
  src.onended=()=>{
    if(hingeVoice===entry)hingeVoice=null
    src.disconnect()
    for(const node of nodes)node.disconnect()
    sources.delete(entry)
    hanabiVoices.delete(entry)
  }
  return entry
}
// A hand can reverse the lid before the sampled rub has finished.
function settleHinge(){
  const voice=hingeVoice
  hingeVoice=null
  if(!voice||voice.stopping)return
  if(native)return native.release(voice)
  const gain=voice.nodes[0].gain,t=ctx.currentTime,value=gain.value
  gain.cancelScheduledValues(t)
  gain.setValueAtTime(value,t)
  gain.linearRampToValueAtTime(0,t+.025)
  voice.stopping=true
  voice.src.stop(t+.028)
}
function stopVoices(group,delay=.12){
  if(group==='effects'||!group)hanabiInFlight=false
  if(native)return native.stop(group)
  if(!group||group==='effects'){shotID++;liftRake()}
  for(const item of sources){
    if(group&&item.group!==group)continue
    if(item.stopping)continue
    item.stopping=true
    if(item.nodes.length)fade(item.nodes[0],0,.017)
    item.src.stop(ctx.currentTime+delay)
  }
}

// A few MPEG decoders keep encoder padding. Measure it once against the
// first sharp bamboo transient in this reel, never in the animation loop.
let gardenPadding=0
function measurePadding(buffer){
  const mono=buffer.getChannelData(0),hz=buffer.sampleRate
  for(let i=Math.floor(4.02*hz);i<4.14*hz;i++){
    if(Math.abs(mono[i])>.035){
      const shift=i/hz-4.07475
      return Math.abs(shift)<.0005?0:shift
    }
  }
  return 0
}
// Offsets, useful durations and relative trims in the Foley reels. Start
// the water and wooden catches at zero crossings just before contact.
const strike=4.07325
const clips={
  whisper:[0,1.54,.48,'whisper'],
  // The two catches precede a lacquer clapper and low shell resonance.
  arrival:[0,2.8,1.04,'makimono'],kiai:[0,1.1,1.06,'kiai'],
  gate:[0,1.45,1.08,'gate'],bow:[0,4.52,1.25,'bow'],
  // A single clock for the four pawl contacts. The breath begins after
  // the silent handle, independently of any overlapping crest pickups.
  crank:[0,.66,.92,'hotaru'],stopClick:[0,.155,.63,'pawl'],breath:[1,4,.58,'hotaru'],
  rakeA:[0,.78,.52,'garden'],rakeB:[.9,.78,.5,'garden'],
  fountain:[1.90206,1.96,.54,'garden'],bamboo:[strike,.8,.49,'garden'],
  wheel:[strike,.43,.2,'garden'],
  // Dry sand, bronze edge, recessed wooden seat and the latch spring.
  // Each has its own short release so close contacts can overlap.
  grit:[.374,.192,.39,'garden'],sift:[1.17,.39,.41,'garden'],
  bronze:[9.109,.22,.56],seat:[4.099,.242,.54],spring:[.048,.113,.41,'unseal'],
  // These are available with the lid still shut, before the sand reel
  // loads. The hinge uses opposite slopes of the same friction recording.
  hinge:[1.152,.52,.4],tooth:[4.099,.118,.33],pawl:[9.11,.086,.42],
  air:[5.675,1.27,.34],afterglow:[6.96,1.84,.57,'unseal'],
  clasp:[0,.86,1.1,'unseal'],write:[1,2.64,.84,'unseal'],burst:[4,4.94,.94,'unseal'],
  paper:[1,1.45,.94],turn:[3,.86,1.06],seal:[4,.62,1.08],selection:[4.099,.118,.66],
  wings:[5,2.12,.68],blade:[7.5,1.16,1.3],glass:[9,1.92,.73],
  warbler:[11,2.73,.20],canopy:[14,3.68,.43],grove:[18,2.23,.43]
}
// Short impacts taper before the second pressure pulse. A faster replay
// lifts a small contact into the range of a phone's built-in speakers.
function impact(level,rate=1,delay=0,tail=0){
  if(!active()||!levels.effects)return
  if(native){
    if(!tail)native.play('effects',0,.56,.66*level,rate,delay,'impact')
    return
  }
  warmImpact()
  const when=ctx.currentTime+delay
  const src=ctx.createBufferSource(),amp=bus(foley)
  src.buffer=pulse
  src.playbackRate.value=rate
  amp.gain.value=level
  if(tail){
    amp.gain.setValueAtTime(level,when+tail*.23)
    amp.gain.exponentialRampToValueAtTime(.0001,when+tail)
  }
  src.connect(amp)
  track(src,'effects',[amp])
  src.start(when,0,tail ? tail*rate : pulse.duration)
}
// Render the bow separately from the seal. It has a short silent lead
// before the pull, leaving time for small batches without blocking paint.
let shotID=0,renderedBow
function* bowSamples(out,hz,release,contact){
  const {min,max,sin,exp,PI}=Math,turn=2*PI
  const unit=x=>min(1,max(0,x))
  let speed=0,wood=0,grain=0,slip=0,low=0,high=0,reed=0,velocity=0
  for(let i=0;i<out.length;i++){
    if(i&&i%1024===0)yield
    const t=i/hz,noise=rand(-1,1),age=t-release
    let sample=0
    // Irregular friction excites the wood. The slower grains sound
    // at the first bend, with shorter intervals near the anchor.
    if(t>.42&&t<2.32){
      const u=(t-.42)/1.9
      slip+=(17+83*u*u+5*sin(23*t))/hz
      if(slip>=1){slip--;speed+=rand(.019,.055)}
      const w=turn*(276+208*u+16*sin(t*13))/hz
      speed=.989*speed-w*w*wood
      wood+=speed
      grain+=.23*(noise-grain)
      sample=(wood*(.53+.32*grain)+.058*grain)*unit(u*6)*unit((1-u)*6)
    }
    // A low pressure wave under the drop and the change of colour.
    // The third impulse starts exactly when the fingers let go.
    const since=t<2.2?t-.28:t<release?t-2.2:age
    if(since>0&&since<.68){
      const p=turn*(49*since+1.85*(1-exp(-31*since)))
      const amount=t<2.2?.4:t<release?.65:.94
      const decay=(1-exp(-580*since))*exp(-7*since)
      sample+=amount*decay*(sin(p)+.38*sin(2*p)+.26*sin(3*p)+.11*sin(4*p))
    }
    const air=t-2.20
    high+=.59*(noise-high)
    low+=.046*(noise-low)
    if(air>0&&age<0){
      // Two inharmonic glints rise through the air. Let them die
      // before the voice, then pull the air inward ahead of release.
      const ring=turn*air*(638+331*air)
      sample+=unit(air*12)*unit((1.04-air)*5)*(
        .2*(high-low)+(.13*sin(ring)+.066*sin(2.37*ring))*exp(-air*2.4))
      // Brittle ignition, then a second glint as the arrow turns gold.
      sample+=(high-low)*(.56*exp(-52*air)+.43*exp(-84*Math.abs(air-.69))+.43*exp(age*11))
    }
    if(age>=0){
      const u=age/(contact-release)
      // A short whip crack over a damped string, then a falling band
      // of turbulent air as the arrow passes the listener.
      const phi=turn*(124*age+2.9*(1-exp(-40*age)))
      const snap=(1-exp(-1700*age))*exp(-18*age)*
        (.39*sin(phi)+.21*sin(2.08*phi)+.15*sin(5.13*phi))
      const w=turn*(710+1630/(1+exp(16*(u-.48))))/hz
      velocity=.968*velocity-w*w*reed+.018*noise
      reed+=velocity
      const rush=(high-low+.64*reed)*(9.7*u*u*(1-u)*(1-u)+.47*exp(-68*age))
      // The string catches the brace at 174 ms. Narrow double crack at
      // release, followed by the deeper knock of the bow limbs settling.
      const brace=age-.174
      sample+=snap+rush+(noise-low)*(.76*exp(-150*age)+.41*exp(-135*Math.abs(age-.018)))
      if(brace>0)sample+=(.43*sin(turn*171*brace)+.29*high)*exp(-40*brace)
    }
    // Round only the sharpest coincident peaks under the vocal.
    const over=Math.abs(sample)-.5
    if(over>0)sample=Math.sign(sample)*(.5+over/(1+over*4))
    out[i]=sample*unit((out.length-1-i)/(hz*.028))
  }
}

// Begin the existing bow synthesis during the tap's audio fetch. Continue in
// short slices from the same iterator if the first frame beats the download.
function prepareBow(release,contact){
  if(renderedBow?.release===release&&renderedBow.contact===contact)return renderedBow
  const hz=16000,buffer=ctx.createBuffer(1,Math.round(contact*hz),hz)
  const samples=bowSamples(buffer.getChannelData(0),hz,release,contact)
  return renderedBow={release,contact,buffer,samples}
}
function advanceBow(job){
  const until=performance.now()+1.5
  while(job.samples){
    if(job.samples.next().done)job.samples=null
    else if(performance.now()>=until)return false
  }
  return true
}
function warmBow(token,timing){
  if(!timing)return
  const job=prepareBow(timing.release,timing.impact)
  function step(){
    if(token===generation&&!ready&&enabled&&!native&&!advanceBow(job))setTimeout(step,0)
  }
  setTimeout(step,0)
}
function yumiShot({detail}){
  if(!active()||!levels.effects)return
  const {release,impact:contact}=detail||{}
  if(!(release>0&&contact>release&&contact<=6))return
  // The shout peaks just before the string snaps. Its short recorded
  // tail settles 40 ms before the seal takes over.
  const voiceAt=release-.34
  // An encounter changes the direction of the breath, never the visitor's
  // sound choice. Keep it inside the quiet part of the draw before ignition.
  const token=++shotID
  const origin=document.getElementById('entry-seal')?.dataset.encounter
  const breath={pan:origin==='west'?-.52:.49,level:origin ? .94 : .71,rise:.032,space:0}
  const onset=.63
  if(native){
    // A single render of bowSamples includes the first wooden knock.
    // No overlapping seeks during the draw on MPEG-only browsers.
    native.warmShot()
    const until=performance.now()+1000*onset
    native.later('effects',onset,()=>{
      if(token===shotID&&performance.now()-until<125&&native.ready('whisper'))cue('whisper',breath)
    })
    if(native.ready('bow'))cue('bow',{space:0})
    else{
      // A cold MPEG decoder may still be opening the file. Use the
      // silent interval after the knock to catch up without a late shot.
      const start=performance.now()
      cue('spring',{rate:.71,level:2.4,space:0,damp:.059})
      native.later('effects',.18,()=>{
        const elapsed=(performance.now()-start)/1000
        if(elapsed>=contact)return
        if(native.ready('bow'))return cue('bow',{segment:[elapsed,contact-elapsed],space:0})
        if(elapsed<.42)cue('air',{delay:.42-elapsed,rate:.78})
        if(elapsed<2.2)cue('glass',{delay:2.2-elapsed,rate:1.32})
        const launch=release-.276/1.33-elapsed
        if(launch>0)cue('blade',{delay:launch,rate:1.33})
      })
    }
    cue('kiai',{delay:voiceAt,space:0})
    return
  }
  const start=ctx.currentTime
  impact(.9,1.13,0,.14)
  cue('spring',{rate:.71,level:1.8,space:0,damp:.059})
  load('gate').catch(()=>{})
  const current=()=>token===shotID&&active()&&levels.effects
  load('whisper').then(()=>{
    const delay=start+onset-ctx.currentTime
    if(current()&&delay>=0)cue('whisper',{...breath,delay})
  }).catch(()=>{})
  // A late or missing voice cannot delay the seal, play over the
  // brush, or reappear after mute, tab suspension or a new opening.
  load('kiai').then(()=>{
    const delay=start+voiceAt-ctx.currentTime
    if(current()&&delay>=0)cue('kiai',{delay,space:0})
  }).catch(()=>{})
  const job=prepareBow(release,contact)
  function render(){
    if(!current())return
    if(!advanceBow(job)){setTimeout(render,0);return}
    const {buffer}=job
    const now=ctx.currentTime
    if(now-start>=contact)return
    const src=ctx.createBufferSource(),amp=bus(foley),nodes=[amp]
    src.buffer=buffer
    amp.gain.value=clips.bow[2]
    const pan=ctx.createStereoPanner?.()
    if(pan){
      pan.pan.setValueAtTime(-.24,start)
      pan.pan.linearRampToValueAtTime(-.53,start+release)
      pan.pan.linearRampToValueAtTime(.73,start+contact-.14)
      pan.pan.linearRampToValueAtTime(0,start+contact)
      src.connect(pan)
      pan.connect(amp)
      nodes.push(pan)
    }else src.connect(amp)
    track(src,'effects',nodes)
    src.start(now,now-start)
  }
  setTimeout(render,0)
}
function breakSeal(){
  const gate=native?native.ready('gate'):buffers.gate
  cue(gate?'gate':'clasp',{space:0})
}
// Contact times within the recorded samples, scaled with playback speed.
// The heavy second blow belongs to the doors coming apart. It follows
// the first splinter, leaving a quiet gap before the pen touches paper.
function accent(name,delay,rate,level,when){
  const hit=(offset,power,pitch,tail)=>impact(power*level,pitch*rate,delay+offset/rate,tail)
  switch(name){
    case 'gate':
      hit(.02,1.1,1.13)
      hit(.38,1.24,.87)
      break
    case 'clasp':hit(.072,1.08,1.09);break
    case 'burst':
      hit(1.02,.38,1.49,.106)
      hit(1.58,1.29,.92)
      break
    case 'blade':hit(.276,.93,1.28);break
    case 'crank':
      if(when-(last.weight??-Infinity)<.34)return
      last.weight=when
      hit(.255,.68,1.18)
      break
    case 'seal':hit(.109,.52,1.68,.084);break
    case 'selection':hit(.01,.24,2.17,.059);break
    case 'seat':hit(.011,.36,1.88,.081);break
    case 'spring':hit(.016,.16,2.32,.055);break
    case 'bamboo':hit(.002,.18,1.9,.072);break
    case 'paper':hit(.19,.28,1.63,.099);break
    case 'turn':hit(.22,.24,1.72,.086);break
    case 'wings':hit(.73,.31,1.43,.116);break
    case 'glass':hit(.105,.3,1.57,.091);break
  }
}
function cue(name,{delay=0,rate=1,pan=0,level=1,space=.28,bird=false,segment=null,soft=0,damp=0,rise=.003}={}){
  const group=bird?'ambience':'effects'
  if(!levels[group]||!active())return
  const when=(native?performance.now()/1000:ctx.currentTime)+delay
  if(space&&when-last[name]<space)return
  last[name]=when
  const [base,length,gain,file='gestures']=clips[name]
  const [offset,duration]=segment||[base,length]
  if(!native&&!buffers[file])return
  if(!bird)accent(name,delay,rate,level,when)
  if(native){
    const voice=native.play(group,offset,duration,gain*level*(soft ? .8 : 1),rate,delay,file,damp,rise)
    if(name==='hinge')hingeVoice=voice
    return voice
  }
  const src=ctx.createBufferSource(),amp=ctx.createGain(),nodes=[amp]
  amp.gain.value=gain*level
  // The small wheel tooth has a short, damped tap. The hollow tube
  // retains its full resonance when it lands on the opposite stop.
  if(name==='wheel')amp.gain.setTargetAtTime(0,when+.019,.035)
  if(damp){
    // Preserve the first few milliseconds, then let a held seal ring
    // briefly or settle quickly into its wooden recess.
    const end=when+duration/rate
    amp.gain.setValueAtTime(0,when)
    amp.gain.linearRampToValueAtTime(gain*level,when+rise)
    amp.gain.setValueAtTime(gain*level,when+damp)
    amp.gain.exponentialRampToValueAtTime(.0001,end)
  }else if(segment){
    // Feather cuts inside the recording to keep the bristles click-free.
    amp.gain.setValueAtTime(0,when)
    amp.gain.linearRampToValueAtTime(gain*level,when+.007)
    amp.gain.setValueAtTime(gain*level,when+duration-.009)
    amp.gain.linearRampToValueAtTime(0,when+duration)
  }
  src.buffer=buffers[file]
  src.playbackRate.value=rate
  if(soft){
    const tone=ctx.createBiquadFilter()
    tone.frequency.value=soft
    tone.Q.value=-4
    src.connect(tone)
    tone.connect(amp)
    nodes.push(tone)
  }else src.connect(amp)
  const dest=bird?habitat:foley
  if(pan&&ctx.createStereoPanner){
    const position=ctx.createStereoPanner()
    position.pan.value=pan
    if(name==='wings'||name==='blade'){
      position.pan.setValueAtTime(pan,when)
      position.pan.linearRampToValueAtTime(-pan,when+duration/rate)
    }
    amp.connect(position)
    position.connect(dest)
    nodes.push(position)
  }else amp.connect(dest)
  const voice=track(src,group,nodes)
  if(name==='hinge')hingeVoice=voice
  const start=file==='garden'?Math.max(0,offset+gardenPadding):offset
  src.start(when,start,duration)
  return voice
}
function birds(wait){
  clearTimeout(birdTimer)
  birdTimer=null
  if(!active()||!levels.ambience)return
  birdTimer=setTimeout(()=>{
    if(!active())return
    if(document.documentElement.classList.contains('opening'))return birds(2800)
    if(!reader?.open){
      lastBird=lastBird<0?1:(lastBird+1+Math.floor(Math.random()*2))%3
      cue(['warbler','canopy','grove'][lastBird],{bird:true,pan:rand(-.56,.56),rate:rand(.945,1.04)})
    }
    birds(rand(20000,41500))
  },wait)
}

function warmGarden(){
  if(!active()||!levels.effects||!$('#garden .garden-stage.live'))return
  if(native)native.garden()
  else{
    load('hotaru').catch(()=>{})
    load('garden').then(()=>{
      if(!sandTexture)sandTexture=grainBed(buffers.garden)
    }).catch(()=>{})
  }
}

// Crossfade overlapping grains from the sustained parts of both recorded
// sand sweeps. The last grain wraps over the first using the same window.
// Build once, away from the performance-sensitive pointer handlers.
function grainBed(reel){
  const sampleRate=reel.sampleRate,hop=Math.round(.076*sampleRate)
  const buffer=ctx.createBuffer(1,hop*32,sampleRate)
  const out=buffer.getChannelData(0),input=reel.getChannelData(0)
  const weight=Float32Array.from({length:hop*2},(_,i)=>Math.sin(i*Math.PI/(2*hop)))
  for(let i=0;i<out.length;i+=hop){
    const start=Math.round(sampleRate*(Math.random()<.5?rand(.06,.44):rand(1.03,1.41)))
    for(let j=0;j<weight.length;j++)out[(i+j)%out.length]+=input[start+j]*weight[j]
  }
  return buffer
}

let sandTexture,sandLayers,idleRake,lastSweep=-Infinity,reverse=false
function rakeLayer(rate,fine){
  const src=ctx.createBufferSource(),tone=ctx.createBiquadFilter(),amp=ctx.createGain()
  const position=ctx.createStereoPanner?.(),nodes=[amp,tone]
  src.buffer=sandTexture
  src.loop=true
  src.playbackRate.value=rate
  tone.type=fine?'highpass':'lowpass'
  tone.frequency.value=3000
  tone.Q.value=-3
  amp.gain.value=0
  src.connect(tone)
  tone.connect(amp)
  if(position){
    amp.connect(position)
    position.connect(foley)
    nodes.push(position)
  }else amp.connect(foley)
  track(src,'effects',nodes)
  src.start(ctx.currentTime,rand(0,sandTexture.duration))
  return {src,tone,amp,position,rate,fine}
}
function liftRake(){
  if(!sandLayers)return
  clearTimeout(idleRake)
  for(const {amp,src,fine} of sandLayers){
    fade(amp,0,fine ? .046 : .022)
    src.stop(ctx.currentTime+.25)
  }
  sandLayers=null
}
function sandFriction({speed,pressure,pan}){
  // The native player can seek reliably between full sweeps only.
  if(native){
    const time=performance.now()
    if(time-lastSweep<660-120*speed)return
    lastSweep=time
    reverse=!reverse
    return cue(reverse?'rakeA':'rakeB',{rate:.89+.24*speed,level:.32+.46*speed+.22*pressure})
  }
  if(!sandTexture)return
  if(!sandLayers)sandLayers=[rakeLayer(rand(.78,.86),false),rakeLayer(rand(1.03,1.13),true)]
  // The sand mound rolls under the rake, while finer grains slide through
  // the gaps. Separate their spectra and let the loose grains lag a little.
  const t=ctx.currentTime,motion=Math.sqrt(speed)
  for(const {src,tone,amp,position,rate,fine} of sandLayers){
    const pitch=fine ? .87+.39*speed : .92+.21*speed-.08*pressure
    const level=fine ? .04+motion*(.25+.15*speed) : .11+motion*(.28+.22*pressure)
    src.playbackRate.setTargetAtTime(rate*pitch,t,.038)
    tone.frequency.setTargetAtTime(fine?1740-580*speed:1280+1500*speed+460*pressure,t,.05)
    position?.pan.setTargetAtTime(pan*.56+(fine ? .052 : -.042),t,fine ? .065 : .028)
    fade(amp,level*1.65,fine ? .032 : .014)
  }
  clearTimeout(idleRake)
  idleRake=setTimeout(liftRake,110)
}
// Slightly different masses and contact points distinguish the three seals.
// The metal sample is brightest in free air, muffled by sand or the socket.
function sealSound({name,index,pan=0}){
  const rate=([.94,1.035,.992][index]||1)*rand(.988,1.012)
  const side=pan*.64
  const grit=(level,delay=0)=>cue('grit',{rate:rand(.87,1.09),pan:side,level,delay,soft:5100,damp:.017,space:.07})
  const metal=(level,soft,delay=0)=>cue('bronze',{rate:rate*.76,pan:side,level,delay,soft,damp:.022,space:0})
  switch(name){
    case 'found':
      grit(1)
      if(!native)metal(.44,4600,.046)
      break
    case 'cover':
      cue('sift',{rate:rand(.78,.91),pan:side,soft:3100,damp:.138,space:.09})
      break
    case 'breath':
      cue('breath',{space:4})
      break
    case 'crank':
    case 'pickup':
      if(buffers.hotaru||native?.ready('hotaru'))cue('crank',{pan:side,space:0})
      else metal(.87,6100)
      if(name==='pickup'&&!native)grit(.39,.024)
      break
    case 'dock':
      cue('seat',{rate:rate*1.16,pan:side,soft:4500,damp:.015,space:0})
      metal(.76,4950,.015)
      break
    default:
      mechanism(name,index,side)
  }
}
function mechanism(name,index,pan){
  // Time each click from its physical contact. A little movement in the
  // weight and contact point keeps the gear train from sounding clocked.
  const touch=(clip,options)=>cue(clip,{pan,space:0,...options})
  switch(name){
    case 'unlatch':
      settleHinge()
      touch('spring',{rate:.89,level:1.27,soft:4340,damp:.036})
      touch('bronze',{rate:.78,level:.8,soft:5100,damp:.024,delay:.053})
      if(!native)touch('tooth',{rate:.91,level:.68,soft:2500,damp:.017,delay:.097})
      break
    case 'hinge':
      settleHinge()
      touch('hinge',index?
        {rate:.69,level:1.23,soft:2240,rise:.051,damp:.267}:
        {segment:[1.435,.45],rate:.85,soft:1620,rise:.027,damp:.155})
      break
    case 'stop':
      settleHinge()
      touch('seat',{rate:.88,level:.88,soft:2450,damp:.03})
      if(!native)touch('pawl',{rate:.84,level:.48,soft:4000,damp:.014,delay:.023})
      break
    case 'close':
      settleHinge()
      touch('seat',{rate:.62,level:1.28,soft:1760,damp:.049})
      touch('spring',{rate:.8,level:.61,soft:1650,damp:.028,delay:.022})
      break
    case 'latch':
      touch('pawl',{rate:.83,level:1.06,soft:4900,damp:.019})
      touch('spring',{rate:1.11,level:1.04,soft:3580,damp:.024,delay:.027})
      break
    case 'gear':{
      const weight=[1,.84,.72][index]||.84
      const rate=rand(.96,1.04)*(1.45-.76*weight)
      // Native media gets the same contact, pawl and spring mixed in
      // advance. Avoid setting element volume on each animation frame.
      if(native?.ready('pawl'))return touch('stopClick',{rate,level:weight})
      touch('tooth',{rate,level:weight*.88,soft:3160,damp:.021})
      if(!native){
        touch('pawl',{rate:rate*1.29,level:.88,soft:6200,damp:.012,delay:.006})
        touch('spring',{rate:1.21+index*.09,level:.58,soft:4860,damp:.016,delay:.017})
      }
      break
    }
    case 'unlock':
      // A heavy seat, a catch releasing into air and the diffuse tail of
      // the entrance effect. The lower layers clear before the paper opens.
      settleHinge()
      impact(1.13,.95)
      touch('seat',{rate:.54,level:1.33,soft:1820,damp:.077})
      if(!native)touch('bronze',{rate:.69,level:.81,soft:4800,damp:.037,delay:.026})
      touch('spring',{rate:.78,level:.86,soft:3450,damp:.04,delay:.052})
      touch('air',{rate:.87,soft:4600,rise:.086,damp:.33,delay:.072,pan:-.12})
      touch('afterglow',{rate:.87,soft:5300,rise:.16,damp:.75,delay:.11,pan:.12})
      // The final sliding leaves settle as the moon comes into view.
      if(!native)touch('glass',{rate:.72,level:.47,space:1.15,delay:.82,soft:4200})
      break
  }
}
function gardenSound({detail}){
  if(!active()||!levels.effects)return
  if(detail==='near')return warmGarden()
  if(detail.name&&detail.name!=='sand'&&detail.name!=='lift')return sealSound(detail)
  if(detail==='scroll'){
    liftRake()
    cue('paper',{rate:.91,level:.68})
    return cue('glass',{delay:.52,rate:.88,level:.42,space:1.1})
  }
  if(!native&&!buffers.garden)return
  if(detail.name==='lift')return liftRake()
  if(detail.name==='sand')return sandFriction(detail)
  if(detail==='rake'){
    reverse=!reverse
    cue(reverse?'rakeA':'rakeB',{rate:rand(.96,1.08),pan:-.14,space:.45})
  }
  // One event per physical contact. Its timing comes from the water model.
  if(detail==='fountain')cue('fountain',{rate:rand(.96,1.05),pan:.29,space:0})
  if(detail==='bamboo')cue('bamboo',{rate:rand(.96,1.01),pan:.28,space:0})
  if(detail==='wheel')cue('wheel',{rate:rand(1.47,1.57),pan:.33,space:0,level:rand(.82,1)})
}

let nearScroll=false,arrivalVoice
function warmScroll(){
  if(!nearScroll||!active()||!levels.effects)return
  if(native)native.scroll()
  else load('makimono').catch(()=>{})
}
function stopArrival(){
  const voice=arrivalVoice
  arrivalVoice=null
  if(!voice)return
  if(native)return native.release(voice)
  if(!sources.has(voice)||voice.stopping)return
  voice.stopping=true
  fade(voice.nodes[0],0,.009)
  voice.src.stop(ctx.currentTime+.045)
}
// The return arrow and its shell share a flight, but the arrival flash
// owns the detonation. No timer can fire it after an interrupted scroll.
let hanabiInFlight=false,burstNumber=0,stringSnap
const hanabiVoices=new Set()
function stopHanabi(){
  hanabiInFlight=false
  burstNumber++
  for(const voice of hanabiVoices){
    if(native){native.release(voice);continue}
    if(!sources.has(voice)||voice.stopping)continue
    voice.stopping=true
    fade(voice.nodes[0],0,.006)
    voice.src.stop(ctx.currentTime+.032)
  }
  hanabiVoices.clear()
}
// Prepare the single firecracker recording only when the return control
// becomes available, or when sound is enabled farther down the page.
// One sample clock keeps the fast roll together even on slower devices.
const returnTop=$('#return-top')
function warmHanabi(force=false){
  if(!active()||!levels.effects||(!force&&(!returnTop||returnTop.hidden)))return
  if(native)return native.warmHanabi()
  if(!loads.hanabi)load('hanabi').catch(()=>{})
  if(!stringSnap){
    // Reuse only the release from the opening, without the draw or voice.
    stringSnap=ctx.createBuffer(1,5760,16000)
    const shot=bowSamples(stringSnap.getChannelData(0),16000,0,.36)
    while(!shot.next().done){}
  }
}
function hanabiSound({detail}){
  const {phase,power,pan}=detail||{}
  if(phase==='cancel')return stopHanabi()
  if(!active()||!levels.effects)return
  const p=Math.max(0,Math.min(1,Number(power)||0))
  const x=Math.max(-1,Math.min(1,Number(pan)||0))
  const now=native?0:ctx.currentTime
  const keep=voice=>{if(voice)hanabiVoices.add(voice)}
  function play(buffer,gain,rate,side,delay=0){
    const src=ctx.createBufferSource(),amp=bus(foley),nodes=[amp]
    src.buffer=buffer
    src.playbackRate.value=rate
    amp.gain.value=gain
    const position=side&&ctx.createStereoPanner?.()
    if(position){
      position.pan.value=side
      src.connect(position)
      position.connect(amp)
      nodes.push(position)
    }else src.connect(amp)
    keep(track(src,'effects',nodes))
    src.start(now+delay)
  }
  if(phase==='launch'){
    stopHanabi()
    hanabiInFlight=true
    warmHanabi(true)
    const flight=.76+.94*p
    keep(cue('air',{rate:1.27/flight,level:1.57+.68*p,damp:flight*.58,rise:.045,space:0,pan:x*.53}))
    if(native){
      if(p>.75)native.warmHits(3)
      if(native.ready('bow'))keep(native.play('effects',3.72,.8,1.23,1.12,0,'bow'))
      else keep(native.play('effects',0,.56,.69,1.88,0,'impact'))
      return
    }
    play(stringSnap,1.19+.53*p,1.18-.21*p,x*.72)
    return
  }
  if(phase!=='burst'||!hanabiInFlight)return
  hanabiInFlight=false
  // The same clock drives the ten rapid flashes and both closing shells.
  // Preserve the sound slider and the existing master soft limiter.
  const weight=.91+1.1*p,rate=1/(.65+.35*p)
  if(native){
    const id=burstNumber
    const hit=(gain,rate)=>{
      if(id===burstNumber)keep(native.play('effects',0,.56,gain,rate,0,'impact'))
    }
    hit(.66*weight,1.21-.37*p)
    if(p>.52)native.later('effects',.22,()=>hit(.27+.31*p,1.47))
    if(p>.75)native.later('effects',.43,()=>hit(.54,1.18))
    if(native.ready('hanabi'))keep(native.play('effects',0,2.52,.81+.5*p,rate,0,'hanabi'))
    else keep(cue('air',{rate:1.3-.49*p,level:weight,damp:.29,rise:.02,space:0}))
    return
  }
  warmImpact()
  play(pulse,weight,1.21-.37*p,x*.26)
  if(buffers.hanabi)play(buffers.hanabi,.92+.91*p,rate,0)
  else keep(cue('air',{rate:1.3-.49*p,level:weight,damp:.29,rise:.02,space:0}))
  // The satellite chrysanthemums open at different distances and angles.
  if(p>.52)play(pulse,.38+.48*p,1.47,-.68,.22)
  if(p>.75)play(pulse,.79,1.18,.69,.43)
}
function bindScenes(){
  document.addEventListener('fjpm-hanabi',hanabiSound)
  document.addEventListener('fjpm-yumi',yumiShot)
  document.addEventListener('garden-audio',gardenSound)
  const observe=(el,attr,fn)=>{
    if(el&&window.MutationObserver)new MutationObserver(fn).observe(el,{attributes:true,attributeFilter:[attr],subtree:el===nav})
  }
  observe(returnTop,'hidden',()=>warmHanabi())
  // Listen to takeoff itself. No wing cue when the visitor skips the
  // flight, goes straight to a link or has disabled animation.
  const perch=$('.site-end')
  if(perch){
    if(window.IntersectionObserver)new IntersectionObserver(entries=>{
      nearScroll=entries[entries.length-1].isIntersecting
      warmScroll()
    },{rootMargin:'950px'}).observe(perch)
    else nearScroll=true
    document.addEventListener('scroll-award',({detail})=>{
      if(detail==='cancel')return stopArrival()
      if(!active()||!levels.effects)return
      if(detail==='draw'){
        nearScroll=true
        warmScroll()
        if(buffers.makimono||native?.ready('makimono'))arrivalVoice=cue('arrival')
        else cue('spring',{rate:.83,level:1.04,space:0})
      }else if(detail==='strike'){
        // A canceled draw never dispatches the strike. Wait for the
        // actual flash so skimming the footer leaves no delayed thump.
        impact(arrivalVoice ? .94 : 1.22,.91)
        if(arrivalVoice)return
        // A direct jump to the footer can beat the optional download.
        cue('seat',{rate:.57,level:1.6,space:0})
        cue('air',{rate:.94,level:1.25,pan:.17})
        if(!native)cue('glass',{delay:.078,rate:.91,level:.52})
      }
    })
  }
  let vacant=false
  observe(perch,'class',()=>{
    const flying=perch.classList.contains('vacant')
    if(flying&&!vacant)cue('wings',{pan:.48,level:.68,space:2.2})
    vacant=flying
  })
  document.addEventListener('kabuto-launch',()=>cue('wings',{pan:-.35,level:.43,rate:1.24,space:3}))
  document.addEventListener('atlas-latch',()=>{
    cue('seal',{level:.47,rate:.78,pan:-.16})
    cue('paper',{level:.62,rate:.87,pan:.12})
  })
  // The browser can dispatch animationstart for the paused doors before a
  // tap. Start the nine-stroke recording only when the nib is released.
  document.addEventListener('fjpm-inscribe',event=>{
    const clock=event.detail
    if(!active()||!levels.effects)return
    // Native media needs one continuous playback to avoid seeks between
    // strokes. Web Audio can follow individual paths even on a slow frame.
    if(native||!clock)return cue('write',{space:0})
    const strokes=Array.from(document.querySelectorAll('.ink-trail'),path=>Number(path.dataset.start)/1000)
    const token=generation
    let i=0
    function follow(){
      if(token!==generation||!active()||!levels.effects||clock.playState==='idle')return
      const now=clock.currentTime/1000
      while(i<strokes.length&&(i===0||strokes[i]-.115<=now)){
        const start=i?strokes[i]-.013:0
        const end=(strokes[++i]||2.66)-.012
        // Keep a short audible sweep when a delayed compositor frame
        // has already passed the start of the next crossbar.
        const offset=Math.min(end-.105,Math.max(start,now))
        const delay=Math.max(0,start-now)
        cue('write',{space:0,delay,segment:[1+offset,end-offset]})
        // Use the length of the actual stroke to weight the nib landing.
        // Avoid stacking late accents when the animation catches up.
        if(now<=start+.036)impact(Math.min(.26,(end-start)*.59),1.94,delay+.013,.08)
      }
      if(i<strokes.length)requestAnimationFrame(follow)
    }
    follow()
  })
  const update=()=>{if(active())mix()}
  observe(nav,'aria-current',update)
  observe(reader,'open',update)
  observe(retreat,'open',update)
  observe(retreat,'data-view',update)
  observe(gardenStage,'class',update)
  for(const event of ['play','pause','volumechange'])music?.addEventListener(event,update)
  reader?.addEventListener('reader-page',()=>cue(reader.open?'turn':'paper',{rate:rand(.96,1.08),pan:.13}))
  document.addEventListener('click',e=>{
    if(!active())return
    if(e.target.closest('[data-pub-save],#reader-save,[data-share-page]'))cue('seal',{rate:rand(.94,1.06)})
    else if(e.target.closest('[data-slide]'))cue('turn',{rate:rand(1.1,1.18),level:.75})
    else if(e.target.closest('.study-choices button,[data-pub-type],#pub-saved,button[data-scale]')){
      cue('selection',{rate:rand(.94,1.11),space:.16,damp:.025})
    }
  })
  document.addEventListener('animationstart',e=>{
    if(!enabled||!ready||!levels.effects)return
    switch(e.animationName){
      // The last-ink animation starts at 2580 ms on the same clock as
      // the gold canvas. Re-anchor here after any cold-frame corrections.
      case 'ink-set':cue('burst',{delay:.05});break
      case 'approach':cue('wings',{pan:-.48,rate:.9});break
      case 'open-paper':
        if(!['sound-panel','work-reader','site-index'].includes(e.target.id))cue('paper',{rate:1.05})
        break
      case 'split-ink':cue('blade',{delay:.19,pan:-.42,space:.68});break
      case 'unroll':cue('paper',{rate:.92});break
      case 'heavenly-ink':
        cue('glass',{delay:.18,rate:.92})
        break
    }
  })
}

// Some ports (including WebKit on Windows) support MPEG audio but omit
// Web Audio. Use native media there, and in a file: preview with no fetch.
// Keep a small pool so page turns can overlap a bird without cutting it off.
function mediaPlayer(){
  const pending=new Map(),beds=[],voices=[]
  let ambient=0,effects=0,ramp=0
  function volume(voice){
    const level=voice.group==='effects'?effects:ambient
    voice.el.volume=Math.min(1,voice.gain*level)
  }
  function element(name,loop=false){
    const el=document.createElement('audio')
    if(name==='garden')el.preservesPitch=false
    el.preload='auto'
    el.loop=loop
    el.volume=0
    el.src=soundURL(name).href
    return el
  }
  function release(voice){
    hanabiVoices.delete(voice)
    if(hingeVoice===voice)hingeVoice=null
    clearTimeout(voice.end)
    cancelAnimationFrame(voice.tail)
    voice.el.onended=voice.el.onplaying=voice.el.ontimeupdate=null
    voice.el.pause()
    if(voice.group&&voice.home&&active()&&voice.el.readyState>=1)voice.el.currentTime=voice.home
    voice.group=null
  }
  function stop(group){
    for(const [timer,kind] of pending)if(!group||kind===group){
      clearTimeout(timer)
      pending.delete(timer)
    }
    for(const voice of voices)if(!group||voice.group===group)release(voice)
  }
  function later(group,delay,launch){
    const timer=setTimeout(()=>{pending.delete(timer);launch()},delay*1000)
    pending.set(timer,group)
  }
  function play(group,offset,duration,gain,rate,delay,file,damp,rise){
    function launch(){
      if(!active()||!levels[group])return
      const free=v=>v.file===file&&!v.group&&v.el.readyState>=1
      const voice=voices.find(v=>v.home===offset&&free(v))||
        voices.find(v=>!v.home&&free(v))||voices.find(free)
      if(!voice)return
      const el=voice.el
      voice.group=group
      voice.gain=damp&&rise>.003?0:gain
      volume(voice)
      el.preservesPitch=!damp&&!optional[file]
      el.playbackRate=rate
      // The fastest contacts are only 123 ms apart. A complete short
      // recording can play to its own end on alternating channels, with
      // no seeking into the middle of an MP3 or per-frame gain changes.
      if(file==='pawl'||file==='impact'||file==='hanabi'){
        // Use the least recently played channel. Native decoders can
        // still be rewinding after the ended event has fired.
        voices.splice(voices.indexOf(voice),1)
        voices.push(voice)
        if(!el.ended&&el.currentTime>.001)el.currentTime=0
        const ended=el.onended=()=>release(voice)
        // Also return the channel if the platform drops the ended event.
        const timeout=file==='pawl'?320:file==='hanabi'?2680:660
        voice.end=setTimeout(ended,Math.ceil(timeout/rate)+90)
        el.play()?.catch(()=>{if(el.onended===ended)release(voice)})
        return voice
      }
      if(file==='kiai'||file==='gate'||file==='bow'||file==='whisper')el.onended=()=>release(voice)
      if(Math.abs(el.currentTime-offset)>.001)el.currentTime=offset
      // Bound both by the playback head and a timer, even on a slow seek.
      el.ontimeupdate=()=>{if(el.currentTime>=offset+duration)release(voice)}
      el.onplaying=()=>{
        clearTimeout(voice.end)
        const left=Math.min(duration,offset+duration-el.currentTime)
        voice.end=setTimeout(()=>release(voice),Math.max(0,left*1000/rate))
        if(damp){
          // Native media has no gain automation. Follow its playback head
          // for the brief contact, including any stalls on a slow seek.
          cancelAnimationFrame(voice.tail)
          const tail=()=>{
            const played=Math.max(0,(el.currentTime-offset)/rate)
            const k=Math.max(0,(played-damp)/(duration/rate-damp))
            const attack=rise>.003?Math.min(1,played/rise):1
            voice.gain=gain*attack*Math.exp(-7*k)
            volume(voice)
            if(k<1)voice.tail=requestAnimationFrame(tail)
          }
          tail()
        }
      }
      const owner=el.onplaying
      el.play()?.catch(()=>{if(owner===el.onplaying)release(voice)})
      return voice
    }
    if((optional[file]||damp)&&!delay)return launch()
    later(group,delay,launch)
  }
  function mix(a,f,w,s){
    ambient=a*.74
    effects=f*.74
    for(const v of voices)if(v.group)volume(v)
    // Only tick during a crossfade. Native players cannot automate gain.
    const from=beds.map(el=>el.volume),to=[ambient*w,ambient*s]
    const last=from.slice()
    const time=performance.now()
    cancelAnimationFrame(ramp)
    function step(){
      const t=Math.min(1,(performance.now()-time)/770)
      beds.forEach((el,i)=>{
        const level=from[i]+(to[i]-from[i])*t
        if(t===1||Math.abs(last[i]-level)>=.001)el.volume=last[i]=level
      })
      if(t<1)ramp=requestAnimationFrame(step)
    }
    step()
  }
  function warmGestures(){
    if(voices.some(v=>v.file==='gestures'))return
    for(let i=0;i<3;i++)voices.push({el:element('gestures'),file:'gestures'})
  }
  function start(entering=false){
    if(!beds.length){
      beds.push(element('pines',true),element('water',true))
      beds[1].playbackRate=.975
      if(files.unseal)for(let i=0;i<2;i++)voices.push({el:element('unseal'),file:'unseal'})
    }
    // Keep playback of both beds in the user gesture. Page-turn voices
    // can open after the video transition, well before the brush.
    if(entering)later('effects',.78,warmGestures)
    else warmGestures()
    const loading=beds.map(el=>el.play())
    for(const {el,file} of voices){
      if(file!=='unseal'||el.readyState>=2)continue
      loading.push(new Promise((resolve,reject)=>{
        el.onloadeddata=()=>{el.onloadeddata=el.onerror=null;resolve()}
        el.onerror=()=>{el.onloadeddata=el.onerror=null;reject(Error('Unavailable opening'))}
        el.load()
      }))
    }
    return Promise.all(loading)
  }
  function pause(){
    cancelAnimationFrame(ramp)
    stop()
    for(const el of beds){el.pause();el.volume=0}
  }
  function warmShot(){
    for(const file of ['bow','kiai','gate','whisper']){
      if(!voices.some(v=>v.file===file))voices.push({el:element(file),file})
    }
  }
  function warmHanabi(){
    for(const file of ['bow','hanabi']){
      if(!voices.some(v=>v.file===file))voices.push({el:element(file),file})
    }
  }
  function warmHits(count=2){
    // A distant return can overlap the main boom and both side shells.
    const available=voices.filter(v=>v.file==='impact').length
    for(let i=available;i<count;i++)voices.push({el:element('impact'),file:'impact'})
  }
  function scroll(){
    if(!voices.some(v=>v.file==='makimono'))voices.push({el:element('makimono'),file:'makimono'})
  }
  function garden(){
    if(!voices.some(v=>v.file==='garden')){
      // Native media has no sample clock. Seek ahead so the spill and
      // simultaneous wheel and bamboo contacts can start in the same turn.
      for(let i=0;i<4;i++)voices.push({el:element('pawl'),file:'pawl',home:0})
      for(const home of [0,0,0,clips.breath[0]]){
        const el=element('hotaru'),voice={el,file:'hotaru',home}
        if(home)el.onloadedmetadata=()=>{if(!voice.group)el.currentTime=home}
        voices.push(voice)
      }
      for(const home of [strike,strike,clips.fountain[0],0]){
        const el=element('garden'),voice={el,file:'garden',home}
        if(home)el.onloadedmetadata=()=>{if(!voice.group)el.currentTime=home}
        voices.push(voice)
      }
    }
  }
  const ready=file=>voices.some(v=>v.file===file&&!v.group&&v.el.readyState>=1)
  return {start,pause,mix,play,stop,garden,scroll,warmShot,warmHits,warmHanabi,later,release,ready}
}

function indicate(){
  power.setAttribute('aria-pressed',enabled)
  control.classList.toggle('valley-on',enabled&&ready)
  if(replay)replay.hidden=!enabled||!ready||opening.hidden
}
function off(){
  hanabiInFlight=false
  generation++
  enabled=ready=false
  indicate()
  status.textContent=''
  clearTimeout(birdTimer)
  for(const key of Object.keys(last))delete last[key]
  if(native)return native.pause()
  if(!master)return
  fade(master,0,.034)
  stopVoices(null,.21)
  stopTimer=setTimeout(()=>{if(!enabled)ctx.suspend().catch(()=>{})},275)
}
// Only the short entrance reel and the stream are on the critical path.
// The longer wind bed and distant birds join during the writing.
function completeValley(token){
  load('gestures').catch(()=>{})
  load('pines').then(()=>{
    if(token!==generation||!enabled)return
    wind.gain.cancelScheduledValues(ctx.currentTime)
    wind.gain.value=0
    bed('pines',wind,32,1)
    mix()
  }).catch(()=>{}) // The stream continues if a secondary file is offline.
}
async function on(early,timing){
  const token=++generation
  enabled=true
  indicate()
  clearTimeout(stopTimer)
  status.textContent=status.dataset.loading
  try{
    if(!native&&!ctx){
      if(useMedia)native=mediaPlayer()
      else create(early)
      if(!bound){bindScenes();bound=true}
    }
    // Resume synchronously within the tap, including iOS Safari.
    const entering=document.documentElement.classList.contains('priming')
    const first=entering?['unseal','water']:Object.keys(files)
    if(native){
      const started=native.start(entering)
      if(levels.effects){
        if(entering)native.warmShot()
        native.warmHits()
      }
      await started
    }else{
      const started=Promise.all([ctx.resume(),...first.map(name=>load(name,early))])
      if(levels.effects){
        warmImpact()
        if(entering){
          warmBow(token,timing)
          load('whisper').catch(()=>{})
        }
      }
      await started
    }
    if(token!==generation)return
    ready=true
    warmHanabi()
    warmGarden()
    warmScroll()
    mix(true)
    if(!native){
      bed('water',water,14,.975)
      if(entering)setTimeout(()=>{
        if(token===generation&&enabled)completeValley(token)
      },780)
      else bed('pines',wind,32,1)
      fade(master,.74,entering ? .04 : .36)
    }
    status.textContent=''
    indicate()
    if(visible())birds(rand(2500,4100))
    else rest()
    return true
  }catch{
    if(token!==generation)return
    // Some WebViews expose a constructor but cannot create or resume a
    // Web Audio context. The next deliberate tap can try native MPEG instead.
    const failed=!native&&!ready&&document.createElement('audio').canPlayType?.('audio/mpeg')
    off()
    if(failed){
      clearTimeout(stopTimer)
      try{ctx?.close()?.catch(()=>{})}catch{}
      ctx=master=renderedBow=null
      useMedia=true
    }
    status.textContent=status.dataset.error
  }
}
if(replay&&typeof fjpmOpening!=='undefined'){
  fjpmOpening.register({start:on,cancel:off,breakSeal})
}
power.onclick=()=>enabled?off():on()
if(replay)replay.onclick=()=>{
  if(active()&&levels.effects)native?.warmShot()
  show(false)
  opening.click()
}

// Freeze the loops in place when leaving, and discard obsolete one-shots.
function rest(){
  if(!enabled)return
  hanabiInFlight=false
  clearTimeout(birdTimer)
  if(native)return native.pause()
  stopVoices('effects',0)
  stopVoices('ambience',0)
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.value=0
  ctx.suspend().catch(()=>{})
}
function wake(){
  if(!enabled||!visible())return
  const token=generation
  const resume=native?native.start():ctx.resume()
  resume.then(()=>{
    if(token!==generation||!active())return
    warmHanabi()
    warmGarden()
    warmScroll()
    mix()
    if(!native)fade(master,.74,.27)
    birds(rand(5000,10000))
  }).catch(()=>{if(token===generation)off()})
}
document.addEventListener('visibilitychange',()=>visible()?wake():rest())
window.addEventListener('pagehide',()=>{away=true;rest()})
window.addEventListener('pageshow',()=>{away=false;wake()})
})()
