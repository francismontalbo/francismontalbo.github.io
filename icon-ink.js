// Each route describes pen travel over a 24-unit drawing, not its outline.
// The white strokes only expose the underlying SVG. No raster copies or timers
// run while the reader is stationary after a mark has dried.
;(()=>{
  'use strict'
  if(!window.IntersectionObserver||!window.SVGAnimateElement||!window.CSS||!CSS.supports||!URL.createObjectURL)return
  const root=document.documentElement
  const quiet=matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active)')
  const routes={
    gate:'M1 4Q12 7 22 4L6 6 5 22 7 10H22L17 6 20 22 12 15',
    lens:'M11 11C10 3 4 2 3 11S14 22 18 15 16 2 10 3L22 22',
    robe:'M8 7Q11 0 16 6T8 8L3 20Q8 9 12 18L17 13 22 21H3',
    scroll:'M20 7Q21 2 16 3H5V18H17L18 2V21H2L12 14V4',
    fan:'M1 6Q12-1 22 6L14 19 21 10 3 9 13 21 6 15 18 15 9 6',
    letter:'M2 19V5H22V19H2L12 11 22 5 12 14 2 5 21 19',
    search:'M10 2C-2 2-1 18 10 18S20 2 10 2L22 22',
    menu:'M1 5H23L2 12H21L1 19H23',
    next:'M4 8L7 12 3 16 6 12H22L13 6 17 13 12 19',
    close:'M3 3L21 21 20 3 3 21',
    expand:'M3 9V3H10L20 3V10L21 21H15L3 21V15L12 12',
    play:'M7 3C-5 12 7 27 18 20 25 16 22 6 16 3L9 6V18L17 12 10 10',
    sound:'M2 9V15H6L12 20V3L5 9 14 8Q19 12 14 16L18 4Q25 12 18 20',
    scan:'M3 9V3H9L21 3V9L21 21H15L3 21V16Q11 1 17 9T9 17L2 11H22',
    voice:'M2 10V15L6 6V19L10 2V22L14 4V20L18 5V19L22 10V14',
    farm:'M2 5Q11 4 12 13L21 2Q21 10 12 12V18L1 16H22L3 21H22',
    network:'M2 7L4 4 21 20 20 17 3 18 21 4 12 13',
    code:'M7 5L1 12 7 19 15 2 9 22 17 18 23 12 17 6',
    book:'M1 7Q9 7 12 12L22 7V20H2V7L12 20V4',
    brush:'M22 6L18 2 7 14 11 17 20 5 8 15 3 22',
    copy:'M5 16H2V3H15L7 8H21V22H7V8L18 12 10 16',
    photo:'M2 4H22V20H2V4L3 19 9 11 15 17 16 13 21 19 15 9',
    seal:'M12 2A7 7 0 1 0 13 2L5 21 12 19 19 22 12 9',
    badge:'M2 4H22V20H2V4L5 16 8 9 11 16 19 10 14 14',
    cabinet:'M3 3H10V10H3V3L3 14H10V21H3V14L14 14V21H21V14H14L18 6',
    podium:'M8 5L16 5 5 7V13H21L6 13 8 21H16L18 13 12 10',
    degree:'M1 8L12 3 23 8 12 13 5 10V16Q12 21 18 16V10L21 8V20',
    bookmark:'M4 21V3H16V21L10 17 4 21 20 2V16',
    printer:'M6 8V2H18V8H2V17H22V8L6 14V22H18V14H6',
    wind:'M2 8H12A3 3 0 1 0 9 5L4 12H19A3 3 0 1 0 16 9L2 16H11A3 3 0 0 1 8 19L22 16',
    crane:'M2 9L6 5 11 20 21 3 16 14 22 10 10 20 5 7',
    join:'M14 11A6 6 0 1 0 14 13A7 7 0 1 1 16 19Q8 19 9 10',
    compass:'M12 2L3 21 7 15Q12 18 18 15L21 21 12 4',
    houses:'M1 13L7 7 12 12 17 7 23 13 21 20H3V11L12 5V20',
    up:'M5 20H19L5 14 12 7 19 14 7 4H17',
    journal:'M4 3H20V21H4V3L8 21 3 7V17L15 6V16',
    cite:'M3 6H9Q11 17 3 19L15 6H22Q22 17 14 19',
    compact:'M3 5H22L3 12H22L3 19H22',
    share:'M22 5Q18-1 15 6L3 12 19 19Q23 20 20 16',
    export:'M12 2V16L6 10 12 16 18 10 3 16V21H21V16',
    // Larger crests get a broader, slower pass. Finish the sword at its tip.
    hero:'M1 13H23L4 9Q11-3 20 9L2 14 22 15 5 17 17 19 11 22',
    research:'M1 20C8 19 1 3 15 4Q23 4 21 12C15 3 7 14 15 17L23 19H2',
    about:'M1 2Q12 19 23 2L12 8 1 19 21 13 22 19 4 14 12 22',
    experience:'M10 10L10 1 20 8 10 11 17 19 5 19 10 10 1 7 12 10 22 17',
    skills:'M2 10Q14-4 19 11Q15 22 7 11L20 21 5 13 12 20 2 22Q15 12 23 1',
    works:'M3 3H20V22H3V2L7 21 11 2 16 21 16 3',
    news:'M1 8Q12-2 23 8L14 20 20 10 4 6 13 21 3 11 16 12 10 5',
    achievements:'M12 2C0 1-3 20 11 21S25 2 12 2L5 12 17 15 12 7 11 13',
    contact:'M1 3L10 16 5 10 2 13 10 10 23 2 14 20 8 17 23 9'
  }
  const alias={pause:'play',muted:'sound',replay:'play',socials:'join',read:'book',save:'bookmark',
    conference:'podium',chapter:'scroll',all:'cabinet',find:'search',reset:'play'}
  const live=new Map()
  // A self-contained SVG mask leaves the live control tree untouched. A new
  // object URL gives every pass a fresh clock, including the trip back up.
  const property=CSS.supports('mask-image','url("")')?'mask-image':'-webkit-mask-image'
  if(!CSS.supports(property,'url("")'))return
  const canDraw=()=>!quiet.matches&&!root.classList.contains('still')&&!document.hidden

  // An archive row can introduce six independent SVG mask timelines at
  // once. Reuse one strip per brush route on phones. Only the alpha mask
  // is rasterized, so the actual mark stays a scalable, live SVG.
  const narrow=matchMedia('(max-width:740px)')
  const strips=new Map(),frames=46
  function strip(d,faint){
    const key=d+':'+faint
    if(strips.has(key))return strips.get(key)
    const route=document.createElementNS('http://www.w3.org/2000/svg','path')
    route.setAttribute('d',d)
    const length=route.getTotalLength()
    if(!length)return
    const path=new Path2D(d)
    const tile=44,scale=tile/24
    const canvas=document.createElement('canvas')
    canvas.width=tile*frames
    canvas.height=tile
    const c=canvas.getContext('2d',{willReadFrequently:true})
    if(!c)return
    c.lineCap=c.lineJoin='round'
    c.setLineDash([length,length*1.04])
    function sample(t,times,values){
      let i=1
      while(times[i]<t)i++
      const u=(t-times[i-1])/(times[i]-times[i-1])
      return values[i-1]+(values[i]-values[i-1])*u
    }
    for(let i=0;i<frames;i++){
      const t=i/(frames-1)
      c.save()
      c.setTransform(scale,0,0,scale,tile*i,0)
      c.beginPath()
      c.rect(0,0,24,24)
      c.clip()
      c.globalAlpha=sample(t,[0,.69,1],[faint,faint+.06,1])
      c.fillRect(0,0,24,24)
      c.globalAlpha=1
      c.lineDashOffset=length*sample(t,[0,.28,.46,.72,1],[1.03,.69,.52,.2,0])
      c.lineWidth=5*sample(t,[0,1/3,2/3,1],[.55,1,.86,1.09])
      c.stroke(path)
      c.restore()
    }
    const url=canvas.toDataURL()
    canvas.width=1
    if(url==='data:,')return
    strips.set(key,url)
    return url
  }
  function press(mark,d,faint,duration,delay){
    if(!narrow.matches||property!=='mask-image'||!mark.animate||!window.Path2D||
       !mark.classList.contains('press-icon')||!mark.closest('.paper'))return false
    try{
      const url=strip(d,faint)
      if(!url)return false
      const pass=mark.animate({maskPosition:['0% 0','100% 0']},
        {duration,delay,easing:'steps('+(frames-1)+',end)',fill:'both'})
      mark.style.maskSize=(100*frames)+'% 100%'
      mark.style.maskImage='url("'+url+'")'
      if(!live.size)document.body.classList.add('painting-icons')
      live.set(mark,{pass,timer:setTimeout(()=>finish(mark),duration+delay+60)})
      return true
    }catch{return false} // Retain the SVG pass if a canvas cannot be built.
  }
  function finish(mark){
    const job=live.get(mark)
    if(!job)return
    clearTimeout(job.timer)
    live.delete(mark)
    mark.style.removeProperty(property)
    if(job.pass){
      job.pass.cancel()
      mark.style.removeProperty('mask-size')
    }else URL.revokeObjectURL(job.url)
    if(!live.size)document.body.classList.remove('painting-icons')
  }
  function paint(mark,delay=0){
    if(!mark||live.has(mark)||!canDraw())return
    if(root.classList.contains('kabuto-route')&&!mark.closest('#works'))return
    const key=mark.dataset.ink
    const d=routes[alias[key]||key]
    if(!d)return
    const large=mark.classList.contains('crest')
    const duration=large?1080:765
    const width=large?7:5
    const faint=large ? .15 : mark.closest('button[aria-label]') ? .48 : .24
    if(press(mark,d,faint,duration,delay))return
    const timing='dur="'+duration+'ms" begin="'+delay+'ms" fill="freeze"'
    // A fine bristle leads the loaded brush. The light wash at
    // the end fills fine corners without changing the finished silhouette.
    const tip=large?`<path d="${d}" pathLength="100" transform="translate(.7 -.45)" opacity=".55" stroke-width=".95">
        <animate attributeName="stroke-dashoffset" values="103;65;49;17;0" keyTimes="0;.28;.46;.72;1" ${timing}/>
      </path>`:''
    const mask=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <rect width="24" height="24" opacity="${faint}">
        <animate attributeName="opacity" values="${faint};${faint+.06};1" keyTimes="0;.69;1" ${timing}/>
      </rect>
      <g fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="100 104" stroke-dashoffset="103">
        ${tip}
        <path d="${d}" pathLength="100" stroke-width="${width}">
          <animate attributeName="stroke-dashoffset" values="103;69;52;20;0" keyTimes="0;.28;.46;.72;1" ${timing}/>
          <animate attributeName="stroke-width" values="${width*.55};${width};${width*.86};${width*1.09}" ${timing}/>
        </path>
      </g></svg>`
    const url=URL.createObjectURL(new Blob([mask],{type:'image/svg+xml'}))
    if(!live.size)document.body.classList.add('painting-icons')
    mark.style.setProperty(property,'url("'+url+'")')
    live.set(mark,{url,timer:setTimeout(()=>finish(mark),duration+delay+60)})
  }

  // Re-arm on exit, including on the way back up. No per-frame geometry
  // reads. Stagger adjacent buttons without delaying a whole row.
  const observer=new IntersectionObserver(entries=>{
    let order=0
    for(const {target,isIntersecting,intersectionRatio} of entries){
      if(!isIntersecting)finish(target)
      else if(intersectionRatio>=.12&&!root.classList.contains('opening')){
        paint(target,Math.min(order++,4)*43)
      }
    }
  },{threshold:[.12],rootMargin:'-86px 0px 0px'})
  for(const mark of document.querySelectorAll('main [data-ink],.end-nav [data-ink]')){
    if(!mark.closest('dialog'))observer.observe(mark)
  }
  // Follow the existing section tracker instead of installing a scroll listener.
  const nav=document.querySelector('.mast nav')
  if(nav) new MutationObserver(changes=>{
    if(!canDraw()||root.classList.contains('opening')||!matchMedia('(min-width:961px)').matches)return
    for(const {target} of changes){
      const mark=target.querySelector('.edo-icon')
      if(target.hasAttribute('aria-current'))paint(mark)
      else finish(mark)
    }
  }).observe(nav,{attributes:true,subtree:true,attributeFilter:['aria-current']})
  function restore(){
    if(!canDraw())for(const mark of live.keys())finish(mark)
  }
  new MutationObserver(restore).observe(root,{attributes:true,attributeFilter:['class']})
  document.addEventListener('visibilitychange',restore)
  window.addEventListener('pagehide',()=>{
    for(const mark of live.keys())finish(mark)
    strips.clear()
  })
  if(quiet.addEventListener)quiet.addEventListener('change',restore)
  else quiet.addListener(restore)
})()
