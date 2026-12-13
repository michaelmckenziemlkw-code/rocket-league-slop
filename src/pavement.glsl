// Macro surface wear, offset from the repeating 3.6 m asphalt microstructure.
vec2 p=vRoad.xz;
float wear=texture2D(uWear,p*.064).r;
float micro=texture2D(uWear,p*.28+vec2(.5,.2)).r;
float albedo=diffuseColor.r;
diffuseColor.rgb=mix(diffuseColor.rgb*2.35,vec3(wear),.105)*vec3(.54,.56,.58);
float rubber=0.;
if(uPad){
  // RING_MARKS
}else{
float ruts=abs(abs(p.x+1.3*sin(p.y*.03)+1.)-.9);
rubber=1.-smoothstep(.0,.68,ruts);
float streaks=texture2D(uWear,p*vec2(.85,.024)).r;
diffuseColor.rgb*=clamp(.65+wear*1.5+streaks*1.4,.51,1.42)*(1.-rubber*.35);
// Interrupted twin braking traces with a coarser bed of rubber near the grid.
float tread = abs(abs(p.x - .58*sin(p.y*.058) + .26)-.98);
float skid=(1.-smoothstep(.085,.18+fwidth(p.x),tread))*(.5+.5*sin(p.y*.16+.8));
float chips=texture2D(uWear,p*vec2(1.24,.39)).r;
float marbles=smoothstep(.32,.43,chips)*(smoothstep(3.,6.,abs(p.x))+.15);
diffuseColor.rgb*=clamp(.94+1.5*(micro-.21)-marbles*.67-skid*(.41+streaks*.33),.24,1.34);
vec4 boxes=texture2D(uGrid,vec2(p.x/16.+.5,.5+p.y/16.));
float edge=abs(p.x);
float aa=max(fwidth(p.x),.006);
float line=1.-smoothstep(.075,.075+aa,abs(edge-7.15));
float pit=1.-smoothstep(.06,.06+aa,abs(p.x+13.5));
float stripe=1.-smoothstep(.045,.045+aa,abs(p.x+14.));
float checked=mod(floor(p.x*3.)+floor(p.y*3.),2.);
float timing=(1.-smoothstep(.333,.333+fwidth(p.y),abs(p.y+6.)))*checked*step(edge,7.15);
float grit=clamp(.85-(.021-albedo)*18.+(micro-.25)*2.3-marbles*.18,.24,.99);
float border=smoothstep(7.23,7.25,edge)*(1.-smoothstep(8.7,8.75,edge));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.155,.112),border*grit*.74);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.45,.012),pit*grit);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75),max(max(timing,line),stripe)*grit);
diffuseColor.rgb=mix(diffuseColor.rgb,boxes.rgb,boxes.a*step(edge,7.1)*step(p.y,7.)*grit);

}
// Water collects in shallow, irregular basins between rubbered-in lines.
float heightField=texture2D(uWear,p*.12+vec2(.71,.34)).r*.44+wear*.51+micro*.05;
float water=smoothstep(.207,.271,heightField+(uDamp-.78)*.134-rubber*.014)*uDamp;
water=max(water,.39*uRain);
diffuseColor.rgb*=1.-water*.54;
