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
  // The travelling arrow is a separate, narrow high-resolution surface.
  // Bake the binding and individual feather barbs once per launch. Only the
  // projection of each vane, the steel facets and the reflection change.
  function makeArrow(canvas){
    const texture=(w,h,draw)=>{
      const tile=document.createElement('canvas')
      tile.width=w*2;tile.height=h*2
      const c=tile.getContext('2d')
      c.scale(2,2)
      draw(c)
      return tile
    }
    const finish=(c,x1,y1,x2,y2,stops)=>{
      const g=c.createLinearGradient(x1,y1,x2,y2)
      stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color))
      return g
    }
    const gilt=['#271716','#975325','#fff4b5','#ffd681','#b16a22','#5b2710','#f5c668']
    const reed=texture(14,304,c=>{
      c.translate(7,0)
      c.fillStyle=finish(c,-3,0,3,0,['#351908','#bd7b32','#ffe7a0','#c48132','#653014','#431d0e','#e7a34d'])
      c.fillRect(-3,45,6,255)
      // Bamboo nodes, gilt collars and diagonal vermilion silk binding.
      const band=finish(c,-4,0,4,0,gilt)
      const silk=finish(c,-4,0,4,0,['#2e0c0d','#80150e','#ff6940','#bc2312','#560f0a','#2c1011'])
      for(const y of [114,174]){
        c.fillStyle='#572911';c.fillRect(-3.4,y,6.8,2)
        c.fillStyle=band;c.fillRect(-3.6,y,7.2,.9)
      }
      for(const [y,h] of [[48,26],[201,11],[280,14]]){
        c.fillStyle='#21161b';c.fillRect(-4,y,8,h)
        c.fillStyle=silk;c.fillRect(-4,y+4,8,h-6)
        c.strokeStyle='#2b06167a';c.lineWidth=.82;c.beginPath()
        for(let k=5;k<h-2;k+=2){c.moveTo(-4,y+k-1.8);c.lineTo(4,y+k+.8)}
        c.stroke()
        c.fillStyle=band
        for(const i of [0,3,h-2])c.fillRect(-4.7,y+i,9.4,1.65)
      }
      c.fillStyle=band
      c.fill(new Path2D('M-3 293H3L4 304H1.6L0 299L-1.6 304H-4Z'))
    })
    const plume=texture(24,72,c=>{
      const shape=new Path2D('M0 0Q5 13 14 18Q21 22 19 36L20 57L22 64Q9 62 0 72Z')
      c.clip(shape)
      c.fillStyle=finish(c,0,0,20,0,['#98643d','#3f2d27','#241b1c','#100f15'])
      c.fillRect(0,0,24,72)
      for(let i=0;i<87;i++){
        const y=i*.98,j=Math.sin(i*43)**2
        c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(13,y-8,26,y-23-j*4)
        const barred=i<32||i>44&&i<52||i>63&&i<69
        c.strokeStyle=barred?(j>.72?'#e3bb80':'#fff0cc'):j>.7?'#87634d':'#33272a'
        c.lineWidth=.53+j*.62
        c.stroke()
      }
      c.strokeStyle='#ffdf8f';c.lineWidth=1.8;c.stroke(shape)
    })
    const c=canvas.getContext('2d')
    canvas.width=120;canvas.height=632
    c.scale(2,2);c.translate(30,4)
    const cold=finish(c,0,0,0,49,['#fff1c9','#6b727a','#332b29','#ffdd92','#81532d','#30232a'])
    const hot=finish(c,0,0,0,49,['#fffefb','#ffc969','#fff4c3','#ad692a','#fbdc88','#633918'])
    const leaf=new Path2D('M0 0Q-12 20 -13 34L-4 48H4L13 34Q12 20 0 0Z')
    return roll=>{
      c.clearRect(-30,-4,60,316)
      const spin=Math.cos(roll)
      // Three fletchings revolve around the reed. Split the depth order at
      // the shaft so an edge-on feather disappears behind the binding.
      const vane=front=>{
        for(let i=0;i<3;i++){
          const a=roll+i*turn/3
          if((Math.sin(a)>0)!==front)continue
          const dx=Math.cos(a)
          c.save()
          c.translate(2.8*dx,210)
          c.scale(dx,1)
          c.drawImage(plume,0,0,24,72)
          c.restore()
        }
      }
      vane(false)
      c.drawImage(reed,-7,0,14,304)
      vane(true)
      c.save()
      c.scale(.34+.66*Math.abs(spin),1)
      c.fillStyle=spin>0?cold:hot;c.fill(leaf)
      c.strokeStyle='#33170f';c.lineWidth=2;c.stroke(leaf)
      c.strokeStyle='#ffeab0';c.lineWidth=1;c.stroke(leaf)
      const ridge=Math.sin(roll)*4
      c.beginPath();c.moveTo(0,1);c.lineTo(ridge,32);c.lineTo(0,48)
      c.lineTo(4,48);c.lineTo(12,34);c.quadraticCurveTo(11,20,0,1)
      c.fillStyle=spin>0?hot:cold;c.fill()
      c.strokeStyle='#fff5ce';c.lineWidth=1.18;c.stroke()
      c.restore()
    }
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
    // The camera follows a shallow climb, passes the shaft at mid-flight,
    // then lets the arrow recede. Evaluate the nock at past instants for a
    // continuous wake, even when the scroll jumps across the archive.
    const paintArrow=makeArrow(shaft)
    const dx=bx-x0,dy=by-y0,bend=dx*.10,rise=-dy*.51
    const size=Math.min(.94,h/860,w/431)*(.81+.19*power)
    function point(t,out){
      const u=t*(.93+.07*t)
      const x=x0+u*(dx-bend*(1-u)),y=y0+u*(dy-rise*(1-u))
      const flex=.048*Math.sin(t*42)*Math.exp(-6*t)
      const angle=Math.atan2(dx+bend*(2*u-1),-dy-rise*(2*u-1))+flex
      const scale=size*(.22+.78*smooth(t/.48))*(1-.84*smooth((t-.59)/.43))
      out.x=x;out.y=y;out.angle=angle;out.scale=scale
      out.tx=x-Math.sin(angle)*304*scale
      out.ty=y+Math.cos(angle)*304*scale
      return out
    }
    const wake=Array.from({length:25},()=>({}))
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
      const {x,y,angle,scale,tx,ty}=point(t,wake[0])
      const roll=.24+5.25*t
      paintArrow(roll)
      shaft.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+angle+'rad) scale('+scale+')'
      const age=Math.min(.49,t)
      for(let i=1;i<wake.length;i++)point(t-age*i/24,wake[i])
      // Afterglow at the nock and a dispersing trail of incandescent dust.
      // The tip gets a glint as it turns through the sunlight.
      ctx.strokeStyle='#ffbd55'
      ctx.lineWidth=1.15
      for(let i=1;i<wake.length;i++){
        ctx.globalAlpha=(1-i/25)**2*.8
        ctx.beginPath()
        ctx.moveTo(wake[i-1].tx,wake[i-1].ty);ctx.lineTo(wake[i].tx,wake[i].ty);ctx.stroke()
      }
      for(const [seed,spread,z] of drift){
        const f=(seed+2.05*t)%1
        if(!age||f*.49>=age)continue
        const k=f*24*.49/age,i=Math.min(23,Math.floor(k))
        const p=wake[i],q=wake[i+1]
        const a=p.tx+(q.tx-p.tx)*(k-i)+spread*(f*64+7)
        const b=p.ty+(q.ty-p.ty)*(k-i)+f*f*79*z
        light(a,b,5+z*12,(1-f)*(.47+.53*z))
      }
      light(tx,ty,75*scale,.88)
      light(x,y,scale*(42+75*Math.cos(roll)**8),.89)
      light(x-Math.sin(angle)*48*scale,y+Math.cos(angle)*48*scale,34*scale,.65)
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
    layer.innerHTML='<canvas></canvas><canvas class="shaft"></canvas>'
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
