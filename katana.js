// Keep the fallback stroke in the same coordinate system as the full blade.
// A late image can upgrade the next cut without changing one already playing.
;(()=>{
  const root=document.documentElement
  // The global .still state already includes OS preferences and the
  // visitor's explicit choice. Use the brush sequence to fetch the sheet
  // before a visitor's first Index click can arrive.
  let started=false,retries=0
  function prepare(){
    if(started||root.matches('.still,.priming'))return
    started=true
    const atlas=new Image()
    atlas.onerror=()=>{
      // The guard remains available while offline. Retry on a later intent
      // instead of leaving the katana disabled for the entire visit.
      if(retries++>=2)return
      started=false
      window.addEventListener('online',prepare,{once:true})
      document.querySelector('#index-toggle')?.addEventListener('pointerenter',prepare,{once:true})
      document.querySelector('.study-choices')?.addEventListener('focusin',prepare,{once:true})
    }
    atlas.onload=async()=>{
      if(atlas.naturalWidth!==2520||atlas.naturalHeight!==1344)return
      try{if(atlas.decode)await atlas.decode()}catch{if(!atlas.naturalWidth)return}
      for(const panel of document.querySelectorAll('#site-index,#research .study')){
        function mount(){
          if(panel.matches('[open],.struck:not([hidden])'))return
          wait.disconnect()
          const film=document.createElement('i')
          film.className='sword-film'
          film.setAttribute('aria-hidden','true')
          panel.appendChild(film)
          panel.classList.add('forged')
        }
        const wait=new MutationObserver(mount)
        wait.observe(panel,{attributes:true,attributeFilter:['open','hidden']})
        mount()
      }
    }
    atlas.fetchPriority='low'
    atlas.src='art/katana.webp?v=2'
  }
  const watch=new MutationObserver(()=>{prepare();if(started)watch.disconnect()})
  watch.observe(root,{attributes:true,attributeFilter:['class']})
  prepare()
})()
