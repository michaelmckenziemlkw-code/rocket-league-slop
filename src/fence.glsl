// A wire is narrower than a distant depth texel. Intersect the light ray with
// each fence and filter the same cutout pattern used on the visible panels.
#define TRACK_FENCE
uniform bool uPad;
uniform sampler2D fenceMask;
uniform vec2 fenceSides, fenceRepeat;
uniform vec4 fenceBounds;
uniform float fenceOpacity;
float panelTransmission(vec3 origin, vec3 sun, float plane, float side) {
  float t=(plane-origin.x)/sun.x;
  vec3 hit=origin+t*sun;
  vec2 uv=vec2(side*hit.z,hit.y-fenceBounds.z)*fenceRepeat;
  float wire=texture2D(fenceMask,uv).a;
  bool inside=t>0. && hit.z>=fenceBounds.x && hit.z<=fenceBounds.y
    && hit.y>=fenceBounds.z && hit.y<=fenceBounds.w;
  return inside ? 1.-wire*fenceOpacity : 1.;
}
float meshTransmission(vec3 origin, vec3 sun) {
  if(uPad || abs(sun.x)<.001) return 1.;
  return panelTransmission(origin,sun,fenceSides.x,-1.)*
    panelTransmission(origin,sun,fenceSides.y,1.);
}
