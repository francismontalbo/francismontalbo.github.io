;(()=>{
// Bundled with reader-notes.json only when the publication list approaches.
// All record data goes through textContent or the archive's existing links.
function createReader(archive,notes,readerFilm){
  'use strict'
  const modal=document.getElementById('work-reader')
  const $=s=>modal.querySelector(s)
  const leaf=$('#reader-leaf')
  const tools=$('#reader-tools')
  const icon=id=>'<svg class="press-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><use href="#print-mark-'+id+'"/></svg>'
  const ya=dir=>`<svg class="ya ya-${dir}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ya-${dir}"/></svg>`
  const tip=(id,label,mark)=>'<button type="button" id="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(mark)+'</button>'
  const external='target="_blank" rel="noopener noreferrer"'
  // Keep each role with its part of the story. The masthead and sources
  // share this column, so sibling positions are not reliable act numbers.
  const acts=[
    {part:'question',actor:'kabuki',label:'The question',lesson:'Look closely'},
    {part:'approach',actor:'hannya',label:'The approach',lesson:'Follow the light'},
    {part:'significance',actor:'geisha',label:'Why it matters',lesson:'Try this'}
  ]
  const pad=n=>String(n).padStart(2,'0')
  leaf.innerHTML=`
    <div class="reader-spread">
      <div class="reader-cover">
        <div class="reader-print">
          <img width="600" height="400" alt="">
          <button type="button" class="reader-enlarge" aria-label="Enlarge illustration" aria-pressed="false" title="Enlarge illustration">
            <svg viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="#fff7df" stroke-width="1.7">
              <circle cx="18" cy="18" r="16" fill="#171410" fill-opacity=".87" stroke="#edd3a2" stroke-opacity=".65" stroke-width="1"/>
              <path class="reader-expand" d="M11 16v-5h5m4 0h5v5m0 4v5h-5m-4 0h-5v-5"/>
              <path class="reader-collapse" d="M16 11v5h-5m14 0h-5v-5m0 14v-5h5m-14 0h5v5"/>
            </svg>
          </button>
        </div>
        <div class="reader-caption">
          <p class="reader-type"></p>
          <h3 id="reader-title"></h3>
          <p class="reader-by"></p>
          <p class="reader-venue"></p>
        </div>
      </div>
      <div class="reader-story">
        <div class="reader-kicker"><span></span><small></small></div>
        ${acts.map(({part,actor,label},i)=>`<div class="reader-act" data-act="${part}">
          <span class="reader-mask" data-actor="${actor}" aria-hidden="true"></span>
          <div><h4><span>${pad(i+1)}</span> ${label}</h4><p></p></div>
        </div>`).join('')}
        <div class="reader-sources">
          <a class="reader-source" ${external} hidden>Source for this overview ${ya('out')}</a>
          <a class="reader-code" ${external} hidden>View code ${ya('out')}</a>
        </div>
      </div>
    </div>`
  tools.innerHTML=`
    <button id="reader-prev" type="button" aria-label="Previous entry" title="Previous entry (left arrow)">${ya('left')}</button>
    <button id="reader-next" type="button" aria-label="Next entry" title="Next entry (right arrow)">${ya('right')}</button>
    <a id="reader-open" ${external}><span></span>${ya('out')}</a>
    ${tip('reader-save','Save to reading list','save')}
    ${tip('reader-cite','Cite this work','cite')}
    ${tip('reader-share','Copy a link to this overview','share')}
    <div id="reader-feedback" role="status" aria-live="polite"></div>
    <input id="reader-url" aria-label="Link to this overview" readonly hidden>`
  modal.setAttribute('aria-describedby','reader-title')
  const plate=$('.reader-print'),enlarge=$('.reader-enlarge')
  // Avoid repainting the paper texture under an opaque mobile painting.
  // Measure only on layout changes. A scroll switches back to the full
  // background without measuring or writing styles on every frame.
  if(window.ResizeObserver&&window.CSS?.supports('clip-path','inset(0)')){
    const portrait=matchMedia('(max-width:520px) and (min-height:451px)')
    let ready=false
    function syncPaper(){
      const clipped=ready&&modal.open&&leaf.scrollTop===0
      if(clipped!==modal.classList.contains('paper-window'))modal.classList.toggle('paper-window',clipped)
    }
    const bounds=new ResizeObserver(()=>{
      ready=modal.open&&portrait.matches&&plate.offsetHeight>0
      if(ready){
        const top=leaf.offsetTop
        modal.style.setProperty('--plate-top',(top+1)+'px')
        modal.style.setProperty('--plate-bottom',(top+plate.offsetHeight-1)+'px')
      }
      syncPaper()
    })
    bounds.observe(plate)
    bounds.observe($('.panel-title'))
    leaf.addEventListener('scroll',syncPaper,{passive:true})
    modal.addEventListener('close',syncPaper)
  }
  archive.list.readerFilm=readerFilm
  archive.list.dispatchEvent(new Event('film-ready'))
  function expand(wide){
    modal.classList.toggle('reader-wide',wide)
    enlarge.setAttribute('aria-pressed',String(wide))
    enlarge.title=wide?'Restore illustration size':'Enlarge illustration'
    enlarge.setAttribute('aria-label',enlarge.title)
    leaf.scrollTop=0
  }
  enlarge.onclick=()=>expand(!modal.classList.contains('reader-wide'))
  const save=$('#reader-save'),prev=$('#reader-prev'),next=$('#reader-next')
  const link=$('#reader-open'),counter=$('#reader-counter')
  const feedback=$('#reader-feedback'),field=$('#reader-url')
  const sections=[...modal.querySelectorAll('.reader-act')]
  counter.setAttribute('aria-live','polite')
  let current,from,order=[],index,timer,swipe,turn
  const key=entry=>entry.row.querySelector('[data-quick]')?.dataset.quick
  function message(text){
    clearTimeout(timer)
    feedback.textContent=text
    if(text)timer=setTimeout(()=>{feedback.textContent=''},3600)
  }
  function sync(){
    if(!current)return
    const on=archive.saved(current)
    save.setAttribute('aria-pressed',on)
    save.title=on?'Remove from reading list':'Save to reading list'
    save.setAttribute('aria-label',save.title)
  }
  function point(selector,url){
    const a=$(selector)
    a.hidden=!url
    if(url)a.href=url
    else a.removeAttribute('href')
  }
  function render(){
    current=order[index]
    const {p,row}=current
    const note=notes[key(current)]
    const original=row.querySelector('.paper-art')
    const main=row.querySelector('.paper-actions a:not([data-quick])')
    const lesson=p.kind==='note'
    const steps=acts.map(({part})=>note[part])
    const illustration=$('.reader-print img')
    // Keep arrow-key navigation in the dialog when a focused link disappears.
    const focus=document.activeElement
    if(modal.open&&focus&&(
      focus===field||
      (lesson&&focus.closest('#reader-cite,#reader-open,.reader-sources'))||
      (!p.codeUrl&&focus.matches('.reader-code'))
    ))next.focus({preventScroll:true})
    // Do not restart the unrolling animation when turning pages.
    leaf.scrollTop=0
    field.hidden=true
    message('')
    plate.dataset.print=key(current)
    const url=new URL(location.href)
    if(url.searchParams.has('read')&&url.searchParams.get('read')!==key(current)){
      url.searchParams.set('read',key(current))
      try{history.replaceState(history.state,'',url)}catch{}
    }
    illustration.src=original.src
    illustration.alt=original.alt
    modal.dispatchEvent(new Event('reader-page'))
    $('#reader-title').textContent=p.title
    $('.reader-type').textContent=lesson?'Illustrated teaching note':p.year+' / '+row.querySelector('.paper-stamp span').textContent.trim()
    for(const field of ['by','venue']){
      const line=$('.reader-'+field)
      line.hidden=lesson
      line.textContent=lesson?'':row.querySelector('.paper-'+field).textContent
    }
    counter.textContent=pad(index+1)+' / '+pad(order.length)
    counter.setAttribute('aria-label',counter.textContent+' · '+note.topic)
    $('.reader-kicker span').textContent=note.topic
    const seconds=Math.max(5,Math.ceil(steps.join(' ').trim().split(/\s+/).length/210*60))
    $('.reader-kicker small').textContent='~'+seconds+' sec'
    sections.forEach((item,i)=>{
      item.querySelector('h4').lastChild.textContent=' '+(lesson?acts[i].lesson:acts[i].label)
      item.querySelector('p').textContent=steps[i]
    })
    $('.reader-sources').hidden=lesson
    $('#reader-cite').hidden=lesson
    point('.reader-source',note.source)
    point('.reader-code',p.codeUrl)
    point('#reader-open',main?.href)
    link.querySelector('span').textContent=lesson?'':(!p.doiUrl&&!p.url&&!p.publicationUrl&&!p.pubmedUrl?'Find':p.kind==='chapter'?'Chapter':'Paper')
    link.title=lesson?'':main.textContent.trim()+' · '+p.title
    prev.disabled=next.disabled=order.length<2
    sync()
  }
  function move(direction){
    if(order.length<2)return
    index=(index+direction+order.length)%order.length
    render()
    const spread=$('.reader-spread')
    turn?.cancel()
    if(spread.animate&&!document.documentElement.classList.contains('still')){
      turn=spread.animate([{opacity:.54,transform:'translateX('+(direction*14)+'px)'},{opacity:1,transform:'none'}],{duration:265,easing:'cubic-bezier(.2,.75,.25,1)'})
    }
  }
  prev.onclick=()=>move(-1)
  next.onclick=()=>move(1)
  save.onclick=()=>{
    archive.save(current)
    sync()
    message(archive.saved(current)?'Added to reading list':'Removed from reading list')
  }
  $('#reader-cite').onclick=()=>archive.cite(current.p)
  $('#reader-share').onclick=async()=>{
    const entry=current
    // Use the same permanent, crawlable link exposed by the publication
    // list. Only the source preview needs the older direct-reader URL.
    const url=entry.row.querySelector('a[data-quick]')?.href||
      new URL('?read='+encodeURIComponent(key(entry))+'#works',location.href).href
    try{
      await navigator.clipboard.writeText(url)
      if(current===entry)message('Overview link copied')
    }catch{
      if(current!==entry)return
      field.value=url
      field.hidden=false
      field.focus()
      field.select()
    }
  }
  field.addEventListener('blur',()=>{field.hidden=true})
  modal.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target===field)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      move(e.key==='ArrowLeft'?-1:1)
    }
  })
  leaf.addEventListener('touchstart',e=>{
    swipe=e.touches.length===1?e.touches[0]:null
  },{passive:true})
  leaf.addEventListener('touchcancel',()=>{swipe=null},{passive:true})
  leaf.addEventListener('touchend',e=>{
    const start=swipe
    swipe=null
    if(!start||e.touches.length||!e.changedTouches[0]||window.getSelection()?.toString())return
    const end=e.changedTouches[0],dx=end.clientX-start.clientX
    if(Math.abs(dx)>65&&Math.abs(dx)>2.2*Math.abs(end.clientY-start.clientY))move(dx<0?1:-1)
  },{passive:true})
  modal.addEventListener('close',()=>{
    if(modal.open)return
    turn?.cancel()
    message('')
    const target=from?.closest('.paper')?.hidden?archive.fallbackFocus:from
    if(!document.querySelector('dialog[open]'))target?.focus({preventScroll:true})
    if(new URL(location.href).searchParams.has('read')){
      const url=new URL(location.href)
      url.searchParams.delete('read')
      try{history.replaceState(history.state,'',url)}catch{}
    }
    expand(false)
    order=[]
    current=from=swipe=null
  })
  return {
    sync,
    open(entry,trigger){
      // Freeze the current sequence for the visit, even if a saved item
      // is removed while it is on screen or matches span several pages.
      order=archive.matches().filter(record=>Object.prototype.hasOwnProperty.call(notes,key(record)))
      index=order.indexOf(entry)
      if(index<0)return
      from=trigger
      render()
      modal.showModal()
      leaf.scrollTop=0
    }
  }
}

// One complete performance occupies p in [0,1). Only print-motion.js
// owns the clock and schedules frames for the active painting.
function readerFilm(name,tools){
  const {c,clamp,stroke}=tools
  const phase=(p,from,to)=>{
    const x=clamp((p-from)/(to-from))
    // Blend cubic and quintic easing to soften acceleration into a hold.
    return x*x*(1.5+x*(4+x*(3*x-7.5)))
  }
  const beat=(p,from,to,fade=.06)=>phase(p,from,from+fade)*(1-phase(p,to-fade,to))
  function brush(d,length,progress,color,width,alpha=1){
    if(progress<=0||alpha<=0)return
    c.save()
    c.setLineDash([length*clamp(progress),length*2])
    stroke(d,color,width,alpha)
    c.restore()
  }
  const stage=readerStage(tools)
  const kit={...tools,phase,beat,brush,part:stage.part,blink:stage.blink}
  const scene=instrumentScenes(kit)[name]||natureScenes(kit)[name]||
    anatomyScenes(kit)[name]||villageScenes(kit)[name]
  return scene?stage.compose(scene):null
}

// A fixed proscenium for the 600 × 400 prints. Each actor is assembled
// once from separately pivoted pieces. Children share the parent's pose.
// Only the current reader keeps a stage, mask and cropped drawing surfaces.
function readerStage({c,image,ink,stroke,fill}){
  const w=600,h=400,parts=new Map()
  let preparing=true,background=image
  function surface(width,height){
    const tile=document.createElement('canvas')
    tile.width=width;tile.height=height
    return tile.getContext('2d')
  }
  // Control points enclose the full Bezier curve for absolute paths.
  // Other path syntaxes can always use the full artwork as their bounds.
  function bounds(d){
    if(/[^0-9.,+\-\sMLCQTSZ]/.test(d))return [0,0,w,h]
    const numbers=d.match(/[-+]?(?:\d*\.)?\d+/g)
    let x=w,y=h,r=0,b=0
    for(let k=0;k<numbers.length;k+=2){
      const u=Number(numbers[k]),v=Number(numbers[k+1])
      x=Math.min(x,u);y=Math.min(y,v);r=Math.max(r,u);b=Math.max(b,v)
    }
    x=Math.max(0,Math.floor(x)-2);y=Math.max(0,Math.floor(y)-2)
    return [x,y,Math.min(w,Math.ceil(r)+2)-x,Math.min(h,Math.ceil(b)+2)-y]
  }
  function part(d,x,y,options={}){
    const old=parts.get(d)
    if(old)return old.place
    const outline=new Path2D(d)
    const [left,top,width,height]=bounds(d)
    const {anchor,back}=options
    const item={place,outline,anchor,back,canvas:null}
    // Some paths only erase a stationary prop. Allocate a drawing
    // surface only for parts that actually appear in a pose.
    function prepareTile(){
      const tile=surface(width,height)
      tile.translate(-left,-top)
      tile.save()
      tile.clip(outline)
      tile.drawImage(image,0,0,w,h)
      tile.restore()
      // Keep the carved line. Shed only the thin halo of neighbouring
      // paper picked up by antialiasing, once at the original resolution.
      tile.globalCompositeOperation='destination-out'
      tile.lineJoin='round'
      tile.lineWidth=2.6
      tile.globalAlpha=.23
      tile.stroke(outline)
      tile.lineWidth=1.2
      tile.globalAlpha=.39
      tile.stroke(outline)
      if(anchor){
        const [ax,ay,r]=anchor
        // The root of a tendon stays inside its sleeve as the free end
        // pivots. Its matching fixed half is painted into ground() below.
        tile.globalAlpha=1
        tile.fillStyle=socket(tile,ax,ay,r,.18)
        tile.fillRect(ax-r,ay-r,2*r,2*r)
      }
      item.canvas=tile.canvas
    }
    function place(dx=0,dy=0,angle=0,details){
      if(!item.canvas)prepareTile()
      if(preparing){details?.();return}
      c.save()
      c.globalAlpha=1
      c.translate(x+dx,y+dy)
      c.rotate(angle*Math.PI/180)
      c.translate(-x,-y)
      c.drawImage(item.canvas,left,top)
      details?.()
      c.restore()
    }
    parts.set(d,item)
    return place
  }
  function socket(g,x,y,r,hold){
    const a=g.createRadialGradient(x,y,r*hold,x,y,r)
    a.addColorStop(0,'#000')
    a.addColorStop(.55,'rgba(0,0,0,.56)')
    a.addColorStop(1,'rgba(0,0,0,0)')
    return a
  }
  function blink(x,y,width,angle,amount,skin='#dca676'){
    if(amount<.012)return
    c.save()
    c.translate(x,y)
    c.rotate(angle*Math.PI/180)
    // A blink covers the eye from the top down. Keep the canthi still,
    // then let the lash retrace its arc more slowly on the way up.
    const r=width/2,t=Math.min(1,amount)
    const crease=-.53*r,lash=crease+r*.99*Math.pow(t,.78)
    const lid=new Path2D()
    lid.moveTo(-r,-.6)
    lid.quadraticCurveTo(-.08*r,crease-1,r,0)
    lid.quadraticCurveTo(-.14*r,lash,-r,-.6)
    fill(lid,skin,Math.min(1,t*3.2))
    const edge=new Path2D()
    edge.moveTo(-r,-.6)
    edge.quadraticCurveTo(-.14*r,lash,r,0)
    edge.quadraticCurveTo(-.15*r,lash+.19*r,-r,-.6)
    fill(edge,ink,t)
    stroke(edge,ink,.67,t)
    c.restore()
  }

  // Rebuild the paper behind all cutouts together. Smaller copies supply
  // progressively wider neighbourhoods. Composite them behind the holes
  // so nearby pigment wins and no hard streak follows a moving edge.
  function ground(){
    if(!parts.size)return image
    const plate=surface(w,h)
    plate.drawImage(image,0,0,w,h)
    plate.globalCompositeOperation='destination-out'
    plate.lineWidth=5
    plate.lineJoin='round'
    for(const {outline} of parts.values()){
      plate.fill(outline)
      plate.stroke(outline)
    }
    // A single small atlas holds the whole reduction pyramid. Draw
    // successive levels in disjoint regions and keep the source unscaled.
    const atlas=surface(w+12,h/2)
    const stack=[]
    let left=0,x=w,y=h
    while(x>3){
      const nx=Math.ceil(x/2),ny=Math.ceil(y/2)
      if(left)atlas.drawImage(atlas.canvas,left-x,0,x,y,left,0,nx,ny)
      else atlas.drawImage(plate.canvas,0,0,nx,ny)
      stack.push([left,0,nx,ny])
      left+=nx;x=nx;y=ny
    }
    plate.globalCompositeOperation='destination-over'
    for(const rect of stack)plate.drawImage(atlas.canvas,...rect,0,0,w,h)
    atlas.canvas.width=1
    plate.fillStyle='#ceaa80';plate.fillRect(0,0,w,h)
    plate.globalCompositeOperation='source-over'
    // Only the hollows get the additional colour and grain. Retain every
    // original engraved line and fleck of ink outside their boundaries.
    const holes=new Path2D()
    for(const {outline,back} of parts.values()){
      if(back){
        plate.fillStyle=back;plate.globalAlpha=.86;plate.fill(outline)
        plate.globalAlpha=1
      }
      holes.addPath(outline)
    }
    plate.save()
    plate.clip(holes)
    const tile=surface(96,96),grain=tile.createImageData(96,96)
    let seed=3675
    for(let i=0;i<grain.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const grey=seed&256?242:28
      grain.data[i]=grain.data[i+1]=grain.data[i+2]=grey
      grain.data[i+3]=seed>>>27
    }
    tile.putImageData(grain,0,0)
    plate.fillStyle=plate.createPattern(tile.canvas,'repeat')
    plate.fillRect(0,0,w,h)
    plate.restore()
    const result=surface(w,h)
    result.drawImage(image,0,0,w,h)
    result.lineJoin='round'
    result.lineWidth=.9
    result.globalCompositeOperation='destination-out'
    for(const {outline} of parts.values()){
      result.fill(outline);result.stroke(outline)
    }
    result.globalCompositeOperation='destination-over'
    result.drawImage(plate.canvas,0,0)
    // Restore the grain across a wrist or collar with a soft overlap.
    // This is a one-time coverage mask, never a per-frame image filter.
    if([...parts.values()].some(item=>item.anchor)){
      plate.clearRect(0,0,w,h)
      for(const {anchor} of parts.values()){
        if(!anchor)continue
        const [ax,ay,r]=anchor
        plate.fillStyle=socket(plate,ax,ay,r,.64)
        plate.fillRect(ax-r,ay-r,2*r,2*r)
      }
      plate.globalCompositeOperation='source-in'
      plate.drawImage(image,0,0,w,h)
      result.globalCompositeOperation='source-over'
      result.drawImage(plate.canvas,0,0)
    }
    plate.canvas.width=tile.canvas.width=1
    return result.canvas
  }
  function compose(paint){
    // Register silhouettes even for nested articulations before drawing.
    c.save()
    c.clip(new Path2D())
    paint(0)
    c.restore()
    background=ground()
    // Bake static restorations into the same plate once, before the
    // moving figures arrive. This keeps the frame loop to one base blit.
    if(paint.underlay){
      c.save()
      c.drawImage(background,0,0,w,h)
      paint.underlay()
      c.restore()
      const base=background===image?surface(w,h):background.getContext('2d')
      base.globalCompositeOperation='copy'
      base.drawImage(c.canvas,0,0)
      background=base.canvas
    }
    preparing=false
    const draw=p=>{
      c.globalAlpha=1
      c.drawImage(background,0,0,w,h)
      paint(p)
    }
    draw.release=()=>{
      if(background!==image)background.width=1
      for(const {canvas} of parts.values())if(canvas)canvas.width=1
      parts.clear()
    }
    return draw
  }
  return {part,blink,compose}
}

