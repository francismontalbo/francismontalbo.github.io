// One site-wide count. The service receives a constant public site address,
// never the current URL, a search, referrer, paper title or visitor ID.
;(()=>{
  const site='https://francismontalbo.github.io/'
  if(location.origin+'/'!==site||navigator.webdriver||navigator.globalPrivacyControl||
     navigator.doNotTrack==='1'||!window.fetch)return

  const endpoint='https://api.visitorbadge.io/api/visitors?path='+encodeURIComponent(site)
  const interval=30*60*1000,key='fjpm.visit',counter=document.querySelector('[data-visits]')
  let store,local={},visible=false
  for(const name of ['localStorage','sessionStorage']){
    try{
      store=window[name]
      if(store){store.getItem(key);break}
    }catch{store=null}
  }
  function read(){
    try{return JSON.parse(store.getItem(key))||local}catch{return local}
  }
  function save(data){
    local=data
    try{store.setItem(key,JSON.stringify(data))}catch{store=null}
  }
  function positive(n){return Number.isSafeInteger(n)&&n>0}
  function display(total){
    if(!counter||!positive(total))return
    counter.querySelector('strong').textContent=total.toLocaleString('en-US')
    counter.hidden=false
    if(window.CustomEvent)window.dispatchEvent(new CustomEvent('atlas-count',{detail:total}))
  }
  function visit(){
    if(document.hidden||document.prerendering||navigator.onLine===false)return
    const now=Date.now(),last=read()
    const total=positive(last.total)?last.total:undefined
    display(total)
    // Claim before dispatch. A second tab, link or reload must see the claim
    // while the request is still in flight. Keep the last confirmed total.
    save({at:now,total})
    if(last.at>0&&now>=last.at&&now-last.at<interval)return
    // Release the tab lock now. No connection, however slow, should
    // hold up another page's bookkeeping.
    record(now)
  }
  async function record(now){
    try{
      const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',
        referrerPolicy:'no-referrer',keepalive:true,redirect:'error'})
      if(!response.ok)return
      // Never embed third-party markup. Only accept a numeric badge label.
      const match=(await response.text()).match(/(?:aria-label="|<title>)VISITORS:\s*([\d,]+)(?="|<)/i)
      const value=match&&Number(match[1].replace(/,/g,''))
      if(!positive(value))return
      const current=read()
      if(current.at>=now+interval)return
      save({at:current.at||now,total:value})
      display(value)
    }catch{
      // A lost response may already have incremented the remote counter.
      // Don't retry an ambiguous write or show a fabricated initial zero.
    }
  }
  function enter(){
    if(document.hidden||document.prerendering||navigator.onLine===false){
      visible=false
      return
    }
    if(visible)return
    visible=true
    if(navigator.locks?.request)navigator.locks.request(key,visit).catch(visit)
    else visit()
  }
  if(counter)window.addEventListener('storage',e=>{if(e.key===key)display(read().total)})
  document.addEventListener('visibilitychange',enter)
  document.addEventListener('prerenderingchange',enter)
  window.addEventListener('online',enter)
  window.addEventListener('pagehide',()=>{visible=false})
  window.addEventListener('pageshow',enter)
  enter()
})()
