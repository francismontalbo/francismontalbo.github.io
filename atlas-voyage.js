// The coastlines, routes, ship and their parent camera use plate coordinates.
// Cache the engraving, route geometry and water texture when the report changes.
const W=960,H=516,TAU=2*Math.PI
const {sin,cos,abs,min,max,atan2,hypot}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const round=n=>Math.round(100*n)/100

// Elevate a route above the sheet with a quadratic arc. Short intra-Asian
// connections also need a bend, including due north and south of home.
export function routesFor(home,regions){
  const [a,b]=home
  return regions.filter(r=>r.code!=='PH').map(({code,u,v})=>{
    const x=round(u*W),y=round(v*H),dx=x-a,dy=y-b
    const length=hypot(dx,dy)
    const bend=min(216,.36*length+8)
    const cx=clamp((a+x)/2+dy*.22,15,W-15)
    const cy=max(-min(b,y)*.36,(b+y)/2-bend*.98*abs(dx)/max(length,1))
    const point=t=>{
      const k=1-t
      return [k*k*a+2*t*k*cx+t*t*x,k*k*b+2*t*k*cy+t*t*y]
    }
    return {code,length,cx,cy,x,y,point}
  })
}


// The hull turns in depth at both ends of a clear channel below the Cape.
// Positive Z is towards the viewer. Calculate the tangent from the same
// parametric course that places the waterline, including during a turn.
export function passage(time){
  const t=time*.272-.135
  const x=493+88*sin(t)
  const west=clamp((480-x)/75)
  const y=447-4.6*cos(t)-43*west*west
  const yaw=atan2(4.6*sin(t)+86*west*88/75*cos(t),.18*88*cos(t))
  return {x,y,yaw}
}

