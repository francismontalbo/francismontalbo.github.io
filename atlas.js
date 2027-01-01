// The browser reads a small, public aggregate. No geolocation request,
// tracking library or map tiles. Counting is independent of opening this view.
;(()=>{
  const dialog=document.getElementById('visitor-atlas')
  if(!dialog||!dialog.showModal)return
  const all=(sel,el=dialog)=>Array.from(el.querySelectorAll(sel))
  const get=sel=>dialog.querySelector(sel)
  const text=(sel,s)=>{get(sel).textContent=s}
  const fmt=n=>n.toLocaleString('en-US')
  const day=86400000,iso=ms=>new Date(ms).toISOString().slice(0,10)
  const date=(d,year=false)=>new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',...(year?{year:'numeric'}:{})})
  const labels=Intl.DisplayNames?new Intl.DisplayNames(['en'],{type:'region'}):null
  const ports=JSON.parse(dialog.dataset.ports)
  const seed=JSON.parse(dialog.dataset.seed)
  const links=all('[data-visits]',document)
  const source='https://raw.githubusercontent.com/francismontalbo/francismontalbo.github.io/atlas-data/visits.json'
  let latest=seed,period=7,reportDay='',selected='',opener,pending=false,checked=0
  let lifetime=Math.max(seed.total,Number(links[0].querySelector('strong').textContent.replace(/,/g,''))||0)
  function count(value){
    if(!Number.isSafeInteger(value)||value<0)return
    lifetime=Math.max(lifetime,value)
    for(const a of links){
      a.querySelector('strong').textContent=fmt(lifetime)
      a.querySelector('i').textContent=lifetime===1?'visit':'visits'
    }
    text('[data-life]',fmt(lifetime))
  }
  count(lifetime)
  window.addEventListener('atlas-count',e=>count(e.detail))
  function valid(data){
    const ok=n=>Number.isSafeInteger(n)&&n>=0
    if(!data||!ok(data.total)||!Number.isFinite(Date.parse(data.updated))||
       !Array.isArray(data.days)||!data.days.length||data.days.length>30)return false
    const dates=new Set()
    let sum=0
    for(const row of data.days){
      if(!/^\d{4}-\d\d-\d\d$/.test(row.date)||iso(Date.parse(row.date))!==row.date||
         dates.has(row.date)||!ok(row.hits)||!row.countries)return false
      dates.add(row.date)
      sum+=row.hits
      let located=0
      for(const [code,n] of Object.entries(row.countries)){
        if(!/^[A-Z]{2}$/.test(code)||!ok(n))return false
        located+=n
      }
      if(located>row.hits)return false
    }
    return sum<=data.total&&dates.has(data.updated.slice(0,10))
  }
  function sourceTime(failed=false){
    const time=new Date(latest.updated)
    const status=failed||Date.now()-time>4*3600000?'Last available report':'Updated'
    text('[data-updated]',status+' · '+date(time)+' · '+time.toISOString().slice(11,16)+' UTC')
  }
  async function refresh(){
    if(pending||Date.now()-checked<300000||navigator.onLine===false)return
    pending=true
    try{
      const response=await fetch(source,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer'})
      if(!response.ok)throw Error('No report')
      const data=await response.json()
      if(!valid(data)||data.updated<latest.updated)throw Error('Unverified report')
      checked=Date.now()
      const changed=latest.updated!==data.updated
      latest=data
      count(data.total)
      if(changed&&dialog.open)render()
      sourceTime()
    }catch{sourceTime(true)}finally{pending=false}
  }
  // The existing badge can update the lifetime count immediately. Refresh the
  // breakdown in the background after the gate, or on demand before then.
  const afterGate=()=>{
    if(document.documentElement.classList.contains('opening'))return
    gate.disconnect()
    setTimeout(refresh,500)
    observeLinks()
  }
  const gate=new MutationObserver(afterGate)
  gate.observe(document.documentElement,{attributes:true,attributeFilter:['class']})
  const area=get('.at-viewport'),chart=get('.at-chart'),earth=get('.at-earth')
  const sheet=get('.at-sheet'),voyageFile=document.currentScript.dataset.voyage
  let voyage,loading,approach,cover,openedAt,expiry
  const contrast=matchMedia('(forced-colors: active), (prefers-contrast: more)')
  const motion=()=>!document.documentElement.classList.contains('still')&&!contrast.matches
  // Keep the first glimpse independent of the report and map download.
  // A tap, keyboard action or filter change always wins over the opening.
  function uncover(){
    if(openedAt==null)return
    openedAt=null
    clearTimeout(expiry)
    chart.classList.remove('at-unseal')
    voyage?.uncover()
  }
  for(const type of ['pointerdown','keydown','click'])dialog.addEventListener(type,uncover,true)
  function embark(){
    if(motion()&&!cover){
      cover=new Image()
      cover.fetchPriority=dialog.open?'auto':'low'
      cover.src='art/atlas-byobu.svg'
    }
    if(voyage||loading)return
    approach?.disconnect()
    // Request the illustrations alongside the module, even on a cold tap.
    const tile=new Image()
    if(!dialog.open)tile.fetchPriority='low'
    tile.src=sheet.querySelector('canvas').dataset.tide
    if(!earth.hasAttribute('src')||earth.complete&&!earth.naturalWidth)earth.src=earth.dataset.map
    loading=import(voyageFile).then(async({mount})=>{
      voyage=await mount(dialog,sheet,ports.PH,tile)
      if(dialog.open)display()
    }).catch(error=>{loading=null;uncover();console.warn('Atlas motion unavailable',error)})
  }
  function display(){
    if(!voyage)return
    clearTimeout(expiry)
    voyage.show(regions,selected,{z,x,y},openedAt,cover)
    chart.classList.remove('at-unseal')
  }
  // After the opening, prepare only when a compass is in reach. This does
  // not allocate the drawing buffers or start motion until the dialog opens.
  function observeLinks(){
    const connection=navigator.connection
    if(!window.IntersectionObserver||connection?.saveData||/2g/.test(connection?.effectiveType))return
    approach=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return
      approach.disconnect()
      if(window.requestIdleCallback)requestIdleCallback(embark,{timeout:800})
      else setTimeout(embark,120)
    },{rootMargin:'200px 0px'})
    links.forEach(link=>approach.observe(link))
  }
  afterGate()
  const pins=get('.at-pins'),place=get('.at-place'),rows=get('.at-countries')
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
  const make=(tag,content='')=>{
    const node=document.createElement(tag)
    node.textContent=content
    return node
  }
  let regions=[],z=1,x=0,y=0,drag,pressed
  function camera(zoom,dx,dy,animate=true,report=false){
    z=clamp(zoom,1,5)
    const limit=(z-1)/2
    x=clamp(dx,-limit,limit);y=clamp(dy,-limit,limit)
    if(!animate&&sheet.classList.contains('at-ready')){
      voyage.focus(selected,{z,x,y},false)
      return
    }
    area.classList.toggle('at-panned',z>1)
    if(!report)voyage?.focus(selected,{z,x,y},animate)
    if(report||selected!==pressed){
      pressed=selected
      for(const r of regions){
        const on=r.code===selected
        r.pin.classList.toggle('at-current',on)
        r.row.setAttribute('aria-pressed',String(on))
      }
    }
    text('[data-zoom-label]',Number(z.toFixed(1))+'×')
    get('[data-zoom="in"]').disabled=z>=5
    get('[data-zoom="out"]').disabled=z<=1
    // A live canvas already positions the markers. Only the fallback image
    // needs CSS geometry, and only when it is actually on screen.
    if(!report&&sheet.classList.contains('at-ready'))return
    chart.classList.toggle('at-ease',animate)
    earth.style.transform='translate('+x*100+'%,'+y*100+'%) scale('+z+')'
    place.hidden=true
    for(const r of regions){
      const u=.5+(r.u-.5)*z+x,v=.5+(r.v-.5)*z+y
      r.pin.style.left=u*100+'%';r.pin.style.top=v*100+'%'
      if(r.code!==selected||u<0||v<0||u>1||v>1)continue
      place.textContent=r.label
      place.style.left=clamp(u*100,23,77)+'%'
      place.style.top=v*100+'%'
      place.classList.toggle('at-under',v<.29)
      place.hidden=false
    }
  }
  function select(r,zoom){
    selected=r.code
    camera(zoom,(.5-r.u)*zoom,(.5-r.v)*zoom)
    text('[data-legend]',r.name+' · '+fmt(r.n)+(r.n===1?' visit':' visits')+' · '+r.percent)
  }
  function reset(report=false){
    selected=regions[0]?.code||''
    camera(1,0,0,true,report)
    text('[data-legend]',regions.length?'Select a marker or country to zoom in':'No country data for this period')
  }
  function zoomBy(k){
    const target=regions.find(r=>r.code===selected)
    const next=clamp(z+k,1,5)
    if(next===1)reset()
    else if(target&&z===1)select(target,next)
    else camera(next,x*next/z,y*next/z)
  }
  for(const el of all('[data-zoom]'))el.onclick=()=>el.dataset.zoom==='reset'?reset():zoomBy(el.dataset.zoom==='in'?1:-1)
  area.onkeydown=e=>{
    const moves={ArrowLeft:[.14,0],ArrowRight:[-.14,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]}
    if(e.key==='Home')reset()
    else if(e.key==='+'||e.key==='=')zoomBy(1)
    else if(e.key==='-')zoomBy(-1)
    else if(moves[e.key]&&z>1)camera(z,x+moves[e.key][0],y+moves[e.key][1])
    else return
    e.preventDefault()
  }
  chart.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    const view=voyage?.current()||{x,y,z}
    drag={id:e.pointerId,px:e.clientX,py:e.clientY,x:view.x,y:view.y,bounds:chart.getBoundingClientRect()}
    chart.setPointerCapture(e.pointerId)
  }
  chart.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.px,dy=e.clientY-drag.py
    if(Math.hypot(dx,dy)>6)drag.moved=true
    if(drag.moved&&z>1)camera(z,drag.x+dx/drag.bounds.width,drag.y+dy/drag.bounds.height,false)
  }
  chart.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const {bounds,moved}=drag
    drag=null
    if(moved)return
    const view=voyage?.current()||{x,y,z}
    let nearest,distance=23
    for(const r of regions){
      const dx=bounds.left+(.5+(r.u-.5)*view.z+view.x)*bounds.width-e.clientX
      const dy=bounds.top+(.5+(r.v-.5)*view.z+view.y)*bounds.height-e.clientY
      const d=Math.hypot(dx,dy)
      if(d<distance){nearest=r;distance=d}
    }
    if(nearest)select(nearest,z>1?z:2.5)
    else if(z>1)reset()
  }
  chart.onpointercancel=chart.onlostpointercapture=()=>{drag=null}
  function render(){
    const end=latest.updated.slice(0,10),start=iso(Date.parse(end)-(period-1)*day)
    const days=latest.days.filter(d=>d.date>=start&&d.date<=end).sort((a,b)=>a.date.localeCompare(b.date))
    if(!days.some(d=>d.date===reportDay))reportDay=''
    const selection=reportDay?days.filter(d=>d.date===reportDay):days
    const totals=new Map()
    let hits=0
    for(const d of selection){
      hits+=d.hits
      for(const [code,n] of Object.entries(d.countries)){
        if(ports[code]&&n)totals.set(code,(totals.get(code)||0)+n)
      }
    }
    for(const b of all('[data-days]'))b.setAttribute('aria-pressed',String(+b.dataset.days===period))
    get('[data-days="1"]').textContent=end===iso(Date.now())?'Today':'Latest day'
    const dates=selection.length===1?date(selection[0].date,true):date(selection[0].date)+' – '+date(end,true)
    text('[data-range]',dates+' UTC'+(!reportDay&&days.length<period?' · '+days.length+' of '+period+' days reported':''))
    text('[data-where]',fmt(totals.size));text('[data-hits]',fmt(hits))
    text('[data-country-unit]',totals.size===1?'Country':'Countries')
    text('[data-hit-unit]',hits===1?'Visit':'Visits')
    rows.replaceChildren();pins.replaceChildren()
    regions=[]
    let mapped=0
    for(const [code,n] of [...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))){
      const name=labels?.of(code)||code,share=n/hits
      const percent=share<.001?'<0.1%':Number((share*100).toFixed(1))+'%'
      const [u,v]=ports[code]
      const row=make('button'),pin=make('i')
      const diameter=8+Math.sqrt(share)*7
      const r={code,n,name,row,pin,percent,u:u/960,v:v/516,diameter,label:name+' · '+fmt(n)}
      mapped+=n
      pin.style.setProperty('--diameter',diameter+'px')
      row.append(make('b',code),make('span',name),make('small',percent),make('strong',fmt(n)))
      row.style.setProperty('--share',share*100+'%')
      row.onclick=()=>{if(selected===code&&z>1)reset();else select(r,2.5)}
      rows.append(row);pins.append(pin);regions.push(r)
    }
    if(mapped<hits)rows.append(make('p',fmt(hits-mapped)+' without a listed country'))
    if(!hits)rows.append(make('p','No visits reported in this period.'))
    reset(true)
    display()
    const bars=get('.at-bars')
    bars.replaceChildren()
    const peak=Math.max(1,...days.map(d=>d.hits))
    const describe=d=>date(d.date)+' · '+fmt(d.hits)+(d.hits===1?' visit':' visits')
    const caption=()=>text('[data-day]',reportDay?describe(selection[0]):days.some(d=>d.hits)?'Peak '+describe(days.find(d=>d.hits===peak)):'No visits')
    caption()
    for(let ms=Date.parse(days[0].date);ms<=Date.parse(end);ms+=day){
      const d=days.find(row=>row.date===iso(ms)),b=make('button')
      bars.append(b)
      b.dataset.tick=iso(ms).slice(8,10)
      if(!d){b.disabled=true;b.title=date(ms)+' · No report';b.setAttribute('aria-label',b.title);continue}
      if(!d.hits)b.dataset.empty=''
      b.title=describe(d)
      b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(d.date===reportDay))
      b.style.setProperty('--height',Math.max(4,d.hits/peak*100)+'%')
      b.onfocus=b.onpointerenter=()=>text('[data-day]',describe(d))
      b.onblur=b.onpointerleave=caption
      b.onclick=()=>{
        const index=Array.from(bars.children).indexOf(b)
        reportDay=reportDay===d.date?'':d.date
        render()
        bars.children[index]?.focus({preventScroll:true})
      }
    }
    get('.at-log').hidden=days.length===1
    if(!reportDay)bars.scrollLeft=bars.scrollWidth
  }
  for(const b of all('[data-days]'))b.onclick=()=>{period=Number(b.dataset.days);reportDay='';render()}
  for(const a of links)a.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
    event.preventDefault()
    opener=a
    reportDay=''
    period=7
    openedAt=motion()?performance.now():null
    chart.classList.toggle('at-unseal',openedAt!=null)
    // Keep a static map usable even if module loading stalls.
    if(openedAt!=null)expiry=setTimeout(uncover,1450)
    dialog.showModal()
    document.documentElement.classList.add('atlas-view')
    render()
    sourceTime(navigator.onLine===false)
    embark()
    get('.at-bars').scrollLeft=get('.at-bars').scrollWidth
    dialog.scrollTop=0
    refresh()
  })
  get('.at-exit').onclick=()=>dialog.close()
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()})
  dialog.addEventListener('close',()=>{
    if(dialog.open)return
    document.documentElement.classList.remove('atlas-view')
    uncover()
    voyage?.stop()
    drag=null
    opener?.focus({preventScroll:true})
  })
})()
