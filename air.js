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
const maple='<svg viewBox="0 0 40 40"><path d="M19 29Q19 34 14 39" fill="none" stroke="#8a421b" stroke-width="1.1"/><path fill="currentColor" d="M18 29 6 32 9 28 5 27 11 25 0 15 8 18 8 16 14 21 7 3 13 10 13 7 18 18 22 0 24 10 26 8 24 19 36 7 32 16 35 15 28 23 40 20 34 25 37 26 27 28 32 33Z"/><path fill="#611701" opacity=".48" d="M18 29 22 0 17 21 8 8 16 24 3 17 13 26 8 30Z"/><path fill="#ffcd59" opacity=".41" d="M18 29 24 17 22 25 35 10 26 24 37 21 24 28Z"/><path d="M20 29 24 3M20 28 10 8M20 27 34 14M20 26 5 21M20 27 34 27" stroke="#ffc76f" stroke-width=".9" opacity=".64" fill="none"/></svg>'
const sakura='<svg viewBox="0 0 31 34"><path fill="#c15152" d="M15 34Q-8 23 6 0L15 6 22 1Q39 18 15 34Z"/><path d="M15 33Q4 20 7 3L15 7Q22 20 15 33" fill="#fda1a4"/></svg>'
let leave,stage,kind='',tracks=[],timer,fade,held=false
function part(name,tag='span'){
  const el=document.createElement(tag)
  el.className=name
  stage.appendChild(el)
  return el
}
function play(el,frames,duration=period,delay=0){
  const animation=el.animate(frames,{duration:duration*1000,delay:-delay*1000,iterations:Infinity,easing:'linear'})
  tracks.push(animation)
  return animation
}
function flame(t,side){
  const phase=t*turn/period
  return clamp(.68+.105*sin(phase*13)+.09*cos(phase*37+side)+.05*sin(phase*48)-.215*wind(t),.28,.98)
}
// Use the same palace texture as the CSS gate. A narrow patch of unlit
// timber sits behind each fixture. The chain, roof, panes and finial
// pivot together around the actual suspension point at the eaves.
function fittings(){
  if(!window.Path2D)return
  const owner=stage,portrait=tall
  const texture=new Image()
  const w=portrait?780:1586,h=portrait?1386:992
  const top=portrait?69:0,base=portrait?366:426
  const edge=portrait?86:169,extra=portrait?42:23
  const outline=portrait
    ?'M24 69H31V173Q41 180 34 193L42 202L39 214L54 224L56 232L80 242L75 249L64 255L63 319L70 326V338L58 331L44 344L32 346L27 364L22 345L10 340L-3 333H-41V226H0L14 213Q9 197 21 192Q12 181 24 173Z'
    :'M69 0H81L82 167Q97 178 87 194L96 201L93 217L118 230L124 228L150 250L163 249L160 260L133 274L132 362L142 365L144 391L132 384L121 380L109 398L94 396L82 405L76 424L70 405L55 396L39 399L25 383L11 389L13 365L21 361V274L-21 257L-19 247L40 225L55 221L60 213L57 199L65 193Q57 177 69 166Z'
  const mask=new Path2D(outline)
  const rods=[]
  for(const side of [1,-1]){
    const east=side<0,bay=part('gate-hanger')
    bay.style.cssText='top:0;'+(east?'right:0;transform:scaleX(-1)':'left:0')+
      ';height:'+100*base/h+'%;width:'+100*edge/w+'%;visibility:hidden'
    const pin=portrait?27:east?72:76
    const pad=portrait?0:east?-4:0
    function layer(){
      const canvas=document.createElement('canvas')
      canvas.width=edge+extra;canvas.height=base
      canvas.style.cssText='position:absolute;top:0;left:'+(-100*extra/edge)+'%;width:'+
        (100*canvas.width/edge)+'%;height:100%;transform-origin:'+(100*(extra+pin)/canvas.width)+'% '+100*top/base+'%'
      bay.appendChild(canvas)
      const c=canvas.getContext('2d')
      c?.translate(extra,0)
      return c
    }
    const backing=layer(),lamp=layer()
    if(!backing||!lamp)return
    rods.push({bay,pin,pad,side,backing,lamp})
  }
  texture.onload=()=>{
    if(stage!==owner||fade||texture.naturalWidth!==w)return
    for(const {bay,pin,pad,side,backing,lamp} of rods){
      // Continue the grain under the narrow edges exposed by a swing.
      // Mirror only the outside of the lamp that is beyond the viewport.
      backing.save()
      backing.translate(pad,0)
      backing.strokeStyle='#1a0b04';backing.lineWidth=4
      backing.stroke(mask)
      backing.clip(mask)
      backing.translate(-pad,0)
      if(side<0){backing.translate(w,0);backing.scale(-1,1)}
      const sx=side>0?0:w-edge
      backing.drawImage(texture,sx,base,edge,portrait?78:29,sx,top,edge,base-top)
      backing.fillStyle='#14070588'
      backing.fillRect(sx,top,edge,base-top)
      backing.restore()
      lamp.save()
      lamp.translate(pad,0);lamp.clip(mask);lamp.translate(-pad,0)
      if(side<0){lamp.translate(w,0);lamp.scale(-1,1)}
      lamp.drawImage(texture,sx,0,edge,base,sx,0,edge,base)
      lamp.restore()
      lamp.save()
      lamp.beginPath();lamp.rect(-extra,top,extra,base-top);lamp.clip()
      lamp.translate(pin*2,0);lamp.scale(-1,1)
      lamp.drawImage(lamp.canvas,2*pin,0,extra,base,2*pin-extra,0,extra,base)
      lamp.restore()
      bay.style.visibility='visible'
    }
  }
  texture.src=portrait?'art/palace-tall.webp':'art/palace.webp'
  return rods
}
// Fixed-step damped pendulum in radians. Resolve three gust cycles first
// so the repeating track starts under load with no kick at the seam.
function swing(side,lag){
  const trace=[]
  const g=side>0?18.7:16.9,dt=1/90
  let theta=0,speed=0
  for(let i=-3*period*90;i<period*90;i++){
    const t=i*dt-lag
    const gust=wind(t)-.17
    const torque=gust*Math.abs(gust)*1.31+.071*sin(t*turn*6/period+side)
    speed+=(torque-g*sin(theta)-1.3*speed)*dt
    theta+=speed*dt
    if(i>=0&&i%5===0)trace.push(theta)
  }
  trace.push(trace[0])
  return trace
}
function lantern(place,side,lag,rod){
  const light=part('sconce '+place)
  const angles=swing(side,lag)
  const arm=tall?209/1386:300/992
  if(rod)play(rod.lamp.canvas,angles.map(a=>({
    transform:'rotate('+round(-side*a*180/Math.PI)+'deg)'
  })))
  const flicker=[]
  for(let i=0;i<=252;i++){
    const t=period*i/252-lag,power=flame(t,side)
    flicker.push({opacity:round(power),
      transform:'translate3d('+round(100*arm*sin(angles[i]))+vh+',-50%,0) scale('+round(.85+.29*power)+')'})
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
    (tall?'min(33vw,32vh)':'min(23vw,36vh)')
  const cast=document.createElement('span')
  cast.style.cssText='position:absolute;inset:0'
  door.appendChild(cast)
  const beats=[
    // seconds, distance behind the jamb, pitch, light intercepted
    [0,89,5,0],[.27,89,5,0],[.64,49,3,.41],[1.09,9,-1,.72],
    [1.38,3,-3,.78],[1.91,1,-5,.76],[2.46,-2,-9,.81],
    [2.71,1,-8,.75],[2.93,61,3,.32],[3.14,97,6,0],
    // A second, much shorter interruption if the visitor lingers.
    [8.88,96,4,0],[9.29,31,1,.56],[9.8,17,-5,.68],[10.21,11,-7,.61],[10.55,90,7,0],[23,89,5,0]
  ]
  let faceTrack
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
    cast.appendChild(el)
    const track=play(el,beats.map(([time,x,angle,dark])=>({
      offset:time/23,opacity:dark*opacity,
      transform:'translate3d('+x+'%,'+round((x-9)*.039)+'%,0) rotate('+angle+'deg)'
    })),23,-lag)
    if(!lag)faceTrack=track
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
  encounter(door,cast,veil,faceTrack)
}

// Two glimpses on the opposite leaf. The image is a static reflection.
// Return light from the brass briefly picks it out in the timber.
function encounter(door,cast,veil,faceTrack){
  const face=cast.children[1]
  if(!face)return
  const west=part('gate-reflection')
  west.style.cssText='left:'+(tall?'calc(var(--jamb) - 5%)':'var(--jamb)')+';top:'+(tall?'20.8%':'var(--top)')+
    ';width:'+(tall?'min(33vw,31vh)':'min(20vw,30vh)')+
    ';aspect-ratio:2/3;opacity:0;background:url(art/lamplight.webp) center/cover;'+
    'mask-image:radial-gradient(ellipse closest-side,#000 19%,#000d 52%,transparent);'+
    '-webkit-mask-image:radial-gradient(ellipse closest-side,#000 19%,#000d 52%,transparent)'
  const flicker=[[0,0],[3.9,0],[4.46,.28],[4.6,.23],[4.81,.49],[5.1,.41],[5.44,.04],[5.76,0],
    [14,0],[14.53,.18],[14.71,.31],[14.97,0],[23,0]]
  const imageTrack=play(west,flicker.map(([t,opacity])=>({offset:t/23,opacity})),23)
  let pending,point
  // Move the cast shadow inside its fixed jamb. Recoil starts with a
  // hesitation, then the light slips back over the vacated wood.
  function retreat(right,until){
    const duration=Math.max(1450,until+260)
    const subject=right?cast:west
    door.classList.add('startled')
    gate.dataset.encounter=right?'east':'west'
    const steps=right?[
      {offset:0,transform:'translateX(0)',opacity:1},
      {offset:54/duration,transform:'translateX(-1.5%)',opacity:1,easing:'cubic-bezier(.35,.01,.32,1)'},
      {offset:281/duration,transform:'translate3d(91%,-2%,0)',opacity:0},
      {offset:1,transform:'translateX(98%)',opacity:0}
    ]:[{opacity:Number(getComputedStyle(west).opacity),offset:0},{opacity:0,offset:125/duration},{opacity:0,offset:1}]
    const motion=subject.animate(steps,{duration})
    const local=[motion]
    if(right){
      local.push(veil.animate([{opacity:Number(getComputedStyle(veil).opacity),offset:0},
        {opacity:0,offset:198/duration},{opacity:0,offset:1}],{duration}))
      // If caught, a much fainter echo appears across the entrance.
      local.push(west.animate([{opacity:0,offset:0},{opacity:0,offset:.45},{opacity:.32,offset:.76},{opacity:0}],{duration:1120}))
    }
    for(const a of local)tracks.push(a)
    motion.onfinish=()=>{
      door.classList.remove('startled')
      tracks=tracks.filter(a=>!local.includes(a))
    }
  }
  function approach(){
    pending=0
    if(held||!gate.open||door.classList.contains('startled')||!faceTrack)return
    const {clientX:x,clientY:y,pointerType}=point
    const phase=(faceTrack.currentTime||0)%23000
    const east=(phase>505&&phase<2880)||(phase>9000&&phase<10430)
    const reflection=(imageTrack.currentTime||0)%23000
    if(!east&&!(reflection>4100&&reflection<5590||reflection>14100&&reflection<14990))return
    const b=(east?face:west).getBoundingClientRect()
    const pad=pointerType==='touch'?32:21
    const dx=(x-b.left-b.width*.51)/(b.width*.43+pad)
    const dy=(y-b.top-b.height*(east?.33:.43))/(b.height*.33+pad)
    if(dx*dx+dy*dy>1)return
    const end=east?(phase<3000?3140:10600):(reflection<6000?5760:15000)
    retreat(east,end-(east?phase:reflection))
  }
  function notice(e){
    if(e.isPrimary===false||e.type==='pointermove'&&e.pointerType==='touch'||
       e.target.closest('a,button,.seal-print'))return
    point=e
    if(!pending)pending=requestAnimationFrame(approach)
  }
  for(const type of ['pointermove','pointerdown'])gate.addEventListener(type,notice,{passive:true,capture:true})
  leave=()=>{
    cancelAnimationFrame(pending)
    for(const type of ['pointermove','pointerdown'])gate.removeEventListener(type,notice,true)
  }
}

function verge(lit,side,rod){
  const place=side===1?'west':'east',lag=side===1?0:1.48
  if(lit)lantern(place,side,lag,rod)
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
// Lift oscillates with the broadside area of the blade. A crosswind
// lengthens the glide, then the tip rolls over and the leaf drops faster.
// Precompute the whole fall, including impact and a last small skid.
function descend(leaf,i,side,rand){
  const span=small?19:24,base=.22+rand()*.47
  const duration=i%3?period:period*2
  const offset=duration*((i+.37)/9)
  const floor=(tall?97.4:95.2)+rand()*2.2
  const spin=rand()<.5?-1:1,phase=rand()*turn
  const start=4+rand()*30
  let x=0,speed=0,drop=0
  const positions=[],wings=[],samples=[]
  for(let n=0;n<=140;n++){
    const p=n/140,t=p*duration-offset
    const gust=wind(t-(side<0?1.48:0))
    const swing=phase+p*turn*(3.08+i*.23)+.47*sin(p*17+i)
    const pitch=.22+sin(swing)*1.04+sin(2.3*swing)*.41+.22*gust
    const roll=spin*(p*turn*(1.33+.2*i)+.95*sin(swing))+.42*gust
    const lift=cos(pitch)**2
    const force=side*gust*.72+.58*sin(2*pitch)+.36*sin(swing*.57)
    speed+=.17*(force-speed)
    x+=speed*.042
    drop+=.38+1.37*(1-lift)-.51*gust+.12*sin(roll)
    samples.push({x,drop,pitch,roll})
  }
  const land=samples[140]
  for(let n=0;n<=170;n++){
    const j=Math.min(n,140),{x,drop,pitch,roll}=samples[j]
    const p=n/170,b=Math.max(0,n-140)
    const settle=clamp(b/8,0,1)
    const bounce=Math.abs(sin(b*.78))*Math.exp(-b*.31)
    const drift=span*(base+.35*Math.tanh((x+.13*(1-Math.exp(-b*.24)))*1.4))
    const y=start+(floor-start)*drop/land.drop-bounce*1.28
    const depth=.72+.28*j/140
    const tilt=pitch*(1-settle)+settle*1.16
    const a=round(roll*180/Math.PI+spin*(settle*31-bounce*19))
    positions.push({opacity:round(clamp(Math.min(p*27,(1-p)*13),0,1)),
      transform:'translate3d('+round(side===1?drift:100-drift)+'vw,'+round(y)+vh+',0) translate(-50%,-50%)'})
    wings.push({opacity:round(.69+.31*cos(pitch-.24)**2),
      transform:'scaleY('+round(cos(tilt))+') rotate('+a+'deg) scale('+round(depth)+')'})
  }
  play(leaf,positions,duration,offset)
  play(leaf.firstChild,wings,duration,offset)
  const shade=document.createElement('span')
  shade.className='contact-shade'
  leaf.prepend(shade)
  play(shade,[
    {opacity:0,offset:0,transform:'translateY(240%) scale(1.6)'},
    {opacity:0,offset:.774,transform:'translateY(240%) scale(1.6)'},
    {opacity:.85,offset:140/170,transform:'translateY(22%) scale(.95)'},
    {opacity:.34,offset:142/170,transform:'translateY(57%) scale(1.1)'},
    {opacity:.86,offset:149/170,transform:'translateY(15%) scale(.96)'},
    {opacity:.86,offset:1,transform:'translateY(15%) scale(.96)'}
  ],duration,offset)
}
function fall(lit,i){
  const leaf=part('fallen'),side=i%2===0?1:-1
  const rand=random(i*743+139)
  const size=(lit?11:8)+rand()*(lit?16:7)
  if(lit){
    leaf.innerHTML=maple
    leaf.style.cssText='width:'+size+'px;color:'+['#e86418','#ad3414','#d53f0c','#d69b36'][i%4]
    if(window.Path2D){
      const plane=document.createElement('canvas')
      plane.width=plane.height=64
      const c=plane.getContext('2d')
      if(c){
        c.scale(1.6,1.6)
        for(const line of leaf.querySelectorAll('path')){
          const d=new Path2D(line.getAttribute('d'))
          c.globalAlpha=Number(line.getAttribute('opacity')||1)
          const stroke=line.getAttribute('stroke')
          if(stroke){c.strokeStyle=stroke;c.lineWidth=Number(line.getAttribute('stroke-width'));c.stroke(d)}
          else{c.fillStyle=line.getAttribute('fill')==='currentColor'?leaf.style.color:line.getAttribute('fill');c.fill(d)}
        }
        plane.style.cssText='display:block;width:100%;height:auto'
        leaf.replaceChildren(plane)
      }
    }
    return descend(leaf,i,side,rand)
  }
  const spin=rand()>.5?1:-1
  const drift=1.5
  const start=2+rand()*42
  const span=4
  const base=span*(.22+rand()*.52)
  const sill=101
  const strength=.4
  leaf.innerHTML=sakura
  leaf.style.cssText='width:'+size+'px;color:'+['#ea6021','#ac2e0d','#d64f15','#f89b38'][i%4]
  const frames=[],wings=[]
  const duration=period*2,offset=duration*(i+.13)/5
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
}
// Do not assume WebKit or high pixel density means a slow renderer.
// Use the compositor by default. Only request the optional painting
// module if the waiting scene actually misses several display frames.
const paintFile=document.currentScript?.dataset.courtyard
let restore,check
function measureGate(){
  if(!paintFile||!window.DOMMatrixReadOnly||!window.Path2D)return
  const owner=stage
  let last,samples=0,slow=0
  const valid=()=>stage===owner&&!held&&!fade&&gate.open&&!gate.classList.contains('aiming')
  function sample(t){
    if(!valid())return
    if(last&&++samples>2&&t-last>31)slow++
    last=t
    if(slow>=4){
      import(paintFile).then(m=>m.composite(gate,owner,valid)).then(close=>{
        if(close&&valid())restore=close
        else close?.()
      }).catch(()=>{}) // The live layers are the complete fallback.
    }else if(samples<21)check=requestAnimationFrame(sample)
  }
  check=requestAnimationFrame(sample)
}
function releaseGate(){
  cancelAnimationFrame(check)
  restore?.();restore=null
}
function remove(){
  if(kind==='gate')releaseGate()
  leave?.();leave=null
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
  const rods=lit?fittings():null
  if(lit){watcher();measureGate()}
  verge(lit,1,rods?.[0]);verge(lit,-1,rods?.[1])
  const n=lit?8:5
  for(let i=0;i<n;i++)fall(lit,i)
}
function rest(pause){
  if(held===pause)return
  held=pause
  if(kind==='gate'){
    if(pause)releaseGate()
    else measureGate()
  }
  for(const a of tracks)if(a.playState!=='finished')pause?a.pause():a.play()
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
    const refresh=stage&&(portrait!==tall||narrow!==small||restore)
    tall=portrait;small=narrow
    if(refresh){remove();sync()}
  },180)
},{passive:true})
let tall=innerWidth<=innerHeight,small=innerWidth<=500
sync()
})()
