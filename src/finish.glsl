vec3 panelN=transformNormalByInverseViewMatrix(nonPerturbedNormal,viewMatrix);
float facing=clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.,1.);
#if defined(ENAMEL)
  // Fine metallic pigment lives below a continuous dielectric clear coat.
  // At grazing angles a longer path through the tinted binder darkens the base.
  vec4 pigment=texture(uGrain,vBody*9.5)-.5;
  float flake=smoothstep(.22,.85,metalnessFactor);
  diffuseColor.rgb*=mix(.48,1.,sqrt(facing))*(1.+pigment.w*.32*flake);
  normal=normalize(normal+mat3(viewMatrix)*pigment.xyz*flake*.16);
  roughnessFactor=clamp(roughnessFactor-pigment.w*.085*flake,.12,.48);
  #ifdef USE_CLEARCOAT
    // Low-amplitude orange peel affects the reflected outline, not the pigment.
    vec3 peel=texture(uGrain,vBody*2.7).xyz-.5;
    clearcoatNormal=normalize(clearcoatNormal+mat3(viewMatrix)*peel*.008);
  #endif
#elif defined(GLAZING)
  // Keep the grazing reflection and darken the view into the unlit cabin.
  diffuseColor.rgb*=mix(.37,.91,smoothstep(.7,1.35,vBody.y));
#elif defined(WEAVE)
  // Stagger the over/under pairs of a 2x2 twill. Fade to satin at distance.
  vec3 axis=abs(panelN);
  vec2 p=axis.y>max(axis.x,axis.z)?vBody.xz:(axis.x>axis.z?vBody.zy:vBody.xy);
  vec2 strand=mat2(.707,.707,-.707,.707)*p*228.;
  float resolved=1.-smoothstep(.2,.94,length(fwidth(strand)));
  float warp=step(2.,mod(floor(strand.x)-floor(strand.y),4.));
  float fibre=sin(3.141593*fract(mix(strand.x,strand.y,warp)));
  float twill=resolved*(warp-.5+.42*(fibre-.63));
  diffuseColor.rgb*=1.+.68*twill;
  roughnessFactor+=.11*twill;
#elif defined(TYRE)
  vec4 dust=texture(uGrain,vBody*4.6)-.5;
  float pickup=texture(uGrain,vBody*vec3(1.7,.45,.45)).r-.5;
  float tread=1.-smoothstep(.48,.95,abs(panelN.x));
  float trackWear=texture(uGrain,vec3(vBody.x*5.,vBody.yz*.041)).g-.5;
  diffuseColor.rgb*=1.+dust.a*.64+pickup*.55+tread*(.28+trackWear*.55);
  normal=normalize(normal+mat3(viewMatrix)*dust.xyz*.19);
  roughnessFactor=clamp(roughnessFactor+pickup*.14-tread*.075-uWetBody*.145,.29,.88);
#elif defined(BRAKE_DISC)
  float zHub=vBody.z>0.?uWheelAxes.y:uWheelAxes.w;
  float radius=length(vBody.yz-vec2(.35,zHub));
  float grooves=texture(uGrain,vec3(radius*12.,.5,.5)).r-.5;
  roughnessFactor+=grooves*.23;
  diffuseColor.rgb*=1.+grooves*.33;
#elif defined(ALLOY)
  vec4 grain=texture(uGrain,vBody*vec3(2.,10.,10.))-.5;
  roughnessFactor+=grain.w*.095;
  normal=normalize(normal+mat3(viewMatrix)*grain.xyz*.035);
#endif
