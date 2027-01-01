// A software compositor can repaint the entire scaled gate for every
// moving leaf. Keep the same Web Animation clocks and hit areas, but
// composite the scenery in one pass when a slow first half-second warrants it.
function plate(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
async function texture(src){
  const image=new Image()
  image.src=src
  await image.decode()
  return image
}
function glow(stops){
  const p=plate(192,192),g=p.createRadialGradient(96,96,0,96,96,96)
  for(const [offset,color] of stops)g.addColorStop(offset,color)
  p.fillStyle=g;p.fillRect(0,0,192,192)
  return p.canvas
}
function stamps(bough,portrait){
  const shade=plate(352,384)
  shade.drawImage(bough,0,0,352,384)
  shade.globalCompositeOperation='source-in'
  const soft=shade.createRadialGradient(36,174,0,36,174,218)
  soft.addColorStop(.32,'#080000');soft.addColorStop(1,'transparent')
  shade.fillStyle=soft;shade.fillRect(0,0,352,384)
  const face=plate(320,480)
  face.drawImage(portrait,0,0,320,480)
  face.globalCompositeOperation='destination-in'
  face.drawImage(glow([[0,'#000'],[.49,'#000d'],[1,'transparent']]),0,0,320,480)
  return {
    bough:shade.canvas,
    'gate-reflection':face.canvas,
    'contact-shade':glow([[0,'#150702da'],[.5,'#32160770'],[1,'transparent']]),
    'lamp-veil':glow([[0,'#140708'],[.48,'#160706b0'],[1,'transparent']]),
    'fire-dust':glow([[0,'#ffffe6'],[.53,'#ffb43e'],[1,'transparent']]),
    sconce:glow([[0,'#fffdd1'],[.11,'#ffde6acb'],[.46,'#ff9c233d'],[.84,'#ff720c0a'],[1,'transparent']])
  }
}
// Geometry is measured once. Only the interpolated transform and opacity
// are sampled thereafter. No per-frame DOM writes or forced reflow.
function layer(el,images){
  const key=el.classList[0]
  const sprite=el instanceof HTMLCanvasElement?el:images[key]
  const kids=Array.from(el.children,n=>layer(n,images))
  const w=el.offsetWidth,h=el.offsetHeight,x=el.offsetLeft,y=el.offsetTop
  const style=getComputedStyle(el)
  const [ax,ay]=style.transformOrigin.split(' ').map(parseFloat)
  const mirror=key==='bough'&&el.classList.contains('east')
  return c=>{
    const alpha=Number(style.opacity)
    if(alpha<.003)return
    const transform=style.transform
    c.save()
    c.globalAlpha*=alpha
    c.translate(x+ax,y+ay)
    if(transform!=='none'){
      const m=new DOMMatrixReadOnly(transform)
      c.transform(m.a,m.b,m.c,m.d,m.e,m.f)
    }
    c.translate(-ax,-ay)
    if(key==='gate-watch'){c.beginPath();c.rect(0,0,w,h);c.clip()}
    if(mirror){c.translate(w,0);c.scale(-1,1)}
    if(sprite)c.drawImage(sprite,0,0,w,h)
    for(const draw of kids)draw(c)
    c.restore()
  }
}
async function impression(label,rect,width,ratio){
  const copy=label.querySelector('svg').cloneNode(true)
  const specks=Array.from(copy.querySelectorAll('.leaflet'),s=>new Path2D(s.getAttribute('d')))
  copy.querySelectorAll('.seal-flecks,.seal-faults,.seal-fracture').forEach(s=>s.remove())
  const w=Math.ceil(740*width/rect.width)
  copy.setAttribute('viewBox',[370-w/2,-85,w,480].join(' '))
  copy.setAttribute('width',Math.ceil(width*ratio))
  copy.setAttribute('height',Math.ceil(480*rect.width*ratio/740))
  const art=await texture('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy)))
  const p=plate(art.width,art.height)
  const r=art.height*237/480
  p.drawImage(glow([[0,'#f76c184e'],[.48,'#d54e1013'],[1,'transparent']]),art.width/2-r,art.height/2-r,2*r,2*r)
  p.drawImage(art,0,0)
  const k=rect.width/740
  return (c,t)=>{
    c.save()
    c.setTransform(1,0,0,1,0,Math.round((rect.top-85*k)*ratio))
    c.drawImage(p.canvas,0,0);c.restore()
    c.save()
    c.translate(rect.left,rect.top);c.scale(k,k);c.fillStyle='#f7c472'
    for(let i=0;i<specks.length;i++){
      const a=.5-.5*Math.cos((t+[0,2100,3500,1100][i])*Math.PI/4900)
      c.globalAlpha=.33+.62*a
      c.translate(0,2-8*a);c.fill(specks[i]);c.translate(0,8*a-2)
    }
    c.restore()
  }
}
export async function composite(gate,stage,valid){
  const label=gate.querySelector('.seal-print'),yard=stage.parentElement
  if(!label||!yard||!valid())return
  const box=yard.getBoundingClientRect(),bounds=label.getBoundingClientRect()
  const rect={left:bounds.left-box.left,top:bounds.top-box.top,width:bounds.width}
  const w=box.width,h=box.height
  if(!w||!h||!rect.width)return
  const density=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1200000/(w*h)))
  const [wood,branch,portrait,seal]=await Promise.all([
    texture(w<=h?'art/palace-tall.webp':'art/palace.webp'),texture('art/maple-shadow.svg'),
    texture('art/lamplight.webp'),impression(label,rect,w,density)
  ])
  if(!valid()||w!==yard.clientWidth||h!==yard.clientHeight)return
  const images=stamps(branch,portrait)
  const layers=Array.from(stage.children,e=>layer(e,images))
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(w*density);canvas.height=Math.round(h*density)
  const c=canvas.getContext('2d',{alpha:false})
  const back=plate(canvas.width,canvas.height)
  back.drawImage(wood,0,0,canvas.width,canvas.height)
  canvas.className='courtyard'
  // Keep fine lines sharp without a second smoothing pass on dense panels.
  if(devicePixelRatio>=2.5&&density>1.5)canvas.style.imageRendering='pixelated'
  let id
  function close(){
    cancelAnimationFrame(id)
    canvas.remove()
    gate.classList.remove('composite-gate')
  }
  function draw(time){
    if(!valid())return close()
    c.setTransform(1,0,0,1,0,0)
    c.drawImage(back.canvas,0,0)
    c.scale(canvas.width/w,canvas.height/h)
    for(const paint of layers)paint(c)
    seal(c,time)
    id=requestAnimationFrame(draw)
  }
  draw(performance.now())
  yard.append(canvas)
  gate.classList.add('composite-gate')
  return close
}
