import * as T from 'three'
import {PI,mesh,box,label,texture,Batch} from './shapes.js'
const black=0x141823,rubber=0x111217,alloy=0x8e99a7,white=0xf5f2e9
const glass=0x193043
// Body sections run from the nose toward the tail. Each section describes
// a chamfered shoulder and a tapered upper surface.
function shell(body,paint,sections,base){
 const shape=new Batch()
 let prev
 for(const [z,w,h,inset=.82] of sections){
 const ring=[[-w*.92,base,z],[-w,h*.74+base*.26,z],[-w*inset,h,z],[w*inset,h,z],[w,h*.74+base*.26,z],[w*.92,base,z]]
 if(prev)for(let i=0;i<6;i++)shape.quad(prev[i],ring[i],ring[(i+1)%6],prev[(i+1)%6],paint)
 else shape.quad(ring[0],ring[5],ring[3],ring[2],paint)
 prev=ring
 }
 shape.quad(prev[5],prev[0],prev[2],prev[3],paint)
 const m=shape.mesh(body)
 m.material.dispose()
 m.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.37,roughness:.25,side:T.DoubleSide})
 m.castShadow=true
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
 disc(rubber,r,width,0)
 disc(black,r*.66,width+.014,0,.8)
 disc(alloy,r*.47,width+.022,0,.9)
 disc(0x303542,r*.36,width+.028,0)
 disc(accent,r*.145,width+.056,0,.8)
 for(let i=0;i<6;i++)box(spin,0x29303a,0,0,0,width+.042,.032,r*1.25,.7).rotation.x=i*PI/6
 for(const s of [-1,1]){
 const line=mesh(spin,new T.TorusGeometry(r*.83,.008,5,36),accent,s*(width*.5+.002),0,0)
 line.rotation.y=PI/2
 }
 return spin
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
 parts(accent,0,H,.79,.37,.045,.36)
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
 halo.rotation.x=PI/2;halo.scale.y=1.46
 parts(black,0,.71,-.46,.036,.21,.045)
 mesh(body,new T.SphereGeometry(.167,14,9),accent,0,.777,.11)
 parts(glass,0,.8,-.012,.29,.066,.085)
 }else{
 const back=hatch?L*.82:L*.54
 shell(body,paint,[[-L,W*.77,.46],[-L*.91,W*.96,.61],[front,W,.72],[-.86,W*.98,.75],[.56,W,.77],[L*.8,W,.81],[L,W*.92,.66]],.22)
 shell(body,glass,[[-1.05,.84*W,.72],[-.39,.69*W,H-.055],[back*.61,.69*W,H-.03],[back+.29,.86*W,.78]],.68)
 parts(paint,0,H-.035,(back*.61-.39)*.5,1.35*W,.078,back*.61+.43,.6)
 parts(black,0,H+.006,(back*.61-.39)*.5,.31,.009,back*.61+.43)
 parts(black,0,.52,L-.002,1.83*W,.235,.055)
 parts(black,0,.225,L,.94,.18,.073)
 parts(black,0,.38,-L,1.52*W,.17,.054)
 parts(lamp,0,.565,L+.029,1.54*W,.026,.015)
 printed(body,'NEXT    07',0,.405,L+.035,.38,.09,'#edf0e4','#13181d')
 for(const s of [-1,1]){
 parts(black,s*.72*W,.955,.215,.054,.45,.071)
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
 const wheels=[]
 for(const z of [front,rear])for(const sign of [-1,1]){
 const pivot=new T.Group();root.add(pivot)
 pivot.position.set(sign*(spec.track??spec.width-.23)/2,r,z)
 wheels.push({pivot,spin:wheel(pivot,r,formula?(z===front?.31:.386):.261,formula?accent:alloy)})
 }
 const cockpit=new T.Group()
 root.add(cockpit)
 cockpit.position.set(0,formula?.73:.89,-.394)
 const rim=mesh(cockpit,new T.TorusGeometry(.163,.022,6,24),black,0,0,0)
 if(formula)rim.scale.y=.61
 box(cockpit,black,0,0,0,.29,.105,.068)
 box(cockpit,0x42dbcb,0,0,.036,.11,.056,.005)
 for(const s of [-1,1])box(cockpit,paint,s*.153,0,0,.065,.117,.083)
 const flame=mesh(root,new T.ConeGeometry(.15,1.25,8),new T.MeshBasicMaterial({color:0x59e5ff}),0,.277,L+.6)
 flame.rotation.x=PI/2
 const shadow=mesh(root,new T.PlaneGeometry(W*2.88,L*2.6),new T.MeshBasicMaterial({map:texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,15,64,64,64)
  g.addColorStop(0,'#000e');g.addColorStop(.68,'#0008');g.addColorStop(1,'#0000')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 }),transparent:true,depthWrite:false}),0,.04,0)
 shadow.rotation.x=-PI/2;shadow.castShadow=false
 if(ghost)root.traverse(o=>{if(o.material){o.material.transparent=true;o.material.depthWrite=false;o.castShadow=false;o.material.color.set(0xbde2ed)}})
 return {root,body,cockpit,spec,paint,wheels,lamp,flame,shadow,base}
}
