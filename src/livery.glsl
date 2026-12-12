// Project the livery in vehicle space, including across seams between the nose panels.
vec3 ink=vec3(.007,.011,.021);
float x=abs(vBody.x);
float z=vBody.z;
float y=vBody.y;
if(z>.56 && x<.235){
  float w=.109-.024*smoothstep(1.35,2.4,z);
  float aa=clamp(fwidth(x),.0001,.01);
  float line=1.-smoothstep(.006-aa,.006+aa,abs(x-w-.017));
  diffuseColor.rgb=mix(ink,diffuseColor.rgb,smoothstep(w-aa,w+aa,x));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.9,1.),line);
}
if(z>1.8 && x>.56 && x<.93) {
  float band=x-.22*(z-2.);
  if(band>.67 && band<.79) diffuseColor.rgb=ink;
  if(band>.805 && band<.83) diffuseColor.rgb=vec3(.89);
}
if(z<.42 && z>-1.9 && x>.24){
  float edge=y+.18*(z+.21);
  float aa=clamp(fwidth(edge),.0001,.01);
  diffuseColor.rgb=mix(ink,diffuseColor.rgb,smoothstep(.467-aa,.467+aa,edge));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9),1.-smoothstep(.008-aa,.008+aa,abs(edge-.486)));
}
vec2 logo=vec2(-sign(vBody.x)*(z+.367)/.706,(y-.336)/.155)+.5;
if(z < -2. && y>.72){
  diffuseColor.rgb=ink;
  logo=vec2(vBody.x/.98,(y-1.024)/.131)+.5;
}
if((x>.315 || z < -2.) && all(lessThan(abs(logo-.5),vec2(.5)))) {
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93),texture2D(uTeam,logo).a);
}
vec2 number=vec2(vBody.x/.18,(1.59-z)/.32)+.5;
if(y>.365 && all(lessThan(abs(number-.5),vec2(.5)))) {
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98),texture2D(uNumber,number).a);
}
