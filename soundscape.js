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
const useMedia=!Audio||!window.fetch||location.protocol==='file:'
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
// Garden media never blocks the opening or the main ambient tracks.
const optional={garden:'art/sound/garden.mp3',hotaru:'art/sound/hotaru.mp3',pawl:'art/sound/pawl.mp3',makimono:'art/sound/makimono.mp3'}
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
      else if(name==='effects'){warmGarden();warmScroll()}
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
let pulse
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
  if(native)return native.stop(group)
  if(!group||group==='effects')liftRake()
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
  // The two catches precede a lacquer clapper and low shell resonance.
  arrival:[0,2.8,.78,'makimono'],
  // A single clock for the four pawl contacts. The breath begins after
  // the silent handle, independently of any overlapping crest pickups.
  crank:[0,.66,.71,'hotaru'],stopClick:[0,.155,.49,'pawl'],breath:[1,4,.58,'hotaru'],
  rakeA:[0,.78,.52,'garden'],rakeB:[.9,.78,.5,'garden'],
  fountain:[1.90206,1.96,.54,'garden'],bamboo:[strike,.8,.38,'garden'],
  wheel:[strike,.43,.16,'garden'],
  // Dry sand, bronze edge, recessed wooden seat and the latch spring.
  // Each has its own short release so close contacts can overlap.
  grit:[.374,.192,.39,'garden'],sift:[1.17,.39,.41,'garden'],
  bronze:[9.109,.22,.42],seat:[4.099,.242,.38],spring:[.048,.113,.32,'unseal'],
  // These are available with the lid still shut, before the sand reel
  // loads. The hinge uses opposite slopes of the same friction recording.
  hinge:[1.152,.52,.32],tooth:[4.099,.118,.25],pawl:[9.11,.086,.32],
  air:[5.675,1.27,.23],afterglow:[6.96,1.84,.44,'unseal'],
  clasp:[0,.86,.86,'unseal'],write:[1,2.64,.66,'unseal'],burst:[4,4.94,.69,'unseal'],
  paper:[1,1.45,.75],turn:[3,.86,.83],seal:[4,.62,.72],
  wings:[5,2.12,.50],blade:[7.5,1.16,.88],glass:[9,1.92,.54],
  warbler:[11,2.73,.20],canopy:[14,3.68,.43],grove:[18,2.23,.43]
}
// Use the same effects bus, mute handling and lifetime as the recordings.
// Keep the everyday clicks, wings and page turns light.
function impact(when,level,rate=1){
  if(native||!active()||!levels.effects)return
  if(!pulse){
    pulse=ctx.createBuffer(1,13440,24000)
    pressure(pulse.getChannelData(0),pulse.sampleRate)
  }
  const src=ctx.createBufferSource(),amp=bus(foley)
  src.buffer=pulse
  src.playbackRate.value=rate
  amp.gain.value=level
  src.connect(amp)
  track(src,'effects',[amp])
  src.start(when,0)
}
// One finite waveform on the audio clock. The shot ends at contact so the
// stamp keeps its own attack, even if the animation misses a frame.
function yumiShot({detail}){
  if(native||!active()||!levels.effects)return
  const {release,impact}=detail||{}
  if(!(release>0&&impact>release&&impact<=5))return
  const start=ctx.currentTime,hz=16000,n=Math.round(release*hz)
  const buffer=ctx.createBuffer(1,Math.round(impact*hz),hz)
  const out=buffer.getChannelData(0),turn=2*Math.PI/hz
  // Uneven stick-slip impulses in the bending wood excite a damped
  // resonance. The clicks draw closer together under load.
  let speed=0,wood=0,grain=0,phase=0
  for(let i=0;i<n;i++){
    const u=i/n
    phase+=(16+79*u*u)/hz
    if(phase>=1){phase--;speed+=rand(.02,.051)}
    const w=turn*(312+167*u)
    speed=.987*speed-w*w*wood
    wood+=speed
    grain+=.23*(rand(-1,1)-grain)
    out[i]=(wood*(.44+.37*grain)+.03*grain)*4*u*(1-u)
  }
  // The string sheds tension rapidly. A pair of moving filter edges
  // sweeps the turbulent air past the listener, high to low.
  let high=0,low=0,reed=0,velocity=0
  for(let i=n;i<out.length;i++){
    const t=(i-n)/hz,u=(i-n)/(out.length-n)
    const phi=2*Math.PI*(121*t+2.9*(1-Math.exp(-40*t)))
    const snap=t>.32?0:(1-Math.exp(-1700*t))*Math.exp(-15*t)*
      (.46*Math.sin(phi)+.26*Math.sin(2.08*phi)+.13*Math.sin(5.13*phi))
    const pass=1/(1+Math.exp(16*(u-.48)))
    const air=rand(-1,1)
    high+=(.23+.46*pass)*(air-high)
    low+=(.036+.16*pass)*(air-low)
    const w=turn*(880+1140*pass)
    velocity=.965*velocity-w*w*reed+.019*air
    reed+=velocity
    const rush=(high-low+.57*reed)*(6.88*u*u*(1-u)*(1-u)+.28*Math.exp(-92*t))
    out[i]=(snap+rush)*Math.min(1,t*2200,(out.length-1-i)/(hz*.012))
  }
  const src=ctx.createBufferSource(),amp=bus(foley),nodes=[amp]
  src.buffer=buffer
  const pan=ctx.createStereoPanner?.()
  if(pan){
    pan.pan.value=-.48
    pan.pan.setValueAtTime(-.48,start+release)
    pan.pan.linearRampToValueAtTime(.68,start+impact)
    src.connect(pan)
    pan.connect(amp)
    nodes.push(pan)
  }else src.connect(amp)
  track(src,'effects',nodes)
  const now=ctx.currentTime
  src.start(now,now-start)
}
function cue(name,{delay=0,rate=1,pan=0,level=1,space=.28,bird=false,segment=null,soft=0,damp=0,rise=.003}={}){
  const group=bird?'ambience':'effects'
  if(!levels[group]||!active())return
  const when=(native?performance.now()/1000:ctx.currentTime)+delay
  if(space&&when-last[name]<space)return
  last[name]=when
  const [base,length,gain,file='gestures']=clips[name]
  const [offset,duration]=segment||[base,length]
  if(native){
    const voice=native.play(group,offset,duration,gain*level*(soft ? .8 : 1),rate,delay,file,damp,rise)
    if(name==='hinge')hingeVoice=voice
    return voice
  }
  if(!buffers[file])return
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
  // The fracture reel starts at 2.63 s and shatters at 4.21 s. The
  // blade begins at 190 ms and crosses the paper at 466 ms.
  if(name==='burst')impact(when+1.58,.91)
  if(name==='clasp')impact(when+.072,.48,1.13)
  if(name==='blade')impact(when+.276,.51,1.23)
  if(name==='crank'&&when-(last.weight??-Infinity)>=.34){
    last.weight=when
    impact(when+.255,.42,1.18)
  }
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
      if(!native)impact(ctx.currentTime,.8,.97)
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
function bindScenes(){
  document.addEventListener('fjpm-yumi',yumiShot)
  document.addEventListener('garden-audio',gardenSound)
  const observe=(el,attr,fn)=>{
    if(el&&window.MutationObserver)new MutationObserver(fn).observe(el,{attributes:true,attributeFilter:[attr],subtree:el===nav})
  }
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
        if(!native)impact(ctx.currentTime,arrivalVoice ? .58 : .92,.95)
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
        cue('write',{space:0,delay:Math.max(0,start-now),segment:[1+offset,end-offset]})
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
      el.volume=voice.gain*(group==='effects'?effects:ambient)
      el.preservesPitch=!damp&&!optional[file]
      el.playbackRate=rate
      // The fastest contacts are only 123 ms apart. A complete short
      // recording can play to its own end on alternating channels, with
      // no seeking into the middle of an MP3 or per-frame gain changes.
      if(file==='pawl'){
        // Use the least recently played channel. Native decoders can
        // still be rewinding after the ended event has fired.
        voices.splice(voices.indexOf(voice),1)
        voices.push(voice)
        if(!el.ended&&el.currentTime>.001)el.currentTime=0
        const ended=el.onended=()=>release(voice)
        // Also return the channel if the platform drops the ended event.
        voice.end=setTimeout(ended,Math.ceil(320/rate)+90)
        el.play()?.catch(()=>{if(el.onended===ended)release(voice)})
        return voice
      }
      if(voice.home!==offset||Math.abs(el.currentTime-offset)>.001)el.currentTime=offset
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
            el.volume=voice.gain*effects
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
    const timer=setTimeout(()=>{pending.delete(timer);launch()},delay*1000)
    pending.set(timer,group)
  }
  function mix(a,f,w,s){
    ambient=a*.74
    effects=f*.74
    for(const v of voices)if(v.group)v.el.volume=v.gain*(v.group==='effects'?effects:ambient)
    // Only tick during a crossfade. Native players cannot automate gain.
    const from=beds.map(el=>el.volume),to=[ambient*w,ambient*s]
    const time=performance.now()
    cancelAnimationFrame(ramp)
    function step(){
      const t=Math.min(1,(performance.now()-time)/770)
      beds.forEach((el,i)=>{el.volume=from[i]+(to[i]-from[i])*t})
      if(t<1)ramp=requestAnimationFrame(step)
    }
    step()
  }
  function start(){
    if(!beds.length){
      beds.push(element('pines',true),element('water',true))
      beds[1].playbackRate=.975
      for(let i=0;i<3;i++)voices.push({el:element('gestures'),file:'gestures'})
      if(files.unseal)for(let i=0;i<2;i++)voices.push({el:element('unseal'),file:'unseal'})
    }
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
  return {start,pause,mix,play,stop,garden,scroll,release,ready}
}

function indicate(){
  power.setAttribute('aria-pressed',enabled)
  control.classList.toggle('valley-on',enabled&&ready)
  if(replay)replay.hidden=!enabled||!ready||opening.hidden
}
function off(){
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
async function on(early){
  const token=++generation
  enabled=true
  indicate()
  clearTimeout(stopTimer)
  status.textContent=status.dataset.loading
  try{
    if(!native&&!ctx){
      if(useMedia)native=mediaPlayer()
      else create(early)
      bindScenes()
    }
    // Resume synchronously within the tap, including iOS Safari.
    const entering=document.documentElement.classList.contains('priming')
    const first=entering?['unseal','water']:Object.keys(files)
    if(native)await native.start()
    else await Promise.all([ctx.resume(),...first.map(name=>load(name,early))])
    if(token!==generation)return
    ready=true
    warmGarden()
    warmScroll()
    mix(true)
    if(!native){
      bed('water',water,14,.975)
      if(entering)completeValley(token)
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
    off()
    status.textContent=status.dataset.error
  }
}
if(replay&&typeof fjpmOpening!=='undefined'){
  fjpmOpening.register({start:on,cancel:off,breakSeal:()=>cue('clasp')})
}
power.onclick=()=>enabled?off():on()
if(replay)replay.onclick=()=>{show(false);opening.click()}

// Freeze the loops in place when leaving, and discard obsolete one-shots.
function rest(){
  if(!enabled)return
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
