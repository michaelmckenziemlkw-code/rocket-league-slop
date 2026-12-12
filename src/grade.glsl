uniform sampler2D photo,glow,depth;
uniform vec4 lens;
uniform float exposure,warm,cold;
uniform vec2 pixel,sun;
varying vec2 vUv;
vec3 curve(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
  vec2 q=vUv-.5;
  float edge=dot(q,q);
  vec2 fringe=pixel*q*edge*2.;
  vec3 c=vec3(texture2D(photo,vUv+fringe).r,texture2D(photo,vUv).g,texture2D(photo,vUv-fringe).b);
  // Thin-lens circle of confusion in screen space, using the resolved depth.
  float z=texture2D(depth,vUv).r;
  float invZ=mix(1./lens.x,1./lens.y,z);
  float coc=min(.011,max(0.,abs(invZ-1./max(lens.z,.1))-.043)*.066)*lens.w/pixel.y;
  if(coc>.45 && lens.z>.0){
    vec3 sum=c;
    float weight=1.;
    for(int i=1;i<=16;i++){
      float r=sqrt(float(i)/16.);
      float phi=float(i)*2.399963;
      vec2 uv=vUv+vec2(cos(phi),sin(phi))*r*coc*pixel;
      vec3 sampleLight=texture2D(photo,uv).rgb;
      float w=1.+min(1.5,max(sampleLight.r,sampleLight.g)*.43);
      sum+=min(sampleLight,vec3(36.))*w;
      weight+=w;
    }
    c=mix(c,sum/weight,smoothstep(.45,1.35,coc));
  }
  c+=texture2D(glow,vUv).rgb*.16;
  vec2 ray=sun-vUv;
  if(warm>.0 && length(ray)<.83){
    // Occluded light shafts from the actual high luminance sky through the structure.
    float scatter=0.;
    float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(2.799,8.337)))*4375.5);
    for(int i=0;i<22;i++){
      float t=(float(i)+jitter)/22.;
      vec3 light=texture2D(glow,vUv+ray*t).rgb;
      scatter+=max(0.,light.r-.38)*t;
    }
    c+=vec3(1.,.51,.21)*scatter*.016*warm*(1.-smoothstep(.0,.83,length(ray)));
  }
  float lum=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.81,.95,1.12),vec3(1.09,1.,.92),smoothstep(.04,.85,lum))*warm+(1.-warm);
  // Keep cool fill in the shaded pit lane and cream in the directly lit concrete.
  float day = 1.-max(warm,cold);
  c *= mix(vec3(1.),mix(vec3(.78,.97,1.22),vec3(1.055,1.,.945),smoothstep(.06,.68,lum)),day);
  c*=mix(vec3(1.),vec3(.72,.92,1.09),cold);
  c=curve(max(c-.004,0.)*exposure*.72*(1.12-edge*.82));
  c=mix(vec3(dot(c,vec3(.23,.7,.07))),c,1.05-day*.08);
  c=pow(max(vec3(.0),c),vec3(.48));
  c+=vec3(.012,.017,.024)*(1.-c);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor=vec4(c+(.5-grain)/163.,1.);
}
