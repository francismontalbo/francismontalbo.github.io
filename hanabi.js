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
          color:k===2?'#ff5a22':i%3?'#ffbd47':'#ffed9a',size:1+Math.random()
        })
      }
    })
    return {x,y,radius,delay,stars,life}
  }
  function show(canvas,shaft,dusk,source,power,longTrip){
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    const w=innerWidth,h=innerHeight
    const ratio=Math.min(devicePixelRatio||1,1.75,Math.sqrt(1400000/(w*h)))
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
    ctx.scale(ratio,ratio)
    ctx.lineCap='round'
    ctx.globalCompositeOperation='lighter'
    const flare=glow()
    const x0=source.left+source.width/2,y0=source.top+source.height*.25
    const bx=w*.5,by=h*.36
    const radius=Math.min(h*.37,w*.49,490)*(.55+.45*power)
    const life=1.32+1.39*power
    const count=Math.round(42+power*(w<540?44:72))
    const shells=[shell(bx,by,radius,0,count,life)]
    if(power>.52)shells.push(shell(w*.22,h*.52,radius*.60,.22,Math.round(count*.49),life*.77))
    if(power>.75)shells.push(shell(w*.78,h*.45,radius*.57,.43,Math.round(count*.46),life*.74))
    const light=(x,y,size,alpha)=>{
      ctx.globalAlpha=clamp(alpha)
      ctx.drawImage(flare,x-size/2,y-size/2,size,size)
    }
    // Evaluate the quadratic flight at fixed intervals behind the tip so
    // the ribbon stays continuous even when a frame is missed during scroll.
    const dx=bx-x0,dy=by-y0
    const bend=Math.min(w*.09,88)*(dx>0?-1:1)
    const rise=Math.min(h*.14,122)
    const X=t=>x0+t*(dx-bend*(1-t))
    const Y=t=>y0+t*(dy-rise*(1-t))
    const drift=Array.from({length:96},()=>[Math.random(),Math.random()-.5,Math.random()])
    function ascend(t){
      ctx.clearRect(0,0,w,h)
      const night=.52+.39*power
      dusk.style.opacity=longTrip?smooth(t/.32)*(1-(1-night)*smooth((t-.67)/.33)):night*smooth(t*1.8)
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
      for(const star of stars){
        const a=t/star.time
        if(a>=1)continue
        const fade=1-smooth((a-.42)/.58)
        const shine=.62+.38*Math.sin(star.phase+t*19)
        const gravity=r*(.58+.19*star.size)
        const extent=travel(a)
        const xx=x+star.dx*extent,yy=y+star.dy*extent+gravity*a*a
        let px=xx,py=yy
        ctx.strokeStyle=star.color
        // Successive tail segments trace older positions of the same star.
        for(let i=1;i<=4;i++){
          const v=Math.max(0,a-i*Math.min(a*.25,.041))
          const d=travel(v)
          const qx=x+star.dx*d,qy=y+star.dy*d+gravity*v*v
          ctx.lineWidth=star.size*(1.14-i*.195)
          ctx.globalAlpha=fade*(1-i*.202)*(.55+shine*.43)
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(qx,qy);ctx.stroke()
          if(i>1&&Math.sin(star.phase*9+t*24+i*3)>.3){
            ctx.globalAlpha=fade*.9
            ctx.fillStyle='#ffd46b'
            ctx.fillRect(qx+Math.sin(i*star.phase)*i, qy+Math.cos(i*star.phase)*i,1.5,1.5)
          }
          px=qx;py=qy
        }
        light(xx,yy,(7+shine*8)*star.size,fade*(.36+shine*.54))
        ctx.fillStyle='#fff8c5'
        ctx.globalAlpha=fade*(.72+.28*shine)
        ctx.fillRect(xx-1,yy-1,star.size+shine,star.size+shine)
      }
    }
    function burst(seconds){
      ctx.clearRect(0,0,w,h)
      dusk.style.opacity=(.52+.39*power)*(1-smooth((seconds/life-.24)/.74))
      for(const group of shells)bloom(group,seconds)
    }
    return {ascend,burst,life,pan:x0/w*2-1}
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
    if(active)active()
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
    layer.innerHTML='<div class="dusk"></div><canvas></canvas><svg class="shaft" viewBox="0 0 42 84"><use href="#ya-fortune" width="42" height="84"/></svg>'
    const shaft=layer.lastElementChild
    const view=innerHeight,longTrip=start>3*view
    const scene=show(layer.querySelector('canvas'),shaft,layer.firstElementChild,origin,power,longTrip)
    if(!scene){
      arrive()
      root.classList.remove('ya-flight')
      return
    }
    document.body.appendChild(layer)
    const signal=(phase,pan=0)=>document.dispatchEvent(new CustomEvent('fjpm-hanabi',{detail:{phase,power,pan}}))
    const flight=760+940*power
    let raf,impact=0,moves=[]
    const interrupt=['wheel','pointerdown','touchstart','keydown','popstate','hashchange','pagehide','visibilitychange','fjpm-motion']
    function stop(e){
      if(e&&e.type==='keydown'&&!['Escape','Tab',' ','PageDown','PageUp','Home','End','ArrowDown','ArrowUp'].includes(e.key))return
      finish(true)
    }
    function finish(cancelled){
      if(active!==stop)return
      active=null
      cancelAnimationFrame(raf)
      for(const type of interrupt)window.removeEventListener(type,stop,true)
      if(cancelled)signal('cancel')
      for(const move of moves)move.cancel()
      layer.remove()
      root.classList.remove('ya-flight')
    }
    active=stop
    for(const type of interrupt)window.addEventListener(type,stop,{capture:true,passive:true})
    signal('launch',Math.max(-1,Math.min(1,scene.pan)))
    const startTime=performance.now()
    function frame(now){
      if(active!==stop)return
      if(document.hidden||root.matches('.opening,.still')||document.querySelector('dialog[open]'))return stop()
      if(!impact){
        const t=clamp((now-startTime)/flight)
        if(t<1){
          // Crossing dozens of image-heavy screens in one second can leave
          // the compositor showing empty tiles. Pan out and back in, crossing
          // the middle only when the dusk layer is fully opaque.
          let y=start*(1-smooth(t*1.05))
          if(longTrip){
            const lift=smooth(t/.34),settle=smooth((t-.59)/.36)
            y=t<.48?start-view*.46*lift:view*.46*(1-settle)
          }
          window.scrollTo(0,Math.round(y))
          scene.ascend(t)
        }else{
          impact=now
          arrive()
          shaft.remove()
          scene.burst(0)
          signal('burst')
          moves=shake(power)
        }
      }else{
        const seconds=(now-impact)/1000
        if(seconds>=scene.life)return finish(false)
        scene.burst(seconds)
      }
      raf=requestAnimationFrame(frame)
    }
    frame(startTime)
  }
  for(const link of document.querySelectorAll('[data-hanabi]'))link.addEventListener('click',launch)
})()