// The drawings share the 600 x 400 coordinates of their woodblocks.
// Keep the camera fixed. The actors' gestures run on the same nine-second
// clock as the equipment they operate.
function villageScenes({c,image,ink,ivory,gold,PI,turn,sin,cos,wave,clamp,phase,beat,oval,fill,stroke,dot,light,clip,ripple,trace,lamp,wheel,part,blink,brush}){
  const bronze='#a9602d', paper='#f3ce98', sumi='#36272b', night='#172135'
  const wink=(p,t)=>phase(p,t,t+.009)*(1-phase(p,t+.011,t+.028))
  const line=(x,y,u,v)=>{
    const path=new Path2D()
    path.moveTo(x,y);path.lineTo(u,v)
    return path
  }
  function relay(x,y,a){
    c.save()
    c.translate(x,y);c.rotate(a)
    stroke('M0 0H18',sumi,6)
    stroke('M0 0H18','#d49c56',3.5)
    dot(0,0,4,bronze);dot(0,0,2,ivory)
    dot(18,0,4,sumi);dot(18,-1,2.5,gold)
    c.restore()
  }

  // The far page lifts from the desk, curls toward the spine and settles
  // on the left. Its upper edge lags as the paper catches the air.
  function turnPage(t){
    if(t<=0||t>=1)return
    const h=sin(PI*t),x=cos(PI*t)
    const a=414+42*x-14*t,b=321-43*h+14*t
    const d=385+60*x,e=346-49*h-6*t
    const page=new Path2D()
    page.moveTo(413,332)
    page.quadraticCurveTo(416+15*x,316-46*h,a,b)
    page.lineTo(d,e)
    page.quadraticCurveTo(385+24*x,329-39*h,385,345)
    page.quadraticCurveTo(398,333,413,332)
    fill(oval(388+23*x,333,26,7,-.1),sumi,h*.24)
    const gradient=c.createLinearGradient(395,335,405+50*x,315-42*h)
    gradient.addColorStop(0,'#b47a42');gradient.addColorStop(.5,paper);gradient.addColorStop(1,'#fff0bf')
    const weight=beat(t,0,1,.1)
    fill(page,gradient,weight)
    stroke(page,ink,1.35,weight)
    clip(page,()=>{
      for(let i=1;i<7;i++){
        const u=i/8
        stroke(line(413+(a-413)*u,328+(b-328)*u,385+(d-385)*u,341+(e-341)*u),ink,1,.38*weight)
      }
    })
  }
  function classroom(p){
    const off=beat(p,.43,.88,.056)
    const read=beat(p,.09,.425,.128)
    // A time switch actuates the occupied bank. The two empty rows
    // on the left stay dark throughout the lesson.
    relay(249,72,PI*(.86+.33*off))
    trace('M73 39L159 54L255 74L346 96L400 109L454 124L513 142',475,phase(p,.30,.60),ivory,2.5,41,beat(p,.30,.62))
    for(const [i,x,y,r,hook,d] of [
      [0,262,164,22,119,'M261 117L265 117L265 129L273 138L288 147L284 147L284 186L281 186L281 183L265 183L265 188L259 188L259 184L244 184L244 188L239 188L239 148L235 148L255 135L260 130Z'],
      [1,344,165,17,127,'M343 125L346 125L346 135L354 144L366 149L363 152L363 185L360 185L359 183L347 183L347 186L343 186L343 183L329 183L329 186L326 186L326 152L322 149L340 140Z'],
      [2,406,167,13,134,'M405 133L408 133L408 142L425 155L422 158L422 184L391 184L391 156L387 156L403 144Z'],
      [3,451,170,10,141,'M450 141L453 141L454 149L466 157L463 161L463 182L439 182L439 160L437 158L449 150Z'],
      [4,487,171,8,146,'M486 146L488 146L489 151L499 162L496 163L496 181L478 181L478 164L475 161L485 152Z'],
      [5,515,173,6,151,'M514 151L516 151L516 157L525 165L522 166L522 180L508 180L508 166L506 165L514 156Z']
    ]){
      const lit=1-beat(p,.435+i*.014,.908-.014*i,.048)
      const sway=(4.6-i*.55)*sin(turn*(3*p-.061*i))*(.38+.62*wave(p))
      part(d,x,hook)(0,0,sway,()=>{
        const face=new Path2D()
        face.rect(x-r,y-.8*r,2*r,1.64*r)
        fill(face,night,.85*(1-lit))
        lamp(x,y,r*1.24,.79*lit)
      })
    }
    // He pivots under his chin while reading. When the lights go out
    // the chin comes away from the hand and settles back on the knuckles.
    const raise=beat(p,.456,.932,.134)-.12*beat(p,.425,.51,.041)
    const tilt=4.6*read-10*raise+1.1*sin(turn*2*p)
    const hand='M356 265L371 266Q377 271 376 282Q382 294 371 311L364 311L365 282Q353 278 356 265Z'
    part(hand,368,308,{anchor:[368,308,7]})(0,0,3.5*beat(p,.5,.935,.13)-1.7*read)
    part('M339 244L334 235Q332 225 351 212Q330 218 340 205Q348 197 360 201L362 206C386 211 390 233 386 243L381 253L378 264L375 263L368 272Q361 274 353 265L345 275L341 254Z',356,265,{anchor:[344,259,9]})(
      -1.1*raise,-2.5*raise+.4*read,tilt,()=>blink(372,247,7,34,wink(p,.23)+wink(p,.487)+wink(p,.889)))
    const look=beat(p,.514,.887,.135)+.12*beat(p,.632,.74,.052)
    part('M498 238L506 233Q491 223 505 209Q497 198 513 195Q522 192 535 199Q552 205 548 224L538 244L534 244Q526 265 515 254L510 252L507 262Z',506,244,{anchor:[505,247,9]})(
      -.9*look,.6*sin(turn*2*p)-1.3*look,2.8*sin(turn*2*p)-9.4*look,()=>blink(534,237,6,42,wink(p,.357)+wink(p,.557)))
    turnPage(phase(p,.073,.382))
    fill('M0 0H600V400H0Z',night,.32*off)
  }

  const pupilHead='M418 248Q394 252 395 233L396 229L394 225L403 214Q404 198 418 191Q429 180 451 189L457 186L462 193Q476 190 480 203Q480 213 469 206L473 215L464 218Q464 230 449 236L444 251L432 257Z'
  const pupilCoat='M416 246L445 234Q481 227 505 253L511 255L511 404L416 404L420 379Q403 390 400 382L378 348Q376 341 385 327Q383 309 398 283Q402 261 416 252Z'
  const fingers='M506 255Q511 249 520 256L520 259Q530 264 521 265Q529 270 520 269Q525 275 514 273L510 276L510 283Q498 272 506 255Z'
  function shoji(door){
    // Each bamboo rail follows one continuous vanishing line, even when
    // the door travels farther than the width of its original paper bay.
    const top=x=>89-.154*(x-391)
    const screen=new Path2D()
    screen.moveTo(door,top(door))
    screen.lineTo(601,top(601));screen.lineTo(601,401);screen.lineTo(door,401);screen.closePath()
    clip(screen,()=>{
      c.globalAlpha=1
      for(let x=door+24;x<600;x+=54){
        c.drawImage(image,315,147,54,224,x,58,54,279)
        c.drawImage(image,539,327,54,73,x,327,54,73)
      }
      // Sample an uninterrupted piece of the handle post under the hand.
      c.drawImage(image,510,90,25,150,door,60,25,230)
      c.drawImage(image,510,290,25,110,door,290,25,110)
      for(let i=0;i<6;i++){
        const h=x=>top(x)+10+(326-top(x)-10)*i/5
        const bar=line(door+24,h(door+24),604,h(604))
        stroke(bar,sumi,i===5?9:4,.88);stroke(bar,'#b67448',i===5?7:2.3)
      }
      for(let x=door+25;x<600;x+=27){
        const bar=line(x,top(x),x,322)
        stroke(bar,sumi,4,.9);stroke(bar,'#9e5a38',2.3)
      }
      const header=line(door,top(door)+5,604,top(604)+5)
      stroke(header,sumi,15);stroke(header,'#985c3b',12)
      stroke(line(door,top(door),door,402),sumi,2,.8)
    })
  }
  function occupancy(p){
    const enter=phase(p,.041,.313),exit=phase(p,.631,.869)
    const atDoor=enter-exit
    const door=366+144*atDoor
    const arrive=phase(p,.074,.355)-phase(p,.599,.824)
    const dx=68*(1-arrive),dy=1.35*sin(4*PI*arrive)+.6*sin(turn*2*p)
    const glance=beat(p,.28,.611,.126)
    // Restrict plaster repairs to the sleeve. Above her chin the warm
    // falloff on the original wall belongs to the hanging lantern.
    clip('M414 249Q431 263 454 243L509 251L510 400L414 400L419 382Q403 392 398 382L376 348Q375 342 383 326Q382 308 395 283Q404 256 414 249Z',()=>{
      c.globalAlpha=.89
      c.drawImage(image,302,235,69,165,373,235,69,165)
      c.drawImage(image,302,235,69,165,442,235,69,165)
    })
    part(pupilCoat,442,380)(dx,dy,0,()=>{
      fill('M412 228L449 228L445 263Q424 253 412 244Z','#edc393')
      stroke('M417 245Q426 255 445 263L448 237','#884d36',1.2)
      part(pupilHead,442,240)(-.6*glance,-glance,-8*(1-glance)+2.2*glance+1.2*sin(turn*2*p),()=>blink(411,213,7,0,wink(p,.33)+wink(p,.57)))
    })
    shoji(door)
    stroke('M433 32V64',sumi,5)
    const grasp=part(fingers,509,262)
    const reach=beat(p,.128,.791,.046)
    // Fingertips hook around the edge before the first pull, then
    // relax in reverse order after the screen comes to rest.
    const gripWindow=new Path2D()
    gripWindow.rect(door-8*reach,246,26*reach,37)
    clip(gripWindow,()=>grasp(door-510-24*(1-reach),2*(1-reach),5*(1-reach)+1.2*sin(turn*2*p)))
    const live=beat(p,.188,.996,.051)
    relay(49,75,-.3-.62*live)
    // The passive sensor doesn't project a beam into the room.
    fill(oval(94,105,16,10),ivory,.7*beat(p,.135,.224,.044))
    trace('M145 60Q186 113 270 86L349 78Q386 85 412 26L431 22L433 83',360,phase(p,.15,.32),gold,3,58,beat(p,.141,.361))
    const lit=beat(p,.293,.998,.057)
    const sway=3.6*sin(turn*4*p)*(.24+beat(p,.045,.477,.17)+beat(p,.622,.99,.137))
    part('M430 59L437 59L438 74L486 91L486 98L473 101L473 154L451 158Q450 168 432 167Q418 168 415 157L392 155L392 100L382 99L382 94L428 75Z',433,61,{anchor:[433,61,5]})(0,0,sway,()=>{
      fill('M394 99L434 87L472 98V148L434 154L394 148Z',sumi,.83*(1-lit))
      lamp(432,122,61,lit)
    })
    fill('M0 0H600V400H0Z',night,.35*(1-lit))
    light(397,235,134,gold,.25*lit)
  }

  // A folded dispatch arrives at the gate. The three inspectors start on
  // different branches and converge on the same suspect junction.
  function dispatch(x,y,angle){
    c.save();c.translate(x,y);c.rotate(angle)
    const letter='M-11 -6H11V7H-11Z'
    fill(letter,paper);stroke(letter,sumi,1.6)
    stroke('M-11 -6L0 3L11 -6',ink,1.4)
    dot(0,2,2.4,'#b12816')
    c.restore()
  }
  // Restore the rows of houses and thread bridges revealed under a
  // lifted pointer. Reuse the same carved roof at several depths.
  function board(){
    const tile='M-16 2L-8 -6L11 -10L18 -3L-6 5Z'
    for(const [x,y] of [[151,247],[178,252],[188,240],[217,253],[244,262],[268,185],[277,206],[287,234],[286,265],[319,264],[345,252],[380,232],[409,219]]){
      c.save()
      c.translate(x,y)
      fill('M-12 2V11L-6 14L14 6V-4Z','#9c6a45',.95)
      stroke('M-9 2V10M-4 3V11M2 1V9M9 -1V7',sumi,1.6,.63)
      fill(tile,'#505051',.98);stroke(tile,ink,1.15)
      stroke('M-12 1L10 -6M-8 3L13 -4','#c4ab87',1,.45)
      c.restore()
    }
    const threads='M126 261L173 249L226 242L274 234L319 229L357 217L418 229L467 246M147 245L176 262L225 282L274 303L305 282L361 266L415 246L464 229M176 239L174 287M227 222L226 281M242 193L273 221L305 282L320 229L289 203L263 183M305 282L361 266L357 217M320 229L360 247L402 260L416 230'
    stroke(threads,ink,2.6,.48)
    stroke(threads,'#d4ad79',1.6,.9)
    for(const [x,y] of [[175,249],[226,242],[274,234],[318,229],[361,266],[417,230]]){
      dot(x,y,2.1,'#efca91')
    }
    clip('M280 8L327 0V23L283 30Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,374,4,48,30,280,0,48,30)
    })
  }
  map.underlay=board
  function map(p){
    const route='M585 399L518 369L461 356L399 313L346 295L306 282'
    const t=phase(p,.016,.486),a=beat(p,.016,.985,.106)
    const x=585-279*t,y=399-117*t+10*sin(turn*t)
    brush(route,320,t,'#a32113',5,a)
    trace(route,320,t,ivory,3.6,48,a)
    if(p>.016&&p<.714){
      c.save()
      c.translate(x,y-6*sin(PI*t))
      const size=beat(p,.016,.714,.083)
      c.scale(size,size)
      dispatch(0,0,.27+.2*sin(turn*2*t))
      c.restore()
    }
    const verdict=beat(p,.651,.959,.083)
    stroke(oval(306,282,20,12),'#a12c1b',5,verdict)
    stroke(oval(306,282,14,8),'#ffc665',2,verdict)
    for(let i=0;i<3;i++){
      const q=phase(p,.618+.041*i,.84+.041*i)
      if(q>0&&q<1)stroke(oval(306,282,8+63*q,5+28*q),gold,2.8,1-q)
    }
    part('M20 15Q31 12 50 15C72 15 69 84 49 84L43 92L18 91L15 84C-3 81 -5 16 20 15Z',31,14,{anchor:[31,14,6]})(0,0,3.7*sin(turn*3*p)+.8*sin(turn*5*p),()=>lamp(34,55,27,.35+.26*wave(4*p)))
    for(const [d,bx,by,i,ex,ey,angle,tilt] of [
      ['M86 156Q66 142 85 122L94 106Q53 108 68 88Q86 78 103 98C141 100 160 126 150 160L148 186L140 184L133 205Q124 216 111 204L99 193L86 192Z',91,176,0,140,157,42,6.1],
      ['M278 116L274 98Q246 48 285 28L285 13Q300 -3 318 9L322 23Q353 34 342 80L329 92L317 110L313 106Q311 121 305 123L292 117L280 128Z',295,115,1,308,78,41,5.9],
      ['M518 150L504 164Q480 195 466 179L458 162L449 162L441 139Q423 96 464 73Q461 52 483 51L496 59Q505 64 495 79L510 91L522 115Z',511,143,2,464,138,-43,-5.6]
    ]){
      const nod=beat(p,.205+.086*i,.92-.043*i,.14)
      const reconsider=.27*beat(p,.453+.031*i,.613+.015*i,.071)
      const breath=sin(turn*(2*p+.13*i))
      part(d,bx,by,{anchor:[bx,by,13]})(0,.7*breath,tilt*(nod-reconsider)+.75*breath,()=>{
        const shut=wink(p,.211+.136*i)+wink(p,.69+.055*i)
        blink(ex,ey,9,angle,shut)
        if(i===1)blink(325,82,7,-20,shut)
      })
    }
    // His chin stays behind the supporting fingers through the nod.
    clip('M294 142Q288 114 305 116Q321 115 319 144L320 151L301 155L299 138Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,288,113,34,43,288,113,34,43)
    })
    // Stagger the search, slight correction and settling at the junction.
    // The cuff stays attached to each sleeve as the long rules swing.
    function search(start,end,n){
      const turnOut=beat(p,start,end,.146+n*.015)
      const correct=beat(p,start+.154,start+.322,.077)
      return turnOut*(1-.17*correct+.035*sin(turn*(5*p+.2*n)))-.043*beat(p,end-.025,end+.057,.04)
    }
    part('M94 264L112 226Q118 218 128 221Q154 212 181 222Q195 225 205 244L307 279L306 285L199 250Q182 263 166 259L147 241Q135 242 94 264Z',120,239,{anchor:[115,239,24]})(0,0,-15*search(.048,.56,0))
    part('M201 165Q214 112 251 119Q273 122 268 162L310 283L304 283L261 175Q231 173 235 141Q221 143 201 165Z',223,139,{anchor:[216,140,20]})(0,0,15*search(.126,.635,1))
    part('M469 180Q437 164 419 196L411 207L308 281L311 285L417 214Q422 229 451 200L475 210Z',464,196,{anchor:[465,194,18]})(0,0,12*search(.219,.696,2))
  }

  function signals(p,rain){
    const [x,y,u,v]=rain?[229,144,540,146]:[290,121,554,97]
    const on=beat(p,rain ? .065 : .175,.93,.11)
    const axis=line(x,y,u,v)
    stroke(axis,'#b92b0b',7,on*.24)
    stroke(axis,gold,2,on)
    lamp(x,y,11,on)
    for(const delay of [0,.044,.174,.27,.314]){
      const t=(2*p+delay)%1
      const alpha=on*sin(PI*t)
      trace(axis,u-x+2,t,ivory,4,13,alpha)
      light(x+(u-x)*t,y+(v-y)*t,12,ivory,.76*alpha)
    }
    lamp(u,v,15,on*(.23+.67*wave(2*p+.15)))
  }
  function harbor(p){
    // A wake behind the vessel closes as it tacks back into the wind.
    // Keep the original water grain at 1:1 and follow the silhouette of
    // the hull. A broad rectangular resample can show through the wake.
    const canvas='M438 278Q435 263 439 241L471 244Q461 266 461 281L440 283Z'
    const hull='M430 275L462 279L465 270L471 270L471 281L474 281L475 273L513 275L514 284L531 277L533 281L522 293Q471 298 439 284Z'
    clip('M429 275L435 275Q433 256 438 240L473 243L471 271L515 273L516 280L535 276L524 295Q468 299 437 286Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,359,246,69,32,428,240,69,32)
      c.drawImage(image,359,246,69,32,428,272,69,32)
      c.drawImage(image,542,256,40,46,497,256,40,46)
    })
    const dx=39*sin(turn*p),dy=1.7*sin(turn*5*p)+.8*sin(turn*3*p)
    const roll=1.8*sin(turn*4*p)+.6*sin(turn*7*p)
    for(let i=0;i<5;i++){
      const q=(p*5+i*.2)%1
      const x=446+dx+16*i
      stroke(line(x,286+dy+10*q,x-23-13*q,291+dy+10*q),ivory,1.25,.58*sin(PI*q))
    }
    part(hull,480,288)(dx,dy,roll,()=>{
      part(canvas,449,281)(0,0,1.8*sin(turn*3*p)-.5*roll)
      stroke('M438 283Q472 298 525 290',ivory,1.2,.66)
    })
    // The pine is in front of the boat, even at the closest approach.
    clip('M389 300Q409 290 411 283Q426 278 434 286L447 303L410 310Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,389,279,59,32,389,279,59,32)
    })
    part('M327 208L349 210L351 235L365 237L358 245L328 243L327 237L334 237Z',338,241)(-4*sin(turn*p),1.2*sin(turn*5*p),2.1*sin(turn*4*p))
    // The observer brings his eye to the instrument as the assistant
    // seats the fibre bundle. Keep the eyepiece in front of his face.
    const peer=beat(p,.058,.922,.176)
    const breath=sin(turn*2*p)
    part('M126 134L123 122L130 110Q116 116 122 106L137 98C161 91 180 103 178 126L181 136L179 141L176 143Q177 161 158 150L139 161L136 143Z',136,146,{anchor:[136,146,13]})(-3.3*(1-peer),.38*breath,3.6*(1-peer)+.54*breath,()=>{
      stroke('M177 125L179 135L176 136L176 142Q176 160 157 150',ink,.79,.84)
      blink(175,126,5,18,wink(p,.113)+wink(p,.68))
    })
    clip('M178 121L188 117L191 134L180 136Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,176,116,17,21,176,116,17,21)
    })
    const focus=beat(p,.124,.67,.124)
    part('M178 163L185 149Q183 132 199 129L204 140L198 154L187 180Z',186,161,{anchor:[184,163,13]})(0,0,3.8*focus*sin(turn*(3*p+.15)))
    const watch=beat(p,.19,.806,.166)-.28*beat(p,.482,.642,.08)
    part('M65 105Q52 100 66 86Q51 84 58 70Q64 61 83 68Q111 68 110 95L114 104L110 105Q109 128 91 119L69 131Z',72,116,{anchor:[72,116,10]})(.5*watch,.4*breath,6.5*watch-breath,()=>blink(102,96,5,8,wink(p,.331)+wink(p,.702)))
    const thread=beat(p,.047,.568,.17)
    part('M34 236Q40 230 39 219L48 205Q33 199 46 188Q55 185 70 199Q99 210 91 239L85 248L84 256L79 256Q72 275 57 262L50 262Z',46,242,{anchor:[46,242,11]})(0,.38*breath,4.7*thread-1.1*breath,()=>blink(82,243,5,38,wink(p,.195)+wink(p,.573)))
    const pinch=beat(p,.167,.317,.064)+.77*beat(p,.333,.524,.083)
    part('M70 281L88 266Q99 250 115 265L123 275L118 279L108 272L99 284L86 288L71 306Z',75,289,{anchor:[73,291,14]})(0,-.75*thread,11*(1-thread)+3.1*pinch,()=>{
      stroke('M102 268Q111 265 115 275',ink,.82,.8*pinch)
      stroke('M114 274L118 276',paper,1.3,.69*pinch)
    })
    for(let i=0;i<5;i++){
      const strand=new Path2D()
      strand.moveTo(92,334);strand.bezierCurveTo(118,306-i*9,191-i*11,322-i*11,191,226)
      trace(strand,184,(3*p+i*.18)%1,ivory,3,32,beat(p,0,.68))
    }
    wheel(248,162,7,6,turn*phase(p,.164,.447))
    signals(p,false)
  }

  function rainChannel(p){
    // Rainwater gathers on the eaves and runs down the wet street.
    const wind=sin(turn*2*p)+.54*sin(turn*5*p)
    for(let i=0;i<4;i++){
      const q=(p*(3+i)+i*.17)%1
      const x=46+17*i,y=124-i*7
      const drip=clamp((q-.36)/.64)
      fill(oval(x-16*drip,y+3+83*drip*drip,2,2+4*drip),ivory,.64*sin(q*PI))
    }
    part('M224 111Q220 90 254 80Q277 76 272 93Q261 112 231 115Z',224,110,{anchor:[224,110,6]})(
      0,0,35*beat(p,.056,.397,.13)+2.2*wind)
    wheel(83,186,9,12,turn*phase(p,.01,.33))
    signals(p,true)
    const lane='M429 331L442 311L485 308L500 322L513 400L428 400Z'
    const umbrella='M437 333Q444 323 456 319L458 316L462 318Q478 316 482 322Q464 335 440 335Z'
    const walker='M457 332L466 330L468 338Q473 343 474 358L470 362L468 373L456 372L457 358Q450 359 454 344L460 338Z'
    // The robe hides the upper stride. Let the weight fall onto each
    // planted sandal, and carry the canopy around the hand, not the crown.
    clip(lane,()=>{
      c.globalAlpha=1
      clip('M436 334Q452 311 482 318L483 326L468 334L475 354L468 379L454 378L451 349L459 333Z',()=>{
        c.drawImage(image,435,338,18,59,436,315,18,64)
        c.drawImage(image,437,338,15,59,454,315,18,64)
        c.drawImage(image,438,338,14,59,472,315,14,64)
      })
      const step=turn*8*p
      const walkX=151*p-81,street=13*p-4
      const walkY=street+.7*cos(2*step)-.35*sin(step)
      const sway=1.8*sin(step)
      fill(oval(462+walkX,375+street,9,2.7),night,.32)
      for(let i=0;i<2;i++){
        const a=step+PI*i
        const x=461+walkX+3.9*sin(a),y=376+street-2.6*Math.max(0,cos(a))
        stroke(line(461+walkX,y-12,x,y),sumi,3.2)
        stroke(line(x-1,y,x+3,y),paper,1.5)
      }
      part(walker,462,370)(walkX,walkY,sway)
      const gust=5.6*wind+1.8*cos(step)
      part(umbrella,463,347)(walkX,walkY,gust,()=>{
        stroke('M463 348L461 333',sumi,1.4)
        dot(463,347,1.4,'#dcb480')
      })
      for(let i=0;i<5;i++)ripple(433+15*i,373+15*sin(i*22),9,(p*7+.37*i)%1,'#d4bd97')
    })
    // Distant streaks first, near drops last. Whole numbers of descents
    // keep the flow continuous as the nine-second loop wraps.
    for(let i=0;i<84;i++){
      const v=((5+i%5)*p+i*.618)%1,y=457*v-39,x=(i*283)%778-y*.34+7*wind
      if(y< -23||y>402||x< -2||x>613)continue
      stroke(line(x,y,x-7+2*wind,y+21),ivory,1+i%3*.32,.22+.29*wave(p+i*.23))
    }
  }
  return {'smart-lighting':classroom,occupancy,intrusion:map,'rain-channel':rainChannel,'optical-links':harbor}
}

