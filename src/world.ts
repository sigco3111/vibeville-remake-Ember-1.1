import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Materials } from './materials';
import type { TextureSet } from './textures';
import { mulberry32 } from './textures';
import * as B from './builders';

export type SceneName = 'saffron' | 'tern';
export type LightingName = 'day' | 'dusk' | 'night';

export interface ScenePack {
  name: SceneName;
  group: THREE.Group;
  ctx: B.SceneCtx;
  heightAt: (x: number, z: number) => number;
  walkHeight: (x: number, z: number) => number;
  travelerStart: THREE.Vector3;
  travelerHeading: THREE.Vector2;
  waterUniforms: Record<string, THREE.IUniform>;
  foamMats: THREE.MeshBasicMaterial[];
  streakMat: THREE.MeshBasicMaterial;
}

function clamp01(v: number) { return Math.max(0, Math.min(1, v)); }
function sstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function gauss(x: number, z: number, cx: number, cz: number, r: number) {
  const dx = x - cx, dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (r * r));
}
function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  t = clamp01(t);
  const cx = ax + dx * t, cz = az + dz * t;
  return { d: Math.hypot(px - cx, pz - cz), t };
}
function hashNoise(x: number, z: number) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hashNoise(xi, zi), b = hashNoise(xi + 1, zi), c = hashNoise(xi, zi + 1), d = hashNoise(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

type Seg = [number, number, number, number];
function distToSegs(x: number, z: number, segs: Seg[]) {
  let m = Infinity;
  for (const s of segs) m = Math.min(m, distSeg(x, z, s[0], s[1], s[2], s[3]).d);
  return m;
}

interface Pad { x: number; z: number; r: number; h: number }

function applyPads(h: number, x: number, z: number, pads: Pad[]) {
  for (const p of pads) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 1.7) {
      const t = sstep(p.r * 1.7, p.r * 0.5, d);
      h = h * (1 - t) + p.h * t;
    }
  }
  return h;
}

function terrainColor(x: number, z: number, y: number, slope: number, paths: Seg[], plazas: { x: number; z: number; r: number }[], rockySegs: Seg[]): THREE.Color {
  const cSand = new THREE.Color('#e9d29c');
  const cSandWet = new THREE.Color('#cdb081');
  const cGrassA = new THREE.Color('#82be68');
  const cGrassB = new THREE.Color('#aacb85');
  const cGrassC = new THREE.Color('#69a95e');
  const cPath = new THREE.Color('#c9a877');
  const cCobble = new THREE.Color('#b3a58c');
  const cRock = new THREE.Color('#b0b4a6');
  const cRockDark = new THREE.Color('#8f9484');
  let col: THREE.Color;
  const patch = vnoise(x * 0.045 + 7, z * 0.045);
  const fine = vnoise(x * 0.35, z * 0.35);
  col = cGrassA.clone().lerp(patch > 0.55 ? cGrassB : cGrassC, Math.abs(patch - 0.5) * 1.4);
  col.multiplyScalar(0.8 + fine * 0.38);
  // dry warm patches
  const dry = vnoise(x * 0.06 + 31, z * 0.06 + 9);
  if (dry > 0.62 && y > 1.4) col.lerp(new THREE.Color('#a8c65a'), (dry - 0.62) * 1.9);
  // beach
  const beach = sstep(2.5, 1.15, y);
  if (beach > 0) col.lerp(cSand, beach);
  const wet = sstep(0.95, 0.2, y);
  if (wet > 0) col.lerp(cSandWet, wet * 0.8);
  if (y < 0.1) col.lerp(new THREE.Color('#a8956a'), sstep(0.1, -1.5, y) * 0.7);
  // rock by slope
  const rockM = sstep(0.55, 1.05, slope);
  if (rockM > 0) col.lerp(fine > 0.5 ? cRock : cRockDark, rockM * 0.9);
  // rocky knoll / steps area
  const rockyD = distToSegs(x, z, rockySegs);
  if (rockyD < 6 && y > 1.2) {
    const rm = sstep(6, 2, rockyD) * 0.75;
    const strata = 0.5 + 0.5 * Math.sin(y * 1.9 + fine * 2);
    col.lerp(cRock.clone().lerp(cRockDark, strata), rm);
  }
  // paths
  const pd = distToSegs(x, z, paths);
  if (pd < 2.4 && y > 0.5) {
    col.lerp(cPath, sstep(2.4, 1.1, pd) * 0.9);
  }
  for (const p of plazas) {
    const dd = Math.hypot(x - p.x, z - p.z);
    if (dd < p.r && y > 0.4) col.lerp(cCobble, sstep(p.r, p.r * 0.55, dd) * 0.85);
  }
  return col;
}

