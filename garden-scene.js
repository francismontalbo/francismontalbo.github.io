;(()=>{
// Fixed-step model shared by the visible fountain and its timing tests.
// Units are the wide garden's pixels. The fall follows the projection in
// render-mill.cjs. Only a stream striking a passing blade can turn the shaft.
function createMill(){
  const {min,max,cos,sin,sqrt,PI,atan2,floor,exp}=Math
  const dt=1/240,blade=PI/6
  const m={phase:'filling',water:.38,tilt:0,spin:0,wheel:0,impact:0,
    catchAngle:2*PI/3,catchOffset:.93,knock:0,time:0,spill:0,
    axleX:-83,axleY:58,pivotX:139,pivotY:-3,
    hitX:-12,hitY:58,sounds:[],jet:[],step}
  let residue=0,velocity=0,next=m.catchOffset
  function mouth(){
    const a=-.215+.59*m.tilt
    m.angle=a
    m.x=m.pivotX-117*cos(a)
    m.y=m.pivotY+.554*117*sin(a)
    // Project the bore's lowest point, the actual lip of the slant cut.
    m.lipX=m.x-24*(1.18*cos(a)-sin(a))
    m.lipY=m.y+.554*24*(cos(a)+1.18*sin(a))
  }
  mouth()
  function balance(feed){
    if(m.phase==='filling'){
      m.water=min(1,m.water+.158*feed*dt)
      if(m.water===1)m.phase='tipping'
    }
    const dumping=m.phase==='tipping'||m.phase==='draining'
    const torque=dumping?8+10*m.water:-14
    velocity+=(torque-3.5*velocity)*dt
    m.tilt+=velocity*dt
    if(m.tilt>=1){
      m.tilt=1
      velocity*=-.068
      m.phase='draining'
    }else if(m.tilt<=0){
      m.tilt=0
      velocity=velocity<-.4?-.095*velocity:0
      if(m.phase==='returning'){
        m.phase='filling'
        m.sounds.push('bamboo')
      }
    }
    mouth()
    const open=dumping?max(0,min(1,(m.tilt-.39)*1.95)):0
    const wasDry=!m.spill
    m.spill=open*sqrt(m.water)
    if(m.spill){
      if(wasDry)m.sounds.push('fountain')
      m.water=max(0,m.water-dt*m.spill*2.24)
      if(m.water<.038)m.phase='returning'
      // Mass parcels leave at the moving lip. A detached tail keeps falling
      // after the counterweight has begun returning the empty tube.
      const vx=-164-45*m.spill
      m.jet.unshift({x:m.lipX,y:m.lipY,vx,vy:44+68*m.spill+max(0,velocity)*24,
        mass:m.spill,born:m.time})
    }
  }
  function run(){
    m.impact*=exp(-dt*26)
    if(m.impact<.004)m.impact=0
    let alive=0
    for(const p of m.jet){
      p.x+=p.vx*dt
      p.vy+=2570*dt
      p.y+=p.vy*dt
      // Inverse orthographic projection into the plane of the wheel.
      const u=(p.x-m.axleX)/.934,v=(p.y-m.axleY-.298*u)/.554
      const angle=atan2(v,u),r2=u*u+v*v
      const position=(angle-m.wheel+.045)/blade
      const crossed=p.last!==undefined&&floor(position)>floor(p.last)
      p.last=position
      if(r2<99*99&&r2>68*68&&(crossed||Math.abs(position-Math.round(position))<.07)){
        const tangent=(p.vy-.298*p.vx/.934)/.554*cos(angle)-p.vx/.934*sin(angle)
        const leverage=sqrt(r2)/86
        const impulse=max(0,tangent-m.spin*sqrt(r2))*leverage*p.mass
        m.spin+=dt*impulse*.024
        m.impact=min(1,m.impact+.21*p.mass)
        m.hitX=p.x
        m.hitY=p.y
      }else if(v<100&&m.time-p.born<.31){
        m.jet[alive++]=p
      }
    }
    m.jet.length=alive
    m.spin=max(0,m.spin-dt*(.81*m.spin+.072))
    m.wheel+=m.spin*dt
    m.knock=max(0,m.knock-dt*8)
    if(m.wheel>=next){
      next+=m.catchAngle
      m.spin*=.964
      m.knock=1
      m.sounds.push('wheel')
    }
  }
  function step(elapsed,feed){
    m.sounds.length=0
    residue+=elapsed
    while(residue+1e-10>=dt){
      residue-=dt
      m.time+=dt
      balance(feed)
      run()
    }
  }
  return m
}

// Geometry is in the two original photographs' coordinates. A fixed pipe
// feeds the balance tube. Its spill drives the wooden wheel in the pool.
function createBasin(canvas,photo,action,sfx,quiet){
  const output=canvas.getContext('2d')
  const webkit=!!window.CSS?.supports('-webkit-nbsp-mode','space')
  // Keep a private frame at large zoom levels so a change to the water
  // surface needn't invalidate the entire photo beneath the fountain.
  const buffer=document.createElement('canvas')
  buffer.width=buffer.height=1
  let ctx=output,forcePaint=true,axle,tilt,knock,previous=null
  const {PI,sin,cos,min,max,abs,exp,sqrt}=Math,turn=2*PI
  const clamp=(v,a=0,b=1)=>max(a,min(b,v))
  const wide={w:1921,h:819,x:1578,y:426,rx:153,ry:128,lipX:1649,lipY:379}
  const square={w:1254,h:1254,x:966,y:334,rx:127,ry:112,lipX:1033,lipY:297}
  let g,scale,inView=true,live=false,frame=0,last=0,time=0,contact=null,nextTouch=0
  let boost=0,nextWave=0,finishAt=0,manual=false,pendingPour=false
  const waves=[],m=createMill()
  canvas.dataset.phase=m.phase
  const atlas=new Image()
  atlas.decoding='async'
  atlas.onload=()=>{paint();wake()}
  atlas.src=new URL('art/mill.webp',document.currentScript.src).href

  // Cache the two expensive, unchanging paint sources at native detail.
  // Keep a small CPU-backed copy of the pool for the textured ripple
  // strokes. Reading the main garden or atlas every frame would be expensive.
  const pool=document.createElement('canvas')
  const stamp=document.createElement('canvas'),footings=document.createElement('canvas')
  let reflection
  function prepare(){
    pool.width=pool.height=320
    const water=pool.getContext('2d',{willReadFrequently:true})
    const x=photo.naturalWidth/g.w,y=photo.naturalHeight/g.h
    water.drawImage(photo,(g.x-160*scale)*x,(g.y-167*scale)*y,320*scale*x,320*scale*y,0,0,320,320)
    reflection=ctx.createPattern(pool,'no-repeat')
    // Fixed supports share a single contact-shadow layer on both crops.
    if(stamp.width===192)return
    stamp.width=stamp.height=192
    const pad=stamp.getContext('2d',{willReadFrequently:true})
    const col=pad.createRadialGradient(96,96,11.52,96,96,96)
    col.addColorStop(0,'#0e0a03')
    col.addColorStop(.48,'rgba(17,12,3,.61)')
    col.addColorStop(1,'rgba(10,8,1,0)')
    pad.fillStyle=col
    pad.fillRect(0,0,192,192)
    footings.width=368;footings.height=172
    const f=footings.getContext('2d',{willReadFrequently:true})
    f.translate(200,-24)
    shadow(f,-72,103,123,71,.8,.22)
    shadow(f,-131,150,54,22,.81,-.26)
    shadow(f,-134,141,24,11,.96,-.06)
    shadow(f,-63,169,43,18,.8,.25)
    shadow(f,-67,161,21,10,.95,.06)
    shadow(f,132,104,34,17,.8)
  }
  function resize(compact){
    if(!ctx||!photo.clientWidth)return
    const layout=compact?square:wide
    const changed=g!==layout
    g=layout
    scale=g.rx/153
    // On WebKit use the atlas at 1:1. Enlarging its 224px wheel and
    // 288px tube, only to resample them again at camera scale, blurs
    // the grain and forces a synchronous filter pass on each pour.
    const x=g.x-216*scale,y=g.y-138*scale,w=526*scale,h=339*scale
    const density=min(webkit?1:1.25,photo.clientWidth*scale/g.w*min(2.5,window.devicePixelRatio||1))
    const width=max(1,Math.round(w/scale*density)),height=max(1,Math.round(h/scale*density))
    if(!changed&&canvas.width===width&&canvas.height===height)return
    if(changed){
      Object.assign(canvas.style,{left:x/g.w*100+'%',top:y/g.h*100+'%',width:w/g.w*100+'%',height:h/g.h*100+'%'})
      reflection=null
    }
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    // A direct paint is cheaper than a second surface in the pocket view.
    if(width>=390&&webkit){
      if(buffer.width!==width)buffer.width=width
      if(buffer.height!==height)buffer.height=height
      ctx=buffer.getContext('2d')||output
    }else{
      buffer.width=buffer.height=1
      ctx=output
    }
    forcePaint=true
    const sx=width/526,sy=height/339
    ctx.setTransform(sx,0,0,sy,216*sx,138*sy)
    ctx.lineCap=ctx.lineJoin='round'
    paint()
    if(!quiet())wake()
  }
  function path(points){
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  }
  function edge(points,col,width=1){
    ctx.strokeStyle=col;ctx.lineWidth=width;path(points);ctx.stroke()
  }
  function disk(x,y,rx,ry,col){
    ctx.beginPath()
    ctx.ellipse(x,y,rx,ry,0,0,turn)
    ctx.fillStyle=col
    ctx.fill()
  }
  function shade(x1,y1,x2,y2,colors){
    const ink=ctx.createLinearGradient(x1,y1,x2,y2)
    colors.forEach((c,i)=>ink.addColorStop(i/(colors.length-1),c))
    return ink
  }
  function ring(x,y,strength){
    if(waves.length===9)waves.shift()
    waves.push({x,y,strength,t:time})
  }
  // Union of the nontransparent bounds of all 48 wheel and 32 bamboo
  // poses in mill.webp, padded by two texels for bilinear sampling.
  // Keep the original pivots in both the reflection and the dry pass.
  function wheel(n,x,y){
    ctx.drawImage(atlas,n%8*224+4,Math.floor(n/8)*224+5,216,201,x-108,y-91,216,201)
  }
  function tube(q,x,y){
    ctx.drawImage(atlas,q%8*288+7,1344+Math.floor(q/8)*200+28,270,160,x-153,y-50,270,160)
  }
  function advanceWaves(){
    if(time>=nextWave&&(m.spin>.18||m.impact>.01)){
      ring(m.hitX,m.hitY+21,.19+.54*m.impact)
      nextWave=time+.72-.45*m.impact
    }
    while(waves.length&&time-waves[0].t>1.6)waves.shift()
  }
  function surface(n,q){
    ctx.save()
    const k=g.ry/g.rx
    ctx.beginPath()
    // The fixed supply pipe overhangs the water. Trace the lip on each
    // crop so a passing wave can never paint over the cut bamboo or
    // pick up its bright reflection from the vertically offset texture.
    ctx.ellipse(0,0,153,153*k,0,-.26,turn-.69)
    if(g===square){
      ctx.bezierCurveTo(99,-78,67,-51,73,-41)
      ctx.quadraticCurveTo(74,-30,86,-30)
    }else{
      ctx.bezierCurveTo(95,-84,60,-52,64,-43)
      ctx.quadraticCurveTo(65,-33,75,-33)
    }
    ctx.closePath()
    ctx.clip()
    // The photograph already contains an upside-down maple in the pool.
    // Refract only its narrow bands, behind the working parts. A passing
    // blade increases the displacement, then the reflection settles.
    if(!quiet()){
      const breeze=1.8*sin(time*1.32)+.83*sin(time*3.18)
      const chop=min(1,.15*m.spin+.7*m.impact+.36*boost)
      ctx.globalAlpha=.75
      for(let j=0;j<8;j++){
        const y=59+j*9
        const dx=breeze+(.58+chop*2.8)*sin(3.2*time+j*.97)
        const dy=.78*sin(j*.6+time*2.59)+chop*sin(time*6+j*.65)
        ctx.drawImage(pool,38+dx,y+dy,148,9,-122,y-160,148,9)
      }
      // Sun flecks stay inside the lip, including on the night camera.
      for(let j=0;j<5;j++){
        const a=j*4.72+time*(1.45+.08*j)
        const x=37+j*16+4*breeze,y=22+16*sin(4.3*j)+3*cos(a)
        ctx.globalAlpha=(.19+.14*chop)*(.5+.5*sin(a))**3
        disk(x,y,3.4+2*cos(a),.87,'#fff2b7')
      }
      ctx.globalAlpha=1
    }
    // A narrow band of reflected wood sits behind the actual paddles.
    // Clip all reflected light and the ripples to the inner stone lip.
    ctx.save()
    ctx.translate(m.axleX+13,111)
    ctx.transform(1,0,.13,-.38,0,0)
    ctx.globalAlpha=.21
    wheel(n,0,0)
    ctx.restore()
    ctx.save()
    ctx.translate(m.pivotX-1,79+1.3*sin(3*time))
    ctx.transform(1,-.038,-.09,-.43,0,0)
    ctx.globalAlpha=.115
    tube(q,0,0)
    ctx.restore()
    // All ripples share the same pool pattern origin, including highlights.
    ctx.translate(-160,-160)
    for(let i=waves.length-1;i>=0;i--){
      const wave=waves[i],age=time-wave.t
      const x=wave.x+160,y=wave.y+160
      const r=8+age*111,light=wave.strength*(1-age/1.6)
      ctx.beginPath()
      ctx.ellipse(x,y,r-2.5,(r-2.5)*k,0,0,turn)
      ctx.globalAlpha=light
      ctx.lineWidth=4.5
      ctx.strokeStyle=reflection
      ctx.stroke()
      ctx.globalAlpha=light*.51
      ctx.strokeStyle='#ffedbd'
      ctx.lineWidth=1.5
      ctx.beginPath()
      ctx.ellipse(x,y,r,r*k,0,.1,2.3)
      ctx.stroke()
      ctx.strokeStyle='#c0e1dc'
      ctx.beginPath()
      ctx.ellipse(x,y,r-3,(r-3)*k,0,3.12,5.2)
      ctx.stroke()
    }
    ctx.restore()
  }

  function foam(x,y,size){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size,size)
    disk(0,0,15,9,'#bbe4d338')
    ctx.lineWidth=1.6
    for(let i=0;i<16;i++){
      const a=i*2.4+time,d=11+2*sin(i*37+time*20)
      ctx.globalAlpha=.45+.27*sin(time*13+4*i)
      ctx.strokeStyle=i%3?'#ebf8e9':'#193930'
      ctx.beginPath()
      ctx.arc(d*cos(a),d*sin(a)*.62,i%3+1.3,a,a+3.2)
      ctx.stroke()
    }
    for(let i=0;i<15;i++){
      const t=(time*(1.71+i%5*.22)+i*.618)%1
      const a=i*2.4,d=8+t*(15+i%6*4)
      const lift=4*t*(1-t)*(7+i%11)
      ctx.globalAlpha=.91*(1-t*t)
      disk(cos(a)*d,sin(a)*d*.52-lift,1.7,2.1,'#e8fffb')
    }
    ctx.restore()
  }
  // Seven strands share the same falling centreline and edge vector.
  // Evaluate them once per sample. The short glints still sample their
  // own moving endpoints, so they slide smoothly between full segments.
  const segments=21,stream=new Float64Array((segments+1)*4)
  const strands=[
    [0,1.12,'#abc3b959'],[-.59,.69,'#abbaaf7d'],[.64,.62,'#466056b0'],
    [-.78,.3,'#f5f1df96'],[.75,.18,'#e0edcfa6'],[.24,.39,'#081e1ac9'],[-.33,.17,'#e3e8ce8c']
  ]
  function jet(x,y,endX,endY,radius){
    const fall=endY-y,reach=endX-x,phase=time*19
    function sample(t,j){
      const edge=radius*(1-.48*t)*(1+.1*sin(17*t-phase))
      const noise=(sin(29*t-phase)+.6*sin(53*t-phase*1.81))*t
      stream[j]=x+reach*t+noise
      stream[j+1]=y+fall*(.21*t+.79*t*t)+noise
      stream[j+2]=edge*t
      stream[j+3]=edge*(1-t*.5)
    }
    function ribbon(side,width,color,n){
      ctx.strokeStyle=color
      ctx.lineWidth=radius*width
      ctx.beginPath()
      for(let j=0;j<=4*n;j+=4){
        ctx.lineTo(stream[j]+side*stream[j+2],stream[j+1]+side*stream[j+3])
      }
      ctx.stroke()
    }
    for(let i=0;i<=segments;i++)sample(i/segments,i*4)
    for(const [side,width,color] of strands)ribbon(side,width,color,segments)
    for(let i=0;i<14;i++){
      const t=(time*1.91+i*.618)%1
      const span=min(1,t+.02+.036*(i%4))-t,n=Math.ceil(span*segments)
      for(let j=0;j<=n;j++)sample(t+span*j/n,j*4)
      ribbon(sin(i*2.4+time)*.85,.11+i%3*.06,i%3?'#f3ffffce':'#09130acc',n)
    }
  }
  function shadow(ctx,x,y,w,h,strength,angle=0){
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.globalAlpha=strength
    ctx.drawImage(stamp,-w,-h,w*2,h*2)
    ctx.restore()
  }
  function machinery(n,q){
    // The sun grazes the rim from above left. Seat both trestles against
    // that rim and cast their shadow over the moving reflection.
    ctx.drawImage(footings,-200,24)
    shadow(ctx,157,43,146,38,.68,-.554*m.angle)
    wheel(n,m.axleX,m.axleY)
    // Three pins on the near ring meet the pawl. Its short recoil and
    // the wooden click both originate in the same simulated collision.
    const x=m.axleX-.358*32,y=m.axleY+.778*32
    for(let j=0;j<3;j++){
      const a=m.wheel+j*m.catchAngle
      const px=x+.934*71*cos(a),py=y+71*(.298*cos(a)+.554*sin(a))
      disk(px,py,3.7,3.35,'#271e11')
      disk(px-.5,py-.5,2.7,2.36,'#967340')
      disk(px-1,py-1,1.6,1.4,'#edd392')
    }
    const tipX=x+.934*71*cos(m.catchOffset),tipY=y+71*(.298*cos(m.catchOffset)+.554*sin(m.catchOffset))
    const snap=m.knock*m.knock*12
    edge([x+17,y+67,tipX+snap+3,tipY+6],'#1e160d',8)
    edge([x+16,y+65,tipX+snap+2,tipY+4],'#795636',5)
    edge([x+16,y+63,tipX+snap+2,tipY+2],'#c2a375',1)
    disk(x+17,y+66,3.4,3.2,'#2d2518')
    disk(x+16,y+65,2.3,1.8,'#bfa66c')
    tube(q,m.pivotX,m.pivotY)
    // Project liquid through the sloping inner bore of the tube. Its
    // height rises as the chamber fills. A wet line remains after it tips.
    const a=-.215+.59*q/31
    const dx=1.18*cos(a)-sin(a),dy=.554*(cos(a)+1.18*sin(a))
    const cx=m.pivotX-117*cos(a),cy=m.pivotY+.554*117*sin(a)
    const rx=20*dx,ry=20*Math.hypot(.833,dy)
    ctx.save()
    ctx.save()
    ctx.beginPath()
    ctx.transform(rx,-20*dy,0,16.66,cx,cy)
    ctx.arc(0,0,1,0,turn)
    ctx.restore()
    ctx.clip()
    const level=cy+ry*(.87-1.65*m.water)+.42*sin(11*time)
    ctx.fillStyle=shade(0,level,0,level+ry*1.85,['#acb9a2','#677259','#232e1e','#172113'])
    ctx.fillRect(cx-36,level,72,52)
    ctx.globalAlpha=.25
    ctx.drawImage(pool,95,77,67/scale,55/scale,cx-36,level,72,52)
    ctx.globalAlpha=.8
    edge([cx-32,level+1,cx-11,level,cx+1,level+.5,cx+15,level,cx+29,level+1],'#eeebcb',1.6)
    edge([cx-8,level+4,cx+13,level+4+.8*cos(time*14)],'#eeeee45e',1.3)
    ctx.restore()
  }
  const widths=[]
  const layers=[[-.7,2.5,'#eaf1e7a3'],[-.32,3.9,'#9baea563'],[.21,4.2,'#243c3c86'],[.7,2.1,'#e6e9d7ad']]
  function discharge(){
    // Render the actual flight samples. The tail falls free when the
    // chamber empties. Do not stretch a jet back to the returning tube.
    const path=m.jet
    if(path.length){
      for(let i=0;i<path.length;i++){
        const p=path[i]
        widths[i]=(2.5+6*p.mass)*(1+sin(143*p.born)*.09)
      }
      for(const [offset,radius,color] of layers){
        ctx.beginPath()
        let last
        for(let i=0;i<path.length;i++){
          const p=path[i],width=widths[i]
          const xx=p.x+offset*width,yy=p.y+.78*offset*width
          if(!last||last.born-p.born>.012)ctx.moveTo(xx,yy)
          else ctx.lineTo(xx,yy)
          last=p
        }
        ctx.strokeStyle=color
        ctx.lineWidth=radius
        ctx.stroke()
      }
      for(let j=0;j<path.length;j+=2){
        const p=path[j],drift=sin(417*p.born)
        disk(p.x+drift*p.mass*6,p.y,1+abs(drift),1.7,drift>0?'#fbfbf6b7':'#b9cbca7d')
      }
    }
    if(m.impact>.05)foam(m.hitX,m.hitY,.82*sqrt(m.impact))
    if(m.spin>.15){
      const amount=min(1,m.spin*.56)
      for(let i=0;i<11;i++){
        const t=(time*1.93+i*.614)%1
        disk(-29-5*i+3*t,111+42*t*t,1.3*amount,2.5*amount,'#c8e3db91')
      }
    }
  }
  // Bound both passes on zoomed WebKit. Clear and clip the private frame
  // on integer pixel edges, then copy exactly that area to the live canvas.
  // Include the previous extents to erase the last splash or fading ripple.
  const dirty={x:0,y:0,w:0,h:0}
  function beginFrame(){
    if(ctx===output&&!tint){
      ctx.clearRect(-218,-140,530,345)
      return
    }
    const sx=canvas.width/526,sy=canvas.height/339
    const k=g.ry/g.rx
    // Feed jet, chamber surface and the bobbing reflected bamboo.
    let l=-122,t=-102,r=154,b=116
    if(m.tilt!==tilt)r=306
    if(m.wheel!==axle||m.knock!==knock||m.impact||m.jet.length){
      l=-194;b=170
    }
    for(const wave of waves){
      const radius=11+111*(time-wave.t)
      l=min(l,max(-154,wave.x-radius))
      t=min(t,max(-154*k,wave.y-radius*k))
      b=max(b,min(154*k,wave.y+radius*k))
    }
    const rect={l,t,r,b}
    if(previous){
      l=min(l,previous.l);t=min(t,previous.t)
      r=max(r,previous.r);b=max(b,previous.b)
    }
    axle=m.wheel;knock=m.knock;tilt=m.tilt;previous=rect
    const x=forcePaint?0:max(0,Math.floor((216+l)*sx)-2)
    const y=forcePaint?0:max(0,Math.floor((138+t)*sy)-2)
    const w=(forcePaint?canvas.width:min(canvas.width,Math.ceil((216+r)*sx)+2))-x
    const h=(forcePaint?canvas.height:min(canvas.height,Math.ceil((138+b)*sy)+2))-y
    dirty.x=x;dirty.y=y;dirty.w=w;dirty.h=h
    ctx.save()
    ctx.setTransform(1,0,0,1,0,0)
    ctx.beginPath()
    ctx.rect(x,y,w,h)
    ctx.clip()
    ctx.lineCap=ctx.lineJoin='round'
    ctx.clearRect(x,y,w,h)
    ctx.setTransform(sx,0,0,sy,216*sx,138*sy)
  }
  function present(){
    ctx.restore()
    const {x,y,w,h}=dirty
    output.clearRect(x,y,w,h)
    output.drawImage(buffer,x,y,w,h,x,y,w,h)
  }
  let eclipsed=false,tint=null
  function illuminate(wash){
    if(tint===wash)return
    tint=wash
    forcePaint=true
    paint()
  }
  function paint(){
    if(eclipsed)return
    // Prime the still basin under the lid on approach. Decode the reflection
    // before the stop click so the mechanism is there as the lid clears it.
    if(!g||(!live&&!forcePaint)||!inView||document.hidden||!photo.naturalWidth||!atlas.naturalWidth)return
    if(!reflection)prepare()
    advanceWaves()
    // The opaque night camera already isolates the live water. Paint
    // straight into its source, retaining the same dirty rectangle.
    const day=ctx
    if(tint)ctx=output
    beginFrame()
    const lipX=(g.lipX-g.x)/scale,lipY=(g.lipY-g.y)/scale
    const n=Math.round(m.wheel*144/PI)%48,q=Math.round(31*m.tilt)
    surface(n,q)
    machinery(n,q)
    const y=m.y+4-8*m.water
    jet(lipX,lipY,m.x+5,y,3.6+boost*4.1)
    foam(m.x+5,y,.25+boost*.18)
    discharge()
    if(tint){
      ctx.setTransform(1,0,0,1,0,0)
      ctx.globalCompositeOperation='source-atop'
      ctx.drawImage(tint,0,0)
      ctx.restore()
      ctx=day
    }else if(ctx!==output)present()
    forcePaint=false
  }
  function integrate(dt){
    const rate=contact?contact.rate:manual?1:0
    boost+=(rate-boost)*(1-exp(-dt*10))
    m.step(dt,1+boost*10)
    time=m.time
    if(canvas.dataset.phase!==m.phase)canvas.dataset.phase=m.phase
    for(const cue of m.sounds){
      if(cue==='bamboo'){
        manual=pendingPour
        pendingPour=false
        finishAt=time+1.65
        ring(-26,68,.68)
      }
      if(cue==='wheel')ring(-68,91,.34)
      sfx(cue)
    }
  }
  function wake(){
    if(live&&g&&atlas.naturalWidth&&!frame&&!document.hidden&&(!quiet()||manual||contact||time<finishAt))frame=requestAnimationFrame(tick)
  }
  function tick(now){
    frame=0
    if(!live||document.hidden)return
    // Follow the display during filling, too. This keeps the stream and
    // waterline at native cadence on 60 Hz displays.
    if(last&&now-last<8){wake();return}
    const dt=last?min(.06,(now-last)/1000):1/60
    last=now
    integrate(dt)
    paint()
    wake()
  }
  // A cropped view can hide the whole basin during raking. Its clock
  // and clinks continue while the garden is open, with no hidden paints.
  if(window.IntersectionObserver){
    new IntersectionObserver(entries=>{
      inView=entries[entries.length-1].isIntersecting
      if(inView&&!frame)paint()
    }).observe(canvas)
  }
  function visible(on){
    live=on
    if(!on){
      cancelAnimationFrame(frame)
      frame=last=0
      contact=null
    }else if(quiet()&&!manual&&!contact){
      cancelAnimationFrame(frame);frame=last=0
      paint()
    }else wake()
  }
  function pour(){
    if(!g)return
    // Once tipping starts the tube cannot refill until the counterweight
    // returns. Remember one more requested pour through that contact.
    if(m.phase!=='filling')pendingPour=true
    manual=true
    ring(13,54,.65)
    wake()
  }
  function touch(event){
    const box=photo.getBoundingClientRect()
    const x=(event.clientX-box.left)*g.w/box.width,y=(event.clientY-box.top)*g.h/box.height
    if(((x-g.x)/g.rx)**2+((y-g.y)/g.ry)**2<1){
      ring((x-g.x)/scale,(y-g.y)/scale,1)
      nextTouch=time+.12
    }
  }
  action.addEventListener('pointerdown',event=>{
    if(!g||contact||event.button!==0||event.isPrimary===false)return
    contact={id:event.pointerId,y:event.clientY,rate:1}
    action.setPointerCapture(event.pointerId)
    touch(event)
    pour()
  })
  action.addEventListener('pointermove',event=>{
    if(contact?.id!==event.pointerId)return
    contact.rate=clamp(1+(event.clientY-contact.y)/38,.08,1.55)
    if(time>=nextTouch)touch(event)
  })
  const release=event=>{
    if(contact?.id!==event.pointerId)return
    contact=null
    wake()
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])action.addEventListener(name,release)
  action.addEventListener('click',event=>{if(!event.detail||!window.PointerEvent)pour()})
  // The escapement temporarily covers the bed. Keep the water, impacts
  // and clinks running, then draw the current pose before the sky fades.
  function eclipse(on){
    if(on===eclipsed)return
    eclipsed=on
    if(!on){forcePaint=true;paint()}
  }
  return {resize,visible,pour,eclipse,illuminate}
}

