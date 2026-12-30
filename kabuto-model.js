// A male Trypoxylus. The model faces +X, the page is the XY plane, and +Z
// is height above it. All dimensions below are in the same body-space units.
const {sin,cos,PI,sqrt,max,min}=Math
const TAU=2*PI
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>{const d=Math.hypot(...v)||1;return v.map(k=>k/d)}
const ease=x=>{const a=min(1,max(x,0));return a*a*(3-2*a)}
const identity=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
function mul(a,b){
  const m=new Array(16)
  for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)
    m[i+j]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3]
  return m
}
function rot(axis,a){
  const m=identity.slice(),i=(axis+1)%3,j=(axis+2)%3
  m[5*i]=m[5*j]=cos(a);m[4*i+j]=sin(a);m[4*j+i]=-sin(a)
  return m
}
function pivot(p,m){
  for(let i=0;i<3;i++)m[12+i]=p[i]-m[i]*p[0]-m[i+4]*p[1]-m[i+8]*p[2]
  return m
}

// A regular surface grid gives both shell halves a smooth reflection. The
// triangle index order need not be reversed on the mirrored side. The shader
// turns the normal toward the eye, including on two-sided membranous wings.
function anatomy(){
  const vertices=[],opaque=[],thin=[]
  let joint=0
  const black=0,chestnut=1,gold=2,horn=3,iris=4,ruby=5,vein=6,film=7,amber=8
  function surface(mat,uCount,vCount,at,wrap=false){
    const start=vertices.length/8,step=vCount+1
    const faces=mat===film||mat===vein?thin:opaque
    const points=[]
    for(let i=0;i<=uCount;i++)for(let j=0;j<=vCount;j++)points.push(at(i/uCount,j/vCount))
    for(let i=0;i<=uCount;i++)for(let j=0;j<=vCount;j++){
      const k=step*i+j
      // Tangents and normals share the same point samples. Keep the
      // hot loop scalar so it creates no temporary vectors or iterators.
      const p=points[k]
      const a=points[i===uCount?k:k+step],b=points[i===0?k:k-step]
      const c=points[j===vCount?(wrap?k-vCount+1:k):k+1]
      const d=points[j===0?(wrap?k+vCount-1:k):k-1]
      const u=a[0]-b[0],v=a[1]-b[1],w=a[2]-b[2]
      const x=c[0]-d[0],y=c[1]-d[1],z=c[2]-d[2]
      const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x
      const length=Math.hypot(nx,ny,nz)||1
      vertices.push(p[0],p[1],p[2],nx/length,ny/length,nz/length,mat,joint)
      const index=start+k
      if(i&&j)faces.push(index-step-1,index-step,index,index-step-1,index,index-1)
    }
  }
  function oval(mat,x,y,z,l,w,h,n=12){
    surface(mat,n,2*n,(u,v)=>{
      const t=(u-.5)*(PI-.003),f=TAU*v
      return [x+l*sin(t),y+w*cos(t)*cos(f),z+h*cos(t)*sin(f)]
    },true)
  }
  // Catmull-Rom centreline. Radius is interpolated with the centre, so
  // claws, horn tips and the tibial teeth taper into the same surface.
  function tube(mat,points,sides=7,div=3){
    const count=div*(points.length-1),path=[],rings=[]
    for(let i=0;i<=count;i++){
      const k=min(points.length-2,Math.floor(i/div)),t=i/div-k
      const a=points[max(0,k-1)],b=points[k],c=points[k+1],d=points[min(k+2,points.length-1)]
      path.push(b.map((x,j)=>x+.5*t*(c[j]-a[j]+t*(2*a[j]-5*x+4*c[j]-d[j]+t*(3*x-a[j]-3*c[j]+d[j])))))
    }
    let axis=[0,0,1]
    for(let i=0;i<=count;i++){
      const tangent=unit(sub(path[min(i+1,count)],path[max(0,i-1)]).slice(0,3))
      if(Math.abs(tangent[2])>.93&&i===0)axis=[0,1,0]
      const a=unit(cross(tangent,axis))
      axis=unit(cross(a,tangent))
      rings.push([a,axis])
    }
    surface(mat,count,sides,(u,v)=>{
      const k=Math.round(u*count),p=path[k],[a,b]=rings[k],f=v*TAU
      return [0,1,2].map(i=>p[i]+max(.001,p[3])*(a[i]*cos(f)+b[i]*sin(f)))
    },true)
  }
  const side=(s,points)=>points.map(([x,y,z,r])=>[x,s*y,z,r])
  // Ventral abdominal plates and the contours visible between the covers.
  oval(black,-1,0,.77,1.37,.922,.58,19)
  for(let i=0;i<6;i++){
    const t=(i-2.5)*.316,r=sqrt(1-t*t)
    oval(i===0?horn:black,-.97+t*1.29,0,.72,.31,r*.948,r*.624,10)
  }
  oval(black,.56,0,.79,.75,.8,.67,17)
  oval(horn,.67,0,1.025,.748,.868,.66,20)
  // Forward fork of the pronotal horn.
  tube(horn,[[.5,0,1.44,.365],[.88,0,1.62,.238],[1.15,0,1.84,.132],[1.48,0,1.93,.093]],15,5)
  for(const s of [-1,1]){
    tube(horn,side(s,[[1.36,0,1.91,.092],[1.54,.09,1.95,.069],[1.76,.14,1.99,.006]]),10)
    tube(gold,side(s,[[-.065,.04,1.32,.009],[.012,.5,1.244,.016],[.225,.712,1.09,.019],[.56,.853,.947,.016],[1.01,.797,.9,.008]]))
  }
  // Scutellum, inset five-petal gold mon.
  oval(black,-.05,0,1.407,.206,.201,.084,9)
  for(let k=0;k<5;k++){
    const a=TAU*k/5
    oval(gold,-.06+.084*cos(a),.084*sin(a),1.486,.038,.036,.014,4)
  }
  joint=1
  oval(black,1.34,0,.83,.55,.583,.446,15)
  tube(horn,[[1.43,0,.94,.312],[1.7,0,1.04,.24],[2.1,0,1.165,.141],[2.63,0,1.355,.115],[2.99,0,1.65,.159]],18,6)
  for(const s of [-1,1]){
    tube(horn,side(s,[[2.83,0,1.498,.148],[3.045,.16,1.687,.138],[3.195,.375,1.9,.097],[3.32,.55,1.99,.018]]),12,4)
    tube(horn,side(s,[[3.11,.26,1.79,.109],[3.23,.25,1.975,.079],[3.35,.194,2.17,.01]]),11,4)
    tube(gold,side(s,[[2.035,.14,1.2,.009],[2.56,.124,1.32,.019],[2.87,.14,1.53,.002]]),5)
    oval(iris,1.47,s*.524,.946,.158,.116,.137,9)
    oval(ruby,1.516,s*.622,.983,.065,.022,.047,6)
    tube(black,side(s,[[1.6,.33,.674,.125],[1.9,.288,.635,.088],[1.99,.134,.67,.02]]))
    joint=s<0?2:3
    tube(black,side(s,[[1.62,.381,.76,.046],[1.77,.62,.842,.032],[1.986,.71,1.04,.03]]))
    for(let i=0;i<3;i++)tube(i===1?amber:horn,side(s,[[1.95,.71,1.011,.045],[2.04,.737+.044*i,1.085+.033*i,.042],[2.14+.03*i,.765+.091*i,1.11+.057*i,.014]]),6,2)
    joint=1
  }
  for(const s of [-1,1]){
    // Six legs with independent hip, knee and ankle pivots, toothed shins,
    // separate tarsomeres and a pair of hooked claws on each foot.
    for(let leg=0;leg<3;leg++){
      const [hip,knee,ankle,toe]=limbs[leg]
      const pt=(p,r)=>[p[0],p[1]*s,p[2],r]
      const between=(a,b,t,r,dz=0)=>[a[0]+t*(b[0]-a[0]),s*(a[1]+t*(b[1]-a[1])),a[2]+t*(b[2]-a[2])+dz,r]
      joint=4+(s<0?0:6)+2*leg
      tube(black,[pt(hip,.095),between(hip,knee,.52,.14,-.05),pt(knee,.081)],10,4)
      oval(horn,knee[0],knee[1]*s,knee[2],.106,.104,.101,7)
      joint++
      tube(horn,[pt(knee,.065),between(knee,ankle,.66,.102),pt(ankle,.072)],9,4)
      for(const t of [.38,.62,.83]){
        const spur=between(knee,ankle,t+.14,.006,.017)
        spur[1]+=s*.16;spur[0]+=leg===0?.055:-.05
        tube(black,[between(knee,ankle,t,.064),spur],6,2)
      }
      const band=between(knee,ankle,.86,.09)
      tube(amber,[between(knee,ankle,.818,.093),band],8,1)
      joint=22+(s>0?3:0)+leg
      for(let i=0;i<4;i++)tube(black,[between(ankle,toe,i/4,.037),between(ankle,toe,(i+.95)/4,.052)],6,1)
      joint+=6
      for(const d of [-1,1]){
        const dir=leg===0?1:-1
        tube(horn,[pt(toe,.034),[toe[0]+dir*.101,s*toe[1]+d*.052,.074,.026],[toe[0]+dir*.153,s*toe[1]+d*.07,.003,.006]],6,2)
      }
    }
  }
  for(const s of [-1,1]){
    joint=s<0?16:17
    // Polished elytra with a raised sutural edge and fine chased lines.
    function shell(u,v){
      const f=v*1.756,r=sqrt(max(.0001,1-((u-.36)/.64)**2))
      const rib=.009*sin(v*61)*sin(PI*u)
      return [.058-2.47*u-.16*sin(f)*((1-u)**4),s*(.012+(1.012*r+rib)*sin(f)),.78+(.827*r+rib)*cos(f)]
    }
    surface(chestnut,30,26,shell)
    const seam=(mat,v,rad,start=0,stop=1)=>tube(mat,Array.from({length:15},(_,i)=>[...shell(start+i*(stop-start)/14,v),rad*(i===14?.2:1)]),6,2)
    seam(horn,.005,.033)
    seam(gold,.038,.014,.06,.96)
    seam(gold,.931,.024,.025,.938)
    seam(black,.999,.039)
    for(const v of [.2,.4,.6,.8])seam(horn,v,.006,.09,.9)
    // A miniature gold maki-e blossom is set into each shoulder.
    for(let k=0;k<5;k++){
      const p=shell(.212+cos(TAU*k/5)*.036,.52+sin(TAU*k/5)*.053)
      oval(gold,...p,.048,.046,.05,4)
    }
    oval(amber,...shell(.212,.52),.031,.028,.029,4)
    // A short arc of gold lacquer follows the shoulder of the cover.
    tube(gold,Array.from({length:10},(_,i)=>[...shell(.052+.05*sin(i*PI/10),.54+.04*i),i===0?.002:.015]),6,2)

    // Corrugated fan: the trailing edge flexes away from a stiff costa.
    const wing=(u,v)=>{
      const chord=(.04+1.66*sin(PI*u)**.57)*(1-.16*u)
      return [-.16-.45*u+sin(u*PI)*.15-v*chord,s*(.57+4.21*u),
        1.07+.196*sin(PI*u)-.12*u+.14*v*v+.031*sin(14*v)*sin(PI*u)]
    }
    function rib(a,b,v0,v1,r){
      tube(vein,Array.from({length:7},(_,i)=>[...wing(a+(b-a)*i/6,v0+(v1-v0)*i/6),r*(1-.57*i/6)]),5,2)
    }
    for(let half=0;half<2;half++){
      joint=(s<0?18:20)+half
      const a=half?.54:0,b=half?1:.54
      surface(film,14,10,(u,v)=>wing(a+(b-a)*u,v))
      rib(a,b,0,0,.029);rib(a,b,1,1,.012)
      for(const v of [.15,.4,.64,.83])rib(a,b,half?v:.08,half?min(1,v+.22):v,.012)
      if(!half)rib(.38,.54,.2,.85,.015)
      else rib(.54,.82,.82,.18,.009)
    }
  }
  if(vertices.length/8>65535)throw Error("Kabuto mesh exceeds the 16-bit index limit")
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(opaque.concat(thin)),opaque:opaque.length,thin:thin.length}
}

