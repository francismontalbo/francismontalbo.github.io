// A single short-lived canvas for the ascent and the shells. All coordinates
// are in CSS pixels. Timelines use elapsed time, including on 120 Hz screens.
;(()=>{
  const root=document.documentElement
  const clamp=t=>Math.max(0,Math.min(1,t))
  const turn=Math.PI*2
  function smooth(t){
    t=clamp(t)
    return t*t*(3-2*t)
  }
  function arrive(){
    window.scrollTo(0,0)
    if(location.hash!=='#hero'){
      try{history.pushState(history.state,'','#hero')}catch{location.hash='hero'}
    }
    document.getElementById('hero-title').focus({preventScroll:true})
  }

  function glow(){
    const dot=document.createElement('canvas')
    dot.width=dot.height=96
    const brush=dot.getContext('2d')
    const light=brush.createRadialGradient(48,48,0,48,48,48)
    light.addColorStop(0,'#fffed2')
    light.addColorStop(.09,'#ffdf75')
    light.addColorStop(.28,'rgba(255,151,25,.48)')
    light.addColorStop(.62,'rgba(251,85,7,.13)')
    light.addColorStop(1,'rgba(243,58,0,0)')
    brush.fillStyle=light
    brush.fillRect(0,0,96,96)
    return dot
  }
  // Outer willow, dense chrysanthemum and a shorter vermilion heart.
  // Project each star once. Reuse the same direction for its entire trail.
  function shell(x,y,radius,delay,count,life){
    const stars=[]
    const offset=Math.random()*turn
    ;[1,.72,.43].forEach((ring,k)=>{
      const n=Math.round(count*ring)
      for(let i=0;i<n;i++){
        const angle=offset+turn*(i+Math.random()*.35)/n+k*.75
        const distance=radius*ring*(.92+Math.random()*.14)
        stars.push({
          dx:distance*Math.cos(angle),dy:distance*Math.sin(angle),
          time:life*(.86+.14*Math.random())*(1-k*.15),phase:Math.random()*turn,
          stops:new Float32Array(10),band:k===2?2:i%3?1:0,
          color:k===2?'#ff5a22':i%3?'#ffbd47':'#ffed9a',size:1+Math.random()
        })
      }
    })
    return {x,y,radius,delay,stars,life,painted:Array.from({length:18},()=>[])}
  }
  // Start decoding on the first scroll, outside the critical entry path.
  const horizon=new Image()
  function warmSky(){
    if(!horizon.src)horizon.src='art/hanabi-horizon.svg'
  }
  window.addEventListener('scroll',warmSky,{once:true,passive:true})
  function paintSky(canvas){
    warmSky()
    const width=canvas.width+40,height=canvas.height+40
    const sky=document.createElement('canvas')
    sky.width=width;sky.height=height
    const brush=sky.getContext('2d',{alpha:false})
    if(!brush)return
    // A small gradient enlarged once avoids re-rasterizing a fullscreen
    // CSS gradient and a detailed SVG at phone display density every frame.
    const wash=document.createElement('canvas')
    wash.width=wash.height=192
    const ink=wash.getContext('2d')
    if(!ink)return
    const skyTone=ink.createLinearGradient(0,0,0,192)
    skyTone.addColorStop(0,'#233356')
    skyTone.addColorStop(.41,'#493c62')
    skyTone.addColorStop(.70,'#955263')
    skyTone.addColorStop(.88,'#f3ac69')
    skyTone.addColorStop(1,'#7b495f')
    ink.fillStyle=skyTone
    ink.fillRect(0,0,192,192)
    const sunset=ink.createRadialGradient(90,163,0,90,163,87)
    sunset.addColorStop(0,'#ffb969')
    sunset.addColorStop(.38,'#d67957')
    sunset.addColorStop(1,'rgba(214,121,87,0)')
    ink.fillStyle=sunset
    ink.fillRect(0,0,192,192)
    brush.drawImage(wash,0,0,width,height)
    function mount(){
      if(!horizon.naturalWidth)return
      const span=Math.max(width,1.22*height),rise=span*550/1800
      brush.drawImage(horizon,(width-span)/2,height-rise,span,rise)
    }
    if(horizon.complete)mount()
    else horizon.addEventListener('load',mount,{once:true})
    return sky
  }
  function show(canvas,shaft,source,power,longTrip){
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    const w=root.clientWidth,h=innerHeight
    // Allocate once. Resetting the backing store in flight exposes a
    // blank frame on some WebViews. Scale only the particles, never the sky.
    const density=devicePixelRatio||1
    const ratio=Math.min(density,1.5,Math.sqrt(850000/(w*h)))
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
    ctx.scale(canvas.width/w,canvas.height/h)
    ctx.lineCap='round'
    const flare=glow()
    // Keep the full bloom for the two large flares. Tiny points use a
    // prefiltered sprite, avoiding hundreds of 96px resamples per frame.
    const dust=document.createElement('canvas')
    dust.width=dust.height=24
    dust.getContext('2d').drawImage(flare,0,0,24,24)
    const x0=source.left+source.width/2,y0=source.top+source.height*.25
    const bx=w*.5,by=h*.36
    const radius=Math.min(h*.37,w*.49,490)*(.55+.45*power)
    const life=1.70+1.01*power
    const count=Math.round(42+power*(w<540?44:72))
    const shells=[shell(bx,by,radius,0,count,life)]
    if(power>.52)shells.push(shell(w*.22,h*.52,radius*.60,.22,Math.round(count*.49),life*.77))
    if(power>.75)shells.push(shell(w*.78,h*.45,radius*.57,.43,Math.round(count*.46),life*.74))
    // Ten climbing knots in the firecracker string, then two low shells.
    // The playback rate in soundscape.js follows the same distance curve.
    const pace=.65+.35*power
    const landing=1.55*pace
    const pops=[.560,.614,.679,.737,.799,.850,.920,.977,1.030,1.087]
    const sparks=pops.map((time,i)=>({
      time:time*pace,x:bx+Math.sin(i*2.68)*radius*(.32+.04*i),
      y:by+radius*(.61-.09*i)
    }))
    for(const [time,side] of [[1.23,-1],[1.55,1]]){
      const delay=pace*time
      shells.push(shell(bx+side*radius*.47,by+radius*.47,radius*.43,delay,Math.round(count*.28),life-delay))
    }
    function crackers(t){
      for(const spark of sparks){
        const a=(t-spark.time)/.33
        if(a<0||a>1)continue
        const heat=(1-a)**2
        light(spark.x,spark.y,radius*.38,heat)
        ctx.strokeStyle='#ffd268'
        ctx.globalAlpha=heat
        ctx.lineWidth=1.1
        ctx.beginPath()
        for(let n=0;n<10;n++){
          const angle=n*turn/10+spark.time*5
          const length=radius*(.09+n%3*.035)*Math.sqrt(a)
          const dx=Math.cos(angle)*length,dy=Math.sin(angle)*length
          ctx.moveTo(spark.x+dx*.54,spark.y+dy*.54)
          ctx.lineTo(spark.x+dx,spark.y+dy+6*a*a)
        }
        ctx.stroke()
      }
    }
    const light=(x,y,size,alpha)=>{
      ctx.globalAlpha=clamp(alpha)
      ctx.drawImage(size<34?dust:flare,x-size/2,y-size/2,size,size)
    }
    // Evaluate the quadratic flight at fixed intervals behind the tip so
    // the ribbon stays continuous even when a frame is missed during scroll.
    const dx=bx-x0,dy=by-y0
    const bend=Math.min(w*.09,88)*(dx>0?-1:1)
    const rise=Math.min(h*.14,122)
    const X=t=>x0+t*(dx-bend*(1-t))
    const Y=t=>y0+t*(dy-rise*(1-t))
    const drift=Array.from({length:96},()=>[Math.random(),Math.random()-.5,Math.random()])
    // The background, shafts and stars share a single canvas. There is
    // no swap to a separately composited view or hidden document.
    const sky=paintSky(canvas)
    const twilight=longTrip?1:.50+.37*power
    function background(alpha,kick=0,time=0){
      if(alpha<1||!sky)ctx.clearRect(0,0,w,h)
      if(sky&&alpha>0){
        ctx.globalCompositeOperation='source-over'
        ctx.globalAlpha=alpha
        // Keep the source and destination pixel grids aligned as the
        // blast shakes the landscape. The extra border covers every edge.
        const x=20+Math.round(kick*Math.sin(time*56)*ratio)
        const y=20+Math.round(kick*Math.sin(time*70)*ratio)
        ctx.drawImage(sky,x,y,canvas.width,canvas.height,0,0,w,h)
      }
      ctx.globalCompositeOperation='lighter'
    }
    function ascend(t){
      background(longTrip?smooth(t/.38):twilight*smooth(t*1.8))
      // Falling sparks in the opposite direction carry the sense of speed
      // through the short interval when the night sky covers the page.
      if(longTrip){
        const speed=Math.sin(t*Math.PI)
        ctx.strokeStyle='#ffce70'
        ctx.lineWidth=1
        for(const [seed,v,z] of drift){
          const px=seed*w,py=(((v+.5)+t*(.8+z))%1)*h
          ctx.globalAlpha=(.08+z*.38)*speed
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,py+speed*speed*z*z*29);ctx.stroke()
        }
      }
      const u=t*(.66+.34*t)
      const x=X(u),y=Y(u)
      const angle=Math.atan2(dx+bend*(2*u-1),-dy-rise*(2*u-1))
      const scale=Math.min(.68+power*.6,h/680)*(.4+.6*smooth(t*4))*(1-.4*smooth((t-.79)*5))
      shaft.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+angle+'rad) scale('+scale+')'
      const tail=Math.min(u,.35+.12*power)
      for(let j=0;j<3;j++){
        let lastX=x,lastY=y
        ctx.strokeStyle=['#ff7416','#ffb330','#fff3b3'][j]
        for(let i=1;i<=36;i++){
          const v=i/36,s=u-tail*v
          const wave=j===2?0:(j?-1:1)*Math.sin(v*12-t*6)*Math.min(23,w*.038)*v
          const a=X(s)+wave,b=Y(s)+wave*.3
          ctx.globalAlpha=(1-v)*.85
          ctx.lineWidth=1+(1-v)*(j===2?2.2:1.2)
          ctx.beginPath();ctx.moveTo(lastX,lastY);ctx.lineTo(a,b);ctx.stroke()
          lastX=a;lastY=b
        }
      }
      for(const [seed,spread,z] of drift){
        const age=(seed+t*2.6)%1,s=u-age*.56
        if(s<0)continue
        const a=X(s)+spread*age*94,b=Y(s)+age*age*68*z
        light(a,b,6+z*14,(1-age)*.98)
      }
      light(x,y,125*scale,.99)
      light(x-Math.sin(angle)*92*scale,y+Math.cos(angle)*92*scale,86*scale,.8)
    }
    // Exponential loss of horizontal speed and accelerating downward drift
    // turn radial lines into drooping, independently cooling gold branches.
    const travel=t=>1-Math.exp(-3.9*t)
    function bloom(group,t){
      const {x,y,radius:r,life,stars}=group
      t-=group.delay
      if(t<0||t>=life)return
      const age=t/life
      const fire=1-smooth(age*2.7)
      if(fire){
        light(x,y,r*1.9,fire)
        light(x,y,r*.85,fire)
        ctx.lineWidth=1+3*fire
        ctx.strokeStyle='#ffb946'
        ctx.globalAlpha=fire*.5
        ctx.beginPath();ctx.arc(x,y,r*(.08+age*2.9),0,turn);ctx.stroke()
      }
      // Group adjacent strokes by warmth and intensity. Draw all four
      // tapered segments for every star with a fixed set of paint passes.
      const painted=group.painted
      for(const bin of painted)bin.length=0
      for(const star of stars){
        const a=t/star.time
        if(a>=1)continue
        const fade=1-smooth((a-.42)/.58)
        const shine=.62+.38*Math.sin(star.phase+t*19)
        const gravity=r*(.58+.19*star.size)
        const stops=star.stops
        for(let j=0;j<=4;j++){
          const v=a-j*Math.min(a*.25,.041)
          const d=travel(v)
          stops[2*j]=x+star.dx*d
          stops[2*j+1]=y+star.dy*d+gravity*v*v
        }
        const bin=star.band*6+Math.min(5,Math.floor(fade*(.55+shine*.43)*6))
        painted[bin].push(star)
        const xx=stops[0],yy=stops[1]
        light(xx,yy,(7+shine*8)*star.size,fade*(.36+shine*.54))
        ctx.fillStyle='#fff8c5'
        ctx.globalAlpha=fade*(.72+.28*shine)
        ctx.fillRect(xx-1,yy-1,star.size+shine,star.size+shine)
        for(let i=2;i<=4;i++){
          if(Math.sin(star.phase*9+t*24+i*3)>.3){
            ctx.globalAlpha=fade*.9
            ctx.fillStyle='#ffd46b'
            ctx.fillRect(stops[2*i]+Math.sin(i*star.phase)*i,stops[2*i+1]+Math.cos(i*star.phase)*i,1.5,1.5)
          }
        }
      }
      for(let k=0;k<painted.length;k++){
        const bin=painted[k]
        if(!bin.length)continue
        ctx.strokeStyle=bin[0].color
        const alpha=(k%6+.5)/6
        for(let j=0;j<4;j++){
          ctx.lineWidth=1.5*(.945-j*.195)
          ctx.globalAlpha=alpha*(.798-j*.202)
          ctx.beginPath()
          for(const star of bin){
            const pts=star.stops
            ctx.moveTo(pts[j*2],pts[j*2+1])
            ctx.lineTo(pts[j*2+2],pts[j*2+3])
          }
          ctx.stroke()
        }
      }
    }
    function burst(seconds){
      const fadeFrom=longTrip?landing*.62:life*.24
      const kick=longTrip?(1.7+power*power*9)*clamp(1-seconds/(.255+power*.305))**2:0
      background(twilight*(1-smooth((seconds-fadeFrom)/(life-fadeFrom))),kick,seconds)
      for(const group of shells)bloom(group,seconds)
      crackers(seconds)
    }
    return {ascend,burst,life,landing,ctx,w,h,sky,pan:x0/w*2-1}
  }
  function shake(power){
    // Leave fixed tools, focus, and the scroll position untouched.
    const amplitude=1.7+power*power*9
    const frames=[[0,0],[-.52,.95],[.68,-.82],[-.53,.52],[.39,-.32],[-.27,.25],[.14,-.16],[-.07,.08],[0,0]]
      .map(([x,y])=>({transform:'translate3d('+x*amplitude+'px,'+y*amplitude+'px,0)'}))
    const moves=[]
    for(const el of document.querySelectorAll('#hero .lead,#site-nav .mast')){
      if(el.animate)moves.push(el.animate(frames,{duration:255+power*305,easing:'ease-out'}))
    }
    return moves
  }

  let active=null
  function launch(event){
    if(event.defaultPrevented||event.button||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return
    event.preventDefault()
    if(active)return
    const range=Math.max(1,root.scrollHeight-innerHeight)
    const start=Math.min(range,Math.max(0,scrollY))
    const power=range-start<3?1:Math.pow(start/range,.72)
    const origin=event.currentTarget.getBoundingClientRect()
    root.classList.add('ya-flight')
    if(root.classList.contains('still')||start<8){
      arrive()
      root.classList.remove('ya-flight')
      return
    }
    const layer=document.createElement('div')
    layer.className='hanabi'
    layer.setAttribute('aria-hidden','true')
    layer.innerHTML='<canvas></canvas><svg class="shaft" viewBox="0 0 42 84"><use href="#ya-fortune" width="42" height="84"/></svg>'
    const shaft=layer.lastElementChild
    const view=innerHeight,longTrip=start>3*view
    const scene=show(layer.querySelector('canvas'),shaft,origin,power,longTrip)
    if(!scene){
      arrive()
      root.classList.remove('ya-flight')
      return
    }
    document.body.appendChild(layer)
    const signal=(phase,pan=0)=>document.dispatchEvent(new CustomEvent('fjpm-hanabi',{detail:{phase,power,pan}}))
    const flight=760+940*power
    let raf,impact=0,moves=[],lastY=start,night=false,painted=false
    // Guard only the journey itself. Let visitors adjust sound throughout,
    // and always respect actual navigation, visibility and motion changes.
    const controls=['wheel','touchmove','click','keydown']
    const lifecycle=['popstate','hashchange','pagehide','visibilitychange','fjpm-motion']
    function guard(e){
      if(e.target.closest?.('#audio-toggle,#sound-panel'))return
      if(impact)return
      if(e.type==='keydown'&&![' ','Enter','PageDown','PageUp','Home','End','ArrowDown','ArrowUp'].includes(e.key))return
      if(e.ctrlKey||e.metaKey||e.touches?.length>1)return
      if(e.cancelable)e.preventDefault()
      e.stopImmediatePropagation()
    }
    function stop(){finish(true)}
    function lost(){
      stop()
      if(!impact)arrive()
    }
    function finish(cancelled){
      if(active!==stop)return
      active=null
      cancelAnimationFrame(raf)
      scene.ctx.canvas.removeEventListener('contextlost',lost)
      for(const type of controls)window.removeEventListener(type,guard,true)
      for(const type of lifecycle)window.removeEventListener(type,stop,true)
      if(cancelled)signal('cancel')
      for(const move of moves)move.cancel()
      escort?.release()
      layer.remove()
      root.classList.remove('ya-flight','ya-night')
    }
    active=stop
    scene.ctx.canvas.addEventListener('contextlost',lost)
    for(const type of controls)window.addEventListener(type,guard,{capture:true,passive:false})
    for(const type of lifecycle)window.addEventListener(type,stop,{capture:true,passive:true})
    const startTime=performance.now()
    const escort=window.fjpmFlight?.accompany?.(layer,scene.ctx,scene.w,scene.h,startTime,scene.landing*1000)
    signal('launch',Math.max(-1,Math.min(1,scene.pan)))
    function frame(now){
      if(active!==stop)return
      // A lost canvas or decoding error must never leave the input guard
      // installed. Fall back to normal navigation and report the failure.
      try{paint(now)}
      catch(error){
        stop()
        if(!impact)arrive()
        throw error
      }
    }
    function paint(now){
      if(document.hidden||root.matches('.opening,.still')||document.querySelector('dialog[open]'))return stop()
      if(!impact){
        const t=clamp((now-startTime)/flight)
        if(!night&&painted){
          night=true
          root.classList.add('ya-night')
        }
        if(t<1){
          // Make one long-distance jump while the sunset is fully visible.
          // Do not repaint thousands of pixels of the archive behind it.
          const y=longTrip?(t<.48||(!painted&&scene.sky)?start:0):Math.round(start*(1-smooth(t*1.05)))
          if(y!==lastY){window.scrollTo(0,y);lastY=y}
          scene.ascend(t)
          painted=longTrip&&!!scene.sky&&t>=.38
        }else{
          impact=now
          arrive()
          shaft.remove()
          scene.burst(0)
          signal('burst')
          if(!longTrip)moves=shake(power)
        }
      }else{
        const seconds=(now-impact)/1000
        if(seconds>=scene.life)return finish(false)
        if(night&&seconds>=scene.landing*.53){
          night=false
          root.classList.remove('ya-night')
        }
        scene.burst(seconds)
      }
      escort?.draw(now,!!impact)
      raf=requestAnimationFrame(frame)
    }
    frame(startTime)
  }
  for(const link of document.querySelectorAll('[data-hanabi]'))link.addEventListener('click',launch)
})()