function buildTerrain(M: Materials, size: number, seg: number, heightFn: (x: number, z: number) => number,
  paths: Seg[], plazas: { x: number; z: number; r: number }[], rockySegs: Seg[]) {
  const geom = new THREE.PlaneGeometry(size, size, seg, seg);
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const heights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    heights[i] = y;
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = heights[i];
    const e = size / seg;
    const hx = heightFn(x + e, z) - heightFn(x - e, z);
    const hz = heightFn(x, z + e) - heightFn(x, z - e);
    const slope = Math.hypot(hx, hz) / (2 * e);
    const c = terrainColor(x, z, y, slope, paths, plazas, rockySegs);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  const m = new THREE.Mesh(geom, M.grassGround);
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ water
const WaterShader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color('#1d8fa8') },
    uShallow: { value: new THREE.Color('#46cfd2') },
    uReflect: { value: 0.55 },
    uDistort: { value: 1.0 },
    uWhite: { value: 0.5 },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vProj;
    varying vec3 vWorld;
    void main(){
      vec4 wp = modelMatrix * vec4(position,1.0);
      vWorld = wp.xyz;
      vProj = textureMatrix * vec4(position,1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uReflect, uDistort, uWhite;
    uniform vec3 uDeep, uShallow;
    varying vec4 vProj;
    varying vec3 vWorld;
    float wnoise(vec2 p){
      return sin(p.x)*0.5 + sin(p.y*1.3 + sin(p.x*0.7)*1.8)*0.32 + sin((p.x+p.y)*0.45)*0.18;
    }
    void main(){
      vec2 duv = vProj.xy / max(vProj.w, 0.0001);
      float w1 = wnoise(vec2(vWorld.x*0.34 + uTime*0.55, vWorld.z*0.34 - uTime*0.42));
      float w2 = wnoise(vec2(vWorld.x*0.11 - uTime*0.23, vWorld.z*0.16 + uTime*0.19));
      vec2 distorted = duv + vec2(w1, w2) * 0.021 * uDistort;
      // broken, jittered reflection sampling (stretched vertically)
      vec3 refl = texture2D(tDiffuse, distorted).rgb;
      vec3 deep = uDeep;
      vec3 shallow = uShallow;
      float patchN = 0.5 + 0.5*wnoise(vec2(vWorld.x*0.05+3.0, vWorld.z*0.05));
      vec3 base = mix(deep, shallow, patchN*0.75 + 0.12);
      vec3 viewDir = normalize(cameraPosition - vWorld);
      float fres = pow(1.0 - max(viewDir.y, 0.0), 2.2);
      float reflMix = clamp(uReflect*(0.42 + 0.55*fres) + 0.10, 0.0, 0.88);
      vec3 col = mix(base, refl, reflMix);
      // painted white ripple dashes
      float dashLine = sin(vWorld.z*3.4 + sin(vWorld.x*0.4 + uTime*0.9)*2.6 + uTime*1.3);
      float dash = smoothstep(0.92, 0.998, dashLine) * smoothstep(0.45,0.9, 0.5+0.5*sin(vWorld.x*1.3 - uTime*0.7 + sin(vWorld.z*1.1)*2.0));
      float dash2 = smoothstep(0.96, 0.999, sin(vWorld.x*4.2 + sin(vWorld.z*0.6+uTime)*3.0 - uTime*1.7)) * 0.5;
      col += vec3(1.0) * (dash*0.20 + dash2*0.13) * uWhite;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
};

export interface WaterHandle {
  mesh: Reflector;
  uniforms: Record<string, THREE.IUniform>;
}

export function makeWater(): WaterHandle {
  const geom = new THREE.CircleGeometry(360, 40);
  geom.rotateX(-Math.PI / 2);
  const reflector = new Reflector(geom, {
    clipBias: 0.003,
    textureWidth: 768,
    textureHeight: 768,
    multisample: 0,
    shader: WaterShader,
  } as never);
  reflector.position.y = 0.18;
  const uniforms = (reflector.material as THREE.ShaderMaterial).uniforms as Record<string, THREE.IUniform>;
  return { mesh: reflector, uniforms };
}

// ------------------------------------------------------------------ foam ribbon
function makeFoamRibbon(points: THREE.Vector3[], width = 1.6) {
  const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  let distAcc = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const pn = points[Math.min(i + 1, points.length - 1)];
    const pp = points[Math.max(i - 1, 0)];
    const tx = pn.x - pp.x, tz = pn.z - pp.z;
    const tl = Math.hypot(tx, tz) || 1;
    const nx = -tz / tl, nz = tx / tl;
    if (i > 0) distAcc += points[i].distanceTo(points[i - 1]);
    verts.push(p.x - nx * width / 2, 0.24, p.z - nz * width / 2);
    verts.push(p.x + nx * width / 2, 0.24, p.z + nz * width / 2);
    uvs.push(distAcc / 3.2, 0, distAcc / 3.2, 1);
    if (i < points.length - 1) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return geom;
}

function foamMat(T: TextureSet) {
  const tex = T.softDot.clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.5, depthWrite: false, color: new THREE.Color('#ffffff'),
  });
  B.updaters.push((t) => {
    tex.offset.x = (t * 0.035) % 1;
    mat.opacity = 0.4 + Math.sin(t * 0.9) * 0.12;
  });
  return mat;
}

// ------------------------------------------------------------------ mountains / arch
export function makeMountains(T: TextureSet, rng: () => number, farClip = 900) {
  const g = new THREE.Group();
  const farTex = T.rock.clone(); farTex.repeat.set(5, 3); farTex.needsUpdate = true;
  const nearTex = T.rock.clone(); nearTex.repeat.set(4, 2); nearTex.needsUpdate = true;
  const farMat = new THREE.MeshStandardMaterial({ map: farTex, color: new THREE.Color('#ac9cc2'), roughness: 1, flatShading: true });
  const midMat = new THREE.MeshStandardMaterial({ map: farTex, color: new THREE.Color('#93a986'), roughness: 1, flatShading: true });
  const nearMat = new THREE.MeshStandardMaterial({ map: nearTex, color: new THREE.Color('#74a35c'), roughness: 1, flatShading: true });
  const spots: { x: number; z: number; r: number; h: number; m: THREE.Material }[] = [
    { x: -210, z: -250, r: 110, h: 62, m: farMat }, { x: -95, z: -285, r: 120, h: 68, m: farMat },
    { x: 35, z: -300, r: 125, h: 70, m: farMat }, { x: 150, z: -265, r: 112, h: 64, m: farMat },
    { x: 240, z: -215, r: 100, h: 44, m: midMat }, { x: -250, z: -175, r: 98, h: 40, m: midMat },
    { x: 255, z: -120, r: 92, h: 36, m: midMat }, { x: -135, z: -225, r: 88, h: 24, m: nearMat },
    { x: 100, z: -230, r: 92, h: 25, m: nearMat }, { x: 190, z: -195, r: 86, h: 22, m: nearMat },
    { x: -215, z: -200, r: 92, h: 28, m: midMat }, { x: 5, z: -235, r: 82, h: 20, m: nearMat },
  ];
  for (const s of spots) {
    const geo = new THREE.ConeGeometry(s.r, s.h, 11, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = Math.round(x * 2) * 31 + Math.round(y * 2) * 57 + Math.round(z * 2) * 91;
      const j = (Math.sin(key * 12.9898) * 43758.5453) % 1;
      const ang = Math.atan2(z, x);
      const ridge = 0.82 + Math.abs(Math.sin(ang * 6 + s.x * 0.05)) * 0.34 + Math.abs(Math.sin(ang * 13 + s.z)) * 0.12;
      const amp = (Math.abs(j) * 0.14 + 0.93) * ridge * (y > -s.h / 2 + 0.5 ? 1 : 0.75);
      pos.setX(i, x * amp); pos.setZ(i, z * (2 - amp) * 0.98 + (j - Math.floor(j)) * 4);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, s.m);
    m.position.set(s.x + (rng() - 0.5) * 10, s.h / 2 - 8, s.z);
    m.scale.set(1.45, 1, 0.85);
    m.rotation.y = rng() * Math.PI * 2;
    g.add(m);
  }
  return g;
}

