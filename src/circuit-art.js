import * as T from 'three'
import {Batch,texture,label,random,PI} from './shapes.js'
import {samples,finish,trackId,nearest,barrierDistance} from './course.js'
const at=(p,x,h=0,z=0)=>[p.x+p.nx*x-p.nz*z,p.y+h-z*p.slope,p.z+p.nz*x+p.nx*z]
const near=(i)=>samples[(samples.length+i)%samples.length]
function asphalt(rng){
 const map=texture(512,1024,(c,w,h)=>{
 const a=c.createImageData(w,h)
 const strip=Array.from({length:w},()=>rng()*5)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const n=4*(j*w+i)
  const v=90+rng()*37+strip[i]-Math.exp(-((Math.abs(i-256)-45)**2)/640)*14
  a.data[n]=v;a.data[n+1]=v+2;a.data[n+2]=v+5;a.data[n+3]=255
 }
 c.putImageData(a,0,0)
 c.strokeStyle='#25283328'
 for(let i=0;i<180;i++){
  let x=rng()*w,y=rng()*h
  c.beginPath();c.moveTo(x,y)
  for(let k=0;k<8;k++){x+=rng()*6-3;y+=rng()*4;c.lineTo(x,y)}
  c.stroke()
 }
 })
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
function stand(b,p,side,rng){
 const block=(x,y,z,w,h,d,c)=>b.box(...at(p,x*side,y,z),w,h,d,c,p.heading)
 const steel=0x343b46
 block(17,1.1,0,11,2.4,11.98,steel)
 for(let k=0;k<7;k++){
  const y=2.3+k*.68
  block(12+k*1.35,y,0,1.37,.7,12,0x93949a)
  for(let i=0;i<15;i++){
   const z=i*.78-5.5
   block(12+k*1.35,y+.72,z,.42,.71,.46,[0xd94837,0xf5c956,0x334968,0x242936,0xe5e6db][Math.floor(rng()*5)])
   block(12+k*1.35,y+1.18,z,.26,.26,.26,0x986047)
  }
 }
 for(const x of [12,22])block(x,5,5.8,.17,10,.17,steel)
 block(16,10.03,0,14,.32,12.08,0xebeee7)
 for(let j=0;j<4;j++)block(10+j*3,9.78,0,.24,.31,12,steel)
 block(9.1,9.81,0,.23,.69,12,0xe0412c)
}
function pit(b,p,n){
 const block=(x,y,z,w,h,d,c)=>b.box(...at(p,x,y,z),w,h,d,c,p.heading)
 block(21,3.8,0,13,8,11.95,0xb0b3b0)
 block(14.4,1.82,0,.4,3.7,10.92,0x232937)
 block(14.1,4,0,.52,.57,11.95,n%3?0x263244:0xd43a1b)
 block(14.25,5.78,0,.65,2.5,11.92,0x33536a)
 for(let i=0;i<6;i++)block(13.87,5.78,i*2-5,.14,2.41,.11,0xaecad1)
 for(let j=0;j<3;j++)block(13.3,1.8,j*3.84-3.84,.85,3.62,.31,0xcacbc5)
 block(18.9,7.44,0,14,.4,11.99,0xe6e1d7)
 block(13.9,7.75,0,.36,.33,12,0x303443)
 block(13.3,3.67,0,2.4,.15,11.93,0xe8e5cf)
 block(17,9,0,2,2,9,0x65727a)
 for(let j=0;j<12;j++)block(13.71,8.32,j-5.5,.07,1.37,.07,0x283440)
 block(13.71,9,0,.1,.088,12,0x31343c)
 for(let j=0;j<4;j++)block(13.62,5.08+j*.44,0,.07,.033,12,0x708586)
}
function gantry(group,b,p,title){
 const frame=(x,y,z,w,h,d,c)=>b.box(...at(p,x,y,z),w,h,d,c,p.heading)
 for(const x of [-8.85,8.85]){
  for(const z of [-.65,.65])frame(x,3.5,z,.34,7,.35,0x252a32)
  frame(x,6.84,0,.49,1.35,1.64,0x363948)
 }
 frame(0,6.81,0,18.3,1.88,1.35,0x141d2a)
 frame(0,5.91,.73,18.4,.083,.05,0xf7a325)
 const sign=new Batch()
 sign.quad(at(p,-9,5.99,.69),at(p,9,5.99,.69),at(p,9,7.69,.69),at(p,-9,7.69,.69),0xffffff)
 sign.mesh(group,label(title,'#ffffff','#151e2f',1536,150),true)
}
function forest(b,rng,p,side){
 const d=side*(15+39*rng())
 const [x,y,z]=at(p,d)
 if(nearest(x,z,false).distance<13)return
 const size=6+rng()*15
 const tint=[0x244d37,0x396142,0x355434,0x27483d,0x597337][Math.floor(rng()*5)]
 b.cone(x,y-6,z,.43,size*.67,0x372d24,4,.28)
 b.cone(x,y+size*.09,z,size*.235,size*.77,tint,6)
 b.cone(x,y+size*.44,z,size*.171,size*.62,tint,6)
}
export function circuit(){
 const group=new T.Group(),rng=random()
 const spa=trackId==='spa'
 const tex=asphalt(rng)
 const ad=label('APEX     •     NEXT', '#fff','#202730')
 const count=samples.length
 const onGrid=i=>spa?(i<92||i>count-55):i<45
 const start=new Batch()
 for(let n=0;n<count;n+=96){
 const b=new Batch(),paving=new Batch(),ads=new Batch(),detail=new Batch()
 for(let i=n;i<Math.min(n+96,count);i++){
  const p=near(i),q=near(i+1)
  function strip(a,c,h,color,endA=a,endC=c,hh=h){
    b.quad(at(p,a,h),at(p,c,h),at(q,endC,hh),at(q,endA,hh),color)
  }
  paving.quad(at(p,-5.88),at(p,5.88),at(q,5.88),at(q,-5.88),0xffffff,0,i/11,1,(i+1)/11)
  for(const side of [-1,1]){
    const wall=barrierDistance(p,side)*side,next=barrierDistance(q,side)*side
    strip(5.58*side,5.74*side,.024,0xfcf9ee)
    strip(5.76*side,6.54*side,.012, Math.floor(i/2)%2?0xd3261f:0xf9eed7)
    strip(6.54*side,wall,.005,onGrid(i)||Math.abs(wall)>11?0x666669:0x497e62,6.54*side,next)
    b.quad(at(p,wall,-.14),at(q,next,-.14),at(q,next,1.03),at(p,wall,1.03),onGrid(i)?0xbebebb:(i%16<8?0xcd3426:0xf3b932))
    b.quad(at(p,wall,1.03),at(q,next,1.03),at(q,next+side*.5,1.03),at(p,wall+side*.5,1.03),0xe6dfcd)
    if(i%2===0){
      const f=near(i+2),w=barrierDistance(f,side)*side
      b.box(...at(p,wall+side*.28,1.91),.082,2.25,.085,0x444854,p.heading)
      for(const h of [1.32,2.92])b.quad(at(p,wall+side*.28,h),at(f,w+side*.28,h),at(f,w+side*.28,h+.043),at(p,wall+side*.28,h+.043),0x414951)
    }
    if(i%6===0&&(onGrid(i)||i%72<18)){
      const f=near(i+6),w=barrierDistance(f,side)*side-side*.21
      ads.quad(at(p,wall-side*.21,.07),at(f,w,.07),at(f,w,1.01),at(p,wall-side*.21,1.01),0xffffff,side>0?1:0,0,side>0?0:1,1)
    }
    strip(wall,side*76,-.19,i%10<5?0x617c40:0x668044,next,side*76,-8)
    if(!onGrid(i)&&rng()<.59)forest(detail,rng,p,side)
  }
  if(onGrid(i)&&i%6===0){
   stand(detail,p,-1,rng)
   pit(detail,p,i/6)
   if(i%18===0){
    const x=-10.88
    detail.box(...at(p,x,7),.088,13.8,.086,0xadb7be,p.heading)
    for(let k=0;k<3;k++)detail.box(...at(p,x,12.87,k*.73+.47),.053,1.42,.735,[0x15151c,0xffd534,0xe6381b][k],p.heading)
   }
  }
  if(i===finish.index+12)gantry(group,b,p,spa?'///    SPA   •   FRANCORCHAMPS    ///':'///    BLACKRIDGE    ///')
  else if(i%510===410)gantry(group,b,p,'APEX     /     CIRCUIT      +      NEXT')
 }
 paving.mesh(group,tex)
 b.mesh(group).castShadow=true
 if(ads.xyz.length)ads.mesh(group,ad)
 if(detail.xyz.length)detail.mesh(group).castShadow=true
 }
 for(let i=0;i<32;i++)for(let j=0;j<3;j++){
   const a=i*.35-5.6,h=j*.35
   start.quad(at(finish,a,.026,h),at(finish,a+.35,.026,h),at(finish,a+.35,.026,h-.35),at(finish,a,.026,h-.35),(i+j)%2?0xecefe8:0x14151a)
 }
 for(let i=0;i<20;i++){
   const p=near(finish.index-4-i*2),x=i%2?2.1:-2.1
   for(const s of [-1,1]){
    const a=x+s*1.47
    start.quad(at(p,a,.03,-2.8),at(p,a+.105,.03,-2.8),at(p,a+.105,.03,-1),at(p,a,.03,-1),0xf1eddd)
   }
   start.quad(at(p,x-1.47,.03,-2.8),at(p,x+1.575,.03,-2.8),at(p,x+1.575,.03,-2.66),at(p,x-1.47,.03,-2.66),0xfff9df)
 }
 start.mesh(group)
 return group
}

export function mountains(){
 const b=new Batch(),rng=random(158)
 for(let layer=0;layer<3;layer++){
 const radius=350+layer*134,N=98
 const top=Array.from({length:N},(_,i)=>38+Math.sin(i*.36+layer)*18+Math.cos(i*.73)*8+rng()*14+layer*36)
 const v=(i,h)=>[Math.cos(i*2*PI/N)*radius,h,Math.sin(i*2*PI/N)*radius]
 for(let i=0;i<N;i++){
 const a=top[i],c=top[(i+1)%N]
 b.quad(v(i,-180),v(i,a),v(i+1,c),v(i+1,-180),[0x254437,0x365364,0x476487][layer])
 if(!layer)for(let k=0;k<9;k++){
 const [x,y,z]=v(i+k/9,a+(c-a)*k/9)
 b.cone(x,y-4,z,3,7+rng()*7,0x264938,4)
 }
 }
 }
 const group=new T.Group()
 b.mesh(group)
 return group
}
