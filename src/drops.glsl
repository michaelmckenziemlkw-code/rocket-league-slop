// Fixed water beads in body space. Attenuate below a pixel to avoid sparkle in motion.
if (uWetBody > .5){
  vec3 worldN=normalize(transformNormalByInverseViewMatrix(normal,viewMatrix));
  vec3 an=abs(worldN);
  vec2 panel=an.y>max(an.x,an.z)?vBody.xz:(an.x>an.z?vBody.zy:vBody.xy);
  vec2 coord=mat2(.93,.367,-.367,.93)*panel*71.;
  vec2 cell=floor(coord);
  vec3 hash=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  hash+=dot(hash,hash.yzx+33.33);
  hash=fract((hash.xxy+hash.yzz)*hash.zyx);
  vec2 local=fract(coord)-.5+(hash.xy-.5)*.51;
  float radius=.038+.197*hash.z*hash.z;
  float aa=clamp(length(fwidth(coord)),.016,1.);
  float d=length(local)/radius;
  float bead=smoothstep(.22,.6,hash.z)*(1.-smoothstep(.42,1.+aa,d))*(1.-smoothstep(.18,.8,aa));
  vec3 offset=an.y>max(an.x,an.z)?vec3(local.x,0.,local.y):(an.x>an.z?vec3(0.,local.y,local.x):vec3(local,0.));
  vec3 slope=mat3(viewMatrix)*offset*bead*3.;
  normal=normalize(normal+slope);
  #ifdef USE_CLEARCOAT
    clearcoatNormal=normalize(clearcoatNormal+slope);
  #endif
  roughnessFactor=mix(roughnessFactor,.055,bead);
  diffuseColor.rgb*=1.-bead*.23;
  totalEmissiveRadiance+=vec3(.4,.55,.69)*bead*pow(max(0.,dot(local/radius,vec2(-.5,.87))),4.);
}