function makeRockArch(M: Materials, T: TextureSet) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-19, 0);
  shape.lineTo(-17, 9);
  shape.quadraticCurveTo(-12, 17.5, 0, 18);
  shape.quadraticCurveTo(13, 17.5, 17, 9);
  shape.lineTo(19, 0);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-6.8, 0);
  hole.lineTo(-6.8, 7.5);
  hole.absarc(0, 7.5, 6.8, Math.PI, 0, true);
  hole.lineTo(6.8, 0);
  hole.closePath();
  shape.holes.push(hole);
  const geom = new THREE.ExtrudeGeometry(shape, { depth: 7.5, bevelEnabled: false });
  geom.translate(0, 0, -3.75);
  const tex = T.rock.clone(); tex.repeat.set(0.16, 0.16); tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.4, color: new THREE.Color('#e6e9dc'), roughness: 0.95, flatShading: true, emissive: new THREE.Color('#a8ad9c'), emissiveIntensity: 0.5 });
  const arch = new THREE.Mesh(geom, mat);
  arch.castShadow = true; arch.receiveShadow = true;
  g.add(arch);
  // moss caps on top
  const mossSpots: [number, number, number][] = [[-8, 15.2, 0], [2, 17.1, 1], [11, 13.6, -1]];
  for (const [x, y, z] of mossSpots) {
    const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), M.pineCrown);
    moss.scale.set(1.2, 0.28, 0.9);
    moss.position.set(x, y, z);
    g.add(moss);
  }
  return g;
}

// lamp streaks on water (broken reflections at dusk/night)
function makeLampStreaks(T: TextureSet, parent: THREE.Object3D, spots: { x: number; z: number; yaw: number; len: number }[]) {
  const mat = new THREE.MeshBasicMaterial({
    map: T.glow, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, color: new THREE.Color('#ffb45e'), side: THREE.DoubleSide,
  });
  const rng = mulberry32(4242);
  for (const s of spots) {
    const g = new THREE.Group();
    g.position.set(s.x, 0.26, s.z); g.rotation.y = s.yaw;
    const segs = 5;
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const wdt = 0.5 + t * 1.1;
      const segLen = (s.len / segs) * 0.62;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(wdt, segLen), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set((rng() - 0.5) * 0.7 * (1 + t * 2), 0, t * s.len + segLen / 2);
      plane.renderOrder = 3;
      g.add(plane);
    }
    parent.add(g);
  }
  B.updaters.push((t) => {
    if (mat.opacity > 0.01) mat.opacity = mat.userData.baseOp * (0.82 + Math.sin(t * 3.1) * 0.1 + Math.sin(t * 7.7) * 0.08);
  });
  mat.userData.baseOp = 0;
  return mat;
}

function placeOn(obj: THREE.Object3D, h: (x: number, z: number) => number, x: number, z: number, yaw = 0, dy = 0) {
  obj.position.set(x, h(x, z) + dy, z);
  obj.rotation.y = yaw;
  return obj;
}

function scatterTrees(M: Materials, group: THREE.Group, rng: () => number, heightAt: (x: number, z: number) => number,
  spots: { kind: 'orange' | 'green' | 'cypress' | 'pine' | 'pale'; x: number; z: number; s: number; yaw: number }[]) {
  for (const sp of spots) {
    let t: THREE.Object3D;
    const ss = sp.s * 1.3;
    if (sp.kind === 'orange') t = B.makeOrangeTree(M, rng, ss);
    else if (sp.kind === 'green') t = B.makeGreenTree(M, rng, ss);
    else if (sp.kind === 'pale') t = B.makeGreenTree(M, rng, ss, true);
    else if (sp.kind === 'pine') t = B.makeUmbrellaPine(M, rng, ss);
    else t = B.makeCypress(M, rng, ss);
    placeOn(t, heightAt, sp.x, sp.z, sp.yaw, -0.15);
    group.add(t);
  }
}

function addGrassAndFlowers(M: Materials, T: TextureSet, group: THREE.Group, rng: () => number,
  heightAt: (x: number, z: number) => number, region: { x0: number; x1: number; z0: number; z1: number },
  avoid: { x: number; z: number; r: number }[], flowerPatches: { x: number; z: number; r: number; kind: 'lavender' | 'poppy' | 'daisy' }[]) {
  const ok = (x: number, z: number, minH = 1.15) => {
    const h = heightAt(x, z);
    if (h < minH) return null;
    for (const a of avoid) if (Math.hypot(x - a.x, z - a.z) < a.r) return null;
    return { x, y: h - 0.04, z };
  };
  const tufts = B.makeGrassTufts(rng, 2400);
  B.scatterInstances(tufts, rng, () => ok(region.x0 + rng() * (region.x1 - region.x0), region.z0 + rng() * (region.z1 - region.z0)), 0.55, 1.05);
  group.add(tufts);
  const kinds: ('lavender' | 'poppy' | 'daisy')[] = ['lavender', 'poppy', 'daisy'];
  for (const kind of kinds) {
    const patches = flowerPatches.filter((p) => p.kind === kind);
    const count = patches.length > 0 ? patches.length * 130 : 0;
    if (count === 0) continue;
    const geo = B.makeFlowerPatchHead(kind);
    const inst = new THREE.InstancedMesh(geo, B.getBladeMaterial(), count);
    inst.layers.set(1);
    B.scatterInstances(inst, rng, () => {
      const p = patches[(rng() * patches.length) | 0];
      const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * p.r;
      return ok(p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr, 0.9);
    }, 0.8, 1.35);
    group.add(inst);
  }
}