// Each crest paints into a small local surface. Once the last grain has
// fallen, the canvas stays unchanged until the next discovery.
function createCrests(){
  const atlas=new Image()
  const parts=coins.map((coin,i)=>{
    const surface=coin.querySelector('canvas')
    const ink=surface.getContext('2d',{willReadFrequently:true})
    // Each die covers 160% of its hit area. Match the visible pixel grid,
    // with extra room for the bank and the moving glint at either edge.
    let side=320
    surface.width=surface.height=side
    // Stable grain positions, independent of frame rate, including on rotation.
    let seed=413+i*29
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const sand=['#ebcca0','#b38b5e','#e7c599','#a68150','#f8e7c7','#ffeed7','#fff2da']
    const grains=Array.from({length:136},()=>{
      const x=random()*98-49
      return {x,y:random()*2-1,drift:random(),r:.5+random()*1.85,color:sand[floor(random()*sand.length)]}
    })
    const edge=Array.from({length:121},(_,j)=>sin(j*.31+i)*1.65+sin(j*.74)*.72+random()*1.65-1)
    const rim=ink.createRadialGradient(1,3,42,1,3,56)
    rim.addColorStop(0,'#281505e6')
    rim.addColorStop(.49,'#4823088c')
    rim.addColorStop(1,'#88532000')
    const step=(a,b,t)=>{
      const k=clamp((t-a)/(b-a),0,1)
      return k*k*(3-2*k)
    }
    const scatterLight=ink.createRadialGradient(0,0,40,0,0,76)
    scatterLight.addColorStop(0,'#ffd36b6b')
    scatterLight.addColorStop(.36,'#ffea9c54')
    scatterLight.addColorStop(1,'#ffe39900')
    let since=0,bias=0,request=0,progress=0,direction=0,from=0
    function draw(now){
      request=0
      const dt=Math.max(0,now-since)
      if(direction)progress=quiet()?(direction>0?1:0):clamp(from+direction*dt/(direction>0?1410:740),0,1)
      const t=progress
      if(!atlas.naturalWidth||!atlas.complete)return
      if(!coin.classList.contains('engraved'))coin.classList.add('engraved')
      ink.setTransform(side/160,0,0,side/160,side/2,side/2)
      ink.clearRect(-80,-80,160,160)
      const pass=step(0,.69,t),front=-41+pass*110
      const slope=.34-bias*sin(pass*PI)*.59
      const bank=x=>front-.008*x*x*(1-pass)+slope*x+edge[60+x]
      if(direction>0&&t>.23&&t<1){
        // Warm light from the polished face spills onto the surrounding ridges.
        const phase=(t-.23)/.77
        ink.globalAlpha=sin(PI*phase)
        ink.fillStyle=scatterLight
        ink.fillRect(-79,-79,158,158)
        ink.globalAlpha=1
      }
      ink.save()
      if(pass<1){
        ink.beginPath()
        ink.moveTo(-60,-62)
        ink.lineTo(60,-62)
        for(let j=60;j>=-60;j--)ink.lineTo(j,bank(j))
        ink.closePath()
        ink.clip()
      }
      // A slight lift as the last packed grains clear the upper rim.
      const lift=sin(PI*step(.14,.86,t))
      ink.fillStyle=rim
      ink.fillRect(-58,-58,116,118)
      ink.translate(0,-3.2*lift)
      ink.rotate((.032*bias-.048)*lift)
      ink.drawImage(atlas,240*i,0,240,240,-50,-50,100,100)
      // A moving strip of reflected sky crosses only the exposed metal.
      if(direction>0&&t>.4&&t<.96){
        const p=step(.4,.96,t),x=-89+p*178
        ink.globalCompositeOperation='source-atop'
        ink.beginPath()
        ink.arc(0,-1,47,0,PI*2)
        ink.clip()
        const shine=ink.createLinearGradient(x-27,10,x+27,-10)
        for(const [offset,color] of [[0,'#ffea9d00'],[.35,'#ffeabb25'],[.51,'#fffbe488'],[.61,'#fff5d534'],[1,'#fff9c700']])shine.addColorStop(offset,color)
        ink.fillStyle=shine
        ink.fillRect(-50,-50,100,100)
      }
      ink.restore()
      if(t<.93){
        // A narrow bank follows the displaced edge. Individual grains roll
        // out to the rim, cast a contact shadow, then sink into the bed.
        for(const g of grains){
          const lip=sqrt(2500-g.x*g.x)
          const contact=bank(Math.round(g.x))
          const passed=clamp((contact-lip+8)/30,0,1)
          const offset=g.y*(3+7*pass)
          const y=min(contact+offset,lip+passed*(3+g.drift*12)+offset*.47)
          if(y<-lip-2)continue
          const x=g.x*(1+passed*.15)+bias*pass*g.drift*5
          const lift=sin(PI*passed)*g.drift*6
          ink.globalAlpha=(1-step(.64,.93,t))*clamp((y+lip+2)/6,0,1)
          ink.fillStyle='#5a371a88'
          ink.fillRect(x+.48,y+.92,g.r*1.12,g.r)
          ink.fillStyle=g.color
          ink.fillRect(x,y-lift,g.r,g.r*.86)
        }
        ink.globalAlpha=1
      }
      if(direction>0&&t>.62&&t<1){
        const k=sin(PI*(t-.62)/.38)
        const x=19+19*(t-.62)/.38,y=-sqrt(44*44-x*x)
        const light=ink.createRadialGradient(x,y,0,x,y,23*k+.2)
        light.addColorStop(0,'#fffef2')
        light.addColorStop(.13,'#fff6cced')
        light.addColorStop(.4,'#ffd27366')
        light.addColorStop(1,'#ffce7200')
        ink.globalAlpha=k
        ink.fillStyle=light
        ink.fillRect(x-24,y-24,48,48)
        ink.globalAlpha=1
      }
      if((direction>0&&t<1)||(direction<0&&t>0))request=requestAnimationFrame(draw)
      else{
        direction=0
        coin.classList.toggle('settled',t===1)
      }
    }
    function paint(){
      if(request)cancelAnimationFrame(request)
      draw(performance.now())
    }
    function play(dir,dx){
      since=performance.now()
      from=progress
      direction=dir
      bias=dx
      paint()
    }
    function size(pixels){
      if(side===pixels)return
      surface.width=surface.height=side=pixels
      paint()
    }
    return {paint,size,free:dx=>play(1,dx),bury:(instant=false)=>{
      if(instant)progress=0
      play(-1,bias)
    }}
  })
  atlas.onload=()=>parts.forEach(part=>part.paint())
  atlas.decoding='async'
  atlas.src=new URL('art/garden-crests.webp',document.currentScript.src).href
  function resize(){
    const deviceWidth=coins[0].offsetWidth*1.6*(window.devicePixelRatio||1)
    const pixels=clamp(ceil(deviceWidth/16)*16,160,320)
    parts.forEach(part=>part.size(pixels))
  }
  return {atlas,resize,free:(i,dx)=>parts[i].free(dx),bury:(i,instant)=>parts[i].bury(instant)}
}


// The two crops have different banks. Choose open sand within both cameras,
// rejecting neighbours closer than a fingertip even on a narrow phone.
function hidingPlaces(compact,random=Math.random){
  const positions=[]
  for(let tries=0;positions.length<3&&tries<180;tries++){
    // Discard a cramped partial layout instead of falling back on a single
    // fixed trio whenever the first two spots leave too little room.
    if(tries%30===0)positions.length=0
    const x=compact ? .20+random()*.56:.185+random()*.4
    const y=compact ? .345+random()*.45:.27+random()*.46
    if(compact&&x>.46&&y<.63)continue
    const dy=compact?1:819/1921
    if(positions.some(([u,v])=>Math.hypot(x-u,(y-v)*dy)<(compact ? .245:.167)))continue
    positions.push([x,y])
  }
  return positions.length===3?positions:compact?[[.24,.373],[.40,.72],[.715,.694]]:[[.207,.59],[.373,.286],[.551,.668]]
}


// Loaded on approach. The sand has its own height field, separate from
// the photograph, so a new pass levels earlier grooves under each tooth.
const garden=document.getElementById('garden')
const find=selector=>garden.querySelector(selector)
const stage=find('.garden-stage'),photo=find('#garden-photo')
// This surface only receives CPU height-field pixels. Keeping it on the
// CPU avoids repeated graphics-memory readbacks while writing local patches.
const localPixels={willReadFrequently:!!window.CSS?.supports('-webkit-nbsp-mode','space')}
const canvas=find('#garden-sand'),ctx=canvas.getContext('2d',localPixels)
const tool=find('.sand-tool'),undo=find('#garden-undo'),count=find('#garden-count')
const coins=Array.from(garden.querySelectorAll('[data-buried]'))
const narrow=matchMedia(find('picture source').media)
const {max,min,abs,sin,cos,sqrt,floor,ceil,PI}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const discovered=new Set(),claimed=new Set(),crossed=new Set(),maps=new Map()
const sound=name=>document.dispatchEvent(new CustomEvent('garden-audio',{detail:name}))
// The document class is the resolved preference. Both the OS default
// and a visitor override are handled once, in site.js. The observer
// below resumes the basin when a visitor switches motion back on.
const contrastMode=matchMedia('(forced-colors: active)')
const quiet=()=>document.documentElement.classList.contains('still')||contrastMode.matches
const basin=createBasin(find('#garden-water'),photo,find('#garden-spout'),sound,quiet)
let wideSpots=hidingPlaces(false),smallSpots=hidingPlaces(true)
let w,h,space,spots,field,mask,image,history,square
let drag,tip,box,first,dirty,queued,visible=false
const smooth=find('#garden-clear')
function setSmooth(flat){
  maps.get(square).flat=flat
  smooth.lastChild.textContent=flat?'Restore':'Smooth'
}
let angle=0
const medals=ctx?createCrests():null

const topics=['study','AI tool','workshop']
const news=find('.garden-news')
const describe=(i,action)=>coins[i].setAttribute('aria-label',action+' the '+topics[i]+' crest')
const cueCrest=(name,i)=>sound({name,index:i,pan:spots[i][0]*1.6-.8})
function layoutCoins(){
  spots=square?smallSpots:wideSpots
  coins.forEach((coin,i)=>{
    coin.style.left=spots[i][0]*100+'%'
    coin.style.top=spots[i][1]*100+'%'
    coin.hidden=false
  })
}
function reveal(i,dx=0){
  if(discovered.has(i))return
  discovered.add(i)
  coins[i].classList.remove('covered')
  coins[i].classList.add('found')
  medals.free(i,dx)
  describe(i,'Collect')
  news.textContent='A crest is visible. Tap to collect, hold or rake over it to bury it.'
  cueCrest('found',i)
  clasp.update()
}
function cover(i){
  if(claimed.has(i)||!discovered.delete(i))return
  coins[i].classList.remove('found','settled')
  coins[i].classList.add('covered')
  medals.bury(i)
  describe(i,'Uncover')
  news.textContent='The '+topics[i]+' crest is under the sand again.'
  cueCrest('cover',i)
  clasp.update()
}
function pick(i){
  if(claimed.has(i))return
  if(!discovered.has(i))return reveal(i)
  const coin=coins[i]
  claimed.add(i)
  coin.classList.add('claimed')
  if(document.activeElement===coin)canvas.focus({preventScroll:true})
  coin.tabIndex=-1
  coin.disabled=true
  cueCrest('pickup',i)
  garden.dispatchEvent(new CustomEvent('garden-reveal',{detail:i}))
  clasp.update()
  clasp.fly(i)
}
coins.forEach((coin,i)=>{
  coin.onpointerdown=event=>startStroke(event,i)
  coin.onclick=e=>{if(!e.detail||!window.PointerEvent)pick(i)}
  coin.oncontextmenu=e=>e.preventDefault()
  coin.onkeydown=e=>{
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();cover(i)}
  }
})
find('#garden-pour').onclick=basin.pour

