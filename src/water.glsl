if(!uProbe && uDamp>.0){
  vec4 projected=uProject*vec4(vRoad,1.);
  vec2 texcoord=projected.xy/projected.w*.5+.5;
  float grazing=pow(1.-clamp(abs(dot(normalize(vViewPosition),nonPerturbedNormal)),.0,1.),3.);
  vec2 offset=texture2D(normalMap,vNormalMapUv).xy-.5;
  vec2 waviness=texture2D(normalMap,p*.038).xy-.5;
  texcoord+=(offset*(1.-water)*.059+waviness*.018)*vec2(.55,1.);
  if(uRain>.5){
    vec2 grid=p*3.1;
    vec2 seed=floor(grid);
    float random=fract(sin(dot(mod(seed,113.),vec2(12.32,34.41)))*1234.56);
    float age=fract(uTime*1.9+random*13.);
    vec2 delta=fract(grid)-.5+.32*vec2(random-.5,fract(random*7.)-.5);
    float radius=length(delta);
    texcoord+=delta*.075*sin(100.*(radius-age*.46))*(1.-smoothstep(.0,.11,abs(radius-age*.46)))*(1.-age);
  }
  vec3 reflected=textureLod(uMirror,clamp(texcoord,.002,.998),max(0.,3.8-3.6*water)).rgb;
  float shine=mix(.05,.87,grazing)*(.08*uDamp+.92*water);
  #ifdef SECTOR
    shine *= (1.-grass)*(1.-smoothstep(.18,1.35,abs(dot(uPlane,vec4(vRoad,1.)))))*
      (1.-smoothstep(42.,95.,length(vViewPosition)));
  #endif
  outgoingLight=mix(outgoingLight,min(reflected,vec3(16.)),shine);
}
// Short, diverging headlight spill in the spray.
vec2 localCar=(uVehicleFrame*vec4(vRoad,1.)).xz;
float beamZ=max(localCar.y-1.95,.0);
float beamX=(abs(localCar.x)-.68-.063*beamZ)/(.26+.175*beamZ);
if(uLights) outgoingLight+=vec3(.135,.16,.19)*uRain*smoothstep(.15,1.7,beamZ)*exp(-beamZ*.27-beamX*beamX);
// Contact under the floor, tyre footprints and accumulated dirt by the walls.
float floorDist=length(max(abs(localCar)-uFloor,0.));
vec2 wheel=vec2(abs(localCar.x),localCar.y);
vec2 scalePatch=vec2(1.,.79);
float footprint=min(length((wheel-uAxles.xy)*scalePatch),length((wheel-uAxles.zw)*scalePatch));
float contact=(.17+.83*smoothstep(.0,.79,floorDist))*(.12+.88*smoothstep(.04,.32,footprint));
float corner=uPad?1.:.45+.55*smoothstep(.0,.73,min(abs(p.x+9.),abs(p.x-9.5)));
#ifdef SECTOR
corner=.53+.47*smoothstep(.0,.8,vMargin.w);
#endif
outgoingLight*=mix(contact,1.,float(uProbe))*corner;
// The reflection probe sees the pad from grazing angles and its down
// face looks directly into the centre of the triangle fan. A single
// non-finite HDR texel would propagate through every roughness level.
if (uProbe) {
  if (any(isnan(outgoingLight)) || any(isinf(outgoingLight))) outgoingLight=vec3(.11);
  outgoingLight=clamp(outgoingLight,vec3(0.),vec3(24.));
}
