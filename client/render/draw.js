import { random, clamp } from '../../shared/math.js';
import * as shader from './shaders.js';

const STRIDE = 9,
  MAX_QUADS = 5800;
const rgb = (t) => [(t >> 16) / 255, ((t >> 8) & 255) / 255, (t & 255) / 255];
const color = (t) => '#' + t.toString(16).padStart(6, '0');
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function createNoise() {
  const r = random(4272),
    w = 256,
    buf = new Uint8Array(w * w * 4);
  for (let c = 0; c < 2; c++) {
    const values = new Float32Array(w * w);
    for (let size = 8; size <= w; size *= 2) {
      const src = Float32Array.from({ length: size * size }, () => r(-0.55, 0.55));
      const a = 8 / size,
        wt = Math.pow(a, 0.72) * 0.67;
      for (let i = 0; i < values.length; i++) {
        const tx = ((i % w) * size) / w,
          ty = (Math.floor(i / w) * size) / w;
        const x = tx | 0,
          y = ty | 0,
          nx = (x + 1) % size,
          ny = (y + 1) % size;
        let u = tx - x,
          v = ty - y;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        values[i] +=
          wt *
          ((1 - v) * (src[y * size + x] * (1 - u) + src[y * size + nx] * u) +
            v * (src[ny * size + x] * (1 - u) + src[ny * size + nx] * u));
      }
    }
    for (let i = 0; i < values.length; i++) buf[i * 4 + c] = clamp(Math.round(128 + 300 * values[i]), 0, 255);
  }
  return buf;
}