// The mask follows the actual moss banks. Drawing on the rock or dragging
// through the basin leaves the surface there untouched.
function sandMask(){
  if(!window.Path2D)return null
  const path=square?
    'M0 0H720Q665 85 700 144L677 220Q693 316 675 353C669 464 777 542 828 605Q956 712 1084 712L1254 667V1254H199L239 1169L202 1070L120 1050L78 1000L0 968Z':
    'M0 0H1256Q1284 29 1340 53L1273 140L1310 278L1292 367Q1235 533 1294 617L1355 745L1303 819H165L129 700H0V532Q143 528 180 470Q262 381 227 333Q208 268 113 260L74 196L0 154Z'
  ctx.setTransform(w/(square?1254:1921),0,0,h/(square?1254:819),0,0)
  ctx.fill(new Path2D(path))
  ctx.setTransform(1,0,0,1,0,0)
  const alpha=ctx.getImageData(0,0,w,h).data
  const region=new Uint8Array(w*h)
  for(let i=0;i<region.length;i++)region[i]=alpha[i*4+3]
  ctx.clearRect(0,0,w,h)
  return region
}
const profile=Int8Array.from({length:512},(_,i)=>-Math.round(103*cos(2*PI*i/512)))
function pattern(){
  // Shelter two families of contours against the rocks. Keep the middle
  // mostly unraked so that a single pass leaves a distinct trace.
  const bank1=w*(square ? .44 : .307),bank2=w*(square ? .548 : .354)
  const cx=w*(square ? .832 : .851)
  const fade1=space*6.7,fade2=space*8.2
  for(let y=0;y<h;y++){
    const a=(y-h*(square ? .931 : .421))**2*.86
    const b=(y-h*(square ? .244 : .503))**2*.77
    const bend=sin(y/h*(2*PI)+.9)*space*.32
    for(let x=0,i=y*w;x<w;x++,i++){
      const left=sqrt((x-w*.03)**2+a),right=sqrt((x-cx)**2+b)
      const maskL=clamp((bank1-left)/fade1,0,1)
      const maskR=clamp((bank2-right)/fade2,0,1)
      if(maskL+maskR===0){field[i]=0;continue}
      const drift=sin(.019*x+.013*y)*1.1+sin(x*.043-y*.023)*.52+bend
      const d=(maskL>maskR?left:right*1.08)+drift
      const t=max(maskL,maskR)
      const strength=t*t*(3-2*t)*(.39+.063*sin(.026*d+y*.005))
      field[i]=profile[floor(d*512/(space*1.15))&511]*strength
    }
  }
}
function schedule(){
  if(!queued)queued=requestAnimationFrame(paint)
}
let sandRevision=0
function refresh(x0,y0,x1,y1){
  if(!dirty)dirty=[x0,y0,x1,y1]
  else{
    dirty[0]=min(dirty[0],x0);dirty[1]=min(dirty[1],y0)
    dirty[2]=max(dirty[2],x1);dirty[3]=max(dirty[3],y1)
  }
  schedule()
}
function paint(now){
  // Input, moving sand and the wooden head all land on the same frame.
  // Keep the request marked pending while these functions expand dirty.
  if(drag!=null&&(path.length||pivot))trace()
  if(loose.size)settle(now)
  if(!loose.size&&canvas.hasAttribute('data-settling'))canvas.removeAttribute('data-settling')
  queued=0
  if(pivot||loose.size)schedule()
  if(!dirty)return
  const [left,top,right,bottom]=dirty
  dirty=null
  const pixels=image.data
  const x0=max(1,left-2),y0=max(1,top-2),x1=min(w-1,right+2),y1=min(h-1,bottom+2)
  // Directional lighting via central differences. Sparse grain is tied
  // to the ground rather than the frame, so the shadow never shimmers.
  for(let y=y0;y<y1;y++){
    for(let i=y*w+x0,stop=y*w+x1;i<stop;i++){
      const p=i*4
      if(mask&&!mask[i])continue
      const light=field[i+1]-field[i-1]+(field[i+w]-field[i-w])*.74
      const grain=1+grit(i+31)*.43
      const a=light*grain+min(field[i],0)*.55+max(field[i],0)*.27
      if(a<0){
        pixels[p]=68;pixels[p+1]=41;pixels[p+2]=19
        pixels[p+3]=-a*.97
      }else{
        pixels[p]=255;pixels[p+1]=251;pixels[p+2]=222
        pixels[p+3]=a*1.52
      }
    }
  }
  ctx.putImageData(image,0,0,x0,y0,x1-x0,y1-y0)
  sandRevision++
}
function point(event){
  return {x:clamp((event.clientX-box.left)*w/box.width,-100,w+100),
    y:clamp((event.clientY-box.top)*h/box.height,-100,h+100),t:event.timeStamp,
    pressure:event.pointerType==='pen'&&event.pressure?event.pressure:.5}
}
function canRake(p){
  return p.x>=0&&p.y>=0&&p.x<w&&p.y<h&&(!mask||mask[floor(p.y)*w+floor(p.x)])
}
// Keep the head on a small dirty rect on the same grid as the sand.
// A moving SVG transform forces some software compositors to repaint the
// entire document. Touch raking never allocates this cursor buffer.
let rakeSurface,rakeImage,rakeBounds,rakeSprite,rakeShadow,showing=false
let hoverEvent,hoverFrame=0
function cancelHover(){
  if(hoverFrame)cancelAnimationFrame(hoverFrame)
  hoverFrame=0
  hoverEvent=null
}
// Prepaint both passes once per width. The shadow rotates with the carved
// wood but its offset stays in world space, towards the lower right.
function cacheHead(){
  rakeSprite=document.createElement('canvas')
  rakeSprite.width=rakeImage.naturalWidth
  rakeSprite.height=202
  rakeSprite.getContext('2d',{willReadFrequently:true}).drawImage(rakeImage,0,0)
  rakeShadow=document.createElement('canvas')
  rakeShadow.width=rakeSprite.width+24
  rakeShadow.height=rakeSprite.height+24
  const shade=rakeShadow.getContext('2d',{willReadFrequently:true})
  shade.shadowBlur=4*24/pitch
  shade.shadowColor='#3b1d0573'
  shade.shadowOffsetX=rakeShadow.width
  shade.drawImage(rakeSprite,12-rakeShadow.width,12)
  if(showing&&tip)rakeAt(tip)
}
function rakeAt(p,show=true){
  if(!show)cancelHover()
  if(rakeBounds){
    rakeSurface.clearRect(...rakeBounds)
    rakeBounds=null
  }
  if(showing!==show){
    showing=show
    canvas.style.cursor=show?'none':'default'
  }
  if(!show)return
  if(!rakeSurface){
    const overlay=document.createElement('canvas')
    overlay.className='garden-rake'
    overlay.setAttribute('aria-hidden','true')
    rakeSurface=overlay.getContext('2d',localPixels)
    if(!rakeSurface){canvas.style.cursor='crosshair';return}
    tool.after(overlay)
  }
  if(rakeSurface.canvas.width!==w||rakeSurface.canvas.height!==h){
    rakeSurface.canvas.width=w
    rakeSurface.canvas.height=h
  }
  if(!rakeImage){
    const head=tool.cloneNode(true)
    head.setAttribute('width',teeth*24+6)
    head.setAttribute('height',202)
    rakeImage=new Image()
    rakeImage.onload=cacheHead
    rakeImage.onerror=()=>{canvas.style.cursor='crosshair'}
    rakeImage.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(head))
  }
  if(!rakeSprite)return
  // Clear only the previous oriented head's screen bounds. A square based
  // on twice the handle length used to invalidate most of a phone's tray.
  const size=pitch*(teeth+.25),length=202*pitch/24,pad=pitch/2
  const c=cos(angle),s=sin(angle),offset=length*.5-pitch*35/24
  const cx=p.x-s*offset,cy=p.y+c*offset
  const rx=ceil((abs(c)*size+abs(s)*length)*.5+pad+8)
  const ry=ceil((abs(s)*size+abs(c)*length)*.5+pad+8)
  rakeBounds=[floor(cx)-rx,floor(cy)-ry,rx*2+1,ry*2+1]
  const g=rakeSurface
  g.setTransform(c,s,-s,c,cx+3,cy+6)
  g.drawImage(rakeShadow,-size/2-pad,-length/2-pad,size+pitch,length+pitch)
  g.setTransform(c,s,-s,c,cx,cy)
  g.drawImage(rakeSprite,-size/2,-length/2,size,length)
  g.setTransform(1,0,0,1,0,0)
}
// Signed cross sections are sampled under the rotating head.
// No stroke map is kept. A return pass can cut directly into an old bank.
const tineSelect=find('#garden-teeth')
let teeth,pitch,half,force,pace,travel,heading,nextGrain,mobileGrains
function changeTool(){
  if(drag!=null)lift()
  finishCircles()
  if(rakeImage)rakeImage.onload=rakeImage.onerror=null
  rakeImage=rakeSprite=rakeShadow=null
  teeth=Number(tineSelect.value)
  pitch=space*(teeth===3?1.36:teeth===7 ? .83 : 1)
  half=(teeth-1)*.5
  for(const part of tool.querySelectorAll('[data-rake]'))part.style.display=Number(part.dataset.rake)===teeth?'':'none'
  const width=teeth*24+6
  tool.setAttribute('viewBox',[63-width/2,0,width,202].join(' '))
  rakeAt(null,false)
}
tineSelect.onchange=changeTool
function saveSand(){
  if(history.length===9)history.shift()
  history.push({field:field.slice(),flat:maps.get(square).flat})
  undo.disabled=false
}
function begin(){
  crossed.clear()
  resetGrains()
  finishCircles()
  saveSand()
  if(maps.get(square).flat)setSmooth(false)
  travel=pace=0
  nextGrain=pitch*.21
  mobileGrains=visible&&!quiet()
  heading=false
  force=.79
}
function discover(a,b,r){
  if(claimed.size===coins.length)return
  const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy
  spots.forEach(([sx,sy],i)=>{
    if(claimed.has(i)||crossed.has(i))return
    const u=sx*w-a.x,v=sy*h-a.y,t=clamp((u*dx+v*dy)/(length||1),0,1)
    if((u-t*dx)**2+(v-t*dy)**2>=r*r)return
    // One state change per stroke, regardless of how many tines cross it.
    crossed.add(i)
    if(!discovered.has(i))reveal(i,dx/sqrt(length||1))
    else if(length)cover(i)
  })
}
// Cache the grain and the little irregularities of the wooden teeth. Every
// sample references the same ground coordinates, even after rotating a phone.
const relief=Float32Array.from({length:512},(_,i)=>{
  const theta=2*PI*i/512
  // A narrow cut with rounded shoulders. The mean height stays zero.
  return -.89*cos(theta)-.16*cos(2*theta)+.05*cos(3*theta)
})
const bite=[.86,1,.95,1,.92,.98,.89]
const grit=i=>(Math.imul(i^(i>>>7),0x45d9f3b)>>>24)/255-.5
const cells=new Int32Array(5500),delta=new Float32Array(5500),banks=new Float32Array(5500)
// Only freshly disturbed sand can slide. Retire patches once their slopes
// are stable. A fast sweep or a long scribble cannot grow this worklist.
const loose=new Map(),tile=32
function disturb(left,top,right,bottom){
  for(let y=top-top%tile;y<bottom;y+=tile)for(let x=left-left%tile;x<right;x+=tile){
    const key=y*w+x
    loose.delete(key)
    loose.set(key,{x,y,passes:0})
    if(loose.size>24)loose.delete(loose.keys().next().value)
  }
}
let nextSlide=0
function settle(now){
  if(now<nextSlide)return
  nextSlide=now+42
  for(const [key,patch] of loose){
    const left=max(2,patch.x),top=max(2,patch.y)
    const right=min(w-2,patch.x+tile),bottom=min(h-2,patch.y+tile)
    let moved=false
    for(let y=top;y<bottom;y++){
      for(let i=y*w+left,end=y*w+right;i<end;i++){
        if(field[i]<4||mask&&!mask[i])continue
        let low=field[i-1]<field[i+1]?i-1:i+1
        if(field[i-w]<field[low])low=i-w
        if(field[i+w]<field[low])low=i+w
        // Conserve material. Heterogeneous friction keeps the crest grainy.
        const excess=field[i]-field[low]-(19+grit(i)*7)
        if(excess<2||mask&&!mask[low])continue
        const amount=min(5,ceil(excess*.23))
        field[i]-=amount
        field[low]+=amount
        moved=true
      }
    }
    if(moved)refresh(left-1,top-1,right+1,bottom+1)
    if(!moved||++patch.passes===5)loose.delete(key)
  }
}
function plough(p,ds,turn){
  const c=cos(angle),s=sin(angle),reach=(half+.72)*pitch,length=max(pitch*.5,min(17,ds*1.17))
  const rx=abs(c)*reach+abs(s)*length,ry=abs(s)*reach+abs(c)*length
  const left=max(1,floor(p.x-rx)),right=min(w-1,ceil(p.x+rx))
  const top=max(1,floor(p.y-ry)),bottom=min(h-1,ceil(p.y+ry))
  if(left>=right||top>=bottom)return false
  const depth=force*(pitch/17)**.6*90
  const tilt=.13*sin(travel*.011)+clamp(turn*1.6,-.16,.16)
  const pressScale=min(.94,1.94*ds/length),alongStep=s/length,acrossStep=c/pitch
  let n=0,volume=0,capacity=0
  for(let y=top;y<bottom;y++){
    let along=(-(left-p.x)*s+(y-p.y)*c)/length
    let across=((left-p.x)*c+(y-p.y)*s)/pitch
    for(let x=left,i=y*w+x;x<right;x++,i++,along-=alongStep,across+=acrossStep){
      if(abs(along)>=1||abs(across)>=half+.72||mask&&!mask[i])continue
      const tooth=clamp(Math.round(across),-half,half)
      const u=across-tooth,edge=clamp((half+.72-abs(across))*3.65,0,1)
      // Round the imprint at either end of each tooth. The shoulders
      // contact a little later than the point cutting the channel.
      const v=1-along*along*(1+u*u*2.6)
      if(v<=0)continue
      const press=v*edge*pressScale
      const shape=relief[floor((u+grit(i)*.039)*512)&511]
      const desired=depth*(bite[tooth+3]+tilt*tooth/half)*shape+grit(i+139)*9
      const cut=press*(desired-field[i])
      const shoulder=press*(.08+max(0,shape))
      cells[n]=i
      delta[n]=cut
      banks[n++]=shoulder
      volume-=cut
      capacity+=shoulder
    }
  }
  if(!n)return false
  // Chip material out of the furrows and bank it on the shoulders.
  // Cap the transfer at the edge of the moss, where half a tine may miss.
  const displaced=clamp(volume/max(capacity,.001),-27,34)
  for(let j=0;j<n;j++){
    const i=cells[j]
    field[i]=clamp(Math.round(field[i]+delta[j]+displaced*banks[j]),-121,121)
  }
  refresh(left,top,right,bottom)
  if(mobileGrains&&travel>=nextGrain){
    disturb(left,top,right,bottom)
    nextGrain=travel+pitch*.46
    if(canRake(p))scatter(p)
  }
  return true
}
function pull(p,pressure,control=null,resolution=pitch*.22){
  const start=tip,dx=p.x-start.x,dy=p.y-start.y
  const cx=control?control.x-start.x:dx*.5,cy=control?control.y-start.y:dy*.5
  const span=2*max(Math.hypot(cx,cy),Math.hypot(dx-cx,dy-cy))
  if(span<.42)return false
  const steps=ceil(span/resolution)
  const target=clamp(Math.hypot(dx,dy)*box.width/w/max(2,p.t-start.t)/1.05,0,1)
  let moved=false,previous=start
  for(let i=1;i<=steps;i++){
    const k=i/steps,b=2*k*(1-k)
    const pt={x:start.x+dx*k*k+b*cx,y:start.y+dy*k*k+b*cy}
    const vx=pt.x-previous.x,vy=pt.y-previous.y,ds=Math.hypot(vx,vy)
    if(ds<.01)continue
    const direction=Math.atan2(-vx,vy)
    if(!heading){
      // The rake is symmetric. Keep its handle on the closest side of
      // the new pull instead of flipping 180° between successive passes.
      const delta=direction-angle
      angle+=.5*Math.atan2(sin(2*delta),cos(2*delta))
      heading=true
    }
    // A rake can be pushed back along the same track. Turn by the nearest
    // half-angle and limit rotation by how far an outer tooth can travel.
    const diff=direction-angle
    const turn=.5*Math.atan2(sin(2*diff),cos(2*diff))
    const limit=ds/(pitch*(half+.6))
    const step=clamp(turn*(1-Math.exp(-ds/(pitch*.64))),-limit,limit)
    pace+=(target-pace)*(1-Math.exp(-ds/28))
    force+=(clamp(.98-.34*pace+(pressure-.5)*.79,.33,1.23)-force)*(1-Math.exp(-ds/20))
    angle+=step
    travel+=ds
    if(plough(pt,ds,step))moved=true
    previous=pt
  }
  if(moved)discover(start,p,(half+.6)*pitch+space*.98)
  tip=p
  return moved
}
function rustle(){
  sound({name:'sand',speed:pace,pressure:force,pan:clamp(2*tip.x/w-1,-1,1)})
}
// A fingertip turns a small circle into expanding, hand-spaced rings.
// Flush pending rings before a new gesture so every undo snapshot is complete.
let circles,ringFrame=0
function makeCircles(p){
  const r=pitch*(half+2.35)
  canvas.dataset.rippling='true'
  circles={p,r,started:performance.now()}
  discover(p,p,r+space)
  sound('rake')
  if(quiet())finishCircles()
  else drawRing(0)
}
function drawRing(k){
  const {p,r}=circles,old=history[history.length-1].field
  const radius=r*(1-(1-k)**2)
  const x0=max(0,floor(p.x-radius)),x1=min(w,ceil(p.x+radius))
  const y0=max(0,floor(p.y-radius)),y1=min(h,ceil(p.y+radius))
  for(let y=y0;y<y1;y++)for(let x=x0,i=y*w+x;x<x1;x++,i++){
    if(mask&&!mask[i])continue
    const dx=x-p.x,dy=y-p.y,d=sqrt(dx*dx+dy*dy)
    if(d>=radius)continue
    const warp=.033*sin(dx*.13+dy*.077)+grit(i)*.047
    const profile=relief[floor((d/pitch+warp)*512)&511]
    const f=clamp((radius-d)/(.66*pitch),0,1)
    field[i]=Math.round(old[i]*(1-f)+profile*(89-21*d/r)*f)
  }
  refresh(x0,y0,x1,y1)
  if(k<1)ringFrame=requestAnimationFrame(now=>drawRing(clamp((now-circles.started)/420,0,1)))
  else {circles=null;delete canvas.dataset.rippling}
}
function finishCircles(){
  if(!circles)return
  cancelAnimationFrame(ringFrame)
  drawRing(1)
}
const spray=find('#garden-grains'),dust=spray.getContext('2d',localPixels)
spray.hidden=true
let flakes=[],dustFrame=0,smudge
function sweep(){
  if(!smudge)return
  dust.clearRect(smudge.x,smudge.y,smudge.w,smudge.h)
  smudge=null
}
let wash
function resetGrains(){
  if(wash){wash.cancel();wash=null}
  loose.clear()
  canvas.removeAttribute('data-settling')
  if(dustFrame)cancelAnimationFrame(dustFrame)
  flakes.length=dustFrame=0
  sweep()
  if(!spray.hidden)spray.hidden=true
}
function scatter(p){
  if(!dust||flakes.length>=72)return
  const side=Math.random()<.5?1:-1
  const tooth=Math.random()<.45?side*half:floor(Math.random()*teeth)-half
  const q=(tooth+side*(.22+.15*Math.random()))*pitch
  const x=p.x+q*cos(angle),y=p.y+q*sin(angle)
  if(!canRake({x,y}))return
  const since=performance.now()
  for(let i=0;i<2;i++){
    const drift=side*(1.4+Math.random()*3+3*pace),push=pace*5*Math.random()
    flakes.push({x,y,dx:drift*cos(angle)-push*sin(angle),dy:drift*sin(angle)+push*cos(angle),
      size:.8+Math.random()*1.1,lift:.55+Math.random()*(1.5+pace*3),since,duration:175+Math.random()*135})
  }
  if(!dustFrame){spray.hidden=false;dustFrame=requestAnimationFrame(tumble)}
}
function tumble(now){
  dustFrame=0
  sweep()
  let x0=w,y0=h,x1=0,y1=0
  flakes=flakes.filter(grain=>{
    const t=clamp((now-grain.since)/grain.duration,0,1)
    if(t>=1)return false
    const k=t*(2-t),x=grain.x+grain.dx*k,y=grain.y+grain.dy*k
    const air=min(1,t*1.55),lift=4*grain.lift*air*(1-air),size=grain.size
    x0=min(x0,x-2);x1=max(x1,x+6);y0=min(y0,y-lift-2);y1=max(y1,y+6)
    dust.globalAlpha=(1-t)*.78
    dust.fillStyle='#7b532e'
    dust.fillRect(x+1,y+1,size,size)
    dust.fillStyle='#fff6d9'
    dust.fillRect(x,y-lift,size,size)
    return true
  })
  if(flakes.length){
    smudge={x:x0,y:y0,w:x1-x0,h:y1-y0}
    dustFrame=requestAnimationFrame(tumble)
  }else spray.hidden=true
}
const path=[]
let pivot,showRake
let held=null,pressTimer
function clearPress(){
  clearTimeout(pressTimer)
  if(held!=null)coins[held].classList.remove('pressing')
  held=null
}
canvas.addEventListener('pointerdown',event=>startStroke(event))
function startStroke(event,index=null){
  if(event.button!==0||!event.isPrimary||drag!=null)return
  box=canvas.getBoundingClientRect()
  const p=point(event)
  if(index==null&&!canRake(p))return
  cancelHover()
  canvas.setPointerCapture(event.pointerId)
  drag=event.pointerId
  first=tip=p
  showRake=event.pointerType!=='touch'
  held=index
  if(held!=null){
    coins[index].classList.add('pressing')
    pressTimer=setTimeout(()=>{
      if(held!==index||drag!==event.pointerId)return
      cover(index)
      lift()
    },580)
  }
  rakeAt(tip,showRake&&held==null)
}
function sample(event){
  const p=point(event)
  const last=path[path.length-1]||pivot||tip
  if(Math.hypot(last.x-p.x,last.y-p.y)*box.width/w<(held!=null?9:first?3:.45))return
  if(first){clearPress();begin();first=null}
  // Coalesce bursts from high-rate pens without dropping the endpoint.
  if(path.length===16){
    for(let i=0;i<8;i++)path[i]=path[i*2+1]
    path.length=8
  }
  path.push(p)
  schedule()
}
function between(a,b,k){
  return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,t:a.t+(b.t-a.t)*k,pressure:b.pressure}
}
function trace(end=false){
  // Keep a short lead for the next tangent. Round only the join so the
  // rake stays within half a tine of a fast hand. Drain it in one idle frame.
  let last=pivot||tip,distance=0,moved=false
  for(const p of path){
    distance+=Math.hypot(p.x-last.x,p.y-last.y)
    last=p
  }
  // A backlogged pen can span the entire canvas in one frame. Retain
  // continuity and pressure, but bound contact density and stale samples.
  if(distance>2*w&&path.length>2)path.splice(0,path.length-2)
  const resolution=clamp(distance/96,pitch*.22,12)
  for(const p of path){
    const a=pivot||tip,span=Math.hypot(p.x-a.x,p.y-a.y)
    const lead=min(.5,pitch*.5/span)
    if(pivot){
      const join=min(lead,Math.hypot(a.x-tip.x,a.y-tip.y)/span)
      if(pull(between(a,p,join),p.pressure,a,resolution))moved=true
    }
    if(pull(between(a,p,1-lead),p.pressure,null,resolution))moved=true
    pivot=p
  }
  if(end||!path.length){
    if(pivot&&pull(pivot,pivot.pressure))moved=true
    pivot=null
  }
  path.length=0
  if(moved)rustle()
  if(!end)rakeAt(tip,showRake&&canRake(tip))
}
// WebKit can retain the touched button as the release target even after
// capture moves to the canvas. Listen on their common parent for the stroke.
stage.addEventListener('pointermove',event=>{
  if(drag==null&&event.target!==canvas)return
  if(drag==null&&event.pointerType==='touch')return
  if(drag!=null&&drag!==event.pointerId)return
  if(drag!=null){
    const points=event.getCoalescedEvents?.()
    if(points?.length>1)for(let i=0;i<points.length-1;i+=ceil(points.length/5))sample(points[i])
    sample(event)
    return
  }
  // A hovering stylus can deliver several samples per frame. Only the last
  // hover location needs a layout read. Active strokes keep all their bends.
  hoverEvent=event
  if(!hoverFrame)hoverFrame=requestAnimationFrame(hoverRake)
})
function hoverRake(){
  hoverFrame=0
  box=canvas.getBoundingClientRect()
  const next=point(hoverEvent)
  hoverEvent=null
  const onSand=canRake(next)
  if(tip&&onSand&&!quiet()){
    const dx=next.x-tip.x,dy=next.y-tip.y
    const delta=Math.atan2(-dx,dy)-angle
    angle+=.5*Math.atan2(sin(2*delta),cos(2*delta))*min(.42,Math.hypot(dx,dy)/(2*pitch))
  }
  tip=next
  rakeAt(tip,onSand)
}
function lift(hover=false){
  clearPress()
  if(loose.size)canvas.dataset.settling='true'
  path.length=0
  pivot=null
  first=drag=null
  rakeAt(tip,hover&&tip&&canRake(tip))
  sound({name:'lift'})
}
function release(event){
  if(drag!==event.pointerId)return
  if(event.type==='pointerup'){
    sample(event)
    if(held!=null)pick(held)
    else if(first){begin();makeCircles(first)}
    else trace(true)
  }
  lift(event.type==='pointerup'&&event.pointerType==='mouse')
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,release)
canvas.addEventListener('pointerleave',()=>{if(drag==null)rakeAt(null,false)})
canvas.addEventListener('blur',()=>rakeAt(null,false))
canvas.addEventListener('keydown',event=>{
  const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],' ':[0,0]}[event.key]
  if(!step||drag!=null)return
  event.preventDefault()
  cancelHover()
  box=canvas.getBoundingClientRect()
  if(!tip||!canRake(tip))tip={x:w*.37,y:h*.55}
  const p={x:tip.x+step[0]*pitch*2.8,y:tip.y+step[1]*pitch*2.8,t:event.timeStamp}
  if(!canRake(p))return
  if(!event.repeat||!history.length)begin()
  if(event.key===' '){
    if(event.repeat)return
    makeCircles(p)
  }else{
    tip.t=p.t-75
    if(pull(p,.5))rustle()
  }
  rakeAt(p)
})
canvas.addEventListener('keyup',event=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key))return
  if(loose.size)canvas.dataset.settling='true'
  sound({name:'lift'})
})
// Chrome can suppress the next click as a fling-stop after a quick rake.
// Accept an actual stationary tap on the tool row at touchend. Cancel only
// its synthetic click, leaving vertical swipes, mouse and keyboard native.
const tools=find('.garden-tools')
let tap
tools.addEventListener('touchstart',event=>{
  const button=event.target.closest('button:enabled')
  tap=button&&event.touches.length===1?{button,start:event.touches[0]}:null
},{passive:true})
tools.addEventListener('touchcancel',()=>{tap=null},{passive:true})
tools.addEventListener('touchend',event=>{
  const pending=tap
  tap=null
  if(!pending||event.touches.length||!event.cancelable)return
  const {button,start}=pending,end=event.changedTouches[0]
  if(start.identifier!==end.identifier||Math.hypot(end.clientX-start.clientX,end.clientY-start.clientY)>9)return
  if(!button.contains(document.elementFromPoint(end.clientX,end.clientY)))return
  event.preventDefault()
  button.click()
},{passive:false})
undo.onclick=()=>{
  if(!history.length||drag!=null)return
  resetGrains()
  finishCircles()
  const before=history.pop()
  field.set(before.field)
  setSmooth(before.flat)
  undo.disabled=!history.length
  refresh(0,0,w,h)
}
smooth.onclick=()=>{
  if(drag!=null)return
  resetGrains()
  finishCircles()
  saveSand()
  const flat=!maps.get(square).flat
  if(flat)field.fill(0)
  else pattern()
  if(!quiet()&&spray.animate&&dust){
    if(flat){
      spray.hidden=false
      dust.globalAlpha=1
      dust.drawImage(canvas,0,0)
      smudge={x:0,y:0,w,h}
      wash=spray.animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-out'})
      wash.onfinish=()=>{sweep();spray.hidden=true;wash=null}
    }else{
      wash=canvas.animate([{opacity:0},{opacity:1}],{duration:470,easing:'ease-out'})
      wash.onfinish=()=>{wash=null}
    }
  }
  setSmooth(flat)
  refresh(0,0,w,h)
  sound('rake')
}

