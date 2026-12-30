// The original print remains an ordinary lazy image. All the drawings below
// use its 600 x 400 coordinate system, independent of the displayed size.
;(()=>{
  'use strict'
  const list=document.getElementById('all-publications')
  if(!list||!window.Path2D||!window.IntersectionObserver)return
  const html=document.documentElement
  const touch=matchMedia('(hover: none)')
  const {sin,cos,PI}=Math, turn=2*PI
  const gold='#ffc76c',ivory='#fff5ca',red='#da471c',blue='#a5e5e5',ink='#483529'
  const wave=x=>(1-cos(x*turn))*.5
  const clamp=x=>Math.min(1,Math.max(0,x))
  const cycles=(t,period,shift=0)=>(t/period+shift)%1
  const paths=new Map()
  const path=d=>{
    if(typeof d!=='string')return d
    if(!paths.has(d))paths.set(d,new Path2D(d))
    return paths.get(d)
  }
  function oval(x,y,w,h=w,angle=0){
    const p=new Path2D()
    p.ellipse(x,y,w,h,angle,0,turn)
    return p
  }

  // Only one surface can be active. Precompute paths for the scene once
  // and reuse them throughout the run. No DOM reads on an animation frame.
  function renderer(c,image,sky,print){
    const film=list.readerFilm
    c.lineCap=c.lineJoin='round'
    function fill(d,color,alpha=1){
      c.globalAlpha=clamp(alpha)
      c.fillStyle=color
      if(alpha>0)c.fill(path(d))
    }
    function stroke(d,color,width,alpha=1){
      c.globalAlpha=clamp(alpha)
      c.strokeStyle=color
      c.lineWidth=width
      if(alpha>0)c.stroke(path(d))
    }
    function dot(x,y,r,color,alpha=1){fill(oval(x,y,r),color,alpha)}
    function light(x,y,r,color=gold,alpha=.6){
      if(alpha<=0)return
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,color)
      g.addColorStop(1,color+'00')
      c.globalAlpha=clamp(alpha)
      c.fillStyle=g
      c.fillRect(x-r,y-r,2*r,2*r)
    }
    function clip(d,draw){
      c.save()
      c.clip(path(d))
      draw()
      c.restore()
    }
    function ripple(x,y,r,p,color=ivory){
      stroke(oval(x,y,2+r*p,1+r*p*.22),color,2.4-p,1-p)
    }
    // A small traveling reflection, following a hand-traced edge.
    function trace(d,length,p,color=ivory,width=3,span=45,alpha=.9){
      if(alpha<=0)return
      c.save()
      c.setLineDash([span,length+span])
      c.lineDashOffset=span-p*(length+span)
      stroke(d,color,width*3,alpha*.18)
      stroke(d,color,width,alpha)
      c.restore()
    }
    function sweep(d,x,y,w,h,p,color=ivory,vertical=false){
      const offset=(vertical?x:y)+(vertical?w:h)*p
      const g=vertical?c.createLinearGradient(offset-30,0,offset+30,0):c.createLinearGradient(0,offset-30,0,offset+30)
      for(const [i,a] of [[0,'00'],[.42,'55'],[.47,'bc'],[.52,'ff'],[.58,'4a'],[1,'00']])g.addColorStop(i,color+a)
      clip(d,()=>{
        c.globalAlpha=.8
        c.fillStyle=g
        c.fillRect(x,y,w,h)
      })
    }
    function lens(x,y,r,p){
      const glass=oval(x,y,r)
      clip(glass,()=>{
        const z=x+r*(p*3.8-1.9)
        const g=c.createLinearGradient(z-r*.28,y-r*.14,z+r*.28,y+r*.14)
        g.addColorStop(0,ivory+'00')
        g.addColorStop(.37,ivory+'94')
        g.addColorStop(.51,ivory+'38')
        g.addColorStop(.58,ivory+'78')
        g.addColorStop(1,ivory+'00')
        fill(glass,g)
      })
      light(x+r*cos(p*turn),y+r*sin(p*turn),r*.4+4,ivory,.75)
    }
    function lamp(x,y,r,intensity){
      light(x,y,r*2.9,gold,.28*intensity)
      light(x,y,r*1.15,ivory,.62*intensity)
    }
    function filament(a,b,p,r){
      const x=a[0]+(b[0]-a[0])*p,y=a[1]+(b[1]-a[1])*p
      light(x,y,r,gold,.8)
      dot(x,y,2.7,ivory)
    }
    function mote(x,y,n,spread,t){
      for(let i=0;i<n;i++){
        const p=cycles(t,3.8+i%4,i*.618)
        dot(x+sin(i*17+p*3)*spread,y+spread*(.6-1.5*p),1+i%3*.55,ivory,.85*sin(p*PI))
      }
    }
    function leaf(x,y,p,range){
      c.save()
      c.translate(x+range*.38*sin(p*7),y+p*range)
      c.rotate(p*4)
      c.scale(1,.22+.78*Math.abs(cos(5*p)))
      fill('M0 10Q-7 9-8 3L-7 4-9-2-7-1-7-7-5-6-5-11-3-10 0-16 3-10 5-11 5-6 7-7 7-1 9-2 7 4 8 3Q7 9 0 10Z','#b94a34',sin(p*PI)*.86)
      stroke('M0 14V-10M-5-3 0 2 5-3',ink,1,sin(p*PI)*.8)
      c.restore()
    }
    // Rotate within the original wheel plane, preserving the carved grain.
    function wheel(x,y,a,b,theta){
      c.save()
      c.translate(x,y)
      c.scale(a,b)
      c.clip(oval(0,0,1))
      c.rotate(theta)
      c.globalAlpha=1
      c.drawImage(image,-x/a,-y/b,600/a,400/b)
      c.restore()
    }
    // A traced rigid airframe, independently projected wooden propellers and
    // the restored farm behind them. Opposite motors turn in the same direction.
    const hubs=[[118,17,105,-.42,1],[403,31,96,-.43,-1],[112,106,103,.45,-1],[464,124,115,-.43,1]]
    const frame='M96 36L108 31L109 16L126 12L127 31L139 35L139 44L204 62L216 65L228 55L250 47L275 43L282 48L286 54L308 62L324 71L383 57L383 50L394 46L395 30L410 27L411 46L422 50L420 76L410 81L404 85L386 78L334 92L331 100L401 121L432 130L454 131L456 119L472 116L472 134L481 140L480 166L469 172L467 179L456 182L445 176L438 173L420 164L418 147L342 125L332 140L317 140L329 159L323 176L301 180L274 181L254 165L254 142L224 126L221 113L131 138L130 155L119 159L116 165L104 166L98 158L87 151L87 125L101 117L102 102L121 101L123 119L229 90L137 63L127 67L124 73L112 72L108 65L97 59Z'
    const legs='M229 118Q187 139 171 188L176 190Q192 145 234 123Z M246 128Q212 181 205 211L211 213Q221 182 252 132Z M157 172Q161 171 165 179Q179 191 226 213Q236 215 240 208Q247 207 245 215Q240 225 226 220Q182 200 157 179Z M325 132Q344 160 344 191L350 194Q347 158 332 132Z M312 173L367 201Q378 208 385 194Q383 190 378 192L370 197L316 169Z'
    function rotor(x,y,r,initial,direction,t){
      const angle=initial+direction*turn*19*t
      c.save()
      c.translate(x,y)
      c.transform(1,-.05,.09,.34,0,0)
      fill(oval(0,0,r),ivory,.11)
      const blade=path('M6 -2Q38 -30 86 -25Q110 -19 96 2Q68 29 6 6Z')
      for(let i=3;i>=0;i--){
        c.save()
        c.rotate(angle-i*direction*.14)
        c.scale(r/100,1)
        for(let j=0;j<2;j++){
          fill(blade,'#e3b179',i?.13:.84)
          if(!i){
            stroke(blade,ink,1.65,.81)
            stroke('M12 0Q47 -10 91 -10','#ffe2a5',2,.65)
            stroke('M15 4Q44 5 76 -3','#985d32',1.6,.59)
          }
          c.rotate(PI)
        }
        c.restore()
      }
      c.restore()
      fill(oval(x,y-1,8,4.2),'#bc8245')
      stroke(oval(x,y-1,8,4.2),ink,1.6)
      dot(x-2,y-2,2,ivory,.75)
    }
    drone.underlay=()=>{
      clip('M0 0H600V159L468 197L408 201L373 226L219 236L170 214L83 166L0 149Z',()=>{
        c.globalAlpha=1
        c.drawImage(sky,0,0,600,400)
      })
    }
    function drone(t){
      const rise=wave(t)
      const x=44*sin(turn*t)+19*rise
      const y=18+29*rise+6*sin(3*turn*t)
      const scale=.945-.22*rise
      c.save()
      c.translate(286+x,118+y)
      const bank=-.062*cos(turn*t)
      c.rotate(bank)
      c.scale(scale,scale)
      c.translate(-286,-118)
      clip(frame+' '+legs,()=>{
        c.globalAlpha=1
        c.drawImage(image,0,0,600,400)
      })
      // The front blades hide part of the beams in the static drawing.
      for(const d of ['M130 124L207 103','M349 118L432 144']){
        stroke(d,'#41291f',16)
        stroke(d,'#8e542d',10)
        stroke(d,'#5a3827',7)
      }
      // Ink the continuous struts and runner where the original propeller
      // occluded their joints. They stay attached through the banking turn.
      for(const support of ['M232 121Q182 146 174 189','M248 131Q219 173 208 211',
                            'M159 175Q173 194 224 216Q238 221 242 211',
                            'M327 134Q348 166 347 192','M313 171L368 203Q379 209 382 193']){
        stroke(support,'#342520',6.3)
        stroke(support,'#986539',2.1)
      }
      for(const h of hubs)rotor(...h,t)
      lamp(288,167,6,.68+.29*sin(turn*4*t))
      c.restore()
      return [286+x+scale*(10*cos(bank)-49*sin(bank)),118+y+scale*(49*cos(bank)+10*sin(bank))]
    }

    return film(print.dataset.print,{c,image,ink,red,ivory,gold,blue,PI,turn,sin,cos,wave,
      clamp,cycles,oval,fill,stroke,dot,light,clip,ripple,trace,sweep,lens,lamp,filament,mote,leaf,wheel,drone})

  }

  // Autoplay one visible painting. The site-wide motion switch takes
  // precedence. Keep the remaining illustrations as ordinary lazy images.
  const prints=[...list.querySelectorAll('[data-print]')]
  const reader=document.querySelector('#work-reader')
  // A standalone overview has a static paper background and no shadow layers.
  const canCachePaper=!list.hasAttribute('data-overview')
  let readerTime=0
  const visible=new Set()
  let active,frame,fade,timer,hovered,focused,sky,lastInput=touch.matches?'touch':'mouse'
  const disabled=()=>document.hidden||!list.readerFilm||html.classList.contains('kabuto-route')||
    html.classList.contains('still')||
    document.querySelector('dialog[open]:not(#work-reader)')
  // Some mobile compositors repaint all three layers of the paused paper
  // on every canvas update. Cache that one viewport only after observing
  // sustained slow frames. A short lease lets consecutive prints share
  // a backing store without allocating a new viewport on every swipe.
  let sheet,stock,revision=0,retire=0,align=0
  const narrow=matchMedia('(max-width:740px) and (forced-colors:none)')
  function releasePaper(){
    clearTimeout(retire)
    cancelAnimationFrame(align)
    align=0
    revision++
    if(active)active.slow=0
    if(!sheet)return
    document.body.classList.remove('print-stock')
    sheet.surface.remove()
    sheet.surface.width=sheet.overlay.width=1
    sheet=null
  }
  function realign(){
    align=0
    if(sheet)sheet.paint()
  }
  async function cachePaper(){
    if(sheet)return
    const token=revision
    if(!narrow.matches||html.classList.contains('gilded')||!window.DOMMatrix||
       !Image.prototype.decode||window.visualViewport?.scale>1)return
    const w=innerWidth,h=innerHeight,d=Math.min(2,devicePixelRatio||1)
    if(!w||!h||w*h*d*d>2100000)return
    try{
      if(!stock)stock=Promise.all(['washi.webp','sakura-shadow.svg','paper-light.webp'].map(async name=>{
        const img=new Image()
        img.src='art/'+name
        await img.decode()
        return img
      }))
      const [paper,blossom,light]=await stock
      if(token!==revision||sheet||!active||reader?.open||disabled())return
      const body=document.body,shade=getComputedStyle(body,'::before'),glow=getComputedStyle(body,'::after')
      if(shade.animationPlayState!=='paused'||glow.animationPlayState!=='paused'||
         !shade.backgroundImage.includes('sakura-shadow')||!glow.backgroundImage.includes('paper-light'))return
      const surface=document.createElement('canvas')
      surface.width=Math.round(w*d)
      surface.height=Math.round(h*d)
      // Precompose the translucent ink once. A swipe needs one pattern
      // fill and one blit, with no SVG mask evaluations or style reads.
      const overlay=surface.cloneNode()
      const brush=overlay.getContext('2d')
      const front=surface.getContext('2d',{alpha:false})
      if(!brush||!front)return
      brush.scale(d,d)
      front.scale(d,d)
      function layer(css,img,mask){
        const width=parseFloat(css.width),height=parseFloat(css.height)
        const left=parseFloat(css.left),top=parseFloat(css.top)
        const [x,y]=css.transformOrigin.split(' ').map(parseFloat)
        const m=new DOMMatrix(css.transform==='none'?undefined:css.transform)
        if(![width,height,left,top,x,y].every(Number.isFinite))throw Error('No fixed paper bounds')
        const alpha=Number(css.opacity)
        brush.save()
        brush.translate(left+x,top+y)
        brush.transform(m.a,m.b,m.c,m.d,m.e,m.f)
        brush.translate(-x,-y)
        brush.globalAlpha=alpha
        brush.drawImage(img,0,0,width,height)
        if(mask){
          // Mobile sakura mask from gestures.css, a 100 degree gradient.
          const dx=cos(PI/18),dy=sin(PI/18),half=(width*dx+height*dy)/2
          const fade=brush.createLinearGradient(width/2-dx*half,height/2-dy*half,width/2+dx*half,height/2+dy*half)
          fade.addColorStop(.3,'#0009')
          fade.addColorStop(.85,'transparent')
          brush.globalCompositeOperation='destination-in'
          brush.globalAlpha=1
          brush.fillStyle=fade
          brush.fillRect(0,0,width,height)
        }
        brush.restore()
      }
      layer(shade,blossom,true)
      layer(glow,light,false)
      const grain=front.createPattern(paper,'repeat')
      if(!grain)return
      // Re-align the paper with the text once per scrolling frame. The
      // trees and light remain pinned to the glass as in the CSS version.
      function paint(){
        const offset=scrollY%paper.naturalHeight
        front.save()
        front.translate(0,-offset)
        front.fillStyle=grain
        front.fillRect(0,offset,w,h)
        front.restore()
        front.drawImage(overlay,0,0,w,h)
      }
      paint()
      surface.className='paper-stock'
      surface.setAttribute('aria-hidden','true')
      body.appendChild(surface)
      body.classList.add('print-stock')
      sheet={surface,overlay,paint}
    }catch{stock=null} // The original CSS sheet remains visible.
  }
  list.addEventListener('film-ready',choose)
  function stop(immediate=false){
    const leave=disabled()||reader?.open
    if(leave)releasePaper()
    if(!active)return
    if(!leave){
      revision++
      if(sheet)retire=setTimeout(releasePaper,260)
    }
    const old=active
    active=null
    cancelAnimationFrame(frame)
    old.release?.()
    old.row.classList.remove('is-animating')
    document.body.classList.remove('print-in-motion')
    paths.clear()
    // On WebKit, promptly return the backing store when changing papers.
    let timeout
    function discard(){
      clearTimeout(timeout)
      fade=null
      old.layer.remove()
      old.layer.width=1
    }
    if(immediate)discard()
    else{fade=discard;timeout=setTimeout(discard,235)}
  }
  function skyImage(print){
    if(!sky||(sky.complete&&!sky.naturalWidth)){
      sky=new Image()
      sky.decoding='async'
      sky.src=new URL('terraces.webp',print.querySelector('img').src).href
    }
    return sky
  }
  function start(print){
    if(!print||!visible.has(print)||disabled()){stop();return}
    if(active?.print===print)return
    stop(true)
    fade?.()
    const inReader=!!print.closest('#work-reader')
    if(inReader)releasePaper()
    else clearTimeout(retire)
    const source=print.querySelector('img')
    // A responsive img can have a CSS-pixel intrinsic width that differs
    // from the engraved coordinates. Decode only the active full plate.
    const image=inReader?source:new Image()
    if(!inReader){image.decoding='async';image.src=source.src}
    const row=print.closest('.paper,.reader-print')
    const name=print.dataset.print
    const layer=document.createElement('canvas')
    const run=active={print,layer,row,slow:0}
    layer.className='print-motion'
    layer.setAttribute('aria-hidden','true')
    const landscape=name==='crop-flight'?skyImage(print):null
    // A canceled decode cannot reattach to a different paper.
    const ready=[image,landscape].filter(Boolean).map(img=>{
      if(img.decode)return img.decode()
      if(img.complete)return img.naturalWidth?Promise.resolve():Promise.reject()
      return new Promise((resolve,reject)=>{
        img.addEventListener('load',resolve,{once:true})
        img.addEventListener('error',reject,{once:true})
      })
    })
    Promise.all(ready).then(()=>{
      if(run!==active)return
      if(disabled()||!visible.has(print)||!image.naturalWidth){stop(true);return}
      layer.width=600
      layer.height=400
      const c=layer.getContext('2d',{alpha:false})
      if(!c)throw Error('Painting surface unavailable')
      const draw=renderer(c,image,landscape,print)
      if(!draw)throw Error('Painting unavailable')
      run.release=draw.release
      const duration=9000
      layer.dataset.loopMs=duration
      print.appendChild(layer)
      // Tie phase to elapsed time. A late display tick renders the current
      // pose immediately, never a queue of overdue frames. Cap high-refresh
      // displays, but don't throw away scarce ticks on slower phones.
      const interval=1000/60
      let origin,next,previousTick
      function paint(now){
        if(active!==run)return
        // A nominal 60 Hz tick may arrive every 15–17 ms. Skipping one
        // just to align two clocks turns a 16 ms gap into a visible 32 ms
        // gap. Only rate-limit displays producing faster callbacks.
        const nativeTick=previousTick===undefined||now-previousTick>=13
        if(canCachePaper&&!inReader&&run.slow<6&&previousTick!==undefined){
          run.slow=Math.max(0,run.slow+(now-previousTick>22?1:-1))
          if(run.slow===6)cachePaper()
        }
        previousTick=now
        if(nativeTick||now>=next-2){
          const first=origin===undefined
          if(first)origin=now-(inReader?readerTime:0)
          next=nativeTick?now+interval:Math.max(next+interval,now+interval*.6)
          const elapsed=(now-origin)%duration
          c.save()
          draw(elapsed/duration)
          c.restore()
          if(inReader)readerTime=elapsed
          if(first){
            document.body.classList.add('print-in-motion')
            row.classList.add('is-animating')
          }
        }
        frame=requestAnimationFrame(paint)
      }
      frame=requestAnimationFrame(paint)
    }).catch(()=>{
      if(run!==active)return
      stop(true)
    })
  }
  function choose(){
    clearTimeout(timer)
    timer=0
    if(disabled()){stop(true);return}
    if(reader?.open){start(reader.querySelector('.reader-print'));return}
    const target=lastInput==='keyboard'?focused:lastInput==='mouse'?hovered:null
    if(visible.has(target)){start(target);return}
    let best=null,distance=Infinity
    for(const print of visible){
      if(print.closest('#work-reader'))continue
      const b=print.getBoundingClientRect()
      const shown=Math.min(innerHeight,b.bottom)-Math.max(0,b.top)
      const d=Math.abs((b.top+b.bottom)*.5-innerHeight*.52)
      if(b.width&&shown>=Math.min(b.height*.5,innerHeight*.3)&&d<distance){
        distance=d
        best=print
      }
    }
    start(best)
  }
  function settle(){
    if(!visible.size){
      clearTimeout(timer)
      timer=0
      stop(true)
      return
    }
    if(reader?.open){choose();return}
    // Select from current geometry on a bounded cadence. Restarting this
    // timeout on every scroll starved the renderer during a long swipe.
    if(!timer)timer=setTimeout(choose,lastInput==='touch'?72:55)
  }
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.isIntersecting&&e.intersectionRatio>0)visible.add(e.target)
      else visible.delete(e.target)
    }
    if(active&&!visible.has(active.print))stop(true)
    settle()
  },{threshold:[0,.01,.5]})
  for(const print of prints)observer.observe(print)
  // Reuse the existing renderer and cancel the old decode before a page
  // turn. Only one painting runs, even if the paper behind it is hovered.
  function readerPage(){
    const plate=reader?.querySelector('.reader-print')
    if(!plate)return
    stop(true)
    readerTime=0
    observer.observe(plate)
    if(reader.open)choose()
  }
  reader?.addEventListener('reader-page',readerPage)
  readerPage()

  const painting=el=>el?.closest?.('.paper')?.querySelector('[data-print]')
  function pointer(e){
    if(e.pointerType==='touch')return
    lastInput='mouse'
    const next=painting(e.target)
    if(hovered===next&&active?.print===next)return
    hovered=next
    settle()
  }
  list.addEventListener('pointerover',pointer)
  list.addEventListener('pointerleave',()=>{
    hovered=null
    if(lastInput==='mouse')settle()
  })
  list.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'){lastInput='touch';settle()}
  },{passive:true})
  list.addEventListener('focusin',e=>{
    focused=painting(e.target)
    if(lastInput==='keyboard'||(lastInput!=='touch'&&!hovered)){lastInput='keyboard';choose()}
  })
  list.addEventListener('focusout',e=>{
    focused=painting(e.relatedTarget)
    if(lastInput==='keyboard')choose()
  })
  document.addEventListener('keydown',e=>{if(e.key==='Tab')lastInput='keyboard'})
  window.addEventListener('scroll',()=>{
    if(sheet&&!align)align=requestAnimationFrame(realign)
    if(active&&!reader?.open&&!sheet&&active.slow){revision++;active.slow=0}
    if(visible.size&&!reader?.open)settle()
  },{passive:true})
  window.addEventListener('resize',()=>{
    releasePaper()
    // CSS scales the same plate. Rotation does not require a new decode.
    settle()
  })
  window.addEventListener('pagehide',()=>{stop(true);releasePaper()})
  window.addEventListener('pageshow',settle)
  document.addEventListener('visibilitychange',choose)
  new MutationObserver(choose).observe(html,{attributes:true,attributeFilter:['class']})
  const modals=new MutationObserver(choose)
  for(const d of document.querySelectorAll('dialog'))modals.observe(d,{attributes:true,attributeFilter:['open']})
  const media=(query,listener)=>query.addEventListener?query.addEventListener('change',listener):query.addListener(listener)
  media(touch,()=>{lastInput=touch.matches?'touch':'mouse';choose()})
  new MutationObserver(()=>{
    if(active?.row.hidden)stop(true)
    settle()
  }).observe(list,{attributes:true,subtree:true,attributeFilter:['hidden']})
  document.getElementById('pub-compact')?.addEventListener('change',()=>{stop(true);settle()})
  hovered=printingUnderPointer()
  focused=painting(document.activeElement)
  function printingUnderPointer(){
    return !touch.matches?list.querySelector('.paper:hover [data-print]'):null
  }
})()

