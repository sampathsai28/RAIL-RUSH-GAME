// Zero-dependency WebGL 1.0 stylized 3D renderer with sunlit Lambert lighting + fog + textures
import { M4, hexToRGB } from './math.js';

const VERT_SRC = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec2 aUv;

  uniform mat4 uProjView;
  uniform mat4 uModel;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;

  varying vec3 vNorm;
  varying vec2 vUv;
  varying float vDist;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    // Transform normal (ignoring non-uniform scale distortion gently)
    vNorm = normalize(mat3(uModel) * aNorm);
    vUv = aUv * uUvScale + uUvOffset;
    vec4 clip = uProjView * wp;
    vDist = length(wp.xyz - vec3(0.0, 2.0, 10.0));
    gl_Position = clip;
  }
`;

const FRAG_SRC = `
  precision mediump float;

  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uUnlit;
  uniform float uUseTex;
  uniform sampler2D uTex;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uAmbientSky;
  uniform vec3 uAmbientGround;
  uniform vec3 uFogCol;
  uniform float uFogStart;
  uniform float uFogEnd;
  uniform float uEmissive;

  varying vec3 vNorm;
  varying vec2 vUv;
  varying float vDist;
  varying vec3 vWorldPos;

  void main() {
    vec4 texCol = uUseTex > 0.5 ? texture2D(uTex, vUv) : vec4(1.0);
    vec3 base = texCol.rgb * uColor;
    float alpha = texCol.a * uAlpha;
    if (alpha < 0.03) discard;

    vec3 n = normalize(vNorm);
    float ndl = max(dot(n, uSunDir), 0.0);
    // Warm sunlit diffuse + hemisphere cool-sky / warm-ground fill
    vec3 hemi = mix(uAmbientGround, uAmbientSky, n.y * 0.5 + 0.5);
    vec3 lit = base * (hemi + uSunCol * ndl) + base * uEmissive;
    vec3 col = mix(lit, base, uUnlit);

    // Distance fog smoothly blending into sky horizon
    float fog = clamp((vDist - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);
    fog = fog * fog * (3.0 - 2.0 * fog);
    col = mix(col, uFogCol, fog * (1.0 - uUnlit * 0.65));

    gl_FragColor = vec4(col, alpha);
  }
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error('Shader error: ' + gl.getShaderInfoLog(s));
  }
  return s;
}

function createMesh(gl, data) {
  const makeBuf = (arr, target = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, arr, gl.STATIC_DRAW);
    return b;
  };
  return {
    pos: makeBuf(new Float32Array(data.pos)),
    norm: makeBuf(new Float32Array(data.norm)),
    uv: makeBuf(new Float32Array(data.uv)),
    idx: makeBuf(new Uint16Array(data.idx), gl.ELEMENT_ARRAY_BUFFER),
    count: data.idx.length,
  };
}

function buildBoxData() {
  // Unit cube [-0.5, 0.5]^3
  const faces = [
    // +Z front
    { n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
    // -Z back
    { n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
    // +X right
    { n: [1, 0, 0], v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
    // -X left
    { n: [-1, 0, 0], v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
    // +Y top
    { n: [0, 1, 0], v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
    // -Y bottom
    { n: [0, -1, 0], v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
  ];
  const pos = [], norm = [], uv = [], idx = [];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
    for (let i = 0; i < 4; i++) {
      pos.push(...f.v[i]);
      norm.push(...f.n);
      uv.push(...uvs[i]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { pos, norm, uv, idx };
}

function buildPlaneData() {
  // Horizontal quad on XZ facing +Y
  return {
    pos: [-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5],
    norm: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    uv: [0, 1, 1, 1, 1, 0, 0, 0],
    idx: [0, 1, 2, 0, 2, 3],
  };
}

function buildQuadData() {
  // Vertical quad on XY facing +Z
  return {
    pos: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
    norm: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    uv: [0, 1, 1, 1, 1, 0, 0, 0],
    idx: [0, 1, 2, 0, 2, 3],
  };
}

function buildCylinderData(segs = 14) {
  // Cylinder along Y axis, radius 0.5, height 1 [-0.5..0.5]
  const pos = [], norm = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * 0.5;
    const z = Math.sin(a) * 0.5;
    pos.push(x, -0.5, z, x, 0.5, z);
    norm.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 0, Math.sin(a));
    uv.push(i / segs, 1, i / segs, 0);
  }
  for (let i = 0; i < segs; i++) {
    const b = i * 2;
    idx.push(b, b + 2, b + 3, b, b + 3, b + 1);
  }
  // Top cap
  const topCenter = pos.length / 3;
  pos.push(0, 0.5, 0); norm.push(0, 1, 0); uv.push(0.5, 0.5);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5);
    norm.push(0, 1, 0);
    uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < segs; i++) idx.push(topCenter, topCenter + 2 + i, topCenter + 1 + i);

  // Bottom cap
  const botCenter = pos.length / 3;
  pos.push(0, -0.5, 0); norm.push(0, -1, 0); uv.push(0.5, 0.5);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.5, -0.5, Math.sin(a) * 0.5);
    norm.push(0, -1, 0);
    uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < segs; i++) idx.push(botCenter, botCenter + 1 + i, botCenter + 2 + i);
  return { pos, norm, uv, idx };
}

function buildConeData(segs = 10) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5;
    const x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
    const am = (a0 + a1) * 0.5;
    const nx = Math.cos(am) * 0.89, ny = 0.45, nz = Math.sin(am) * 0.89;
    const base = pos.length / 3;
    pos.push(x0, -0.5, z0, x1, -0.5, z1, 0, 0.5, 0);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uv.push(0, 1, 1, 1, 0.5, 0);
    idx.push(base, base + 1, base + 2);
  }
  return { pos, norm, uv, idx };
}

