// The guide never owns a click. Its position is a document-space foothold
// at rest. During a guided trip, both canvases travel with the viewport.
;(()=>{
  'use strict'
  const modelURL=document.currentScript.dataset.model
  const $=s=>document.querySelector(s)
  const html=document.documentElement
  const quiet=matchMedia('(forced-colors:active)')
  // site.js resolves OS defaults and explicit visitor choices into .still.
  // The same class stops the guide, the sword and the surrounding scene.
  const touch=matchMedia('(hover:none)')
  const {sin,cos,PI,hypot,abs,min,max,random}=Math
  const clamp=(x,a=0,b=1)=>min(b,max(a,x))
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
  const mix=(a,b,t)=>a+(b-a)*t
  const rect=el=>el.getBoundingClientRect()
  const guide=document.createElement('div')
  guide.id='kabuto'
  guide.hidden=true
  guide.setAttribute('aria-hidden','true')
  guide.innerHTML='<div class="kabuto-shadow"></div><canvas class="kabuto-wake"></canvas><canvas class="kabuto-body"></canvas>'
  document.body.append(guide)
  const shadow=guide.firstChild,wake=shadow.nextSibling
  let body=guide.lastChild
  let ctx

  // Render a small moving surface. Neither drawing buffer spans the viewport.
  const ratio=min(devicePixelRatio||1,touch.matches?1.35:1.75)
  wake.width=600*ratio;wake.height=420*ratio
  let draw,loading=false,broken=false
  const side=touch.matches?336:448
  body.width=body.height=side
  async function atlas(){
    const img=new Image()
    // The sprite sheet is rendered from this rig. Refresh them together.
    img.src='art/kabuto.webp'+new URL(modelURL,document.baseURI).search
    if(img.decode)await img.decode()
    else await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject})
    const replacement=body.cloneNode(false)
    const pen=replacement.getContext('2d')
    if(!pen)throw Error('No canvas')
    body.replaceWith(replacement)
    body=replacement
    guide.dataset.renderer='atlas'
    draw=p=>{
      // The landing strip has open feet, then planted feet and a
      // separate folding sequence. Never reverse the takeoff poses here.
      let index
      if(p.lift>.10&&p.spread<.17)index=36+Math.round(3*clamp((p.look-.18)/1.24))
      else if(p.stroke<1||(!p.lift&&p.brace>0)){
        if(p.spread<.99)index=28+Math.round(7*(1-p.spread))
        else if(p.grip>0)index=24+Math.round(3*p.grip)
        else index=20+Math.floor(p.phase*2/PI)%4
      }else if(p.spread>.96)index=8+Math.floor(p.phase*6/PI)%12
      else if(p.spread>.17)index=clamp(2+Math.round(p.spread*5),3,7)
      else index=p.look>.31?1:p.look<-.31?2:0
      pen.setTransform(1,0,0,1,0,0)
      pen.clearRect(0,0,side,side)
      pen.translate(side/2,side*.61)
      pen.rotate(-.42*sin(p.turn))
      pen.scale(cos(p.turn)<0?-1:1,1)
      pen.drawImage(img,index%4*220,Math.floor(index/4)*220,220,220,-side/2,-side*.61,side,side)
    }
  }
  // Transfer a spare canvas. An unsupported module worker or a failed GL
  // context must leave the original canvas usable for the main-thread rig.
  function flightWorker(){
    if(!window.Worker||!window.OffscreenCanvas||!body.transferControlToOffscreen)return null
    return new Promise(resolve=>{
      let worker,ready=false,stopped=false,busy=false,pending=null,timer
      const surface=body.cloneNode(false)
      function stop(){
        if(stopped)return
        stopped=true
        clearTimeout(timer)
        worker?.terminate()
        pending=null
        if(!ready)return resolve(null)
        delete guide.dataset.thread
        replaceRenderer()
      }
      // One unacknowledged pose and one latest pose. No catch-up queue
      // when a driver stalls, the tab sleeps or the refresh rate changes.
      function render(pose){
        if(stopped)return
        if(busy){pending=pose;return}
        busy=true
        timer=setTimeout(stop,1600)
        try{worker.postMessage(pose)}catch{stop()}
      }
      try{
        worker=new Worker(new URL(modelURL,document.baseURI),{type:'module',name:'Kabuto'})
        worker.onerror=e=>{e.preventDefault();stop()}
        worker.onmessageerror=stop
        worker.onmessage=({data})=>{
          if(stopped)return
          clearTimeout(timer)
          if(data==='lost')return stop()
          if(!ready){
            if(data!=='ready')return stop()
            ready=true
            body.replaceWith(surface)
            body=surface
            guide.dataset.thread='worker'
            resolve(render)
          }else{
            busy=false
            if(pending){const latest=pending;pending=null;render(latest)}
          }
        }
        const canvas=surface.transferControlToOffscreen()
        timer=setTimeout(stop,1800)
        worker.postMessage(canvas,[canvas])
      }catch{stop()}
    })
  }
  function replaceRenderer(){
    // Keep the route and current pose. Losing a GL context halfway down
    // the page must not leave an intercepted Publications link stranded.
    draw=null
    prepare(true)
  }
  async function prepare(fallback=false){
    if(loading||broken)return
    loading=true
    try{
      if(fallback||location.protocol==='file:')await atlas()
      else{
        const opening=html.classList.contains('opening')
        const start=performance.now()
        draw=opening?await flightWorker():null
        if(!draw){
          // A timed-out worker already spent almost half the prelude.
          // Avoid a second slow fetch for the same module before impact.
          if(opening&&performance.now()-start>1500)throw Error('Flight worker timed out')
          const module=await import(modelURL)
          draw=opening?await module.prepareKabuto(body):module.createKabuto(body)
          body.addEventListener('webglcontextlost',()=>{
            replaceRenderer()
          },{once:true})
        }
        guide.dataset.renderer='webgl2'
      }
    }catch{
      try{if(fallback)throw Error();await atlas()}catch{broken=true}
    }
    loading=false
    if(!broken&&!ctx&&!prepareWake())broken=true
    if(broken){
      const interrupted=flight?.route&&goal?.a
      hide()
      if(interrupted)interrupted.scrollIntoView({block:'center',behavior:'instant'})
    }else{
      choose()
      if(goal&&draw)queue()
    }
  }

  // An anchor must have a clear upper edge. The footprint is 52% of the
  // square drawing surface, with the nearest pair of feet at 65% height.
  const anchors=[
    ['.hero-ctas a[href="#works"]','publications',110],
    ['.highlights [data-library=""]','archive',68],
    ['#scene-link','portrait',24],
    ['.study-choices button','research',71],
    ['.study .study-links a:first-child,.study>div>a:first-of-type','paper',76],
    ['#socials a[href*="scholar.google"]','scholar',67],
    ['.expert-actions a[href="#works"]','bibliography',99],
    ['#pub-filters','filter',80],
    ['.pub-result-line','results',82],
    ['#all-publications .paper','article',94],
    ['#news-gallery-open','photos',48],
    ['#top1000 a[href$=".pdf"]','certificate',51],
    ['#contact-form .mail-presets','collaborate',60],
    // Zero-priority ledges are only used when no control fits the viewport.
    ['#hero-title','signature',0],
    ['main .wrap > .section-head, #research .study-title','divider',0]
  ]
  const targets=new Map(),visible=new Set()
  for(const [selector,kind,rank] of anchors)
    for(const a of document.querySelectorAll(selector))targets.set(a,{kind,rank})
  // The outer bristles of the red brushstroke are broken. Leave a
  // margin behind the rear claws, even on the narrowest button.
  function publicationEdge(r){
    const size=innerWidth<=740?102:innerHeight<=820?100:114
    return {x:r.right-size*.35,size}
  }
  function articleEdge(a){
    if(innerWidth<=580){
      const picture=rect(a.querySelector('.paper-print'))
      if(picture.width>90)return {x:picture.right-37,y:picture.top,size:91}
    }
    const title=rect(a.querySelector('h3'))
    return {x:title.left+30,y:title.top-1,size:innerWidth<980?86:96}
  }
  function ledge(a){
    const {kind,rank}=targets.get(a)
    const r=rect(a),w=innerWidth,h=innerHeight
    if(!r.width||!r.height||r.top>h||r.bottom<84)return null
    const small=w<=740
    let x=r.left+r.width*.75,y=r.top,size=small?92:106
    switch(kind){
      case 'signature':
        // Short windows and stacked tablet layouts can put every link
        // below the fold. Rest on the final S of the first line of ink.
        size=small?98:110
        x=r.left+r.width*.82
        y=r.top+(a.classList.contains('text-only')?0:r.height*.106)
        break
      case 'divider':
        // The section numeral sits under the left-hand end of the rule,
        // clear of the painted faces on the right and the title below.
        x=r.left+min(60,r.width*.14)
        break
      case 'publications':
        ({x,size}=publicationEdge(r))
        break
      case 'portrait':{
        const host=rect(a.closest('figcaption'))
        x=r.left+r.width*.5
        y=host.top;size=small?96:104
        if(w>960)return null
        break
      }
      case 'archive':
        y=rect(a.closest('.highlights')).top
        x=r.left+r.width*.43;size=small?89:101
        break
      case 'research':
        if(a.getAttribute('aria-pressed')!=='true')return null
        size=small?78:102
        x=r.right-min(r.width*.26,53)
        break
      case 'paper':{
        const parent=a.parentElement
        const end=rect(parent.lastElementChild)
        if(end.bottom>r.bottom+7||end.right+62>rect(parent).right)return null
        x=end.right+32;y=r.bottom;size=94
        break
      }
      case 'scholar':
        if(a.querySelector('small')||r.width<244)return null
        x=r.right-57;y=r.bottom-1;size=90
        break
      case 'certificate':
      case 'photos':{
        const sibling=a.nextElementSibling
        const next=sibling&&!sibling.hidden?rect(sibling):null
        const limit=next&&next.top<r.bottom?next.left:rect(a.parentElement).right
        if(limit-r.right<64)return null
        x=r.right+31;y=r.bottom;size=90
        break
      }
      case 'filter':
        x=r.left+r.width*.81;size=small?74:90
        break
      case 'results':
        if($('#pub-feedback')?.textContent.trim())return null
        x=r.right-34;y=r.bottom-1;size=small?77:89
        break
      case 'article':{
        if(a.hidden)return null
        const edge=articleEdge(a)
        x=edge.x;y=edge.y;size=edge.size
        break
      }
      case 'collaborate':
        x=r.right-min(r.width*.12,62);size=78
        break
    }
    if(y<max(116,rect($('#site-nav')).bottom+size*.31)||y>h-16||x<size*.28||x>w-size*.28)return null
    return {a,kind,x,y:y+scrollY,size,score:rank-abs(y/h-.51)*45}
  }

  // A warm diffuse halo below the wings and a tighter edge light above
  // the shell. Reuse the same small sprite for sparks and the landing.
  const radiance=document.createElement('canvas')
  radiance.width=radiance.height=128
  function prepareWake(){
    // Let the renderer establish its graphics channel before asking for
    // two more contexts. The small static sprite is read on every frame.
    ctx=wake.getContext('2d')
    const pen=radiance.getContext('2d',{willReadFrequently:true})
    if(!ctx||!pen)return false
    ctx.setTransform(ratio,0,0,ratio,300*ratio,210*ratio)
    const heat=pen.createRadialGradient(64,64,0,64,64,64)
    for(const [at,color] of [[0,'#fff8c9'],[.26,'#ffda69df'],[.53,'#ffb82f72'],[1,'#ff941000']])
      heat.addColorStop(at,color)
    pen.fillStyle=heat
    pen.fillRect(0,0,128,128)
    return true
  }
  function glow(x,y,r,alpha){
    ctx.globalAlpha=clamp(alpha)
    ctx.drawImage(radiance,x-r,y-r,r*2,r*2)
  }

  // Short strands of gold leaf and fine amber dust. Particles stay in
  // document coordinates while the drawing window follows the insect.
  const ribbons=[['#ffa919',.23,9,1],['#bb6810',.84,1.5,-1],['#ffdc69',1,2.5,1]]
  const threads=[],motes=[],lifetime=.62
  function emit(x,y,angle,now,burst=false){
    const tail=threads[threads.length-1]
    if(!burst&&tail&&hypot(x-tail.x,y-tail.y)<2.4)return
    if(!burst)threads.push({x,y,t:now})
    for(let i=0;i<(burst?7:2);i++){
      const dir=burst?random()*PI+PI:angle+PI+(random()-.5)*1.6
      const speed=burst?34+random()*63:18+random()*45
      motes.push({x,y,t:now,vx:cos(dir)*speed,vy:sin(dir)*speed,
        gold:random()>.19,r:.66+(burst ? .81 : 1.63)*random(),life:.34+random()*.41,shine:random()>.68})
    }
  }
  let restingGlow=0
  function trail(x,y,now,size,spread,attention=0){
    // The halo is local to the guide. Once the last particle fades, a
    // glance moves the insect but leaves the light underneath unchanged.
    const still=!spread&&!attention&&!threads.length&&!motes.length
    // Keep the full trail until the final particle has disappeared.
    // Limit compositing of the remaining halo to its painted bounds.
    const tight=!flight&&!spread&&!threads.length&&!motes.length
    if(tight!==wake.classList.contains('halo-only'))wake.classList.toggle('halo-only',tight)
    if(still&&restingGlow===size)return
    restingGlow=still?size:0
    ctx.clearRect(-300,-210,600,420)
    while(threads.length&&now-threads[0].t>lifetime)threads.shift()
    ctx.save()
    ctx.translate(-x,-y)
    const cy=y-size*.157
    const strength=spread*(.92+.08*sin(12*now))
    glow(x,cy,size*(.34+.18*spread),.3+.66*strength)
    if(attention){
      const tip=x-size*.226
      glow(tip,cy-size*.03,17,attention*(.68+.15*sin(now*8)))
      glow(x+size*.06,cy,size*.28,attention*.54)
    }
    if(spread>.1){
      // Flecks revolve in two planes behind the elytra, tight to the aura.
      for(let i=0;i<8;i++){
        const a=now*(i%2?3.1:-2.3)+i*2.4
        const px=x+size*.31*cos(a),py=cy+size*(.16*sin(a)+.07*cos(a+i))
        const s=.5+.5*cos(10*now+i)
        glow(px,py,4+6*s,strength)
        ctx.fillStyle='#fffae2'
        ctx.globalAlpha=strength*(.4+.6*s)
        ctx.fillRect(px-.65,py-1.8,1.3,3.6)
        ctx.fillRect(px-1.8,py-.65,3.6,1.3)
      }
    }
    ctx.lineCap='round'
    if(threads.length>1){
      for(const [color,opacity,width,bend] of ribbons){
        ctx.strokeStyle=color
        let last
        for(const q of threads){
          const age=(now-q.t)/lifetime,amount=1-age
          const py=q.y+bend*sin(age*8.6)*age*13
          if(last){
            ctx.globalAlpha=amount*opacity
            ctx.lineWidth=width*amount
            ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(q.x,py);ctx.stroke()
          }
          last={x:q.x,y:py}
        }
      }
    }
    for(let i=motes.length-1;i>=0;i--){
      const m=motes[i],dt=now-m.t,f=dt/m.life
      if(f>=1){motes.splice(i,1);continue}
      const u=m.x+m.vx*dt,v=m.y+m.vy*dt+73*dt*dt,r=m.r*(1-f*.72)
      ctx.globalAlpha=(1-f*f)*.96
      ctx.fillStyle=m.gold?'#ffbf36':'#ad5c03'
      ctx.beginPath();ctx.arc(u,v,r,0,2*PI);ctx.fill()
      if(m.gold&&m.shine){
        const b=r*(1.9+1.25*sin(21*dt))
        glow(u,v,b*2.6,(1-f*f)*.82)
        ctx.fillStyle='#ffc44a'
        ctx.beginPath()
        ctx.moveTo(u,v-1.6*b);ctx.lineTo(u+r*.4,v-r*.39);ctx.lineTo(u+b,v)
        ctx.lineTo(u+r*.4,v+r*.4);ctx.lineTo(u,v+1.6*b);ctx.lineTo(u-r*.4,v+r*.4)
        ctx.lineTo(u-b,v);ctx.lineTo(u-r*.4,v-r*.4);ctx.fill()
        ctx.fillStyle='#fff5b0';ctx.fillRect(u-r*.43,v-r*.43,r*.86,r*.86)
      }
    }
    ctx.restore()
  }
  let goal=null,flight=null,loc=null,pose=null,frame=0,rest=0,settle=0,scrollFrame=0,last=0
  let phase=0,heading=PI,glance=0,spin=0,landedAt=0,visits=0,watchUntil=0,resize=0
  const now=()=>performance.now()*.001
  const overlays=['#chatbot-widget','#sound-panel'].map($).filter(Boolean)
  function blocked(){
    return document.hidden||quiet.matches||html.matches('.still,.escorting,.ya-flight')||
      !!$('dialog[open],#read-progress.finished')||overlays.some(el=>!el.hidden)
  }
  function hide(){
    if(guide.hidden&&!flight&&!goal)return
    cancelAnimationFrame(frame)
    clearTimeout(rest)
    frame=rest=0
    guide.hidden=true
    finishRoute()
    restAttention()
    delete guide.dataset.entrance
    document.body.classList.remove('kabuto-flying')
    goal=flight=loc=null
    threads.length=motes.length=0
    restingGlow=0
    ctx?.clearRect(-300,-210,600,420)
    last=landedAt=nextPose=0
  }
  // When two prints trade places within the same viewport, keep the guide
  // on its path instead of launching from the edge again. Particle positions
  // and the in-flight origin use document coordinates, just like the perch.
  let guideScroll=scrollY
  function followPrint(){
    const delta=scrollY-guideScroll
    guideScroll=scrollY
    if(!delta||!loc||goal?.kind!=='article'||flight?.route||flight?.entry||
       innerWidth>580)return
    const top=goal.y-scrollY
    if(top>=58&&top<innerHeight+90)return
    const y=top+delta
    if(y<100||y>=innerHeight-20)return
    const row=document.elementFromPoint(goal.x,y+16)?.closest('#all-publications .paper')
    if(!row||row===goal.a||!targets.has(row))return
    const target=ledge(row)
    if(!target||hypot(target.y-goal.y-delta,target.x-goal.x)>goal.size*.23)return
    const dy=target.y-goal.y
    goal=target
    if(flight&&flight.start!==loc)flight.start.y+=dy
    loc.y+=dy
    for(const q of threads)q.y+=dy
    for(const m of motes)m.y+=dy
    if(!flight){
      // The ledge under the feet changed. Look up and settle the claws.
      const t=now()
      glance=t
      spin=t+1.48
      watchUntil=t+10
      queue()
    }
  }
  function position(){
    if(loc)guide.style.transform='translate3d('+loc.x.toFixed(2)+'px,'+(loc.y-scrollY).toFixed(2)+'px,0)'
  }
  function queue(){
    clearTimeout(rest)
    if(!frame)frame=requestAnimationFrame(tick)
  }
  // One continuous flight. The fixed canvas sits above the parting panels
  // just for the entrance. Use the same CSS clocks as the pen and falcon,
  // including a delayed wing atlas and the cold-start timing correction.
  const stage=$('.opening-panels'),bird=$('.hayabusa')
  const portraitFirst=matchMedia('(min-height:calc(315px + 127vw))')
  const publications=$('.hero-ctas a[href="#works"]')
  function joinOpening(){
    if(flight?.entry||!stage?.getAnimations||!bird?.getAnimations||!publications)return
    if(goal)hide()
    if(!draw)return prepare()
    const depart=stage.getAnimations().find(a=>a.animationName==='depart')
    const approach=bird.getAnimations().find(a=>a.animationName==='approach')
    if(!depart||!approach||depart.playState==='finished')return
    const timing=approach.effect.getTiming()
    // Do the first buffer upload and shader work while the mark is still
    // being painted. The guide remains transparent until the impact.
    guide.dataset.state='waiting'
    guide.dataset.target='publications'
    guide.dataset.entrance='ready'
    guide.style.opacity='0'
    guide.hidden=false
    draw({turn:0,spread:1,phase:1,reach:1})
    goal={a:publications,kind:'publications'}
    flight={entry:true,depart,approach,delay:timing.delay,duration:timing.duration,
      beats:parseFloat(getComputedStyle(bird).getPropertyValue('--beats'))||5,
      drop:0,origin:rect(stage),width:innerWidth,height:innerHeight}
    glance=landedAt=visits=phase=0
    last=now()
    queue()
  }
  // t=0 is the first contact at the measured ledge. The legs extend
  // during braking, then absorb the load with the tarsi pinned. Let the
  // last pair grip and stop the wing stroke before stowing the wing tips.
  function touchdown(t){
    const grip=clamp(t/.34)
    const brace=smooth((t+.27)/.25)-1.14*smooth((t-.045)/.23)+.14*smooth((t-.275)/.17)
    const stroke=1-smooth((t+.095)/.31)
    const fold=smooth((t-.43)/.60)
    return {grip,brace,stroke,fold,contact:t>=0,done:fold>=1}
  }
  function formation(f,delta){
    const w=innerWidth,h=innerHeight
    const open=html.classList.contains('opening')
    if(open){
      if(w!==f.width||h!==f.height){
        f.origin=rect(stage);f.width=w;f.height=h
      }
      const sinceImpact=((f.depart.currentTime||0)-fjpmImpact)*.001
      if(sinceImpact<0)return null
      if(!f.launched){
        f.launched=true
        // A delayed paint must still start at the seal. Blend back onto the
        // shared clock before the falcon banks, keeping both flights in sync.
        f.lag=max(0,sinceImpact-.032)
        document.body.classList.add('kabuto-flying')
        guide.dataset.state='flying'
        guide.dataset.entrance='burst'
      }
      const age=sinceImpact-f.lag*(1-smooth((sinceImpact-f.lag)/.95))
      const a=clamp(((f.approach.currentTime||0)-f.delay)/f.duration)
      const r=rect(bird)
      const button=rect(publications)
      // Measure the button after its own entrance transform. Re-check on
      // resize and through the final descent, even if it starts offscreen.
      const small=w<=740,above=small&&!portraitFirst.matches
      const nav=rect($('#site-nav')).bottom
      goal={a:publications,kind:'publications',y:button.top+scrollY,...publicationEdge(button)}
      const peak=clamp(w*.145,small?119:132,195)
      const flare=smooth(age/.38),rise=1-(1-clamp(age/.78))**2
      const rendezvous=smooth(a/.166)
      const cx=f.origin.left+f.origin.width/2,cy=f.origin.top+f.origin.height/2
      const hover=sin(age*6.2)*6*rise
      // The initial upstroke comes out of the brightest point of the seal.
      // Give the beetle a small arc to wait in if the bird is still loading.
      const east=cx+min(w*.228,310)*rise+hover
      const north=cy-min(h*(small ? .09 : .218),210)*rise+hover
      const wing=peak*(.68+.18*smooth(a/.55))
      // Once the bird banks, descend in the channel between the title and
      // portrait. On a phone, use the outer margin beside the bird.
      const bank=smooth((a-.26)/.45)
      const offset=above?mix(.46,.29,bank):small?mix(.28,.11,bank):mix(.41,-.24,bank)
      // Follow the bank with a slight lag. Keep short phones in the gap
      // below the buttons, out of the name and close to the bird.
      const sail=sin(PI*smooth((a-.29)/.48))
      const beat=sin(2*PI*(a*f.beats-.12))*sail
      const flankX=clamp(r.left-wing*offset,wing*.44,w-wing*.44)+wing*sail*(small ? .11 : .07)
      const lane=above?max(button.bottom+wing*.23,r.top+wing*.08):r.bottom+wing*.27
      const flankY=clamp(lane+wing*(.038*beat+.06*sail),nav+wing*.4,h-wing*.4)
      if(a>=.125&&guide.dataset.entrance==='burst')guide.dataset.entrance='paired'
      f.x=mix(east,flankX,rendezvous)
      f.y=mix(north,flankY,rendezvous)+scrollY
      f.size=mix(peak*(.18+.9*flare),wing,rendezvous)
      f.rise=rise;f.fade=smooth(age/.16);f.spread=smooth(age/.29)
      f.pivot=smooth((age-.245)/.65)
      f.above=above
      // Break away 1.12 s before the final glide ends, independent of
      // the number of shared wingbeats in sumi.css.
      f.drop=max(0,1.12-(1-a)*f.duration*.001)
      f.bank=.18*beat;f.sail=sail
      // CSS seconds and WAAPI milliseconds can round to opposite sides
      // of the last keyframe. Never freeze while the painting fades in.
      if(a>=1-1e-6){
        f.coast=(f.coast||0)+delta
        f.drop+=f.coast
      }
    }else{
      f.drop+=delta
    }
    const duration=1.81,remaining=duration-f.drop
    const u=clamp(f.drop/duration),q=smooth(u),arc=sin(PI*u)
    const landing=touchdown(-remaining)
    const airborne=smooth(remaining/.45)
    const wing=f.spread*(1-landing.fold)
    const size=mix(f.size,goal.size,q)+arc*(w<=740?19:47)*airborne
    // Stay to the left of the portrait, turn into the link, then flare.
    const stacked=w<=740
    const bend=stacked?(f.above?-28:-46):min(41,w*.04)
    // Finish horizontal braking a moment before the forelegs catch.
    const across=stacked&&!f.above?smooth(u/.966):smooth((u-.33)/.636)
    const flare=smooth((u-.69)/.18)*smooth(remaining/.205)
    const down=stacked&&!f.above?q:smooth(u/.71)
    const x=clamp(mix(f.x,goal.x,across)+bend*arc*airborne*sin(u*PI+.39),size*.43,w-size*.43)
    const y=mix(f.y,goal.y-goal.size*.15,down)+size*.15+
      arc*airborne*((f.above?-42:stacked?9:-6)+4*sin(u*4*PI))-flare*7.5
    const steer=stacked?(f.above?-1.96:2.1):.88*(1-smooth((u-.26)/.5))
    const turn=PI*f.pivot+.38*sin(PI*f.rise)+.27*f.pivot*(1-q)+arc*steer*airborne
    if(u>.08&&guide.dataset.entrance==='paired')guide.dataset.entrance='descent'
    return {x,y,size,turn,tilt:(.42+.18*arc+.065*f.sail)*f.spread*airborne,
      roll:(.42*sin(PI*2*u)+f.bank-.46*sin(PI*f.pivot))*airborne,
      reach:smooth((remaining-.27)/.33),spread:wing,landing,
      fade:f.fade,height:airborne}
  }
  function go(dest,hop=false){
    delete guide.dataset.entrance
    if(dest.a!==publications)restAttention()
    const from=loc&&loc.y-scrollY>65&&loc.y-scrollY<innerHeight+60?loc:null
    const t=now(),w=innerWidth,h=innerHeight
    const airborne=!!from&&!!flight
    // In a narrow layout the first link can be underneath the portrait.
    // Approach along its lower edge to leave the face unobstructed.
    const portrait=dest.kind==='portrait'
    const signature=dest.kind==='signature'
    const sign=signature||dest.x<w*.63?1:-1
    const far=clamp(dest.x+sign*min(w*.47,480),27,w-27)
    const start=from||{x:far,y:scrollY+clamp(dest.y-scrollY-(signature?-94:portrait?22:h*.32),148,h-85),size:dest.size*1.04}
    const length=hypot(dest.x-start.x,dest.y-start.y)
    if(!from){
      heading=sign===1?PI:0
      guide.style.opacity='0'
    }
    goal=dest
    guideScroll=scrollY
    guide.dataset.target=dest.kind
    guide.dataset.state='flying'
    document.body.classList.add('kabuto-flying')
    const lift=from&&!airborne ? .41 : 0
    // Allow the compositor to present the initial layer before movement.
    flight={start,elapsed:from?0:-.08,from:!!from,lift,hop,side:sign,angle:heading,
      duration:(hop?1.28:1.83+min(.92,length*.0016))+(from?0:.61),
      peak:clamp(dest.size*(hop?1.27:1.96),90,touch.matches?165:212),
      height:signature?16:portrait?23:hop?51:min(125,h*.145)}
    glance=0
    landedAt=0
    last=t
    guide.hidden=false
    queue()
  }
  // Lift -> bank -> flare -> touch down -> retract. A little crosswind and
  // a moving centre of mass keep the flight arc from feeling like a tween.
  function trajectory(f,dt){
    const u=clamp((dt-f.lift)/f.duration)
    const q=smooth(u),arc=sin(PI*u),pre=f.lift?smooth(dt/.5):1
    const drop=smooth((u-.86)/.14)
    const sway=arc*(f.hop?7:17)*sin(2*PI*u+.35)
    const dx=goal.x-f.start.x
    const x=mix(f.start.x,goal.x,q)+f.side*sway
    const ceiling=max(0,min(f.height,mix(f.start.y,goal.y,q)-scrollY-139))
    const y=mix(f.start.y,goal.y,q)-ceiling*arc+
      arc*(f.hop?3:9)*sin(4*PI*u+.58)-pre*(1-drop)*smooth((u-.67)/.2)*11
    const size=mix(f.start.size,goal.size,q)+(f.peak-goal.size)*arc
    const remaining=f.duration+f.lift-dt
    const landing=touchdown(-remaining)
    if(dt<f.lift)landing.grip=1-smooth((dt-.25)/.16)
    const spread=pre*(1-landing.fold)
    const reach=smooth(u/.13)*smooth((remaining-.27)/.33)
    const yaw=abs(dx)<20?f.angle:dx<0?PI:0
    const bank=sin(PI*u*2)*arc
    let turn=f.angle+Math.atan2(sin(yaw-f.angle),cos(yaw-f.angle))*smooth(u/.43)
    turn+=(dx<0?1:-1)*(.51*arc+.21*bank)
    if(u>.66)turn+=Math.atan2(sin(PI-turn),cos(PI-turn))*smooth((u-.66)/.34)
    const tilt=(arc*.56+spread*.045)*smooth(remaining/.42)
    return {x,y,size,turn,tilt,roll:bank*.49,reach,spread,landing,
      fade:f.from?1:max(.01,smooth(dt/.36)),height:arc}
  }
  // A foot stays planted while the head tracks the pointer. Keyboard
  // focus aims at the middle of the link. Touch starts the same response
  // on contact, with no hover timeout or second tap required.
  const mast=$('#site-nav')
  const senses={over:false,focus:false,touch:false,x:0,y:0,strength:0,yaw:0,pitch:0,onset:0}
  const attending=()=>senses.over||senses.focus||senses.touch
  function restAttention(){
    senses.over=senses.focus=senses.touch=false
    senses.strength=senses.yaw=senses.pitch=0
    delete guide.dataset.sense
  }
  function sense(){
    if(!goal||flight||blocked())return
    if(goal.a!==publications){
      // Return from a secondary landmark when the visitor calls the guide.
      const ledgeHere=attending()&&ledge(publications)
      if(ledgeHere)go(ledgeHere)
      return
    }
    const t=now()
    if(attending()){
      if(!guide.dataset.sense)senses.onset=t
      guide.dataset.sense=senses.touch?'touch':senses.over?'pointer':'keyboard'
      watchUntil=t+10
      glance=0
    }else delete guide.dataset.sense
    spin=t+1.22
    queue()
  }
  function attend(e){
    if(flight?.route||html.classList.contains('opening'))return
    if(e.type==='focus')senses.focus=!senses.over&&!senses.touch
    else if(e.type==='blur')senses.focus=false
    else if(e.type==='pointerleave'||e.type==='pointercancel')senses.over=senses.touch=false
    else if(e.type==='pointerup')senses.touch=false
    else{
      if(e.pointerType==='touch'){
        if(e.type!=='pointerdown')return
        senses.touch=true
      }else senses.over=true
      const r=rect(publications)
      senses.x=clamp(2*(e.clientX-r.left)/r.width-1,-1,1)
      senses.y=clamp((e.clientY-r.top)/r.height)
    }
    if(!senses.over&&!senses.touch){senses.x=0;senses.y=.5}
    sense()
  }
  for(const type of ['pointerenter','pointermove','pointerdown','pointerup','pointercancel','pointerleave','focus','blur'])
    publications?.addEventListener(type,attend,{passive:true})
  function listenPose(t,dt){
    const k=1-Math.exp(-dt*10)
    senses.strength=mix(senses.strength,attending()?1:0,k)
    senses.yaw=mix(senses.yaw,senses.x,k)
    senses.pitch=mix(senses.pitch,senses.y,k)
    const age=t-senses.onset,a=senses.strength
    const flick=Math.exp(-age*2.1)*sin(age*19)
    return {
      // A quick sweep, a raised head, then a smaller independent search.
      feel:a*(.58+.65*flick+.18*sin(7.7*age)),
      look:a*(.8+.56*senses.yaw+.12*sin(4.3*age)),
      lift:a*(.63+.24*senses.pitch+.09*cos(age*6)),
      attention:a,brace:a*(.63+.22*flick)
    }
  }

  // The guide and the page share one clock. Keep the insect and wake in
  // viewport space during travel, then return to a document-space perch.
  const filters=$('#pub-filters'),resultLine=$('#works .pub-result-line')
  function routeTarget(){
    const a=$('#all-publications .paper:not([hidden])')||resultLine
    if(!a)return null
    return {a,kind:a===resultLine?'results':'article'}
  }
  function finishRoute(){
    if(!guide.dataset.route)return
    delete guide.dataset.route
    html.classList.remove('kabuto-route')
  }
  function releaseRoute(){
    if(!flight?.route)return
    hide()
    clearTimeout(settle)
    settle=setTimeout(choose,250)
  }
  function beginRoute(e){
    if(e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||
       !draw||blocked()||html.classList.contains('opening')||!filters)return
    if(flight?.route){e.preventDefault();return}
    const dest=routeTarget()
    if(!dest)return
    const link=e.currentTarget,r=rect(link)
    if(!r.width||r.bottom<0||r.top>=innerHeight)return
    // Keep the anchor shareable and Back available. If history is
    // restricted, leave navigation entirely to the original link.
    if(location.hash!==link.hash){
      try{history.pushState(history.state,'',link.hash)}catch{return}
    }
    e.preventDefault()
    const t=now(),y=scrollY
    const near=loc&&!guide.hidden&&loc.y>y+58&&loc.y<y+innerHeight&&Number(guide.style.opacity)>.1
    const from=near?{...loc,y:loc.y-y}:{...publicationEdge(r),y:max(r.top,rect(mast).bottom+28)}
    const distance=abs(rect(dest.a).top-innerHeight*.32)
    clearTimeout(settle)
    delete guide.dataset.entrance
    const active=!!flight&&!!near
    flight={route:true,elapsed:0,start:from,angle:near?heading:PI,fromScroll:y,lastY:y,
      lift:active ? .16:.39,fromPose:near?pose:null,
      travel:clamp(1.18+distance/9300,1.3,2.05)}
    goal=dest
    guide.dataset.route='launch'
    document.dispatchEvent(new Event('kabuto-launch'))
    guide.dataset.state='flying'
    guide.dataset.target=goal.kind
    guide.hidden=false
    document.body.classList.add('kabuto-flying')
    html.classList.add('kabuto-route')
    restAttention()
    spin=glance=landedAt=visits=0
    last=t
    queue()
  }
  for(const a of [publications,$('.mast nav a[href="#works"]'),$('.expert-actions a[href="#works"]')])
    a?.addEventListener('click',beginRoute)
  // Input always wins over the animated trip, including a swipe during
  // takeoff, keyboard navigation and the browser's own history controls.
  for(const type of ['wheel','touchstart','pointerdown','popstate','hashchange'])
    window.addEventListener(type,releaseRoute,{passive:true})
  window.addEventListener('keydown',e=>{
    if(!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.repeat&&e.key!=='Shift')releaseRoute()
  })
  function guidePapers(f){
    const w=innerWidth,h=innerHeight
    const dt=f.elapsed,pre=smooth(dt/f.lift)
    const u=clamp((dt-f.lift)/f.travel)
    const travel=smooth(u),remaining=f.lift+f.travel+.48-dt
    const drop=1-smooth(remaining/.84),arc=sin(PI*travel)
    const landing=touchdown(-remaining)
    const phaseName=landing.fold>0?'fold':landing.contact?'grip':drop>0?'approach':u>0?'lead':'launch'
    if(phaseName!==guide.dataset.route)guide.dataset.route=phaseName

    // Re-measure as late fonts, the address bar and the paper prints
    // change the layout. Never change the current filter, sort or list.
    const r=rect(goal.a),bar=rect(mast).bottom
    const margin=bar+14
    // Fit the whole toolbar on wide screens. If it wraps, start at the
    // results count so the first illustration and title stay together.
    const toolbar=margin+r.top-rect(filters).top
    const compact=margin+r.top-rect(resultLine).top
    const offset=goal.kind==='article'
      ?(toolbar<h*.48?toolbar:compact)
      :min(max(margin+50,h*.53),toolbar)
    const destY=clamp(r.top+scrollY-offset,0,max(0,html.scrollHeight-h))
    const next=mix(f.fromScroll,destY,travel)
    const perch=goal.kind==='article'?articleEdge(goal.a):{x:r.right-34,y:r.bottom-1,size:84}
    goal.x=perch.x;goal.y=perch.y+scrollY;goal.size=perch.size
    const start=f.start
    const rise=smooth((dt-f.lift*.84)/.65)
    const cruise=clamp(h*.46,min(bar+54,h-46),h-46)
    const lane=w<=740 ? .74:.61
    const cx=w*(lane+.105*sin(1.75*PI*travel-.46))
    const cy=cruise+sin(2*PI*travel)*min(51,h*.06)-24*arc
    const startY=start.y-min(55,max(0,start.y-bar-54))*sin(PI*rise)
    const x=mix(mix(start.x,cx,rise),goal.x,1-smooth((remaining-.07)/.77))
    const y=mix(mix(startY,cy,rise),goal.y-next,drop)-sin(PI*drop)*31
    const size=mix(mix(start.size,w<=740?136:178,rise),goal.size,drop)
    // Turn into the current of the page, bank, and brake over the title.
    const coast=1-drop
    const turn=mix(f.angle,PI+1.86,rise)-1.86*drop+.46*sin(PI*2*travel)*coast
    const tilt=(.47+.14*arc)*rise*coast,roll=rise*coast*(-.35*cos(2*PI*travel))
    const reach=rise*smooth((remaining-.27)/.33)
    const old=f.fromPose
    const spread=mix(old?.spread||0,1,pre)*(1-landing.fold)
    if(dt<f.lift){
      landing.grip=(old?.grip??1)*(1-smooth((pre-.42)/.51))
      landing.brace=(old?.brace||0)*(1-pre)-.12*sin(PI*pre)
    }
    if(abs(next-scrollY)>.5)window.scrollTo(0,next)
    const moved=scrollY-f.lastY
    if(moved){
      for(const q of threads)q.y+=moved
      for(const m of motes)m.y+=moved
      f.lastY=scrollY
    }
    if(u>=1&&!f.arrived){
      f.arrived=true
      const label=goal.a.querySelector('h3')||goal.a
      if(!label.hasAttribute('tabindex')){
        label.tabIndex=-1
        label.addEventListener('blur',()=>label.removeAttribute('tabindex'),{once:true})
      }
      label.focus({preventScroll:true})
    }
    return {x,y:y+scrollY,size,turn,tilt:mix(old?.tilt||0,tilt,pre),
      roll:mix(old?.roll||0,roll,pre),reach:mix(old?.reach||0,reach,pre),
      feel:mix(old?.feel||0,.95,sin(PI*pre))*(1-pre),look:(old?.look||0)*(1-pre),
      lift:(old?.lift||0)*(1-pre),spread,landing,height:rise*coast,fade:1}
  }

  let nextPose=0
  function tick(ms){
    frame=0
    if(!goal||!draw)return
    const t=ms*.001
    // Accumulate fractional frame time. A hard interval test halves the
    // rate on 60 Hz touchscreens and locks a 144 Hz display to 48 fps.
    const interval=flight||guide.dataset.sense?1/60:.04
    if(t+.001<nextPose){queue();return}
    nextPose=max(t,nextPose+interval)
    if(nextPose===t)nextPose+=interval
    // A cold GPU or a long layout task should never advance the flight
    // by hundreds of milliseconds between two consecutive frames.
    const elapsed=max(0,t-last)
    const delta=min(elapsed,flight?.entry ? .12 : .055)
    last=t
    let size=goal.size,turn=heading,tilt=0,roll=0,spread=0,reach=0,feel=0,look=0,breath=0
    let height=0,alpha=1,grip=1,brace=0,stroke=1,lift=0,attention=0
    if(flight){
      const f=flight
      // Navigation must complete on time even with a low frame rate.
      // Only cap the angular step, so a slow frame cannot delay a link.
      if(!f.entry)f.elapsed+=elapsed
      const p=f.route?guidePapers(f):f.entry?formation(f,delta):trajectory(f,max(0,f.elapsed))
      if(f.route){feel=p.feel;look=p.look;lift=p.lift}
      if(!p){
        // The guide is prewarmed and fully transparent during the brush.
        // Sleep until the last few frames before the burst, then follow
        // the same door clock even if a slow stroke has shifted it.
        const wait=f.entry?fjpmImpact-(f.depart.currentTime||0)-90:0
        if(wait>24)rest=setTimeout(queue,wait)
        else queue()
        return
      }
      loc={x:p.x,y:p.y,size:p.size}
      size=p.size;turn=p.turn;tilt=p.tilt;roll=p.roll;spread=p.spread;reach=p.reach;height=p.height;alpha=p.fade
      grip=p.landing.grip;brace=p.landing.brace;stroke=p.landing.stroke
      // The independent leg drift repeats every ten wingbeats.
      phase=(phase+min(delta,.045)*(touch.matches?47:63)*(.64+spread*.36))%(PI*20)
      heading=turn
      if(height>.055){
        const angle=Math.atan2(-sin(turn),cos(turn))
        emit(loc.x-size*.13*cos(turn),loc.y-size*(.159-.11*sin(turn)),angle,t)
      }
      if(p.landing.contact&&!f.contact){
        f.contact=true
        if(f.entry)guide.dataset.entrance='grip'
        emit(goal.x,goal.y-2,0,t,true)
      }
      if(f.entry&&p.landing.fold>0&&guide.dataset.entrance==='grip')guide.dataset.entrance='fold'
      if(p.landing.done){
        landedAt=t
        finishRoute()
        delete guide.dataset.entrance
        guide.dataset.state='landed'
        document.body.classList.remove('kabuto-flying')
        flight=null
        heading=PI
        spin=t+1.3
        watchUntil=t+10+random()*4
        if(goal.a===publications&&attending())sense()
      }
    }else{
      const a=t-landedAt
      const b=glance?clamp((t-glance)/1.46):0
      const gesture=sin(PI*b)**2
      feel=gesture*sin(11*b)
      look=gesture*sin(5.3*b)
      breath=sin(a*3.7)*(.38+gesture*.44)
      if(goal.a===publications&&(attending()||senses.strength>.004)){
        const ready=listenPose(t,delta)
        feel=ready.feel;look=ready.look;brace=ready.brace;lift=ready.lift;attention=ready.attention
      }
      turn=PI+look*.1*(1-attention)
      loc={x:goal.x,y:goal.y,size}
    }
    position()
    guide.style.opacity=alpha.toFixed(2)
    const scale=size/256
    body.style.transform='scale('+scale.toFixed(4)+')'
    shadow.style.transform='translate(-50%,-50%) translateY('+(height*size*.15).toFixed(1)+'px) scale('+scale.toFixed(4)+')'
    shadow.style.opacity=(.84-height*.78).toFixed(2)
    pose={turn,tilt,roll,reach,phase,spread,feel,look,breath,grip,brace,stroke,lift}
    draw(pose)
    if(flight||threads.length||motes.length||!landedAt||attention||t<spin)
      trail(loc.x,loc.y,t,size,spread*(1-.78*grip),attention)
    if(flight||t<spin||motes.length||threads.length)queue()
    else rest=setTimeout(wakeUp,2000+random()*2200)
  }
  function wakeUp(){
    if(!goal||blocked())return hide()
    const t=now()
    if(goal.a===publications&&attending()){
      spin=t+.56;queue();return
    }
    if(t>=watchUntil&&visits<2){
      // Give a second landmark a turn, but never make the visitor chase
      // the guide back and forth indefinitely on a stationary page.
      const next=ranked().find(p=>p.a!==goal.a&&p.kind!=='portrait'&&hypot(p.x-goal.x,p.y-goal.y)>62)
      if(next){visits++;go(next);return}
      if(!visits&&goal.kind==='publications'){
        const dest={...goal,x:goal.x-goal.size*.65}
        visits++
        go(dest,true);return
      }
    }
    glance=t
    spin=t+1.55
    queue()
  }
  function ranked(){
    const options=Array.from(visible,ledge).filter(Boolean)
    const controls=options.filter(p=>targets.get(p.a).rank>0)
    return (controls.length?controls:options).sort((a,b)=>b.score-a.score)
  }
  function choose(){
    clearTimeout(settle)
    if(blocked()||broken)return hide()
    if(html.classList.contains('opening'))return joinOpening()
    if(flight?.route){
      if(goal.a.hidden)releaseRoute()
      return
    }
    if(flight?.entry&&!flight.launched)hide()
    const list=ranked()
    if(!list.length)return hide()
    if(!draw)return prepare()
    const chosen=list[0]
    if(goal?.a===chosen.a){
      const shift=hypot(goal.x-chosen.x,goal.y-chosen.y)
      if(shift>1){
        goal=chosen
        if(!flight){loc=chosen;position();queue()}
      }
      return
    }
    if(!flight&&goal&&list.some(x=>x.a===goal.a&&
      (x.score>=chosen.score-10||(goal.kind==='article'&&now()<watchUntil))))return
    go(chosen)
  }
  function reconsider(){
    clearTimeout(settle)
    if(blocked())return hide()
    if(html.classList.contains('opening'))return joinOpening()
    if(flight?.route){
      if(goal.a.hidden)releaseRoute()
      return
    }
    if(flight?.entry&&!flight.launched)hide()
    settle=setTimeout(choose,touch.matches?195:145)
  }
  const seen=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting)visible.add(entry.target)
      else visible.delete(entry.target)
    }
    reconsider()
  })
  for(const a of targets.keys())seen.observe(a)
  window.addEventListener('scroll',()=>{
    if(flight?.route)return
    followPrint()
    if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{
      scrollFrame=0
      if(loc&&!flight)position()
      if(loc&&!flight?.route&&!(flight?.entry&&html.classList.contains('opening'))&&
        (loc.y-scrollY<58||loc.y-scrollY>innerHeight+90))hide()
    })
    visits=0
    clearTimeout(settle)
    settle=setTimeout(choose,215)
  },{passive:true})
  window.addEventListener('resize',()=>{
    clearTimeout(resize)
    resize=setTimeout(reconsider,95)
  })
  const gate=new MutationObserver(reconsider)
  gate.observe(html,{attributes:true,attributeFilter:['class']})
  for(const panel of [...overlays,...document.querySelectorAll('dialog')])
    gate.observe(panel,{attributes:true,attributeFilter:['open','hidden']})
  gate.observe($('#read-progress'),{attributes:true,attributeFilter:['class']})
  gate.observe($('#all-publications'),{attributes:true,subtree:true,attributeFilter:['hidden','class']})
  document.addEventListener('visibilitychange',reconsider)
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',reconsider)
  if(quiet.addEventListener)quiet.addEventListener('change',reconsider)
  else quiet.addListener(reconsider)
  document.addEventListener('click',reconsider)
  function curious(e){
    if(!goal||goal.a===publications||flight||!goal.a.contains(e.target)||now()-glance<1.8)return
    glance=now();spin=glance+1.56;queue()
  }
  document.addEventListener('pointerover',curious)
  document.addEventListener('focusin',curious)
  if(html.classList.contains('opening'))reconsider()
})()

