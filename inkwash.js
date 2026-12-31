// Distances are fractions of a viewport. A reader moving by wheel, touch or
// keyboard should get the same stroke length for the same distance travelled.
;(()=>{
  'use strict'
  const limit=n=>Math.max(0,Math.min(n,1))
  const timing={
    // A quiet print takes about five seconds. A fast flick still has weight.
    strokeSeconds:5.35, fastestSeconds:1.85,
    smoothingSeconds:.15, spreadSeconds:.23, distanceGain:.85
  }
  function advance(state,elapsed,travel){
    // Preserve real time on lower frame rates, but absorb isolated long stalls.
    const dt=Math.max(0,Math.min(.45,elapsed))
    if(!dt)return
    const speed=Math.min(.26,Math.abs(travel))/dt
    const mix=1-Math.exp(-dt/timing.smoothingSeconds)
    state.speed+=(speed-state.speed)*mix
    const rate=1/timing.strokeSeconds+timing.distanceGain*state.speed
    state.progress=limit(state.progress+dt*Math.min(rate,1/timing.fastestSeconds))
    // Damp pigment keeps travelling outward after a change of pace.
    state.bleed+=(state.progress-state.bleed)*(1-Math.exp(-dt/timing.spreadSeconds))
  }

  // Start, quadratic control, end and brush diameter in hundredths of a print.
  // Portraits begin with the hairline, then face, sleeve and the held object.
  const portrait=[
    [29,28,41,-4,68,10,27],[65,11,39,23,53,46,31],
    [28,30,10,56,17,93,39],[66,36,46,51,29,80,29],
    [33,78,56,66,89,25,31],[87,34,97,63,61,93,34],
    [11,92,51,85,99,76,33]
  ]
  const wide=[
    [2,50,30,12,96,21,31],[95,29,56,39,19,70,36],
    [10,40,41,68,97,51,29],[89,52,55,99,1,83,35],
    [25,91,58,100,99,74,28]
  ]
  const routes={
    research:[[47,83,42,56,59,18,18],[32,28,52,47,48,79,15],...wide],
    socials:[[1,5,21,43,49,52,25],[92,14,68,47,20,54,27],
      [21,53,65,36,84,80,33],[54,38,41,74,30,94,29],...wide.slice(2)],
    experience:[[83,21,75,1,51,10,29],[46,16,51,29,59,43,37],...portrait.slice(2)],
    skills:[...portrait.slice(0,4),[2,69,49,47,92,49,26],[86,63,64,71,4,77,24],...portrait.slice(-2)],
    achievements:[[24,30,33,0,61,14,28],[31,20,45,25,47,41,33],...portrait.slice(2)],
    works:[[39,86,30,6,74,43,24],[2,21,44,8,86,28,38],...wide.slice(1)],
    news:[[29,4,13,25,37,40,31],[24,27,42,12,50,38,26],
      [94,4,84,44,63,62,28],...portrait.slice(2)],
    contact:[[28,25,53,7,54,77,24],[40,71,55,39,69,28,18],
      [29,18,23,47,34,89,22],...wide]
  }
  function brushPath(section,up){
    const path=routes[section]||portrait
    if(!up)return path
    return path.slice().reverse().map(([x,y,h,k,u,v,width])=>[u,v,h,k,x,y,width])
  }
  if(typeof document==='undefined'){
    module.exports={advance,brushPath}
    return
  }
  const root=document.documentElement
  if(!window.IntersectionObserver||!window.MutationObserver||!('decode' in Image.prototype))return

  const curve=(a,b,c,t)=>a*(1-t)*(1-t)+2*t*(1-t)*b+c*t*t
  // A pressure-sensitive dry brush. The core stays wet. Tufts at the edges
  // split into uneven tracks and trail the stroke when the brush lifts.
  function stroke(ctx,[x,y,h,k,u,v,width],from,to,spread){
    if(to<=from)return
    ctx.beginPath()
    for(let tuft=-9;tuft<=9;tuft++){
      const edge=Math.abs(tuft)
      const reach=edge ? (.27+edge*.029)*Math.sign(tuft) : 0
      const lag=edge*.016*(1+.56*Math.cos(7*tuft+x))
      const breadth=edge===0 ? .32 : .006+.026*(1-edge/10)
      const steps=Math.ceil((to-from)*54)
      for(const sign of [-1,1]){
        for(let i=0;i<=steps;i++){
          const t=limit((sign<0?from:to)-sign*(to-from)*i/steps-lag)
          const pressure=.07+.93*Math.pow(Math.sin(Math.PI*t),.42)
          const dx=(h-x)*(1-t)+(u-h)*t, dy=(k-y)*(1-t)+(v-k)*t
          const offset=(reach+sign*breadth+.009*Math.sin(59*t+tuft))*width*spread*pressure/(Math.hypot(dx,dy)||1)
          const a=curve(x,h,u,t)-dy*offset, b=curve(y,k,v,t)+dx*offset
          if(!i&&sign<0)ctx.moveTo(a,b)
          else ctx.lineTo(a,b)
        }
      }
      ctx.closePath()
    }
    ctx.fill()
  }


  function surface(w,h){
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(w))
    canvas.height=Math.max(1,Math.round(h))
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Canvas unavailable')
    return ctx
  }
  function inkLayer(width,height,spread){
    // A coarse translucent pass softens the edges of a sharper key block.
    // This keeps diffusion local to the ink without a full-page blur filter.
    const ctx=surface(width,height)
    ctx.scale(ctx.canvas.width/100,ctx.canvas.height/100)
    let last=0
    return function deposit(path,p){
      const turns=path.length+.3
      for(let i=Math.max(0,Math.floor(last*turns-1.28));i<path.length&&i<p*turns;i++){
        const start=limit((last*turns-i)/1.28),end=limit((p*turns-i)/1.28)
        if(end>start)stroke(ctx,path[i],Math.max(0,start-.004),end,spread)
      }
      last=p
      return ctx.canvas
    }
  }
  function painter(img,up,secondWash){
    const path=brushPath(img.closest('section').id,up)
    // Responsive candidates have density-adjusted natural dimensions. Use
    // the authored aspect ratio and the actual paint area on this screen.
    const width=Number(img.getAttribute('width'))||img.naturalWidth
    const height=Number(img.getAttribute('height'))||img.naturalHeight
    const ratio=Math.min(1,Math.sqrt(330000/(width*height)),
      img.getBoundingClientRect().width*Math.min(2,window.devicePixelRatio||1)/width)
    const view=surface(width*ratio,height*ratio)
    const {width:w,height:h}=view.canvas
    const ink=inkLayer(w,h,1)
    const bloom=inkLayer(w/5,h/5,1.13)
    const paper=view.canvas
    paper.setAttribute('aria-hidden','true')
    paper.className='woodcut'
    img.before(paper)
    const base=Number(getComputedStyle(paper).opacity)
    function draw({progress:p,bleed}){
      // Leading bristles, then a wider capillary fringe. The last wash
      // fills the spaces at the print's perimeter and dries to its CSS tone.
      view.globalCompositeOperation='copy'
      view.globalAlpha=.34
      view.drawImage(bloom(path,bleed),0,0,w,h)
      view.globalCompositeOperation='source-over'
      view.globalAlpha=1
      view.drawImage(ink(path,p),0,0)
      const wash=limit((p-.68)/.32)
      if(wash){
        view.globalAlpha=wash*wash*(3-2*wash)
        view.fillRect(0,0,w,h)
        view.globalAlpha=1
      }
      view.globalCompositeOperation='source-in'
      view.drawImage(img,0,0,w,h)
      if(secondWash){
        // Fade between layers instead of clearing the harvest in plain sight.
        const t=limit(Math.min(p*6,(1-p)*4))
        const mix=t*t*(3-2*t)
        img.style.opacity=String(base*(1-.67*mix))
        paper.style.opacity=String(base*mix)
      }else paper.style.opacity=String(base+.065*Math.sin(Math.PI*p))
    }
    return {paper,draw}
  }

  // Only mark a print ready to replay once it is completely outside the
  // reading area. Reversing inside the viewport never unpaints a wet stroke.
  const prints=[...document.querySelectorAll('img.woodcut')]
  const active=new Map(),upward=new WeakMap()
  const quiet=()=>root.classList.contains('still')
  // The map covers the paper. Keep the brush at its current position,
  // even if the image finishes decoding while the atlas is open.
  const atlas=document.getElementById('visitor-atlas')
  function release(img){
    const job=active.get(img)
    if(!job)return
    cancelAnimationFrame(job.frame)
    if(job.resume)atlas.removeEventListener('close',job.resume)
    job.layer?.paper.remove()
    if(job.secondWash)img.style.removeProperty('opacity')
    active.delete(img)
    if(!active.size)root.classList.remove('inking')
  }
  function finish(img){
    release(img)
    img.classList.remove('pending')
  }
  async function enter(img,secondWash=false){
    if(active.has(img)||(!secondWash&&!img.classList.contains('pending')))return
    const job={progress:0,bleed:0,speed:0,secondWash}
    active.set(img,job)
    try{
      await img.decode()
      if(active.get(img)!==job)return
      if(quiet()||document.hidden||!img.naturalWidth)return finish(img)
      let time,lastY
      function resume(){
        if(active.get(img)!==job)return
        if(atlas?.open){
          job.resume=resume
          atlas.addEventListener('close',resume,{once:true})
          return
        }
        job.resume=null
        if(!job.layer){
          try{job.layer=painter(img,secondWash||upward.get(img),secondWash)}
          catch{return finish(img)}
          root.classList.add('inking')
        }
        time=performance.now()
        lastY=scrollY
        job.frame=requestAnimationFrame(frame)
      }
      function frame(now){
        if(atlas?.open)return resume()
        // Skip redundant raster work on high refresh displays.
        if(now-time<14){
          job.frame=requestAnimationFrame(frame)
          return
        }
        const y=scrollY
        advance(job,(now-time)/1000,(y-lastY)/Math.max(320,innerHeight))
        time=now
        lastY=y
        if(job.progress>=1)return finish(img)
        try{job.layer.draw(job)}catch{return finish(img)}
        job.frame=requestAnimationFrame(frame)
      }
      resume()
    }catch{
      // An out-of-date decode must not take a new replay down with it.
      if(active.get(img)===job)finish(img)
    }
  }

  const header=document.querySelector('#site-nav')
  let observer,wasQuiet,inset
  function observe(){
    const next=Math.min(Math.floor(innerHeight/2),Math.round(header.getBoundingClientRect().height))
    if(quiet()||observer&&inset===next)return
    inset=next
    observer?.disconnect()
    observer=new IntersectionObserver((entries,source)=>{
      if(source!==observer)return
      for(const {target:img,isIntersecting,intersectionRatio,boundingClientRect:box} of entries){
        if(!isIntersecting){
          release(img)
          upward.set(img,box.bottom<=inset+1)
          img.classList.add('pending')
        }else if(intersectionRatio>=.16){
          // While the guide is carrying us past a chapter, show its
          // finished print. Exit re-arms the brush for the return trip.
          if(root.classList.contains('ya-flight')||(root.classList.contains('kabuto-route')&&!img.closest('#works')))finish(img)
          else enter(img)
        }
      }
    },{rootMargin:'-'+inset+'px 0px 0px',threshold:[0,.16]})
    prints.forEach(img=>observer.observe(img))
  }

  // At the bottom the harvest often stays on screen even on a phone.
  // Wait for a deliberate return before laying ink over that finished print.
  const harvest=document.querySelector('#contact img.woodcut')
  const journey=document.querySelector('#read-progress')
  let endY
  function returning(){
    if(endY-scrollY<32)return
    window.removeEventListener('scroll',returning)
    if(quiet()||document.hidden||root.classList.contains('ya-flight')||harvest.classList.contains('pending'))return
    const rect=harvest.getBoundingClientRect()
    if(rect.bottom>inset&&rect.top<innerHeight)enter(harvest,true)
  }
  function atEnd(){
    if(!harvest||quiet()||!journey?.classList.contains('finished'))return
    endY=scrollY
    window.addEventListener('scroll',returning,{passive:true})
  }
  journey?.addEventListener('journey-end',atEnd)

  function sync(){
    if(quiet()===wasQuiet)return
    wasQuiet=quiet()
    if(wasQuiet){
      observer?.disconnect()
      window.removeEventListener('scroll',returning)
      observer=null
      prints.forEach(finish)
    }else{
      for(const img of prints)img.classList.add('pending')
      // Let the browser finish the first layout before measuring the header.
      requestAnimationFrame(observe)
      atEnd()
    }
  }
  sync()
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']})
  if(window.ResizeObserver)new ResizeObserver(observe).observe(header)
  else window.addEventListener('resize',observe)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)for(const img of active.keys())finish(img)
  })
})()