// Motion comes from bearings, fingers and hinges inside each woodcut.
// The camera stays fixed and all cycles occupy exactly nine seconds.
function instrumentScenes({c,image,ink,ivory,gold,blue,PI,turn,sin,cos,wave,clamp,cycles,
  oval,fill,stroke,dot,light,clip,trace,sweep,phase,beat,brush,wheel,drone,part,blink}){
  const indigo='#253745',russet='#96331c'
  const lid=(p,t)=>{
    const u=(p+1-t)%1
    return phase(u,0,.009)*(1-phase(u,.012,.029))
  }
  function restore(d){
    clip(d,()=>{c.globalAlpha=1;c.drawImage(image,0,0,600,400)})
  }
  function line(x,y,u,v){
    const d=new Path2D()
    d.moveTo(x,y);d.lineTo(u,v)
    return d
  }
  function mri(p){
    // The cradle slides along the sloped rails. The scanner is behind
    // the patient and in front of the wooden bore, even at full travel.
    const slide=34*(1-beat(p,.005,.988,.23))
    const bore='M365 195C365 139 396 100 438 100C478 98 502 145 501 199L490 219L378 219Z'
    const scan=beat(p,.124,.565,.095)
    const q=phase(p,.124,.565)
    // Continue the curved ribs into the space freed by the cradle.
    // Carry a narrow strip of the tunnel grain to the lower arc.
    clip(bore,()=>{
      clip('M361 145Q380 132 401 161L421 185L429 214L366 219Z',()=>{
        c.globalAlpha=1
        c.drawImage(image,413,133,17,41,360,130,73,92)
        const shade=c.createLinearGradient(409,140,381,215)
        shade.addColorStop(0,'#73594315');shade.addColorStop(1,'#412d26bc')
        fill(bore,shade)
      })
      stroke('M369 141Q388 153 401 217M395 133Q408 153 416 196','#574532',2.1)
      stroke('M368 141Q386 153 399 217M394 133Q406 153 414 196','#cea878',1)
      fill(bore,indigo,.42*scan)
      for(let j=0;j<3;j++){
        const v=clamp(q*1.4-j*.18)
        const band=oval(407+38*v,171+9*v,34+31*v,46+35*v)
        stroke(band,blue,13,.23*scan)
        stroke(band,ivory,3.5,scan*(1-j*.22))
      }
    })
    fill('M372 206L600 255L600 281L380 232Z','#503621')
    stroke('M374 208L600 256M378 227L600 276','#b17b50',3.6)
    stroke('M375 214L600 262M379 229L600 278','#e8bc8a',1.2)
    part('M366 196Q367 181 377 176Q394 160 411 178L415 183Q450 176 468 187L496 193L508 201Q533 197 559 214Q578 207 602 220L602 281L379 232L375 220L373 209L366 205Z',378,223)(slide,slide*.215)
    // The reader raises the sheaf by its bottom edge and turns it toward
    // the shoji. Compare patches, then trace the whole cortical outline.
    const lift=beat(p,.008,.969,.21)
    const fan=beat(p,.109,.815,.235),compare=beat(p,.4,.858,.183)
    const backSheets=part('M120 215L156 196L155 185Q187 177 214 177L178 310L161 319L142 328L121 252Z',155,347,{back:'#cda274'})
    const film=part('M215 170L334 209L284 345L215 321L197 316Q207 297 189 307L176 311Z',194,311,{back:'#cfa477'})
    const fingers=part('M133 362L148 348Q150 318 180 313L195 303Q207 302 198 315L206 320L216 319L209 331L202 338L199 346L173 361L160 385Q147 364 133 362Z',146,369,{anchor:[147,370,18],back:'#d9a877'})
    // Reconstruct the missing lower edge of the middle film. The leading
    // sheet turns against the thumb while the stack rests in the palm.
    function study(i,x,y,r){
      const a=.25+i*.148,v=beat(p,a,a+.26,.067)
      const field=oval(x,y,r,r*1.03,.18)
      if(v)sweep(field,x-r,y-2*r,2*r,4*r,phase(p,a,a+.26),blue)
      stroke(field,ivory,1.9,v*.81)
    }
    const wrist=-2.3*lift+.68*sin(turn*3*p)*lift+3.3*compare
    c.save()
    c.translate(146-1.1*lift,369-2.9*lift)
    c.rotate(wrist*PI/180)
    c.translate(-146,-369)
    clip('M208 178L235 182L231 306L183 320L167 316Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,156,189,30,109,166,174,78,149)
    })
    backSheets(0,0,0,()=>{
      study(0,141,258,17);study(1,184,242,24)
    })
    const angle=8.7*fan-3*compare
    film(0,0,angle,()=>{
      stroke('M215 171L333 209L284 344L210 319','#fff0cd',1.15,.85)
      study(2,252,250,51)
      for(const [i,x,y] of [[0,243,223],[1,279,249],[2,234,266]]){
        const mask=new Path2D()
        mask.rect(x-10,y-10,20,20)
        stroke(mask,indigo,3,beat(p,.578+i*.04,.816,.036))
        stroke(mask,gold,1.8,beat(p,.578+i*.04,.816,.036))
      }
      trace(oval(252,250,52,54,.18),337,phase(p,.652,.897),ivory,3,56,compare)
    })
    fingers(0,0,0,()=>{
      // The bent index curls behind the lower edge. Cover the printed
      // paper sliver with knuckle tone and redraw the contact crease.
      fill('M181 328L194 316Q199 321 211 320L208 330L200 338L191 340Z','#ebbd89')
      stroke('M182 329Q192 317 198 319L213 319Q214 324 208 329L201 333M202 333L200 340','#754d34',1.12)
      clip('M174 322L191 307L204 303L203 317L184 331Z',()=>{
        c.translate(183,324);c.rotate(.071*fan);c.globalAlpha=1
        c.drawImage(image,-183,-324,600,400)
      })
    })
    c.restore()
    restore('M107 366Q142 344 161 383L170 401L112 401Z')
    const nod=beat(p,.373,.924,.226),breath=wave(2*p+.16)
    const tilt=3.2*nod-2.45*beat(p,.019,.394,.14)+.4*sin(turn*3*p)
    part('M20 228L23 215L29 208L28 196Q3 199 6 185Q7 176 38 148L45 139L23 154L17 161Q5 146 24 134Q37 125 55 124Q89 106 88 125L77 135Q109 138 122 163Q132 179 122 203L124 234L115 237L112 247L114 257L105 261L95 265Q87 273 74 264L49 239Z',57,239,{anchor:[55,236,23]})(
      -1.8*nod,-.64*breath,tilt,()=>blink(114,203,12,52,lid(p,.348)+lid(p,.793),'#edc396'))
    part('M83 284L84 266L94 260L101 252L114 255L121 270L119 288L110 304L104 323L88 306Z',100,309,{anchor:[101,307,16]})(
      -.75*nod,.42*tilt,-.88*tilt)
  }
  // One syllable envelope drives the jaw, the air at the mouth of the
  // horn and the pressure trace further down the moving strip.
  function syllable(t){
    const u=t-Math.floor(t)
    return (beat(u,.065,.385,.056)+beat(u,.453,.819,.057))*
      (.28+.72*wave(12*u+.11*sin(7*turn*u)))
  }
  function voice(p){
    const sound=syllable(p),lean=beat(p,.025,.877,.095)
    const breath=wave(2*p-.05),jaw=syllable(p-.011)
    const opening=.61*sound+.39*jaw
    const pitch=(-2.25*lean+1.21*sin(3*p*turn)+.76*breath+.5*jaw)*PI/180
    const offset=3.2*lean,rise=-1.1*breath
    // Remove the fixed air ribbons before engraving the new ones. The
    // trumpet's interior and the pale paper require different grounds.
    part('M151 144L177 140Q196 128 217 134L219 177Q195 156 171 171L153 166Z',180,154,{back:'#e7bc8e'})
    part('M216 133Q240 140 259 113Q280 78 302 95L290 159Q273 153 251 174Q233 186 216 176Z',249,144)
    stroke('M217 130Q215 149 218 177','#876137',1.35,.81)
    stroke('M220 130Q218 149 221 177','#e5b86e',1.9,.86)
    // Rotate the mandible about the joint in front of the ear. Only
    // the lower lip, jawline and chin descend with an open vowel.
    const angle=-11.8*(1-opening)
    const chin=part('M91 155L139 152L155 158Q159 162 169 163Q177 165 174 172Q168 176 172 186Q174 215 143 203Q119 195 109 204L101 210Z',102,156,{back:'#ebc295'})
    const mouth=part('M0 147L5 146L19 118Q7 123 0 118L0 63L21 47Q2 42 22 18Q41 -6 92 2Q118 6 113 28Q144 34 154 53L166 77L169 91Q189 124 185 129L175 132L179 144Q161 144 156 157L145 172L106 178L92 198Q62 153 39 155L33 147Z',69,148,{anchor:[51,147,27],back:'#e3b88a'})
    restore('M0 71L8 72L6 114L0 117Z')
    mouth(offset,rise,pitch*180/PI,()=>{
      chin(0,0,angle)
      const a=angle*PI/180
      const lipX=102+69*cos(a)-8*sin(a),lipY=156+69*sin(a)+8*cos(a)
      // Both vermilion edges meet at the original corner of the mouth.
      const lips=new Path2D()
      lips.moveTo(175,144);lips.quadraticCurveTo(160,145,157,154)
      lips.quadraticCurveTo(160,lipY,lipX,lipY)
      lips.quadraticCurveTo(167-4*opening,150+4*opening,175,144)
      fill(lips,'#542921',.19+.81*opening);stroke(lips,'#783625',.9)
      stroke('M157 154Q162 144 175 143','#a7402a',2.2)
      const lower=new Path2D()
      lower.moveTo(157,154);lower.quadraticCurveTo(157,lipY,lipX,lipY)
      stroke(lower,'#793622',2.1+1.3*opening);stroke(lower,'#c76143',1.1+.85*opening)
      stroke('M160 153Q162 149 171 147','#ffdfb1',1.55,opening*.78)
      blink(142,91,30,16,lid(p,.367)+lid(p,.861),'#f1c898')
      stroke('M127 67Q140 72 150 74',ink,1.8,.45*sound)
    })
    // Reconnect the mobile jaw to the stationary neck at the collar.
    const r=pitch+angle*PI/180
    const neck=new Path2D()
    neck.moveTo(106,207)
    neck.quadraticCurveTo(112,199+6*sin(r),69+offset+33*cos(pitch)-8*sin(pitch)+27*cos(r)-42*sin(r),148+rise+33*sin(pitch)+8*cos(pitch)+27*sin(r)+42*cos(r))
    stroke(neck,ink,1,.79)
    restore('M85 200L96 223L107 206L120 219L130 256L90 254Z')
    const lip=149+opening*5
    const startX=69+offset+102*cos(pitch)-(lip-148)*sin(pitch)
    const startY=148+rise+102*sin(pitch)+(lip-148)*cos(pitch)
    // Each ribbon samples the same voice at the same instant.
    const ribbons=[new Path2D(),new Path2D(),new Path2D()]
    for(let j=0;j<=40;j++){
      const u=j/40,amplitude=syllable(p-u*.108)
      const x=startX+(289-startX)*u,base=startY+(126-startY)*u+12*sin(PI*u)
      for(let i=-1;i<=1;i++){
        const d=ribbons[i+1]
        const y=base+i*u*(15+6*amplitude)+
          sin(turn*(u*1.62-8*p)+i*.39)*amplitude*u*11
        if(j)d.lineTo(x,y)
        else d.moveTo(x,y)
      }
    }
    const strength=.09+.19*lean+.57*syllable(p-.045)
    for(let i=-1;i<=1;i++){
      const d=ribbons[i+1]
      stroke(d,indigo,3.8+opening*2.1,strength)
      stroke(d,i===0?ivory:blue,1.7+opening*1.35,strength*.96)
    }
    wheel(231,305,20,33,-turn*4*p)
    // Erase only the original waveform. Keep the paper, its rolled
    // edge and both engraved borders when the tracing arm swings.
    part('M409 260Q438 259 445 254L485 261Q502 273 519 315Q537 357 561 357L602 362L602 381L548 376Q516 357 503 331L479 307L467 290L451 290L434 281L418 278L408 265Z',412,258,{back:'#edd0a8'})
    // Continue the curl of the paper underneath the writing needle.
    stroke('M410 264Q421 269 435 291','#62432b',1.12,.74)
    const nib=part('M402 208L418 208L417 236L412 265L408 265L403 238Z',410,209,{anchor:[410,209,11]})
    const samples=new Path2D()
    let x0=0
    for(let i=0;i<=146;i++){
      const q=i/146,t=p-.075-q*.435
      const pulse=syllable(t),pressure=sin(turn*32*t)+.3*sin(turn*55*t)
      const x=410+197*q+6*pulse*pressure
      const y=265+90*phase(q,.28,.728)+19*q-6*pulse*pressure*phase(q,0,.14)
      if(!i){samples.moveTo(x,y);x0=x}
      else samples.lineTo(x,y)
    }
    stroke(samples,ink,2.25)
    trace(samples,487,cycles(p,1/4),russet,3.6,39,.9)
    nib(0,0,(410-x0)*1.024)
  }
  survey.underlay=()=>drone.underlay()
  function survey(p){
    const camera=drone(p)
    if(!camera)return
    // Repeated movement across the frame: crouch, plant and stand up,
    // with the hat following slightly later than the shoulder.
    const rhythm=3*p+.16+.043*sin(turn*p)
    const reach=wave(rhythm),settled=wave(rhythm-.064)
    const plant=beat(p,.56,.89,.12)
    const far=part('M423 318L445 319L438 336L422 357L414 355L425 332Z',437,324,{anchor:[437,324,6]})
    const near=part('M410 314L427 322L420 342L402 357L397 355L406 335Z',419,322,{anchor:[419,322,7]})
    const hat=part('M389 323Q398 293 431 292Q431 300 422 310L422 325L412 325L405 320Z',418,317)
    const back=part('M405 317L420 304Q434 295 460 307L466 316L453 335L433 333L427 327L407 328Z',457,321,{anchor:[455,322,16]})
    back(0,0,12.7*reach-11.9,()=>{
      far(0,0,-6+11*settled)
      near(0,0,7-10*wave(rhythm-.022))
      // Keep the brim in front of both shoulders on the way back up.
      hat(0,0,5.4*sin(turn*rhythm-.7)+2*settled)
    })
    restore('M446 340L463 330L470 325L478 347L464 361L443 363Z')
    // The plants are spaced apart. Stroke one rank of blades at a
    // time so their shared roots retain the original overlap order.
    const blades=[new Path2D(),new Path2D(),new Path2D()]
    for(let i=0;i<18;i++){
      const x=252+(i%9)*18,y=345-8*Math.sin(i%9*.32)+(i>8?32:0)
      const length=10+i%8,bend=6*sin(turn*4*p+i*.42)
      for(let j=-1;j<=1;j++){
        const blade=blades[j+1]
        blade.moveTo(x,y)
        blade.quadraticCurveTo(x+2*j,y-length*.72,x+j*4+bend,y-length)
      }
    }
    for(let j=0;j<3;j++)stroke(blades[j],j===1?'#526039':'#82743a',1.8,.9)
    const [x,y]=camera
    const q=phase(p,.09,.727)
    const tx=247+188*q,ty=299+22*q+19*sin(q*PI)
    const a=beat(p,.09,.84,.13)
    const cone=new Path2D()
    cone.moveTo(x,y);cone.lineTo(tx-43,ty+15);cone.lineTo(tx+38,ty-12);cone.closePath()
    fill(cone,gold,a*.12)
    stroke(cone,ivory,1.6,a*.56)
    stroke(line(tx-43,ty+15,tx+38,ty-12),ivory,3,a)
    c.save()
    c.translate(0,-10*(1-reach))
    const frame='M392 308V283H411M452 283H471V308M471 343V362H452M411 362H392V343'
    stroke(frame,ink,4,plant*.72);stroke(frame,ivory,2.5,plant)
    c.restore()
  }

  function printer(p){
    const look=wave(p+.041*sin(2*turn*p))
    const head=part('M32 149C26 133 57 114 84 121Q95 124 89 134Q115 121 139 144L150 158L148 173L144 180L148 198L142 201L144 208L140 216Q140 230 126 225Q107 212 90 229L81 242L72 199L43 173L66 142Z',85,190,{anchor:[76,190,21],back:'#c49670'})
    head(1.3*look,-1.2*wave(2*p),4.1*look-1.9+.42*sin(turn*5*p),()=>blink(127,180,14,6,lid(p,.208)+lid(p,.72)))
    // A real toolpath: interpolate the hexagonal rim at constant line
    // speed and move the entire hot end on its carriage with the bead.
    const lip=[[292,198],[319,198],[339,204],[323,214],[279,214],[259,206],[276,199],[292,198]]
    // Ramp to cruise, then ease along the last edge before retracting.
    const z=clamp((p-.06)/.83),ramp=.115
    const u=(z<ramp?z*z/(2*ramp):z>1-ramp?1-ramp-(1-z)**2/(2*ramp):z-ramp/2)/(1-ramp)
    const passes=5*u
    const rim='M292 198L319 198L339 204L323 214L279 214L259 206L276 199Z'
    const prog=passes%1,dist=[0,27,48,67,111,132,150,166]
    let j=1
    while(j<7&&dist[j]<prog*166)j++
    // Ease into the corners on the rail.
    const t=(prog*166-dist[j-1])/(dist[j]-dist[j-1])
    const v=t+.52*t*(1-t)*(2*t-1)
    const x=lip[j-1][0]*(1-v)+lip[j][0]*v
    const level=beat(p,.05,.975,.083)
    const y=lip[j-1][1]*(1-v)+lip[j][1]*v-2.3*passes*level
    const lift=beat(p,.024,.96,.047)
    const extruder=part('M263 113L288 106L332 109L337 114L337 166L325 173L309 172L297 174L296 186L285 186L282 173L262 170Z',291,129,{back:'#908274'})
    part('M284 111Q288 56 324 59L410 48L410 57L324 68Q299 72 299 111Z',290,107,{back:'#908274'})
    part('M286 180L296 181L297 199L288 197Z',292,190,{back:'#9b8e7c'})
    const dx=x-292,dy=y-198+7*lift
    // Expose the continuous slide rail behind the moving carriage.
    clip('M227 129L397 133L397 164L227 159Z',()=>{
      c.globalAlpha=1;c.drawImage(image,347,130,83,39,224,126,176,40)
    })
    for(const [v,col,width] of [[130,ink,1.4],[134,'#e2a76b',1],[143,'#6f351e',2],[150,'#e7a866',1],[159,ink,1.3],[113,'#62402b',3],[113,'#efd4a3',1.1]]){
      stroke(line(222,v,394,v+5),col,width)
    }
    wheel(501,58,17,47,-turn*2*u)
    // The coil stays fixed at its spool. A flexible segment replaces
    // the original printed wire as the nozzle traverses the rail.
    const wire=new Path2D()
    wire.moveTo(410,52);wire.bezierCurveTo(345,60,293+dx,49,292+dx,117+dy)
    stroke(wire,russet,4.4);stroke(wire,'#ff9b62',1.8)
    // Finished contours remain until the next piece is ready.
    for(let k=0;k<5;k++){
      if(k>passes)break
      c.save()
      c.translate(0,-2.3*(k+.6)*level)
      const bead=clamp((dist[j-1]+v*(dist[j]-dist[j-1]))/166+Math.floor(passes)-k)
      brush(rim,166,bead,russet,4.1,level)
      brush(rim,166,bead,'#fda35c',1.7,level)
      c.restore()
    }
    extruder(dx,dy,0)
    stroke(line(x-1,185+dy,x,y),russet,3)
    dot(x,y,2.9,ivory,lift)
  }
  function smear(p){
    // The operator bows to the eyepiece, turns the fine focus and shifts
    // the slide. All painted cells advance as one field, as in a fixed smear.
    const bow=beat(p,.022,.96,.191),adjust=beat(p,.212,.853,.157)
    const breathe=wave(2*p+.15)
    part('M58 138L74 124Q48 121 61 96L99 69Q78 69 86 52Q122 34 139 53L140 65Q184 73 194 105Q200 135 174 149L166 156L155 185L148 185Q134 213 121 211L99 191L83 211L76 165Z',84,151,{anchor:[85,156,19],back:'#e3b787'})(
      -3*(1-bow),-1.5*(1-bow)-.55*breathe,-4.2*(1-bow)+.46*breathe,
      ()=>blink(152,145,13,40,lid(p,.113)+lid(p,.686),'#efc797'))
    const twist=13*adjust+4*sin(5*turn*p)*adjust
    wheel(176,266,16,16,twist*PI/180)
    // Both edges of the wrist remain inside the fixed cuff. A small
    // fingertip roll drives the knob, then releases the pressure.
    const hand='M66 343L83 294L98 289L123 252Q132 242 153 241Q165 243 175 262L172 275L161 283L151 274L141 280L122 306L96 322Z'
    part(hand,84,309,{anchor:[82,314,23],back:'#8b6953'})(0,0,-.19*twist,()=>{
      clip('M143 253L157 247L173 258L173 276L164 281L153 270Z',()=>{
        c.translate(148,264);c.rotate(-.0029*twist)
        c.globalAlpha=1;c.drawImage(image,-148,-264,600,400)
      })
    })
    restore('M42 285Q60 272 86 292L65 343L42 384Z')
    const shift=phase(p,.28,.5)-phase(p,.729,.916)
    part('M239 294L263 283L304 283L293 297L239 299Z',272,292)(6*shift,0,0)
    part('M96 357L115 325L133 315Q151 313 168 333L164 339L140 334L130 344L105 352Z',105,349,{anchor:[106,345,16]})(1.3*shift,-.6*shift,-3.8*shift)
    const lens=oval(432,160,155,153)
    part('M277 161C277 74 347 7 432 7C517 7 586 74 586 161C586 246 517 312 432 312C347 312 277 246 277 161Z',432,160,{back:'#caba91'})
    clip(lens,()=>{
      // The stage screw drives the sample in the opposite direction
      // through the objective. Use a real lateral translation, no zoom.
      const x=-37*shift,y=-10*shift+5*adjust
      const cell1=part('M304 121C293 58 410 -3 443 51C475 125 326 197 304 121Z',373,97,{back:'#cebc96'})
      const cell2=part('M439 130C463 49 596 105 575 193C554 259 421 214 439 130Z',505,158,{back:'#cebc96'})
      const cell3=part('M330 218C330 152 468 194 456 263C444 324 329 263 330 218Z',391,230,{back:'#cebc96'})
      cell1(x,y,0);cell3(x,y,0)
      cell2(x,y,0,()=>{
        const a=beat(p,.53,.844,.088)
        const ring=oval(506,159,26,24)
        const g=c.createRadialGradient(506,159,5,506,159,27)
        g.addColorStop(0,'#96301a88');g.addColorStop(.56,'#ffc45999');g.addColorStop(1,'#efd89400')
        fill(ring,g,a)
        trace(ring,161,phase(p,.505,.817),ivory,2.4,71,a)
      })
    })
  }
  function shorthand(p){
    const writing=beat(p,.033,.792,.119),read=phase(p,.548,.868)
    const returnHome=phase(p,.582,.763)
    const u=phase(p,.036,.558),down=beat(p,.005,.654,.08)
    // Vary the speed within each stroke. The two bristle loops
    // are the actual recorded input the hinged stylus follows later.
    const path=new Path2D()
    let x=263,y=222
    for(let i=0;i<=Math.ceil(112*u);i++){
      const q=Math.min(i/112,u),theta=turn*2*q
      x=263+57*q+11*sin(theta)
      y=222+16*q-6.2*(1-cos(theta))-.9*sin(theta*2)
      if(i)path.lineTo(x,y)
      else path.moveTo(x,y)
    }
    const a=writing*(-.454*u+.052*sin(2*turn*u))
    const rise=11*beat(p,.547,.786,.095)+1.8*(1-down)
    // Inverse rigid transform from the tip to the pinch point (285,148).
    const px=263+(x-263)*(1-returnHome),py=222+(y-222)*(1-returnHome)-rise
    const dx=px-285+22*cos(a)+74*sin(a)
    const dy=py-148+22*sin(a)-74*cos(a)
    const look=beat(p,.313,.805,.16),breath=wave(2*p)
    const head=part('M379 72Q374 43 401 25L398 14L409 -1L499 -2L494 10Q487 13 478 11Q500 34 484 62L470 90L477 105Q478 132 451 138Q438 138 429 123L421 113L414 114L399 87Z',462,92,{anchor:[466,100,17],back:'#c9976a'})
    head(-.8*look,-.9*breath,2.8*look-2.4*writing+.5*sin(3*turn*p),()=>blink(430,80,14,-34,lid(p,.314)+lid(p,.79),'#e9b98e'))

    // Recover the rail and the blue sleeve between the old and new
    // brush positions. The wooden carriage stays on its guide.
    const hand=part('M262 139Q264 133 271 130Q274 114 296 108Q308 108 330 129L324 158L312 156Q294 164 291 154L283 158Q279 173 273 162L265 150Z',285,148,{back:'#e7bd8b'})
    part('M278 146L307 77L316 78L289 157L266 224L260 224L266 192Z',287,147,{back:'#e5b584'})
    clip('M261 162L285 145L296 173L303 184L261 175Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,199,82,48,48,260,141,48,48)
    })
    clip('M264 176L297 183L296 215L259 211Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,297,184,50,55,256,172,50,55)
    })
    stroke('M256 173L299 184','#754538',1.18)
    clip('M298 135Q326 107 355 129L363 165L339 164L326 165L312 160L296 167Z',()=>{
      c.globalAlpha=1;c.drawImage(image,376,105,76,76,291,106,76,76)
    })
    restore('M325 125Q355 104 367 154L372 205Q344 191 339 161L361 166L353 129Z')
    const sleeve=new Path2D(),fold=new Path2D()
    sleeve.moveTo(314+dx,122+dy)
    sleeve.quadraticCurveTo(333+dx*.37,137+dy*.7,348,126)
    sleeve.quadraticCurveTo(360,137,361,166)
    sleeve.quadraticCurveTo(339,164+dy*.5,311+dx,154+dy)
    sleeve.closePath()
    clip(sleeve,()=>{
      c.globalAlpha=1;c.drawImage(image,443,83,13,15,306,102,57,91)
    })
    fold.moveTo(316+dx,123+dy);fold.quadraticCurveTo(334+dx*.36,136+dy*.7,348,126)
    fold.moveTo(313+dx,154+dy);fold.quadraticCurveTo(341,165+dy*.44,361,166)
    stroke(fold,ink,1.05,.97)
    const weight=beat(p,.078,.978,.08)
    stroke(path,ink,2.25,weight)
    stroke(path,russet,1.05,weight)
    hand(dx,dy,0,()=>{
      // Replace the ink of the original pen between index and thumb
      // before rolling the new shaft. Pick up the adjacent skin grain.
      clip('M278 149Q284 125 292 109L302 106L309 119L294 151L287 157Z',()=>{
        c.globalAlpha=1;c.drawImage(image,443,83,13,15,276,103,34,57)
      })
      stroke('M272 131Q279 115 294 109Q302 108 310 115M278 152Q283 128 293 125M289 146L303 134',ink,1.05,.91)
      // Preserve the engraved finger outlines above a rolling shaft.
      c.save()
      c.translate(285,148)
      c.rotate(a)
      stroke('M26 -68L-15 54','#39271d',5.4)
      stroke('M26 -68L-15 54','#925932',3.15)
      stroke('M25 -68L-16 53','#edb576',.72)
      fill('M-12 50Q-14 64-22 74Q-22 62-18 49Z','#d8b579')
      fill('M-16 60Q-17 68-22 74Q-22 69-20 60Z','#342520')
      stroke('M-13 53L-18 51',ink,1.5)
      c.restore()
      restore('M266 142Q269 131 276 126L280 123L282 152Q282 166 277 165L269 155ZM282 154Q294 144 313 144L305 152L293 155L287 158Z')
    })
    const scan=read-phase(p,.87,1),tx=260+44*scan,ty=248-16*scan
    part('M237 197L261 211L264 228L261 250L256 251L252 221L236 211Z',242,205,{back:'#e6b98a'})
    // The brass linkage extends from the bearing. Only the tip touches
    // the inscription. The folded edge of the carriage hides its root.
    const lever=line(240,204,tx,ty-26),stylus=line(tx,ty-26,tx,ty-5)
    stroke(lever,'#543724',5.7)
    stroke(lever,'#dfa858',2.8)
    stroke(stylus,ink,4.1)
    stroke(stylus,'#e6b36e',2)
    dot(tx,ty-26,4,ink);dot(tx,ty-26,2.5,'#d1a167')
    stroke(line(tx,ty-6,tx,ty),ink,1.4)
    wheel(215,237,7.5,8.2,-turn*read)
    wheel(169,228,8,8,-turn*read)
    brush(path,102,read,gold,1.9,beat(p,.54,.92,.068))
    const output='M314 278Q349 285 359 263C370 244 329 312 362 295S441 262 424 278S359 318 405 314Q476 276 449 308Q420 344 472 309L517 333'
    trace(output,463,phase(p,.644,.987),ink,3.1,60,beat(p,.63,.993,.076))
  }
  return {mhadformer:mri,dysarnet:voice,'crop-flight':survey,'fused-filament':printer,malaria:smear,stenography:shorthand}
}