function buildRampData() {
  // Wedge ramp: base at y=-0.5, z=-0.5 (tall back) sloping down to y=-0.5, z=+0.5 (front tip)
  // Actually normalized [0..1] height from y=0 to y=1, width [-0.5..0.5], length [-0.5..0.5]
  // High end at z = -0.5 (y = 1), Low end at z = +0.5 (y = 0)
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  const pushQuad = (a, b, c, d, n, uvs = [[0, 1], [1, 1], [1, 0], [0, 0]]) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) norm.push(...n);
    for (let i = 0; i < 4; i++) uv.push(...uvs[i]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const pushTri = (a, b, c, n) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) norm.push(...n);
    uv.push(0, 1, 1, 1, 1, 0);
    idx.push(base, base + 1, base + 2);
  };

  // Sloped top surface facing up-front (+Y, +Z)
  pushQuad(
    [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5],
    [0, 0.707, 0.707]
  );
  // Back vertical face (-Z)
  pushQuad(
    [0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5],
    [0, 0, -1]
  );
  // Right triangle side (+X)
  pushTri([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [1, 0, 0]);
  // Left triangle side (-X)
  pushTri([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, -0.5], [-1, 0, 0]);
  return { pos, norm, uv, idx };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl', { alpha: true, antialias: true });
    if (!gl) throw new Error('WebGL not supported');
    this.gl = gl;

    const prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Link error: ' + gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    gl.useProgram(prog);

    this.loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNorm: gl.getAttribLocation(prog, 'aNorm'),
      aUv: gl.getAttribLocation(prog, 'aUv'),
      uProjView: gl.getUniformLocation(prog, 'uProjView'),
      uModel: gl.getUniformLocation(prog, 'uModel'),
      uUvScale: gl.getUniformLocation(prog, 'uUvScale'),
      uUvOffset: gl.getUniformLocation(prog, 'uUvOffset'),
      uColor: gl.getUniformLocation(prog, 'uColor'),
      uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
      uUnlit: gl.getUniformLocation(prog, 'uUnlit'),
      uUseTex: gl.getUniformLocation(prog, 'uUseTex'),
      uTex: gl.getUniformLocation(prog, 'uTex'),
      uSunDir: gl.getUniformLocation(prog, 'uSunDir'),
      uSunCol: gl.getUniformLocation(prog, 'uSunCol'),
      uAmbientSky: gl.getUniformLocation(prog, 'uAmbientSky'),
      uAmbientGround: gl.getUniformLocation(prog, 'uAmbientGround'),
      uFogCol: gl.getUniformLocation(prog, 'uFogCol'),
      uFogStart: gl.getUniformLocation(prog, 'uFogStart'),
      uFogEnd: gl.getUniformLocation(prog, 'uFogEnd'),
      uEmissive: gl.getUniformLocation(prog, 'uEmissive'),
    };

    gl.enableVertexAttribArray(this.loc.aPos);
    gl.enableVertexAttribArray(this.loc.aNorm);
    gl.enableVertexAttribArray(this.loc.aUv);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.meshes = {
      box: createMesh(gl, buildBoxData()),
      plane: createMesh(gl, buildPlaneData()),
      quad: createMesh(gl, buildQuadData()),
      cyl: createMesh(gl, buildCylinderData(14)),
      cone: createMesh(gl, buildConeData(10)),
      ramp: createMesh(gl, buildRampData()),
    };

    this.textures = {};
    this.activeMesh = null;
    this.activeTex = null;

    this.proj = M4.create();
    this.view = M4.create();
    this.pv = M4.create();
    this.model = M4.create();

    // Warm sunny Subway Surfers daylight palette
    this.setLighting({
      sunDir: [0.46, 0.78, 0.42],
      sunCol: [1.0, 0.94, 0.80],
      ambientSky: [0.56, 0.68, 0.84],
      ambientGround: [0.44, 0.36, 0.32],
      fogCol: [0.76, 0.90, 1.0],
      fogStart: 42,
      fogEnd: 138,
    });

    this.colorCache = new Map();
    this.resize();
  }

  setLighting(cfg) {
    const gl = this.gl;
    gl.useProgram(this.prog);
    const len = Math.hypot(...cfg.sunDir) || 1;
    gl.uniform3f(this.loc.uSunDir, cfg.sunDir[0] / len, cfg.sunDir[1] / len, cfg.sunDir[2] / len);
    gl.uniform3fv(this.loc.uSunCol, cfg.sunCol);
    gl.uniform3fv(this.loc.uAmbientSky, cfg.ambientSky);
    gl.uniform3fv(this.loc.uAmbientGround, cfg.ambientGround);
    gl.uniform3fv(this.loc.uFogCol, cfg.fogCol);
    gl.uniform1f(this.loc.uFogStart, cfg.fogStart);
    gl.uniform1f(this.loc.uFogEnd, cfg.fogEnd);
  }

  registerTexture(name, canvas, repeatX = false, repeatY = false) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeatX ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeatY ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.textures[name] = tex;
    return tex;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr) || window.innerWidth;
    const h = Math.floor(this.canvas.clientHeight * dpr) || window.innerHeight;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
    this.aspect = w / h;
  }

  beginFrame(camX, camY, camZ, lookX, lookY, lookZ, fovDeg = 58) {
    const gl = this.gl;
    this.resize();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    M4.perspective(this.proj, (fovDeg * Math.PI) / 180, this.aspect, 0.2, 220);
    M4.lookAt(this.view, camX, camY, camZ, lookX, lookY, lookZ, 0, 1, 0);
    M4.multiply(this.pv, this.proj, this.view);
    gl.uniformMatrix4fv(this.loc.uProjView, false, this.pv);
    this.activeMesh = null;
    this.activeTex = undefined;
  }

  getColor(hex) {
    let c = this.colorCache.get(hex);
    if (!c) {
      c = hexToRGB(hex);
      this.colorCache.set(hex, c);
    }
    return c;
  }

  draw(meshName, x, y, z, sx, sy, sz, color = '#ffffff', opts = {}) {
    const gl = this.gl;
    const mesh = this.meshes[meshName];
    if (this.activeMesh !== mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.norm);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
      gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
      this.activeMesh = mesh;
    }

    const rx = opts.rx || 0;
    const ry = opts.ry || 0;
    const rz = opts.rz || 0;
    M4.compose(this.model, x, y, z, rx, ry, rz, sx, sy, sz);
    gl.uniformMatrix4fv(this.loc.uModel, false, this.model);

    const rgb = this.getColor(color);
    gl.uniform3f(this.loc.uColor, rgb[0], rgb[1], rgb[2]);
    gl.uniform1f(this.loc.uAlpha, opts.alpha ?? 1.0);
    gl.uniform1f(this.loc.uUnlit, opts.unlit ? 1.0 : 0.0);
    gl.uniform1f(this.loc.uEmissive, opts.emissive || 0.0);
    gl.uniform2f(this.loc.uUvScale, opts.uvX || 1, opts.uvY || 1);
    gl.uniform2f(this.loc.uUvOffset, opts.uvOX || 0, opts.uvOY || 0);

    const tex = opts.tex ? this.textures[opts.tex] : null;
    if (this.activeTex !== tex) {
      if (tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(this.loc.uTex, 0);
        gl.uniform1f(this.loc.uUseTex, 1.0);
      } else {
        gl.uniform1f(this.loc.uUseTex, 0.0);
      }
      this.activeTex = tex;
    }

    if (opts.noCull) gl.disable(gl.CULL_FACE);
    if (opts.depthWrite === false) gl.depthMask(false);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    if (opts.depthWrite === false) gl.depthMask(true);
    if (opts.noCull) gl.enable(gl.CULL_FACE);
  }
}