// ================================================================== SAFFRON
export function buildSaffron(M: Materials, T: TextureSet): ScenePack {
  const rng = mulberry32(2026);
  const group = new THREE.Group();
  const ctx = B.makeCtx();

  const channelA: [number, number] = [-26, 36];
  const channelB: [number, number] = [-7, -18];
  const base = (x: number, z: number) => {
    let h = -3.4;
    h += 7.6 * sstep(26, -16, z);
    h += 1.4 * sstep(18, 48, x);
    h += 5.6 * gauss(x, z, -2, -25, 21);
    h += 3.0 * gauss(x, z, 28, -26, 27);
    h += 2.3 * gauss(x, z, -34, -8, 25);
    h += 1.7 * gauss(x, z, -6, 9, 23);
    h += 1.2 * gauss(x, z, -5, -9, 11);
    h += 0.55 * vnoise(x * 0.09 + 3, z * 0.09) - 0.2;
    h -= 5.5 * sstep(-36, -60, x);
    h -= 2.5 * sstep(-30, -55, z);
    const cd = distSeg(x, z, channelA[0], channelA[1], channelB[0], channelB[1]);
    const carve = sstep(7.5, 1.2, cd.d);
    h = h * (1 - carve * 0.97) + (-3.0) * carve * 0.97;
    return h;
  };
  const padDefs: [number, number, number][] = [
    [-2, -22, 8], [-14, -12, 7], [2.5, 1.5, 10], [11, -7, 8], [18, 1, 7], [-2.5, -3.5, 9],
    [10, 8, 8], [23, -4, 7], [2, 13, 7], [-25, 8, 11], [32, 12, 11], [-15, 7, 9],
  ];
  const pads: Pad[] = padDefs.map(([x, z, r]) => ({ x, z, r, h: base(x, z) + 0.05 }));
  const heightAt = (x: number, z: number) => applyPads(base(x, z), x, z, pads);

  const paths: Seg[] = [
    [2, 15, 5, 8], [5, 8, 3, 4], [5, 8, -7, 6], [-15, 7, -25, 9], [-7, 6, -5, -5],
    [-5, -5, -2.5, -18], [-14, -8, -9, -1], [5, 8, 12, 9], [14, 9, 28, 12],
    [14, -6, 6, -2], [-17, -9, -20, 4],
  ];
  const rockySegs: Seg[] = [[-7, 6, -2.5, -18], [-2, -22, -9, -14]];
  const terrain = buildTerrain(M, 300, 150, heightAt, paths, [{ x: 6, z: 7, r: 8.5 }], rockySegs);
  group.add(terrain);

  // distant mountains + rock arch
  group.add(makeMountains(T, rng));
  const arch = makeRockArch(M, T);
  arch.position.set(-72, Math.max(heightAt(-72, -8), -0.5) - 2.5, -8);
  arch.rotation.y = 0.62;
  arch.scale.setScalar(1.05);
  group.add(arch);
  const archRocks = B.makeRockCluster(M, rng, 2.6, true);
  placeOn(archRocks, heightAt, -60, -14, 1.2, -0.3);
  group.add(archRocks);

  // windmill on the knoll
  const windmill = B.makeWindmill(M);
  windmill.scale.setScalar(1.18);
  placeOn(windmill, heightAt, -2, -22, 0.18);
  group.add(windmill);

  // dark blue stilt house
  const stilt = B.makeStiltHouse(M);
  stilt.scale.setScalar(1.22);
  placeOn(stilt, heightAt, -14, -12, 0.1);
  group.add(stilt);

  // workshop cottage (white, red roof, dormer, awning)
  const workshop = B.makeCottage(M, { w: 5.6, d: 4.4, h: 3.0, roofH: 2.3, dormer: true, awning: true, emblem: true, chimney: true, seed: 11 });
  workshop.scale.setScalar(1.12);
  placeOn(workshop, heightAt, 2.5, 1.5, -0.14);
  group.add(workshop);

  // tall red house with teal roof + annex
  const redWall = new THREE.MeshStandardMaterial({ map: T.plaster, color: new THREE.Color('#cd5638'), roughness: 0.92 });
  const tallRed = B.makeCottage(M, { w: 6.0, d: 4.8, h: 2.9, roofH: 2.4, upperFloor: true, roofMat: M.roofTeal, wallMat: redWall, upperMat: redWall, emblem: true, chimney: true, seed: 17 });
  tallRed.scale.setScalar(1.08);
  placeOn(tallRed, heightAt, 11, -7, -0.1);
  group.add(tallRed);
  const annex = B.makeCottage(M, { w: 3.6, d: 3.4, h: 2.5, roofH: 1.7, chimney: false });
  placeOn(annex, heightAt, 16.5, -5, -0.25);
  group.add(annex);

  // east red-roof cottage with chimney smoke
  const eastCottage = B.makeCottage(M, { w: 5.4, d: 4.2, h: 2.9, roofH: 2.2, dormer: true, awning: true, chimney: true, seed: 23, emblem: true });
  eastCottage.scale.setScalar(1.1);
  placeOn(eastCottage, heightAt, 18, 1, -0.3);
  group.add(eastCottage);

  // small house behind arch (NW hill, like refs)
  const farHouse = B.makeCottage(M, { w: 3.6, d: 3.2, h: 2.4, roofH: 1.6 });
  placeOn(farHouse, heightAt, -22, -28, 0.5);
  group.add(farHouse);
  // shed behind windmill NE
  const shed = B.makeCottage(M, { w: 4.6, d: 3.2, h: 2.4, roofH: 1.3, wallMat: M.woodBrown, roofMat: M.thatch });
  placeOn(shed, heightAt, 9, -24, 0.2);
  group.add(shed);

  // fabric line pavilion
  const fabricLine = B.makeFabricLine(M, 11.5, 2, 31);
  fabricLine.scale.setScalar(1.25);
  placeOn(fabricLine, heightAt, -6.5, -3, 0.22);
  group.add(fabricLine);
  const fabricFloor = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.3, 5), M.stoneWall);
  placeOn(fabricFloor, heightAt, -6.5, -3.6, 0.22, 0.12);
  fabricFloor.receiveShadow = true;
  group.add(fabricFloor);
  const fabricBack = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.5, 0.25), M.woodBrown);
  const fbPos = new THREE.Vector3(-6.5, 0, -3.6).add(new THREE.Vector3(Math.sin(0.22), 0, Math.cos(0.22)).multiplyScalar(-2.2));
  fabricBack.position.set(fbPos.x, heightAt(fbPos.x, fbPos.z) + 0.9, fbPos.z);
  fabricBack.rotation.y = 0.22;
  fabricBack.castShadow = true;
  group.add(fabricBack);

  // dye pavilion with 3 vats
  const pavilion = B.makeDyePavilion(M, ctx);
  pavilion.scale.setScalar(1.12);
  placeOn(pavilion, heightAt, 10, 8, 0.35);
  group.add(pavilion);
  const pavGround = new THREE.Mesh(new THREE.CircleGeometry(5.6, 20), M.dirt);
  pavGround.rotation.x = -Math.PI / 2;
  pavGround.position.set(10, heightAt(10, 8) + 0.08, 8);
  pavGround.receiveShadow = true;
  group.add(pavGround);

  // spiral fabric tower + drying racks
  const spiral = B.makeSpiralTower(M, ctx);
  spiral.scale.setScalar(1.12);
  placeOn(spiral, heightAt, 23, -4, 0.4);
  group.add(spiral);
  const rackMats = [M.fabricYellow, M.fabricRed, M.fabricBlue, M.fabricYellow, M.fabricRed];
  for (let i = 0; i < 5; i++) {
    const rack = B.makeDryingRack(M, rackMats[i]);
    rack.scale.setScalar(1.3);
    placeOn(rack, heightAt, 24 + i * 2.8, 7.5 + i * 0.7, 0.55);
    group.add(rack);
  }

  // stone arch bridge over the inlet channel
  const bridge = B.makeStoneBridge(M, T, 15, 3.4, 3.6);
  bridge.position.set(-15, 0.2, 7);
  bridge.rotation.y = -0.33;
  group.add(bridge);

  // stone steps: bridge -> windmill (two flights)
  const stairA = B.makeStaircase(M, new THREE.Vector3(-6.5, heightAt(-6.5, 3.5), 3.5), new THREE.Vector3(-5, heightAt(-5, -6), -6), 2.8);
  group.add(stairA);
  const stairB = B.makeStaircase(M, new THREE.Vector3(-5, heightAt(-5, -6), -6), new THREE.Vector3(-2.3, heightAt(-2.3, -17.5), -17.5), 2.8);
  group.add(stairB);

  // dock + boat
  const dock = B.makeDock(M, ctx, 9.5);
  dock.position.set(2, 0.55, 12.5);
  dock.rotation.y = 0.1;
  group.add(dock);
  const boat = B.makeBoat(M);
  boat.position.set(5.6, 0.02, 20.5);
  boat.rotation.y = -0.85;
  group.add(boat);

  // wheat field west of bridge
  const wheatGroup = new THREE.Group();
  placeOn(wheatGroup, heightAt, -25, 8, 0.16);
  const wheatSoil = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.4, 7.5), M.dirt);
  wheatSoil.position.y = 0.05; wheatSoil.receiveShadow = true; wheatSoil.castShadow = false;
  wheatGroup.add(wheatSoil);
  const wheat = new THREE.InstancedMesh(B.makeWheatGeometry(), B.getBladeMaterial(), 950);
  wheat.layers.set(1);
  B.scatterInstances(wheat, rng, () => ({ x: (rng() - 0.5) * 10.8, y: 0.24, z: (rng() - 0.5) * 6.8 }), 0.9, 1.3);
  wheatGroup.add(wheat);
  group.add(wheatGroup);
  const fenceY = (x: number, z: number) => heightAt(x, z);
  B.makeFence(M, group, new THREE.Vector3(-31, heightAt(-31, 12), 12), new THREE.Vector3(-19.5, heightAt(-19.5, 12), 12), fenceY);
  B.makeFence(M, group, new THREE.Vector3(-31, heightAt(-31, 12), 12), new THREE.Vector3(-31, heightAt(-31, 4.5), 4.5), fenceY);

  // vegetable plot
  const veg = new THREE.Group();
  placeOn(veg, heightAt, -24, 15.5, 0.1);
  const vegSoil = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.4, 5), M.dirt);
  vegSoil.position.y = 0.15; vegSoil.receiveShadow = true;
  veg.add(vegSoil);
  for (let rI = 0; rI < 4; rI++) {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.35, 0.8), M.woodBrown);
    ridge.position.set(0, 0.45, -1.8 + rI * 1.2);
    veg.add(ridge);
  }
  const cabbage = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 1), M.greenCrown, 72);
  cabbage.layers.set(1);
  B.scatterInstances(cabbage, rng, () => ({ x: (rng() - 0.5) * 9.2, y: 0.62, z: -1.8 + ((rng() * 4) | 0) * 1.2 + (rng() - 0.5) * 0.3 }), 0.8, 1.25);
  veg.add(cabbage);
  group.add(veg);

  // sheep west meadow
  for (const [x, z, yaw, s] of [[-31, -1, 0.7, 1.3], [-28.5, 2, 2.4, 1.18], [-33, 3.5, -0.8, 1.35]] as const) {
    const sheep = B.makeSheep(M, rng, s);
    placeOn(sheep, heightAt, x, z, yaw);
    group.add(sheep);
  }

  // props
  const cart = B.makeHandcart(M);
  placeOn(cart, heightAt, -4.5, 7.5, 2.5);
  group.add(cart);
  const basket1 = B.makeBasketOranges(M, rng); placeOn(basket1, heightAt, 6.2, 4.6, 0.4); group.add(basket1);
  const basket2 = B.makeBasketOranges(M, rng); basket2.scale.setScalar(0.75); placeOn(basket2, heightAt, 7, 5.2, 0); group.add(basket2);
  const pot1 = B.makeClayPot(M, 1.25); placeOn(pot1, heightAt, 8, 7.4, 0); group.add(pot1);
  const pot2 = B.makeClayPot(M, 0.9); placeOn(pot2, heightAt, -7, 1.2, 0); group.add(pot2);
  for (const [x, z, ry] of [[-1.5, 13, 0.5], [13.5, 10.5, 2.1], [8, 3.4, 1.2], [-9, 4, 0.2]] as const) {
    const barrel = B.makeBarrel(M);
    placeOn(barrel, heightAt, x, z, ry);
    group.add(barrel);
  }
  const bench1 = B.makeBench(M); placeOn(bench1, heightAt, 8.5, 10.5, -0.7); group.add(bench1);
  const bench2 = B.makeBench(M); placeOn(bench2, heightAt, -6, -0.5, 0.9); group.add(bench2);
  // plaza cobbles disc (fine stone texture)
  const plazaTex = T.stoneWall.clone();
  plazaTex.repeat.set(7, 7); plazaTex.needsUpdate = true;
  const plazaMat = new THREE.MeshStandardMaterial({ map: plazaTex, bumpMap: plazaTex, bumpScale: 0.4, roughness: 0.95 });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(8.5, 24), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  const plazaH = heightAt(6, 7);
  plaza.position.set(6, plazaH + 0.07, 7);
  plaza.receiveShadow = true;
  group.add(plaza);

  // lamps
  const lampSpots: [number, number, number, number][] = [
    [-2, 6, 0, 1], [7.5, 6.5, 0, -1], [0, 11, 0, 1], [-8.5, -1, 0, 1],
    [-14, -8, 0, 1], [-4.5, -13, 0, 1], [-21, 9, 0, -1], [16, 4, 0, 1],
  ];
  for (const [x, z, , dir] of lampSpots) {
    const lamp = B.makeLamp(M, ctx, 3.1, dir);
    placeOn(lamp, heightAt, x, z, dir > 0 ? 0 : Math.PI);
    group.add(lamp);
  }

  // rocks along shore / channel
  for (const [x, z, s] of [[-23, 17, 1.3], [-8, 16, 1], [15, 18, 1.2], [30, 21, 1.4], [-19, 13, 0.8], [40, 8, 1.6], [-12, -8, 1.1]] as const) {
    const rocks = B.makeRockCluster(M, rng, s, true);
    placeOn(rocks, heightAt, x, z, rng() * 3, -0.2);
    group.add(rocks);
  }

  // trees (specific + scatter)
  scatterTrees(M, group, rng, heightAt, [
    { kind: 'orange', x: 33, z: -14, s: 1.5, yaw: 0.4 }, { kind: 'orange', x: 39, z: -4, s: 1.4, yaw: 2 },
    { kind: 'orange', x: 21, z: -19, s: 1.25, yaw: 1 }, { kind: 'orange', x: 44, z: 8, s: 1.35, yaw: 0 },
    { kind: 'orange', x: -27, z: -18, s: 1.05, yaw: 2.2 }, { kind: 'orange', x: 8, z: -29, s: 1.2, yaw: 0.9 },
    { kind: 'orange', x: -36, z: -22, s: 1.1, yaw: 1.7 },
    { kind: 'green', x: -24, z: -5, s: 1.1, yaw: 0.3 }, { kind: 'green', x: -27, z: -11, s: 1.2, yaw: 1.8 },
    { kind: 'green', x: -21, z: -12, s: 1.0, yaw: 2.6 }, { kind: 'green', x: -30, z: -16, s: 1.15, yaw: 0.8 },
    { kind: 'green', x: 24, z: -15, s: 1.2, yaw: 0.2 }, { kind: 'green', x: 36, z: -20, s: 1.3, yaw: 1.4 },
    { kind: 'cypress', x: 5, z: -18, s: 1.25, yaw: 0.5 }, { kind: 'cypress', x: 6.8, z: -15, s: 1.1, yaw: 1.2 },
    { kind: 'cypress', x: -9, z: -19, s: 1.2, yaw: 2.1 }, { kind: 'cypress', x: 19.5, z: -11, s: 1.15, yaw: 0.4 },
    { kind: 'cypress', x: 8, z: -12, s: 1.05, yaw: 1.9 }, { kind: 'cypress', x: 32, z: -11, s: 1.2, yaw: 0.8 },
    { kind: 'cypress', x: 43, z: 3, s: 1.3, yaw: 0.2 }, { kind: 'cypress', x: -13, z: -20, s: 1.1, yaw: 1.1 },
    { kind: 'pine', x: 31, z: -24, s: 1.35, yaw: 0.7 }, { kind: 'pine', x: -7, z: -31, s: 1.25, yaw: 2.4 },
    { kind: 'pine', x: 45, z: -13, s: 1.2, yaw: 1.6 },
    { kind: 'orange', x: 36, z: -22, s: 1.2, yaw: 0.9 }, { kind: 'green', x: 42, z: -16, s: 1.25, yaw: 2.2 },
    { kind: 'cypress', x: 38, z: -6, s: 1.2, yaw: 0.4 }, { kind: 'orange', x: 16, z: -26, s: 1.15, yaw: 1.5 },
  ]);

  addGrassAndFlowers(M, T, group, rng, heightAt,
    { x0: -44, x1: 48, z0: -34, z1: 22 },
    [{ x: -2, z: -22, r: 5 }, { x: -14, z: -12, r: 5 }, { x: 2.5, z: 1.5, r: 5 }, { x: 11, z: -7, r: 5 }, { x: 23, z: -4, r: 4 }, { x: 10, z: 8, r: 4.5 }, { x: -25, z: 8, r: 8 }, { x: -15, z: 7, r: 8 }],
    [
      { x: 10, z: 14, r: 3.2, kind: 'lavender' }, { x: -8, z: -2, r: 2.6, kind: 'lavender' },
      { x: 20, z: 7, r: 3, kind: 'lavender' }, { x: -33, z: 1, r: 3.4, kind: 'poppy' },
      { x: -24, z: 15, r: 2.6, kind: 'poppy' }, { x: 34, z: 6, r: 3.4, kind: 'poppy' },
      { x: -30, z: -8, r: 4, kind: 'daisy' }, { x: 18, z: -16, r: 4, kind: 'daisy' },
    ]);

  // water + foam + streaks
  const water = makeWater();
  group.add(water.mesh);
  const foamPoints: THREE.Vector3[] = [];
  for (let x = -46; x <= 48; x += 3.2) {
    let prevZ = 34, found: number | null = null;
    for (let z = 34; z >= -30; z -= 0.8) {
      if (heightAt(x, z) > 0.45) { found = prevZ + (z - prevZ) * 0.5; break; }
      prevZ = z;
    }
    if (found !== null) foamPoints.push(new THREE.Vector3(x, 0, found));
  }
  const fmat = foamMat(T);
  const foam = new THREE.Mesh(makeFoamRibbon(foamPoints, 1.7), fmat);
  foam.renderOrder = 2; foam.layers.set(1);
  group.add(foam);
  const streakMat = makeLampStreaks(T, group, [
    { x: 1, z: 21, yaw: 0.15, len: 13 }, { x: 10, z: 16, yaw: -0.3, len: 10 },
  ]);

  // walk overrides: dock deck, bridge deck, stairs
  const cosD = Math.cos(-0.1), sinD = Math.sin(-0.1);
  const walkHeight = (x: number, z: number) => {
    // dock local (dock origin (2,0.55,12.5), extends +Z len 9.5, yaw 0.1)
    const dx = x - 2, dz = z - 12.5;
    const lx = dx * cosD - dz * sinD;
    const lz = dx * sinD + dz * cosD;
    if (Math.abs(lx) < 1.75 && lz > -0.4 && lz < 9.6) return 0.55 + 1.17;
    // bridge local: centre (-15,7), span dir yaw -0.33
    const spanDir = { x: Math.cos(-0.33), z: -Math.sin(-0.33) };
    const widthDir = { x: Math.sin(-0.33), z: Math.cos(-0.33) };
    const bx = (x + 15) * spanDir.x + (z - 7) * spanDir.z;
    const bz = (x + 15) * widthDir.x + (z - 7) * widthDir.z;
    if (Math.abs(bx) < 7.6 && Math.abs(bz) < 1.65) {
      const t = bx / 15 + 0.5;
      return 0.2 + 3.6 + Math.sin(t * Math.PI) * 0.85 + 0.32;
    }
    // stairs
    const s1 = distSeg(x, z, -6.5, 3.5, -5, -6);
    if (s1.d < 1.5) return heightAt(-6.5, 3.5) * (1 - s1.t) + heightAt(-5, -6) * s1.t + 0.14;
    const s2 = distSeg(x, z, -5, -6, -2.3, -17.5);
    if (s2.d < 1.5) return heightAt(-5, -6) * (1 - s2.t) + heightAt(-2.3, -17.5) * s2.t + 0.14;
    return heightAt(x, z);
  };

  return {
    name: 'saffron', group, ctx, heightAt, walkHeight,
    travelerStart: new THREE.Vector3(4.5, 0, 8.5),
    travelerHeading: new THREE.Vector2(-0.35, -1).normalize(),
    waterUniforms: water.uniforms,
    foamMats: [fmat], streakMat,
  };
}