function active(){
  const on=visible&&find('.garden-land').dataset.lid==='open'&&!document.hidden&&!document.querySelector('dialog[open]:not(#garden-full)')
  const arrived=on&&!stage.classList.contains('live')
  stage.classList.toggle('live',on)
  if(!on){
    if(drag!=null)lift()
    rakeAt(null,false)
    resetGrains()
  }
  basin.visible(on)
  if(arrived)sound('near')
}
function size(){
  if(!photo.naturalWidth||!photo.clientWidth)return
  const compact=narrow.matches
  if(compact!==(photo.naturalWidth===photo.naturalHeight))return
  if(compact!==square){
    finishCircles()
    resetGrains()
    if(drag!=null)lift()
    square=compact
    layoutCoins()
    drag=first=tip=null
    rakeAt(null,false)
    w=canvas.width=square?748:1398
    h=canvas.height=square?w:Math.round(w*819/1921)
    space=square?16:17
    image=ctx.createImageData(w,h)
    mask=sandMask()
    spray.width=w
    spray.height=h
    changeTool()
    if(!maps.has(square)){
      field=new Int8Array(w*h)
      history=[]
      pattern()
      maps.set(square,{field,history,flat:false})
    }else ({field,history}=maps.get(square))
    setSmooth(maps.get(square).flat)
    undo.disabled=!history.length
    refresh(0,0,w,h)
    find('#garden-expand').hidden=find('.garden-tools').hidden=canvas.hidden=find('#garden-spout').hidden=false
  }
  medals.resize()
  basin.resize(square)
  active()
}
if(ctx){
  photo.addEventListener('load',size)
  if(photo.complete)size()
  if(window.ResizeObserver)new ResizeObserver(size).observe(photo)
  else window.addEventListener('resize',size)
  if(window.IntersectionObserver){
    new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting
      document.documentElement.classList.toggle('garden-in-view',visible)
      active()
    }).observe(stage)
  }else {visible=true;active()}
  document.addEventListener('visibilitychange',active)
  if(window.MutationObserver){
    const changes=new MutationObserver(active)
    for(const d of document.querySelectorAll('dialog'))changes.observe(d,{attributes:true,attributeFilter:['open']})
    changes.observe(document.documentElement,{attributes:true,attributeFilter:['class']})
  }
}

// Loaded with the surface. The invitation is always optional. The visitor
// keeps control of the rake and can leave all three paths open for later.
const gift=find('.garden-keepsake'),letter=find('#garden-letter'),unfold=find('#garden-open')
const choices=Array.from(garden.querySelectorAll('[data-letter-topic]'))
const panels=Array.from(garden.querySelectorAll('[data-garden-panel]'))
const replies=[
  ['To a fellow researcher,',
   'What have you noticed that a paper or a dataset hasn’t quite explained? I’d like to hear about it, even if it’s still a rough question.',
   'Send me one observation. We can decide together what to compare and what finding would change the way someone works.',
   'Start a research draft'],
  ['To a fellow builder,',
   'I’d love to see where your AI tool will be used. A phone in a field with an unreliable signal asks very different things of a model than a computer in a lab.',
   'Tell me about one person, one task and the device they have. Let’s pick a small prototype we can test in those conditions.',
   'Draft an AI project'],
  ['To a fellow educator,',
   'Think of a moment when someone in your group gets stuck. That’s where I’d like to begin our workshop.',
   'Send me the task and a little about who will be there. We can design an exercise they can take back to their own work the next day.',
   'Draft a workshop invitation']
]
// Only a pickup requests the print. Downloading the full-size JPEG is optional.
const printFrame=find('.moon-frame'),moonPrint=new Image(56,78)
// Two opposing sleeves uncover the actual interactive paper. The inner
// surface stays registered with the page and keeps its normal hit targets.
function bindScroll(host,paper){
  const tag=paper?'div':'span'
  const sleeve=document.createElement(tag),shuttle=document.createElement(tag)
  const shade=document.createElement(tag)
  shade.className='scroll-shade'
  shade.setAttribute('aria-hidden','true')
  sleeve.className='scroll-sleeve'
  shuttle.className='scroll-shuttle'
  if(!paper){
    paper=document.createElement('span')
    paper.className='scroll-vellum'
    paper.append(...host.children)
  }
  shuttle.append(paper)
  sleeve.append(shuttle)
  host.append(shade,sleeve)
}
let giftTimer
// The software WebKit painter otherwise rasterizes the repeating silk SVG,
// valley print and translucent paper gradients at every roller position.
// Make one local print while the visitor is still collecting the crests.
// Only this static stock is cached. All text and links remain normal HTML.
function pressPaper(){
  if(!localPixels.willReadFrequently||contrastMode.matches)return
  const textures=['washi.webp','valley-kiri.webp','scroll-silk.svg'].map(file=>{
    const art=new Image()
    art.src='art/'+file
    return art.decode().then(()=>art)
  })
  Promise.all(textures).then(([washi,valley,silk])=>{
    function stock(host,w,h,small){
      const sheet=document.createElement('canvas')
      const scale=min(2,window.devicePixelRatio||1)
      sheet.width=Math.ceil(w*scale)
      sheet.height=Math.ceil(h*scale)
      const ink=sheet.getContext('2d',localPixels)
      if(!ink)return
      ink.scale(sheet.width/w,sheet.height/h)
      function wash(x,y,stops){
        const tone=ink.createLinearGradient(0,0,x,y)
        for(const [at,color] of stops)tone.addColorStop(at,color)
        ink.fillStyle=tone
        ink.fillRect(0,0,w,h)
      }
      if(small){
        ink.drawImage(washi,0,0,w,w*washi.naturalHeight/washi.naturalWidth)
        wash(0,h,[[0,'#6231088f'],[.23,'#f1ddae5c'],[.45,'#fff6d1ab'],[.86,'#c6a4669c'],[1,'#50240999']])
      }else{
        ink.fillStyle=ink.createPattern(washi,'repeat')
        ink.fillRect(0,0,w,h)
        const vh=w*.52*valley.naturalHeight/valley.naturalWidth
        ink.drawImage(valley,w*.48,h-vh,w*.52,vh)
        wash(0,h,[[0,'#f9eedbdc'],[1,'#fff1d6cc']])
        wash(w,0,[[0,'#8b570e3d'],[.12,'#8b570e00'],[.9,'#8b570e00'],[1,'#8b570e45']])
        wash(0,h,[[0,'#6a2f086b'],[.06,'#6a2f0800'],[.95,'#70370600'],[1,'#70370673']])
        for(let y=0;y<h;y+=16){
          ink.drawImage(silk,0,y,10,16)
          ink.drawImage(silk,w-10,y,10,16)
        }
      }
      sheet.setAttribute('aria-hidden','true')
      host.append(sheet)
      host.classList.add('pressed-paper')
    }
    stock(find('.scroll-vellum'),360,59,true)
    stock(find('.letter-paper'),clamp(innerWidth*.98-26,200,528),clamp(innerHeight*.95-34,220,700),false)
  }).catch(()=>{}) // Native CSS paper remains available when decoding fails.
}
// The two handles and the under-paper shadow share one clock. Using
// fixed-size strips keeps their position out of layout. An inherited
// offset on the button or dialog would restyle the entire printed sheet.
function mountRollers(host,vertical,span){
  const lacquer=getComputedStyle(host,'::before').backgroundImage
  const shade=host.querySelector('.scroll-shade')
  const handles=['near','far'].map(side=>{
    const strip=document.createElement('span')
    strip.className='invitation-rod '+side
    strip.style.backgroundImage=lacquer
    strip.setAttribute('aria-hidden','true')
    host.appendChild(strip)
    return strip
  })
  const axis=vertical?'translateY(':'translateX('
  let previous
  function move(edge){
    if(edge===previous)return
    previous=edge
    handles[0].style.transform=axis+edge+'px)'
    handles[1].style.transform=axis+(-edge)+'px)'
    shade.style.transform=vertical?'translateY('+(-edge)+'px)':'scaleX('+(1-2*edge/span)+')'
  }
  function remove(){
    for(const handle of handles)handle.remove()
    shade.style.removeProperty('transform')
  }
  return {move,remove}
}
// Update the exposed rectangle, rollers and drying ink from one clock.
// Read the dimensions once before the first frame.
let finishScroll
function unroll(host){
  finishScroll?.()
  if(!localPixels.willReadFrequently||quiet()||contrastMode.matches)return
  const vertical=host===letter,sleeve=host.querySelector('.scroll-sleeve')
  const {width:w,height:h}=sleeve.getBoundingClientRect()
  if(!w||!h)return
  const ink=host.querySelectorAll(vertical?'.letter-content>p,blockquote':'.garden-knot')
  const signature=vertical&&host.querySelector('.letter-sign')
  const half=(vertical?h:w)/2,density=window.devicePixelRatio||1
  const fade=(t,delay,span)=>1-(1-clamp((t-delay)/span,0,1))**2
  let raf,lastClip,lastInk,lastSign,lastStamp
  const height=vertical&&host.getBoundingClientRect().height
  const rollers=mountRollers(host,vertical,w)
  if(vertical)host.style.height=height+'px'
  host.classList.add('hand-roll')
  function finish(){
    cancelAnimationFrame(raf)
    host.classList.remove('hand-roll')
    rollers.remove()
    if(vertical)host.style.removeProperty('height')
    sleeve.style.removeProperty('clip')
    for(const node of ink)node.style.removeProperty('opacity')
    if(signature)signature.style.removeProperty('opacity')
    else ink[0].style.removeProperty('transform')
    finishScroll=null
  }
  function frame(now){
    const t=max(0,now-start)
    if(t>=1190||quiet()||document.hidden||(vertical?!letter.open:gift.hidden))return finish()
    const k=min(1,t/880),left=(1-k)**4*(1+3.64*k)
    // An eased position can spend many successive frames in one device
    // pixel near the ends. Keep the last draw until the next pixel changes.
    const d=min(half,Math.round(half*left*density)/density)
    // The rollers stop before the impression dries. Leave them at the
    // exact resting position and avoid invalidating the paper underneath.
    if(lastClip!==d){
      lastClip=d
      sleeve.style.clip=vertical?'rect('+d+'px,'+w+'px,'+(h-d)+'px,0px)':
        'rect(0px,'+(w-d)+'px,'+h+'px,'+d+'px)'
      rollers.move(max(0,vertical?d:d-14))
    }
    const opacity=vertical?fade(t,370,620):fade(t,550,290)
    if(lastInk!==opacity){
      lastInk=opacity
      for(const node of ink)node.style.opacity=opacity
    }
    if(signature){
      const amount=fade(t,650,540)
      if(lastSign!==amount){
        lastSign=amount
        signature.style.opacity=amount
      }
    }else if(opacity&&lastStamp!==1){
      const settle=clamp((t-550)/540,0,1)
      lastStamp=settle
      ink[0].style.transform='rotate('+(-8+12*(1-opacity))+'deg) scale('+(1+.22*cos(2*PI*settle)*(1-settle)**2)+')'
    }
    raf=requestAnimationFrame(frame)
  }
  const start=performance.now()
  finishScroll=finish
  frame(start)
}
window.addEventListener('resize',()=>finishScroll?.())
letter.addEventListener('close',()=>{if(!letter.open)finishScroll?.()})
function preparePrint(){
  if(!moonPrint.hasAttribute('src')){
    bindScroll(unfold)
    bindScroll(letter,find('.letter-paper'))
    if(Image.prototype.decode)pressPaper()
    moonPrint.alt='A falcon above a vermilion torii under a golden moon'
    moonPrint.decoding='async'
    moonPrint.src=printFrame.dataset.art
    printFrame.replaceWith(moonPrint)
    if(moonPrint.decode)moonPrint.decode().catch(()=>{})
  }
}
function presentLetter(){
  if(!gift.hidden)return
  preparePrint()
  gift.classList.add('new-scroll')
  find('.retreat-cabinet').classList.add('complete')
  gift.hidden=false
  unroll(unfold)
  news.textContent='The three crests have unlocked the firefly garden. Open your invitation to keep a copy of The Moon Gate. Press the emblem to change the light.'
  clearTimeout(giftTimer)
  giftTimer=setTimeout(()=>gift.classList.remove('new-scroll'),1250)
}
function compose(i){
  const [greeting,opening,offer,action]=replies[i]
  choices.forEach((choice,j)=>choice.setAttribute('aria-pressed',i===j))
  const name=document.getElementById('contact-name').value.trim().split(/\s+/)[0]
  find('#garden-greeting').textContent=name?'Dear '+name+',':greeting
  const thought=find('#garden-thought'),idea=panels[i].querySelector('textarea').value.trim()
  thought.hidden=!idea
  thought.textContent=idea?'“'+idea+'”':''
  find('#garden-notice').textContent=idea?'Thank you for sharing this with me. I’d be glad to explore it with you.':opening
  find('#garden-offer').textContent=offer
  find('#garden-reply span').textContent=action
  find('#garden-reply').onclick=()=>{
    letter.close()
    exitRetreat?.()
    panels[i].querySelector('[data-garden-inquiry]').click()
  }
}
choices.forEach((choice,i)=>choice.onclick=()=>compose(i))
unfold.onclick=()=>{
  clasp.finish()
  clearTimeout(giftTimer)
  gift.classList.remove('new-scroll')
  const selected=panels.findIndex(panel=>!panel.hidden)
  const topic=panels.findIndex(panel=>panel.querySelector('textarea').value.trim())
  compose(topic<0||panels[selected].querySelector('textarea').value.trim()?selected:topic)
  letter.showModal()
  unroll(letter)
  find('.letter-content').scrollTop=0
  sound('scroll')
}
find('#garden-fold').onclick=()=>letter.close()
letter.addEventListener('click',e=>{
  if(e.target!==letter)return
  const rect=letter.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)letter.close()
})



