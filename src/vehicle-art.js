import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {PI,mesh,box,label,texture} from './shapes.js'
const black=0x141823,rubber=0x111217,alloy=0x8e99a7,white=0xf5f2e9
const glass=0x193043
// Sweep rounded cross sections down longitudinal splines. Shoulder radius
// and roof taper are independent, so glass, sidepods and chassis share seams.
function shell(body,paint,sections,base){
 const curves=[]
 const n=28,steps=sections.length*6
 for(let i=0;i<n;i++){
   const a=i*2*PI/n
   curves.push(new T.CatmullRomCurve3(sections.map(([z,w,h,inset=.82])=>{
     const x=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.45
     const t=.5+.5*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.53
     return new T.Vector3(x*w*(1-(1-inset)*t**3),base+(h-base)*t,z)
   })))
 }
 const xyz=[],index=[]
 for(let j=0;j<=steps;j++)for(let i=0;i<n;i++){
   xyz.push(...curves[i].getPoint(j/steps).toArray())
   if(j===steps)continue
   const a=j*n+i,b=j*n+(i+1)%n
   index.push(a,b,b+n,a,b+n,a+n)
 }
 for(let i=2;i<n;i++){
   const e=steps*n
   index.push(0,i,i-1,e,e+i-1,e+i)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(index);g.computeVertexNormals()
 const window=paint===glass
 const mat=new T.MeshPhysicalMaterial({color:paint,metalness:window?.68:.41,roughness:window?.08:.237,clearcoat:1,clearcoatRoughness:.152})
 mesh(body,g,mat,0,0,0)
}
function printed(body,text,x,y,z,w,h,bg,ink='#fff'){
 const mat=new T.MeshBasicMaterial({map:label(text,ink,bg,512,96),side:T.DoubleSide})
 const m=mesh(body,new T.PlaneGeometry(w,h),mat,x,y,z)
 m.castShadow=false
 return m
}
function wheel(w,r,width,accent){
 const spin=new T.Group();w.add(spin)
 function disc(color,radius,thick,offset,shine=0){
 const obj=mesh(spin,new T.CylinderGeometry(radius,radius,thick,32),color,offset,0,0,shine)
 obj.rotation.z=PI/2
 return obj
 }
 const profile=[[-.5,.57],[-.508,.82],[-.482,.956],[-.438,.993],[-.387,1],[.387,1],[.438,.993],[.482,.956],[.508,.82],[.5,.57]]
 const tire=mesh(spin,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(y*r,x*width)),64),new T.MeshStandardMaterial({color:0x17181c,roughness:.65,side:T.DoubleSide}),0,0,0)
 tire.rotation.z=PI/2
 for(let k=0;k<3;k++){
   const line=mesh(spin,new T.TorusGeometry(r*.997,.002,5,52),rubber,(k-1)*width*.25,0,0)
   line.rotation.y=PI/2
 }
 disc(black,r*.66,width+.014,0,.8)
 disc(alloy,r*.47,width+.022,0,.9)
 disc(0x303542,r*.36,width+.028,0)
 disc(accent,r*.145,width+.056,0,.8)
 for(let i=0;i<6;i++)box(spin,0x29303a,0,0,0,width+.042,.032,r*1.25,.7).rotation.x=i*PI/6
 for(const s of [-1,1]){
 const line=mesh(spin,new T.TorusGeometry(r*.83,.008,5,36),accent,s*(width*.5+.002),0,0)
 line.rotation.y=PI/2
 }
 batchRigid(spin)
 return spin
}
// Merge rigid details in local space. The four spinning wheels, steerable
// front pivots, brake lights, glass and display remain separate.
function batchRigid(parent){
 const groups=new Map()
 for(const m of parent.children){
  if(!m.isMesh||m.material.type!=='MeshStandardMaterial'||m.material.map||m.userData.window||m.material.side!==T.FrontSide)continue
  const key=Math.round(m.material.roughness*5)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(m)
 }
 for(const items of groups.values()){
  if(items.length<2)continue
  const geometries=items.map(m=>{
   m.updateMatrix()
   const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
   g.applyMatrix4(m.matrix)
   const colors=new Float32Array(g.attributes.position.count*3)
   for(let j=0;j<colors.length;j+=3)m.material.color.toArray(colors,j)
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   m.removeFromParent()
   return g
  })
  const mat=items[0].material.clone()
  mat.color.set(0xffffff);mat.vertexColors=true
  mesh(parent,mergeGeometries(geometries),mat,0,0,0)
 }
}

