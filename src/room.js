import {samples,trackId,selectTrack,tracks,lapLength} from './course.js'
import {drivingMode,selectMode,modes} from './arcade.js'
import {cars} from './catalog.js'
import {clamp} from './physics.js'
import {gridSpawn,interpolate,pose,validPose} from './network-state.js'
import {RaceResults} from './race-results.js'
import {driverName,normalizeNickname} from './nickname.js'
import {validLapProfile} from './lap-profile.js'

export const difficulties=['Турист','Спорт','Профи']
const point=i=>samples[(i+samples.length)%samples.length]
const distance=()=>lapLength/samples.length
// A backwards braking pass converts signed curvature into a safe speed at
// each track sample. AI follows the plan without running 4 contact solves.
const profiles=new WeakMap()
export function pace(level){
 if(!profiles.has(samples))profiles.set(samples,[])
 const list=profiles.get(samples)
 if(list[level])return list[level]
 const speed=samples.map(({index})=>{
  const diff=point(index+4).heading-point(index-4).heading
  const curve=Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff)))/(8*distance())
  return Math.min([44,61,83][level],Math.sqrt([5,8,11][level]/Math.max(curve,.0001)))
 })
 for(let i=samples.length*2-1;i>=0;i--){
  const k=i%samples.length
  speed[k]=Math.min(speed[k],Math.sqrt(speed[(k+1)%samples.length]**2+2*[5,8,11][level]*distance()))
 }
 return list[level]=speed
}
function driveBot(b,dt){
 const spec=cars[b.car], old=b.speed
 const limit=Math.min(pace(b.level)[Math.floor(b.cursor)],spec.gears.at(-1)/3.6)
 const maxAccel=Math.min(11,spec.power*680/spec.mass/Math.max(old,4))*(.7+.15*b.level)
 b.speed+=clamp(limit-old,-13*dt,maxAccel*dt)
 b.cursor=(b.cursor+b.speed*dt/distance())%samples.length
 const n=Math.floor(b.cursor),a=point(n),c=point(n+1),t=b.cursor-n
 const h=interpolate(a.heading,c.heading,t,true)
 const lane=b.lane
 const x=interpolate(a.x,c.x,t)+Math.cos(h)*lane,z=interpolate(a.z,c.z,t)+Math.sin(h)*lane
 b.p=pose({x,z,heading:h,vx:Math.sin(h)*b.speed,vz:-Math.cos(h)*b.speed,speed:b.speed,braking:b.speed<old})
}

export class Room {
 drivers=new Map()
 revision=0
 race=null
 next=1
 constructor(finish=()=>{}){this.finish=finish}
 add(bot=false,car=0,level=1){
  const id=this.next++
  let slot=0
  while([...this.drivers.values()].some(d=>d.slot===slot))slot++
  const d={id,bot,slot,level,car,name:bot?'AI · '+['Luna','André','Kimi','Luka','Eli','Rin'][id%6]:driverName('',id)}
  this.drivers.set(id,d)
  this.place(d)
  return d
 }
 place(d){
  const grid=gridSpawn(d.slot)
  d.p=pose(grid);d.speed=0;d.cursor=grid.index;d.lane=d.slot%2?2.1:-2.1
 }
 remove(id){this.drivers.delete(id);this.race?.remove(id)}
 command(d,msg,now){
  if(!msg||typeof msg!=='object')return false
  switch(msg.type){
   case 'join':
    d.name=driverName(normalizeNickname(msg.name),d.id)
    if(validLapProfile(msg.profile))d.profile=msg.profile
    if(Number.isInteger(msg.car)&&cars[msg.car]){
      if(d.car!==msg.car&&d.identified)this.race?.remove(d.id)
      d.car=msg.car
    }
    d.identified=true
    return true
   case 'pose':
    if(msg.rev!==this.revision||!validPose(msg.p)||now<this.race?.startsAt)return false
    d.p=msg.p
    return this.observe(d,now)
   case 'bot':
    if(!Number.isInteger(msg.car)||!cars[msg.car]||![0,1,2].includes(msg.level)||this.bots>=6)return false
    this.add(true,msg.car,msg.level)
    return true
   case 'remove':
    if(!this.drivers.get(msg.id)?.bot)return false
    this.remove(msg.id)
    return true
   case 'retire':
    this.race?.remove(d.id)
    return true
   case 'rules':
    if(typeof msg.track!=='string'||typeof msg.mode!=='string'||!Object.hasOwn(tracks,msg.track)||!Object.hasOwn(modes,msg.mode))return false
    selectTrack(msg.track);selectMode(msg.mode)
    this.reset()
    return true
   case 'race':
    this.reset()
    this.race=new RaceResults(now+5000)
    for(const entry of this.drivers.values()){
      this.race.add(entry,entry.bot)
      this.race.observe(entry.id,entry.p[0],entry.p[1],now+5000)
    }
    return true
   default:return false
  }
 }
 reset(){
   this.revision++;this.race=null
   for(const d of this.drivers.values())this.place(d)
 }
 get bots(){return [...this.drivers.values()].filter(d=>d.bot).length}
 observe(d,now){
  const result=this.race?.observe(d.id,d.p[0],d.p[1],now)
  if(result&&!d.bot)this.finish(d,result)
  return !!result
 }
 tick(dt,now){
  if(now<this.race?.startsAt)return false
  let dirty=false
  for(const d of this.drivers.values())if(d.bot){
    driveBot(d,dt)
    if(this.observe(d,now))dirty=true
  }
  return dirty
 }
 lobby(now){
  return {type:'lobby',time:now,track:trackId,mode:drivingMode,rev:this.revision,
    start:this.race?.startsAt??null,results:this.race?.entries??[],
    drivers:[...this.drivers.values()].map(({id,car,bot,level,slot,name})=>({id,car,bot,level,slot,name,racing:!!this.race?.racers.get(id)?.timer}))}
 }
 frame(now){return {type:'frame',time:now,rev:this.revision,poses:[...this.drivers.values()].map(d=>[d.id,d.p])}}
}