// Articulations use the original 600 x 400 woodcut coordinates. A held
// object and the hand bearing its weight move about the same joint.
function natureScenes({c,image,ink,ivory,gold,blue,PI,turn,sin,cos,wave,clamp,cycles,oval,fill,stroke,dot,clip,ripple,leaf,wheel,phase,beat,brush,part,blink}){
  const tea='#edbc68',pool='#83e0dc',indigo='#173c4b',vermilion='#b24524'
  const shut=(p,t)=>phase(p,t,t+.009)*(1-phase(p,t+.011,t+.029))
  // Restore fixed foreground details where a moving form passes behind them.
  function front(d){
    clip(d,()=>{c.globalAlpha=1;c.drawImage(image,0,0,600,400)})
  }
  function stream(x0,y0,x1,y1,x2,y2,width,color,a){
    if(a<=0)return
    const d=new Path2D()
    d.moveTo(x0,y0)
    d.quadraticCurveTo(x1,y1,x2,y2)
    stroke(d,color,width,a)
  }
  // Corresponding grains on opposite poles never overlap. Pair only
  // these two, preserving the order of every shadow and glint per pole.
  function polePair(x,y,u,v,r){
    const d=oval(x,y,r)
    d.moveTo(u+r,v)
    d.ellipse(u,v,r,r,0,0,turn)
    return d
  }
  let filings
  function fixedFilings(){
    const pairs=[]
    for(let i=0;i<25;i++){
      const u=(i%8-3.5)*3.43
      const x=350+u+sin(i*67),y=230+.51*u+2.7*Math.floor(i/8)+2*wave(i*.11)
      const x2=x+80,y2=y+56
      pairs.push([polePair(x,y,x2,y2,1.7),polePair(x-.4,y-.5,x2-.4,y2-.5,.5)])
    }
    return pairs
  }
  function magneticSeed(p){
    // Lower the poles into the soil, then lift the bound grains. Keep
    // the fingers, wrist, magnet and the first row of grains together.
    const lift=beat(p,.11,.89,.25),grip=beat(p,.03,.96,.08)
    const magnet='M408 137Q406 107 416 104L443 59Q446 50 463 48Q511 24 531 45Q551 71 563 119Q541 132 511 137L508 144C557 198 508 260 450 308L415 272C442 243 474 216 478 198Q474 204 467 209L454 201Q442 218 422 174Q412 176 371 246L335 223Q387 141 408 137Z'
    part('M498 146Q571 194 470 281L445 264Z M403 187L376 235L364 220Z M426 184L464 211L477 196L445 166Z',469,209,{back:'#eac28f'})
    const amount=lift*(4.7+.32*sin(2*turn*p))-.55*grip
    // Continue the engraved arcs all the way to the raised pole tips.
    const theta=amount*PI/180,k=cos(theta),s=sin(theta)
    const mx=(x,y)=>532+grip*2+(x-532)*k-(y-94)*s
    const my=(x,y)=>94-lift*6+(x-532)*s+(y-94)*k
    // The rim runs behind both poles. Restore the earth below its curve.
    clip('M357 194L391 192L377 227L337 223ZM424 249L466 216L510 207L485 274Z',()=>{
      c.globalAlpha=.93
      c.drawImage(image,278,119,64,66,333,178,65,64)
      c.drawImage(image,278,119,64,66,422,203,91,74)
    })
    clip('M335 223L373 232L369 247L356 246ZM416 248Q449 258 486 270Q474 300 443 312L418 292Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,373,257,42,24,334,222,44,26)
      c.drawImage(image,470,292,31,30,415,248,74,65)
    })
    stroke('M335 223Q417 242 488 272','#875335',1.25)
    stroke('M336 227Q417 247 487 276','#a76247',3.1,.72)
    if(lift){
      for(let i=0;i<28;i++){
        const u=(i%7-3)*4,x=351+u,y=231+u*.59,x2=431+u,y2=286+u*.59
        const t=(Math.floor(i/7)+.22+.7*wave(p*6+i*.37))/4
        const d=polePair(x+(mx(x,y)-x)*t,y+(my(x,y)-y)*t,
          x2+(mx(x2,y2)-x2)*t,y2+(my(x2,y2)-y2)*t,1.4+.4*wave(i*.37))
        fill(d,ink,lift)
      }
    }
    part(magnet,532,94,{back:'#eac28f',anchor:[540,91,39]})(grip*2,-lift*6,amount,()=>{
      if(!grip)return
      if(!filings)filings=fixedFilings()
      for(const [shadow,glint] of filings){
        fill(shadow,ink,grip)
        fill(glint,tea,grip)
      }
    })
    front('M460 47Q523 16 541 58Q565 100 574 188L600 212L600 0L521 0Z')
    const open=beat(p,.31,.986,.26)
    part('M246 136Q218 62 149 80Q116 96 116 121Q153 152 217 126Q235 119 241 145Z',245,132,{back:'#e9c293',anchor:[244,136,24]})(0,0,7.2*open)
    part('M248 132Q268 52 331 54Q348 54 369 72C350 131 272 98 251 146Z',249,134,{back:'#e8c295',anchor:[249,136,25]})(0,0,-7.8*open)
    // Smaller seedlings respond to the same breeze a little later.
    for(const [i,x,y] of [[0,34,220],[1,93,205],[2,149,201]]){
      const d=['M33 214L31 176Q10 178 3 169Q14 154 32 169Q42 151 64 159Q53 170 34 172L35 215Z',
        'M90 201L96 155Q76 156 68 149Q79 135 99 150Q113 134 131 146Q116 157 100 153L95 202Z',
        'M149 199L154 170Q138 172 133 161Q145 154 155 163Q167 152 179 162L158 167L152 201Z'][i]
      part(d,x,y,{anchor:[x,y-8,18]})(0,0,3.2*sin(turn*(2*p-i*.067)))
    }
  }
  function aquaponics(p){
    // The silhouette is measured at rest. The gate turns only after
    // the length and width have been sampled, then the fish breaks water.
    const gate=phase(p,.23,.715)
    wheel(94,151,40,43,turn*gate)
    front('M80 149Q94 124 107 149L105 177L81 177Z M52 177L139 177L143 196L53 196Z')
    for(let i=0;i<4;i++){
      const t=(p*7+i*.25)%1
      stream(65+22*t,58+39*t*t,72+17*t,63+40*t*t,74+16*t,68+40*t*t,2,ivory,sin(t*PI))
    }
    part('M115 277L130 260L145 264Q166 239 214 261Q193 284 175 278L162 283L164 278L143 273Z',161,269)(17*sin(turn*p),4*sin(3*turn*p),4*sin(turn*p))
    part('M408 309L429 302Q449 280 485 306L515 297L513 331L483 321Q444 336 408 309Z',454,309)(-19*wave(p),5*sin(2*turn*p),3*sin(turn*p))
    part('M466 356Q481 344 505 340Q532 329 560 353L590 350L582 379L560 369Q516 386 466 356Z',511,363)(-24*wave(p+.22),5*sin(turn*p),3*sin(2*turn*p))
    const fish='M248 253L254 251L259 258L265 244L270 246L270 250L321 273Q372 271 386 355Q355 378 279 347L273 340L277 355L264 349Q243 302 248 253Z'
    const look=beat(p,.005,.35,.08)
    const rise=beat(p,.28,.86,.16),snap=wave(4*p+.25)*rise
    const x=4*snap-5*rise,y=-5*rise-7*snap
    part(fish,352,356,{back:'#4b6874',anchor:[354,355,52]})(x,y,3*snap,()=>{
      part('M273 304Q290 305 317 343Q278 333 273 304Z',274,305,{anchor:[277,307,18]})(0,0,12*sin(6*turn*p)*rise)
      const jaw='M249 254L259 262L268 273Q264 280 251 279Z'
      part(jaw,265,274,{anchor:[262,274,12]})(0,0,-12*snap)
      brush(fish,442,phase(p,.01,.22),ivory,3,look)
      stroke('M259 260L353 354M271 317L321 275',pool,2.6,look)
    })
    // The four painted pellets are the first dose. Their trajectories
    // shorten as the mouth rises to the chute.
    for(const [i,x0,y0] of [[0,227,199],[1,235,211],[2,243,224],[3,252,237]]){
      const t=phase(p,.28+.064*(3-i),.416+.064*(3-i))
      const reset=phase(p,.77+.03*i,.87+.03*i)
      part(`M${x0-5} ${y0}Q${x0} ${y0-10} ${x0+5} ${y0}Q${x0} ${y0+10} ${x0-5} ${y0}Z`,x0,y0)
      const xx=x0+(255-x0)*t,yy=y0+(241-y0)*t*t,visible=1-phase(t,.82,1)
      if(visible){dot(xx,yy,4.3,ink,visible);dot(xx,yy,3.5,'#e79e44',visible)}
      if(reset){dot(x0,y0,4.3,ink,reset);dot(x0,y0,3.5,'#e79e44',reset)}
    }
    for(let i=0;i<7;i++){
      const t=clamp((p-.345-.039*i)/.146)
      if(!t||t===1)continue
      const xx=227+31*t,yy=200+(45+y*.63)*t*t
      dot(xx,yy,4.5,ink);dot(xx,yy,3.4,'#e79e44');dot(xx-1,yy-1,1.3,ivory)
    }
    for(let i=0;i<16;i++){
      const side=i%2?1:-1,t=clamp((p-.368-.056*(i%6))/.232)
      if(!t||t===1)continue
      const xx=(side>0?364:263)+side*(22+i*2.7)*t
      const yy=349-(46+i%4*13)*4*t*(1-t)+13*t
      fill(oval(xx,yy,2.1,4,side*(t-.5)*2),ivory,sin(PI*t))
    }
    if(rise)for(let i=0;i<7;i++){
      const xx=260+i*17,yy=348+6*sin(1.5*i+turn*p*3)
      stream(xx,yy+2,xx+17,yy-6,xx+27,yy+3,4,ivory,rise*.56)
    }
    for(let i=0;i<3;i++)ripple(324,356,129,cycles(p,.5,i/3))
  }
  function mosquitoLens(p){
    // The two veins are compared in the lower and upper wing. First
    // the insect tests its wings, then the field is traced onto the card.
    const settle=beat(p,.015,.61,.16)
    const flutter=settle*(.43+.57*wave(p*11+.22*sin(3*turn*p)))
    part('M180 157Q199 150 204 151C94 138 18 151 11 177C2 209 115 187 180 157Z',196,154,{back:'#e7c597',anchor:[194,152,36]})(0,0,-6*flutter)
    part('M208 153Q176 125 105 96C53 75 12 72 13 100Q22 144 125 148L205 154Z',198,150,{back:'#e7c597',anchor:[193,149,28]})(0,0,10*flutter)
    part('M174 154Q99 164 54 231L65 239Q140 197 175 181Z',170,166,{back:'#e7c597',anchor:[168,165,37]})(0,0,-2*sin(4*turn*p))
    part('M252 202L258 204Q266 245 287 284Q266 263 252 202Z',258,204)(0,0,8*sin(3*turn*p))
    part('M265 201Q301 234 315 287Q296 244 263 205Z',265,202)(0,0,6*sin(3*turn*p+.5))
    const a=beat(p,.17,.925,.13)
    const field=oval(407,105,71,72,.25)
    clip(field,()=>{
      // Translation of a section under a fixed instrument.
      c.globalAlpha=1
      c.drawImage(image,4*wave(p),-2*wave(p),600,400)
      for(const [i,d] of ['M328 116Q395 63 450 42','M327 135Q380 124 480 77','M341 164Q403 134 486 118'].entries()){
        brush(d,180,phase(p,.21+.1*i,.47+.1*i),indigo,3,a)
      }
    })
    const pen=phase(p,.56,.86),s=beat(p,.511,.97,.056)
    brush('M378 268Q407 235 429 250Q421 263 383 267Q416 254 423 271L383 268',169,pen,ink,2,s)
    const u=380+46*sin(PI*pen),v=267-15*sin(PI*pen)+7*sin(2*PI*pen)
    stream(u,v,u+18,v+36,u+48,v+72,6,ink,s)
    stream(u+4,v+8,u+22,v+39,u+48,v+72,3,tea,s)
    leaf(516,-13,cycles(p,.5,.05),232)
  }

  function adsorption(p){
    // The upper worker tips the pail at its mouth while the lower one
    // slides the collecting bowl under the stream.
    const pour=beat(p,.07,.82,.21),catching=beat(p,.02,.962,.18)
    part('M82 38L81 25L94 16Q65 14 86 2L107 3L111 6Q152 0 150 32L137 66L128 81L104 73L84 93Z',97,67,{anchor:[94,65,26]})(0,0,3.1*beat(p,.04,.84,.17)+.45*sin(turn*2*p),()=>{
      blink(129,44,8,24,shut(p,.28)+shut(p,.75))
    })
    // Keep the sleeve below the bun and rotate the pour around the
    // elbow. The supporting hand and rim travel with the same pail.
    part('M58 142Q69 100 153 56L165 53L167 28Q215 -9 228 17Q277 11 281 87L246 114L183 127L154 111L151 88L121 116L98 108L81 117L68 136Z',109,98,{anchor:[93,109,45]})(0,0,2.1*pour)
    front('M160 103L189 97L189 135L160 136Z')
    part('M83 181L86 160L62 156L62 151L77 151Q48 115 100 109Q119 106 128 118L135 126Q169 121 179 155L176 189L163 222L151 236L143 242L121 228L118 236L95 202L81 193Z',108,211,{anchor:[110,205,33]})(0,0,1.65*sin(turn*p),()=>{
      blink(158,194,7,26,shut(p,.45))
    })
    const slide=4.2*catching
    part('M101 359L128 328L135 330L148 312L188 342Q191 308 250 311C286 311 324 326 310 349L284 386Q272 400 230 394L212 396L180 389Z',112,354,{anchor:[126,338,51]})(slide,0,0,()=>{
      for(let i=0;i<3;i++)ripple(251-slide,341,46,cycles(p,1/4,i/3))
    })
    for(let i=0;i<7;i++){
      const k=(i-3)*4
      const d=new Path2D()
      d.moveTo(216+k,76-3*pour)
      d.quadraticCurveTo(265+k,79,274+k,157)
      stroke(d,'#c2cfca',4,.28*pour)
      const u=(8*p+i*.384)%1
      const x=k+216+98*u-40*u*u,y=77+6*u+73*u*u
      stream(x-3,y-8,x,y,x+1,y+4,2.5,ivory,sin(PI*u))
      const v=(10*p+i*.38)%1
      const xx=280-51*v+21*v*v+k*.32,yy=275+66*v
      stream(xx+1,yy-3,xx,yy,xx-2,yy+5,2,pool,sin(PI*v))
    }
    // Adsorption retains the incoming grains on charcoal, upstream
    // of the outlet. Collected matter remains on the filter.
    for(let i=0;i<19;i++){
      const opacity=beat(p,.01+i*.017,.97,.066)
      if(!opacity)continue
      const t=phase(p,.01+i*.017,.31+i*.017)
      const land=phase(p,.31+i*.017,.39+i*.017)
      const x=218+60*sin(t*PI*.5)+sin(i*3.97)*(12+land*58)
      const y=76+76*t*t+cos(i*5)*7+land*(15+i%6*4)
      dot(x,y,3.7,ink,opacity)
      dot(x,y,2.5,vermilion,opacity)
    }
    part('M472 123L505 129L516 119L547 117L545 109L559 101L569 110L567 132L587 127Q568 164 472 123Z',535,136)(10*sin(turn*p),3*sin(3*turn*p),2*sin(2*turn*p))
  }
  // Match the paper under each specimen with a patch from its own page.
  // Preserve the fibre scale rather than stretching a strip of the binding.
  const paperGrain=new Map()
  function pageAt(x,y){
    if(!paperGrain.has(x)){
      const tile=document.createElement('canvas')
      tile.width=tile.height=23
      tile.getContext('2d').drawImage(image,x,y,23,23,0,0,23,23)
      paperGrain.set(x,c.createPattern(tile,'repeat'))
    }
    return paperGrain.get(x)
  }
  function membrane(x,y,angle,side,size){
    c.save()
    c.translate(x,y);c.rotate(angle)
    c.scale(side*size,size)
    const wing='M0 0C29 -9 101 -18 99 0C95 21 51 21 0 5Z'
    fill(wing,'#f6d59d',.64)
    stroke(wing,'#69492c',1,.88)
    stroke('M1 1Q51 -3 98 0M7 3Q56 1 89 10M26 2L54 14M43 -2L66 -9M60 6L73 15M71 7L91 5','#7a4e30',.8,.76)
    stroke('M4 3Q54 16 88 12M56 -2L84 -7','#956c45',.67,.72)
    c.restore()
  }
  function mosquitoFusion(p){
    const lean=beat(p,0,.995,.153)
    part('M252 102Q213 40 266 17L256 6L258 0L367 0Q393 29 380 64L392 83Q348 155 321 163L309 134L319 101L295 105L288 124L274 121L282 101Z',314,49,{anchor:[319,12,81]})(-2.2*lean,4.6*lean,2.3*lean+sin(2*turn*p),()=>{
      blink(302,98,15,-34,shut(p,.201)+shut(p,.743))
    })
    front('M244 146L258 100L279 101L269 146Z M284 146L296 101L319 100L312 146Z')
    const turnKnob=sin(4*turn*p+.35*sin(turn*p))
    wheel(382,195,8,13,1.15*turnKnob)
    part('M378 178Q410 119 470 163L497 182L504 218L455 208L426 188L409 201L396 199L408 176L386 190Z',482,195,{anchor:[483,195,34]})(0,0,3.6*turnKnob)
    const run=beat(p,.138,.94,.15)
    part('M213 224L319 223L318 239L207 238Z',268,230)(-10*run,0,0)
    // Lift the drawings out of the two pages in succession. The legs
    // tuck up as each insect climbs and reach for paper before landing.
    const left=beat(p,0,.58,.145),right=beat(p,.19,.895,.175)
    // Continue both pages behind the legs at native grain size.
    fill('M41 360Q82 318 88 289Q157 279 262 292L271 374L263 390L126 391L46 387Z',pageAt(63,322))
    fill('M314 302L367 258L430 250L482 246L532 286L523 378L464 394L372 394L332 385Z',pageAt(504,321))
    function legs(rows,lift,delay){
      for(const [i,[x,y,k,l,u,v]] of rows.entries()){
        const reach=lift*(.65+.35*sin(turn*(p*3-delay-i*.18)))
        const a=k+(x-k)*.15*reach,b=l-4*reach
        stream(x,y,(x+a)/2,(y+b)/2-1,a,b,1.4,ink,.84)
        stream(a,b,(a+u)/2,b+(v-b)*.74,u+(k-u)*.29*reach,v-17*reach,1,ink,.78)
      }
    }
    for(const [i,a] of [left,right].entries()){
      const wing=a*(.28+.72*wave(16*p+.21*sin(5*turn*p)+i*.19))
      const dx=a*(i?-18:18)*sin(turn*(p*1.8-i*.26))
      const dy=a*(-27+6*sin(turn*(p*3-i*.31)))
      fill(oval((i?425:177)+dx*.65,i?325:332,64,10),ink,.105*a)
      c.save()
      c.translate(dx,dy)
      if(i){
        legs([[420,304,384,332,337,379],[423,305,406,348,382,390],[429,304,447,346,465,390],[430,305,468,339,514,376]],a,.31)
        part('M419 284Q423 278 428 284L433 303L423 314L416 302Z',424,293)(0,0,-4*a)
        stream(420,297,395,290-wing*6,375,263-wing*9,1.1,ink,.85)
        stream(429,296,455,286-wing*5,475,258-wing*6,1.1,ink,.85)
        stream(424,283,419,265,396,254,1,ink,.66)
        stream(424,283,434,263,450,256,1,ink,.66)
        part('M417 296L432 296Q436 344 426 370Q416 362 417 296Z',424,300)(0,0,11*a*sin(3*turn*p))
        membrane(420,300,-.15+.45*wing,-1,1)
        membrane(429,300,-.045-.44*wing,1,1)
      }else{
        legs([[168,310,98,356,54,365],[177,309,130,358,61,384],[184,313,163,362,135,387],[198,312,213,350,257,383],[207,317,224,349,266,367],[214,317,228,330,257,354]],a,0)
        part('M167 302L179 319L190 331L206 324Q222 328 217 312L206 308L198 297L180 291Z',192,310)()
        stream(214,316,238,310-wing*3,259,314-wing*5,1,ink,.81)
        stream(214,313,232,307-wing*6,247,297-wing*8,.8,ink,.76)
        part('M174 302L167 316L97 346Q111 327 174 302Z',164,310)(0,0,10*a*sin(3*turn*p))
        membrane(183,298,.13+.46*wing,-1,.86)
        membrane(181,299,-.08+.36*wing,-1,.93)
      }
      c.restore()
    }
    // Two encodings meet at the image on the glass slide.
    for(const [i,d] of ['M183 298L218 265L270 231','M425 298L371 253L270 231'].entries()){
      const t=phase(p,.27+.13*i,.68+.08*i)
      brush(d,205,t,i?indigo:vermilion,3,beat(p,.25,.94,.08))
    }
    stroke(oval(270,231,12,5),ink,2.5,beat(p,.69,.97))
  }
  function biodiversity(p){
    const call=beat(p,.18,.54,.14),turnHead=beat(p,.06,.73,.24)
    // The feet stay planted. Upper and lower mandibles hinge separately.
    part('M146 142Q117 99 171 88C137 56 258 46 267 90L247 85Q296 97 301 147Q248 105 199 131L202 159L186 181L171 147Z',175,147,{anchor:[167,147,46]})(2*turnHead,-2*turnHead,5*turnHead-11*call+sin(3*turn*p),()=>{
      const gape=call*(.28+.72*wave(7*p))
      fill('M213 106Q258 96 298 144Q256 115 216 117Z','#502a26',gape)
      part('M212 106Q258 96 299 145Q268 117 220 121Z',216,110,{anchor:[216,110,14]})(0,0,8*gape)
      const shutEye=shut(p,.14)+shut(p,.51)+shut(p,.885)
      fill(oval(204,99,6.6,6.2),'#442b23',shutEye)
      stroke('M198 100Q204 103 211 99',ink,1.7,shutEye)
    })
    const flap=beat(p,.31,.735,.1)*wave(5*p)
    // The pale tail is tucked beneath the primaries. Complete its hidden
    // tip before lifting the wing so no forest shows between feathers.
    part('M20 267L72 259L53 387Q41 407 0 395L0 347Z',53,265,{anchor:[51,267,39]})(0,0,-2.8*beat(p,.32,.81,.14)*wave(5*p-.13))
    clip('M24 258L75 252L69 275L21 294Z',()=>{
      c.globalAlpha=1;c.drawImage(image,25,291,39,24,20,251,55,44)
    })
    part('M181 144C166 113 73 135 47 194Q8 248 15 289Q54 279 147 213Q188 179 181 144Z',155,153,{anchor:[155,153,52]})(0,0,4.1*flap+.55*sin(3*turn*p))
    const shutter=beat(p,.42,.51,.035)
    fill(oval(457,158,13,17),ink,shutter)
    for(let i=0;i<6;i++){
      const a=turn*i/6
      stroke(new Path2D('M'+(457+3*cos(a))+' '+(158+3*sin(a))+'l'+9*cos(a+.41)+' '+9*sin(a+.41)),tea,1.3,shutter)
    }
    const developed=phase(p,.514,.803)
    part('M447 279L454 231L496 232L490 284Z',474,233)(0,0,9*sin(4*turn*p)*beat(p,.423,.911,.09),()=>{
      c.save()
      c.translate(455,237);c.rotate(.094)
      if(developed){
        c.globalAlpha=beat(p,.51,.989,.096)
        c.drawImage(image,122,17,183,209*developed,0,0,33,38*developed)
      }
      c.restore()
    })
    leaf(282,-19,p,350)
    leaf(111,-60,cycles(p,1,.57),248)
  }

  function coffeeTriple(p){
    const leaves=[
      'M189 366L174 327L131 303Q54 264 62 197Q57 165 102 109L100 98Q118 113 145 112Q203 146 209 240L188 319L196 365Z',
      'M194 365L205 334Q195 314 202 278L209 230Q222 187 274 166L328 159L347 149Q338 167 351 188Q372 248 302 293L270 311Q219 326 197 366Z',
      'M233 370Q269 342 277 334L310 296L325 279L343 246L363 235L399 210L445 203L491 196L526 190L504 218L501 249L495 282L480 303L454 318L437 323L413 348Q378 347 348 355L306 354Q271 343 233 370Z'
    ]
    const brass='M236 81L244 54L264 30L310 37L322 56L304 114Q274 149 234 113Z'
    const eyepieces=[brass,'M315 110L344 57L393 71L401 93L382 132Q335 161 315 124Z','M398 130L422 79L473 88L481 117L469 156Q414 184 397 138Z']
    const pivots=[[193,365],[194,366],[234,369]]
    // Independent leaves lift off the folio in the order examined.
    for(const [i,x,y] of [[0,272,98],[1,353,114],[2,436,138]]){
      const t=.013+i*.246,a=beat(p,t,t+.36,.134)
      part(leaves[i],...pivots[i],{back:'#e9c89b',anchor:[...pivots[i],48]})(0,0,[-2.4,2.2,2.2][i]*a)
      part(eyepieces[i],x,y,{back:'#37291c',anchor:[x+10,y-45,36]})(-1.4*a,3*a,-1*a,()=>{
        const iris=beat(p,t+.11,t+.263,.049)
        fill(oval(x,y,29,23,.35),ink,.73*iris)
        stroke(oval(x,y,26-18*iris,20-14*iris,.35),tea,2.4,iris)
      })
      const r=beat(p,.785,.997,.075)
      const mark=['M129 203l10 10 21-27','M244 235l10 10 21-27','M382 271l10 10 21-27'][i]
      brush(mark,57,phase(p,.79+i*.033,.88+i*.033),ivory,4,r)
    }
    wheel(159,63,38,12,.38*sin(6*PI*p))
  }
  // The patches behind the leaf and the magnifying glass never move.
  // Prepare them once, with the same source grain as the moving print.
  barako.underlay=()=>{
    clip('M173 48L208 60L227 89L189 79Z',()=>{
      c.globalAlpha=1;c.drawImage(image,219,55,33,22,166,43,69,52)
    })
    // Carry the paper grain behind the raised glass. Keep the lens
    // just clear of the outlined margin of the specimen.
    clip('M294 154L325 145L356 155L384 159L389 183L362 209L328 205Z',()=>{
      c.globalAlpha=.89
      c.drawImage(image,303,127,50,19,294,144,51,31)
      c.drawImage(image,303,127,50,19,345,144,56,31)
      c.drawImage(image,303,127,50,19,311,175,78,36)
    })
  }
  function barako(p){
    const shift=beat(p,0,1,.17),wrist=sin(3*turn*p)*shift
    const roll=1.65*sin(turn*2*p)-1.1*shift
    // The lower thumb is in front of the blade. Roll the specimen
    // against it while the other hand searches along the central vein.
    const blade='M0 0L30 24Q71 14 124 34Q161 35 207 65L219 94L260 119Q285 131 291 161L298 174L306 198L316 208Q342 230 348 293L363 329Q382 340 383 363L351 361L281 335L258 337L203 330L155 318L112 301L65 274L52 224L23 202L5 168L7 117L6 69L10 36Z'
    part('M3 80Q-1 157 16 194L48 225L61 275L106 305L200 335L245 338L237 319L116 281L76 261L21 141Z',122,189,{back:'#e5bc8e'})
    part('M5 88L39 200L76 238L138 281L254 303L292 335L193 334L127 315L75 285L48 222L17 199Z M13 20L99 18L203 60L264 120L292 169L211 134Z',210,200,{back:'#ebc394'})
    // The thumb wraps round the brass shank. Trace the fingers and
    // forearm right into the cuff so the wrist never splits at the fold.
    const hand='M295 164Q302 148 321 150Q333 149 338 166Q354 156 358 185L364 176Q376 149 402 165L404 222L425 222L441 263L450 281L432 344L402 297L381 279L370 264Q343 253 348 225Q340 211 354 206L341 187L337 201Q333 207 318 208Q295 207 295 164Z'
    part('M306 150L334 149L346 174L360 164L399 156L403 187L347 184L329 213Z',340,174,{back:'#edc69c'})
    part(blade,305,324,{back:'#ebc394',anchor:[307,324,75]})(0,0,roll,()=>{
      // Carry the dark midrib all the way through the frame edge.
      stroke('M-15 -17L18 31L46 62','#574123',3.3)
      stroke('M-15 -17L18 31L46 62','#b89245',1.7)
      for(const [i,x,y] of [[0,241,198],[1,146,102],[2,67,143],[3,84,237]]){
        const a=beat(p,.127+.162*i,.952,.082)
        stroke(oval(x,y,15+6*(1-a)),vermilion,2.9,a)
      }
    })
    front('M280 308Q278 292 304 302L342 324L384 365L400 385L355 390L293 350L262 347L241 335L282 337L324 351Z')
    // The thumb and index finger remain closed around the handle.
    // Pivot at the cuff while the lens sweeps over the rust patches.
    part(hand,422,296,{back:'#eac08e',anchor:[423,298,53]})(-2*shift,wrist,-13*shift+4.6*wrist-2*sin(turn*2*p),()=>{
      clip(oval(312,181,9,21,-.35),()=>{
        c.globalAlpha=.87*shift
          c.drawImage(image,252+10*wrist,205-13*wrist,12,27,301,159,22,44)
      })
      stroke(oval(312,179,9,19,-.35),ivory,1.5,.48*shift)
    })
    // Face in front of the wrist. Limit the nod at the nape where the
    // collar hides the joint, leaving the hair and ribbon undisturbed.
    part('M390 146Q387 99 430 65Q480 36 532 89L548 150L538 232L512 242Q464 307 442 260L434 244L424 225Q401 231 402 214L401 168Z',492,155,{anchor:[491,154,94]})(-2.6*shift,0,-3.5*shift+1.2*sin(3*turn*p-.39),()=>{
      blink(415,166,11,-30,shut(p,.22)+shut(p,.634))
    })
  }
  function liberica(p){
    const focus=beat(p,.042,.906,.235)
    const adjust=sin(turn*3*p)*beat(p,.12,.766,.18)
    part('M448 202Q454 170 488 154Q507 119 557 124Q567 140 546 146L549 158Q594 166 553 214L530 268L511 262Q476 294 464 262L450 243Z',525,221,{anchor:[526,237,41]})(-2*focus,0,-2.4*(1-focus)+.45*sin(2*turn*p),()=>{
      blink(456,217,7,-19,shut(p,.128)+shut(p,.612))
    })
    wheel(418,303,11,12,.85*adjust)
    part('M424 297L444 279L475 291L496 325L480 349L450 329L425 310L435 298Z',486,328,{anchor:[480,326,32]})(0,0,3.7*adjust)
    // Both lenses ride the brass track as focus is adjusted.
    part('M164 231Q212 172 289 172L325 191Q295 204 310 257Q271 301 219 253L167 237Z',165,232,{anchor:[175,230,38]})(0,0,-1.7*wave(2*p))
    part('M306 211Q336 177 363 208L371 208Q399 171 422 197Q439 261 378 245L365 237Q315 291 306 237Z',360,227)(-4*focus+2*adjust,2*focus,0)
    part('M71 81L109 85L100 60L110 53L123 84L148 72L132 99L145 120L110 105L87 125L93 96Z',110,95)(0,0,9*sin(2*turn*p))
    for(let i=0;i<5;i++){
      const u=cycles(p,1,.192*i)
      const x=102+44*sin(i*3.5)+56*sin(u*4)+73*u
      const y=85+221*u+19*cos(i)
      c.save()
      c.translate(x,y)
      c.rotate(11*u+4*i)
      c.scale(.3+.7*Math.abs(cos(10*u)),1)
      fill('M0 11Q-10-7 0-12Q10-6 0 11Z',ivory,sin(u*PI))
      c.restore()
    }
  }
  function fishSpecies(p){
    // On a gyotaku sheet, the raised fins move before the paper takes
    // the impression. A second contour records a rotated training copy.
    part('M449 64Q454 30 475 26Q474 2 512 3L532 21L561 33L552 62L548 94L532 129L518 148Q506 148 485 124Q457 110 449 64Z',532,93,{anchor:[536,93,38]})(-2*wave(p),wave(p),-2.7*wave(p)+.4*sin(3*turn*p),()=>{
      blink(499,100,7,-37,shut(p,.35)+shut(p,.87))
    })
    const rub=beat(p,.015,.89,.15),press=wave(3*p)*rub
    // Continue the mottled impression beneath the rubbing pad.
    clip('M402 247Q429 229 480 244L475 280L402 281Z',()=>{
      c.globalAlpha=1
      for(const x of [397,419,441,463])c.drawImage(image,376,251,22,33,x,240,22,42)
    })
    part('M398 129Q417 101 440 126Q437 173 448 217L462 226Q484 232 479 260C467 289 398 284 401 249Q402 236 417 229L421 215Q399 154 398 129Z',418,126,{anchor:[418,131,41]})(-2*press,-1.8*press,6.1*press-2.1*rub)
    for(const [i,d,x,y] of [[0,'M210 101L276 77L269 109L293 138L211 132Z',218,116],
      [1,'M306 187L366 154L349 185L384 201L314 197Z',325,191],
      [2,'M462 263Q513 240 525 245L531 266L538 309L479 297Z',483,278]]){
      const a=beat(p,.035+.18*i,.593+.169*i,.105)
      part(d,x,y,{anchor:[x,y,26]})(0,0,7.5*sin(turn*(5*p-i*.23))*a)
    }
    part('M97 135L170 119L125 151L99 154Z',102,141)(0,0,12*sin(4*turn*p))
    part('M344 296L382 274L373 328L344 308Z',345,300)(0,0,-14*sin(5*turn*p))
    c.save()
    c.translate(178,213);c.rotate(.084*wave(p));c.translate(-178,-213)
    const edge='M64 248Q164 190 324 183L371 157L347 186L381 201L326 193Q154 286 64 248Z'
    brush(edge,722,phase(p,.17,.79),indigo,3,beat(p,.15,.97,.095))
    c.restore()
  }
  return {
    'magnetic-seed':magneticSeed,aquaponics,'mosquito-lens':mosquitoLens,
    adsorption,'mosquito-fusion':mosquitoFusion,biodiversity,
    'coffee-triple':coffeeTriple,'barako-leaf':barako,liberica,
    'fish-species':fishSpecies
  }
}


