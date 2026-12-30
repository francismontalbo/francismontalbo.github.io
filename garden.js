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
const latch=root.querySelector('#garden-latch'),cover=root.querySelector('.box-outer')
const help=root.querySelector('#garden-help'),intro=help.textContent
let loading=false,ready=false,pending=false,near
// A fast anchor jump can reach the lacquer before the scene script. Keep
// the first click, even on a cold connection. Never replay a drag.
function firstClick(event){
  if(ready||event.defaultPrevented)return
  pending=true
  latch.setAttribute('aria-busy','true')
  load()
}
cover.addEventListener('click',firstClick)
latch.disabled=false
function load(){
  if(ready||loading)return
  near?.disconnect()
  loading=true
  root.classList.add('garden-near')
  help.textContent=intro
  const script=document.createElement('script')
  script.src=src
  script.onerror=()=>{
    loading=false
    pending=false
    latch.removeAttribute('aria-busy')
    script.remove()
    help.textContent='Tap the brass latch to try loading the garden again.'
  }
  script.onload=()=>{
    ready=true
    cover.removeEventListener('click',firstClick)
    latch.removeAttribute('aria-busy')
    if(pending&&root.querySelector('.garden-land').dataset.lid==='closed')latch.click()
  }
  document.head.appendChild(script)
}
if('IntersectionObserver' in window){
  near=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))load()
  },{rootMargin:'900px'})
  near.observe(root)
}else load()
})()
