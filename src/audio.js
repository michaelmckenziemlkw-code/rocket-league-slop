// Motor harmonics are engine orders (cycles per crankshaft turn). A filtered
// noise bus models the exhaust, road, tyres and air independently of RPM.
const rnd=Math.random
export class Sound {
 constructor(settings){
  this.settings=settings
  for(const name of ['keydown','pointerdown'])window.addEventListener(name,()=>this.unlock())
 }
 unlock(){
  if(!this.settings.sound||!window.AudioContext)return
  if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
  const c=this.ctx=new AudioContext()
  const limit=c.createDynamicsCompressor()
  limit.threshold.value=-16;limit.ratio.value=5
  this.master=c.createGain()
  this.master.gain.value=.45
  this.master.connect(limit).connect(c.destination)
  this.motor=c.createBiquadFilter();this.motor.type='lowpass'
  this.motor.Q.value=.85;this.motor.connect(this.master)
  this.echo=c.createDelay(.5);this.echo.delayTime.value=.083
  this.reflections=c.createGain()
  this.motor.connect(this.echo).connect(this.reflections).connect(this.master)
  const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=rnd()*2-1
  this.buffer=buffer
  this.layers=[]
  for(const [type,frequency,q,bus] of [['bandpass',110,1.7,this.motor],['lowpass',360,.61],['bandpass',1400,4],['highpass',2100,.4],['bandpass',840,1.2]]){
    const noise=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
    noise.buffer=buffer;noise.loop=true;noise.start(0,rnd()*2)
    filter.type=type;filter.frequency.value=frequency;filter.Q.value=q
    gain.gain.value=0
    noise.connect(filter).connect(gain).connect(bus??this.master)
    this.layers.push({filter,gain})
  }
  this.notes=Array.from({length:10},(_,i)=>{
   const tone=c.createOscillator(),gain=c.createGain()
   tone.type=i===0?'triangle':'sine'
   gain.gain.value=0;tone.connect(gain).connect(this.motor);tone.start()
   return {tone,gain}
  })
  this.pass=c.createOscillator()
  this.pass.type='sawtooth'
  this.pan=c.createStereoPanner()
  this.rival=c.createGain();this.rival.gain.value=0
  this.pass.connect(this.pan).connect(this.rival).connect(this.master);this.pass.start()
 }
 hit(frequency=90,volume=.24,length=.14,noise=false){
  if(!this.ctx||!this.settings.sound)return
  const c=this.ctx,t=c.currentTime
  const source=noise?c.createBufferSource():c.createOscillator()
  if(noise){source.buffer=this.buffer;source.playbackRate.value=.25}
  else {source.frequency.value=frequency;source.frequency.exponentialRampToValueAtTime(frequency*.6,t+length)}
  const out=c.createGain()
  out.gain.setValueAtTime(volume,t);out.gain.exponentialRampToValueAtTime(.0001,t+length)
  source.connect(out).connect(this.master);source.start(t);source.stop(t+length)
 }
 update(v,others,paused){
  if(!this.ctx)return
  const t=this.ctx.currentTime
  const set=(param,value,k=.04)=>param.setTargetAtTime(value,t,k)
  const prefs=this.settings
  set(this.master.gain,prefs.sound&&!document.hidden?prefs.volume/100*(paused?.24:.8):0)
  const load=v.shiftTime?.08:v.throttle
  const order=v.spec.power>800?3:v.spec.drive==='FWD'||v.spec.body==='formula'?2:4
  const crank=v.rpm/60*(1+Math.sin(t*21)*.003+rnd()*.002)
  const speed=v.speed/85
  const slip=Math.min(1,Math.max(0,...v.wheels.map(w=>w.demand-1.08)))
  const rumble=v.wheels.some(w=>w.curb)
  set(this.motor.frequency,(prefs.cockpit?540:830)+v.rpm*(.095+load*.155))
  set(this.reflections.gain,Math.abs(v.x)<12&&Math.abs(v.z)<160?.22:.052)
  const orders=[1,.5,order,order*2,order*3,order*4,order*.5,order+.5,order*1.005,11.8]
  const gain=[.093,.043,.19,.102,.069,.047,.097,.043,.057,.032]
  this.notes.forEach(({tone,gain:g},i)=>{
   set(tone.frequency,Math.max(20,orders[i]*crank),.019)
   set(g.gain,gain[i]*(i===9?speed:.31+load*.74),.02)
  })
  const values=[.11+load*.42,v.airHeight>0?0:(rumble?.58:.19)*speed,.25*slip*Math.min(1,speed*8),.065*speed*speed,v.jet?.32:0]
  this.layers.forEach(({gain},i)=>set(gain.gain,values[i]))
  set(this.layers[0].filter.frequency,70+crank*1.5)
  set(this.layers[1].filter.frequency,rumble?640:150+speed*370)
  set(this.layers[2].filter.frequency,950+slip*440+Math.sin(t*44)*70)
  if(this.gear&&this.gear!==v.gear){this.hit();this.hit(0,.1,.078,true)}
  if(this.load>.6&&load<.18&&v.rpm>4000)this.hit(0,.22,.115,true)
  if(this.previous-v.speed>3)this.hit(0,.52,.33,true)
  if(rumble&&v.speed>4&&t>(this.nextCurb||0)){this.hit(67,.14,.08);this.nextCurb=t+1.6/v.speed}
  this.load=load;this.gear=v.gear;this.previous=v.speed
  let nearest=68
  for(const [key,p] of others){
   if(key==='ghost')continue
   const x=p.x-v.x,z=p.z-v.z,d=Math.hypot(x,z)+1
   if(d>=nearest)continue
   nearest=d
   const radial=(x*(p.vx-v.vx)+z*(p.vz-v.vz))/d
   set(this.pan.pan,(x*Math.cos(v.heading)+z*Math.sin(v.heading))/d)
   set(this.pass.frequency,(70+(p.speed%24)*7)*343/(343+radial))
  }
  set(this.rival.gain,nearest<68?.14/(1+nearest*.23):0)
 }
}
