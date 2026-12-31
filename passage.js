// The perch, letter and cover use different crops. Resolve their coordinates
// in CSS pixels. Only the moving bird and its wake use a temporary canvas.
(()=>{
'use strict'
const $=q=>document.querySelector(q)
const page=document.documentElement,letter=$('#letter'),roost=$('.roost')
const end=$('.site-end'),hero=$('.hayabusa'),skip=$('#skip-flight')
const quiet=()=>page.classList.contains('still')||page.classList.contains('opening')||document.hidden
const clamp=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,t)=>a+(b-a)*t
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
const tau=2*Math.PI
const sky=document.createElement('canvas')
sky.className='passage'
sky.setAttribute('aria-hidden','true')
const ctx=sky.getContext('2d')
const silver=new Image(),gold=new Image(),pine=new Image()
let loading,ready=false,raf=0,limit=0,flash,unfold,home,shared
function warm(){
  // The letter remains usable even when decoded sprites are unavailable.
  if(!ctx||quiet()||loading||!window.Path2D||!silver.decode)return
  silver.src='art/wingbeat.webp'
  gold.src='art/gold-wingbeat.webp'
  pine.src='art/empty-pine.webp'
  pine.alt=''
  pine.className='empty-pine'
  end.prepend(pine)
  const portrait=$('#ascension')
  if(!portrait.hasAttribute('src'))portrait.src=portrait.dataset.src
  // WebKit and Firefox can abort decode() during lazy image selection or
  // when the portrait moves into the letter. Retry once after layout, and
  // accept a finished image if its decode promise was superseded.
  async function prepared(image){
    try{await image.decode()}
    catch{
      await new Promise(resolve=>requestAnimationFrame(resolve))
      if(image.complete&&image.naturalWidth)return
      await image.decode()
    }
  }
  loading=Promise.all([silver,gold,pine,roost,portrait].map(prepared))
    .then(()=>ready=true,()=>false)
}
function size(parent){
  parent.append(sky)
  // CSS pixels exclude the scrollbar. innerWidth does not. Canvas and
  // painted falcon must have the same origin and scale at the handoff.
  const {width:W,height:H}=sky.getBoundingClientRect()
  const d=Math.min(1.6,devicePixelRatio||1,Math.sqrt(1900000/(W*H)))
  sky.width=Math.round(W*d)
  sky.height=Math.round(H*d)
  ctx.setTransform(sky.width/W,0,0,sky.height/H,0,0)
  ctx.imageSmoothingQuality='high'
  return {W,H}
}
function clear(){
  if(shared){
    shared.layer.classList.remove('passage')
    shared=null
  }
  cancelAnimationFrame(raf)
  clearTimeout(limit)
  flash?.()
  flash=null
  if(sky.isConnected){
    sky.remove()
    sky.width=sky.height=1
  }
  wake.length=0
}
function cancel(){
  clear()
  home=unfold=null
  page.classList.remove('escorting')
  letter.classList.remove('soaring')
  end.classList.remove('vacant')
}
function openPaper(){
  if(!unfold)return
  const show=unfold
  unfold=null
  clearTimeout(limit)
  const focus=document.activeElement===skip
  letter.classList.remove('soaring')
  if(letter.open){
    show()
    if(focus)$('#roll-up').focus({preventScroll:true})
  }
}
function fastForward(){
  openPaper()
  // The tree stays empty while the painting is in the letter. Restoring
  // the perched bird here makes a second silhouette visible through dusk.
  clear()
  if(!letter.open)cancel()
}
skip.onclick=fastForward
// The starting crop follows the cover rule and the desktop/mobile focal point
// of the pine. The talons contact the bough at (1480,452) on the original.
function perch(){
  const box=roost.getBoundingClientRect()
  const unit=Math.max(box.width/2016,box.height/672)
  const focal=matchMedia('(max-width:740px)').matches?1:.75
  return {
    x:box.left+(box.width-2016*unit)*focal+1480*unit,
    y:box.top+box.height/2+116*unit,unit
  }
}
function crouch(base,t,alpha){
  // Pivot around the talons as the bird loads its legs, then spring free.
  const load=ease(0,155,t),push=ease(145,318,t)
  ctx.save()
  ctx.globalAlpha=alpha
  ctx.translate(base.x,base.y)
  ctx.scale(base.unit,base.unit)
  ctx.translate(-push*63,-push*79)
  ctx.rotate(-.15*load-.35*push)
  ctx.scale(1,1-.11*load+.15*push)
  ctx.translate(-1480,-452)
  ctx.clip(perched)
  ctx.drawImage(roost,0,0,2016,672)
  ctx.restore()
}
const perched=window.Path2D&&new Path2D(
  'M1331 161Q1318 143 1345 130C1354 109 1393 102 1415 110C1450 114 1468 153 1493 171Q1575 206 1650 310L1644 307L1686 353L1681 352L1833 491L1760 465L1805 507L1748 476L1800 541L1783 533L1789 543L1743 516L1734 521L1690 494L1673 503L1623 468L1624 476L1551 419L1553 439L1521 425L1534 448L1500 450Q1526 481 1502 496L1495 492L1504 481L1488 455Q1457 480 1472 502L1461 498L1458 480L1476 451L1435 460L1419 471L1423 454L1454 441L1459 418L1454 422L1430 349Q1393 318 1366 239Q1361 215 1370 193L1350 156L1332 153Z')
// Catmull–Rom path through time, viewport x/y, wingspan and roll.
// The heave lags the downstroke and disappears as the wings lock for a glide.
function pose(keys,t){
  let i=0
  while(i<keys.length-2&&keys[i+1][0]<t)i++
  const a=keys[Math.max(i-1,0)],b=keys[i],c=keys[i+1],d=keys[Math.min(i+2,keys.length-1)]
  const u=clamp((t-b[0])/(c[0]-b[0]))
  return b.slice(1).map((v,k)=>{
    const j=k+1
    const left=(c[j]-a[j])*(c[0]-b[0])/(c[0]-a[0])
    const right=(d[j]-b[j])*(c[0]-b[0])/(d[0]-b[0])
    return mix(v,c[j],u*u*(3-2*u))+u*(1-u)*((1-u)*left-u*right)
  })
}
const wings=window.Path2D&&new Path2D('M-640 -560H660V-68L185 -54L28 -86L-54 -80L-138 -2L-410 16H-640Z')
const wake=[]
function trail(ctx,x,y,w,time,gild,opacity){
  // The ripples belong to each sample. Index-based offsets change every
  // time an older point is discarded, producing a shivering dotted line.
  const dy=Math.sin(time/63)*w*.015
  wake.push({x,y:y+dy,w,time})
  while(wake.length&&time-wake[0].time>380)wake.shift()
  ctx.save()
  ctx.lineCap='round'
  for(let i=1;i<wake.length;i++){
    const a=wake[i-1],b=wake[i],u=clamp(1-(time-b.time)/380)
    ctx.globalAlpha=opacity*u*.62
    ctx.strokeStyle=gild>.5?'#ffe199':'#dc4c1b'
    for(let j=-1;j<=1;j++){
      ctx.lineWidth=(j===0?2.8:1)*u
      ctx.beginPath()
      ctx.moveTo(a.x,a.y+j*a.w*.048)
      ctx.lineTo(b.x,b.y+j*b.w*.048)
      ctx.stroke()
    }
    if(Math.floor(a.time/42)!==Math.floor(b.time/42)){
      ctx.fillStyle='#ffdd7e'
      ctx.fillRect(a.x,a.y+Math.sin(a.time)*a.w*(1-u)*.24,2.4,2.4)
    }
  }
  ctx.restore()
}
const standalone=ctx
function fly([x,y,w,roll],cycles,gild,opacity,time,opening=false,ctx=standalone){
  const phase=cycles%1,frame=Math.round(phase*24)%24
  // Same UV coordinates in both wingbeat atlases. The wipe runs outwards
  // from the breast to the primaries without ever resetting the wing phase.
  const angle=roll*Math.PI/180
  const dy=w*.024*(Math.cos(phase*tau-.7)-Math.cos(-.7))
  if(!opening)trail(ctx,x+w*.19*Math.cos(angle),y+dy+w*(.19*Math.sin(angle)-.02),w,time,gild,opacity)
  ctx.save()
  ctx.translate(x,y+dy)
  ctx.rotate(angle)
  ctx.scale(w/850,w/850)
  ctx.globalAlpha=opacity
  const draw=img=>ctx.drawImage(img,(frame%6)*528,Math.floor(frame/6)*440,528,440,-625,-546,1200,1000)
  if(opening){
    // Wings behind the shoulder while the feet still grip the branch.
    // Keep the tucked head and feet until the leading edge is fully raised.
    ctx.clip(wings)
  }
  if(gild===0)draw(silver)
  else if(gild===1)draw(gold)
  else{
    // Complementary masks. A transparent gap between gold feathers
    // must show the sky rather than a second set of silver primaries.
    ctx.save()
    ctx.beginPath()
    ctx.rect(-625,-546,1200,1000)
    ctx.moveTo(700*gild,0)
    ctx.arc(0,0,700*gild,0,tau)
    ctx.clip('evenodd')
    draw(silver)
    ctx.restore()
    ctx.beginPath()
    ctx.arc(0,0,700*gild,0,tau)
    ctx.clip()
    draw(gold)
  }
  ctx.restore()
}
function takeOff({W,H}){
  const base=perch(),art=$('#ascension').getBoundingClientRect()
  const x=art.left+art.width*.74,y=art.top+art.height*.355
  const span=Math.min(568,W*.69,H*.59)
  // Keep the arc local to the actual perch. On a phone turned sideways
  // the top of the tree can already be above the centre of the window.
  const fromX=base.x-base.unit*182,fromY=base.y-base.unit*248
  const rise=Math.max(H*.24,Math.min(fromY-base.unit*114,H*.62))
  const bank=Math.max(span*.5,Math.min(fromX,x)-span*.24)
  const crown=Math.max(H*.245,Math.min(rise-.08*H,y-.04*H,H*.37))
  const path=[
    [115,base.x-base.unit*28,base.y-base.unit*194,base.unit*275,4],
    [208,base.x-base.unit*110,base.y-base.unit*215,base.unit*704,18],
    [269,fromX,fromY,base.unit*866,30],
    [550,mix(fromX,bank,.74),rise,span*.78,32],
    [1000,bank,crown+span*.085,span*.58,24],
    [1300,mix(bank,x,.16),crown,span*.68,36],
    [1700,mix(bank,x,.74),mix(crown,y,.35),span*.86,31],
    [2050,Math.min(x+span*.05,W-span*.46),y+span*.035,span*.93,13],
    [2400,x,y,Math.min(span*1.06,art.width*.48),8]
  ]
  let start=performance.now()
  let lit=false
  end.classList.add('vacant')
  function paint(now){
    if(!letter.open||quiet())return fastForward()
    const t=Math.max(0,now-start)
    if(t>=2610)return fastForward()
    ctx.clearRect(0,0,W,H)
    const form=ease(980,1550,t)
    const place=pose(path,t)
    // The paper can scroll independently once it has opened, especially
    // on phones in landscape. Keep the landing and its light on the page.
    const offset=unfold?0:letter.scrollTop*ease(1730,2240,t)
    place[1]-=offset
    // At release draw the spread wings once. The sampled body turns
    // behind them as the folded pose releases its talons.
    if(t>115&&t<254)fly(place,.83+.17*ease(115,254,t),0,ease(115,175,t),now,true)
    if(t>=254&&t<2390){
      if(t>=1070&&!lit){
        lit=true
        flash=window.fjpmGold?.($('#awakening'),place[0],place[1],.88)
      }
      // Two fast power strokes, a slower bank, then a flared approach.
      const beat=pose([[260,0],[1020,2],[1610,3],[2150,4],[2490,4.12]],t)[0]
      fly(place,beat,form,1-ease(2240,2375,t),now)
    }
    if(t<284)crouch(base,t,1-ease(245,284,t))
    // A brief spot of gold bridges the moving beak and the painted one.
    if(t>=2240){
      const light=ease(2240,2350,t)*(1-ease(2350,2610,t))
      const glow=ctx.createRadialGradient(x,y-offset,0,x,y-offset,span*.42)
      glow.addColorStop(0,'#fffde0')
      glow.addColorStop(.16,'#ffdb77c9')
      glow.addColorStop(.6,'#ffa4252e')
      glow.addColorStop(1,'#ed5f0f00')
      ctx.save()
      ctx.globalAlpha=light
      ctx.fillStyle=glow
      ctx.fillRect(x-span*.5,y-offset-span*.5,span,span)
      ctx.restore()
    }
    if(unfold&&t>=1730){
      // Start both halves from this painted frame even if a slow device
      // dropped frames while drawing the first burst.
      start=now-1730
      openPaper()
    }
    raf=requestAnimationFrame(paint)
  }
  paint(start)
}
function launch(reveal){
  end.classList.remove('awakened')
  warm()
  if(!loading||quiet())return reveal()
  unfold=reveal
  letter.classList.add('soaring')
  skip.focus({preventScroll:true})
  const start=()=>{
    if(unfold!==reveal||!letter.open)return
    if(!ready||quiet())return fastForward()
    clearTimeout(limit)
    takeOff(size(letter))
  }
  if(ready)start()
  else{
    // A slow or missing optional asset must never lock the reader out.
    limit=setTimeout(fastForward,900)
    loading.then(start)
  }
}


// Returning never drives the scroll. Native links, Home and touch share the
// same listener. A long read lets the bird glide off until the next ascent.
function arm(){
  // An unavailable takeoff layer must not strand an already loaded
  // golden bird on the perch. Only the wingbeat atlas is needed to return.
  if(!ctx||!gold.complete||!gold.naturalWidth||quiet())return
  home={previous:scrollY,origin:scrollY,first:true,active:false}
}
function land(){
  page.classList.add('crowned')
  end.classList.remove('awakened')
  cancel()
}
function pause(){
  // At the top, an interruption leaves no more upward scroll events to
  // resume the final approach. Resolve to its destination immediately.
  if(home&&scrollY<=6)return land()
  clear()
  page.classList.remove('escorting')
  if(home)home.active=false
}
// The arrow and escort share a surface. Manual scrolling still has its own
// small flight controller, including when the scroll has never been opened.
function accompany(layer,context,W,H,start,landing){
  if(!home&&end.classList.contains('awakened'))arm()
  if(!home||quiet()||letter.open)return
  if(home.active)pause()
  if(!home)return
  home.last=start
  const trip=home
  shared={layer,context,W,H,start,landing}
  layer.classList.add('passage')
  const draw=returnFlight(shared)
  return {
    draw(now,top){
      if(shared&&trip===home)draw(now,top)
    },
    release(){
      if(shared&&trip===home)pause()
    }
  }
}
function returnFlight(scene){
  const trip=home
  trip.active=true
  const {W,H}=scene||size(document.body)
  // Read the current crop. The page may have moved hundreds of pixels
  // between closing the letter and the first wheel, swipe or Home key.
  const r=$('#ascension').getBoundingClientRect()
  const width=Math.min(r.width,2*r.height)
  const launch=[r.right-width*.26,r.bottom-width*.32,width*.42,14]
  const start=scene?scene.start:performance.now()
  page.classList.add('escorting')
  end.classList.add('vacant')
  const first=trip.first
  trip.first=false
  const x=W-Math.min(W*.14,185),y=Math.min(H*.33,205)
  const span=Math.min(W*.46,H*.34,320)
  const side=Math.min(span*.53,126)
  const jump=!first||scrollY<H*.3||launch[1]>H+side||launch[1]<0
  const begin=jump?[W+side*.55,y+side*.5,side*1.18,11]:launch
  const route=[ [0,...begin],
    [500,jump?W-side*.38:mix(begin[0],x,.42)-.045*W,jump?y:mix(begin[1],y,.57),span*.74,22],
    [880,x,(W>740?y-20:y+17),span*.59,-3],
    [1320,x,y,side,7] ]
  const arrival=scene?.landing||980
  let approach,finalLeg,retreat=0,previous=start
  function escort(now,top){
    if(home!==trip)return
    if(quiet())return cancel()
    if(!scene&&$('dialog[open]'))return pause()
    const t=Math.max(0,now-start),rest=now-trip.last
    const elapsed=Math.max(0,now-previous)
    previous=now
    if(!approach&&(scene?top:scrollY<=6)){
      approach=Math.max(now,start+(first?775:260))
    }
    // When the reader reverses at the top, leave the golden pose in place
    // and wind down. Never snap back to the start of a completed leg.
    if(!scene&&approach&&scrollY>H*.45)return pause()
    const u=approach?ease(approach,approach+arrival,now):0
    const a=pose(route,t)
    if(t>1320){
      const sweep=(t-1320)/980
      a[0]-=Math.sin(sweep)*side*.28
      a[1]+=Math.sin(sweep*1.6)*22
    }
    // Reversing the fade from its current value avoids a jump on the first
    // scroll tick after a short pause. The trail follows the same envelope.
    const resting=!scene&&!approach&&rest>300
    retreat=clamp(retreat+(resting?elapsed/800:-elapsed/340))
    if(retreat===1)return pause()
    const drift=ease(0,1,retreat)
    a[0]-=drift*side*.65
    a[1]-=drift*side*.53
    const fade=(jump?ease(0,230,t):1)*(1-drift)
    let cycles=t/478
    if(approach&&now>=approach){
      // Resolve to the first slide only if it is actually visible. A visitor's
      // choice of a different portrait is never overwritten by the flight.
      // Lock the destination during the impact shake. The underlying
      // header is moving, but the falcon should not shake in midair.
      const r=scene&&finalLeg?finalLeg.rect:hero.getBoundingClientRect()
      const visible=r.width>0&&r.top<H&&r.bottom>0
      if(!finalLeg){
        finalLeg={from:a.slice(),visible,rect:r}
        // Prime the CSS background behind the still-hidden destination.
        page.classList.add('crowned')
      }
      if(finalLeg.visible!==visible)return pause()
      const target=visible?[r.left+r.width*450/850,r.top+r.width*446/850,r.width,0]:[-side,y,side,-11]
      const arc=Math.sin(Math.PI*u)
      for(let i=0;i<4;i++)a[i]=mix(finalLeg.from[i],target[i],u)
      a[1]-=arc*Math.min(51,H*.055)
      a[2]+=span*.3*arc
      a[3]+=14*Math.sin(u*tau)
      const last=(approach-start)/478
      cycles=mix(last,Math.round(last)+Math.round(arrival/478),clamp((now-approach)/(arrival-60)))
      if(u>=1)return land()
    }
    if(scene){
      const brush=scene.context
      brush.save()
      brush.globalCompositeOperation='source-over'
      brush.globalAlpha=1
      fly(a,cycles,1,fade,now,false,brush)
      brush.restore()
    }else{
      ctx.clearRect(0,0,W,H)
      fly(a,cycles,1,fade,now)
      raf=requestAnimationFrame(escort)
    }
  }
  if(scene)return escort
  // Replace the static bird and paint its first moving pose in one frame.
  escort(start)
}
window.addEventListener('scroll',()=>{
  if(!home||document.hidden||shared)return
  const dy=scrollY-home.previous
  home.previous=scrollY
  if(quiet()||letter.open)return cancel()
  if(dy>0&&scrollY+innerHeight>=page.scrollHeight-2){
    pause()
    end.classList.remove('vacant')
    home.first=true
    home.origin=scrollY
    return
  }
  if(home.first){
    home.origin=Math.max(home.origin,scrollY)
    // Ignore subpixel changes from the dialog scrollbar or rubber banding.
    if(home.origin-scrollY<8)return
  }
  if(dy>=0||$('dialog[open]'))return
  home.last=performance.now()
  if(!home.active)returnFlight()
},{passive:true})
// Resizing while the paper is opening must always leave it readable.
let previousWidth
requestAnimationFrame(()=>{previousWidth=innerWidth})
window.addEventListener('resize',()=>{
  const toolbar=innerWidth===previousWidth&&matchMedia('(pointer:coarse)').matches
  previousWidth=innerWidth
  if(toolbar)return
  if(unfold)return fastForward()
  if(sky.isConnected)pause()
  if(home)home.origin=home.previous=scrollY
})
document.addEventListener('visibilitychange',()=>{
  // Preserve an interrupted return trip so the next upward scroll resumes
  // it. An interrupted takeoff should instead finish opening the letter.
  if(!document.hidden)return
  if(home?.active)pause()
  else if(unfold||sky.isConnected)fastForward()
})
window.addEventListener('pagehide',fastForward)
window.fjpmFlight={launch,warm,arm,cancel,fastForward,accompany}
})()
