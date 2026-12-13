// The probe sits on the grid, 1.02 m above ground. Reproject a reflected ray
// to the actual tarmac, pit wall, grandstand or bridge before sampling the cube.
// Blend back to a distant sky above the roofline and for broad specular lobes.
uniform bool uSpa;
vec3 localReflection(vec3 ray, float blur){
  if (uSpa) return ray;
  vec3 limit = mix(vec3(-20.,0.,-24.),vec3(13.,48.,140.),step(vec3(0.),ray));
  vec3 reach = abs(limit-vBody)/max(abs(ray),vec3(.0001));
  float distanceToWall = min(reach.x,min(reach.y,reach.z));
  vec3 hit=vBody+ray*distanceToWall;
  float weight=(1.-smoothstep(6.,11.,hit.y))*(1.-smoothstep(.14,.46,blur));
  return normalize(mix(ray,normalize(hit-vec3(0.,1.02,0.)),weight));
}