export const limbs=[
  [[.87,.47,.68],[1.27,.94,.79],[1.566,1.219,.197],[2.007,1.22,.104]],
  [[.08,.56,.64],[.08,1.19,.716],[-.22,1.548,.174],[-.51,1.74,.09]],
  [[-.72,.62,.66],[-1.288,1.129,.719],[-1.876,1.234,.191],[-2.253,1.41,.096]]
]

// Each knee bends in a vertical plane through its hip and ankle. Keep the
// out-of-plane offset of the sculpted knee, and solve the two projected
// link lengths. During weight transfer the ankle stays on the same spot.
const stance=limbs.map(([hip,knee,ankle])=>{
  const [dx,dy,z]=sub(ankle,hip),span=Math.hypot(dx,dy)
  const [x,y,h]=sub(knee,hip),d=(x*dx+y*dy)/span
  const thigh=Math.hypot(d,h),shin=Math.hypot(span-d,z-h)
  const hipAngle=Math.atan2(h,d),kneeAngle=Math.atan2(z-h,span-d)
  const heading=Math.atan2(dy,dx)
  return (s,dz)=>{
    const axis=Math.atan2(z+dz,span),len=Math.hypot(span,z+dz)
    const along=(len*len+thigh*thigh-shin*shin)/(2*len)
    const height=sqrt(max(0,thigh*thigh-along*along))
    const a=axis+Math.atan2(height,along),b=axis-Math.atan2(height,len-along)
    const bend=angle=>mul(rot(2,s*heading),mul(rot(1,angle),rot(2,-s*heading)))
    const upper=pivot([hip[0],s*hip[1],hip[2]],bend(hipAngle-a))
    const lower=pivot([ankle[0],s*ankle[1],ankle[2]],bend(kneeAngle-b))
    lower[14]+=dz
    return [upper,lower]
  }
})

