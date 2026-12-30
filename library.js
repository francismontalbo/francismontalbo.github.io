(() => {
  'use strict'
  const root = document.querySelector('#works')
  if (!root?.querySelector('#pub-records')) return
  const $ = selector => root.querySelector(selector)
  const all = selector => [...root.querySelectorAll(selector)]
  const papers = JSON.parse($('#pub-records').textContent)
  const catalog = papers.concat(JSON.parse($('#illustrated-notes').textContent))
  const list = $('#all-publications')
  // Load the optional painting renderer only when the archive approaches.
  const motionURL=document.currentScript?.dataset.prints
  let motion
  function loadMotion(retry=true){
    if(!motionURL||!window.IntersectionObserver||!window.Path2D||motion)return
    const script=document.createElement('script')
    motion=script
    script.src=motionURL
    script.onerror=()=>{
      motion=null
      script.remove()
      if(retry){loadMotion(false);return}
      // Keep the illustration and article links. The next open retries automatically.
    }
    document.head.appendChild(script)
  }
  const readerURL=document.currentScript?.dataset.reader
  const readerStyle=document.currentScript?.dataset.readerStyle
  const canRead=readerURL&&readerStyle&&typeof document.getElementById('work-reader')?.showModal==='function'
  const code = $('#pub-code')
  const open = $('#pub-oa')
  const savedButton = $('#pub-saved')
  const jump = $('#pub-jump')
  const openList = $('#pub-open-list')
  const paging = $('#pub-paging')
  const types = all('[data-pub-type]')
  const bars = all('[data-pub-year]')
  const query = $('#all-search')
  const year = $('#all-year-filter')
  const publisher = $('#all-publisher-filter')
  const sort = $('#all-sort')
  const fields = {pub:query,pyear:year,publisher,psort:sort,pcode:code,poa:open}
  const chunk = 6
  const storageKey = 'fjpm.reading.v1'
  const status = $('#pub-feedback')
  const normalize = text => text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
    .replace(/(?:https?:\/\/)?(?:dx\.)?doi\.org\/|doi:\s*/g,'')
    .replace(/[^\p{L}\p{N}]/gu,'')
  const entries = all('.paper').map(row => {
    const p = catalog[row.dataset.paper]
    return {
      row, p, key:p.kind==='note'?'note:'+p.print:p.doi || (p.isbn || p.year) + ':' + normalize(p.title),
      tokens:normalize([p.title,p.authors,p.journal,p.venue,p.book,p.publisher,p.year,p.doi,p.isbn,p.location,p.kind,p.kind==='note'?'illustrated teaching notes':''].join(' '))
    }
  })
  let matches = []
  let ordered = entries
  let kind = ''
  let onlySaved = false
  let limit = chunk
  let saved = new Set()
  let toastTimer

  function notify(text) {
    clearTimeout(toastTimer)
    status.textContent = text
    toastTimer = setTimeout(()=>{status.textContent=''},5000)
  }

  function readSaved(){
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]')
      // Preserve bookmarks saved before the chapter DOIs and the
      // consolidated classroom record were available in the archive.
      const aliases={
        '2021:aniotsmartlightingsystemforuniversityclassrooms':'10.1109/ISET49818.2020.00011',
        '978-0-7503-5909-2:environmentalapplicationsofmagneticsorbents':'10.1088/978-0-7503-5909-2ch8',
        '978-0-7503-5598-8:thechallengesofandperspectivesonadsorptionapplicationsforenvironmentalsustainability':'10.1088/978-0-7503-5598-8ch15'
      }
      const keys=new Set(Array.isArray(stored)?stored.map(id=>aliases[id]||id):[])
      saved = new Set(entries.map(e=>e.key).filter(id=>keys.has(id)))
    } catch { /* A private browser may block storage. Keep a session-only list. */ }
  }

  function markSaved(entry) {
    const b = entry.row.querySelector('[data-pub-save]')
    const active = saved.has(entry.key)
    b.setAttribute('aria-pressed',active)
    b.title = active ? 'Remove from reading list' : 'Save to reading list'
    b.setAttribute('aria-label',(active ? 'Remove from reading list: ' : 'Save ') + entry.p.title)
  }

  function readingList(){
    savedButton.querySelector('sup').textContent = saved.size
    $('#pub-reading-count').textContent = saved.size + ' saved'
    openList.querySelector('span').textContent = saved.size ? 'View reading list' : 'Browse the archive'
    const picks = saved.size ? entries.filter(e=>saved.has(e.key)) :
      entries.filter(e=>/^(MHADFormer|TUMbRAIN|DySARNet)\b/.test(e.p.title))
    const prompt = saved.size ? 'Jump to a saved item' : 'Explore selected papers'
    jump.setAttribute('aria-label',prompt)
    jump.length = 0
    jump.add(new Option(prompt,''))
    for (const {row,p} of picks.length ? picks : entries.slice(0,3)) {
      jump.add(new Option((p.year||'Illustrated note')+' · '+p.title,row.dataset.paper))
    }
  }

  openList.addEventListener('click',()=>go('',saved.size>0))
  jump.addEventListener('change',()=>{
    const entry = entries[jump.value]
    if (!entry) return
    jump.value=''
    reset('',saved.size>0)
    const index = matches.indexOf(entry)
    if (index>=limit) {
      limit=chunk*Math.ceil((index+1)/chunk)
      paint(false)
    }
    entry.row.querySelector('a,button').focus({preventScroll:true})
    entry.row.scrollIntoView({block:'center'})
  })

  function toggleSave(entry,fromReader=false) {
    if (saved.has(entry.key)) saved.delete(entry.key)
    else saved.add(entry.key)
    markSaved(entry)
    readingList()
    try { localStorage.setItem(storageKey,JSON.stringify([...saved])) }
    catch {notify('Storage unavailable. This reading list lasts until reload.')}
    const next = matches[matches.indexOf(entry)+1]
    paint(false)
    if (onlySaved && !fromReader) {
      if (next && !next.row.hidden) next.row.querySelector('[data-pub-save]').focus({preventScroll:true})
      else savedButton.focus()
    }
  }

  function readURL() {
    const params = new URL(location.href).searchParams
    for (const [name,input] of Object.entries(fields)){
      const v = params.get(name) || ''
      if (input.type==='checkbox') input.checked = v==='1'
      else if (input === query) query.value = v.slice(0,query.maxLength)
      else input.value = [...input.options].some(o=>o.value===v) ? v : ''
    }
    kind = types.find(b=>b.dataset.pubType===params.get('ptype'))?.dataset.pubType || ''
  }

  function shareURL() {
    const url = new URL(location.href)
    url.search = ''
    url.hash = 'works'
    if(kind) url.searchParams.set('ptype',kind)
    for(const [name,input] of Object.entries(fields)){
      const value = input.type==='checkbox' ? (input.checked ? '1' : '') : input.value.trim()
      if(value) url.searchParams.set(name,value)
    }
    return url.href
  }

  function paint(reset=true){
    if(reset) limit = chunk
    const words = query.value.trim().split(/\s+/).map(normalize).filter(Boolean)
    // Sorting moves nodes. Filtering only toggles visibility, so a focused
    // bookmark or link stays focused while the list is updated.
    if (list.dataset.order !== sort.value) {
      // Undated notes follow the publication list in every sort order.
      ordered = entries.slice(0,papers.length)
      if (sort.value==='oldest') ordered.reverse()
      if (sort.value==='title') ordered.sort((a,b)=>a.p.title.localeCompare(b.p.title))
      ordered.push(...entries.slice(papers.length))
      list.append(...ordered.map(e=>e.row))
      list.dataset.order=sort.value
    }
    matches = ordered.filter(({key,p,tokens}) =>
      (!onlySaved || saved.has(key)) && (!kind || p.kind===kind)
      && (!year.value || String(p.year)===year.value)
      && (!publisher.value || p.publisher===publisher.value)
      && (!open.checked || p.access==='open') && (!code.checked || p.codeUrl)
      && words.every(word=>tokens.includes(word)))
    for (const b of types) b.setAttribute('aria-pressed',!onlySaved && b.dataset.pubType===kind)
    for (const b of bars) b.setAttribute('aria-pressed',b.dataset.pubYear===year.value)
    savedButton.setAttribute('aria-pressed',onlySaved)
    $('#pub-export').disabled = !matches.some(entry=>entry.p.kind!=='note')
    $('#pub-share').hidden = onlySaved
    const visible = new Set(matches.slice(0,limit))
    entries.forEach(e=>{e.row.hidden=!visible.has(e)})
    $('#all-results-count').textContent = (onlySaved?'Saved · ':'') + 'Showing ' + visible.size + ' of ' + matches.length
    $('#pub-empty').hidden = matches.length>0
    $('#pub-empty p').textContent = onlySaved && !saved.size
      ? 'Your reading list is empty. Select the bookmark beside an item to save it on this device.'
      : 'Try a different search or clear the filters.'
    paging.hidden = matches.length<=limit
    $('#pub-more span').textContent = 'Load ' + Math.min(chunk,Math.max(matches.length-limit,0)) + ' more'
    $('#pub-show').hidden = matches.length<=limit+chunk
    $('#pub-show').textContent = 'Show all ' + matches.length
    chartNote()
  }

  function reveal(allMatches) {
    const next = matches[limit]
    limit = allMatches ? matches.length : limit+chunk
    paint(false)
    next?.row.querySelector('a,button').focus({preventScroll:true})
    next?.row.scrollIntoView({block:'nearest'})
  }

  function reset(search='', savedOnly=false){
    for (const input of Object.values(fields)){
      if (input.type==='checkbox') input.checked = false
      else input.value = ''
    }
    onlySaved = savedOnly
    kind = ''
    query.value = search
    paint()
  }

  function go(search,savedOnly) {
    reset(search,savedOnly)
    query.focus({preventScroll:true})
    $('#pub-filters').scrollIntoView({block:'start'})
  }
  window.openLibrary = (search='')=> go(String(search),false)
  window.showReadingList = ()=>go('',true)
  document.addEventListener('keydown',e=>{
    if (e.key!=='/' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey ||
      e.target.isContentEditable || e.target.closest('input,textarea,select') || document.querySelector('dialog[open]')) return
    e.preventDefault()
    query.focus({preventScroll:true})
    query.select()
    $('#pub-filters').scrollIntoView({block:'start'})
  })

  function chartNote(b) {
    const active = b || bars.find(bar=>bar.dataset.pubYear===year.value)
    $('#pub-chart-note').textContent = active?.dataset.caption || 'Select a year to filter the list.'
  }
  bars.forEach(b=>{
    b.disabled=false
    b.addEventListener('pointerenter',()=>chartNote(b))
    b.addEventListener('pointerleave',()=>chartNote())
    b.addEventListener('focus',()=>chartNote(b))
    b.addEventListener('blur',()=>chartNote())
    b.addEventListener('click',()=>{
      year.value = year.value===b.dataset.pubYear ? '' : b.dataset.pubYear
      paint()
    })
  })
  types.forEach(b=>b.addEventListener('click',()=>{
    onlySaved=false
    kind=b.dataset.pubType
    paint()
  }))
  savedButton.addEventListener('click',()=>reset('',!onlySaved))
  $('#pub-more').addEventListener('click',()=>reveal(false))
  $('#pub-show').addEventListener('click',()=>reveal(true))
  $('#all-clear-filters').addEventListener('click',()=>reset())
  $('#pub-empty button').addEventListener('click',()=>go('',false))
  $('#pub-compact').addEventListener('change',e=>list.classList.toggle('is-compact',e.target.checked))
  Object.values(fields).forEach(input=>input.addEventListener(input===query?'input':'change',()=>paint()))
  // A normal click or Enter opens the in-place reader. Preserve native
  // new-tab gestures, link previews and the browser's Copy Link command.
  list.addEventListener('click',e=>{
    const b = e.target.closest('button,a[data-quick]')
    if(!b) return
    if(b.href){
      if(!canRead||e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
      e.preventDefault()
    }
    const entry = entries[b.closest('.paper').dataset.paper]
    if(b.hasAttribute('data-quick')) openBrief(entry,b)
    if(b.hasAttribute('data-pub-save')) toggleSave(entry)
    if(b.hasAttribute('data-pub-cite')) cite(entry.p)
  })
  list.addEventListener('keydown',e=>{
    if(!canRead||e.key!==' '||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    const link=e.target.closest('a[data-quick]')
    if(!link)return
    e.preventDefault()
    if(!e.repeat)link.click()
  })

  // The existing catalog mixes free-text names, volume strings and page ranges.
  // Parse known patterns without inventing IDs, authors or absent metadata.
  function parseAuthor(name) {
    const normalized = name.replace(/^([A-Z]{2,4}) /,(_,s)=>s.split('').join('. ')+'. ')
    const parts = normalized.split(' ')
    const n = parts.findIndex(part=>/^(De|El)$/i.test(part))
    const surname = parts.splice(n>0 ? n : parts.length-1).join(' ')
    return {surname, initials:parts.map(part=>part[0]+'.').join(' '), first:parts.join(' ')}
  }

  function citation(p) {
    const source = p.journal || p.venue || p.book
    const names = p.authors && p.authors!=='–' ? p.authors.replace(/ et al\.$/,'').split(/[,;]\s*/).map(parseAuthor) : []
    const partial = /et al\.$/.test(p.authors)
    const citeName = names[0]?.surname || 'Anon'
    const year = p.year
    const book = p.kind==='chapter'
    const conf = p.kind==='conference'
    const volumeText = String(p.volume || '')
    const number = volumeText.match(/no\.\s*(\d+)/)?.[1]
    const volume = volumeText.match(/^\d{1,4}\b/)?.[0]
    const pages = (p.pages || volumeText.match(/pp?\.\s*(.+)/)?.[1] || '').replace(/^pp?\.\s*/,'')
    const article = volumeText.match(/(?:^|,\s*)(\d{5,})$/)?.[1]
    const url = p.doiUrl || p.publicationUrl || p.url || p.pubmedUrl
    const details = [volume && 'vol. '+volume, number && 'no. '+number, pages && 'pp. '+pages, article && 'Art. '+article].filter(Boolean)
    const authors = (style, join) => {
      const a = names.map(style)
      if(partial) return a[0] + ' et al.'
      if(a.length<2) return a.join('')
      return a.slice(0,-1).join(', ') + (a.length>2||join==='&'?', ':' ') + join + ' ' + a[a.length-1]
    }
    const ieee = names.length>6 ? [names[0].initials,names[0].surname,'et al.'].join(' ') :
      authors(n=>n.initials+' '+n.surname,'and')
    const apa = authors(n=>n.surname+', '+n.initials,'&')
    const mla = names.length>2 || partial ? names[0].surname+', '+names[0].first+', et al.' :
      authors((n,i)=>i?n.first+' '+n.surname:n.surname+', '+n.first,'and')
    const titleText = (conf||book?'In ':'') + source
    const slug = (p.doi || p.isbn || p.title.slice(0,20)).replace(/[^a-z0-9]/gi,'')
    const id = citeName.replace(/\W/g,'')+year+'_'+slug
    const bib = {
      title:'{'+p.title+'}',
      author:names.map(n=>n.surname+', '+n.first).join(' and ')+(partial?' and others':''),
      [p.journal?'journal':'booktitle']:source, year, publisher:p.publisher, volume, number,
      pages:pages.replace(/\s*[–—]\s*/g,'--'),eid:article,doi:p.doi,isbn:p.isbn,url
    }
    const bibtex = Object.entries(bib).filter(([,value])=>value)
      .map(([key,v])=>'  '+key+' = {'+String(v).replace(/[&%#$]/g,ch=>'\\'+ch)+'}').join(',\n')
    const sep = (v,end='')=> v?v+end:''
    return {
      IEEE:sep(ieee,', ')+'“'+p.title+',” '+[conf||book?'in '+source:source,p.location,book?p.publisher:'',...details,year].filter(Boolean).join(', ')+'.'+(p.doi?' doi: '+p.doi:(url?' '+url:'')),
      APA:sep(apa,' ')+'('+year+'). '+p.title+'. '+[titleText,sep(volume,number?'('+number+')':''),pages,article&&'Article '+article,book&&p.publisher].filter(Boolean).join(', ')+'.'+(url?' '+url:''),
      MLA:sep(mla,mla.endsWith('.')?' ':'. ')+'“'+p.title+'.” '+[source,...details,book&&p.publisher,year,url].filter(Boolean).join(', ')+'.',
      BibTeX:'@'+({journal:'article',conference:'inproceedings',chapter:'incollection'}[p.kind])+'{'+id+',\n'+bibtex+'\n}'
    }
  }

  function download(records) {
    records=records.filter(p=>p.kind!=='note')
    if(!records.length)return
    const data = records.map(p=>citation(p).BibTeX).join('\n\n')+'\n'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([data],{type:'application/x-bibtex;charset=utf-8'}))
    a.download = 'montalbo-'+records.length+'.bib'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }

  const dialog = $('#pub-citation')
  const field = $('#pub-copy-text')
  const message = $('#pub-cite-msg')
  let work = null
  let format = 'IEEE'
  function setFormat(f) {
    format=f
    field.value=citation(work)[format]
    all('[data-format]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.format===format))
    $('#pub-copy').textContent='Copy '+format
    message.textContent=''
  }
  function cite(p){
    if(p.kind==='note')return
    work = p
    $('#pub-cite-label').textContent = 'Cite this work'
    $('#pub-formats').hidden = false
    $('#pub-download').hidden = false
    const incomplete = !p.authors || p.authors==='–' || /et al\.$/.test(p.authors)
    $('#pub-warning').textContent = (incomplete?'The author list is incomplete. ':'') +
      'Generated from the site bibliography. Verify names, pagination and formatting with the publisher before submission.'
    setFormat(format)
    dialog.showModal()
  }
  $('#pub-close').onclick = ()=>dialog.close()
  all('[data-format]').forEach(b=>b.addEventListener('click',()=>setFormat(b.dataset.format)))
  $('#pub-download').onclick = ()=>download([work])
  $('#pub-export').onclick = ()=>download(matches.map(e=>e.p))
  $('#pub-copy').onclick = async()=>{
    try {
      await navigator.clipboard.writeText(field.value)
      message.textContent='Copied.'
    } catch {
      field.focus()
      field.select()
      message.textContent='Copy the selected text with Ctrl+C or ⌘C.'
    }
  }
  $('#pub-share').onclick = async()=>{
    const url=shareURL()
    try {
      await navigator.clipboard.writeText(url)
      notify(location.protocol==='file:'?'Local preview link copied.':'Search link copied.')
    } catch {
      $('#pub-cite-label').textContent='Search link'
      $('#pub-formats').hidden=true
      $('#pub-download').hidden=true
      $('#pub-copy').textContent='Copy link'
      $('#pub-warning').textContent=location.protocol==='file:'?'This local preview link works on this computer only.':''
      message.textContent=''
      field.value=url
      dialog.showModal()
      field.focus()
      field.select()
    }
  }

  // The reader shares the archive's filter order, bookmarks and cite dialog.
  // A failed enhancement must never take away the direct publisher links.
  let edition,reader,request=0
  function loadReader(){
    loadMotion()
    if(edition)return edition
    const css=document.createElement('link'),script=document.createElement('script')
    css.rel='stylesheet'
    css.href=readerStyle
    script.src=readerURL
    script.archive={
      list,
      matches:()=>matches, saved:entry=>saved.has(entry.key),
      save:entry=>toggleSave(entry,true), cite,
      fallbackFocus:savedButton
    }
    const load=node=>new Promise((resolve,reject)=>{
      node.onload=resolve
      node.onerror=reject
      document.head.appendChild(node)
    })
    edition=Promise.all([load(css),load(script)]).then(()=>{
      if(!script.reader)throw Error('Reader unavailable')
      return reader=script.reader
    }).catch(()=>{
      css.remove()
      script.remove()
      edition=null
      return null
    })
    return edition
  }

  async function openBrief(entry,button,shared=false){
    const current=++request
    button.setAttribute('aria-busy','true')
    const tool=await loadReader()
    button.removeAttribute('aria-busy')
    if(current!==request || document.querySelector('dialog[open]'))return
    if(!tool){
      // The static overview is still available if the reader bundle fails.
      if(button.href&&(shared||!entry.row.hidden))return location.assign(button.href)
      return notify('Quick read could not load. Please try again.')
    }
    if(shared){
      if(!matches.includes(entry))reset()
      const at=matches.indexOf(entry)
      if(at>=limit){limit=chunk*Math.ceil((at+1)/chunk);paint(false)}
      entry.row.scrollIntoView({block:'center',behavior:'instant'})
    }
    if(!entry.row.hidden)tool.open(entry,button)
  }

  // Firefox can resolve the Contact fragment against the complete static
  // bibliography. Pagination then shortens the document enough to clamp
  // the old offset to the footer. Preserve only an already visible anchor.
  const target=location.hash==='#contact'&&document.getElementById('contact')
  const top=target&&target.getBoundingClientRect().top
  readSaved()
  entries.forEach(markSaved)
  readingList()
  readURL()
  paint()
  list.classList.toggle('is-compact',$('#pub-compact').checked)
  root.classList.add('pub-ready')
  if(target&&top>=0&&top<innerHeight){
    const moved=target.getBoundingClientRect().top-top
    if(Math.abs(moved)>1)window.scrollBy({top:moved,behavior:'instant'})
  }
  for(const link of all('a[data-quick]')){
    // A file browser opens folders as directories, unlike GitHub Pages.
    if(location.protocol==='file:')link.href+='index.html'
    if(canRead){
      link.setAttribute('aria-haspopup','dialog')
      link.setAttribute('aria-controls','work-reader')
    }
  }
  if(canRead){
    const shared=new URL(location.href).searchParams.get('read')
    if(shared&&location.hash==='#works'){
      const button=all('[data-quick]').find(b=>b.dataset.quick===shared)
      if(button)openBrief(entries[button.closest('.paper').dataset.paper],button,true)
    }
    if('IntersectionObserver' in window){
      const near=new IntersectionObserver(items=>{
        if(!items.some(i=>i.isIntersecting))return
        near.disconnect()
        loadReader()
      },{rootMargin:'900px 0px'})
      near.observe(list)
    }
  }
  window.addEventListener('storage',event=>{
    if (event.key===storageKey || event.key===null) {
      readSaved()
      entries.forEach(markSaved)
      readingList()
      paint(false)
      reader?.sync()
    }
  })
  if ('IntersectionObserver' in window) {
    const animation = new IntersectionObserver(items=>{
      if(items.some(i=>i.isIntersecting)){
        root.classList.add('pub-seen')
        animation.disconnect()
      }
    })
    animation.observe($('#works-analytics-chart'))
  }
})()
