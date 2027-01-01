// Wind at the edge of the picture. Sample a travelling gust and resolve
// the response of each depth once. Playback only moves small painted layers.
;(()=>{
'use strict'
if(!Element.prototype.animate||!window.MutationObserver)return
const root=document.documentElement,body=document.body
const gate=document.querySelector('#entry-seal'),yard=gate?.querySelector('.imperial-gate')
const forced=matchMedia('(forced-colors: active), (prefers-contrast: more)')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const period=14,turn=2*Math.PI
// Match the gate's 100dvh even when the mobile address bar expands.
const vh=window.CSS?.supports('height','1dvh')?'dvh':'vh'
const sin=Math.sin,cos=Math.cos
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
const round=x=>Math.round(x*1000)/1000
// Two groups of gusts, short eddies and a quiet interval. Travel time is
// positive from the left post to the right, independent of display rate.
function wind(t){
  const p=t*turn/period
  const squall=Math.pow(.5+.5*sin(2*p-.7),4)
  return .13+.18*sin(p-.65)+squall*(.65+.23*sin(9*p+.61))+.085*cos(5*p)+.038*sin(17*p)
}
function spring(lag,stiffness,damping){
  const track=[]
  let bend=0,speed=0
  // Warm up for a full cycle. A constant integration step keeps this
  // stable after tab suspension and joins the start and end tangents.
  for(let i=-period*60;i<period*60;i++){
    if(i>=0&&i%5===0)track.push(bend)
    speed+=((wind(i/60-lag)-bend)*stiffness-speed*damping)/60
    bend+=speed/60
  }
  track.push(track[0])
  return track
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// The roots, taper and seed heads are drawn once per bank. Long stems
// respond later than shorter basal blades. Seed awns catch the warm light.
function reeds(canvas,lit,side,layer){
  const c=canvas.getContext('2d')
  if(!c)return
  canvas.width=320;canvas.height=422
  c.setTransform(side*2,0,0,2,side===1?0:320,0)
  const rand=random(47+layer*21+13*side)
  const palette=lit?['#29140b','#473318','#987037','#c29245','#725729']:['#544731','#735639','#686648','#755632','#968453']
  const tips=lit?'#ffdc94':'#675433'
  const edge=lit?'#ffbd57':'#896332'
  c.lineCap='round'
  if(!layer){
    const shade=c.createRadialGradient(18,204,0,18,204,120)
    shade.addColorStop(0,lit?'#120703ec':'#4430188c')
    shade.addColorStop(1,'transparent')
    c.save();c.translate(0,204);c.scale(1,.12);c.translate(0,-204)
    c.fillStyle=shade;c.fillRect(0,80,150,240);c.restore()
  }
  for(let i=0;i<28;i++){
    const x=-6+rand()*67,y=202+rand()*7
    const reach=(rand()-.30)*113
    const length=(38+rand()*128)*(1-x/140)*(layer===0?1.05:layer===1?.85:.53)
    const bx=x+reach*.30,by=y-length*1.12
    const tx=x+reach,ty=y-length+Math.abs(reach)*(.4+rand()*.65)
    const width=.72+rand()*2.45
    const color=c.createLinearGradient(x,y,bx,by)
    color.addColorStop(0,lit?'#130b06':'#3a3524')
    color.addColorStop(.69,palette[i%5])
    color.addColorStop(1,i%3?palette[(i+1)%5]:edge)
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(bx-width,by,tx,ty)
    c.quadraticCurveTo(bx+width,by+.6,x+width*.44,y);c.fillStyle=color;c.fill()
    if(i%4===0){
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(bx+width,by,tx,ty)
      c.strokeStyle=edge;c.lineWidth=.4;c.stroke()
    }
  }
  if(layer===2)return
  for(let i=0;i<(layer?2:3);i++){
    const x=3+rand()*38,y=206,dx=33+rand()*60
    const high=139+rand()*30-28*layer-18*i
    const headX=Math.min(109,x+dx),headY=y-high
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+5,y-high*.77,headX,headY)
    c.lineWidth=1.18;c.strokeStyle=lit?'#a16526':'#635336';c.stroke()
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+6,y-high*.77,headX,headY)
    c.lineWidth=.39;c.strokeStyle=tips;c.stroke()
    c.save();c.translate(headX,headY);c.rotate(-.68+rand()*.30)
    for(let h=0;h<44;h++){
      const p=h/44,at=p*35,delta=sin(p*2.8)
      const hairs=(h%2?1:-1)*(2+rand()*8)*delta
      const l=8+rand()*9-4*p
      c.beginPath();c.moveTo(at,-at*p*.09)
      c.quadraticCurveTo(at+l*.3,-at*p*.09+hairs*.71,at+l,hairs-at*p*.095)
      c.lineWidth=.28+rand()*.67;c.strokeStyle=h%4===0?edge:tips;c.stroke()
    }
    c.restore()
  }
}

// Small enamel-red maple leaves on the threshold, soft sakura on paper.
const maple='<svg viewBox="0 0 40 40"><path d="M19 29Q19 34 14 39" fill="none" stroke="#8a421b" stroke-width="1.1"/><path fill="currentColor" d="M19 30 6 30 9 27 0 19 11 21 9 16 14 18 8 4 15 10 16 8 20 16 24 0 27 11 29 10 26 18 37 10 35 17 39 16 28 23 39 26 29 29 31 32Z"/><path d="M20 29 24 3M20 28 10 8M20 27 34 14M20 26 5 21M20 27 34 27" stroke="#ffc76f" stroke-width=".9" opacity=".64" fill="none"/></svg>'
const sakura='<svg viewBox="0 0 31 34"><path fill="#c15152" d="M15 34Q-8 23 6 0L15 6 22 1Q39 18 15 34Z"/><path d="M15 33Q4 20 7 3L15 7Q22 20 15 33" fill="#fda1a4"/></svg>'
let stage,kind='',tracks=[],timer,fade,held=false
function part(name,tag='span'){
  const el=document.createElement(tag)
  el.className=name
  stage.appendChild(el)
  return el
}
function play(el,frames,duration=period,delay=0){
  const animation=el.animate(frames,{duration:duration*1000,delay:-delay*1000,iterations:Infinity,easing:'linear'})
  tracks.push(animation)
}
function flame(t,side){
  const phase=t*turn/period
  return clamp(.68+.105*sin(phase*13)+.09*cos(phase*37+side)+.05*sin(phase*48)-.215*wind(t),.28,.98)
}
function lantern(place,side,lag){
  const light=part('sconce '+place)
  const flicker=[]
  for(let i=0;i<=252;i++){
    const t=period*i/252-lag,power=flame(t,side)
    flicker.push({opacity:round(power),
      transform:'translate3d('+round(1.15*wind(t))+'%,-50%,0) scale('+round(.85+.29*power)+')'})
  }
  play(light,flicker)
  // The little illuminated fibres are confined to the edges of the posts.
  for(let i=0;i<5;i++){
    const dust=part('fire-dust')
    const duration=i%2?period:period/2,offset=1.61*i+lag*3
    const frames=[]
    for(let j=0;j<=42;j++){
      const p=j/42,t=p*duration-offset-lag
      const x=3+i*(small?1.7:2.7)+1.6*sin(turn*p+i)+side*2.8*wind(t)
      const y=88-p*(62-2*i)
      frames.push({opacity:round(sin(p*Math.PI)*(.64+.28*sin(turn*p*3+i))),
        transform:'translate3d('+round(side===1?x:100-x)+'vw,'+round(y)+vh+',0)'})
    }
    play(dust,frames,duration,offset)
  }
}
// Lantern occlusion on the right leaf. Render only the penumbra, once,
// on three small transparent plates. The collar follows the lean, and the
// loose hair continues forward for a moment when the head draws back.
function watcher(){
  if(!window.Path2D)return
  const door=part('gate-watch')
  door.style.cssText='inset:var(--top) var(--jamb) var(--base) auto;overflow:hidden;width:'+
    (tall?'min(32vw,31vh)':'min(21vw,35vh)')
  const beats=[
    // seconds, distance behind the jamb, pitch, light intercepted
    [0,89,  5,0],[.38,89,5,0],[.65,53,3,.26],[1.07,16,-1,.58],
    [1.35,7,-3,.65],[1.64,5,-5,.64],[1.89,3,-9,.7],
    [2.04,7,-8,.65],[2.26,65,3,.32],[2.51,97,6,0],
    // A second, much shorter interruption if the visitor lingers.
    [9.1,96,4,0],[9.36,41,1,.35],[9.6,27,-5,.45],[9.81,90,7,0],[23,89,5,0]
  ]
  const source=document.createElement('canvas')
  source.width=520;source.height=360
  const ink=source.getContext('2d')
  if(!ink)return
  function plate(path,blur,lag,pivot,opacity){
    const el=document.createElement('canvas')
    el.width=220;el.height=360
    const c=el.getContext('2d')
    if(!c)return
    el.style.cssText='position:absolute;width:100%;height:auto;right:0;opacity:0;top:'+
      (tall?'13%':'-.7%')+';transform-origin:'+pivot
    // Project on a separate plate so the fade mask has no shadow of
    // its own. Keep the penumbra inside the buffer on every engine.
    ink.clearRect(0,0,520,360)
    ink.shadowOffsetX=300;ink.shadowBlur=blur;ink.shadowColor='#060304'
    ink.fill(new Path2D(path))
    c.drawImage(source,300,0,220,360,0,0,220,360)
    c.globalCompositeOperation='destination-in'
    const falloff=c.createLinearGradient(0,114,0,350)
    falloff.addColorStop(0,'black');falloff.addColorStop(.46,'#000d');falloff.addColorStop(1,'transparent')
    c.fillStyle=falloff;c.fillRect(0,0,220,360)
    door.appendChild(el)
    play(el,beats.map(([time,x,angle,dark])=>({
      offset:time/23,opacity:dark*opacity,
      transform:'translate3d('+x+'%,'+round((x-9)*.039)+'%,0) rotate('+angle+'deg)'
    })),23,-lag)
  }
  // Neck, kimono collar and the slope of the far shoulder.
  plate('M99 119Q126 165 107 184L87 188L83 202C64 214 53 216 43 242Q34 287 10 357H253V141Z',17,.078,'78% 83%',.87)
  // Inclined brow, bridge, upper lip and chin against the wood.
  plate('M50 93C44 61 66 30 99 26C126 19 165 32 177 66C198 104 171 149 222 211L244 282Q172 240 129 194L109 165Q100 148 93 151C82 153 70 162 65 155L60 145Q51 144 55 138Q45 137 50 131L50 125C36 126 31 123 38 116L52 99Q47 96 50 93Z',4.4,0,'77% 62%',1)
  // Discontinuous locks, with softer ends where they fall away from the door.
  plate('M92 34C23 58 45 160 20 196C51 159 26 62 92 34M77 56Q35 95 74 169Q44 96 87 66ZM81 65C82 124 122 165 61 244C108 199 104 171 108 145Q123 200 69 276Q126 210 132 129L120 61Z',3.1,.122,'47% 20%',.81)
  // The same interruption reaches the rim of the lantern first.
  const veil=part('lamp-veil')
  veil.style.cssText='right:var(--lamp-x);top:var(--lamp-y);width:var(--aura);aspect-ratio:1/1.4;transform:translate(50%,-50%);background:radial-gradient(closest-side,#140708 15%,#160706b0 47%,transparent 100%)'
  play(veil,beats.map(([time,x,angle,dark])=>({offset:time/23,opacity:dark*.78})),23,.12)
}
function verge(lit,side){
  const place=side===1?'west':'east',lag=side===1?0:1.48
  if(lit)lantern(place,side,lag)
  if(lit||side===-1||!gate){
    const shadow=part('bough '+place)
    const tree=spring(lag+.12,32,4.8)
    play(shadow,tree.map((f,i)=>{
      const t=period*i/(tree.length-1)-lag
      const light=lit?.17+.46*flame(t,side):.085+.036*wind(t)
      return {opacity:round(light),
        transform:'rotate('+round((.26-f)*6.3)+'deg) skewX('+round((.26-f)*4.2)+'deg)'}
    }))
  }
  for(let layer=0;layer<3;layer++){
    const grass=part('bank '+place,'canvas')
    reeds(grass,lit,side,layer)
    const bend=spring(lag+layer*.11,26+layer*28,3.8+layer*1.65)
    play(grass,bend.map(f=>{
      const tilt=(f-.12)*(14-layer*2.4)
      return {transform:'skewX('+round(-tilt)+'deg) scaleY('+round(cos(tilt*.017453))+')'}
    }))
  }
}
function fall(lit,i){
  const leaf=part('fallen'),side=i%2===0?1:-1
  const rand=random(i*743+139)
  const size=(lit?11:8)+rand()*(lit?16:7)
  const spin=rand()>.5?1:-1
  const drift=lit?(small?2.7:5):1.5
  const start=lit?11+rand()*53:2+rand()*42
  const span=lit?(small?11:22):4
  const base=span*(.22+rand()*.52)
  const sill=lit?(tall?97.6:95.4):101
  const strength=lit?.95:.4
  leaf.innerHTML=lit?maple:sakura
  leaf.style.cssText='width:'+size+'px;color:'+['#ea6021','#ac2e0d','#d64f15','#f89b38'][i%4]
  const frames=[],wings=[]
  const duration=lit?period:period*2,offset=duration*(i+.13)/(lit?8:5)
  let x=base,v=0
  for(let k=0;k<=112;k++){
    const p=k/112,airtime=Math.min(1,p/.78),t=p*duration-offset
    const flight=airtime*turn,turns=flight*(2+i*.19)
    const gust=wind(t-(side===1?0:1.48))
    // Air drag slows lateral velocity on contact. The last part of each
    // trajectory skitters on stone and comes to rest before fading away.
    v+=.17*((gust-.13)*side*drift-v)
    x+=v*.075*(1-.91*airtime**4)
    // Keep the trajectory smooth at the gutter without clipping a leaf
    // or pinning it to a straight line during a strong gust.
    const curve=x+drift*sin(turns)*(1-airtime**7)
    const lateral=span*(.5+.45*Math.tanh((curve/span-.5)*2.45))
    const bounce=p>.78?-.78*Math.abs(sin((p-.78)*54))*Math.exp((.78-p)*24):0
    const drop=start+(sill-start)*airtime**1.12+sin(turns*2)*(1-airtime)+bounce
    const alpha=clamp(Math.min(p*14,(1-p)*11),0,1)*strength
    const a=round(airtime*spin*(355+73*i)+sin(turns)*40)
    const settle=clamp((p-.744)/.036,0,1)
    const fold=round(1-.82*(1-settle)*(1-Math.abs(cos(turns+gust*.33))))
    frames.push({opacity:round(alpha),transform:'translate3d('+round(side===1?lateral:100-lateral)+'vw,'+round(drop)+vh+',0) translate(-50%,-50%)'})
    wings.push({transform:'scaleY('+round(1-.62*settle)+') rotate('+a+'deg) scaleX('+fold+')'})
  }
  play(leaf,frames,duration,offset)
  play(leaf.firstChild,wings,duration,offset)
  if(lit){
    // A contact shadow appears only as the leaf approaches the stone.
    const shade=document.createElement('span')
    shade.className='contact-shade'
    leaf.prepend(shade)
    play(shade,[
      {offset:0,opacity:0,transform:'translateY(190%) scale(1.4)'},
      {offset:.738,opacity:0,transform:'translateY(190%) scale(1.4)'},
      {offset:.78,opacity:.92,transform:'translateY(10%) scale(.86)'},
      {offset:.8,opacity:.68,transform:'translateY(30%) scale(.94)'},
      {offset:.837,opacity:.92,transform:'translateY(10%) scale(.86)'},
      {offset:1,opacity:.92,transform:'translateY(10%) scale(.86)'}
    ],duration,offset)
  }
}
function remove(){
  clearTimeout(fade);fade=null
  for(const a of tracks)a.cancel()
  tracks=[]
  stage?.remove()
  stage=null
  kind=''
  held=false
}
function mount(next){
  const lit=next==='gate'
  kind=next
  stage=document.createElement('div')
  stage.className='air'
  stage.setAttribute('aria-hidden','true')
  ;(lit?yard:body).appendChild(stage)
  if(lit)watcher()
  verge(lit,1);verge(lit,-1)
  const n=lit?8:5
  for(let i=0;i<n;i++)fall(lit,i)
}
function rest(pause){
  if(held===pause)return
  held=pause
  for(const a of tracks)pause?a.pause():a.play()
}
let saved
try{saved=localStorage.getItem('fjpm.still')}catch{}
function sync(){
  const standalone=!gate&&!document.getElementById('all-publications')
  const quiet=forced.matches||root.classList.contains('still')||
    (standalone&&(saved==='1'||(saved!=='0'&&reduced.matches)))
  const waiting=yard&&gate.open&&!gate.matches('.aiming,.breaking,.repeating')
  const next=quiet?'':waiting?'gate':root.classList.contains('opening')?'':'paper'
  // Let the courtyard light recede into the bow shot before releasing the
  // layers. Do not run them behind the film, the calligraphy or the hero.
  if(!quiet&&kind==='gate'&&gate.open&&gate.classList.contains('aiming')){
    if(!fade){
      rest(true)
      fade=setTimeout(remove,310)
    }
    return
  }
  if(kind!==next){
    if(stage)remove()
    if(next&&!document.hidden)mount(next)
  }
  if(!stage)return
  const pocket=kind==='paper'&&root.matches('.garden-immersive,.garden-in-view,.ya-night')
  rest(document.hidden||pocket||!!document.querySelector('dialog[open]:not(#entry-seal)')||
    body.classList.contains('kabuto-flying')||root.classList.contains('inking'))
}
const changes=new MutationObserver(sync)
changes.observe(root,{attributes:true,attributeFilter:['class']})
changes.observe(body,{attributes:true,attributeFilter:['class']})
for(const dialog of document.querySelectorAll('dialog')){
  changes.observe(dialog,{attributes:true,attributeFilter:dialog===gate?['class','open']:['open']})
}
for(const q of [reduced,forced])q.addEventListener?.('change',sync)
document.addEventListener('visibilitychange',sync)
window.addEventListener('pagehide',remove)
window.addEventListener('pageshow',sync)
window.addEventListener('resize',()=>{
  clearTimeout(timer)
  timer=setTimeout(()=>{
    const portrait=innerWidth<=innerHeight,narrow=innerWidth<=500
    const refresh=stage&&(portrait!==tall||narrow!==small)
    tall=portrait;small=narrow
    if(refresh){remove();sync()}
  },180)
},{passive:true})
let tall=innerWidth<=innerHeight,small=innerWidth<=500
sync()
})()