export function model(spec,paint=spec.paint,ghost=false){
 const root=new T.Group(),body=new T.Group()
 root.add(body)
 const formula=spec.body==='formula',hatch=spec.body==='hatch',buggy=spec.body==='buggy'
 const accent=formula?0xffdc38:0xf9f4dc
 const W=spec.width/2,L=spec.length/2,H=spec.height,r=spec.tire
 const rear=spec.wheelbase*spec.loadFront,front=rear-spec.wheelbase
 const parts=(...args)=>box(body,...args)
 const lamp=new T.MeshBasicMaterial({color:0xe72718})
 const led=new T.MeshBasicMaterial({color:0xfff8d3})
 const base=parts(black,0,.155,0,W*(formula?1.38:1.9),.087,2*L*(formula?.57:.95))
 if(formula){
 shell(body,paint,[[-L,.115,.32],[front,.215,.5],[-.42,.34,.61],[.57,.4,.69],[rear,.23,.49],[L*.82,.2,.39]],.18)
 shell(body,black,[[.25,.22,.85],[.7,.24,H],[1.3,.14,.71],[rear+.22,.16,.51]],.36)
 parts(accent,0,H,.79,.317,.035,.291)
 const number=printed(body,'07',0,.448,-1.978,.181,.227,'#121522','#ffda30')
 number.rotation.x=-1.411
 for(let k=0;k<3;k++){
  parts(black,0,.227+.054*k,-L+.056+k*.085,W*1.86,.017,.097).rotation.x=.18
  for(const s of [-1,1]){
    parts(black,.6*s,.267+k*.045,-L+.23+k*.039,.57,.018,.074).rotation.x=.24
    parts(accent,.91*s,.339,-L+.127,.01,.018,.38)
  }
 }
 for(const s of [-1,1]){
  for(let k=0;k<6;k++){
   parts(black,s*.574,.562-k*.009,.285+k*.071,.155,.019,.036).rotation.z=-s*.16
  }
  const sponsor=printed(body,'A P E X',s*.808,.398,.333,.53,.138,'#10151f')
  sponsor.rotation.y=s*PI/2
  const bar=parts(black,s*.193,.786,.21,.03,.18,.051)
  bar.rotation.x=-.44
 }
 parts(black,0,.22,-L+.13,W*1.93,.085,.38)
 parts(paint,0,.945,L-.28,W*1.12,.10,.35)
 parts(black,0,.81,L-.21,W*1.09,.18,.26)
 parts(accent,0,.951,L-.098,W*1.115,.018,.036)
 printed(body,'A P E X   /   0 7',0,.86,L-.076,W*1.09,.16,'#111720')
 parts(black,0,.205,L-.61,W*1.28,.116,1.13).rotation.x=-.114
 for(let k=-4;k<=4;k++)parts(black,k*.15,.195,L-.32,.024,.214,.51).rotation.x=-.15
 for(let k=0;k<4;k++)parts(lamp,0,.32+.04*k,L-.051,.115,.029,.057)
 const exhaust=mesh(body,new T.CylinderGeometry(.076,.076,.31,12),alloy,0,.561,L-.27,.8)
 exhaust.rotation.x=PI/2
 parts(black,0,.56,L-.11,.113,.113,.055)
 parts(black,0,.633,L-.16,1.04,.037,.13)
 parts(black,0,1.019,L-.15,1.21,.02,.082)
 for(const s of [-1,1]){
  parts(black,s*.43,.46,rear+.19,.84,.025,.054).rotation.z=s*.23
  parts(black,s*.39,.29,rear+.25,.79,.026,.067).rotation.z=-s*.18
  parts(accent,s*.33,.603,.41,.035,.025,.94).rotation.x=.086
  parts(black,s*.36,.382,L-.42,.45,.045,.36)
 }
 for(const s of [-1,1]){
 const pod=new T.Group()
 body.add(pod);pod.position.x=s*W*.48
 shell(pod,paint,[[-.55,.18,.43],[-.22,.31,.59],[.59,.335,.54],[rear-.35,.15,.31]],.18)
 parts(black,s*W*.51,.43,-.54,.34,.2,.08)
 parts(accent,s*W*.75,.31,.05,.04,.063,1)
 parts(black,s*.114,.58,L-.26,.045,.58,.21)
 parts(paint,s*W*.57,.83,L-.22,.045,.37,.45)
 parts(accent,s*W*.57,1.02,L-.22,.052,.025,.46)
 parts(black,s*W*.91,.276,-L+.13,.045,.23,.43)
 for(const z of [rear,front])for(const side of [-1,1]){
 parts(black,.5*s,r,z+side*.15,.78,.044,.058).rotation.y=s*side*.48
 }
 parts(black,s*.37,.61,-.39,.24,.036,.035)
 parts(paint,s*.49,.66,-.4,.15,.09,.11)
 }
 const halo=mesh(body,new T.TorusGeometry(.298,.028,8,26),black,0,.8,-.028)
 halo.rotation.x=PI/2;halo.scale.y=1.46;halo.position.y=.856
 parts(black,0,.71,-.46,.036,.21,.045).userData.window=true
 mesh(body,new T.SphereGeometry(.167,32,20),accent,0,.777,.11).userData.window=true
 parts(glass,0,.8,-.012,.29,.066,.085).userData.window=true
 }else{
 const back=hatch?L*.82:L*.54
 shell(body,paint,[[-L,W*.77,.46],[-L*.91,W*.96,.61],[front,W,.72],[-.86,W*.98,.75],[.56,W,.77],[L*.8,W,.81],[L,W*.92,.66]],.22)
 shell(body,glass,[[-1.05,.84*W,.72],[-.39,.69*W,H-.055],[back*.61,.69*W,H-.03],[back+.29,.86*W,.78]],.68)
 shell(body,paint,[[-.448,.56*W,H-.034],[-.29,.625*W,H],[back*.48,.6*W,H+.018],[back*.67,.54*W,H-.012]],H-.068)
 body.children.at(-1).userData.window=true
 parts(black,0,.52,L-.002,1.83*W,.235,.055)
 parts(black,0,.225,L,.94,.18,.073)
 parts(black,0,.38,-L,1.52*W,.17,.054)
 parts(lamp,0,.565,L+.029,1.54*W,.026,.015)
 printed(body,'NEXT    07',0,.405,L+.035,.38,.09,'#edf0e4','#13181d')
 for(const s of [-1,1]){
 parts(black,s*.717*W,(H+.67)/2,.215,.044,H-.747,.047)
 parts(paint,s*.97*W,.81,-.63,.19,.09,.15)
 parts(black,s*.982*W,.23,0,.067,.135,spec.wheelbase*.81)
 parts(accent,s*.992*W,.33,0,.03,.046,spec.wheelbase*.72)
 parts(led,s*.577*W,.535,-L*.977,.432,.054,.13).rotation.y=-s*.18
 for(let k=0;k<3;k++)parts(lamp,s*(.42+.138*k)*W,.53,L+.04,.091,.119,.022).rotation.z=-.22
 parts(black,s*.49,.78,L*.83,.044,.423,.127).rotation.x=.26
 parts(black,s*.928*W,1.005,L*.853,.035,.15,.271)
 const pipe=mesh(body,new T.CylinderGeometry(.065,.065,.185,12),alloy,s*.613,.218,L-.023,.8)
 pipe.rotation.x=PI/2
 parts(rubber,s*.614,.218,L+.07,.087,.097,.012)
 if(buggy)parts(black,s*.67,.99,.42,.072,.089,1.55)
 }
 parts(black,0,1.01,L*.859,W*1.87,.067,.225)
 parts(paint,0,1.017,L*.919,W*1.86,.03,.025)
 }
 // Sill details, mirrors and the in-car instrument binnacle.
 if(!formula){
   for(const side of [-1,1]){
    for(const z of [front,rear]){
      const fender=mesh(body,new T.TorusGeometry(r+.055,.038,8,36,Math.PI),paint,side*(W-.018),r,z)
      fender.rotation.y=PI/2
    }
    const badge=printed(body,'07',side*(W+.008),.509,.073,.30,.192,'#edf0e3','#181d26')
    badge.rotation.y=side*PI/2
    parts(black,side*.69,.909,-.64,.047,.53,.069).rotation.x=.86
   }
   for(const s of [-1,1]){
    parts(black,s*.63,.42,-L*.958,.479,.091,.087).rotation.y=-s*.18
    for(let i=0;i<6;i++)parts(black,s*.47,.748,-1.03-i*.036,.227,.017,.024)
   }
 }
 const wheels=[]
 for(const z of [front,rear])for(const sign of [-1,1]){
 const pivot=new T.Group();root.add(pivot)
 pivot.position.set(sign*(spec.track??spec.width-.23)/2,r,z)
 wheels.push({pivot,spin:wheel(pivot,r,formula?(z===front?.31:.386):.261,formula?accent:alloy)})
 }
 const cockpit=new T.Group()
 root.add(cockpit)
 if(formula)box(body,black,0,.637,-.135,.49,.032,.57)
 cockpit.position.set(0,formula?.724:.871,formula?-.39:-.466)
 const rim=mesh(cockpit,new T.TorusGeometry(.164,.019,14,62),new T.MeshStandardMaterial({color:0x151819,roughness:.65}),0,0,0)
 if(formula)rim.scale.y=.61
 const weave=texture(64,64,c=>{
   c.fillStyle='#16171d';c.fillRect(0,0,64,64)
   for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    c.fillStyle=(i+j)%4<2?'#31343b':'#1c2026'
    c.fillRect(i*4,j*4,4,3)
   }
 })
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(5,2)
 const carbon=new T.MeshStandardMaterial({map:weave,roughness:.46,metalness:.15})
 box(cockpit,carbon,0,0,0,.273,.136,.049)
 const lcd=texture(384,192,()=>{})
 const screen=mesh(cockpit,new T.PlaneGeometry(.146,.073),new T.MeshBasicMaterial({map:lcd,toneMapped:false}),0,.01,.026)
 screen.castShadow=false
 let before
 function instruments(v){
  const key=[v.gear,Math.round(v.speed*3.6),Math.round(v.rpm/50)*50].join('-')
  if(before===key)return
  before=key
  const c=lcd.image.getContext('2d')
  c.fillStyle='#0a0d16';c.fillRect(0,0,384,192)
  c.font='bold 102px sans-serif';c.fillStyle='#e2ff4d'
  c.fillText(v.gear<0?'R':v.gear,24,124)
  c.fillStyle='#ffffff';c.font='bold 59px monospace'
  c.fillText(String(Math.round(v.speed*3.6)).padStart(3,' '),133,89)
  c.font='bold 24px monospace';c.fillStyle='#92c3dd'
  c.fillText('KM/H',261,89)
  c.fillText('RPM   '+Math.round(v.rpm/50)*50,136,130)
  c.fillText('APEX  /  RACE CONTROL',24,174)
  for(let i=0;i<18;i++){
   c.fillStyle=(v.rpm/v.redline)*18<i?'#202934':i<9?'#6bfd70':i<14?'#ffcd42':'#ff421c'
   c.fillRect(13+20*i,7,17,14)
  }
  lcd.needsUpdate=true
 }
 for(const s of [-1,1]){
  const glove=mesh(cockpit,new T.SphereGeometry(.052,20,16),new T.MeshStandardMaterial({color:0x262a34,roughness:.8}),s*.159,-.008,.011)
  glove.scale.set(.74,1.32,.93)
  box(cockpit,paint,s*.17,-.036,.052,.045,.009,.011)
  box(cockpit,carbon,s*.12,.028,-.033,.051,.15,.008)
  for(let i=0;i<3;i++){
    const dial=mesh(cockpit,new T.CylinderGeometry(.010,.012,.008,16),[0xe43421,0x4abde1,0xf5c03a][i],s*.101,.044-i*.035,.029)
    dial.rotation.x=PI/2
  }
  for(const x of [.082,.118])for(const y of [.056,-.056]){
   mesh(cockpit,new T.SphereGeometry(.0036,6,6),alloy,s*x,y,.026)
  }
 }
 if(!formula){
   const dash=new T.Group()
   root.add(dash)
   box(dash,carbon,0,.788,-.67,1.52,.092,.29)
   box(dash,black,0,.712,-.186,1.65,.048,.719)
   for(const s of [-1,1]){
    for(let i=0;i<4;i++)box(dash,black,s*.43,.845,-.65-i*.022,.18,.01,.012)
    box(dash,black,s*.594,1.02,-.475,.081,.71,.084).rotation.x=.755
   }
   dash.userData.interior=true
 }
 const flame=mesh(root,new T.ConeGeometry(.15,1.25,8),new T.MeshBasicMaterial({color:0x59e5ff}),0,.277,L+.6)
 flame.rotation.x=PI/2
 const shadow=mesh(root,new T.PlaneGeometry(W*2.88,L*2.6),new T.MeshBasicMaterial({map:texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,15,64,64,64)
  g.addColorStop(0,'#000e');g.addColorStop(.68,'#0008');g.addColorStop(1,'#0000')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 }),transparent:true,depthWrite:false}),0,.04,0)
 shadow.rotation.x=-PI/2;shadow.castShadow=false
 if(!formula)body.traverse(o=>{if(o.material?.color?.getHex()===glass)o.userData.window=true})
 batchRigid(body)
 if(ghost)root.traverse(o=>{if(o.material){o.material.transparent=true;o.material.depthWrite=false;o.castShadow=false;o.material.color.set(0xbde2ed)}})
 return {root,body,cockpit,instruments,spec,paint,wheels,lamp,flame,shadow,base}
}