// A plate is 600 × 400. The scanner, films and figures share that frame.
// Contour lines and feature marks are illustrations, not patient predictions.
function anatomyScenes({c,image,ink,red,ivory,gold,blue,turn,sin,cos,wave,
  fill,stroke,clip,trace,wheel,phase,beat,brush,part,blink}){
  const indigo='#263548', cinnabar='#a13624'
  function etch(d,length,t,color,a=1,width=3){
    if(t<=0||a<=0)return
    brush(d,length,t,ink,width+2,.55*a)
    brush(d,length,t,color,width,a)
    if(t<1)trace(d,length,t,ivory,width,21,a)
  }
  // Carry the return stroke through the loop seam. An uneven rate
  // puts most travel in the reach and leaves time to study the plate.
  const gesture=(p,offset)=>wave(p+offset+.074*sin(turn*p))
  function nod(head,x,y,angle,p,eyeX,eyeY,width,tilt,t0,skin,lean=0){
    // Lids close faster than they reopen. Each person looks up at a
    // different point in the action, including on the shared viewer.
    const t=(p+1-t0)%1
    const breath=wave(p*2+.17*t0)-wave(.17*t0)
    part(head,x,y,{anchor:[x,y,19]})(lean,-.7*breath+.24*lean,angle+.38*breath,()=>{
      blink(eyeX,eyeY,width,tilt,beat(t,0,.029,.012),skin)
    })
  }
  // The inner thumb crease rolls towards the grip before the load
  // moves. Work within the palm, leaving its contact edge in place.
  function pinch(d,x,y,angle){
    if(Math.abs(angle)<.01)return
    clip(d,()=>{
      c.translate(x,y);c.rotate(angle*turn/360)
      c.globalAlpha=1;c.drawImage(image,-x,-y,600,400)
    })
  }
  function line(x,y,u,v){
    const d=new Path2D()
    d.moveTo(x,y);d.lineTo(u,v)
    return d
  }
  // Take grain from this particular print once per material.
  const swatches=new Map()
  function swatchAt(sx,sy,size=12){
    const key=sx+sy*600+size*240000
    if(!swatches.has(key)){
      const swatch=document.createElement('canvas')
      swatch.width=swatch.height=size
      swatch.getContext('2d').drawImage(image,sx-size/2,sy-size/2,size,size,0,0,size,size)
      swatches.set(key,c.createPattern(swatch,'repeat'))
    }
    return swatches.get(key)
  }
  // Match both sides of a rotating wrist to the fixed inner edge of
  // its cuff. A small camber keeps the tendons continuous under load.
  function reach(x,y,dx,dy,angle,ax,ay,bx,by,ux,uy,vx,vy,sx,sy,bow=1.2){
    const r=angle*turn/360,k=cos(r),s=sin(r)
    const ex=x+dx+(ux-x)*k-(uy-y)*s,ey=y+dy+(ux-x)*s+(uy-y)*k
    const fx=x+dx+(vx-x)*k-(vy-y)*s,fy=y+dy+(vx-x)*s+(vy-y)*k
    const a=(ax+ex)*.5,b=(ay+ey)*.5-bow,d=(bx+fx)*.5,e=(by+fy)*.5+bow
    const patch=new Path2D(),edge=new Path2D()
    patch.moveTo(ax,ay);patch.quadraticCurveTo(a,b,ex,ey)
    // Overlap the carved hand by a few pixels so its antialiased edge
    // always blends against skin sampled from this same print.
    const overlap=6/(Math.hypot(ex-ax,ey-ay)+Math.hypot(fx-bx,fy-by))
    patch.lineTo(ex+(ex-ax)*overlap,ey+(ey-ay)*overlap)
    patch.lineTo(fx+(fx-bx)*overlap,fy+(fy-by)*overlap)
    patch.lineTo(fx,fy);patch.quadraticCurveTo(d,e,bx,by);patch.closePath()
    fill(patch,swatchAt(sx,sy))
    edge.moveTo(ax,ay);edge.quadraticCurveTo(a,b,ex,ey)
    edge.moveTo(bx,by);edge.quadraticCurveTo(d,e,fx,fy)
    stroke(edge,ink,1.05,.89)
  }
  // Register a negative space for the rest pose of a wrist. The
  // replacement forearm is drawn from the fixed cuff to the moving hand.
  const hollow=d=>{part(d,0,0)}
  function restore(d,dx=0,dy=0){
    clip(d,()=>{
      c.globalAlpha=1
      c.drawImage(image,dx,dy,600,400)
    })
  }
  function tumb(p){
    // The physician's wrist, thumb and lens barrel move as one. Counter-
    // wound rims leave a real hole in the brass for the tissue underneath.
    wheel(170,46,24,11,turn*(p+.085*sin(turn*p)))
    const sample=.74*gesture(p,.201)+.26*beat(p,.005,.56,.186),check=beat(p,.417,.945,.161)
    const angle=5.2*sample-2.1*check+.8*beat(p,.28,.48,.09)
    const dx=-3*sample+1.5*check,dy=1.2*sample
    const hand='M566 267Q542 285 528 331Q522 329 514 319Q495 313 487 293Q477 299 473 276Q460 284 460 254L447 236L454 217L464 216Q480 195 495 196L535 211L543 217Q551 216 554 232Z'
    const glass='M460 197C460 291 320 291 320 197C320 103 460 103 460 197Z M450 197C450 117 330 117 330 197C330 277 450 277 450 197Z M442 209L466 221L455 245L435 236Z'
    // The center follows the wrist in world coordinates. Sample from the
    // underlying print instead of dragging the red feature with the glass.
    const theta=angle*turn/360
    const cx=541+dx-151*cos(theta)+99*sin(theta)
    const cy=296+dy-151*sin(theta)-99*cos(theta)
    part(glass,541,296)(dx,dy,angle,()=>{
      const aperture=new Path2D()
      aperture.arc(390,197,62,0,turn)
      const k=1.29+sample*1.2+check*.48
      clip(aperture,()=>{
        c.translate(390,197);c.rotate(-theta)
        c.globalAlpha=1
        c.drawImage(image,-cx*k,-cy*k,600*k,400*k)
        const contour='M-14 2Q-20-10-6-9Q7-19 14-5Q16 8 5 8Q-10 17-14 2Z'
        c.translate((399-cx)*k,(185-cy)*k);c.scale(k,k)
        etch(contour,96,phase(p,.62,.8),ivory,beat(p,.61,.965,.065),1.7)
      })
      stroke(aperture,ink,2)
    })
    part(hand,541,296,{anchor:[545,294,24]})(dx,dy,angle,()=>{
      pinch('M455 237Q463 226 477 238L492 255L482 264L460 247Z',487,256,2.4*beat(p,.01,.63,.135)+1.6*check)
    })
    // Cuff overlaps the base of the palm.
    clip('M507 400Q516 332 540 294Q560 262 588 265L600 266L600 400Z',()=>{
      c.globalAlpha=1;c.drawImage(image,0,0,600,400)
    })
  }
  function glottis(p){
    // Trace a complete glottal cycle at the loop boundary. The probe
    // follows two longer inspection strokes, independent of the folds.
    const close=wave(4*p+.19+.12*sin(turn*p)+.045*sin(turn*3*p))
    const sample=.55+.45*close
    const probe=wave(p+.15+.08*sin(turn*p))
    const recheck=beat(p,.53,.945,.19)
    // Anchor the upper commissure. The two mucosal margins approach,
    // the dark aperture narrows, and the tracing follows the open gap.
    for(const side of [-1,1]){
      c.save()
      c.translate(369,105);c.rotate(.037);c.scale(side,1)
      const curve=14-13*close,base=29-25*close
      const tissue=new Path2D()
      tissue.moveTo(3,0);tissue.quadraticCurveTo(curve,69,base,151)
      tissue.quadraticCurveTo(40,147,57,135);tissue.quadraticCurveTo(33,47,15,4);tissue.closePath()
      const g=c.createLinearGradient(2,64,48,54)
      g.addColorStop(0,'#f4dcb6');g.addColorStop(.56,'#eec593');g.addColorStop(1,'#bc6950')
      fill(tissue,g,.97*sample)
      // Carry the fine longitudinal striations with the inner margin.
      for(let i=1;i<=3;i++){
        const fibre=new Path2D()
        fibre.moveTo(3+i*1.9,2);fibre.quadraticCurveTo(curve+5*i,68,base+6*i,151-2*i)
        stroke(fibre,i===1?ivory:cinnabar,i===1?1.65:1,.16*sample)
      }
      const edge=new Path2D()
      edge.moveTo(3,0);edge.quadraticCurveTo(curve,69,base,151)
      stroke(edge,cinnabar,2,sample)
      etch(edge,156,phase(p,.2,.53),ivory,beat(p,.18,.9),2.4)
      c.restore()
    }
    // Work the lower lever. The upper arm follows its moving hinge.
    const crank=-8.2*probe-4.2*recheck
    const rad=crank*turn/360
    const y=269+130*sin(rad)-18*cos(rad)
    const x=171+130*cos(rad)+18*sin(rad)
    const upper='M191 175L265 192L316 230L311 246L298 245L254 209L187 188Z'
    part(upper,189,182,{anchor:[189,182,8]})(0,0,(Math.atan2(y-182,x-189)-Math.atan2(69,112))*360/turn)
    const hand='M164 269L164 256L199 252L220 237Q232 234 240 241L249 242L274 239L313 246Q343 253 367 279L362 282Q336 258 310 258L271 256L250 260Q250 277 240 276Q229 296 217 307L190 285L194 273L164 277Z'
    hollow('M179 309L191 284L219 302L200 332Z')
    reach(171,269,0,0,crank,180,309,201,332,191,285,218,306,201,300)
    part(hand,171,269)(0,0,crank,()=>{
      pinch('M216 250L238 241Q251 252 244 266L228 275Z',222,264,crank*.4)
    })
    restore('M162 314L179 306Q200 311 204 343L196 387L172 380Z')
    nod('M29 32L52 13Q94-13 127 17Q159 35 142 81L129 86L126 109L111 116L83 102L55 78L42 56Z',75,86,2.7*wave(p+.245)-1.65*recheck,p,115,70,10,19,.52,undefined,1.4*probe)
    nod('M16 200Q19 162 41 160L45 146Q77 134 109 153Q137 164 131 210L125 223L126 242L116 244L111 254L102 261L98 268L77 265L35 215Z',60,218,-3*wave(p+.21)-.85*recheck,p,120,212,11,34,.33,undefined,1.65*probe)
  }
  function liver(p){
    // A pin runs through the foremost film. The hand under the page
    // swings with the bottom edge, while the upper fingers keep it taut.
    // The upper grip slides along the rack. The lower one first
    // catches up with the film, then rights it for the second look.
    const lift=wave(p+.176+.065*sin(turn*2*p))
    const catchUp=wave(p+.135+.065*sin(turn*(2*p-.07)))
    const adjust=beat(p,.495,.85,.16)
    const tilt=-5.1*catchUp-1.6*adjust+.55*wave(p*3-.145)
    const dx=8.3*lift+2*adjust,dy=-dx*.115
    const sheet='M199 82L241 78L392 100L367 278L274 265L238 268L171 263Z'
    // Expose the rack behind the lifted corner, using clean paper
    // outside the film stack and a continuous lower brass rail.
    restore('M178 265L270 265L241 312L209 317L187 291Z',-115,-16)
    stroke(line(190,288,315,269),ink,6)
    stroke(line(190,288,315,269),'#bc8d53',4)
    const grip='M175 106L194 82L208 63Q216 54 229 59Q244 58 248 82L245 90L235 83L210 109L193 116L186 127Z'
    const palm='M200 290Q211 267 232 265L259 255L262 262L249 269L275 263L248 301L214 312Z'
    part(sheet,322,91)(dx,dy,tilt,()=>{
      const organ='M202 245Q193 235 200 187Q214 110 316 134L361 127Q392 131 369 163Q342 176 330 203L283 209Q220 251 202 245Z'
      etch(organ,491,phase(p,.16,.56),ivory,beat(p,.14,.91,.085))
      const lesion='M218 204Q219 194 232 192Q247 193 242 205Q238 212 223 212Q216 210 218 204Z'
      etch(lesion,76,phase(p,.49,.79),blue,beat(p,.48,.93,.08))
    })
    hollow('M163 120L176 106L187 127L161 172Z')
    // Both wrists borrow the clear grain below the film. The top
    // grip is too narrow to sample without picking up the rack ink.
    reach(322,91,dx,dy,tilt,162,120,162,170,175,106,186,127,197,308)
    part(grip,322,91,{back:'#dcac73'})(dx,dy,tilt,()=>{
      pinch('M201 74Q221 56 239 73L244 80L224 75L207 87Z',204,82,2.35*lift-1.8*adjust)
    })
    hollow('M167 313L202 287L217 310L176 349Z')
    reach(322,91,dx,dy,tilt,167,313,177,349,201,289,215,311,197,308)
    part(palm,322,91)(dx,dy,tilt,()=>{
      pinch('M226 271L256 261L251 270L238 284L226 283Z',227,277,3.5*lift+2.15*adjust)
    })
    restore('M131 329L151 315Q176 301 178 343L180 398L129 397Z')
    nod('M13 119Q27 93 74 96Q129 92 146 155L154 180L148 182L152 207Q150 222 103 213L87 233L46 172L31 159L38 120L16 130Z',81,191,3*wave(p+.235)-1.7*adjust,p,124,160,14,0,.67,undefined,2.5*catchUp)
  }
  function vision(p){
    // The rigid screen pivots around its center hinge. Orthographic
    // projection shortens the right panel as it turns toward the viewer.
    const open=.56*gesture(p,.186)+.44*beat(p,.01,.95,.215)
    const yaw=.354*open+.016*beat(p,.16,.41,.115),depth=cos(yaw),travel=227*(depth-1)
    const screen='M284 37L512 4L512 398L284 377Z'
    hollow('M531 15Q548 16 554 73L541 60Z')
    const sleeve='M483 10L484 2L518 0Q544 12 546 41Q549 61 554 70L530 95Q508 84 510 48L490 27L491 16L509 21L505 11Z'
    c.save()
    c.translate(284,0);c.transform(depth,.042*sin(yaw),0,1,0,0);c.translate(-284,0)
    part(screen,284,38,{back:'#d8ae80'})(0,0,0,()=>{
      const folds=['M288 168Q344 170 315 117C260 18 399 45 349 116Q330 144 302 154',
        'M310 223Q345 132 403 104C470 77 434 184 388 164Q348 155 333 197',
        'M325 228C371 206 361 161 408 185S472 228 433 255Q414 266 397 260',
        'M296 301Q319 260 376 310C426 354 358 395 326 350Q302 332 302 367']
      folds.forEach((d,i)=>etch(d,355,phase(p,.34+.09*i,.6+.09*i),i%2?ivory:gold,beat(p,.31,.96,.1),2.8))
    })
    c.restore()
    const drop=227*.042*sin(yaw)
    hollow('M551 67L565 77L550 120L528 94Z')
    reach(511,12,travel,drop,-1.6*open,562,78,550,119,553,69,529,94,531,57,.6)
    part(sleeve,511,12,{back:'#ddb283'})(travel,drop,-1.6*open)
    restore('M561 73L600 94L600 197L536 180Q540 146 561 73Z')
    // Group adjacent patches in staggered windows. Each tile lifts from
    // its own footprint and settles before the next window passes.
    const left='M283 47Q180 32 104 132Q19 254 132 378L282 370Z'
    if(p<=.01||p>=.613)return
    clip(left,()=>{
      c.fillStyle=indigo;c.strokeStyle='#ffe1a2';c.lineWidth=1.4
      for(let i=0;i<10;i++){
        const a=beat(p,.01+i*.037,.28+i*.037,.124)
        if(!a)continue
        for(let j=0;j<15;j++){
          const x=63+22*i,y=44+22*j,v=a*(j%2?-1:1)
          c.globalAlpha=.59*a;c.fillRect(x,y,22,22)
          c.globalAlpha=1
          c.drawImage(image,x,y,22,22,x+v*3,y-a*7,22,22)
          c.globalAlpha=.68*a
          c.strokeRect(x+v*3,y-a*7,22,22)
        }
      }
    })
  }
  function stomach(p){
    // Insert the specimen at the right, press the paper bellows inward
    // and bring three independently traced features onto the same front.
    const feed=.66*gesture(p,.163)+.34*beat(p,.02,.976,.168)
    const close=(.73*beat(p,.17,.84,.165)+.27*gesture(p,.114))*(1-.21*wave(3*p+.33))
    const card='M456 129L521 118L519 194L479 205L477 144L456 149Z'
    const arm='M550 141Q539 133 536 122L532 127Q530 132 525 129Q519 135 516 131Q510 130 511 120L515 109L532 100L546 110L565 128Z'
    // Continue the patterned robe behind the hand. The original tray
    // and the three prints in it remain below the lower rail.
    fill('M495 127L545 120L574 137L587 177L577 177L574 175L518 172L516 193L492 195Z',swatchAt(533,159,22))
    hollow('M564 128L589 140L588 181L549 141Z')
    const shift=-18*feed,drop=3*feed
    part(card,521,118,{back:'#695a3f'})(shift,drop,-1.5*feed)
    reach(521,118,shift,drop,-1.5*feed,588,141,587,179,564,128,549,141,574,148,1.8)
    part(arm,521,118)(shift,drop,-1.5*feed)
    restore('M586 134L600 140L600 207L588 191Z')
    // The near guide sits in front of the sliding card.
    clip('M436 153L478 145L479 214L439 222Z',()=>{
      c.globalAlpha=1;c.drawImage(image,0,0,600,400)
    })
    const folds='M324 145L426 149L425 229L324 279Z'
    clip(folds,()=>{
      // Each pleat pivots about the preceding valley. Lay the edges
      // back over the shadowed material as the distances shorten.
      fill(folds,'#202331',.92*close)
      for(let i=0;i<8;i++){
        const t=i/8,x=324+(106-15*close)*t
        const w=13.25-1.875*close
        const up=141+9*t,down=280-53*t
        const ridge=new Path2D()
        ridge.moveTo(x,up);ridge.lineTo(x+w,up+4)
        ridge.lineTo(x+w,down-8);ridge.lineTo(x,down);ridge.closePath()
        const g=c.createLinearGradient(x,0,x+w,0)
        g.addColorStop(0,'#9d866d');g.addColorStop(.18,'#59525a')
        g.addColorStop(.77,'#1f2029');g.addColorStop(1,'#31303b')
        fill(ridge,g,.91*close)
      }
    })
    const carrier='M408 115L446 125L441 233L410 256L412 235L423 230L425 150L402 139Z'
    part(carrier,425,162)(-14*close,0,0)
    const lines=[
      'M227 155Q225 192 242 183C295 178 260 287 206 244Q190 222 180 245',
      'M235 187C260 210 200 230 222 248M245 186C261 218 224 225 232 247M253 191C271 209 245 238 243 243',
      'M203 219Q235 234 262 202M228 195Q250 189 271 209M217 236Q254 229 267 222'
    ]
    lines.forEach((d,i)=>etch(d,i?112:253,phase(p,.15+i*.2,.43+i*.2),[cinnabar,red,ivory][i],beat(p,.14,.94,.085),i?2.7:4))
    nod('M12 50Q12 11 44 17Q75-12 112 19Q137 35 129 80L118 95L116 118L97 121L73 104L53 126L39 77Z',64,91,2.7*feed-1.4*close,p,105,72,12,17,.73)
    nod('M42 181Q58 122 112 142Q154 145 158 223L150 228L147 246L136 254L103 245L86 255L68 213L43 197Z',79,209,-1.55*close,p,145,194,10,25,.48)
    nod('M500 58Q494 23 523 10Q541-6 562 1Q575 9 574 44L589 56L568 101L553 91L538 92L518 80Z',565,51,-2.7*feed-1.15*beat(p,.4,.74,.14),p,530,61,10,-38,.19)
  }
  function endoscope(p){
    // A hand rocks the crank through a working stroke and its return.
    // Drive belt and drum follow the crank, the cable tip follows last.
    const drive=.68*gesture(p,.175)+.32*beat(p,.016,.97,.23)
    const swing=drive*(15-5*wave(3*p-.2))+3*beat(p,.36,.65,.14)
    const hand='M77 231L108 218Q119 216 135 231L129 236Q136 243 128 267L120 263L115 250L107 258L94 278Z'
    // Only the wheel is circular. Keep the square casing stationary.
    const hub='M83 289C83 232 169 232 169 289C169 347 83 347 83 289Z'
    part(hub,126,291)(0,0,swing)
    hollow('M48 266L78 230L95 277L67 301Z')
    reach(126,291,0,0,swing,49,266,67,300,78,231,94,277,72,263,.7)
    part(hand,126,291,{back:'#422c22'})(0,0,swing)
    restore('M1 253L49 264Q83 284 55 346L0 391Z')
    for(let i=0;i<4;i++){
      const u=(drive*2+i/4)%1
      stroke(line(110+50*u,197,111+50*u,227),ivory,1.2,.55*sin(u*turn*.5))
    }
    const tip='M316 365Q334 366 358 360L394 349Q413 350 413 369Q411 388 392 386L355 381L316 382Z'
    const steer=.61*beat(p,.1,.972,.17)+.39*gesture(p,.125)
    part(tip,316,373,{anchor:[316,373,8]})(0,0,-7*steer+9*wave(3*p+.32)*steer)
    // Probe translation exposes successive folds beneath the rim.
    const window=new Path2D()
    window.ellipse(428,144,96,101,0,0,turn)
    clip(window,()=>{
      const x=steer*(-17+7*cos(turn*3*p)),y=steer*9*sin(turn*2*p)
      c.globalAlpha=1
      c.drawImage(image,428*(-.3)+x,144*(-.3)+y,780,520)
      const regions=['M357 99Q358 76 385 75Q412 75 411 97Q381 128 357 99Z',
        'M385 174Q413 158 446 188Q409 206 385 174Z',
        'M468 117Q506 108 503 153Q477 175 463 148Z']
      c.translate(x,y)
      regions.forEach((d,i)=>{
        const a=beat(p,.33+.115*i,.79+.054*i,.1)
        fill(d,i===2?red:gold,.47*a)
        etch(d,156,phase(p,.3+.115*i,.55+.115*i),ivory,a,1.85)
      })
    })
  }
  const ribs='M318 89Q284 86 272 116Q257 164 266 207Q289 182 311 194Q310 148 318 89M325 90Q358 79 368 126Q375 163 368 210Q350 188 330 198L325 90'
  function pair(p){
    // Remove a single image from the case. Compare the two views and
    // progressively remove a stack of engraved feature layers.
    const lift=.57*gesture(p,.155)+.43*beat(p,.038,.97,.21),slide=beat(p,.36,.94,.24)
    const xray='M237 321L265 255L340 275L315 337Z'
    const hand='M218 236L268 216Q275 215 300 229L306 237L310 268L301 268L287 266L261 261Q249 269 232 262Z'
    const arm='M147 399L160 350Q179 342 203 328L214 324L244 334L255 334Q257 345 242 344L222 345L257 363L282 368Q292 374 275 379L224 391L189 381Z'
    // The film itself occludes the print in the box. Keep this second
    // impression clean of the fingers that overlap its top border.
    restore('M245 316L264 269L337 278L314 335Z',0,0)
    restore('M228 318L313 334L320 357L224 342Z')
    hollow('M185 251L220 235L233 261L179 304Z')
    // A clear patch of desktop between the case and the lantern.
    clip('M187 254L219 238L248 248L248 277L227 313L188 298Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,418,268,51,43,185,238,65,77)
    })
    restore('M233 253L308 255L308 268L252 260L231 282Z',-107,0)
    const dx=4*slide,dy=-11*lift,angle=-8.5*lift+2.6*slide
    part(xray,191,261)(dx,dy,angle)
    reach(191,261,dx,dy,angle,187,252,180,302,219,236,233,261,205,258)
    part(hand,191,261)(dx,dy,angle,()=>{
      pinch('M262 236L285 231L303 247L299 263L271 255Z',272,245,2.6*beat(p,.01,.91,.122))
    })
    part(arm,159,372,{anchor:[158,371,18]})(0,-lift,-1.7*slide)
    restore('M143 239L188 243Q183 255 180 302L169 345L144 335Z')
    nod('M65 153L72 139Q69 120 94 98Q68 105 71 82Q78 48 119 66Q162 60 181 95Q222 153 190 180L182 190L171 223L163 228L154 226L145 241Q135 260 116 242L100 221L90 229Z',91,204,-3.1*lift+1.3*slide,p,170,180,14,50,.285)
    const field='M245 79L389 81L384 224L244 212Z'
    const scan='M403 164C404 118 499 121 495 164C493 209 403 205 403 164Z'
    for(const [i,d] of [field,scan].entries()){
      const f=beat(p,.23+i*.23,.77+i*.14,.12)
      for(let j=3;j>0;j--){
        const gap=(1-phase(p,.25+.086*j+i*.19,.47+.082*j+i*.19))*j
        c.save()
        c.translate(gap*8,-gap*5)
        fill(d,blue,.12*f)
        stroke(d,ivory,1.8,f*.82)
        c.restore()
      }
    }
    etch(ribs,551,phase(p,.23,.62),ivory,beat(p,.21,.79),2.1)
  }
  function lungs(p){
    // The two exposures pivot about opposite clips. The fingers remain
    // attached to the nearer plate throughout the registration.
    const align=beat(p,.05,.99,.2)
    const turning=.46*gesture(p,.249)+.54*align*(1-phase(p,.28,.59))-.12*beat(p,.51,.75,.11)
    const sheet='M228 60L524 42L495 316L203 312Z'
    const left='M168 131L178 119L189 82L205 71L226 70L221 85Q232 79 233 86L226 99L214 106L203 129L193 138L178 160Z'
    const right='M416 346Q437 310 454 313L485 303Q496 306 477 319L502 317Q503 324 493 331L480 353Q471 361 434 374Z'
    // Only expose a clean strip of shoji beside the shifting film.
    // A second copy of the hand on the backing would peek out at tilt.
    restore('M496 59L524 44L503 306L484 306Z')
    hollow('M373 367L418 344L437 373L402 400L380 400Z')
    clip('M378 365L416 346L444 312L502 315L482 356L437 373L403 400L380 400Z',()=>{
      c.globalAlpha=1
      c.drawImage(image,264,320,86,33,375,320,128,17)
      c.drawImage(image,264,339,82,25,375,337,128,33)
      c.drawImage(image,264,320,82,15,375,370,128,30)
      stroke(line(415,322,414,402),'#ad7a4d',3.4)
    })
    const tilt=2.85*turning
    part(sheet,251,54)(0,turning,tilt,()=>{
      const airway='M374 67L374 132Q375 146 366 154'
      const branches=['M367 149C351 171 321 198 304 241','M382 149Q401 172 418 179Q439 194 456 233',
        'M350 170Q325 167 310 150M328 192Q307 189 282 211M342 182Q339 225 323 238',
        'M405 169Q427 144 428 117M422 183Q452 165 468 191M415 181Q424 224 447 247']
      etch(airway,94,phase(p,.31,.47),ivory,align,4)
      for(let i=0;i<4;i++){
        const t=phase(p,.4+.069*i,.7+.064*i)
        etch(branches[i],i>1?183:123,t,i%2?ivory:blue,align,3)
      }
    })
    restore('M484 20L502 19L501 41L505 44L503 62Q494 67 482 61L482 44L486 41Z')
    part(left,251,54,{anchor:[177,140,12]})(0,turning,tilt)
    reach(251,54,0,turning,tilt,374,366,399,403,417,346,435,373,413,371)
    part(right,251,54)(0,turning,tilt)
    restore('M332 376L378 366Q394 376 390 400L318 400Z')
    nod('M45 163Q61 155 46 147Q38 134 74 123Q126 91 172 131L180 163L198 191L189 194L193 212L190 234L151 232L121 256L92 222L58 202Z',96,215,-3.4*turning+1.36*align,p,170,166,14,21,.48)
  }
  function rack(p){
    const remove=.57*gesture(p,.194)+.43*beat(p,.01,.78,.23)-.06*beat(p,.68,.88,.085)
    const hand='M0 181Q27 140 61 124Q85 107 109 123L125 139Q139 158 124 154L116 152L111 167Q100 170 91 160L67 169Q25 219 0 233Z'
    const loose='M108 145L154 165L170 298L126 285Z'
    const atop='M240 148L251 122Q282 102 309 125L310 147L300 153L277 155L266 136Z'
    // Remove a film by its top edge. The second hand steadies the rack.
    // Keep the rack's oak and the patterned sleeve beneath the free film.
    restore('M113 154L154 164L169 296L128 286Z',-56,0)
    const pull=-6.25*remove
    part(loose,1,204)(0,-1.5*remove,pull)
    part(hand,1,204,{anchor:[1,204,22]})(0,-1.5*remove,pull)
    nod('M118 16Q124-5 210 0Q263 48 212 97L181 141L164 140L144 119L122 134L111 66L135 50L157 13Z',140,98,2.4*remove-1.8*beat(p,.53,.94,.155),p,192,77,12,49,.51)
    const film='M217 163L250 159L250 297L218 294Z'
    const copy='M283 168L316 164L316 307L283 304Z'
    for(const [i,d] of [film,copy].entries()){
      const lift=beat(p,.21+.168*i,.81+.088*i,.14)
      const e=i?285:219
      // The lower ends remain in the notches. Keep the register marks
      // below the upper hand and keep the brass edges visible.
      const height=(i?14:12)*lift
      restore(d)
      part(d,269,192)(0,-height,0)
      stroke(line(e,165+5*i-height,e+29,162+5*i-height),i?gold:blue,2.5,lift)
    }
    const brace=beat(p,.29,.77,.18)
    part(atop,250,145,{anchor:[250,145,12]})(.8*brace,-.5*brace,-2.7*brace)
    const a=beat(p,.52,.98,.095)
    etch('M453 166Q459 224 435 254Q406 279 410 306',157,phase(p,.54,.79),ivory,a,3)
    etch('M456 218Q494 239 500 289',92,phase(p,.655,.87),blue,a,3)
  }
  // Lay down the two fixed rails before the carriage and fingers.
  detection.underlay=()=>{
    restore('M198 210L242 205L230 248L199 269Z',-54,-31)
    stroke(line(195,193,190,270),'#6d422f',7)
    stroke(line(197,193,192,270),'#b0794e',1)
    for(const [x,y] of [[199,157],[198,201]]){
      const d=line(x,y,516,y+10)
      stroke(d,ink,9);stroke(d,'#c28a4c',5);stroke(d,ivory,1.2,.65)
    }
  }
  function detection(p){
    // A broad traverse, a shorter reverse pass, then a close reading.
    // The next traverse is under way before the loop changes hands.
    const t=p+.198+.077*sin(turn*p)
    const move=wave(t),fine=beat(p,.34,.736,.187)
    const dx=63*move-17*fine,dy=dx*.031
    const focus=beat(p,.59,.973,.131)
    // The brass carriage slides on both rails. Its open center shows
    // stationary tissue and it finally settles over the painted mark.
    const box='M257 148L320 148L318 212L256 211Z M267 158L266 201L307 201L308 159Z'
    const hand='M184 236L196 205Q203 192 225 188L238 186Q251 193 264 196L266 203L249 205Q268 213 246 219Q221 254 199 260Z'
    // Under the fingers, continue the blue field up to the inner
    // edge of the lacquer frame. Keep the original scroll and robe.
    hollow('M166 247L187 231L203 259L156 306Z')
    part(box,286,181)(dx,dy,0)
    const flex=2.1*fine-4.6*move+1.6*sin(t*turn)
    reach(261,204,dx,dy,flex,167,247,156,305,185,235,200,259,185,255,1.9)
    part(hand,261,204)(dx,dy,flex,()=>{
      pinch('M200 207L211 197L232 191L240 197L230 209L217 221Z',204,212,-3*move+1.2*fine)
    })
    restore('M113 273Q141 259 167 246Q157 268 156 305L145 348L112 351Z')
    nod('M40 104Q41 81 93 86L113 101Q170 106 166 164L161 183L167 213L156 215L153 225L145 235L134 248L111 234L92 238L57 171L43 153L68 112Z',91,206,-3.1*wave(t+.07)+1.7*fine+1.25*focus,p,154,178,11,29,.68,undefined,2.4*move+2*focus)
    // Follow the printed lesion as the carriage crosses it. The
    // gold-ink calipers belong to the rail, the contour to the print.
    const aperture='M267 160L307 160L306 200L266 200Z'
    c.save()
    c.translate(dx,dy)
    clip(aperture,()=>{
      const span=15-4*focus
      stroke(line(270,180,287-span,180),ivory,1.5)
      stroke(line(287+span,180,303,180),ivory,1.5)
      stroke(line(287,162,287,180-span),ivory,1.5)
      stroke(line(287,180+span,287,198),ivory,1.5)
      c.translate(-dx,-dy)
      etch('M274 184Q280 176 289 174Q288 166 296 167Q304 167 301 175L297 181Q295 188 286 192Q276 196 274 184Z',
        89,phase(p,.62,.854),gold,focus,1.85)
    })
    etch(aperture,162,phase(p,.5,.76),ivory,beat(p,.49,.99,.128),1.7)
    c.restore()
  }
  return {
    tumbrain:tumb,glottis,'liver-ct':liver,'vision-mri':vision,
    'gi-fusion':stomach,endoscopy:endoscope,'lung-scans':pair,
    'lung-fusion':lungs,'chest-truncation':rack,'brain-detection':detection
  }
}

