(()=>{
  const $=q=>document.querySelector(q)
  const ui=$('#chatbot-widget'),fab=$('#chatbot-fab'),field=$('#chatbot-input'),form=ui.querySelector('form')
  const expand=$('#chatbot-expand'),messages=$('#chatbot-messages'),status=$('#chatbot-status')
  $('.companion-slot').append(fab)
  const connector=document.currentScript?.dataset.connector
  let api,guard,loading=false
  const list=JSON.parse($('#pub-records').textContent)
  const history=[]
  // Personal sessions can opt in explicitly when the original Gemini integration is configured.
  let remote=false
  function offerRemote(){
    api=window.FrancisChatbotInternals
    if(!api?.getGeminiConfig().apiKey)return
    guard=api.createChatAbuseGuard()
    const label=document.createElement('label')
    const check=document.createElement('input')
    check.type='checkbox'
    label.append(check,' Send questions to Gemini with web grounding')
    status.textContent=''
    status.append(label)
    check.onchange=()=>{remote=check.checked;history.length=0}
  }
  // Local search is immediately available, including when the optional
  // connector fails to download. Remote questions still require an opt-in.
  function loadConnector(){
    if(loading||!connector)return
    loading=true
    const script=document.createElement('script')
    script.src=connector
    script.onload=offerRemote
    script.onerror=()=>{loading=false;script.remove()}
    document.head.append(script)
  }
  function show(open){
    ui.hidden=!open;fab.hidden=open
    fab.setAttribute('aria-expanded',open)
    if(open){field.focus({preventScroll:true});loadConnector()}
    else fab.focus({preventScroll:true})
  }
  window.openFrancis=()=>show(true)
  fab.onclick=()=>show(true)
  $('#chatbot-close').onclick=()=>show(false)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!ui.hidden&&!$('dialog[open]'))show(false)
  })
  expand.onclick=()=>{
    const large=ui.classList.toggle('expanded')
    expand.setAttribute('aria-expanded',large)
    expand.setAttribute('aria-label',large?'Collapse assistant':'Expand assistant')
  }
  function move(el,x,y){
    const pad=10
    el.classList.add('dragged')
    el.style.left=Math.max(pad,Math.min(innerWidth-el.offsetWidth-pad,x))+'px'
    el.style.top=Math.max(pad,Math.min(innerHeight-el.offsetHeight-pad,y))+'px'
    el.style.right=el.style.bottom='auto'
  }
  for(const [el,handle] of [[fab,fab],[ui,ui.querySelector('.panel-title')]]){
    let start,dragged=false
    handle.onpointerdown=e=>{
      if(e.button!==0||e.target.closest('button')&&el===ui||el.classList.contains('expanded'))return
      const r=el.getBoundingClientRect()
      start={x:e.clientX,y:e.clientY,left:r.left,top:r.top}
      dragged=false
      handle.setPointerCapture(e.pointerId)
    }
    handle.onpointermove=e=>{
      if(!start)return
      const dx=e.clientX-start.x,dy=e.clientY-start.y
      if(!dragged&&Math.hypot(dx,dy)<7)return
      dragged=true;move(el,start.left+dx,start.top+dy)
    }
    handle.onlostpointercapture=()=>start=null
    handle.addEventListener('click',e=>{
      if(dragged&&e.detail){e.stopImmediatePropagation();dragged=false}
    },true)
    window.addEventListener('resize',()=>{el.classList.remove('dragged');el.removeAttribute('style')})
  }
  document.addEventListener('pointermove',e=>{
    if(fab.hidden||e.pointerType!=='mouse'||document.documentElement.classList.contains('still'))return
    const r=fab.getBoundingClientRect()
    const a=Math.atan2(e.clientY-r.y-25,e.clientX-r.x-25)
    fab.style.setProperty('--eye',Math.cos(a)*2+'px '+Math.sin(a)*1.6+'px')
  },{passive:true})
  const metrics=$('#scholar-metrics')
  const scholarQuestion=/google scholar|scholar (?:stats|metrics|citations)|citation count|how many citations|^citations[? ]*$|h[- ]?index|i10[- ]?index/i
  const metricQuestion=q=>scholarQuestion.test(q)||/scopus/i.test(q)
  function scholarAnswer(){
    const rows=Array.from(metrics.querySelectorAll('tbody tr'),row=>{
      const [period,citations,hIndex,i10]=Array.from(row.cells,cell=>cell.textContent)
      return period+' · '+citations+' citations, h-index '+hIndex+', i10-index '+i10+'.'
    })
    return 'Google Scholar, checked '+metrics.querySelector('time').textContent+'. '+rows.join(' ')
  }
  const replies=[
    [/scholarly ?index|top ?(?:1,?000|1k|5 ?%)|top (?:five|one thousand)/,'Scholarly Index’s 2026 certificate places Dr. Montalbo in the world’s top 5% in Computer Science and Information Technology. His top 1,000 topic rankings for 2021–2025 include COVID-19 diagnosis using AI and brain tumor detection and classification.','See the ranks and certificate','top1000'],
    [/scopus/,'The Batangas State University faculty report from March 2026 lists Dr. Montalbo’s Scopus research metrics.','View the report','scopus-report'],
    [scholarQuestion,scholarAnswer,'View the citation metrics','scholar-metrics'],
    [/consulting|consultation|consultant/,'For AI consulting, describe the application, your technical goals and the timeline.','Discuss a project','consulting'],
    [/partnership/,'For a university or industry partnership, share your project idea and the role you have in mind for each team.','Explore a partnership','partnership'],
    [/contact|email|reach/,'For research inquiries, contact francismontalbo@ieee.org. For university matters, use francisjesmar.montalbo@g.batstate-u.edu.ph.','Compose an inquiry','contact'],
    [/collaborat/,'For a research collaboration, share the question you want to explore, the methods or data available and your timeline.','Propose a study','collaboration'],
    [/speak|talk|lecture|invite|keynote/,'For a speaking invitation, include the audience, date, format and proposed topic.','Draft an invitation','speaking'],
    [/recognition|award|cited|impact/,'The achievements section links to Scholarly Index, the Stanford–Elsevier database and the university’s Scopus report.','View the sources','achievements'],
    [/atlantis|aquaponic|lettuce|greenhouse/,'Dr. Montalbo contributed to the software for the DOST ATLANTIS greenhouse combining lettuce production with tilapia farming.','View the project','news'],
    [/degree|education|career|doctorate|phd|where.*work/,'He earned a Doctor in Information Technology degree at the Technological Institute of the Philippines in 2021. His appointments include associate professor at Batangas State University and research scientist at CAIST.','Appointments and degrees','experience'],
    [/code|github|software|repositories/,'MHADFormer and TUMbRAIN have linked implementations. The publication archive can be filtered to papers with source code.','Show works with code','code'],
    [/research areas|research focus|topics|expertise|skills|what.*research/,'His research includes compact architectures for brain MRI, speech analysis and computer vision. He also develops software for smart agriculture.','Explore research','research'],
    [/who is|biography|tell me about|^hi\b|^hello\b/,'Dr. Francis Jesmar P. Montalbo is a Filipino research scientist, associate professor and software engineer at Batangas State University.','Read his profile','about']
  ]
  function action(row,label,run){
    const btn=document.createElement('button')
    btn.textContent=label+' '
    btn.insertAdjacentHTML('beforeend','<svg class="ya ya-out" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ya-out"/></svg>')
    btn.onclick=()=>{show(false);run()}
    row.append(btn)
  }
  const networks=Array.from(document.querySelectorAll('.profile-links a[title="Facebook"],.profile-links a[title="TikTok"]'),link=>{
    const handle=link.pathname.replace(/^\/@?|\/$/g,'')
    return {name:link.title,link,handle}
  })
  function answer(row,q){
    const query=q.toLowerCase()
    const network=networks.find(({name,handle})=>query.includes(name.toLowerCase())||query.includes(handle))
    if(network){
      row.textContent='Follow Dr. Montalbo on '+network.name+' at @'+network.handle+'.'
      action(row,'Open '+network.name,()=>network.link.click())
      return
    }
    const match=replies.find(([pattern])=>pattern.test(query))
    const keys=(query.match(/[a-z0-9]{3,}/g)||[]).filter(k=>!['you','his','her','work','latest','the','research','papers','publications','from','for','what','how','did','francis','montalbo','show','are','which','about','does','have','recent','and','what','has','any'].includes(k))
    const ranked=list.map(p=>{
      const body=[p.title,p.doi,p.journal,p.venue,p.authors,p.year].join(' ').toLowerCase()
      return {p,n:keys.filter(k=>body.includes(k)).length}
    }).filter(x=>x.n).sort((a,b)=>b.n-a.n)
    if(match&&(['top1000','scholar-metrics','scopus-report'].includes(match[3])||!ranked.some(x=>x.n>=2))){
      const [,text,label,id]=match
      row.textContent=typeof text==='function'?text():text
      action(row,label,()=>{
        if(['collaboration','speaking','consulting','partnership'].includes(id))window.openInquiry(id)
        else if(id==='code'){window.openLibrary();$('#pub-code').click()}
        else location.hash=id
      })
      return
    }
    const latest=/latest|recent|publication|papers|journal|how many/i.test(q)
    const found=ranked.length?ranked.slice(0,3).map(x=>x.p):latest?list.slice(0,3):[]
    row.textContent=ranked.length?'Explore these related publications.':latest?'Browse '+list.length+' selected publications, starting with the latest work.':'Try a paper title, an acronym like MHADFormer or a topic such as brain MRI.'
    found.forEach(p=>action(row,p.year+' · '+p.title,()=>window.openLibrary(p.doi||p.isbn||p.title)))
    if(!ranked.length)action(row,'Browse all publications',()=>window.openLibrary())
  }
  function bubble(text,role='reply'){
    const row=document.createElement('p')
    row.className=role;row.textContent=text;messages.append(row)
    return row
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    const q=field.value.trim()
    if(!q||form.querySelector('button').disabled)return
    field.value='';bubble(q,'request')
    const row=bubble('Searching…')
    if(remote&&!metricQuestion(q)){
      const check=guard.check(q)
      if(!check.allowed){row.textContent=check.message;messages.scrollTop=messages.scrollHeight;return}
      form.querySelector('button').disabled=true
      try{
        const context=window.FrancisRAG.buildContext(q,{...window.SiteData,pageCorpus:[]},8)
        const text=await api.callGemini([{role:'system',content:'Answer questions about Dr. Montalbo from these records. Include sources and acknowledge uncertainty. Never invent credentials. '+context.join('\n')},...history.slice(-6),{role:'user',content:q}],{useSearch:api.shouldUseSearch(q,context)&&api.getGeminiConfig().enableSearchGrounding})
        if(!text)throw Error('Missing answer')
        api.renderAssistantContent(row,text)
        history.push({role:'user',content:q},{role:'assistant',content:text})
      }catch{answer(row,q);row.prepend('From this site · ')}
      finally{form.querySelector('button').disabled=false}
    }else answer(row,q)
    messages.scrollTop=messages.scrollHeight
  }
  ui.querySelectorAll('.suggestions button').forEach(b=>b.onclick=()=>{field.value=b.textContent;form.requestSubmit()})
})()
