// One finite burst per canvas. The origin is supplied in viewport coordinates.
(()=>{
'use strict'
const active=new WeakMap()
const quiet=()=>document.documentElement.classList.contains('still')
const {sin,cos,exp,PI,random}=Math
const limit=v=>Math.max(0,Math.min(1,v))
const noop=()=>{}

window.fjpmGold=function(canvas,x,y,intensity=1){
  active.get(canvas)?.()
  if(!canvas||quiet()||!(intensity>0))return noop
  const ctx=canvas.getContext('2d')
  const {left,top,width,height}=canvas.getBoundingClientRect()
  if(!ctx||!width||!height)return noop
  const strength=limit(intensity),small=width<700
  // Bound both raster cost and particle count on high-density screens.
  const ratio=Math.min(devicePixelRatio||1,1.75,Math.sqrt((small?940000:2100000)/(width*height)))
  canvas.width=Math.round(width*ratio)
  canvas.height=Math.round(height*ratio)
  ctx.scale(canvas.width/width,canvas.height/height)
  const ox=x-left,oy=y-top
  const span=Math.min(1000,Math.hypot(width,height)*.58)*(.44+.56*strength)
  const count=Math.round((small?76:148)*strength)
  const particles=Array.from({length:count},(_,i)=>{
    // Distribute the initial rays across a full turn. The second wave rises
    // against the falling foil, with slower drift and a longer afterglow.
    const rising=i>=count*.7
    const angle=(i+random())*2*PI/(count*.7)
    const reach=span*(.16+.82*random())
    return {
      rising,foil:i%5===0,star:i%7===0,
      delay:rising?.22+random()*.92:random()*.16,
      life:rising?1.3+random()*1.07:.68+random()*1.22,
      dx:rising?(random()-.5)*span*1.3:cos(angle)*reach,
      dy:rising?-Math.min(height,span)*(.33+random()*.75):sin(angle)*reach,
      gravity:span*(.04+random()*.11),drag:1.9+random()*2.4,
      phase:random()*2*PI,spin:3+random()*5,
      size:(.86+random()*1.8)*(small?.83:1)
    }
  })
  const glow=ctx.createRadialGradient(0,0,0,0,0,1)
  glow.addColorStop(0,'#fffce0')
  glow.addColorStop(.1,'#ffdd76bf')
  glow.addColorStop(.42,'#ff9c233c')
  glow.addColorStop(1,'#e5401000')
  function halo(x,y,w,h,alpha){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(w,h)
    ctx.globalAlpha=alpha
    ctx.fillStyle=glow
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  function ignition(t){
    const rise=1-exp(-5*t)
    const light=limit(t/.12)*limit(1-t/.88)**2*strength
    const r=span*(.06+rise*.31)
    halo(ox,oy,r,r,light*.8)
    halo(ox,oy,r*1.8,r*.09,light)
    // Incomplete concentric contours echo the brush circle on the opening.
    ctx.strokeStyle='#ffcb68'
    for(let i=0;i<3;i++){
      ctx.lineWidth=i===1?1.8:.72
      ctx.globalAlpha=light*(i===1?.44:.7)
      ctx.beginPath()
      const start=i*2.3+rise
      ctx.arc(ox,oy,r*(1+i*.042),start,start+rise*(i===1?2.1:4.2))
      ctx.stroke()
    }
  }
  function fleck(p,time){
    const t=time-p.delay,u=t/p.life
    if(u<=0||u>=1)return
    const turn=p.phase+t*p.spin
    const fade=limit(t/.08)*limit((1-u)*2.1)
    const brightness=fade*(.7+.25*sin(turn))*(.63+.37*strength)
    const extent=1-exp(-p.drag*t)
    const x=ox+p.dx*extent+(p.rising?18*sin(turn*.47)*u:0)
    const y=oy+(p.rising?p.dy*u:p.dy*extent+p.gravity*t*t)
    const size=p.size,lightness=Math.abs(cos(turn))
    ctx.globalAlpha=brightness
    if(!p.rising&&t<.84){
      // Sample the same drag and gravity at an earlier instant for the tail.
      const past=Math.max(0,t-.056),trail=1-exp(-past*p.drag)
      ctx.strokeStyle=t<.17?'#ef5623':'#fdb848'
      ctx.lineWidth=size*.51
      ctx.beginPath()
      ctx.moveTo(ox+p.dx*trail,oy+p.dy*trail+p.gravity*past*past)
      ctx.lineTo(x,y)
      ctx.stroke()
    }
    if(p.star){
      const arm=size*(1.4+3*lightness**4)
      halo(x,y,arm*2.5,arm*2.5,brightness*.8)
      ctx.fillStyle='#fff4c0'
      ctx.fillRect(x-arm,y-.5,arm*2,1)
      ctx.fillRect(x-.5,y-arm*1.4,1,arm*2.8)
    }else if(p.foil){
      // A thin flake turns edge-on, exposing the darker face on the return.
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(turn*.47)
      ctx.fillStyle=cos(turn)<0?'#ec921b':'#ffdc73'
      ctx.fillRect(-size*1.7,-size*lightness,size*3.4,size*2*lightness)
      ctx.restore()
    }else{
      ctx.fillStyle=t<.13?'#ff6931':lightness<.58?'#f8ab30':'#fff0aa'
      ctx.fillRect(x-size/2,y-size/2,size,size)
    }
  }
  // A visitor can open the atlas while the footer is still celebrating.
  // Resume that burst on return without painting behind the map.
  const atlas=canvas.id==='arrival'&&document.getElementById('visitor-atlas')
  let frame=0,last=0,elapsed=0
  function cancel(){
    if(active.get(canvas)!==cancel)return
    active.delete(canvas)
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange',visibility)
    window.removeEventListener('pagehide',cancel)
    if(atlas)atlas.removeEventListener('close',visibility)
    canvas.width=canvas.height=1
  }
  function draw(now){
    if(quiet()||!canvas.isConnected)return cancel()
    if(atlas&&atlas.open){
      last=0
      atlas.addEventListener('close',visibility,{once:true})
      return
    }
    frame=requestAnimationFrame(draw)
    if(last&&now-last<14)return
    if(last)elapsed+=(now-last)/1000
    last=now
    const time=elapsed/(.48+.52*strength)
    if(time>=3.52)return cancel()
    ctx.clearRect(0,0,width,height)
    if(time<.88)ignition(time)
    for(const p of particles)fleck(p,time)
  }
  function visibility(){
    cancelAnimationFrame(frame)
    last=0
    if(!document.hidden)frame=requestAnimationFrame(draw)
  }
  active.set(canvas,cancel)
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',cancel)
  visibility()
  return cancel
}
})()
