// Share what a new visitor should see, without inheriting filters, tracking
// parameters, the inquiry preset or a fragment from the current tab.
;(()=>{
  const url=document.querySelector('link[rel="canonical"]')?.href
  if(!url)return
  const title=document.querySelector('meta[property="og:title"]')?.content||document.title
  const text=document.querySelector('meta[name="description"]')?.content
  for(const button of document.querySelectorAll('[data-share-page]')){
    const result=button.parentElement.querySelector('[role="status"]')
    const field=button.parentElement.querySelector('input')
    let timer
    button.hidden=false
    button.addEventListener('click',async()=>{
      clearTimeout(timer)
      result.textContent=''
      field.hidden=true
      if(navigator.share){
        try{await navigator.share({title,text,url});return}
        catch(error){if(error.name==='AbortError')return}
      }
      try{
        await navigator.clipboard.writeText(url)
        result.textContent=button.dataset.copied
        timer=setTimeout(()=>{result.textContent=''},3000)
      }catch{
        field.value=url
        field.hidden=false
        field.select()
        result.textContent=button.dataset.select
      }
    })
    field.addEventListener('blur',()=>{field.hidden=true;result.textContent=''})
  }
  if(location.protocol==='file:'){
    for(const a of document.querySelectorAll('a[href]')){
      const dest=new URL(a.href)
      if(dest.protocol==='file:'&&dest.pathname.endsWith('/')){
        dest.pathname+='index.html'
        a.href=dest.href
      }
    }
  }
})()
