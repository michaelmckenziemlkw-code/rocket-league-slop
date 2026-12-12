import * as T from 'three';
import { random, texture, PI } from './shapes.js';

// Each branch is composited into an alpha atlas once. Crossed cards use
// depth testing, mip maps and alpha-tested shadows instead of sorted sprites.
export function spruce() {
  const rng = random(99221);
  return texture(512, 1024, (c, w, h) => {
    c.fillStyle = '#322d23';
    c.fillRect(251, 90, 10, h);
    for (let row = 0; row < 121; row++) {
      const y = 935 - row * 7.5;
      c.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const angle = rng() * 2 * PI;
        const radius = (0.38 + 0.62 * rng()) * Math.pow(y / 950, 0.71) * 240;
        const dx = Math.cos(angle) * radius;
        const dy = radius * (0.21 + Math.sin(angle) * 0.14) - 22;
        const light = 18 + 16 * rng() + (1 - y / 950) * 8;
        c.strokeStyle = 'hsl(' + (107 + 27 * rng()) + ' 28% ' + light + '%)';
        c.lineWidth = 2;
        c.beginPath();
        for (let j = 0; j < 90; j++) {
          const u = rng(),
            x = w / 2 + dx * u,
            t = y + dy * u;
          const l = radius * (1 - u) * 0.3 + 6;
          c.moveTo(x, t);
          c.lineTo(x + (rng() - 0.5) * l, t + (rng() - 0.44) * l);
        }
        c.stroke();
      }
    }
  });
}

export function roadMaterial() {
  const loader = new T.TextureLoader();
  function map(key) {
    const m = loader.load('/track-' + key + '.jpg');
    m.wrapS = m.wrapT = T.RepeatWrapping;
    m.anisotropy = 8;
    if (key === 'Diffuse') m.colorSpace = T.SRGBColorSpace;
    return m;
  }
  const asphalt = new T.MeshStandardMaterial({
    map: map('Diffuse'),
    normalMap: map('nor_gl'),
    roughnessMap: map('Rough'),
    normalScale: new T.Vector2(0.47, 0.47),
    roughness: 0.65,
    metalness: 0.06,
    side: T.DoubleSide,
  });
  asphalt.color.setScalar(3.2);
  asphalt.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
  #include <map_fragment>
  float edge = abs(vMapUv.x - 1.5);
  float streak = 1.0 - smoothstep(.015,.18,abs(edge-.23+.11*sin(vMapUv.y*.12)));
  float band = smoothstep(1.34,1.5,edge);
  diffuseColor.rgb *= 1.-streak*.32-band*.28;
  `,
    );
  };
  return asphalt;
}
export function grandstand() {
  const rng = random(12);
  return texture(1024, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let row = 0; row < 2; row++)
      for (let j = 0; j < 20; j++) {
        const x = j * 53 + rng() * 12,
          y = 54 + row * 71 + rng() * 38;
        const shirt = [
          '#264178',
          '#242630',
          '#a93526',
          '#ce3c26',
          '#1b2841',
          '#bb8e2d',
          '#758484',
          '#e6dec9',
          '#22242c',
        ][Math.floor(rng() * 9)];
        const cap = rng() < 0.5 ? '#231d18' : shirt;
        c.save();
        c.translate(x, y);
        c.rotate((rng() - 0.5) * 0.25);
        c.lineCap = 'round';
        c.strokeStyle = shirt;
        c.lineWidth = 44;
        c.beginPath();
        c.moveTo(0, 29);
        c.lineTo(1, 126);
        c.stroke();
        c.fillStyle = ['#a86a45', '#dcb393', '#7f5042', '#e1b284'][Math.floor(rng() * 4)];
        c.beginPath();
        c.ellipse(1, 0, 12, 17, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = cap;
        c.beginPath();
        c.arc(0, -5, 13, Math.PI, 0);
        c.fill();
        c.fillRect(-12, -7, 31, 5);
        c.fillStyle = '#061116aa';
        c.fillRect(-9, 0, 19, 4);
        c.strokeStyle = shirt;
        c.lineWidth = 13;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(s * 15, 20);
          c.lineTo(s * 24, rng() < 0.22 ? -32 : 62);
          c.stroke();
        }
        c.restore();
      }
    const fade = c.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#0000');
    fade.addColorStop(1, '#0c1828cd');
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
  });
}