const brass='#f1c276',ivory='#fff2c2',ink='#1c1511',red='#b63415'
function ship(c){
  c.lineJoin='round';c.lineCap='round'
  function shape(pts,fill,stroke,width=.8){
    c.beginPath()
    c.moveTo(...pts[0])
    for(let i=1;i<pts.length;i++)c.lineTo(...pts[i])
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  function line(a,b,col=brass,width=.8){
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
  function oval(x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill()
  }
  // Stations are length, beam and height of the sheer at the rail.
  const stations=[[-43,5,16],[-32,10,12],[-15,12,10],[11,11,10],[30,8,13],[46,.15,19]]
  const vertical=c.createLinearGradient(0,-59,0,-13)
  ;['#f2bd67','#fff9dd','#f8da94','#b77937'].forEach((v,i)=>vertical.addColorStop(i/3,v))
  function water(t,dx,dz,front){
    if(!front){
      oval(0,1,14+25*abs(dx),3+6*abs(dz),'#03191cc9')
      // An intermittent broken reflection. Wave phase is continuous
      // between the hull, reflected sail, and the two wake arms.
      for(let i=0;i<12;i++){
        const wave=sin(i*2-t*3)
        const span=(23-i*1.56)*(.5+.5*abs(dx))
        const x=wave*4-2*dx,y=4+i*1.65+wave*.5
        line([x-span,y],[x+span,y],i%3?'#e5ae594c':'#fbdc875a',.45+.4*(1+wave))
      }
    }
    for(const side of [-1,1]){
      if((side*dx>0)!==front)continue
      for(let k=0;k<18;k++){
        const life=(t*.39+k/18)%1,a=22-104*life
        const beam=side*(7+13*life+sin(k*5+t*2))
        const x=a*dx-beam*dz,y=.168*(a*dz+beam*dx)+.7*sin(life*28-t*3)
        const span=(1-life)*(3+2*cos(k*3))
        c.globalAlpha=(1-life)*.86
        line([x,y],[x-span*dx-1,y-span*dz*.18],k%3?ivory:'#8ccebd',.9)
      }
    }
    c.globalAlpha=1
  }
  return time=>{
    const {x,y,yaw}=passage(time),dx=cos(yaw),dz=sin(yaw)
    const pitch=.036*sin(time*2.35)+.013*sin(time*3.58)
    const heel=.066*sin(time*1.86+.5)+.045*sin(yaw*2)
    const lift=1.22*sin(time*2.35-1.25)+.49*sin(time*4.1)
    const cp=cos(pitch),sp=sin(pitch),cr=cos(heel),sr=sin(heel)
    const point=(a,h=0,b=0)=>{
      const depth=b*cr+h*sr,height=h*cr-b*sr
      const len=a*cp-height*sp,z=dz*len+dx*depth
      const k=435/(435-z)
      return [k*(dx*len-dz*depth),lift+k*(z*.18-(a*sp+height*cp)*.984)]
    }
    c.save()
    c.translate(x,y)
    c.lineCap='round';c.lineJoin='round'
    water(time,dx,dz,false)
    const near=dx>=0?1:-1
    const ribs=stations.map(([a,b,h])=>{
      const side=s=>[point(a,h,b*s),point(a*.94,h*.67,b*s),point(a*.84,h*.22,b*s*.9),point(a*.78,0,b*s*.74)]
      return [side(near),side(-near)]
    })
    // Deck, transom and lapstrake planking. The closest rail occludes
    // the farther deck as the helmsman turns through the viewer's axis.
    const deck=ribs.map(r=>r[0][0]).concat(ribs.map(r=>r[1][0]).reverse())
    shape(deck,'#794426',brass,1.4)
    const face=(a,b,tone)=>{
      shape([a[0],b[0],b[1],a[1]],tone,brass,.92)
      shape([a[1],b[1],b[2],a[2]],'#291a17','#cb8b44',.75)
      shape([a[2],b[2],b[3],a[3]],'#a74822','#ffcd78',.64)
    }
    if(dz<0)face(...ribs[0],'#97371a')
    for(let i=1;i<ribs.length;i++){
      const k=dz<0?ribs.length-i:i
      face(ribs[k-1][0],ribs[k][0],k%2?'#763419':'#914222')
    }
    line(point(-34,13,near*9),point(-39,20,near*10),brass,1.6)
    line(point(-39,20,near*10),point(-20,17,near*11),ivory,1.4)
    for(let a=-30;a<=26;a+=6){
      const b=near*(11.7-.003*a*a)
      const [x1,y1]=point(a,7.7+.003*a*a,b)
      oval(x1,y1,.77,.7,ivory)
    }
    line(point(31,14),point(49,23),brass,1.6)
    const mast=point(-3,62)
    line(point(-3,10),mast,ink,2.8);line(point(-3,10),mast,brass,1.34)
    line(mast,point(47,22),ivory,.72);line(mast,point(-38,19),brass,.78)
    // Ten sewn panels share a curved, wind-loaded surface. The vermilion
    // sun is evaluated on the same surface, even when seen edge-on.
    const trim=.55+.12*sin(.95*time)
    const ca=cos(trim),sa=sin(trim),wind=1+.18*sin(2.3*time)+.08*sin(4.3*time)
    const cloth=(s,v)=>{
      const u=s*21.7
      const belly=(7.4+2.8*(1-s*s))*sin(Math.PI*v)*wind
      return point(-2+u*ca+belly*sa,55-v*(38-2.2*s*s)+s*.8,u*sa-belly*ca)
    }
    line(cloth(-1.16,0),cloth(1.16,0),'#754318',2.9)
    line(cloth(-1.16,0),cloth(1.16,0),ivory,1.25)
    for(const side of [-1,1])line(cloth(side,0),point(side*31,12,near*9),brass,.73)
    let edge
    const view=cos(trim+yaw)
    for(let i=0;i<=10;i++){
      const s=(view<0?-1:1)*(i/5-1)
      const next=[]
      for(let j=0;j<=5;j++)next.push(cloth(s,j/5))
      if(i){
        const quad=edge.concat(next.slice().reverse())
        shape(quad,vertical,'#945221',.58)
        c.globalAlpha=.04+.24*(.5+.5*sin(yaw*2+i*.54+time*.6))
        shape(quad,i%2?ink:'#fff9df')
        c.globalAlpha=1
      }
      edge=next
    }
    const sun=[]
    for(let i=0;i<18;i++)sun.push(cloth(.36*cos(i*TAU/18),.5+.207*sin(i*TAU/18)))
    shape(sun,red,'#952811',.45)
    for(const v of [.08,.91])line(cloth(-1,v),cloth(1,v),'#91421e',.62)
    // Narrow crest pennant. Its free end lags behind the gust.
    const flag=[]
    for(let i=0;i<=9;i++){
      const u=i/9
      flag.push(point(-3-u*21,62+2.1*u*sin(time*5-u*6),2*u*cos(time*4-u*3)))
    }
    shape(flag.concat(flag.map(([a,b],i)=>[a,b+4-.12*i]).reverse()),'#d03a1e','#f2b95f',.65)
    water(time,dx,dz,true)
    // Draw the last flecks of reflected light at the moving bow.
    for(let i=0;i<6;i++){
      const age=(time*1.27+i/6)%1
      const p=point(34-age*9,2+age*(1-age)*9,near*(3+age*7))
      oval(...p,.5+age,.42,ivory)
    }
    c.restore()
  }
}

// Water, the engraved land and gold sparks are composited in a single pass.
// This avoids repainting the SVG, patterned paper and shadows on each tick
// on software-composited WebViews. No external map tiles or 3D runtime.
function bitmap(w,h){
  const sheet=document.createElement('canvas')
  sheet.width=w;sheet.height=h
  return sheet.getContext('2d')
}
function glint(){
  const p=bitmap(48,48),g=p.createRadialGradient(24,24,0,24,24,24)
  g.addColorStop(0,'#fffef3')
  g.addColorStop(.13,'#fff5bc')
  g.addColorStop(.2,'#ffbd47cc')
  g.addColorStop(.43,'#fdae33a0')
  g.addColorStop(1,'#ef971500')
  p.fillStyle=g;p.fillRect(0,0,48,48)
  return p.canvas
}
function waterPattern(width,height,tile){
  const span=Math.round(width/22)
  const layer=bitmap(width+span,height)
  const wash=layer.createRadialGradient(width*.54,height*.32,0,width*.54,height*.32,width*.65)
  wash.addColorStop(0,'#224744');wash.addColorStop(.65,'#122e31');wash.addColorStop(1,'#07191e')
  layer.fillStyle=wash
  layer.fillRect(0,0,width+span,height)
  const motif=bitmap(span,Math.round(span/2))
  motif.drawImage(tile,0,0,span,motif.canvas.height)
  layer.globalAlpha=.22
  layer.fillStyle=layer.createPattern(motif.canvas,'repeat')
  layer.fillRect(0,0,width+span,height)
  return {image:layer.canvas,span}
}
// Stamp the enamel and gold only once. The moving layer can then place
// every marker at a constant screen diameter, even halfway through a zoom.
function enamel(rim){
  const p=bitmap(72,72)
  const lacquer=p.createRadialGradient(29,26,0,29,26,47)
  for(const [stop,color] of [[.05,'#fff4be'],[.18,'#ff8545'],[.58,'#ba2012'],[1,'#5b1208']])lacquer.addColorStop(stop,color)
  for(const [radius,fill] of [[36,'#532408'],[36-rim,'#fff1b3'],[28-rim,lacquer]]){
    p.fillStyle=fill;p.beginPath();p.arc(36,36,radius,0,TAU);p.fill()
  }
  return p.canvas
}

function inscription(label,width,scale,small){
  const ctx=bitmap(1,1)
  const font=small?'550 11px Inter, sans-serif':'550 12px Inter, sans-serif'
  ctx.font=font
  const pad=small?8:12,leading=small?14:16
  const lines=[]
  for(const word of label.split(' ')){
    const last=lines.length-1
    if(!lines.length||ctx.measureText(lines[last]+' '+word).width>width*.45-2*pad)lines.push(word)
    else lines[last]+=' '+word
  }
  const w=min(width*.45,Math.ceil(max(...lines.map(line=>ctx.measureText(line).width)))+2*pad)
  const h=lines.length*leading+(small?10:16)
  ctx.canvas.width=Math.ceil(w*scale);ctx.canvas.height=Math.ceil(h*scale)
  ctx.scale(scale,scale)
  ctx.fillStyle='#e6c687';ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#0a201e';ctx.fillRect(1,1,w-2,h-2)
  ctx.fillStyle='#fff7dd';ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle'
  lines.forEach((line,i)=>ctx.fillText(line,w/2,h/2+(i-(lines.length-1)/2)*leading+.5,w-pad))
  return ctx.canvas
}

// Both the moving print and its lacquer pins use the same camera. No DOM
// layout or CSS transforms are needed in the middle of a pan or a zoom.
export function viewAt(start,end,progress){
  const u=1-(1-clamp(progress))**4
  const mix=(a,b)=>a+u*(b-a)
  return {z:mix(start.z,end.z),x:mix(start.x,end.x),y:mix(start.y,end.y)}
}

function chartModel(canvas,land,tile,home){
  const c=canvas.getContext('2d',{alpha:false})
  if(!c)return
  const vessel=ship(c),spark=glint()
  const [hx,hy]=home
  const ruby=enamel(6),chosen=enamel(10)
  let sea,ink,px,arcs=[],hasHome,hasVisits
  let dots,title,density,coast
  let widthPx,heightPx,crop,lastView
  let settled=false
  let report,selection,paths,plateWidth
  let previous,previousZoom,currentZoom
  // Bounds in plate units, including generous overhangs for wake and glint.
  let left,right,top,bottom
  function outside(x,y,rx,ry){
    return x+rx<left||x-rx>right||y+ry<top||y-ry>bottom
  }
  const ripples=[[61,187],[308,303],[96,308],[520,80],[634,379],[842,241],[368,144],[726,277],[219,427],[91,76],[542,399],[827,427],[449,322],[929,209],[328,389],[147,255]]
  function engrave(width,regions,active,zoom=1){
    // Use the displayed pixel density and a bounded cache for high-DPI
    // phones. Never expand a backing store to five times viewport size.
    const native=width*min(devicePixelRatio||1,2.25)
    const w=clamp(Math.round(native),570,1540),h=Math.round(w*H/W)
    // Keep a high-detail atlas in memory. The output always stays the size
    // of the window, regardless of how far the reader zooms in.
    const resolution=max(w,min(w*2,1120)),rows=Math.round(resolution*H/W)
    if(!ink||w!==canvas.width){
      canvas.width=widthPx=w;canvas.height=heightPx=h
      coast=bitmap(resolution,rows)
      coast.drawImage(land,0,0,resolution,rows)
      sea=waterPattern(resolution,rows,tile)
      ink=bitmap(resolution,rows)
      previous=report=null
      crop=bitmap(w,h)
    }
    // A scale change does not change marker sizes, the selected country,
    // the title, or the geometry of any route. Keep the two most recent
    // stroke weights for reversing a zoom without rasterising again.
    const changed=report!==regions||selection!==active||plateWidth!==width
    if(changed){
      report=regions;selection=active;plateWidth=width
      currentZoom=previousZoom=null
      density=w/width
      const small=window.innerWidth<=680
      dots=regions.map(r=>{
        const selected=r.code===active
        const diameter=small?10:r.diameter
        if(selected)title=inscription(r.label,width,density,small)
        return {u:r.u,v:r.v,selected,size:Math.round((diameter+(selected?4:2))*density)}
      }).sort((a,b)=>Number(a.selected)-Number(b.selected))
      hasHome=regions.some(r=>r.code==='PH')
      hasVisits=regions.length>0
      arcs=routesFor(home,regions).sort((a,b)=>Number(b.code===active)-Number(a.code===active))
      paths=new Path2D()
      for(const r of arcs){
        r.line=new Path2D()
        r.line.moveTo(hx,hy);r.line.quadraticCurveTo(r.cx,r.cy,r.x,r.y)
        paths.addPath(r.line)
      }
    }
    if(zoom===currentZoom)return
    lastView=null
    px=clamp(W/width,.85,2)/Math.sqrt(zoom)
    if(currentZoom!=null){
      const reuse=zoom===previousZoom
      const next=previous||bitmap(resolution,rows)
      previous=ink;previousZoom=currentZoom
      ink=next;currentZoom=zoom
      if(reuse)return
    }else currentZoom=zoom
    ink.setTransform(1,0,0,1,0,0)
    ink.clearRect(0,0,resolution,rows)
    ink.drawImage(coast.canvas,0,0)
    ink.scale(resolution/W,rows/H)
    if(arcs.length){
      ink.globalAlpha=clamp(4/Math.sqrt(arcs.length),.27,1)
      ink.lineWidth=2.9*px;ink.strokeStyle='#603310b8';ink.stroke(paths)
      ink.lineWidth=1.27*px;ink.strokeStyle='#ffe18d';ink.stroke(paths)
      ink.globalAlpha=1
      if(arcs[0].code===active){
        ink.lineWidth=1.74*px;ink.strokeStyle='#fffad3';ink.stroke(arcs[0].line)
      }
    }
    if(hasVisits){
      ink.lineWidth=px
      ink.strokeStyle='#f9d790e0'
      ink.beginPath();ink.arc(hx,hy,22*px,0,TAU);ink.stroke()
      ink.setLineDash([1.3*px,3*px])
      ink.beginPath();ink.arc(hx,hy,25*px,0,TAU);ink.stroke()
      ink.setLineDash([])
      if(!hasHome){
        ink.save();ink.translate(hx,hy);ink.rotate(.7854)
        ink.lineWidth=2*px;ink.strokeStyle='#63310f';ink.fillStyle='#ffe3a3'
        ink.fillRect(-4*px,-4*px,8*px,8*px);ink.strokeRect(-4*px,-4*px,8*px,8*px)
        ink.restore()
      }
    }
  }
  // Crop at the source. At 5× zoom only 1/25 of the chart is visible.
  function waves(t,tx,ty,z){
    const w=ink.canvas.width/z,h=ink.canvas.height/z
    const x=-tx*w,y=-ty*h
    // Two phases of wind ripple pass under the coast. Gold on the leading
    // crest and a soft trough behind it keep the print legible at rest.
    const offset=t*.105%1
    c.setTransform(1,0,0,1,0,0)
    c.drawImage(sea.image,x+(1-offset)*sea.span,y,w,h,0,0,widthPx,heightPx)
    c.save()
    c.setTransform(widthPx*z/W,0,0,heightPx*z/H,widthPx*tx,heightPx*ty)
    c.strokeStyle='#f7dda6';c.lineWidth=1.19*px;c.lineCap='round'
    for(let i=0;i<ripples.length;i++){
      const pair=ripples[i],u=(t/(4.9+i%5*.37)+i*.61803)%1
      const x=pair[0]+u*47-19,y=pair[1]+3.5*sin(u*TAU+i),length=sin(u*Math.PI)*24
      if(outside(x,y,length+4,10))continue
      c.globalAlpha=.58*sin(u*Math.PI)**2
      c.beginPath()
      c.moveTo(x-length,y);c.quadraticCurveTo(x-1,y-4,x+length*.42,y+.4)
      c.moveTo(x+1,y+4);c.quadraticCurveTo(x+length*.5,y+1,x+length,y+4)
      c.stroke()
    }
    c.restore()
    // Copy the same source crop once after movement stops. Skip this
    // entirely while panning. The live water remains visible through it.
    if(settled)c.drawImage(crop.canvas,0,0)
    else c.drawImage(ink.canvas,x,y,w,h,0,0,widthPx,heightPx)
  }
  function beacon(t){
    if(!hasVisits)return
    const a=t*1.2-.86
    const x=hx+22*px*cos(a),y=hy+22*px*sin(a)
    c.beginPath()
    c.arc(hx,hy,22*px,a-1.3,a)
    c.strokeStyle='#fff4ba';c.lineWidth=1.6*px;c.stroke()
    c.drawImage(spark,x-10*px,y-10*px,20*px,20*px)
    // All connections remain engraved. On busy days move at most ten
    // lights and let them take turns travelling the less active routes.
    const lanes=min(arcs.length,10)
    for(let i=0;i<lanes;i++){
      const time=t/(3.55+.23*(i%5))+.382*i
      const count=Math.ceil((arcs.length-i)/lanes)
      const r=arcs[i+lanes*(Math.floor(time)%count)]
      const u=time%1
      const [x,y]=r.point(u)
      if(outside(x,y,154,154))continue
      const distance=min(.25,58/max(1,r.length))
      const fade=clamp(8*min(u,1-u))
      let start=[x,y]
      for(let j=1;j<=5;j++){
        const next=r.point(max(0,u-distance*j/5))
        c.globalAlpha=fade*(1-j*.16)
        c.beginPath();c.moveTo(...start);c.lineTo(...next)
        c.lineWidth=(3.9-j*.61)*px;c.strokeStyle='#ffce52';c.stroke()
        start=next
      }
      c.globalAlpha=fade
      c.drawImage(spark,x-13*px,y-13*px,26*px,26*px)
      c.globalAlpha=1
    }
  }
  function markers(t,z,tx,ty,opacity){
    c.globalAlpha=opacity
    c.setTransform(1,0,0,1,0,0)
    for(const dot of dots){
      const x=(tx+z*dot.u)*widthPx,y=(ty+z*dot.v)*heightPx
      const size=dot.size
      if(x<-size||y<-size||x>widthPx+size||y>heightPx+size)continue
      c.drawImage(dot.selected?chosen:ruby,Math.round(x-size/2),Math.round(y-size/2),size,size)
      if(!dot.selected)continue
      const age=clamp(t%2.8/2.21),phase=1-(1-age)**2
      c.globalAlpha=opacity*(1-phase)
      c.lineWidth=density;c.strokeStyle='#ffe8a8'
      c.beginPath();c.arc(x,y,(size/2+5*density)*(.77+1.43*phase),0,TAU);c.stroke()
      c.globalAlpha=opacity
      if(x>=0&&x<=widthPx&&y>=0&&y<=heightPx){
        const left=clamp(x,.23*widthPx,.77*widthPx)-title.width/2
        const top=y<heightPx*.29?y+24*density:y-24*density-title.height
        c.drawImage(title,Math.round(left),Math.round(top))
      }
    }
  }
  // A line of sunlight slips through the seam, then catches the home
  // bearing and runs out along the actual paths in the selected report.
  // Everything shares the ship's frame and its existing 48 px light stamp.
  function dawn(seconds){
    if(seconds<0)return
    const split=clamp(seconds/.8)
    if(split<1){
      const a=sin(split*Math.PI)
      // The glint arcs from the compass to the Philippines as the doors clear.
      const k=hasVisits?clamp((split-.27)/.55):0
      const s=k*k*(3-2*k),cx=480+s*(hx-480),cy=225+s*(hy-225)-65*sin(Math.PI*s)
      c.globalAlpha=a*(1-s)*.75
      c.drawImage(spark,480-116*a,225-361*a,232*a,722*a)
      c.globalAlpha=a
      c.drawImage(spark,cx-106,cy-106,212,212)
      c.drawImage(spark,cx-280*a,cy-12*a,560*a,24*a)
      for(let i=0;i<34;i++){
        const angle=i*2.39996
        const distance=(1-(1-split)**2)*(100+i*9)
        const x=480+distance*cos(angle),y=225+distance*sin(angle)*.66-39*split
        const r=3+3*sin(i*1.1+split*6)+i%4
        c.drawImage(spark,x-r,y-r,r*2,r*2)
      }
      c.globalAlpha=1
    }
    if(!hasVisits||seconds<=.45)return
    const u=clamp((seconds-.45)/1.31),travel=1-(1-u)**3
    const light=sin(Math.PI*(1-(1-u)**4))
    c.globalAlpha=light*.84
    c.drawImage(spark,hx-110,hy-110,220,220)
    c.drawImage(spark,hx-243,hy-14,486,28)
    c.globalAlpha=(1-u)**2
    c.strokeStyle=ivory;c.lineWidth=px
    c.beginPath();c.arc(hx,hy,22*px+travel*196,0,TAU);c.stroke()
    for(let i=0;i<min(arcs.length,10);i++){
      const stage=clamp(u*1.4-.04*i)
      if(stage<=0||stage>=1)continue
      const [x,y]=arcs[i].point(stage*(2-stage))
      c.globalAlpha=sin(stage*Math.PI)
      c.drawImage(spark,x-16*px,y-16*px,32*px,32*px)
    }
    c.globalAlpha=1
  }
  // Flatten the gilded screens once. The gap in the source holds the
  // two cast shadows. Cropping each half costs two blits, no moving DOM
  // layers, SVG re-rasterisation or extra full-screen compositing.
  let plate,sounded=false
  function screens(t,cover){
    if(!plate){
      const p=bitmap(1080,H)
      p.drawImage(cover,0,0,480,H,0,0,480,H)
      p.drawImage(cover,480,0,480,H,600,0,480,H)
      for(const edge of [480,600]){
        const shade=p.createLinearGradient(edge,0,540,0)
        shade.addColorStop(0,'#100700ed')
        shade.addColorStop(.29,'#10070080')
        shade.addColorStop(1,'#10070000')
        p.fillStyle=shade;p.fillRect(min(edge,540),0,60,H)
      }
      plate=p.canvas
    }
    if(t>=0&&!sounded){
      sounded=true
      canvas.dispatchEvent(new Event('atlas-latch',{bubbles:true}))
    }
    const u=clamp(t/1.07)
    // Accelerate from the catch, then let the rails coast into the frame.
    const travel=540*u**3/(u**3+.42*(1-u)**3)
    const scale=widthPx/W
    c.setTransform(scale,0,0,heightPx/H,0,0)
    c.drawImage(plate,0,0,540,H,-travel,0,540,H)
    const edge=480+travel
    // Do not let one leaf's shadow fall over the other leaf.
    const shade=min(60,travel)
    c.drawImage(plate,600-shade,0,480+shade,H,edge-shade,0,480+shade,H)
    // The reflected light runs down the brass to the compass pivot.
    if(t<.35){
      const v=clamp((t+.48)/.48),y=225*(1-(1-v)**2)
      c.globalAlpha=v*(1-clamp(t/.35))
      c.drawImage(spark,480-48,y-48,96,96)
      c.drawImage(spark,480-107,y-5,214,10)
      c.globalAlpha=1
    }
  }
  function draw(time,view,reveal,cover){
    const {z,x,y}=view
    const tx=(1-z)*.5+x,ty=(1-z)*.5+y
    left=-tx*W/z;right=left+W/z
    top=-ty*H/z;bottom=top+H/z
    const a=widthPx*z,b=heightPx*z
    if(lastView!==view){
      lastView=view
      settled=false
    }else if(!settled){
      crop.setTransform(1,0,0,1,0,0)
      crop.clearRect(0,0,widthPx,heightPx)
      const w=ink.canvas.width/z,h=ink.canvas.height/z
      crop.drawImage(ink.canvas,-tx*w,-ty*h,w,h,0,0,widthPx,heightPx)
      settled=true
    }
    waves(time,tx,ty,z)
    c.setTransform(a/W,0,0,b/H,widthPx*tx,heightPx*ty)
    if(!outside(493,426,182,107))vessel(time)
    beacon(time)
    if(reveal<1.76)dawn(reveal)
    if(reveal>=.64){
      markers(time,z,tx,ty,clamp((reveal-.64)/.4))
      c.globalAlpha=1
    }
    if(reveal<1.07&&cover)screens(reveal,cover)
    else plate=null
  }
  return {engrave,draw}
}
export async function mount(dialog,sheet,home,tile){
  const chart=sheet.parentElement,canvas=sheet.querySelector('canvas'),land=sheet.querySelector('img')
  await Promise.all([tile.decode(),land.decode()])
  let groups,active,id,last,elapsed=0,playing=false,seen=true,model,width=0
  let view,target,transition,dirty,opening,cover
  // Several keyboard or tap actions can arrive before one paint.
  // Only the last requested view needs a new set of line weights.
  function paint(){
    if(dirty){
      model.engrave(width,groups,active,target.z)
      dirty=false
    }
    // Time zero is the latch releasing, 660 ms after opening the dialog.
    const reveal=opening==null?Infinity:(performance.now()-opening-660)/1000
    if(opening!=null&&reveal>=1.76)opening=null
    model.draw(elapsed,view,reveal,cover)
  }
  function finish(){
    transition=null
    view=target
  }
  function tick(now){
    id=requestAnimationFrame(tick)
    // Limit redundant renders on high refresh monitors. Account for time
    // rather than frames, discarding pauses from hidden browser tabs.
    if(now-last<10)return
    elapsed+=min(.08,(now-last)/1000)
    last=now
    if(transition){
      const progress=(now-transition.start)/590
      if(progress>=1)finish()
      else view=viewAt(transition.from,target,progress)
    }
    paint()
  }
  function redraw(){
    if(!groups||!dialog.open)return
    width=chart.clientWidth
    if(!width)return
    dirty=true
    paint()
    sheet.classList.add('at-ready')
  }
  function sync(){
    const run=dialog.open&&seen&&!document.hidden&&!document.documentElement.classList.contains('still')
    if(!run&&opening!=null){
      opening=null
      if(dialog.open&&model&&width)dirty=true
    }
    if(playing===run)return
    playing=run
    cancelAnimationFrame(id)
    if(run){last=performance.now();id=requestAnimationFrame(tick)}
    else if((transition||dirty)&&model&&dialog.open){finish();paint()}
  }
  // Firefox can report a zero intersection for a visible modal opened
  // far down a page. Only the dialog scrolls, so check its own clip on
  // scroll and resize. The animation loop never needs a layout read.
  function visibility(){
    const frame=dialog.getBoundingClientRect(),map=chart.getBoundingClientRect()
    seen=map.bottom>frame.top&&map.top<frame.bottom&&map.width>0
    sync()
  }
  const changed=new MutationObserver(sync)
  function measure(){
    if(width!==chart.clientWidth)redraw()
    visibility()
  }
  const resize=window.ResizeObserver?new ResizeObserver(measure):null
  function show(regions,code,camera,openedAt,image){
    if(!groups){
      cover=image?.complete&&image.naturalWidth?image:null
      opening=cover?openedAt:null
      model=chartModel(canvas,land,tile,home)
      if(!model)return
      document.addEventListener('visibilitychange',sync)
      window.addEventListener('resize',measure)
      changed.observe(document.documentElement,{attributes:true,attributeFilter:['class']})
      dialog.addEventListener('scroll',visibility,{passive:true})
      resize?.observe(chart);resize?.observe(dialog)
    }
    groups=regions;active=code;target=camera
    finish()
    redraw()
    visibility()
  }
  function stop(){
    document.removeEventListener('visibilitychange',sync)
    window.removeEventListener('resize',measure)
    changed.disconnect()
    dialog.removeEventListener('scroll',visibility)
    resize?.disconnect()
    cancelAnimationFrame(id)
    playing=false;seen=true;groups=model=null;width=0;transition=null;cover=opening=null
    sheet.classList.remove('at-ready')
    canvas.width=canvas.height=1
  }
  function uncover(){
    opening=null
  }
  function focus(code,camera,animate){
    uncover()
    if(!model||!width)return
    if(active!==code||target.z!==camera.z)dirty=true
    active=code;target=camera
    if(playing&&animate)transition={start:performance.now(),from:view}
    else finish()
    if(!playing)paint()
  }
  return {show,stop,focus,uncover,current:()=>model&&view}
}