// The hand-off from the hard covers to the fan is phased. Reverse this
// sequence to stow the wing tips before the covers come down.
export function rig(out,{spread=0,phase=0,turn=0,tilt=0,roll=0,reach=0,look=0,feel=0,breath=0,
                  grip=spread?0:1,brace=0,stroke=1,lift:attention=0}){
  const root=mul(rot(0,-1.01+tilt),mul(rot(2,turn),mul(rot(1,-.025),rot(0,roll))))
  const liftZ=brace*.26
  for(let i=0;i<3;i++)root[12+i]+=root[8+i]*liftZ
  const set=(k,m)=>out.set(m?mul(root,m):root,k*16)
  set(0,breath?rot(1,-breath*.012):null)
  const head=pivot([1.06,0,.82],mul(rot(2,look*(.105+.18*attention)),rot(1,.034*breath-.045*feel-.25*attention)))
  set(1,head)
  const open=ease(spread/.62),extend=ease((spread-.24)/.76)
  const beat=stroke*ease((spread-.52)/.48)
  for(const s of [-1,1]){
    const signed=p=>[p[0],s*p[1],p[2]]
    const sweep=s*(feel*.38+.16*look)+attention*(.26*look+.14*feel)
    set(s<0?2:3,mul(head,pivot([1.62,s*.38,.76],mul(rot(2,sweep),rot(1,-feel*.36-attention*(.33+s*.21))))))
    for(let leg=0;leg<3;leg++){
      const [hip,knee,ankle,toe]=limbs[leg],pair=(s>0?3:0)+leg,k=4+pair*2
      const dir=leg===0?1:-1
      // The front pair catches first. The others reach down in succession
      // while the paired hooks roll under the lip of the ledge.
      const curl=ease((grip-.21*leg)/.58)
      const drop=liftZ-(1-curl)*leg*.095*max(0,brace)
      let foot
      if(drop){
        const [upper,lower]=stance[leg](s,-drop)
        set(k,upper);set(k+1,lower)
        foot=identity.slice()
        foot[14]=-drop
      }else{
        const lift=reach*(1+.12*sin(phase*.3+leg+s))
        const upper=pivot(signed(hip),mul(rot(2,s*lift*[.68,.44,.185][leg]),rot(0,-s*lift*.33)))
        foot=mul(upper,pivot(signed(knee),rot(1,-lift*[.34,.64,.72][leg])))
        set(k,upper);set(k+1,foot)
      }
      const fan=(1-curl)*(1-reach)
      foot=mul(foot,pivot(signed(ankle),rot(1,dir*(.29*fan-.34*reach))))
      set(22+pair,foot)
      set(28+pair,mul(foot,pivot(signed(toe),rot(1,dir*(.84*curl-1.13*fan+.5*reach)))))
    }
    const lift=.66*open+.035*beat*sin(phase-.2)
    set(s<0?16:17,pivot([-.07,s*.49,1.172],mul(rot(2,-s*.62*open),mul(rot(1,lift),rot(0,-s*.53*open)))))
    const hinge=[-.16,s*.57,1.07]
    const flap=extend*.23+beat*.87*sin(phase)
    const rootWing=pivot(hinge,mul(rot(2,s*(1.51*(1-extend)+.115*beat*cos(phase))),mul(rot(0,s*flap),rot(1,.39*beat*cos(phase)))))
    const k=s<0?18:20
    set(k,rootWing)
    const fold=PI*.94*(1-ease((extend-.09)/.91))+.16*beat*cos(phase+.3)
    set(k+1,mul(rootWing,pivot([-.26,2.8434*s,1.205],rot(0,s*fold))))
  }
  return extend
}