// ================================================================== TERN
export function buildTern(M: Materials, T: TextureSet): ScenePack {
  const rng = mulberry32(777);
  const group = new THREE.Group();
  const ctx = B.makeCtx();

  const riverZ = (x: number) => 24 + 4.5 * Math.sin(x * 0.04 + 0.8) - Math.max(0, -x - 25) * 0.13 + Math.max(0, x - 38) * 0.1;
  const base = (x: number, z: number) => {
    let north = 0.8 + 4.4 * sstep(18, -18, z);
    north += 2.2 * gauss(x, z, -22, -20, 27);
    north += 3.0 * gauss(x, z, 30, -22, 29);
    north += 1.8 * gauss(x, z, 48, 4, 25);
    north += 1.6 * gauss(x, z, 2, 2, 21);
    north += 0.5 * vnoise(x * 0.09 + 11, z * 0.09) - 0.2;
    let south = -1.5 + 4.2 * sstep(34, 54, z) + 1.4 * gauss(x, z, -20, 46, 30) + 1.2 * gauss(x, z, 35, 48, 26);
    let h = z < riverZ(x) ? north : south;
    const d = Math.abs(z - riverZ(x));
    const riverMask = sstep(12.5, 4.5, d);
    h = h * (1 - riverMask) + (-3.2) * riverMask;
    h -= 4.0 * sstep(-58, -90, x) * sstep(14, -8, z);
    return h;
  };
  const padDefs: [number, number, number][] = [
    [13, -9, 7], [0, 0, 8], [-14, -2, 8], [7, 12, 7], [22, 4, 9], [-6, -1, 5],
  ];
  const pads: Pad[] = padDefs.map(([x, z, r]) => ({ x, z, r, h: base(x, z) + 0.05 }));
  const heightAt = (x: number, z: number) => applyPads(base(x, z), x, z, pads);

  const paths: Seg[] = [
    [-14, 3, 0, 5], [0, 5, 7, 11], [7, 11, 13, -2], [13, -2, 20, 4], [-14, 3, -26, 6],
  ];
  const terrain = buildTerrain(M, 300, 150, heightAt, paths, [{ x: 8, z: 8, r: 7 }], []);
  group.add(terrain);
  group.add(makeMountains(T, rng));

  // blue stilt house (hero building)
  const stilt = B.makeStiltHouse(M);
  stilt.scale.setScalar(1.25);
  placeOn(stilt, heightAt, 12, -8, 0.08);
  group.add(stilt);

  // red-tiled cottage
  const cottage = B.makeCottage(M, { w: 5.6, d: 4.4, h: 3.0, roofH: 2.3, dormer: true, awning: true, emblem: true, chimney: true, seed: 41 });
  cottage.scale.setScalar(1.12);
  placeOn(cottage, heightAt, 0, 0, -0.18);
  group.add(cottage);
  // small annex west of cottage
  const annex = B.makeCottage(M, { w: 3.4, d: 3.2, h: 2.4, roofH: 1.6, roofMat: M.roofTeal, chimney: true, seed: 43 });
  placeOn(annex, heightAt, -6, -1.5, 0.3);
  group.add(annex);

  // open barn west
  const barn = B.makeBarn(M);
  barn.scale.setScalar(1.15);
  placeOn(barn, heightAt, -13, -2, 0.38);
  group.add(barn);

  // wheat patch east
  const wheatGroup = new THREE.Group();
  placeOn(wheatGroup, heightAt, 20, 3, -0.2);
  const wheatSoil = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.4, 6), M.dirt);
  wheatSoil.position.y = 0.05; wheatSoil.receiveShadow = true;
  wheatGroup.add(wheatSoil);
  const wheat = new THREE.InstancedMesh(B.makeWheatGeometry(), B.getBladeMaterial(), 420);
  wheat.layers.set(1);
  B.scatterInstances(wheat, rng, () => ({ x: (rng() - 0.5) * 8.4, y: 0.24, z: (rng() - 0.5) * 5.5 }), 0.85, 1.2);
  wheatGroup.add(wheat);
  group.add(wheatGroup);

  // dock + boat
  const dock = B.makeDock(M, ctx, 9.5);
  dock.position.set(7, 0.55, 16.5);
  dock.rotation.y = -0.08;
  group.add(dock);
  const boat = B.makeBoat(M);
  boat.position.set(12, 0.05, 25);
  boat.rotation.y = -1.15;
  group.add(boat);

  // sheep near cottage / stilt path
  for (const [x, z, yaw, s] of [[4.5, 4.5, 1.1, 1.25], [6, 2.5, 2.8, 1.12], [-9, 3, 0.4, 1.2]] as const) {
    const sheep = B.makeSheep(M, rng, s);
    placeOn(sheep, heightAt, x, z, yaw);
    group.add(sheep);
  }

  // props
  const cart = B.makeHandcart(M);
  placeOn(cart, heightAt, 3.2, 4.2, 2.7);
  group.add(cart);
  const basket1 = B.makeBasketOranges(M, rng); placeOn(basket1, heightAt, 16.5, -3.5, 0.3, 0); group.add(basket1);
  const basket2 = B.makeBasketOranges(M, rng); basket2.scale.setScalar(0.7); placeOn(basket2, heightAt, 17.2, -2.8, 0); group.add(basket2);
  for (const [x, z] of [[-10, 1], [-11, 2.2], [18, 1]] as const) {
    const barrel = B.makeBarrel(M);
    placeOn(barrel, heightAt, x, z, rng() * 3);
    group.add(barrel);
  }
  const pot1 = B.makeClayPot(M, 1.1); placeOn(pot1, heightAt, 5, 8.5, 0); group.add(pot1);
  const bench1 = B.makeBench(M); placeOn(bench1, heightAt, -8, 5.5, 0.8); group.add(bench1);
  B.makeFence(M, group, new THREE.Vector3(17, heightAt(17, 8), 8), new THREE.Vector3(27, heightAt(27, 7), 7), (x, z) => heightAt(x, z));

  // lamps
  for (const [x, z, dir] of [[5, 10.5, 1], [2.5, 5, -1], [10, -3, 1], [-10, 3.5, 1], [16.5, 6, -1], [-19, 2, -1]] as const) {
    const lamp = B.makeLamp(M, ctx, 3.15, dir);
    placeOn(lamp, heightAt, x, z, dir > 0 ? 0 : Math.PI);
    group.add(lamp);
  }

  // rocks on beach
  for (const [x, z, s] of [[-18, 11, 0.9], [-6, 13, 0.65], [15, 15, 0.8], [26, 17, 1.0], [-26, 10, 0.65], [34, 13, 0.6]] as const) {
    const rocks = B.makeRockCluster(M, rng, s, true);
    placeOn(rocks, heightAt, x, z, rng() * 3, -0.25);
    group.add(rocks);
  }

  scatterTrees(M, group, rng, heightAt, [
    { kind: 'orange', x: -24, z: -14, s: 1.3, yaw: 0.6 }, { kind: 'orange', x: -6, z: -16, s: 1.25, yaw: 1.9 },
    { kind: 'orange', x: 20, z: -18, s: 1.3, yaw: 0.2 }, { kind: 'orange', x: 21, z: -2, s: 1.2, yaw: 2.7 },
    { kind: 'orange', x: 34, z: -13, s: 1.35, yaw: 1.1 }, { kind: 'orange', x: -31, z: -5, s: 1.15, yaw: 0.9 },
    { kind: 'orange', x: 40, z: 2, s: 1.2, yaw: 0.4 },
    { kind: 'green', x: -20, z: -10, s: 1.15, yaw: 1.3 }, { kind: 'green', x: -28, z: -18, s: 1.25, yaw: 0.5 },
    { kind: 'green', x: 23, z: -25, s: 1.2, yaw: 2.2 }, { kind: 'green', x: 38, z: -8, s: 1.15, yaw: 0.8 },
    { kind: 'green', x: 45, z: 3, s: 1.3, yaw: 1.6 }, { kind: 'green', x: -36, z: -14, s: 1.1, yaw: 2.9 },
    { kind: 'pale', x: -20.5, z: -8, s: 1.15, yaw: 0.9 }, { kind: 'pale', x: -9, z: -13, s: 1.05, yaw: 2.1 },
    { kind: 'cypress', x: 20, z: -14, s: 1.3, yaw: 0.3 }, { kind: 'cypress', x: 23.5, z: -16, s: 1.15, yaw: 1.4 },
    { kind: 'cypress', x: 27, z: -15, s: 1.35, yaw: 0.7 }, { kind: 'cypress', x: 31, z: -17.5, s: 1.2, yaw: 2 },
    { kind: 'cypress', x: -4, z: -10, s: 1.2, yaw: 0.5 }, { kind: 'cypress', x: 18, z: 9, s: 1.1, yaw: 1.8 },
    { kind: 'cypress', x: -25, z: -2, s: 1.25, yaw: 0.1 },
    { kind: 'pine', x: 36, z: -19, s: 1.3, yaw: 1.2 }, { kind: 'pine', x: -34, z: -12, s: 1.2, yaw: 2.6 },
  ]);

  addGrassAndFlowers(M, T, group, rng, heightAt,
    { x0: -48, x1: 52, z0: -34, z1: 52 },
    [{ x: 13, z: -9, r: 5.5 }, { x: 0, z: 0, r: 5.5 }, { x: -14, z: -2, r: 6 }, { x: 22, z: 4, r: 6 }],
    [
      { x: 28, z: 6, r: 4.5, kind: 'lavender' }, { x: 36, z: 10, r: 4, kind: 'lavender' },
      { x: -22, z: 8, r: 4, kind: 'lavender' }, { x: 16, z: -4, r: 2.6, kind: 'lavender' },
      { x: 30, z: -3, r: 4, kind: 'poppy' }, { x: -28, z: 2, r: 3.6, kind: 'poppy' },
      { x: -34, z: 40, r: 5, kind: 'poppy' }, { x: 24, z: 42, r: 5, kind: 'poppy' },
      { x: 34, z: -10, r: 4.4, kind: 'daisy' }, { x: -18, z: -12, r: 3.6, kind: 'daisy' },
      { x: 40, z: 14, r: 3.6, kind: 'daisy' },
    ]);

  const water = makeWater();
  group.add(water.mesh);

  // foam along both banks
  const foamMats: THREE.MeshBasicMaterial[] = [];
  const foamNorth: THREE.Vector3[] = [];
  for (let x = -52; x <= 54; x += 3.2) {
    const cz = riverZ(x);
    let prevZ = cz, found: number | null = null;
    for (let z = cz; z > cz - 26; z -= 0.8) {
      if (heightAt(x, z) > 0.45) { found = prevZ + (z - prevZ) * 0.5; break; }
      prevZ = z;
    }
    if (found !== null) foamNorth.push(new THREE.Vector3(x, 0, found));
  }
  const fm1 = foamMat(T); foamMats.push(fm1);
  const foam1 = new THREE.Mesh(makeFoamRibbon(foamNorth, 1.7), fm1);
  foam1.renderOrder = 2; foam1.layers.set(1);
  group.add(foam1);
  const foamSouth: THREE.Vector3[] = [];
  for (let x = -52; x <= 54; x += 3.2) {
    const cz = riverZ(x);
    let prevZ = cz, found: number | null = null;
    for (let z = cz; z < cz + 28; z += 0.8) {
      if (heightAt(x, z) > 0.45) { found = prevZ + (z - prevZ) * 0.5; break; }
      prevZ = z;
    }
    if (found !== null) foamSouth.push(new THREE.Vector3(x, 0, found));
  }
  const fm2 = foamMat(T); foamMats.push(fm2);
  const foam2 = new THREE.Mesh(makeFoamRibbon(foamSouth, 1.7), fm2);
  foam2.renderOrder = 2; foam2.layers.set(1);
  group.add(foam2);

  const streakMat = makeLampStreaks(T, group, [
    { x: 6, z: 20, yaw: -0.1, len: 14 }, { x: 2, z: 15, yaw: 0.35, len: 9 },
  ]);

  const cosD = Math.cos(0.08), sinD = Math.sin(0.08);
  const walkHeight = (x: number, z: number) => {
    const dx = x - 7, dz = z - 16.5;
    const lx = dx * cosD + dz * sinD;
    const lz = -dx * sinD + dz * cosD;
    if (Math.abs(lx) < 1.75 && lz > -0.4 && lz < 9.6) return 0.55 + 1.17;
    return heightAt(x, z);
  };

  return {
    name: 'tern', group, ctx, heightAt, walkHeight,
    travelerStart: new THREE.Vector3(6, 0, 12),
    travelerHeading: new THREE.Vector2(0.45, 0.85).normalize(),
    waterUniforms: water.uniforms,
    foamMats, streakMat,
  };
}
