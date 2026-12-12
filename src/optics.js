import * as T from 'three';

// Screen-space sun shafts use the track depth buffer for occlusion, so the
// effect disappears behind the grandstand or when the driver turns away.
export function optics(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1), samples: 2 });
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const film = new T.Scene();
  const uniforms = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    sun: { value: new T.Vector3() },
    pixels: { value: new T.Vector2() },
    warm: { value: 0 },
    beam: { value: 0 },
  };
  film.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `
   varying vec2 v;
   uniform sampler2D frame,depth;
   uniform vec2 pixels;
   uniform vec3 sun;
   uniform float warm,beam;
   float random(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   float z(vec2 uv){return .065/(1.00007065-texture2D(depth,uv).r);}
   void main(){
    vec2 aspect=vec2(pixels.x/pixels.y,1.);
    vec2 screen=(v-.5)*aspect;
    vec2 delta=sun.xy-v;
    float dist=length(delta*aspect);
    float grain=random(v*pixels);
    vec3 base=texture2D(frame,v).rgb;
    float d=z(v);
    float occ=0.;
    if(d<95.){
     for(int i=0;i<8;i++){
      float a=float(i)*2.399+grain*3.;
      vec2 stepv=vec2(sin(a),cos(a))*(float(i)+1.)*min(.007,.03/d)/aspect;
      float dz=d-z(v+stepv);
      occ+=smoothstep(.007,.12,dz)*(1.-smoothstep(.12,1.,dz));
     }
    }
    base*=1.-.048*occ;
    vec3 gold=mix(vec3(1.,.91,.73),vec3(1.,.47,.15),warm);
    if(beam>.0){
     float light=0.;
     for(int i=0;i<16;i++){
      vec2 sampleUv=v+delta*(float(i)+grain)*.0625;
      light+=step(800.,z(sampleUv))*.0625;
     }
     float visible=step(795.,z(sun.xy));
     base+=gold*beam*(light*.49*exp(-dist*4.4)+visible*(.96*exp(-dist*18.)+1.65*exp(-dist*72.)));
     base+=gold*beam*visible*.035*exp(-length((screen+.7*(sun.xy-.5)*aspect))*24.);
    }
    base+=vec3(.009,.013,.021)*(1.-smoothstep(.0,.32,base.g));
    base*=1.-.21*dot(screen,screen);
    gl_FragColor=vec4(base,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(grain-.5)*.019;
   }`,
      }),
    ),
  );
  return (scene, cam, light, warm, quality) => {
    if (quality < 0.75) {
      renderer.render(scene, cam);
      return;
    }
    const size = renderer.getDrawingBufferSize(uniforms.pixels.value);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    const p = uniforms.sun.value;
    p.copy(light.position).sub(light.target.position).add(cam.position).project(cam);
    uniforms.beam.value =
      p.z <= 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1
        ? Math.min(1, (1 - Math.max(Math.abs(p.x), Math.abs(p.y))) * 6)
        : 0;
    p.x = p.x * 0.5 + 0.5;
    p.y = p.y * 0.5 + 0.5;
    uniforms.warm.value = Number(warm);
    renderer.render(film, camera);
  };
}