function link(gl, vert, frag) {
  const program = gl.createProgram();
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  compile(gl.VERTEX_SHADER, vert);
  compile(gl.FRAGMENT_SHADER, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  const p = { program };
  const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(program, i).name;
    p[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
  }
  return p;
}
function bind(gl, i, tex) {
  gl.activeTexture(gl.TEXTURE0 + i);
  gl.bindTexture(gl.TEXTURE_2D, tex);
}

class GL {
  constructor(gl) {
    this.gl = gl;
    this.v = new Float32Array(STRIDE * 4 * MAX_QUADS);
    this.sheets = [];
    this.slots = [];
    this.n = 0;
    this.scene = link(gl, shader.quadVS, shader.quadFS);
    for (const name of ['water', 'bright', 'blur', 'post'])
      this[name] = link(gl, shader.planeVS, shader[name + 'FS']);
    this.noise = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, createNoise());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.data = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.data);
    gl.bufferData(gl.ARRAY_BUFFER, this.v.byteLength, gl.DYNAMIC_DRAW);
    let ofs = 0;
    for (const [idx, d] of [2, 2, 4, 1].entries()) {
      gl.enableVertexAttribArray(idx);
      gl.vertexAttribPointer(idx, d, gl.FLOAT, false, STRIDE * 4, ofs * 4);
      ofs += d;
    }
    const ib = gl.createBuffer(),
      indices = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) {
      const j = i * 4;
      indices.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.useProgram(this.scene.program);
    gl.uniform1iv(this.scene.sheets, new Int32Array([0, 1, 2, 3, 4, 5, 6, 7]));
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
  }
  texture() {
    const gl = this.gl,
      tex = gl.createTexture();
    bind(gl, 0, tex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return tex;
  }
  upload(art, pages) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // Change the whole atlas in one turn, after the last page has decoded.
    // The existing set stays drawable if the device rejects a larger texture.
    const next = [];
    try {
      for (const img of pages) {
        const tex = this.texture();
        next.push(tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('Texture allocation failed');
      for (const tex of this.sheets) gl.deleteTexture(tex);
      this.sheets = next;
    } catch (e) {
      for (const tex of next) gl.deleteTexture(tex);
      throw e;
    } finally {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
  }
  buffer(w, h) {
    const gl = this.gl,
      tex = this.texture(),
      fb = gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }
  resize(w, h, quality) {
    const gl = this.gl;
    if (this.main)
      for (const obj of [this.main, this.a, this.b]) {
        gl.deleteFramebuffer(obj.fb);
        gl.deleteTexture(obj.tex);
      }
    this.main = null;
    if (quality > 0) {
      this.main = this.buffer(w, h);
      const divisor = quality === 2 ? 4 : 6;
      this.a = this.buffer(Math.ceil(w / divisor), Math.ceil(h / divisor));
      this.b = this.buffer(this.a.w, this.a.h);
    }
    this.quality = quality;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  use(p, b) {
    const gl = this.gl;
    gl.useProgram(p.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b ? b.fb : null);
    gl.viewport(0, 0, b?.w || gl.drawingBufferWidth, b?.h || gl.drawingBufferHeight);
  }
  start(w, h, sea) {
    const gl = this.gl,
      p = this.water;
    this.drawCalls = 0;
    this.quads = 0;
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    this.use(p, this.main);
    bind(gl, 0, this.noise);
    gl.uniform3fv(p.high, rgb(sea.high));
    gl.uniform3fv(p.mid, rgb(sea.mid));
    gl.uniform3fv(p.low, rgb(sea.low));
    gl.uniform4f(p.sea, w / h, sea.depth, sea.sun, this.quality);
    gl.uniform2f(p.pan, sea.x / 6100, sea.y / 5000);
    gl.uniform1f(p.time, sea.time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.useProgram(this.scene.program);
    gl.uniform2f(this.scene.viewport, w, h);
  }
  flush() {
    if (!this.n) return;
    const gl = this.gl;
    for (let i = 0; i < 8; i++) bind(gl, i, this.sheets[this.slots[i] ?? 0]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.data);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.v, 0, this.n * 4 * STRIDE);
    gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_SHORT, 0);
    this.drawCalls++;
    this.quads += this.n;
    this.n = 0;
    this.slots.length = 0;
  }
  quad(m, x0, y0, x1, y1, x2, y2, x3, y3, a, tint, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    if (this.n >= MAX_QUADS) this.flush();
    let slot = this.slots.indexOf(m.page);
    if (slot < 0) {
      if (this.slots.length >= 8) this.flush();
      slot = this.slots.length;
      this.slots.push(m.page);
    }
    const b = this.v,
      o = this.n * 4 * STRIDE;
    const l = m.u + u0 * m.s,
      r = m.u + u1 * m.s,
      t = m.v + v0 * m.t,
      d = m.v + v1 * m.t;
    b[o] = x0;
    b[o + 1] = y0;
    b[o + 2] = l;
    b[o + 3] = t;
    b[o + 9] = x1;
    b[o + 10] = y1;
    b[o + 11] = r;
    b[o + 12] = t;
    b[o + 18] = x2;
    b[o + 19] = y2;
    b[o + 20] = r;
    b[o + 21] = d;
    b[o + 27] = x3;
    b[o + 28] = y3;
    b[o + 29] = l;
    b[o + 30] = d;
    const red = (tint >> 16) / 255,
      green = ((tint >> 8) & 255) / 255,
      blue = (tint & 255) / 255;
    for (let i = o + 4; i < o + 36; i += 9) {
      b[i] = red;
      b[i + 1] = green;
      b[i + 2] = blue;
      b[i + 3] = a;
      b[i + 4] = slot;
    }
    this.n++;
  }
  finish({ time, ripple = 1, hurt = 0 }) {
    this.flush();
    if (!this.main) return;
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    this.use(this.bright, this.a);
    bind(gl, 0, this.main.tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (let i = 0; i < 2; i++) {
      this.use(this.blur, i ? this.a : this.b);
      bind(gl, 0, i ? this.b.tex : this.a.tex);
      gl.uniform2f(this.blur.stepUV, i ? 0 : 1.55 / this.a.w, i ? 1.55 / this.a.h : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    this.use(this.post, null);
    bind(gl, 0, this.main.tex);
    bind(gl, 1, this.a.tex);
    bind(gl, 2, this.noise);
    gl.uniform1i(this.post.bloom, 1);
    gl.uniform1i(this.post.grain, 2);
    gl.uniform4f(this.post.params, time, ripple, 1, hurt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

class CPU {
  constructor(ctx) {
    this.ctx = ctx;
    this.tints = new Map();
  }
  upload(art, pages) {
    for (const m of art.values()) {
      const c = sheet(m.w, m.h);
      c.getContext('2d').drawImage(pages[m.page], m.left, m.top, m.w, m.h, 0, 0, m.w, m.h);
      m.source = c;
    }
    this.cache = null;
    this.tints.clear();
  }
  resize(w, h, quality) {
    this.cache = null;
    this.quality = quality;
    this.sx = w;
    this.sy = h;
  }
  // Precompose the most expensive distant layers once on devices without
  // WebGL. A moving crop provides slow parallax at full display cadence.
  cached(w, h, sea, hero, paint) {
    const tag = sea.zone + '-' + hero + '-' + (hero && sea.depth > 0.5);
    const out = this.ctx;
    if (!this.cache || this.cache.tag !== tag) {
      const sw = Math.ceil(this.sx * 0.63),
        sh = Math.ceil(this.sy * 0.63);
      const page = sheet(sw, sh),
        sx = this.sx,
        sy = this.sy;
      this.ctx = page.getContext('2d', { alpha: false });
      this.sx = sw;
      this.sy = sh;
      try {
        const plate = {
          ...sea,
          x: 0,
          y: hero ? 0 : h * 0.64,
          depth: hero ? sea.depth : 0.21,
          time: 0,
          sun: hero ? sea.sun : 0.5,
        };
        this.start(w, h, plate);
        paint(plate);
        this.cache = { page, tag };
      } finally {
        this.ctx = out;
        this.sx = sx;
        this.sy = sy;
      }
    }
    const { page } = this.cache;
    const inset = hero ? 0.031 : 0.085;
    const ux = Math.tanh(sea.x / (hero ? 235 : 1380));
    const uy = Math.tanh((sea.y - (hero ? 0 : 1250)) / (hero ? 102 : 1460));
    this.rx = this.sx / w;
    this.ry = this.sy / h;
    this.quads = 0;
    this.drawCalls = 1;
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.imageSmoothingQuality = 'low';
    out.globalCompositeOperation = 'source-over';
    out.globalAlpha = 1;
    out.drawImage(
      page,
      (1 + ux) * inset * page.width,
      (1 + uy) * inset * page.height,
      page.width * (1 - 2 * inset),
      page.height * (1 - 2 * inset),
      0,
      0,
      this.sx,
      this.sy,
    );
    out.imageSmoothingQuality = 'medium';
    if (!hero && sea.depth > 0.2) {
      out.globalAlpha = (sea.depth - 0.2) * 0.55;
      out.fillStyle = color(sea.low);
      out.fillRect(0, 0, this.sx, this.sy);
    }
  }
  start(w, h, sea) {
    const c = this.ctx;
    this.rx = this.sx / w;
    this.ry = this.sy / h;
    this.drawCalls = 1;
    this.quads = 0;
    c.setTransform(this.rx, 0, 0, this.ry, 0, 0);
    c.imageSmoothingQuality = this.quality ? 'medium' : 'low';
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    const g = c.createRadialGradient(w * sea.sun, -h * 0.13, 0, w * sea.sun, -h * 0.13, h * 1.35);
    g.addColorStop(0, color(sea.high));
    g.addColorStop(0.54, color(sea.mid));
    g.addColorStop(1, color(sea.low));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = sea.depth * 0.62;
    c.fillStyle = color(sea.low);
    c.fillRect(0, 0, w, h);
  }
  dyed(m, tint) {
    if (tint === 0xffffff) return m.source;
    const key = m.name + tint;
    if (this.tints.has(key)) return this.tints.get(key);
    const maxScale = Math.min(1, 270 / Math.max(m.source.width, m.source.height));
    const b = sheet(Math.max(1, m.source.width * maxScale), Math.max(1, m.source.height * maxScale)),
      c = b.getContext('2d');
    c.drawImage(m.source, 0, 0, b.width, b.height);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = color(tint);
    c.fillRect(0, 0, b.width, b.height);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(m.source, 0, 0, b.width, b.height);
    if (this.tints.size >= 260) this.tints.delete(this.tints.keys().next().value);
    this.tints.set(key, b);
    return b;
  }
  quad(m, x0, y0, x1, y1, x2, y2, x3, y3, a, tint, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    const c = this.ctx;
    if (m.name === 'px') {
      c.globalAlpha = Math.min(1, Math.abs(a));
      c.globalCompositeOperation = a < 0 ? 'lighter' : 'source-over';
      c.setTransform(
        this.rx * (x1 - x0),
        this.ry * (y1 - y0),
        this.rx * (x3 - x0),
        this.ry * (y3 - y0),
        x0 * this.rx,
        y0 * this.ry,
      );
      c.fillStyle = color(tint);
      c.fillRect(0, 0, 1, 1);
      this.drawCalls++;
      return;
    }
    const b = this.dyed(m, tint),
      w = b.width,
      h = b.height;
    const dw = w * (u1 - u0),
      dh = h * (v1 - v0);
    c.globalAlpha = Math.min(1, Math.abs(a));
    c.globalCompositeOperation = a < 0 ? 'lighter' : 'source-over';
    c.setTransform(
      ((x1 - x0) * this.rx) / dw,
      ((y1 - y0) * this.ry) / dw,
      ((x3 - x0) * this.rx) / dh,
      ((y3 - y0) * this.ry) / dh,
      x0 * this.rx,
      y0 * this.ry,
    );
    c.drawImage(b, u0 * w, v0 * h, dw, dh, 0, 0, dw + (u1 < 1 ? 0.85 : 0), dh + (v1 < 1 ? 0.85 : 0));
    this.drawCalls++;
    this.quads++;
  }
  finish() {}
}

export class Renderer {
  art = new Map();
  constructor(canvas, cpu = false) {
    this.canvas = canvas;
    const gl =
      !cpu &&
      canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
    this.gl = gl || null;
    this.impl = gl ? new GL(gl) : new CPU(canvas.getContext('2d', { alpha: false }));
    this.view();

    this.draw = this.draw.bind(this);
  }
  upload(metadata, pages) {
    const next = new Map(metadata.map((m) => [m.name, m]));
    this.impl.upload(next, pages);
    this.art = next;
  }
  view(x = 0, y = 0, z = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  resize(w, h, ratio, quality) {
    this.w = w;
    this.h = h;
    const W = Math.round(w * ratio) || 1,
      H = Math.round(h * ratio) || 1;
    if (W !== this.canvas.width || H !== this.canvas.height || this.quality !== quality) {
      this.quality = quality;
      this.canvas.width = W;
      this.canvas.height = H;
      this.impl.resize(W, H, quality);
    }
  }
  start(sea) {
    this.view();
    this.impl.start(this.w, this.h, sea);
  }
  draw(id, cx, cy, w, h, angle = 0, alpha = 1, tint = 0xffffff, add = false) {
    const z = this.z,
      x = (cx - this.x) * z,
      y = (cy - this.y) * z;
    const a = w * 0.5 * z,
      b = h * 0.5 * z;
    const extent = angle === 0 ? 0 : Math.min(Math.abs(angle), 1);
    const rx = Math.abs(a) + extent * Math.abs(b),
      ry = Math.abs(b) + extent * Math.abs(a);
    if (alpha < 0.002 || !w || !h || x + rx < 0 || y + ry < 0 || x - rx > this.w || y - ry > this.h) return;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const dx = c * a,
      dy = s * a,
      ex = -s * b,
      ey = c * b;
    this.impl.quad(
      this.art.get(id),
      x - dx - ex,
      y - dy - ey,
      x + dx - ex,
      y + dy - ey,
      x + dx + ex,
      y + dy + ey,
      x - dx + ex,
      y - dy + ey,
      add ? -alpha : alpha,
      tint,
    );
  }
  // Continuous surface strips, with pinned leading edge. Positive amplitudes
  // bend in the local cross direction; vertical mode fixes the seabed.
  bend(id, cx, cy, w, h, angle, alpha, amp, cycles, phase, vertical = false, tint = 0xffffff) {
    const z = this.z,
      x = (cx - this.x) * z,
      y = (cy - this.y) * z,
      rad = z * (Math.max(Math.abs(w), Math.abs(h)) * 0.68 + Math.abs(amp));
    if (alpha <= 0.001 || x + rad < 0 || x - rad > this.w || y + rad < 0 || y - rad > this.h) return;
    const m = this.art.get(id),
      c = Math.cos(angle) * z,
      s = Math.sin(angle) * z;
    const n = Math.min(this.gl ? 40 : 18, Math.max(5, Math.round(((vertical ? h : Math.abs(w)) * z) / 24)));
    let ax, ay, bx, by;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = vertical ? 1 - u : u,
        bias = amp * v * v * Math.sin(cycles * v + phase);
      const dx = vertical ? -w * 0.5 + bias : (u - 0.5) * w,
        dy = vertical ? (u - 0.5) * h : -0.5 * h + bias;
      const ex = vertical ? dx + w : dx,
        ey = vertical ? dy : dy + h;
      const px = x + dx * c - dy * s,
        py = y + dx * s + dy * c,
        qx = x + ex * c - ey * s,
        qy = y + ex * s + ey * c;
      if (i > 0) {
        if (vertical) this.impl.quad(m, ax, ay, bx, by, qx, qy, px, py, alpha, tint, 0, 1, (i - 1) / n, u);
        else this.impl.quad(m, ax, ay, px, py, qx, qy, bx, by, alpha, tint, (i - 1) / n, u);
      }
      ax = px;
      ay = py;
      bx = qx;
      by = qy;
    }
  }
  line(a, b, width, tint, opacity = 1, add = false, id = 'px') {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    this.draw(
      id,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      Math.hypot(dx, dy) + width * 0.6,
      width,
      Math.atan2(dy, dx),
      opacity,
      tint,
      add,
    );
  }
  finish(sea) {
    this.impl.finish(sea);
  }
}
