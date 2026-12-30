// Visitors can choose a topic before the artwork or renderer arrives.
;(()=>{
'use strict'
const root=document.getElementById('garden')
if(!root)return
const controls=[...root.querySelectorAll('[data-garden-topic]')]
const panels=[...root.querySelectorAll('[data-garden-panel]')]
function show(i){
  controls.forEach((el,k)=>{
    el.setAttribute('aria-pressed',i===k)
    panels[k].hidden=i!==k
  })
}
show(0)
root.classList.add('garden-ready')
controls.forEach((button,i)=>button.addEventListener('click',()=>{
  show(i)
}))
root.addEventListener('garden-reveal',event=>show(event.detail))
for(const link of root.querySelectorAll('[data-garden-inquiry]')){
  link.href='?inquiry='+link.dataset.gardenInquiry+'#contact'
  link.addEventListener('click',event=>{
    if(!window.openInquiry||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||event.button!==0)return
    event.preventDefault()
    const idea=link.closest('[data-garden-panel]').querySelector('textarea').value.trim().replace(/\s*\n\s*/g,' ')
    window.openInquiry(link.dataset.gardenInquiry,undefined,undefined,idea)
  })
}
const src=document.currentScript.dataset.scene
function load(){
  root.classList.add('garden-near')
  const script=document.createElement('script')
  script.src=src
  script.onerror=()=>{root.querySelector('#garden-help').textContent='Choose a topic to start an inquiry.'}
  document.head.appendChild(script)
}
if('IntersectionObserver' in window){
  const near=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      near.disconnect()
      load()
    }
  },{rootMargin:'540px'})
  near.observe(root)
}else load()
})()