// The engraving, aperture blades, paper and highlights share one texture.
// Feed positions, opacity and the shutter radius to one draw call. No
// transferring a full RGBA frame from the CPU for each angle of the wheel.
function brassBatch(layer){
  const gl=layer.getContext('webgl2',{antialias:false,depth:false,stencil:false,alpha:true,premultipliedAlpha:true})
  if(!gl)return null
  const program=gl.createProgram()
  function shader(type,source){
    const s=gl.createShader(type)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    gl.attachShader(program,s)
    gl.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec2 position;
    layout(location=1) in vec2 uv;
    layout(location=2) in vec2 ink;
    uniform vec2 scale;
    out vec2 vPos;
    out vec2 vUV;
    out vec2 vInk;
    void main(){
      vPos=position;
      vUV=uv;
      vInk=ink;
      gl_Position=vec4(position*scale,0.,1.);
    }`)
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform sampler2D atlas;
    in vec2 vPos;
    in vec2 vUV;
    in vec2 vInk;
    out vec4 color;
    void main(){
      float alpha=vInk.x;
      if(vInk.y>0.)alpha*=clamp(vInk.y+.5-length(vPos),0.,1.);
      color=texture(atlas,vUV)*alpha;
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null}
  gl.useProgram(program)
  const scale=gl.getUniformLocation(program,'scale')
  const buffer=gl.createBuffer()
  // Four unique corners per stamp. Share the two triangles' diagonal
  // through an immutable index buffer instead of streaming it twice.
  const capacity=192,stride=6
  const data=new Float32Array(capacity*4*stride)
  const indices=gl.createBuffer(),triangles=new Uint16Array(capacity*6)
  for(let i=0;i<capacity;i++){
    const k=i*4
    triangles.set([k,k+1,k+2,k,k+2,k+3],i*6)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.STREAM_DRAW)
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,2,gl.FLOAT,false,24,8*i)
  }
  const texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,2048,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const regions=new Map()
  let length=0
  function add(part,x,y,crop){
    const w=part.width,h=part.height
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,part)
    // Sample the interior of solid swatches so the full-screen wash
    // cannot bleed into the transparent padding at the sprite edges.
    const inset=w===8?3:0
    // Trim empty texels once. Keep each part's original pivot so the
    // rotating blades stay registered with the software renderer.
    const [l,top,width,height]=crop||[0,0,w,h]
    const uv=[(x+l+inset)/2048,(y+top+inset)/2048,(x+l+width-inset)/2048,(y+top+height-inset)/2048]
    if(crop)uv.push((2*l+width)/w-1,(2*top+height)/h-1,width/w,height/h)
    regions.set(part,uv)
  }
  function vertex(x,y,u,v,alpha,clip){
    data[length++]=x;data[length++]=y
    data[length++]=u;data[length++]=v
    data[length++]=alpha;data[length++]=clip
  }
  function stamp(part,r,x=0,y=0,angle=0,alpha=1,clip=0,h=r){
    if(alpha<.002||r<.05)return
    const region=regions.get(part)
    const u=region[0],v=region[1],s=region[2],t=region[3]
    const a=cos(angle),b=sin(angle)
    if(region.length>4){
      const dx=r*region[4],dy=h*region[5]
      x+=a*dx-b*dy;y+=b*dx+a*dy
      r*=region[6];h*=region[7]
    }
    const rx=r*a,ry=r*b,hx=-h*b,hy=h*a
    const x0=x-rx-hx,y0=y-ry-hy,x1=x+rx+hx,y1=y+ry+hy
    vertex(x0,y0,u,v,alpha,clip)
    vertex(x+rx-hx,y+ry-hy,s,v,alpha,clip)
    vertex(x1,y1,s,t,alpha,clip)
    vertex(x-rx+hx,y-ry+hy,u,t,alpha,clip)
  }
  function flush(w,h){
    gl.viewport(0,0,layer.width,layer.height)
    gl.uniform2f(scale,2/w,-2/h)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,length)
    gl.drawElements(gl.TRIANGLES,length/(stride*4)*6,gl.UNSIGNED_SHORT,0)
    length=0
  }
  function dispose(){
    gl.deleteBuffer(indices);gl.deleteBuffer(buffer);gl.deleteTexture(texture);gl.deleteProgram(program)
  }
  return {add,stamp,flush,dispose}
}


// A 36-tooth main wheel and two 12-tooth pinions. The stop positions
// are shared by the ratchet animation and the sound, even on a slow frame.
function createVault(release,complete){
  const bed=find('#garden-bed')
  const asset=new URL('art/garden-emblem.webp',document.currentScript.src)
  const unit=x=>clamp(x,0,1),ease=x=>{x=unit(x);return x*x*(3-2*x)}
  const tau=PI*2
  let layer,raf,link,batch,watch,measure,scheduled,restoreStage
  const face=new Image()
  face.src=asset.href
  const inlay=new Image()
  inlay.src=new URL('garden-inlay.webp',asset).href
  function cancel(){
    cancelAnimationFrame(raf)
    cancelAnimationFrame(scheduled)
    watch?.disconnect()
    batch?.dispose()
    layer?.remove()
    link?.remove()
    restoreStage?.()
    restoreStage=watch=measure=batch=link=layer=null
  }
  // Pre-render the engraved brass. All per-frame work is local to the tray.
  // These detached plates are rasterized once and repeatedly sampled
  // into the live layer. Keeping them in CPU memory avoids a synchronous
  // GPU readback for each new engraving on Chrome's first gate frame.
  const platePixels={willReadFrequently:true}
  function wheel(teeth){
    const image=document.createElement('canvas')
    const main=teeth===36
    image.width=image.height=main?512:208
    const g=image.getContext('2d',platePixels)
    g.translate(image.width/2,image.height/2)
    g.scale(image.width/250,image.height/250)
    const brass=g.createLinearGradient(-74,-92,83,90)
    ;['#6c370e','#ffdf83','#fff5bd','#b1712c','#68310f','#f9c665','#854716'].forEach((color,i)=>brass.addColorStop(i/6,color))
    function circle(r,fill,stroke,width=1){
      g.beginPath()
      g.arc(0,0,r,0,tau)
      if(fill){g.fillStyle=fill;g.fill()}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
    }
    const root=main?95:85,addendum=main?104:112
    g.beginPath()
    for(let i=0;i<teeth;i++){
      for(const [delta,r] of [[-.34,root],[-.19,addendum],[.19,addendum],[.34,root]]){
        const a=(i+delta)*tau/teeth
        g.lineTo(cos(a)*r,sin(a)*r)
      }
    }
    g.closePath()
    g.lineJoin='round'
    g.strokeStyle='#301602';g.lineWidth=5;g.stroke()
    g.fillStyle=brass;g.fill()
    g.strokeStyle='#ffe196';g.lineWidth=1.1;g.stroke()
    circle(root-3,'#3d1b09','#ffecac',1.5)
    circle(root-6,'#170f09',brass,2)
    g.save()
    for(let i=0;i<teeth;i++){
      if(main){
        g.fillStyle='#ffc86b'
        g.fillRect(-.75,80,1.5,i%3===0?8:4)
        if(i%3===0)g.fillRect(-1.6,85,3.2,3.2)
      }else if(i%2===0){
        g.fillStyle='#be8236'
        g.fillRect(-7,24,14,54)
        g.fillStyle='#f9d380';g.fillRect(-6,24,2,54)
      }
      g.rotate(tau/teeth)
    }
    g.restore()
    if(main){
      // A single ruby witness mark makes each ten-degree step legible.
      circle(79,'#221208',brass,3)
      g.save();g.translate(0,-86)
      circle(6,'#ae1c0b','#fff2ba',1.5)
      circle(3,'#ed4112')
      g.fillStyle='#fffcce';g.fillRect(-2,-3,2,2)
      g.restore()
      if(face.naturalWidth)g.drawImage(face,-78,-78,156,156)
      if(medals.atlas.naturalWidth){
        ;[[0,-33],[-30,17],[30,17]].forEach(([x,y],i)=>{
          g.drawImage(medals.atlas,i*240,0,240,240,x-26,y-26,52,52)
        })
      }
    }else{
      circle(36,'#352111',brass,9)
      circle(21,brass,'#140c06',3)
      g.fillStyle='#e84216';g.fillRect(-6,-76,12,43)
      g.fillStyle='#ffa764';g.fillRect(-6,-76,3,43)
      g.fillStyle='#532d0d';g.fillRect(-14,-3,28,6)
    }
    return image
  }
  function plate(size,paint){
    const surface=document.createElement('canvas')
    surface.width=surface.height=size
    const pen=surface.getContext('2d',platePixels)
    pen.translate(size/2,size/2)
    paint(pen,size/2)
    return surface
  }
  function lightStamp(g,r){
    const light=g.createRadialGradient(0,0,0,0,0,r)
    light.addColorStop(0,'#fffdea')
    light.addColorStop(.18,'#ffe99d')
    light.addColorStop(.48,'#ffae3080')
    light.addColorStop(1,'#ff8f1600')
    g.fillStyle=light
    g.fillRect(-r,-r,2*r,2*r)
  }
  function rays(g,r){
    const gradient=g.createRadialGradient(0,0,r*.2,0,0,r)
    gradient.addColorStop(0,'#ffe08a')
    gradient.addColorStop(.62,'#ffca6b5e')
    gradient.addColorStop(1,'#ffbb4100')
    g.fillStyle=gradient
    for(let i=0;i<84;i++){
      g.rotate(tau/84)
      g.globalAlpha=.16+Math.random()*.67
      const w=r*(.002+Math.random()*.037)
      g.beginPath()
      g.moveTo(0,0)
      g.lineTo(-w,r);g.lineTo(w,r)
      g.fill()
    }
  }
  // A matched pair of urushi doors. Gold wave combs, framing and rivets
  // are engraved just once. Only the door positions move at release.
  function panel(side){
    const door=document.createElement('canvas')
    door.width=442;door.height=738
    const g=door.getContext('2d',platePixels)
    const lacquer=g.createLinearGradient(0,0,60,732)
    ;['#080e19','#132639','#081522','#060e18','#381a12'].forEach((v,i)=>lacquer.addColorStop(i/4,v))
    g.fillStyle=lacquer;g.fillRect(0,0,442,738)
    if(inlay.naturalWidth){
      g.globalCompositeOperation='screen'
      g.globalAlpha=.79
      const w=inlay.naturalWidth*.5
      g.drawImage(inlay,side<0?0:w,0,w,inlay.naturalHeight,0,483,442,216)
      g.globalAlpha=1
      g.globalCompositeOperation='source-over'
    }
    if(side<0){g.translate(442,0);g.scale(-1,1)}
    const gold=g.createLinearGradient(0,0,0,738)
    ;['#673615','#ffe49f','#bd7334','#fff6c3','#bd7334','#ffd17b','#60331b'].forEach((v,i)=>gold.addColorStop(i/6,v))
    g.strokeStyle=gold
    for(let j=0;j<7;j++){
      g.globalAlpha=.13+j*.057
      g.lineWidth=1.25
      g.beginPath()
      for(let x=-90+j%2*45;x<516;x+=90){
        for(let r=12;r<=41;r+=7){
          const y=35+j*30
          g.moveTo(x-r,y);g.arc(x,y,r,PI,tau)
        }
      }
      g.stroke()
    }
    g.globalAlpha=.45
    g.fillStyle=gold
    for(let j=0;j<1630;j++){
      const w=Math.random()**5*2.4+.48
      g.fillRect(Math.random()*442,Math.random()*738,w,w*.69)
    }
    g.globalAlpha=1
    const join=g.createLinearGradient(0,0,19,0)
    ;['#130907','#fbedb3','#6c3722','#a0481e','#4a160d','#130b08'].forEach((v,i)=>join.addColorStop(i/5,v))
    g.fillStyle=join;g.fillRect(0,0,19,738)
    g.fillStyle=gold
    g.fillRect(22,0,1,738);g.fillRect(30,0,2,738)
    for(let j=0;j<2;j++){
      g.lineWidth=j?1.2:3
      const p=j?44:38
      g.strokeRect(p,p,442-p*2,738-2*p)
    }
    for(const x of [56,386])for(const y of [57,681]){
      g.save();g.translate(x,y);g.rotate(PI*.25)
      g.fillRect(-7,-7,14,14)
      g.fillStyle='#3a2012';g.fillRect(-4,-4,8,8)
      g.restore()
    }
    return door
  }
  function pawl(g,r){
    // Spring-loaded brass catch, with a red enamel collar and a pivot screw.
    const brass=g.createLinearGradient(0,-21,0,21)
    ;['#582307','#cd893d','#ffedb0','#a45518','#351305'].forEach((v,i)=>brass.addColorStop(i/4,v))
    g.lineJoin='round'
    g.strokeStyle='#130d0a';g.lineWidth=7
    g.beginPath();g.moveTo(-r+6,0);g.lineTo(-r+32,-18);g.lineTo(r-24,-14)
    g.lineTo(r-24,14);g.lineTo(-r+32,18);g.closePath();g.stroke()
    g.fillStyle=brass;g.fill()
    g.fillStyle='#6d1209';g.fillRect(-23,-14,12,28)
    g.fillStyle='#f14b1c';g.fillRect(-23,-10,12,6)
    g.beginPath();g.arc(r-26,0,21,0,tau);g.stroke();g.fillStyle=brass;g.fill()
    g.fillStyle='#411f0c';g.fillRect(r-36,-3,21,6)
  }
  function gate(g,r){
    // The moon and the reflection stay upright inside a revolving bezel.
    g.beginPath();g.arc(0,0,r-2,0,tau);g.clip()
    if(moonPrint.naturalWidth){
      g.drawImage(moonPrint,-r,-1.38*r,r*2,r*3)
    }else{
      lightStamp(g,r*1.7)
      if(face.naturalWidth)g.drawImage(face,-r,-r,r*2,r*2)
    }
    for(const [width,color] of [[15,'#39230e'],[9,'#ffc85f'],[5,'#fff2b3']]){
      g.lineWidth=width
      g.strokeStyle=color;g.stroke()
    }
  }
  function resize(){
    if(!measure)return
    cancelAnimationFrame(scheduled)
    scheduled=requestAnimationFrame(()=>measure?.())
  }
  function start(once=false){
    const silentPrint=()=>contrastMode.matches||(!once&&quiet())
    if(silentPrint()||!bed.clientWidth||!bed.clientHeight||find('.garden-land').dataset.lid!=='open')return release()
    const socket=find('#garden-emblem'),full=find('#garden-full')
    const dial=socket.querySelector('.emblem-face')
    const make=cls=>{
      const el=document.createElement('canvas')
      el.className=cls
      el.setAttribute('aria-hidden','true')
      return el
    }
    let W,H,sx,sy,radius,reach,ratio,clock
    let t=0,prev,clicks=0,opened=false,covered=false
    let paused=false,voiced=false,phase=''
    // Do not spend the one-time reveal outside the visitor's viewport.
    // A switch between the modal and the pocket preserves the same clock.
    const gaze=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      const entry=entries[entries.length-1]
      paused=!entry.isIntersecting
      if(!paused)prev=undefined
    })
    gaze?.observe(bed)
    layer=make('garden-vault')
    if(localPixels.willReadFrequently&&window.WebGL2RenderingContext){
      try{batch=brassBatch(layer)}catch{batch=null}
      if(!batch)layer=make('garden-vault')
    }
    let ctx
    function software(){
      ctx=layer.getContext('2d',localPixels)
      if(!ctx){cancel();if(!opened)release();else complete();return false}
      return true
    }
    if(!batch&&!software())return
    if(batch)layer.addEventListener('webglcontextlost',event=>{
      if(event.target!==layer)return
      // Continue from the same tooth if iOS reclaims the graphics context.
      if(!layer||!batch)return
      const next=make('garden-vault')
      layer.replaceWith(next)
      layer=next
      batch=null
      if(software())measure()
    },{once:true})
    if(drag!=null)lift()
    rakeAt(null,false)
    const wasInert=stage.hasAttribute('inert')
    stage.setAttribute('inert','')
    bed.classList.add('opening-gate')
    restoreStage=()=>{
      gaze?.disconnect()
      clock?.cancel()
      dial.style.removeProperty('transform')
      bed.classList.remove('opening-gate','eclipsed')
      basin.eclipse(false)
      if(!wasInert)stage.removeAttribute('inert')
    }
    bed.appendChild(layer)
    // This strip reaches beyond the clipped bed, from the actual seal to
    // the centre. The seal is above the garden inline and below it in portrait.
    link=make('vault-link')
    const trail=link.getContext('2d',localPixels)
    measure=()=>{
      const box=bed.getBoundingClientRect(),seat=socket.getBoundingClientRect()
      if(!box.width||!box.height)return
      W=box.width;H=box.height
      radius=min(W*.258,H*.402)
      reach=Math.hypot(W,H)*.57
      sx=seat.left+seat.width/2-box.left-W/2
      sy=seat.top+seat.height/2-box.top-H/2
      ratio=min(batch?2:localPixels.willReadFrequently?1.5:2,window.devicePixelRatio||1,sqrt(800000/(W*H)))
      const w=ceil(W*ratio),h=ceil(H*ratio)
      if(layer.width!==w)layer.width=w
      if(layer.height!==h)layer.height=h
      if(ctx)ctx.setTransform(w/W,0,0,h/H,w/2,h/2)
      const host=full.open?full:find('.garden-land')
      const bounds=host.getBoundingClientRect()
      function project(node,x,y,width,height){
        Object.assign(node.style,{left:(x-bounds.left)+'px',top:(y-bounds.top)+'px',
          width:width+'px',height:height+'px'})
        if(node.parentNode!==host)host.appendChild(node)
      }
      if(link&&trail){
        const pad=ceil(radius*.76+14),x=min(sx,0)-pad,y=min(sy,0)-pad
        const width=ceil(abs(sx)+pad*2),height=ceil(abs(sy)+pad*2)
        const density=min(ratio,sqrt(420000/(width*height)))
        link.width=ceil(width*density);link.height=ceil(height*density)
        project(link,box.left+W/2+x,box.top+H/2+y,width,height)
        trail.setTransform(density,0,0,density,-x*density,-y*density)
      }
    }
    measure()
    if(window.ResizeObserver){
      watch=new ResizeObserver(resize)
      watch.observe(bed)
      watch.observe(socket)
    }
    const ring=wheel(36),pin=wheel(12)
    const housing=plate(512,(g,r)=>{
      g.drawImage(ring,-r,-r)
      g.globalCompositeOperation='destination-out'
      g.beginPath();g.arc(0,0,512*.305,0,tau);g.fill()
    })
    const glow=plate(192,lightStamp),fan=plate(570,rays)
    const leaf=plate(338,(g,r)=>{
      g.beginPath();g.arc(0,0,r,-PI/9,PI/9)
      g.quadraticCurveTo(r*.5,-r*.07,0,0)
      g.quadraticCurveTo(r*.52,-r*.43,r*cos(PI/9),-r*sin(PI/9))
      const enamel=g.createLinearGradient(0,0,r,r*.2)
      ;['#7e3818','#26160e','#a8753b','#2b190b','#110e09'].forEach((c,i)=>enamel.addColorStop(i/4,c))
      g.fillStyle=enamel;g.fill()
      g.strokeStyle='#f3c05b';g.lineWidth=2.4;g.stroke()
    })
    // Cut once, in the frame of the engraving. During the split only the
    // three translations and the common rotation change.
    const sectors=Array.from({length:3},(_,i)=>plate(404,(g,r)=>{
      const a=-i*tau/3-PI/2
      g.beginPath();g.moveTo(0,0);g.arc(0,0,r,a-PI/3-.003,a+PI/3+.003)
      g.closePath();g.clip()
      g.drawImage(ring,-r/.613,-r/.613,r*2/.613,r*2/.613)
    }))
    let sceneReady=false
    const scene=document.createElement('canvas')
    function loadScene(){
      scene.width=496;scene.height=744
      scene.getContext('2d',platePixels).drawImage(moonPrint,0,0,496,744)
      batch?.add(scene,898,1303)
      sceneReady=true
    }
    const doors=[panel(-1),panel(1)],catchPlate=plate(180,pawl)
    const colors=['#120f13','#fff6b4','#ffad40'],pigments=colors.slice()
    if(batch){
      batch.add(doors[0],1,1303);batch.add(doors[1],448,1303)
      // Keep the tooth tips, spring edges and their antialiasing, but
      // leave the transparent margins out of every rotating quad.
      batch.add(catchPlate,1220,991,[0,61,180,58])
      if(moonPrint.naturalWidth)loadScene()
      const rim=[34,34,444,444]
      batch.add(ring,1,1,rim);batch.add(housing,517,1,rim)
      batch.add(fan,1033,1);batch.add(leaf,1607,1,[164,84,174,170])
      const bounds=[[23,0,358,205],[0,97,206,307],[198,97,206,307]]
      sectors.forEach((part,i)=>batch.add(part,725+408*i,576,bounds[i]))
      batch.add(pin,725,990,[5,5,198,198]);batch.add(glow,940,990)
      pigments.forEach((color,i)=>{
        const chip=plate(8,g=>{g.fillStyle=color;g.fillRect(-4,-4,8,8)})
        batch.add(chip,1140+i*12,990)
        pigments[i]=chip
      })
    }
    let print,painted=false,lastCap=-10
    function engrave(){
      print=plate(min(720,max(370,ceil(min(W,H)*.444*.766*ratio*2))),gate)
      painted=!!moonPrint.naturalWidth
      batch?.add(print,1,576)
    }
    // Upload the central print with the engravings, away from the split.
    // A late image can still replace the fallback during the performance.
    engrave()
    const sparks=Array.from({length:100},()=>[Math.random()*tau,.38+Math.random()*.75,.45+Math.random()*1.5])
    function stamp(part,r,x=0,y=0,angle=0,alpha=1,clip=0,h=r){
      if(alpha<.002||r<.05)return
      if(batch){batch.stamp(part,r,x,y,angle,alpha,clip,h);return}
      ctx.globalAlpha=unit(alpha)
      if(!angle){ctx.drawImage(part,x-r,y-h,2*r,2*h);return}
      ctx.save()
      ctx.translate(x,y);ctx.rotate(angle)
      if(part===leaf)ctx.drawImage(part,164,84,174,170,-r*5/169,-r*85/169,r*174/169,r*170/169)
      else ctx.drawImage(part,-r,-r,2*r,2*r)
      ctx.restore()
    }
    function flat(index,x,y,w,h,alpha){
      if(batch)batch.stamp(pigments[index],w/2,x+w/2,y+h/2,0,alpha,0,h/2)
      else{ctx.globalAlpha=unit(alpha);ctx.fillStyle=colors[index];ctx.fillRect(x,y,w,h)}
    }
    let previousTrail
    function focus(k){
      if(!link||!trail)return
      if(k>=1){link.remove();link=null;return}
      // As soon as the last ember fits inside the gate, composite the
      // whole braid in the existing pass. Keep the outside layer available
      // in case the visitor changes camera during those first 605 ms.
      const tail=1-ease(k*1.16-11*.014),pad=radius*.74+13
      const inside=abs(sx)*tail+pad<=W/2&&abs(sy)*tail+pad<=H/2
      if(link.hidden!==inside)link.hidden=inside
      if(!inside&&previousTrail)trail.clearRect(...previousTrail)
      const opacity=1-ease((k-.84)/.16)
      let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
      for(let j=0;j<12;j++){
        const u=ease(k*1.16-j*.014),spread=sin(u*PI)*radius*.74
        const size=2+10*(1-j/12),strength=(1-j/12)*opacity
        for(let i=0;i<3;i++){
          const a=i*tau/3+u*tau
          const x=sx*(1-u)+cos(a)*spread,y=sy*(1-u)+sin(a)*spread
          if(inside)stamp(glow,size,x,y,0,strength)
          else{
            left=min(x,left);top=min(y,top);right=max(x,right);bottom=max(y,bottom)
            trail.globalAlpha=strength
            trail.drawImage(glow,x-size,y-size,2*size,2*size)
          }
        }
      }
      if(!inside)previousTrail=[left-15,top-15,right-left+30,bottom-top+30]
    }
    // Both views of the print share these coordinates. As the doors part
    // the bird stays registered, including on a portrait-to-landscape turn.
    function landscape(alpha,limit=0){
      if(ctx&&limit){
        ctx.save()
        ctx.beginPath();ctx.arc(0,0,limit,0,tau);ctx.clip()
      }
      stamp(scene,pictureRadius,0,pictureOffset,0,alpha,limit,pictureRadius*1.5)
      if(ctx&&limit)ctx.restore()
    }
    let pictureRadius=0,pictureOffset=0
    function aperture(r,theta,opening,alpha,lift){
      if(alpha<=.002)return
      const size=r*.766
      if(!lift){stamp(ring,1.25*r,0,0,theta,alpha);return}
      if(pictureRadius&&sceneReady)landscape(alpha,size)
      else stamp(print,size,0,0,0,alpha)
      if(opening<1){
        if(ctx){ctx.save();ctx.beginPath();ctx.arc(0,0,size,0,tau);ctx.clip()}
        for(let i=0;i<9;i++){
          const a=i*tau/9+theta+opening*.75
          stamp(leaf,size*1.02,size*opening*cos(a),size*opening*sin(a),a+opening*.82,alpha,size)
        }
        if(lift<1)for(let i=0;i<3;i++){
          const a=-i*tau/3-PI/2+theta
          stamp(sectors[i],size,cos(a)*size*lift,sin(a)*size*lift,theta,alpha,size)
        }
        if(ctx)ctx.restore()
      }
      stamp(housing,1.25*r,0,0,theta,alpha)
    }
    const times=[720,922,1117,1305,1482,1656,1821,1974,2116,2247,2370,2560]
    function toothAngle(ms,n){
      const stop=n?times[n-1]:605
      const advance=n===times.length?0:ease(((ms-stop)/(times[n]-stop)-.36)/.64)
      const kick=n?sin((ms-stop)*.055)*Math.exp(-(ms-stop)/35):0
      return (n+advance+.07*kick)*tau/36
    }
    const splitAt=ms=>ease((ms-2710)/760)
    const capEnd=3480
    // Move the lid seal on its own layer. Sample the ratchet spring more
    // finely than the display, then correct only if the ceremony clock
    // actually slips (background tab, camera switch or slow frame).
    function wind(){
      const keys=[{transform:'rotate(0rad)',offset:0}]
      let n=0
      for(let ms=640;ms<=capEnd;ms+=8){
        if(n<times.length&&ms>=times[n])n++
        const a=toothAngle(ms,n)+splitAt(ms)*tau*2/3
        keys.push({transform:'rotate('+a+'rad)',offset:ms/capEnd})
      }
      return dial.animate(keys,{duration:capEnd,fill:'both'})
    }
    let compositor=localPixels.willReadFrequently&&!!dial.animate
    function frame(now){
      if(silentPrint()){
        cancel()
        if(!opened)release()
        else complete()
        return
      }
      // No sound backlog after a pause. A tooth always reaches its stop
      // on the frame that fires its contact sound.
      if(document.hidden||paused){
        if(clock&&clock.playState==='running')clock.pause()
        prev=undefined;raf=requestAnimationFrame(frame);return
      }
      if(prev!==undefined)t+=clamp(now-prev,0,110)
      prev=now
      const hit=clicks<times.length&&t>=times[clicks]
      if(hit){
        sound({name:'gear',index:clicks%3,pan:clicks%2?.26:-.26})
        clicks++
      }
      const last=clicks?times[clicks-1]:605
      const theta=toothAngle(t,clicks)
      const enter=ease((t-210)/425),split=splitAt(t)
      const opening=ease((t-3320)/920)
      const flare=sin(ease((t-3940)/1080)*PI),fade=1-ease((t-5390)/810)
      const next=t<635?'arrive':t<2710?'wind':t<3320?'split':t<4220?'iris':t<5120?'doors':'moon'
      if(next!==phase){phase=next;layer.dataset.phase=phase}
      if(!painted&&moonPrint.naturalWidth)engrave()
      if(t>=2710&&!opened){
        opened=true
        release()
      }
      // Release the paper only after the iris has dissolved. The scroll
      // and its impression are now the final beat, paced by this same clock.
      if(t>=6200){cancel();complete();return}
      if(t>=3980&&!voiced){
        voiced=true
        sound({name:'breath'})
      }
      // Turn the actual assembled seal on its hinge plane. Its mount,
      // engraved rim and coin sockets now stay aligned in both cameras.
      const capAngle=theta+split*tau*2/3
      if(t<capEnd){
        if(compositor&&!clock){
          try{clock=wind()}catch{compositor=false}
        }
        if(clock){
          if(abs((clock.currentTime||0)-t)>9)clock.currentTime=t
          if(clock.playState==='paused')clock.play()
        }else if(abs(capAngle-lastCap)>.001){
          lastCap=capAngle
          dial.style.transform='rotate('+capAngle+'rad)'
        }
      }else if(lastCap!==0){
        clock?.cancel()
        clock=null
        lastCap=0
        dial.style.removeProperty('transform')
      }
      // Only cull the bed once the moving sky completely covers it.
      // Water and sound keep their shared clock throughout the eclipse.
      const shade=ease(t/595)*fade
      if(covered!==(shade===1)){
        covered=shade===1
        bed.classList.toggle('eclipsed',covered)
        basin.eclipse(covered)
      }
      const plateExit=ease((t-4210)/720)
      const doorsOpen=ease((t-4170)/970)
      const extent=min(W,H)
      // The print sits behind both doors. The lathe opens first. Once the
      // blades are clear, the doors slide off the torii, leaving the gift.
      if(!sceneReady&&moonPrint.naturalWidth&&doorsOpen>0)loadScene()
      if(ctx&&shade<1)ctx.clearRect(-W/2,-H/2,W,H)
      const span=min(W,H*1.06)
      if(doorsOpen>0){
        if(sceneReady){
          const initial=.448*extent*.766
          pictureRadius=initial+(max(span*.5,H/3)-initial)*doorsOpen
          pictureOffset=initial*.12*(1-doorsOpen)
          landscape(fade)
        }else flat(0,-W/2,-H/2,W,H,shade)
      }
      const offset=doorsOpen*span*.5
      if(offset<W*.5){
        const width=max(W*.5,H*.48)
        for(let j=0;j<2;j++){
          const side=j===0?-1:1
          stamp(doors[j],width*.5,side*(width*.5+offset-.32),0,0,shade,0,H*.5)
        }
      }
      const r=radius*(.36+.64*enter)+(extent*.448-radius)*opening
      const presence=enter*(1-plateExit)
      if(presence>0){
        stamp(fan,min(reach,r*1.94),0,0,t*.000061,presence*(.22+.42*flare))
        stamp(glow,r*1.36,0,0,0,presence*(.7+.26*flare))
      }
      const depart=ease((t-2770)/590)
      const releaseAngle=theta+opening*tau/3
      for(const side of [-1,1]){
        const x=side*(radius*4/3+(1-enter)*W*.45+depart*W*.42)
        stamp(pin,radius*1.25/3,x,0,PI/12-3*releaseAngle,enter*(1-depart))
      }
      aperture(r*(1+.31*plateExit),releaseAngle,opening,presence,split)
      // Three spring catches pull back in succession at the fourth,
      // eighth and twelfth contacts, matching the three seated seals.
      for(let i=0;i<3;i++){
        const a=-PI/2+i*tau/3
        const power=unit((clicks-i*4)/4)
        const pull=ease((t-times[i*4+3])/255)
        const distance=r*(1.165+pull*.435+.4*(1-enter)+.28*depart)
        const contact=clicks&&clicks<=4*(i+1)&&clicks>4*i?Math.exp(-(t-last)/82):0
        stamp(catchPlate,r*.266,distance*cos(a),distance*sin(a),a-.074*contact,presence*(1-depart))
        stamp(glow,r*(.15+.15*pull),cos(a)*r*.975,sin(a)*r*.975,0,(power*.87+contact*.78)*presence*(1-split))
      }
      if(clicks&&t<2750){
        const flash=.94*Math.exp(-(t-last)/86)
        const dir=clicks%2?-1:1
        stamp(glow,r*.37,r*dir,0,0,flash)
      }
      // Keep the opening itself clear. Light only catches the inner rim
      // and the two separating door edges, after the blades have moved.
      if(flare>0){
        for(const side of [-1,1]){
          const x=side*max(r*.73,offset)
          stamp(glow,r*.45,x,0,0,flare*.98)
          stamp(glow,r*.66,x,0,0,flare,0,r*.042)
        }
        stamp(glow,r*1.36,0,0,0,flare*.23)
      }
      for(const [angle,speed,size] of sparks){
        const b=angle+t*.00046*speed+opening*speed
        const d=radius*(1.11+.16*sin(t*.001+angle*12))+opening*reach*speed*.52
        const x=cos(b)*d,y=sin(b)*d-opening*H*.13
        const alpha=enter*fade*(.59+.39*cos(angle*4+t*.005))
        if(size>1.76)stamp(glow,4+flare*5,x,y,0,alpha)
        else flat(size>1.3?1:2,x,y,size,size*(1+flare*2),alpha)
      }
      focus(t/605)
      batch?.flush(W,H)
      raf=requestAnimationFrame(frame)
    }
    raf=requestAnimationFrame(frame)
  }
  return {start,cancel,resize}
}



// Hotaru follow paths in the photograph, so the same lights are still
// there when the camera moves in. Only rasterize the visible window.
function createFireflies(host){
  const bed=find('#garden-bed')
  let field,overlay,pearl,gold,view,width,height,x0,y0,w,h
  let raf=0,last=0,clock=0
  // A few sheltered lights along the water's edge and a loose arc over
  // the sand. Give the wheel and the bamboo lip room in both crops.
  const lights=[
    [.08,.29],[.19,.18],[.35,.32],[.54,.14],[.16,.49],[.42,.57],
    [.24,.73],[.06,.87],[.51,.86],[.62,.67],[.83,.84],[.94,.60],
    [.65,.17],[.74,.09],[.87,.16],[.91,.33],[.69,.38],[.80,.46],[.91,.50]
  ].map(([x,y],i)=>({x,y,phase:i*2.4,speed:.66+((i*7)%11)*.068,depth:.69+(i*3%7)*.08}))
  function spark(colors){
    const sprite=document.createElement('canvas')
    sprite.width=sprite.height=80
    const g=sprite.getContext('2d',localPixels)
    if(!g)return sprite
    const glow=g.createRadialGradient(40,40,0,40,40,40)
    for(const [at,c] of colors)glow.addColorStop(at,c)
    g.fillStyle=glow
    g.fillRect(0,0,80,80)
    return sprite
  }
  const water=find('#garden-water'),veil=find('.garden-dusk'),full=find('#garden-full')
  let pool,base,tint,glass,frame,composite=false,cachedSand=-1
  const patches=lights.map(()=>({x:0,y:0,w:0,h:0}))
  let patchCount=0
  // In a close-up, blending the entire enlarged photograph, sand, water,
  // night wash and lights separately costs more than the simulation.
  // Cache the two static passes in camera pixels and reuse the live basin.
  function focus(on,draw=true){
    if(!on){
      if(composite){
        stage.classList.remove('projected-night')
        glass.remove()
        basin.illuminate(null)
        composite=false
        if(draw&&w&&h)paint()
      }
      return
    }
    if(composite)return
    glass=glass||document.createElement('canvas')
    base=base||document.createElement('canvas')
    tint=tint||document.createElement('canvas')
    frame=glass.getContext('2d',{alpha:false})
    if(!frame)return
    // Match the display grid on phones to avoid filtering a second time.
    const density=min(2,window.devicePixelRatio||1,sqrt(950000/(w*h)))
    const cw=ceil(w*density),ch=ceil(h*density)
    const dx=cw/w,dy=ch/h
    for(const layer of [glass,base]){
      layer.width=cw
      layer.height=ch
    }
    const g=base.getContext('2d',{alpha:false})
    const wash=tint.getContext('2d')
    if(!g||!wash)return
    g.drawImage(photo,-x0*dx,-y0*dy,width*dx,height*dy)
    g.drawImage(canvas,-x0*dx,-y0*dy,width*dx,height*dy)
    g.drawImage(veil.firstElementChild,-x0*dx,-y0*dy,width*dx,height*dy)
    const fraction=key=>parseFloat(water.style[key])/100
    pool=[(width*fraction('left')-x0)*dx,(height*fraction('top')-y0)*dy,
      width*fraction('width')*dx,height*fraction('height')*dy]
    if(!pool.every(Number.isFinite))return
    // Tint a water-sized patch. For a source-over wash T and coverage a,
    // T(a*water + (1-a)*photo) = a*T(water) + (1-a)*T(photo).
    // This leaves all the original ripples and translucent reflections.
    tint.width=water.width;tint.height=water.height
    wash.drawImage(veil.firstElementChild,
      -fraction('left')*water.width/fraction('width'),-fraction('top')*water.height/fraction('height'),
      water.width/fraction('width'),water.height/fraction('height'))
    basin.illuminate(tint)
    frame.drawImage(base,0,0)
    patchCount=0
    glass.className='night-camera'
    glass.setAttribute('aria-hidden','true')
    Object.assign(glass.style,{left:x0+'px',top:y0+'px',width:w+'px',height:h+'px'})
    cachedSand=sandRevision
    host.after(glass)
    stage.classList.add('projected-night')
    composite=true
    if(draw)paint()
  }
  function crop(camera){
    focus(false,false)
    view=camera
    if(!overlay)return
    // The stage can be over 4000px across in close-up. Clip before
    // allocating a backing store, including after a device rotation.
    width=view?.width||host.clientWidth
    height=view?.height||host.clientHeight
    if(!width||!height)return
    x0=view?.x||0;y0=view?.y||0
    w=view?.w||width;h=view?.h||height
    const scale=min(window.devicePixelRatio||1,1.5,sqrt(480000/(w*h)))
    const cw=ceil(w*scale),ch=ceil(h*scale)
    if(field.width!==cw)field.width=cw
    if(field.height!==ch)field.height=ch
    Object.assign(field.style,{left:x0+'px',top:y0+'px',width:w+'px',height:h+'px'})
    overlay.setTransform(cw/w,0,0,ch/h,-x0*cw/w,-y0*ch/h)
    sync()
  }
  function paint(){
    if(!w||!h)return
    const ink=composite?frame:overlay
    if(composite){
      ink.setTransform(1,0,0,1,0,0)
      // Restore only moving water and the previous glows. A single full
      // camera-sized copy can cost more than the entire hydraulic model.
      for(let i=0;i<patchCount;i++){
        const {x,y,w,h}=patches[i]
        ink.drawImage(base,x,y,w,h,x,y,w,h)
      }
      patchCount=0
      const left=max(0,floor(pool[0])-2),top=max(0,floor(pool[1])-2)
      const rw=min(glass.width,ceil(pool[0]+pool[2])+2)-left
      const rh=min(glass.height,ceil(pool[1]+pool[3])+2)-top
      ink.drawImage(base,left,top,rw,rh,left,top,rw,rh)
      ink.drawImage(water,...pool)
      const dx=glass.width/w,dy=glass.height/h
      ink.setTransform(dx,0,0,dy,-x0*dx,-y0*dy)
    }else ink.clearRect(x0,y0,w,h)
    const span=min(width,height),zoom=clamp(sqrt(span/340),.86,1.66)
    for(const light of lights){
      const {phase:p,speed,depth}=light
      const a=clock*speed+p
      const x=light.x*width,y=(width>height&&light.x>.64&&light.y<=.5?light.y+.22:light.y)*height
      const size=zoom*depth,range=span*.038*depth
      const pad=range*1.8+size*38
      if(x<x0-pad||y<y0-pad||x>x0+w+pad||y>y0+h+pad)continue
      // Individual flashes brighten quickly, hang, then die away. There
      // is a faint ember between flashes, with no saturated red centre.
      const phase=a*1.99+.78*cos(a*.81)
      const pulse=(.5+.5*sin(phase+.22*sin(phase)))**2
      const intensity=.19+.8*pulse
      const px=x+range*(sin(a*1.26)+.37*sin(a*2.39))
      const py=y+range*(.83*cos(a*1.47)+.42*cos(a*2.63))
      // The dust is sampled along the insect's earlier path. Slower
      // turns gather gold, faster sweeps draw it out into a loose wake.
      const radius=(13+9*pulse)*size
      let l=px-radius,t=py-radius,rgt=px+radius,btm=py+radius
      for(let j=1;j<=7;j++){
        const age=j*.111,angle=a-age*speed,twist=p+j*7.3
        const u=x+range*(sin(angle*1.26)+.37*sin(angle*2.39))+size*age*6*cos(twist)
        const v=y+range*(.83*cos(angle*1.47)+.42*cos(angle*2.63))+size*age*(9+4*sin(twist))
        const r=(1.55+1.95*abs(sin(twist+clock*2.7)))*size
        ink.globalAlpha=(1-age)*(.44+.48*pulse)*(.74+.25*sin(twist+clock*3.1))
        l=min(l,u-r);t=min(t,v-r);rgt=max(rgt,u+r);btm=max(btm,v+r)
        ink.drawImage(gold,u-r,v-r,r*2,r*2)
      }
      if(composite){
        const dx=glass.width/w,dy=glass.height/h
        const x=max(0,floor((l-x0)*dx)-1),y=max(0,floor((t-y0)*dy)-1)
        const right=min(glass.width,ceil((rgt-x0)*dx)+1),bottom=min(glass.height,ceil((btm-y0)*dy)+1)
        if(right>x&&bottom>y){
          const patch=patches[patchCount++]
          patch.x=x;patch.y=y;patch.w=right-x;patch.h=bottom-y
        }
      }
      ink.globalAlpha=intensity
      ink.drawImage(pearl,px-radius,py-radius,2*radius,2*radius)
    }
    ink.globalAlpha=1
  }
  function drift(now){
    raf=0
    // A real rake always gets the interactive layers back before a stroke
    // reaches the screen. Rebuild only once the loose grains have settled.
    if(composite&&(cachedSand!==sandRevision||movingSand()))focus(false,false)
    else if(!composite&&canProject())focus(true,false)
    if(last)clock+=min(.08,(now-last)/1000)
    last=now
    paint()
    if(!quiet())raf=requestAnimationFrame(drift)
  }
  const movingSand=()=>drag!=null||dirty||loose.size||circles||wash||dustFrame
  function canProject(){
    return veil.classList.contains('lit')&&bed.classList.contains('night-set')&&
      water.style.width&&photo.naturalWidth&&!movingSand()&&!quiet()&&
      (view?.close||(!view&&!full.open))
  }
  function sync(){
    if(!overlay||!w||!h)return
    const on=garden.classList.contains('firefly-hour')
    const show=on&&stage.classList.contains('live')&&
      !document.hidden&&!bed.classList.contains('eclipsed')&&!contrastMode.matches
    // Leave a single still frame behind an open invitation. Dismantling
    // it here would reveal four live layers under the moving parchment.
    if(show||!on||contrastMode.matches)focus(show&&canProject())
    if(!on&&glass){
      // Do not retain a zoomed camera's surfaces in daylight.
      glass=frame=base=tint=null
    }
    if(!show||quiet()){
      cancelAnimationFrame(raf)
      raf=last=0
      if(show)paint()
    }else if(!raf)raf=requestAnimationFrame(drift)
  }
  function prepare(){
    field=document.createElement('canvas')
    overlay=field.getContext('2d',localPixels)
    if(!overlay)return
    pearl=spark([[0,'#fffff2'],[.052,'#ffffe0'],[.080,'#fff6a9'],[.12,'#f7ed82db'],
      [.215,'#e1ef7492'],[.4,'#bddd6841'],[.68,'#a2ce5919'],[1,'#8ebd4c00']])
    gold=spark([[0,'#fffde4'],[.21,'#fff6b1'],[.34,'#ffc344dc'],[.56,'#ff9e2450'],[1,'#ff840000']])
    host.appendChild(field)
    crop(view)
    if(window.ResizeObserver)new ResizeObserver(()=>{if(!view)crop()}).observe(host)
    else window.addEventListener('resize',()=>{if(!view)crop()})
    const state=new MutationObserver(sync)
    for(const el of [garden,stage,bed,veil,document.documentElement])state.observe(el,{attributes:true,attributeFilter:['class']})
    document.addEventListener('visibilitychange',sync)
    contrastMode.addEventListener?.('change',sync)
  }
  return {prepare,crop}
}



// Preserve the distinction between finding, lifting and actually seating a
// crest. Only the last step advances the clasp or unlocks the invitation.
function installClasp(){
  const lock=find('#garden-emblem'),face=find('.emblem-face')
  const seats=Array.from(garden.querySelectorAll('.emblem-seat'))
  const night=find('.garden-fireflies'),cabinet=find('.retreat-cabinet')
  const help=find('#garden-help'),instruction='Rake the gold glints. Tap each crest to collect it or hold to bury it. All three open the Moon Gate.'
  const flights=new Map(),docked=new Set()
  let clickTimer,cranking
  const swarm=createFireflies(night)
  const action=find('#garden-action')
  const vault=createVault(unlock,complete)
  let performing=false,played=false,collectTimer
  // Keep the number that reached the lock separate from those in flight.
  // The engraved control works even when a finger covers a tiny coin.
  function update(){
    const left=discovered.size-claimed.size
    const done=docked.size===3
    const busy=performing||done&&lock.disabled
    const label=busy?'Opening…':done?(played?'Replay':'Play gate'):left?'Collect '+left:''
    if(action.textContent!==label)action.textContent=label
    action.setAttribute('aria-label',busy?'Opening the Moon Gate':done?(played?'Replay the Moon Gate':'Play the Moon Gate once'):
      'Collect '+left+' visible crest'+(left===1?'':'s'))
    action.hidden=!label||done&&contrastMode.matches
    action.disabled=busy
    const value=docked.size+' / 3 crests'
    if(count.textContent!==value)count.textContent=value
  }
  function complete(){
    performing=false
    lock.disabled=false
    help.textContent='Save The Moon Gate in your invitation. Tap the emblem to change the light.'
    presentLetter()
    update()
  }
  function openGate(once=false){
    if(performing||docked.size!==3)return
    clearTimeout(clickTimer)
    cranking?.cancel()
    performing=true
    lock.disabled=true
    played=once||!quiet()
    update()
    if(played)vault.start(once)
    else unlock()
  }
  action.onclick=()=>{
    if(performing||drag!=null)return
    if(docked.size===3){
      // A single requested playback never changes the visitor's motion settings.
      const bed=find('#garden-bed'),area=bed.getBoundingClientRect()
      if(area.top<70||area.bottom>innerHeight)bed.scrollIntoView({block:'center',behavior:'instant'})
      openGate(true)
      return
    }
    clearTimeout(collectTimer)
    const remaining=Array.from(discovered).filter(i=>!claimed.has(i))
    function seatNext(){
      const i=remaining.shift()
      if(discovered.has(i)&&!claimed.has(i))pick(i)
      if(remaining.length)collectTimer=setTimeout(seatNext,quiet()?0:265)
    }
    seatNext()
  }
  const mix=(a,b,k)=>a+(b-a)*k
  const ease=t=>t*t*(3-2*t)
  const unit=x=>clamp(x,0,1)
  // A close-up can be several thousand pixels wide. WebKit otherwise
  // multiplies the backdrop and repaints a second fog layer on each ripple.
  function twilight(){
    function wash(g,x,y,stops){
      g.save()
      g.translate(x,y)
      const rx=max(x,1-x)*Math.SQRT2,ry=max(y,1-y)*Math.SQRT2
      g.scale(rx,ry)
      const grad=g.createRadialGradient(0,0,0,0,0,1)
      for(const [t,color] of stops)grad.addColorStop(t,color)
      g.fillStyle=grad
      g.fillRect(-1,-1,2,2)
      g.restore()
    }
    const veil=find('.garden-dusk'),plate=document.createElement('canvas')
    const brush=plate.getContext('2d',localPixels)
    if(!brush)return
    let painted
    function lightBed(){
      if(!photo.naturalWidth||painted===photo.currentSrc)return
      const w=plate.width=photo.naturalWidth===photo.naturalHeight?240:368
      const h=plate.height=Math.round(w*photo.naturalHeight/photo.naturalWidth)
      brush.scale(w,h)
      brush.drawImage(photo,0,0,1,1)
      // Preserve the CSS treatment as a fallback for an external photo
      // that cannot be read, or a browser that restricts pixel access.
      let tint
      try{tint=brush.getImageData(0,0,w,h)}
      catch{
        veil.classList.remove('lit')
        veil.style.mixBlendMode=''
        night.classList.remove('lit')
        plate.remove()
        painted=null
        return
      }
      wash(brush,.78,.32,[[0,'#edc79d'],[.31,'#8092b4'],[.62,'#415484'],[1,'#1b2c52']])
      const shade=brush.getImageData(0,0,w,h).data
      brush.clearRect(0,0,1,1)
      const grad=brush.createLinearGradient(0,0,.70,.255)
      grad.addColorStop(0,'#2435713d');grad.addColorStop(1,'#24357100')
      brush.fillStyle=grad;brush.fillRect(0,0,1,1)
      wash(brush,.79,.34,[[0,'#ffe2a61c'],[.32,'#ffe2a600']])
      const fog=brush.getImageData(0,0,w,h).data,p=tint.data
      // Factor the common light transmission out of the three channels.
      // Ordinary source-over then reproduces the two washes on the photo.
      // Fine detail, grooves and moving water pass through the translucent
      // layer, with only the local colour cast sampled at this coarse scale.
      for(let i=0;i<p.length;i+=4){
        const base=min(shade[i],shade[i+1],shade[i+2])
        const glow=fog[i+3]/255,through=(1-glow)/255
        const alpha=1-base*through
        for(let c=i;c<i+3;c++)p[c]=(p[c]*(shade[c]-base)*through+fog[c]*glow)/alpha
        p[i+3]=255*alpha
      }
      brush.putImageData(tint,0,0)
      painted=photo.currentSrc
      if(!plate.parentNode)veil.appendChild(plate)
      veil.style.mixBlendMode='normal'
      veil.classList.add('lit')
      night.classList.add('lit')
    }
    photo.addEventListener('load',lightBed)
    lightBed()
  }
  let prepared=false
  function prepareNight(){
    if(prepared)return
    prepared=true
    if(localPixels.willReadFrequently)twilight()
    swarm.prepare()
  }
  // Use the time between pickups, away from the teeth and iris animation.
  garden.addEventListener('garden-reveal',()=>{
    if(window.requestIdleCallback)window.requestIdleCallback(prepareNight,{timeout:800})
    else setTimeout(prepareNight,90)
  },{once:true})
  const bed=find('#garden-bed')
  let exposure
  function dusk(on){
    if(on)prepareNight()
    clearTimeout(exposure)
    bed.classList.toggle('night-set',on&&(quiet()||bed.classList.contains('eclipsed')))
    if(on&&!bed.classList.contains('night-set'))exposure=setTimeout(()=>bed.classList.add('night-set'),1960)
    garden.classList.toggle('firefly-hour',on)
    lock.setAttribute('aria-pressed',on)
    lock.title=on?'Return to daylight':'Bring back the fireflies'
  }
  // Bite, back off, advance twice, then catch. Match the four contacts
  // at 15, 64, 168 and 262 ms in the recording. The face returns exactly
  // to its indexed position, including after rapid changes of light.
  const stops=[[0,0,1],[15,-.13,.94],[64,.28,.97],[92,.21,.99],
    [168,.63,.975],[194,.55,1],[262,1,.95],[304,.92,1.015],[342,.94,1]]
  function wind(direction){
    cranking?.cancel()
    if(quiet()||!face.animate)return
    const keys=[...stops,[405,.75,.99],[554,-.04,1.01],[644,0,1]]
    cranking=face.animate(keys.map(([ms,a,scale])=>({
      transform:'rotate('+(a*direction*46)+'deg) scale('+scale+')',offset:ms/644,easing:'ease-in-out'
    })),{duration:644})
  }
  lock.onclick=()=>{
    if(lock.disabled||performing)return
    const on=!garden.classList.contains('firefly-hour')
    sound({name:'crank',pan:0})
    wind(on?1:-1)
    dusk(on)
  }
  function unlock(){
    const earned=!lock.classList.contains('unlocked')
    lock.classList.add('unlocked')
    if(!garden.querySelector('.garden-vault'))wind(1)
    sound({name:'unlock',index:2,pan:0})
    if(earned)dusk(true)
    if(!garden.querySelector('.garden-vault'))complete()
  }
  function dock(i){
    if(docked.has(i))return
    seats[i].classList.add('collected')
    docked.add(i)
    preparePrint()
    update()
    if(!document.hidden)sound({name:'dock',index:i,pan:(i===0?0:i===1?-.23:.23)})
    if(docked.size===3){
      news.textContent='Three crests in place. The Moon Gate is opening.'
      if(find('#garden-full').open)find('.retreat-hint').textContent='The Moon Gate is opening…'
      if(quiet())openGate()
      else clickTimer=setTimeout(()=>openGate(),210)
    }
  }
  function fly(i){
    const start=coins[i].getBoundingClientRect(),target=seats[i].getBoundingClientRect()
    if(quiet()||!medals.atlas.naturalWidth||!target.width)return dock(i)
    // Draw only the strip travelled by this coin. The holder moves with
    // the page and lives in the modal's top layer when full screen is open.
    const holder=find('#garden-full').open?find('#garden-full'):find('.garden-land')
    const bounds=holder.getBoundingClientRect()
    const ax=start.left+start.width/2-bounds.left,ay=start.top+start.height/2-bounds.top
    const bx=target.left+target.width/2-bounds.left,by=target.top+target.height/2-bounds.top
    const distance=Math.hypot(bx-ax,by-ay)
    const span=clamp(distance*.26,26,95)
    const dir=ax<bounds.width/2?1:-1
    const x0=max(0,min(ax,bx)-span-70),y0=max(0,min(ay,by)-135)
    const width=ceil(min(bounds.width,max(ax,bx)+span+70)-x0),height=ceil(min(bounds.height,max(ay,by)+80)-y0)
    const layer=document.createElement('canvas')
    const brush=layer.getContext('2d')
    if(!brush)return dock(i)
    const dpr=min(2,window.devicePixelRatio||1,sqrt(950000/(width*height)))
    layer.width=ceil(width*dpr)
    layer.height=ceil(height*dpr)
    layer.className='crest-trail'
    layer.setAttribute('aria-hidden','true')
    layer.style.cssText=`width:${width}px;height:${height}px;left:${x0}px;top:${y0}px`
    holder.appendChild(layer)
    brush.setTransform(dpr,0,0,dpr,-x0*dpr,-y0*dpr)
    const begin=performance.now(),duration=clamp(886+distance*.45,940,1280)
    const delay=310
    function crank(ms){
      for(let n=1;n<stops.length;n++){
        const [time,a,scale]=stops[n]
        if(ms>time)continue
        const [last,b,from]=stops[n-1],t=ease(unit((ms-last)/(time-last)))
        return [mix(b,a,t),mix(from,scale,t)]
      }
      return [.94,1]
    }
    let raf
    function stop(attach=true){
      cancelAnimationFrame(raf)
      layer.remove()
      flights.delete(i)
      if(attach)dock(i)
    }
    flights.set(i,stop)
    const mote=Array.from({length:60},()=>({
      after:Math.random()*.41,drift:Math.random()*2-1,twist:6*Math.random(),size:.52+Math.random()*1.44
    }))
    function point(k){
      const t=unit(k),u=ease(unit((t-.08)/.92)),bow=sin(PI*u)
      return [mix(ax,bx,u)+bow*span*dir,mix(ay,by,u)-sin(PI*t)*46]
    }
    function glow(x,y,r,strength){
      const light=brush.createRadialGradient(x,y,0,x,y,r)
      light.addColorStop(0,'#fff8db')
      light.addColorStop(.19,'#ffdd77dc')
      light.addColorStop(.54,'#ffae2390')
      light.addColorStop(1,'#ff970000')
      brush.globalAlpha=unit(strength)
      brush.fillStyle=light
      brush.fillRect(x-r,y-r,2*r,2*r)
    }
    function step(now){
      if(quiet()||document.hidden)return stop()
      const elapsed=max(0,now-begin)
      const t=max(0,(elapsed-delay)/duration)
      if(t>=1&&!docked.has(i))dock(i)
      if(t>=1.36)return stop()
      const [x,y]=point(t),pulse=sin(PI*min(t,1))
      brush.clearRect(x0,y0,width,height)
      brush.lineCap='round'
      // Three tapered strands separate as the coin crests its arc.
      for(let n=0;n<23;n++){
        const k=t-n*.014
        if(k<=0||k>1)continue
        const a=point(k),b=point(k-.014),weight=(23-n)/23
        for(let j=-1;j<=1;j++){
          const offset=p=>j*sin(PI*p)*sin(p*9+i)*9
          brush.beginPath()
          brush.moveTo(a[0]+offset(k),a[1])
          brush.lineTo(b[0]+offset(k-.014),b[1])
          brush.lineWidth=weight*(j===0?3.8:1.5)
          brush.globalAlpha=weight*.83
          brush.strokeStyle=j===0?'#ffe7a2':'#e49931'
          brush.stroke()
        }
      }
      for(const dust of mote){
        const k=t-dust.after
        if(k<0||k>1)continue
        const [u,v]=point(k),spread=6+dust.after*58
        const px=u+cos(dust.twist+k*3)*spread*dust.drift
        const py=v+sin(dust.twist+k*5)*spread+dust.after*8
        brush.globalAlpha=unit((1-dust.after*1.8)*(.7+.31*sin(28*t+dust.twist)))
        brush.fillStyle=dust.drift>0?'#fffae2':'#ffc752'
        brush.fillRect(px,py,dust.size,dust.size)
      }
      if(t<1){
        const [angle,zoom]=crank(elapsed)
        const spin=angle*(1-ease(unit(t*2.3)))
        const r=mix(start.width,target.width,ease(t))*.5*(1+pulse*.34)*zoom
        glow(x,y,r*1.69,.8)
        brush.save()
        brush.globalAlpha=1
        brush.translate(x,y)
        brush.rotate(dir*(.31*pulse+spin*1.67))
        brush.scale(1-.28*sin(PI*t)**2,1)
        brush.drawImage(medals.atlas,240*i,0,240,240,-r,-r,2*r,2*r)
        brush.restore()
        glow(x-r*cos(spin*2+.9)*.88,y-r*sin(spin*2+.9)*.88,14,max(pulse,abs(spin)))
        if(elapsed<delay){
          // The reflection travels around the milled rim with each stop.
          brush.beginPath()
          brush.arc(x,y,r*.92,-2.48+spin*2,-1.26+spin*2)
          brush.lineWidth=1.5
          brush.strokeStyle='#fff2a6'
          brush.stroke()
        }
      }else{
        const k=unit((t-1)/.36)
        glow(x,y,13+k*22,1-k)
        brush.beginPath()
        brush.arc(x,y,target.width*(.48+.53*k),0,PI*2)
        brush.strokeStyle='#ffedb9'
        brush.lineWidth=1.8-k
        brush.stroke()
      }
      raf=requestAnimationFrame(step)
    }
    step(begin)
  }
  function reframe(attach=true){
    for(const stop of flights.values())stop(attach)
    vault.resize()
  }
  function finish(attach=true){
    clearTimeout(collectTimer)
    reframe(attach)
    if(!attach)vault.cancel()
    else if(docked.size===3){
      clearTimeout(clickTimer)
      vault.cancel()
      if(!lock.classList.contains('unlocked'))unlock()
      else complete()
    }
  }
  find('#garden-shuffle').onclick=()=>{
    if(drag!=null||!spots)return
    finish(false)
    clearTimeout(clickTimer)
    help.textContent=instruction
    performing=played=false
    gift.hidden=true
    gift.classList.remove('new-scroll')
    cabinet.classList.remove('complete')
    if(find('#garden-full').open)find('.retreat-hint').textContent='Tap a crest to collect it. Hold to bury it.'
    lock.disabled=true
    dusk(false)
    lock.title='Collect all three crests'
    lock.classList.remove('unlocked')
    cranking?.cancel()
    claimed.clear()
    discovered.clear()
    docked.clear()
    crossed.clear()
    wideSpots=hidingPlaces(false)
    smallSpots=hidingPlaces(true)
    layoutCoins()
    seats.forEach((seat,i)=>{
      seat.classList.remove('collected')
      const coin=coins[i]
      coin.disabled=false
      coin.tabIndex=0
      coin.classList.remove('settled','found','claimed','covered')
      describe(i,'Uncover')
      medals.bury(i,true)
    })
    if(!quiet()&&face.animate)face.animate([{transform:'rotate(-60deg)'},{transform:'rotate(0deg)'}],{duration:590,easing:'ease-out'})
    if(find('#garden-full').open)garden.dispatchEvent(new Event('garden-reposition'))
    update()
    news.textContent='Three crests are hidden in new places. Your rake marks are still here.'
    sound('rake')
  }
  // Flight endpoints change with the view. Seat travelling coins once and
  // let the escapement keep its clock, including a pending start.
  window.addEventListener('resize',()=>reframe())
  function crop(camera){
    swarm.crop(camera)
    groveCamera?.crop(camera)
  }
  return {fly,finish,reframe,update,crop}
}
const clasp=installClasp()

// On WebKit the ornate front was re-rasterized with all of its gradients and
// filters at each angle. Cache the surface once. The hinge, catch and inside
// still use the original DOM geometry, with the same perspective and pin line.
function createProjection(tray){
  if(!window.CSS?.supports('-webkit-nbsp-mode','space'))return null
  const origin=document.currentScript.src
  const front=document.createElement('canvas'),layer=document.createElement('canvas')
  const ink=front.getContext('2d',localPixels),g=layer.getContext('2d',localPixels)
  if(!g||!ink)return null
  layer.className='box-projection'
  layer.setAttribute('aria-hidden','true')
  layer.hidden=true
  tray.append(layer)
  const asset=name=>{
    const image=new Image()
    image.decoding='async'
    image.src=new URL(name,origin).href
    return image
  }
  const art=asset('art/garden-falcon.webp'),logo=asset('art/fjpm-reverse.svg'),hasp=asset('art/garden-latch.webp')
  let width,height,density,overhang,ready=false,bottom=0
  function surface(){
    if(!width||!art.naturalWidth||!hasp.naturalWidth||(narrow.matches&&!logo.naturalWidth))return
    const w=width-16,h=height-16
    front.width=Math.round(width*density)
    front.height=Math.round(height*density)
    ink.scale(front.width/width,front.height/height)
    function rect(t,r1,r2,fill){
      ink.beginPath()
      if(ink.roundRect)ink.roundRect(t,t,width-2*t,height-2*t,[r1,r1,r2,r2])
      else ink.rect(t,t,width-2*t,height-2*t)
      ink.fillStyle=fill
      ink.fill()
    }
    rect(0,16,25,'#5d361d')
    rect(3,13,22,'#e4b678')
    rect(4,12,21,'#200f08')
    rect(7,11,18,'#ac7137')
    rect(8,10,17,'#130704')
    ink.save()
    ink.clip()
    ink.translate(8,8)
    const scale=narrow.matches?w/art.width:max(w/art.width,h/art.height)
    const x=art.width*scale,y=art.height*scale
    ink.drawImage(art,(w-x)/2,(h-y)*(narrow.matches?.42:.19),x,y)
    const gradient=ink.createLinearGradient(0,0,0,h)
    if(narrow.matches){
      gradient.addColorStop(.06,'#1a0903')
      gradient.addColorStop(.23,'#1a090300')
      gradient.addColorStop(.63,'#10070200')
      gradient.addColorStop(.78,'#100702')
    }else{
      gradient.addColorStop(.60,'#0c060500')
      gradient.addColorStop(1,'#0c060550')
    }
    ink.fillStyle=gradient
    ink.fillRect(0,0,w,h)
    if(narrow.matches){
      const mark=min(w*.84,h*.15*logo.width/logo.height)
      const tall=mark*logo.height/logo.width
      ink.globalAlpha=.88
      if('filter' in ink)ink.filter='sepia(1) saturate(1.7)'
      ink.drawImage(logo,(w-mark)/2,h*.105-tall/2,mark,tall)
      if('filter' in ink)ink.filter='none'
      ink.globalAlpha=1
    }
    ink.strokeStyle='#dcaf6980'
    ink.strokeRect(5,5,w-10,h-10)
    const gloss=ink.createLinearGradient(0,0,w,h*.42)
    for(const [p,c] of [[0,'#fff6ce1c'],[.21,'#fff6ce00'],[.54,'#fff6ce00'],[.65,'#fff6ce15'],[1,'#fff6ce00']])gloss.addColorStop(p,c)
    ink.fillStyle=gloss
    ink.fillRect(0,0,w,h)
    ink.restore()
    ink.drawImage(hasp,width/2-47,height-81,94,100)
    ready=true
  }
  for(const image of [art,logo,hasp])image.onload=()=>{if(!ready)surface()}
  function resize(w,h){
    const edge=min(31,window.innerWidth*.0445)
    if(width===w&&height===h&&overhang===edge)return
    overhang=edge
    ready=false
    width=w;height=h
    density=min(2,window.devicePixelRatio||1)
    layer.width=Math.round((w+2*edge)*density)
    layer.height=Math.round((h+20)*density)
    surface()
  }
  function render(a,D){
    const c=cos(a),s=sin(a)
    if(!ready||a<=0||c<.035||quiet()){
      if(!layer.hidden){layer.hidden=true;tray.classList.remove('projecting')}
      return false
    }
    if(layer.hidden){
      layer.hidden=false
      tray.classList.add('projecting')
    }
    // Invert y' = (v cos(a) - z sin(a)) / (1 - (v sin(a) + z cos(a)) / D)
    // one strip at a time. Every output row belongs to exactly one strip.
    const d=density,top=10*d
    const edge=height*c/(1-height*s/D)
    const faceH=(height*c-5*s)/(1-(height*s+5*c)/D)
    const last=Math.round(top+d*faceH)
    const end=min(layer.height,ceil(top+(edge+9*s+5)*d))
    g.clearRect(0,0,layer.width,max(bottom,end))
    bottom=end
    const rim=width*d/(1-height*s/D)
    const band=g.createLinearGradient(0,last-1,0,end)
    band.addColorStop(0,'#e6b573')
    band.addColorStop(.21,'#683216')
    band.addColorStop(.67,'#210d04')
    band.addColorStop(1,'#18080000')
    g.fillStyle=band
    g.fillRect((layer.width-rim)/2+15*d,last-1,rim-30*d,end-last+1)
    let y=Math.floor(top-5*d*s),v=0
    const pitch=max(1,ceil((last-y)/(12+48*s)))
    while(y<last){
      const next=min(y+pitch,last)
      const t=(next-top)/d
      const u=next===last?height:min(height,(t*(1-5*c/D)+5*s)/(c+t*s/D))
      const span=width*d/(1-((u+v)*.5*s+5*c)/D)
      if(u>v)g.drawImage(front,0,v*front.height/height,front.width,(u-v)*front.height/height,
        (layer.width-span)/2,y,span,next-y)
      v=u;y=next
    }
    return true
  }
  return {resize,render}
}

// One hinge coordinate drives the lid, brass tongue, moving shadow and
// end stops. Dragging never restarts the underlying garden simulation.
function installBox(){
  const land=find('.garden-land'),tray=find('.box-tray'),lid=find('.box-lid')
  const latch=find('#garden-latch'),close=find('#garden-close')
  const tongue=find('.clasp-tongue'),shade=find('.box-shadow'),shine=find('.box-reflection')
  const bed=find('#garden-bed'),help=find('#garden-help')
  const projection=createProjection(tray)
  const instructions=help.textContent
  const openHint='Rake the gold glints. Tap each crest to collect it or hold to bury it. All three open the Moon Gate.'
  const releasedHint='Save The Moon Gate in your invitation. Tap the emblem to change the light.'
  let rise,depth,angle,extent,lean,state=0,handle=0,gesture=null
  let lastHinge=0,contact=false,lastRub=-Infinity
  const unit=x=>clamp(x,0,1)
  const curve=x=>x*x*(3-2*x)
  const cue=(name,index=0)=>sound({name,index,pan:0})
  function measure(){
    if(find('#garden-full').open)return
    rise=parseFloat(getComputedStyle(land).paddingTop)
    extent=tray.offsetHeight
    if(!extent||!rise)return
    if(projection){
      const width=tray.offsetWidth
      projection.resize(width,extent)
      lean=width/22
    }
    depth=extent*11
    angle=Math.acos(-min(.84,rise*.91/extent))
    land.style.setProperty('--foreshortening',String(extent/rise))
    render(state)
  }
  function render(q){
    // First 16% is the hasp flipping free. A perspective matrix about the
    // pin line keeps both corners stationary along the hinge.
    state=q
    const k=unit((q-.16)/.84)
    const a=k*angle
    // The open lid is a single plane. Flatten its back onto the hinge
    // so each new water or dial frame leaves the brass and wood alone.
    const back=projection&&a>=PI/2
    if(projection)tray.classList.toggle('show-inlay',!!back)
    if(projection?.render(a,depth))return
    if(back){
      const shift=lean*sin(a)
      lid.style.transform=`matrix(1,0,${shift/extent},${-cos(a)},${-shift},${extent*cos(a)})`
      shade.style.opacity='0'
      return
    }
    const tongueAngle=curve(unit(q/.16))*136
    lid.style.transform=`perspective(${depth}px) rotateX(${a}rad)`
    tongue.style.transform=`rotateX(${tongueAngle}deg)`
    shade.style.opacity=String(.96*(1-curve(unit(k*1.15))))
    shade.style.transform=`scaleY(${max(.02,cos(a*.84))})`
    shine.style.opacity=String(.25+.75*sin(a*1.67)**2)
    if(!projection)tray.style.transform=`translateY(${-rise*.58*(1-curve(k))}px)`
  }
  function controls(open){
    latch.disabled=open
    close.disabled=!open
    latch.setAttribute('aria-expanded',open)
    for(const el of [bed,tools]){
      if(open)el.removeAttribute('inert')
      else el.setAttribute('inert','')
    }
    help.textContent=!open?instructions:claimed.size===3?releasedHint:openHint
  }
  function stop(open,focus=false){
    cancelAnimationFrame(handle)
    handle=0
    gesture=null
    render(open?1:0)
    land.dataset.lid=open?'open':'closed'
    controls(open)
    active()
    if(focus)(open?close:latch).focus({preventScroll:true})
  }
  function beginMotion(open){
    clasp.finish()
    if(drag!=null)lift()
    rakeAt(null,false)
    contact=false
    lastHinge=0
    land.dataset.lid='moving'
    for(const el of [bed,tools])el.setAttribute('inert','')
    active()
    if(open)cue('unlatch')
  }
  function move(next){
    const dir=Math.sign(next-state)
    if(dir&&dir!==lastHinge&&max(state,next)>.16){
      const now=performance.now()
      if(!lastHinge||now-lastRub>180){cue('hinge',dir>0?1:0);lastRub=now}
      lastHinge=dir
    }
    if(!contact&&dir<0&&next<=.16&&state>.16){contact=true;cue('close')}
    if(next>.22)contact=false
    render(next)
  }
  function settle(open,focus=false){
    cancelAnimationFrame(handle)
    const start=performance.now(),from=state,to=open?1:0
    const duration=(open?1460:1200)*Math.max(.18,abs(from-to))
    if(quiet()){
      if(!open)cue('close')
      cue(open?'stop':'latch')
      stop(open,focus)
      return
    }
    function tick(now){
      const t=unit((now-start)/duration)
      const s=curve(t)
      // Keep the catch still until the lid has reached the rim.
      let q=from+(to-from)*s
      if(from===0&&open)q=t<.16?t:.16+.84*curve((t-.16)/.84)
      if(from===1&&!open)q=t<.8?1-.84*curve(t/.8):.16*(1-curve((t-.8)/.2))
      move(q)
      if(t<1){handle=requestAnimationFrame(tick);return}
      cue(open?'stop':'latch')
      stop(open,focus)
    }
    handle=requestAnimationFrame(tick)
  }
  function pointerDown(e){
    if(e.button!==0||!e.isPrimary||handle||gesture||land.dataset.lid==='moving')return
    const open=land.dataset.lid==='closed'
    if(!open&&!close.contains(e.target))return
    if(open&&!e.target.closest('.box-outer'))return
    if(open&&e.pointerType==='touch'&&!latch.contains(e.target))return
    tray.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,y:e.clientY,start:state,open,dragging:false,target:state}
  }
  function pointerMove(e){
    const g=gesture
    if(!g||e.pointerId!==g.id)return
    const delta=g.y-e.clientY
    if(!g.dragging){
      if(abs(delta)<6)return
      g.dragging=true
      beginMotion(g.open)
    }
    g.target=unit(g.start+delta/min(285,max(130,extent*.70)))
    if(!handle)handle=requestAnimationFrame(()=>{
      handle=0
      if(gesture===g)move(g.target)
    })
  }
  function release(e){
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    gesture=null
    const ended=e.type==='pointerup'
    if(!g.dragging){
      if(!ended)return
      beginMotion(g.open)
      settle(g.open)
    }else{
      move(g.target)
      settle(ended?g.target>=(g.open ? .48 : .61):!g.open)
    }
  }
  // A touch on the lacquer is also an invitation to open the garden.
  // Keep pan-y on the lid. The browser cancels the click for a scroll.
  // Dragging the latch and keyboard activation keep their existing paths.
  find('.box-outer').addEventListener('click',event=>{
    if(event.defaultPrevented||latch.contains(event.target)||handle||gesture||
       land.dataset.lid!=='closed'||event.button!==0)return
    beginMotion(true)
    settle(true)
  })
  tray.addEventListener('pointerdown',pointerDown)
  tray.addEventListener('pointermove',pointerMove)
  for(const name of ['pointerup','pointercancel','lostpointercapture'])tray.addEventListener(name,release)
  for(const button of [latch,close])button.onclick=e=>{
    if((e.detail&&window.PointerEvent)||gesture||handle)return
    const open=button===latch
    beginMotion(open)
    settle(open,true)
  }
  if(window.ResizeObserver)new ResizeObserver(measure).observe(tray)
  window.addEventListener('resize',measure)
  measure()
  controls(false)
  return {openNow(){if(land.dataset.lid!=='open')stop(true)}}
}
const boxLid=installBox()

// The garden has its own wind because the photo, sand and water share a
// moving camera. Everything here stays in the photograph's coordinate system.
function installGrove(){
  if(!ctx||!window.MutationObserver)return
  const bed=find('#garden-bed')
  const grove=document.createElement('canvas')
  const brush=grove.getContext('2d',localPixels)
  if(!brush)return
  grove.className='maple-grove'
  grove.setAttribute('aria-hidden','true')
  // The WebKit night camera is inserted directly after .garden-fireflies.
  // Stay above both cameras but below the wooden rake.
  tool.before(grove)
  let crop,view,raf=0,last=0,clock=0,night=0
  let lights,crown,cast,leaf,shadow,sun,moon,fieldWidth,fieldHeight
  let x0,y0,width,height
  function sheet(name,width,height){
    const c=document.createElement('canvas')
    c.width=width;c.height=height;c.className=name
    return c
  }
  // Separate the low-frequency tree shade from the fixed grains. The
  // stationary warm pass partly lifts the baked shadow. The moving pass
  // restores the same luminance at rest, leaving the rake's relief intact.
  function canopy(){
    if(!mask)return
    const sw=crop?216:314,sh=crop?294:202
    const left=crop ? .61 : .67,depth=crop ? .83 : 1
    const light=sheet('sun-bed',sw,sh),shade=sheet('sand-shade',sw,sh)
    const a=light.getContext('2d',{willReadFrequently:true}),b=shade.getContext('2d',localPixels)
    if(!a||!b)return
    a.drawImage(photo,0,0,photo.naturalWidth*left,photo.naturalHeight*depth,0,0,sw,sh)
    let lifted
    try{lifted=a.getImageData(0,0,sw,sh)}catch{return} // Local file previews may restrict pixel reads.
    const dark=b.createImageData(sw,sh),p=lifted.data,q=dark.data
    for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
      const i=4*(y*sw+x),g=p[i+1]
      const inSand=mask[floor(y*depth*h/sh)*w+floor(x*left*w/sw)]
      // Leave contact shade against the stones fixed. Feather it out
      // before either the moving projection or its penumbra reaches moss.
      const shore=crop?1:(sqrt((x/61)**2+((y-84)/55)**2)-1)*2.8
      const edge=clamp(min((sw-x-1)/33,(sh-y-1)/36,shore),0,1)
      const density=inSand?edge*clamp((216-g)/48,0,1)*clamp((g-72)/42,0,1):0
      const lift=.63*density
      const value=g+lift*(224-g)
      p[i]=255;p[i+1]=224;p[i+2]=183;p[i+3]=255*lift
      q[i]=54;q[i+1]=39;q[i+2]=35
      q[i+3]=255*(value-g)/max(1,value-39)
    }
    a.putImageData(lifted,0,0);b.putImageData(dark,0,0)
    return [light,shade]
  }

  // Seven lobes, alternating serrations, a folded face and fine veinlets.
  // All the pigment is painted once, including the detached leaf.
  function maple(brush,x,y,length,angle,tone,tilt){
    brush.save()
    brush.translate(x,y)
    brush.rotate(angle)
    brush.scale(length,length*tilt)
    brush.lineCap='round'
    brush.beginPath()
    brush.moveTo(0,.02);brush.quadraticCurveTo(.1,.1,.015,.55)
    brush.strokeStyle='#723526';brush.lineWidth=.029;brush.stroke()
    for(let n=-3;n<=3;n++){
      brush.save()
      brush.rotate(n*.542+.036*sin(x+n*6.7))
      brush.scale(.82+.13*cos(2*n+x),1-.05*n*n+.04*sin(n*3+x))
      const ink=brush.createLinearGradient(-.14,-.6,.13,-.36)
      ink.addColorStop(0,'#791b2b');ink.addColorStop(.45,tone)
      ink.addColorStop(.53,'#f68776');ink.addColorStop(1,'#b52236')
      brush.fillStyle=ink
      brush.beginPath()
      brush.moveTo(0,.035)
      for(let k=1;k<=28;k++){
        const u=k/28
        const width=.144*sin(PI*u**.77)*(k%2?1:.84)
        brush.lineTo(width+.028*u*u,-u)
      }
      for(let k=27;k>=0;k--){
        const u=k/28
        brush.lineTo(-.14*sin(PI*u**.72)*(k%2?1:.82)+.028*u*u,-u)
      }
      brush.fill()
      brush.beginPath()
      brush.moveTo(.02,-.9);brush.lineTo(0,0)
      for(let i=1;i<7;i++){
        const u=i*.095
        brush.moveTo(0,-u);brush.lineTo(.095,-u-.123)
        brush.moveTo(0,-u-.042);brush.lineTo(-.099,-u-.19)
      }
      brush.strokeStyle='#ffe4a74d';brush.lineWidth=.009;brush.stroke()
      brush.restore()
    }
    brush.restore()
  }
  function twig(){
    const crown=sheet('momiji',380,238),c=crown.getContext('2d',localPixels)
    // Connect to the fork of the maple in the upper-right corner.
    const wood=(points,weight)=>{
      c.beginPath();c.moveTo(points[0],points[1])
      c.bezierCurveTo(...points.slice(2));c.lineWidth=weight;c.strokeStyle='#361712';c.stroke()
      c.lineWidth=weight*.27;c.strokeStyle='#ac6143';c.stroke()
    }
    wood([387,6,279,93,248,43,62,159],5)
    wood([278,59,208,96,221,139,116,184],2.7)
    wood([208,81,145,97,138,69,87,90],2.1)
    const leaves=[[261,63,51,4.3],[218,79,38,3.2],[187,89,40,5.9],[103,87,41,5.36],
      [180,144,51,2.8],[152,111,53,4.2],[112,131,38,5.2],[63,159,56,4.28],[121,181,45,3.81]]
    for(const [x,y,s,a] of leaves)maple(c,x,y,s,a,x%2?'#d34246':'#ab263b',.7+.24*cos(y))
    // Let the edge of the branch catch the light in the fountain close-up.
    wood([345,34,342,102,285,134,260,175],2.4)
    maple(c,306,108,51,4.71,'#9b182b',.83)
    maple(c,280,147,48,2.95,'#bd3031',.94)
    maple(c,258,177,54,3.4,'#cb4244',.72)
    const cast=sheet('momiji-shadow',190,119),d=cast.getContext('2d',localPixels)
    // Bake the penumbra once. A live blur at fountain zoom would repaint
    // hundreds of thousands of pixels every frame on software WebKit.
    d.shadowBlur=4;d.shadowColor='#2d170f';d.shadowOffsetX=190
    d.drawImage(crown,-190,0,190,119)
    return [crown,cast]
  }

  const turn=PI*2,duration=18000
  const gust=t=>.56*sin(turn*t*2)+.3*sin(turn*t*5-.88)+.14*sin(turn*t*11+1.4)
  function gleam(color){
    const pad=sheet('glow',112,112)
    const c=pad.getContext('2d',localPixels)
    const radial=c.createRadialGradient(56,56,0,56,56,56)
    radial.addColorStop(0,color+'88')
    radial.addColorStop(.42,color+'40')
    radial.addColorStop(1,color+'00')
    c.fillStyle=radial;c.fillRect(0,0,112,112)
    return pad
  }
  function prepare(){
    crop=square
    lights=canopy()
    ;[crown,cast]=twig()
    leaf=sheet('maple-drift',144,144)
    maple(leaf.getContext('2d',localPixels),72,75,67,0,'#d53924',.95)
    shadow=sheet('maple-contact',72,72)
    const c=shadow.getContext('2d',localPixels)
    c.shadowColor='#261209';c.shadowBlur=3;c.shadowOffsetX=72
    c.drawImage(leaf,-72,0,72,72)
    sun=gleam('#fff2ae');moon=gleam('#a4eaff')
  }
  function paint(){
    const t=clock/duration%1
    const wind=gust(t),bend=gust(t-.014),day=1-night
    const w=fieldWidth,h=fieldHeight
    brush.clearRect(x0,y0,width,height)
    if(lights&&day>0&&!view?.close){
      const sw=w*(crop ? .61:.67),sh=h*(crop ? .83:1)
      brush.globalAlpha=day
      brush.drawImage(lights[0],0,0,sw,sh)
      brush.save()
      brush.rotate(-.0366*wind)
      const s=1+.024*wind
      brush.transform(s,0,.052*bend,s,0,0)
      brush.globalAlpha=(.85-.14*bend)*day
      brush.drawImage(lights[1],0,0,sw,sh)
      brush.restore()
    }
    // Gently changing sky light reaches the left lip, moss and spout.
    const beam=crop?w*.16:w*.125
    const x=w*(crop ? .688:.752)+beam*.14*bend,y=h*(crop ? .177:.36)+beam*.08*wind
    if(!view?.close&&x+beam*2>x0&&x-beam*1.5<x0+width){
      const glow=.52+.33*wind+.09*sin(turn*t*21)
      brush.globalAlpha=glow*.90
      brush.drawImage(night>.5?moon:sun,x-beam*.56,y-beam*.58,beam*1.12,beam*1.16)
      brush.globalAlpha=glow*.64
      brush.drawImage(sun,x+beam*.42,y+beam*.084,beam*.65,beam*.53)
    }
    // Pivot the bough around the fork in the photograph. Its reflection
    // on the moss travels farther than the leaves that cast it.
    const bw=w*(crop ? .26:.2),bh=bw*238/380
    const bx=w*(crop ? .735:.818),by=-.022*w*.43
    if(x0<bx+bw*.12&&x0+width>bx-bw*1.15&&y0<by+bh*1.4){
      const angle=.059*bend+.008*sin(turn*t*17)
      brush.save()
      brush.translate(bx,by)
      brush.rotate(angle)
      brush.transform(1,0,.07*bend,1,0,0)
      brush.globalAlpha=(.34+.09*wind)*(1-.39*night)
      brush.drawImage(cast,-bw*(.925-.04*wind),bh*.145,bw,bh)
      brush.globalAlpha=1-night*.47
      brush.drawImage(crown,-bw,0,bw,bh)
      brush.restore()
    }
    if(t<.86&&!view?.close){
      // A broad swaying descent becomes a short skid. The shadow's
      // displacement vanishes with altitude, leaving contact shade.
      const u=clamp(t*1.84,0,1),skid=1-Math.exp(-max(0,t-.544)*31)
      const sway=sin(u*turn*2.4)*sin(PI*u)
      const size=w*(crop ? .054:.034)
      const lx=w*((crop ? .521:.651)-.27*u-.038*skid-.056*sway)
      const ly=h*((crop ? .104:.172)+(crop ? .566:.612)*u**1.2+.039*sway+.03*skid)
      const altitude=1-u,span=size*(.82+.2*altitude)
      const spin=(79+u*245+62*sway+19*skid)*PI/180
      const pitch=.14+.86*abs(cos(PI*u*4+.48))
      const opacity=clamp(min(t*32,(.86-t)*5),0,1)*(1-.5*night)
      brush.save()
      brush.translate(lx+size*(.068+1.44*altitude),ly+size*(.081+2.34*altitude))
      brush.rotate(spin)
      brush.globalAlpha=opacity*(.09+.38*u**3)
      brush.drawImage(shadow,-span*.5,-size*pitch*.395,span,size*pitch*.79)
      brush.restore()
      brush.save()
      brush.translate(lx,ly);brush.rotate(spin)
      brush.globalAlpha=opacity
      brush.drawImage(leaf,-span*.5,-span*pitch*.5,span,span*pitch)
      brush.restore()
    }
    brush.globalAlpha=1
  }
  // The camera can exceed 4,000px across. Use a single bounded surface,
  // reproject it only on resize, and never read pixels in the frame loop.
  function resize(){
    fieldWidth=view?.width||stage.clientWidth
    fieldHeight=view?.height||stage.clientHeight
    x0=view?.x||0;y0=view?.y||0
    width=view?.w||fieldWidth;height=view?.h||fieldHeight
    // The close-up already has animated water, dappled reflections and
    // specular flecks. Restrict the moving foreground to the overhang.
    if(view?.close)height=max(0,min(height,(crop ? .218 : .42)*fieldHeight-y0))
    grove.hidden=!width||!height
    if(grove.hidden)return
    const density=min(devicePixelRatio||1,localPixels.willReadFrequently?1.12:1.65,
      sqrt((localPixels.willReadFrequently?158000:620000)/(width*height)))
    const cw=ceil(width*density),ch=ceil(height*density)
    if(grove.width!==cw)grove.width=cw
    if(grove.height!==ch)grove.height=ch
    Object.assign(grove.style,{left:x0+'px',top:y0+'px',width:width+'px',height:height+'px'})
    brush.setTransform(cw/width,0,0,ch/height,-x0*cw/width,-y0*ch/height)
  }
  let interval=16,lastTick=0
  function frame(now){
    // On a congested compositor leave room for the wheel and touch
    // input. Slow wind still follows elapsed time and never slows water.
    if(lastTick)interval+=.12*(min(90,now-lastTick)-interval)
    lastTick=now
    if(last&&interval>21&&now-last<(drag!=null?80:55)){
      raf=requestAnimationFrame(frame)
      return
    }
    const dt=last?min(120,now-last):0
    last=now;clock+=dt
    const evening=garden.classList.contains('firefly-hour')
    night=clamp(night+(evening?1:-1)*dt/1950,0,1)
    if(width&&height)paint()
    raf=requestAnimationFrame(frame)
  }
  function sync(){
    const still=quiet()
    const live=stage.classList.contains('live')&&!document.hidden&&!bed.classList.contains('eclipsed')
    if(still||!live||square===undefined||square!==narrow.matches){
      if(raf)cancelAnimationFrame(raf)
      raf=last=lastTick=0
      if(still)grove.hidden=true
      return
    }
    if(raf&&square===crop)return
    if(crop!==square)prepare()
    if(bed.classList.contains('night-set'))night=1
    grove.hidden=false
    resize()
    if(!raf)raf=requestAnimationFrame(frame)
  }
  const changes=new MutationObserver(sync)
  for(const el of [stage,bed,document.documentElement])changes.observe(el,{attributes:true,attributeFilter:['class']})
  photo.addEventListener('load',sync)
  document.addEventListener('visibilitychange',sync)
  contrastMode.addEventListener?.('change',sync)
  if(window.ResizeObserver)new ResizeObserver(()=>{if(!view&&raf)resize()}).observe(stage)
  else window.addEventListener('resize',resize)
  grove.hidden=true
  sync()
  return {crop(camera){view=camera;if(raf)resize()}}
}
const groveCamera=installGrove()


// The same sand, water clock, and controls travel into the top layer.
// This also works in browsers with modal dialogs but no Fullscreen API.
function installRetreat(){
  const root=document.documentElement,full=find('#garden-full')
  const expand=find('#garden-expand'),exit=find('#garden-exit')
  const slot=find('.retreat-window'),cabinet=find('.retreat-cabinet')
  const land=find('.garden-land'),frame=find('.garden-frame')
  const crown=find('.garden-crown')
  const speakers=[find('#garden-audio'),find('#pocket-audio')],power=document.getElementById('landscape-toggle')
  const views=Array.from(full.querySelectorAll('[data-view]'))
  const placeholder=document.createElement('div')
  const spout=find('#garden-spout')
  let prior,ownsScreen=false,view='garden',flight,resize=0
  if(!ctx||!full.showModal)return
  if(power&&!power.disabled){
    const sync=()=>speakers.forEach(button=>button.setAttribute('aria-pressed',power.getAttribute('aria-pressed')==='true'))
    for(const speaker of speakers){
      speaker.hidden=false
      speaker.onclick=()=>{power.click();sync()}
    }
    if(window.MutationObserver)new MutationObserver(sync).observe(power,{attributes:true,attributeFilter:['aria-pressed']})
    sync()
  }
  function fitValley(){
    // Use the final layout, including safe areas and fractional grid tracks.
    // A side gutter needs the original uncut image. A fully hidden outer
    // shadow costs more to rasterize than the wheel on software WebKit.
    const screen=full.getBoundingClientRect(),windowBox=frame.getBoundingClientRect()
    const art=stage.getBoundingClientRect()
    const wide=art.left<=windowBox.left&&art.right>=windowBox.right
    const rim=window.innerWidth*.03+1
    full.classList.toggle('rim-clipped',art.left<=windowBox.left-rim&&art.right>=windowBox.right+rim&&
      art.top<=windowBox.top-rim&&art.bottom>=windowBox.bottom+rim)
    const bands=wide&&windowBox.left<=screen.left&&windowBox.right>=screen.right
    full.classList.toggle('frame-filled',wide&&art.top<=windowBox.top&&art.bottom>=windowBox.bottom)
    full.classList.toggle('valley-bands',bands)
    if(!bands)return
    full.style.setProperty('--valley-height',screen.height+'px')
    full.style.setProperty('--valley-offset',min(0,(screen.height-screen.width*1.5)/2)+'px')
    full.style.setProperty('--valley-top',Math.ceil(max(art.top,windowBox.top)-screen.top)+'px')
    full.style.setProperty('--valley-bottom',Math.ceil(screen.bottom-min(art.bottom,windowBox.bottom))+'px')
  }
  function moveCamera(animate=false){
    if(!full.open)return
    if(drag!=null)lift()
    rakeAt(null,false)
    const from=stage.getBoundingClientRect()
    if(flight){flight.cancel();flight=null}
    stage.style.pointerEvents=''
    full.classList.remove('frame-filled','valley-bands','rim-clipped')
    const width=frame.clientWidth,height=frame.clientHeight
    const compact=narrow.matches,ratio=compact?1:1921/819
    const close=view==='fountain',raking=view==='sand'
    // Focus coordinates follow the same two photographs as the water simulation.
    // Fill as much space as possible without cutting off the wheel or bamboo lip.
    let span=min(width,height*ratio),cx=.5,cy=.5
    if(close){
      cx=compact?966/1254:1578/1921
      cy=compact?334/1254:426/819
      span=max(span,min(width/(compact ? .34:.27),height*ratio/(compact ? .37:.47),compact?2900:4600))
    }else if(raking){
      cx=compact ? .483:.353
      cy=compact ? .57:.5
      span=max(span,min(max(width/.68,height*ratio),width*(compact?1.40:1.89),height*ratio*1.55))
    }
    const center=(screen,photo,focus)=>photo<=screen?(screen-photo)/2:clamp(screen/2-photo*focus,screen-photo,0)
    const x=center(width,span,cx),y=center(height,span/ratio,cy)
    Object.assign(stage.style,{width:span+'px',left:x+'px',top:y+'px'})
    full.dataset.view=view
    const crop={close,width:span,height:span/ratio,x:max(0,-x),y:max(0,-y),w:min(width,span),h:min(height,span/ratio)}
    // During a pan the previous and next crops are both visible.
    clasp.crop(animate&&!quiet()&&stage.animate?null:crop)
    find('.retreat-hint').textContent=claimed.size===3?(gift.hidden?'The Moon Gate is opening…':'The Moon Gate is inside your invitation.'):close?'Hold the bamboo to increase the flow.':raking?'Rake to find a crest. Tap it to collect.':'Tap a crest to collect it. Hold to bury it.'
    views.forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===view))
    const inFrame=(px,py)=>px*span+x>=12&&px*span+x<=width-12&&py*span/ratio+y>=12&&py*span/ratio+y<=height-12
    const points=compact?smallSpots:wideSpots
    coins.forEach((coin,i)=>coin.tabIndex=inFrame(...points[i])&&!claimed.has(i)?0:-1)
    spout.tabIndex=inFrame(compact ? .77:.82,compact ? .27:.52)?0:-1
    canvas.tabIndex=close?-1:0
    if(animate&&!quiet()&&stage.animate){
      // Change canvas resolution once, then interpolate only the compositor transform.
      const to=stage.getBoundingClientRect()
      const start=`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width})`
      flight=stage.animate([{transform:start},{transform:'none'}],{duration:680,easing:'cubic-bezier(.25,.68,.19,1)'})
      stage.style.pointerEvents='none'
      flight.onfinish=flight.oncancel=event=>{
        if(flight!==event.target)return
        flight=null
        stage.style.pointerEvents=''
        clasp.crop(crop)
        fitValley()
      }
    }else fitValley()
    size()
  }
  function fit(){
    if(!full.open||resize)return
    resize=requestAnimationFrame(()=>{resize=0;moveCamera()})
  }
  views.forEach(button=>button.onclick=()=>{
    if(view===button.dataset.view)return
    view=button.dataset.view
    moveCamera(true)
  })
  const stopScroll=event=>{
    if(!event.ctrlKey&&event.cancelable&&!(event.touches?.length>1))event.preventDefault()
  }
  for(const type of ['wheel','touchmove'])full.addEventListener(type,stopScroll,{passive:false})
  function leave(){
    if(!prior)return
    clasp.reframe()
    const previous=prior
    prior=null
    if(drag!=null)lift()
    if(flight){flight.cancel();flight=null}
    if(resize){cancelAnimationFrame(resize);resize=0}
    if(letter.open)letter.close()
    if(full.open)full.close()
    const native=ownsScreen&&document.fullscreenElement===root
    ownsScreen=false
    const restore=native?document.exitFullscreen().catch(()=>{}):null
    stage.removeAttribute('style')
    spout.tabIndex=canvas.tabIndex=0
    coins.forEach((coin,i)=>coin.tabIndex=claimed.has(i)?-1:0)
    find('.box-inner').prepend(crown)
    land.querySelector('.garden-news').before(gift)
    placeholder.replaceWith(land)
    root.classList.remove('garden-immersive')
    clasp.crop(null)
    expand.focus({preventScroll:true})
    // A native exit in Firefox can finish before the device's viewport
    // returns. Set the anchor immediately, then correct it after reflow
    // only while the visitor still has focus on the same return control.
    const anchor=()=>{
      if(prior||full.open||document.activeElement!==expand)return
      const delta=expand.getBoundingClientRect().top-previous.top
      if(abs(delta)>.5)window.scrollTo({left:previous.x,top:window.scrollY+delta,behavior:'instant'})
      size()
    }
    anchor()
    if(restore)restore.then(()=>requestAnimationFrame(()=>requestAnimationFrame(anchor)))
  }
  function enter(){
    if(prior||!photo.naturalWidth)return
    boxLid.openNow()
    clasp.reframe()
    prior={x:window.scrollX,top:expand.getBoundingClientRect().top}
    const visit=prior
    root.classList.add('garden-immersive')
    const show=()=>{
      if(visit!==prior)return
      placeholder.style.height=land.getBoundingClientRect().height+'px'
      land.replaceWith(placeholder)
      slot.appendChild(land)
      cabinet.prepend(crown)
      cabinet.appendChild(gift)
      view='garden'
      full.showModal()
      moveCamera()
      exit.focus({preventScroll:true})
    }
    // A new fullscreen element is promoted above existing modal dialogs
    // in WebKit. Present the garden only once the screen transition settles.
    if(root.requestFullscreen&&document.fullscreenEnabled&&!document.fullscreenElement){
      root.requestFullscreen({navigationUI:'hide'}).then(()=>{
        ownsScreen=document.fullscreenElement===root
        show()
      },show)
    }else show()
  }
  expand.onclick=enter
  exit.onclick=leave
  full.addEventListener('cancel',e=>{e.preventDefault();leave()})
  full.addEventListener('close',()=>{if(!full.open)leave()})
  document.addEventListener('fullscreenchange',()=>{
    if(ownsScreen&&document.fullscreenElement!==root&&!letter.open)leave()
    else fit()
  })
  if(window.ResizeObserver)new ResizeObserver(fit).observe(frame)
  window.addEventListener('resize',fit)
  garden.addEventListener('garden-reposition',fit)
  expand.hidden=canvas.hidden
  return leave
}
const exitRetreat=installRetreat()



})()
