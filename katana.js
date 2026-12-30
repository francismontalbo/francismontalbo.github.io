// Keep the fallback stroke in the same coordinate system as the full blade.
// A late image can upgrade the next cut without changing one already playing.
;(()=>{
  const root=document.documentElement
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let optedIn=false,started=false
  try{optedIn=localStorage.getItem('fjpm.still')==='0'}catch{}
  function prepare(){
    if(optedIn&&!root.classList.contains('full-cut'))root.classList.add('full-cut')
    if(started||root.matches('.still,.opening,.priming')||reduced.matches&&!optedIn)return
    started=true
    const atlas=new Image()
    atlas.onload=async()=>{
      if(atlas.naturalWidth!==2520||atlas.naturalHeight!==1344)return
      try{if(atlas.decode)await atlas.decode()}catch{return}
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
  document.querySelector('[data-action=motion]')?.addEventListener('click',()=>{
    optedIn=!root.classList.contains('still')
    root.classList.toggle('full-cut',optedIn)
    prepare()
  })
  if(reduced.addEventListener)reduced.addEventListener('change',prepare)
  const watch=new MutationObserver(()=>{prepare();if(started)watch.disconnect()})
  watch.observe(root,{attributes:true,attributeFilter:['class']})
  prepare()
})()