// Light is computed in view space. Two broad reflected softboxes and a
// narrow warm edge keep the black carapace legible against dark ink too.
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 materialJoint;
uniform mat4 bones[34];
uniform float zoom;
uniform vec2 heading;
out vec3 N;
out vec3 P;
out vec3 local;
flat out int mat;
void main(){
  mat=int(materialJoint.x);
  mat4 b=bones[int(materialJoint.y)];
  P=(b*vec4(position,1.)).xyz;
  N=mat3(b)*normal;
  local=position;
  // Long-lens perspective. Ground contact stays at a known CSS anchor.
  vec2 xy=P.xy-vec2(.32*heading.x,1.);
  xy.x*=heading.y;
  float perspective=1.-P.z*.021;
  gl_Position=vec4(xy*zoom, -P.z*.1,perspective);
}`
const fragment=`#version 300 es
precision highp float;
in vec3 N;
in vec3 P;
in vec3 local;
flat in int mat;
uniform float extension;
out vec4 pixel;

float glint(vec3 r,vec3 light,float gloss){
  return pow(max(0.,dot(r,normalize(light))),gloss);
}
float grain(vec3 p){
  vec3 a=fract(p*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yxz+33.33);
  return fract((a.x+a.y)*a.z);
}
void main(){
  vec3 eye=normalize(vec3(-P.xy*.021,1.-P.z*.021));
  vec3 n=normalize(N);
  if(dot(n,eye)<0.)n=-n;
  vec3 r=reflect(-eye,n);
  float edge=pow(1.-max(dot(n,eye),0.),3.);
  float key=max(dot(n,normalize(vec3(-.44,.8,.59))),0.);
  float warm=max(dot(n,normalize(vec3(.66,.26,-.52))),0.);
  if(mat==7||mat==6){
    vec3 tint=mix(vec3(.43,.18,.045),vec3(1.,.832,.48),min(1.,key+.42*edge));
    if(mat==6)tint*=.69;
    float shine=.7*glint(r,vec3(.2,.73,.5),8.);
    float alpha=mat==6?.78:.19+.26*edge+.26*key+shine*.33;
    pixel=vec4(tint+shine,smoothstep(.02,.45,extension)*alpha);
    return;
  }
  bool gilt=(mat==2||mat==8);
  float grainMask=grain(floor(local*92.));
  vec3 base=vec3(.043,.029,.033);
  if(mat==1)base=vec3(.146,.041,.029)*(.74+.26*grainMask);
  if(mat==2)base=vec3(.97,.565,.108);
  if(mat==3)base=vec3(.109,.058,.047);
  if(mat==4)base=vec3(.037,.017,.016);
  if(mat==5)base=vec3(.84,.068,.014);
  if(mat==8)base=vec3(.58,.218,.045);
  float spec=glint(r,vec3(-.39,.84,.65),20.);
  float strip=exp(-pow(abs((r.y+.24*r.x-.53)*8.),2.))*smoothstep(-.2,.38,r.z);
  float cool=glint(r,vec3(.43,-.54,.4),19.);
  vec3 lacquer=vec3(.85,.89,.98)*(spec*.53+strip*.61)+vec3(.38,.5,.65)*cool*.64;
  if(mat==1){
    float groove=abs(sin(32.*atan(abs(local.y),local.z-.78)));
    lacquer*=(.87+.11*grainMask)*(.84+.16*smoothstep(.03,.31,groove));
    base+=vec3(.34,.15,.015)*smoothstep(.976,1.,grainMask);
  }
  vec3 fill=base*(.48+key*1.25+warm*.45);
  vec3 rim=vec3(1.,.51,.105)*(warm*warm*.74+edge*(.28+.68*warm));
  vec3 color=fill+lacquer+rim;
  color+=vec3(.63,.043,.014)*glint(r,vec3(-.79,-.2,-.2),5.)*.69;
  if(gilt)color=fill+vec3(1.,.85,.45)*(spec+strip+.25*cool)+rim*.72;
  if(mat==5)color=vec3(.97,.15,.044)+lacquer;
  float occlusion=smoothstep(-.2,1.,local.z);
  color*=.63+.37*occlusion;
  pixel=vec4(color,1.);
}`

function compileKabuto(canvas){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,depth:true,preserveDrawingBuffer:true,powerPreference:'low-power'})
  if(!gl)throw Error('WebGL 2 unavailable')
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  return {canvas,gl,program}
}

function uploadKabuto({canvas,gl,program},mesh){
  // Query link status once. Shader diagnostics matter only on failure.
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const diagnostics=(gl.getAttachedShaders(program)||[]).map(shader=>gl.getShaderInfoLog(shader))
    throw Error([gl.getProgramInfoLog(program),...diagnostics].join('\n'))
  }
  gl.useProgram(program)
  const bones=new Float32Array(34*16)
  function upload(target,data){
    const buffer=gl.createBuffer()
    gl.bindBuffer(target,buffer)
    gl.bufferData(target,data,gl.STATIC_DRAW)
  }
  upload(gl.ARRAY_BUFFER,mesh.vertices)
  upload(gl.ELEMENT_ARRAY_BUFFER,mesh.indices)
  for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset)
  }
  const uniforms={}
  for(const key of ['bones','heading','zoom','extension'])uniforms[key]=gl.getUniformLocation(program,key)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0,0,0,0)
  return pose=>{
    const extend=rig(bones,pose)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniformMatrix4fv(uniforms.bones,false,bones)
    gl.uniform2f(uniforms.heading,cos(pose.turn||0),pose.flip||1)
    gl.uniform1f(uniforms.zoom,pose.zoom||.176)
    gl.uniform1f(uniforms.extension,extend)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.drawElements(gl.TRIANGLES,mesh.opaque,gl.UNSIGNED_SHORT,0)
    if(extend>0){
      gl.depthMask(false)
      gl.drawElements(gl.TRIANGLES,mesh.thin,gl.UNSIGNED_SHORT,mesh.opaque*2)
      gl.depthMask(true)
    }
  }
}

// The offline renderer expects a drawing function in the same call.
export function createKabuto(canvas){
  const pipeline=compileKabuto(canvas)
  return uploadKabuto(pipeline,anatomy())
}

// Allow presentation and input between cold-start jobs. Link first, so
// driver compilation can proceed during mesh generation. No polling for
// a frame on a throttled tab or extra timer after the opening budget.
export async function prepareKabuto(canvas){
  const deadline=performance.now()+350
  const yieldTask=()=>performance.now()>=deadline?undefined:new Promise(resolve=>setTimeout(resolve,0))
  await yieldTask()
  const pipeline=compileKabuto(canvas)
  await yieldTask()
  const mesh=anatomy()
  await yieldTask()
  const draw=uploadKabuto(pipeline,mesh)
  await yieldTask()
  return draw
}

// The same module also runs as the opening's dedicated rendering worker.
// The first message transfers ownership. Later messages contain only a pose.
if(typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope){
  let draw
  const lost=()=>self.postMessage('lost')
  self.onmessageerror=lost
  self.onmessage=({data})=>{
    try{
      if(!draw){
        data.addEventListener('webglcontextlost',lost,{once:true})
        draw=createKabuto(data)
        draw({turn:0,spread:1,phase:1,reach:1})
        self.postMessage('ready')
      }else{
        draw(data)
        self.postMessage('drawn')
      }
    }catch{lost()}
  }
}