document.currentScript.reader=createReader(document.currentScript.archive,{"mhadformer":{"topic":"Alzheimer’s disease","question":"Can a small model see both fine detail and wider patterns in a brain MRI?","approach":"MHADFormer combines local image features with attention across distant regions. A mixer brings those views together to classify scans from the OASIS and ADNI datasets.","significance":"The model used 1.11 million parameters and 0.27 billion floating-point operations. The paper also tests a harder distinction between stable and progressive mild cognitive impairment.","source":"https://www.sciencedirect.com/science/article/abs/pii/S1568494626000724"},"tumbrain":{"topic":"Brain tumor imaging","question":"Can a compact network distinguish three tumor types from each other and from scans without a tumor?","approach":"TUMbRAIN pairs a convolutional network with a small transformer. Together they compare local patterns and wider context across MRI scans showing glioma, meningioma, pituitary tumors or no tumor.","significance":"The model achieved 97.94% accuracy on the study’s four-class dataset with 1.04 million parameters.","source":"https://www.sciencedirect.com/science/article/pii/S0925231224013547"},"dysarnet":{"topic":"Speech analysis","question":"Which parts of a recording help a model recognize dysarthria?","approach":"Dysarthria can change the rhythm, articulation and quality of someone’s speech. DySARNet uses self-attention to compare features within a recording and give more weight to patterns relevant to classification.","significance":"The design asks how much of that information a lightweight network can capture from the voice alone.","source":"https://doi.org/10.1007/s11042-024-20053-w"},"crop-flight":{"topic":"Aerial field monitoring","question":"What can one drone flight tell us about both the people tending a field and the crops beneath them?","approach":"One algorithm follows movement across video frames to recognize farm activities. Another estimates leaf chlorophyll from the balance of red, green and blue in the same footage.","significance":"A single camera supplies both analyses. Greenness offers a clue to crop condition, while the motion record shows what work took place in the field.","source":"https://www.sciencedirect.com/science/article/pii/S2772375524000716"},"fused-filament":{"topic":"3D printing","question":"Which printer settings save both time and filament?","approach":"The team varied how thickly, quickly and densely a printer laid down polylactic acid. They modeled build time and part weight separately, then scored each setting against both goals.","significance":"Thicker layers and lower infill favored both outcomes in the experiment. Higher print speed also shortened the build.","source":"https://journals.sagepub.com/doi/full/10.1177/09544089241247454"},"glottis":{"topic":"Voice imaging","question":"Can software trace the changing gap between the vocal folds?","approach":"S3AR U-Net identifies the pixels inside the glottis in images of the larynx. Attention gates help the model select relevant features as it reconstructs the outline.","significance":"On the BAGLS benchmark, the 62,000-parameter model achieved a Dice score of 88.73%. This score measures overlap with the reference outlines.","source":"https://www.sciencedirect.com/science/article/abs/pii/S1746809424001058"},"liver-ct":{"topic":"Liver imaging","question":"If a model traces the liver accurately, how well does it trace a tumor inside it?","approach":"This paper combines a review of deep learning methods with an empirical analysis of two tasks on individual CT slices. One task outlines the organ. The other outlines tumor tissue.","significance":"A small error along the edge of a tumor can affect a much larger share of its area than the same error along the liver boundary.","source":"https://doi.org/10.1109/ICSPC63060.2024.10862188"},"magnetic-seed":{"topic":"Seed germination","question":"Can materials that capture contaminants help seeds germinate in polluted soil?","approach":"Chapter 8 reviews research on magnetic sorbents, materials that can bind pollutants and respond to a magnetic field. The authors focus on their use around germinating seeds.","significance":"A seed gives researchers a biological measure of how treatment affects the soil. They can ask whether a plant can begin to grow there.","source":"https://research.aber.ac.uk/en/publications/the-application-of-magnetic-sorbents-in-seed-germination/"},"aquaponics":{"topic":"Automated feeding","question":"Can a camera estimate how much feed a tank of tilapia needs?","approach":"Mask R-CNN traces each visible fish. The system estimates weight from body length and width, then uses a fish-to-feed ratio to calculate the amount to dispense.","significance":"In experiments with 432 Nile tilapia, the authors reported mean errors of 0.98% for length and 4.56% for weight. That difference matters because the feeder uses weight to set portions.","source":"https://doi.org/10.1109/ICICoS62600.2024.10636920"},"mosquito-lens":{"topic":"Mosquito identification","question":"How much of an image classifier can you remove before it loses the details that distinguish mosquitoes?","approach":"The method keeps the early layers of EfficientNet, combines their features and adds a shortcut for information to bypass intermediate layers. A larger model guides the smaller one during training.","significance":"The paper walks through the compression process and tests it on roughly 3,600 mosquito images across five classes.","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9958064/"},"vision-mri":{"topic":"Comparing vision models","question":"Which image model is better at recognizing brain tumors in MRI scans?","approach":"This experiment compares three vision transformers, ViT, MobileViT and Swin, with a convolutional network called ConvNeXt. The models differ in how they relate information across an image.","significance":"The transformers achieved higher accuracy in this comparison. The result applies to the specific models and scans in the experiment.","source":"https://doi.org/10.1145/3634875.3634878"},"adsorption":{"topic":"Environmental cleanup","question":"What happens to a pollutant after it sticks to a treatment material?","approach":"Adsorption captures substances on a surface. This chapter examines the practical challenges of using that process for environmental cleanup.","significance":"The captured pollutant still needs a destination. Recovery, reuse and safe disposal all matter when judging the sustainability of a treatment.","source":"https://doi.org/10.1088/978-0-7503-5598-8ch15"},"mosquito-fusion":{"topic":"Compact image models","question":"Could a mosquito identification model fit in less than half a megabyte?","approach":"The study shortens a convolutional network, duplicates it and combines the features from both copies. During training, a teacher model guides the compact classifier through knowledge distillation.","significance":"The trained model occupied 437 KB on disk and reached 99.22% accuracy on the study’s mosquito classification task.","source":"https://www.sciencedirect.com/science/article/abs/pii/S1568494622009620"},"gi-fusion":{"topic":"Digestive tract imaging","question":"Can several shortened networks work together within a small computing budget?","approach":"Each network supplies a different set of image features. A residual block combines them, while a training technique called alpha dropout reduces reliance on individual features.","significance":"The combined classifier used 1.2 million parameters. The methods paper identifies where to shorten each network and how to reconnect the remaining layers.","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9677079/"},"optical-links":{"title":"Two paths for light across a harbor","topic":"Light and glass","question":"Why can light follow a curve in glass but cross the harbor in a straight line?","approach":"Follow the bright strands into the instrument. A fiber has a glass core surrounded by material with a lower refractive index. That difference keeps light guided along gentle bends.","significance":"Now trace the beam across the water. In open air, the two instruments need a clear line of sight. Where would you place a receiver on the opposite shore?"},"rain-channel":{"title":"A beam above a rainy street","topic":"Light and water","question":"Why can you see a beam of light from the side on a rainy night?","approach":"Watch the streaks of rain cross the beam between the rooftops. Droplets scatter some light toward the street, where a passerby can see it.","significance":"Imagine standing at the receiving lens. The light that reaches the street has changed direction. How would the same scene look to you and to the person under the umbrella?"},"endoscopy":{"topic":"Endoscopy","question":"Which regions of an endoscopy image influence a model’s prediction?","approach":"The network combines features from several layers to classify digestive tract images. The researchers then use heat maps to highlight regions that influenced the model’s decision.","significance":"A reader can inspect where the classifier focused, alongside its errors and prediction speed. The heat maps offer a way to investigate whether the model relied on relevant anatomy.","source":"https://www.sciencedirect.com/science/article/abs/pii/S1746809422002051"},"biodiversity":{"topic":"Wildlife monitoring","question":"How can conservation teams observe large habitats when field time is limited?","approach":"This review surveys remote monitoring methods for biodiversity conservation. It considers how researchers gather observations across wide areas and which technologies help them interpret the resulting data.","significance":"The choice of tool depends on the question. Mapping a changing habitat and documenting a rare animal’s visit require different kinds of evidence.","source":"https://pubmed.ncbi.nlm.nih.gov/36197618/"},"coffee-triple":{"topic":"Coffee leaf health","question":"Can a series of smaller decisions help identify what is affecting a coffee leaf?","approach":"Three convolutional networks contribute features to a staged classifier. Each stage narrows the possibilities among seven leaf conditions.","significance":"Breaking the task into stages gives closely related conditions a more focused comparison. It also makes the first decision important, since an early mistake can rule out the correct answer.","source":"https://doi.org/10.1007/s00138-022-01277-y"},"lung-scans":{"topic":"Chest X-rays and CT","question":"How much of a large vision model does a chest image classifier need?","approach":"The study removes later layers from several networks and evaluates the smaller versions on chest X-rays and CT scans. It examines how well each architecture tolerates the reduction.","significance":"In one comparison, the parameter count fell from 55 million to 441,000. Accuracy on the study task changed from 98.67% to 97.41%.","source":"https://pubmed.ncbi.nlm.nih.gov/35261555/"},"lung-fusion":{"topic":"Chest radiography","question":"Can a small network distinguish chest X-ray patterns associated with COVID-19 and pneumonia?","approach":"Fused-DenseNet-Tiny combines features from shortened networks. Some layers retain what they learned during earlier training, while others adapt to the X-ray images.","significance":"The classifier reached 97.99% accuracy on the study data with 1.2 million parameters. That figure describes image classification under the study conditions.","source":"https://pubmed.ncbi.nlm.nih.gov/33828610/"},"malaria":{"topic":"Blood smear microscopy","question":"Does training for five times as long improve malaria parasite recognition?","approach":"The researchers adapted EfficientNetB0 to microscope images of blood smears. They also used heat maps to inspect which image regions influenced predictions.","significance":"Accuracy reached 94.68% after ten passes through the training data and 94.70% after fifty. The small difference makes training time part of the engineering decision.","source":"https://doi.org/10.3837/tiis.2021.01.009"},"chest-truncation":{"topic":"Model compression","question":"How do two copies of the same network learn different things from a chest X-ray?","approach":"The method shortens DenseNet121, duplicates it and keeps selected layers in the copy fixed during training. The classifier then combines information from both branches.","significance":"The two branches let the model retain features learned earlier while adapting to three image categories covering normal findings, pneumonia and COVID-19.","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8178958/"},"smart-lighting":{"topic":"Campus energy use","question":"How can a classroom’s lighting follow both a schedule and the people in the room?","approach":"Imagine a class that finishes twenty minutes early. Compare the scheduled end time with the moment the last student leaves. A networked controller gives staff a way to adjust the lighting remotely.","significance":"Look at the hours recorded by the controller. Which numbers would you combine with the lamp’s power rating to estimate how much energy the class used?","title":"When classroom lights follow the timetable"},"brain-detection":{"topic":"Tumor localization","question":"Can a model show where a suspected tumor appears in a brain scan?","approach":"The study adapts a pretrained YOLOv4 object detector to 3,064 contrast-enhanced MRI images. It learns to draw a bounding box around a suspected tumor.","significance":"A correct prediction must also land in the right place. The researchers evaluated how well the boxes matched the marked regions in the scans.","source":"https://doi.org/10.3837/tiis.2020.12.011"},"barako-leaf":{"topic":"Barako coffee","question":"Can a model trained on everyday pictures learn to recognize diseases on Barako coffee leaves?","approach":"The researchers adapt pretrained image classifiers to Barako leaf photographs. They prepare the images, generate variations for training and fine-tune the networks on the disease labels.","significance":"This approach lets a local crop study build on visual features learned from a much larger image collection.","source":"https://www.ijain.org/index.php/IJAIN/article/view/495"},"liberica":{"topic":"Liberica coffee","question":"How can a classifier recognize disease on coffee leaves it has never seen before?","approach":"The study tests different training settings and optimization algorithms for convolutional models that classify diseases of Coffea liberica.","significance":"A network can memorize its training photographs. The experiments examine how the choice of training settings affects that risk and the model’s performance on new images.","source":"https://ieeexplore.ieee.org/abstract/document/9068683"},"occupancy":{"topic":"Classroom occupancy","question":"How does a classroom turn a motion signal into a lighting decision?","approach":"A passive infrared sensor detects activity in the room. A Wi-Fi controller uses that input to operate a relay, the electrical switch that controls the lights.","significance":"This is the hardware side of the classroom lighting project. It connects a physical observation in the room to a system that staff can also manage remotely.","source":"https://ieeexplore.ieee.org/abstract/document/9215499"},"fish-species":{"topic":"Fish identification","question":"How can a model learn to tell fish species apart from a limited set of photographs?","approach":"The study expands the training set by creating variations of existing fish images. A convolutional network learns visual patterns that distinguish one species from another.","significance":"Augmentation lets the classifier see a specimen in more than one way. New photographs of different fish remain important for judging how well it generalizes.","source":"https://doi.org/10.1109/ICSEngT.2019.8906433"},"stenography":{"topic":"Court shorthand","question":"Can a computer recognize a word from a few handwritten curves?","approach":"The team used 2,000 common court shorthand words and phrases. A Canny edge detector highlights the contours of each mark before a convolutional network classifies the writing.","significance":"The paper tests how much the shape of the strokes helps a model distinguish shorthand forms that look alike.","source":"https://animorepository.dlsu.edu.ph/faculty_research/15038/"},"intrusion":{"topic":"Network monitoring","question":"Which network classifier can recognize intrusions quickly without raising too many false alarms?","approach":"The researchers compare several methods that combine predictions from multiple models. They measure detection quality, training time and classification speed on the NSL-KDD dataset.","significance":"Extra Trees offered the strongest combination of classification performance and computing cost in this benchmark. The comparison shows why speed matters alongside accuracy.","source":"https://doi.org/10.1109/ICSEngT.2019.8906310"}},readerFilm)
})()
