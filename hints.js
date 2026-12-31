// A single unobtrusive hint follows the current control. Discoveries
// appear once per tab session. Hover and keyboard cues remain available.
;(()=>{
  const root=document.documentElement
  const toggle=document.getElementById('tips-toggle')
  if(!toggle)return
  const rules=[
    ['#motion-enable','Start with the seal and choose sound or silence.'],
    ['.hero-ctas a[href="#works"]','Follow the beetle to my papers.','papers'],
    ['.garden-path','Open the lacquer box and find three crests to unlock my invitation.'],
    ['#reel-play','See the research behind each portrait.'],
    ['#audio-toggle','Mix the landscape and sound effects separately.'],
    ['.study-choices button','Switch fields to compare the research.'],
    ['[data-quick]','Explore the question, method and result in one illustrated read.','read'],
    ['[data-pub-save]','Keep this paper in your reading list on this device.'],
    ['[data-hanabi]','Return to the top. The farther you travel, the bigger the fireworks.'],
    ['#garden-latch','Lift the latch and rake the sand for three hidden crests.','garden'],
    ['#garden-expand','Rake freely in full screen or take a closer look at the fountain.'],
    ['#garden-pour,#garden-spout','Fill the bamboo and watch the water turn the wheel.'],
    ['#garden-open','Open your invitation and save the Moon Gate print.'],
    ['#garden-emblem:enabled','Turn the emblem to change the light.'],
    ['#unseal:not(.awaiting)','Open the scroll to read my note to you.']
  ]
  const tip=document.createElement('div')
  tip.id='field-hint'
  tip.setAttribute('role','tooltip')
  tip.hidden=true
  document.body.appendChild(tip)
  const seen=new Set()
  let enabled=true,anchor,description,hideTimer,wait,observer,mode
  try{
    enabled=localStorage.getItem('fjpm.hints')!=='0'
    for(const key of sessionStorage.getItem('fjpm.seen')?.split(',')||[])seen.add(key)
  }catch{}
  function clear(){
    clearTimeout(wait)
    clearTimeout(hideTimer)
    if(!anchor)return
    tip.hidden=true
    if(anchor){
      if(description==null)anchor.removeAttribute('aria-describedby')
      else anchor.setAttribute('aria-describedby',description)
    }
    anchor=null
  }
  function show(el,rule,source){
    if(!enabled||!el?.isConnected||el.matches(':disabled')||!el.matches(rule[0])||
      document.hidden||document.querySelector('dialog[open],.night-offer:not([hidden])')||
      root.matches('.opening,.kabuto-route,.escorting'))return
    const key=rule[2]
    if(source==='auto'&&(seen.has(key)||anchor||root.matches('.still')||
      key==='papers'&&!document.querySelector('#kabuto[data-state=landed]:not([hidden])')))return
    const box=el.getBoundingClientRect()
    if(!box.width||box.bottom>innerHeight||box.top<0)return
    const edge=document.getElementById('site-nav').getBoundingClientRect().bottom
    if(box.top<edge-2&&!el.closest('#site-nav'))return
    clear()
    anchor=el
    mode=source
    description=el.getAttribute('aria-describedby')
    el.setAttribute('aria-describedby',((description||'')+' field-hint').trim())
    tip.textContent=rule[1]
    if(root.matches('.still')){
      if(key==='papers')tip.textContent='Browse my papers, code and illustrated summaries.'
      if(el.matches('[data-hanabi]'))tip.textContent='Return to the top.'
    }
    tip.hidden=false
    const w=tip.offsetWidth,h=tip.offsetHeight
    const center=box.left+box.width*.5
    const x=Math.min(innerWidth-w-12,Math.max(12,center-w*.5))
    // On a narrow layout the lantern sits below the two main actions.
    // Leave the whole row and the beetle's perch clear of the paper hint.
    const path=key==='papers'&&el.parentElement.querySelector('.garden-path')
    const stacked=path&&path.getBoundingClientRect().top>=box.bottom
    const above=box.top-h-(stacked?48:12)
    const below=!stacked&&box.bottom+h+18<innerHeight&&
      (key==='papers'||el.matches('.garden-path')||above<edge+6)
    const y=below?box.bottom+12:above
    if(y<(stacked?edge:0)||y+h>innerHeight)return clear()
    tip.classList.toggle('below',below)
    tip.style.left=Math.round(x)+'px'
    tip.style.top=Math.round(y)+'px'
    tip.style.setProperty('--point',Math.max(16,Math.min(w-16,center-x))+'px')
    if(key){
      seen.add(key)
      try{sessionStorage.setItem('fjpm.seen',[...seen].join(','))}catch{}
      observer?.unobserve(el)
    }
    if(source==='auto')hideTimer=setTimeout(clear,key==='papers'?3600:5100)
  }
  function inspect(event){
    if(!enabled||event.pointerType==='touch'||!event.target.closest)return
    const keyboard=event.type==='focusin'
    if(keyboard&&!event.target.matches(':focus-visible'))return
    if(anchor&&!anchor.contains(event.target))clear()
    for(const rule of rules){
      const el=event.target.closest(rule[0])
      if(!el||el===anchor||(event.relatedTarget?.nodeType&&el.contains(event.relatedTarget)))continue
      clear()
      wait=setTimeout(()=>show(el,rule,keyboard?'focus':'hover'),keyboard?100:530)
      return
    }
  }
  function observe(){
    observer?.disconnect()
    toggle.setAttribute('aria-pressed',String(enabled))
    toggle.querySelector('span').textContent=enabled?'Hints on':'Hints off'
    if(!enabled||!window.IntersectionObserver||root.matches('.still,.opening'))return
    const targets=new Map()
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting||entry.intersectionRatio<.95)continue
        const el=entry.target,rule=targets.get(el)
        if(!rule||seen.has(rule[2]))continue
        setTimeout(()=>show(el,rule,'auto'),rule[2]==='papers'?2100:1150)
      }
    },{threshold:.95})
    for(const rule of rules){
      if(!rule[2]||seen.has(rule[2]))continue
      const el=document.querySelector(rule[0])
      if(el){targets.set(el,rule);observer.observe(el)}
    }
  }
  toggle.onclick=()=>{
    clear()
    enabled=!enabled
    try{localStorage.setItem('fjpm.hints',enabled?'1':'0')}catch{}
    observe()
  }
  document.addEventListener('pointerover',inspect)
  document.addEventListener('focusin',inspect)
  document.addEventListener('pointerout',e=>{
    if(e.relatedTarget?.nodeType&&e.target.closest?.('a,button')?.contains(e.relatedTarget))return
    clearTimeout(wait)
    if(mode==='hover'&&anchor&&(!e.relatedTarget?.nodeType||!anchor.contains(e.relatedTarget)))clear()
  })
  document.addEventListener('focusout',()=>{if(mode==='focus')clear()})
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()})
  document.addEventListener('pointerdown',clear,{passive:true,capture:true})
  document.addEventListener('scroll',clear,{passive:true,capture:true})
  document.addEventListener('visibilitychange',clear)
  window.addEventListener('resize',clear)
  window.addEventListener('pagehide',clear)
  document.addEventListener('fjpm-motion',()=>{clear();observe()})
  let opening=root.classList.contains('opening')
  new MutationObserver(()=>{
    const now=root.classList.contains('opening')
    if(now!==opening){opening=now;clear();observe()}
  }).observe(root,{attributes:true,attributeFilter:['class']})
  observe()
})()
