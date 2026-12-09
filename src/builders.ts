import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Materials } from './materials';
import type { TextureSet } from './textures';
import { mulberry32 } from './textures';

export type Updater = (t: number, dt: number) => void;
export const updaters: Updater[] = [];
export const windTime = { value: 0 };

export interface SceneCtx {
  pointLights: THREE.PointLight[];
}

export function makeCtx(): SceneCtx {
  return { pointLights: [] };
}

// Shared lamp glow sprite material (opacity driven by lighting mode)
export let lampGlowMat: THREE.SpriteMaterial;
export let smokeTexRef: THREE.Texture;
export function initSharedSprites(T: TextureSet) {
  lampGlowMat = new THREE.SpriteMaterial({
    map: T.glow, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, color: new THREE.Color('#ffc478'),
  });
  smokeTexRef = T.smoke;
}

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function mesh(geom: THREE.BufferGeometry, mat: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
function box(w: number, h: number, d: number, mat: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z);
}
function cyl(rt: number, rb: number, h: number, seg: number, mat: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, x, y, z);
}
function sph(r: number, mat: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0, w = 12, h = 10) {
  return mesh(new THREE.SphereGeometry(r, w, h), mat, parent, x, y, z);
}

// Merge transformed geometries (all converted to non-indexed for compatibility)
function mergeParts(parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const geoms = parts.map(({ g, m }) => {
    let gg = g.index ? g.toNonIndexed() : g.clone();
    gg.applyMatrix4(m);
    return gg;
  });
  const merged = mergeGeometries(geoms, false)!;
  geoms.forEach((g) => g.dispose());
  return merged;
}
function mat4(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const e = new THREE.Euler(rx, ry, rz);
  return new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(e), V3(sx, sy, sz));
}

function addVertexColors(geom: THREE.BufferGeometry, color: THREE.Color) {
  const n = geom.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
  geom.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geom;
}

// ---------------------------------------------------------------- houses
function archedShape(w: number, h: number) {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(-r, h - r);
  s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.closePath();
  return s;
}

export function makeWindow(M: Materials, w = 0.95, h = 1.35, shutters = true) {
  const g = new THREE.Group();
  const frame = mesh(new THREE.ShapeGeometry(archedShape(w + 0.24, h + 0.24)), M.woodDark, g, 0, -0.1, 0.01);
  frame.castShadow = false;
  const glass = mesh(new THREE.ShapeGeometry(archedShape(w, h)), M.windowGlass, g, 0, 0, 0.03);
  glass.castShadow = false;
  // mullions
  box(0.055, h - 0.1, 0.04, M.woodDark, g, 0, (h - 0.1) / 2, 0.06).castShadow = false;
  box(w - 0.08, 0.055, 0.04, M.woodDark, g, 0, h * 0.55, 0.06).castShadow = false;
  if (shutters) {
    const sh1 = box(0.34, h * 0.82, 0.06, M.roofTeal, g, -(w / 2 + 0.28), h * 0.42, 0.02);
    const sh2 = box(0.34, h * 0.82, 0.06, M.roofTeal, g, w / 2 + 0.28, h * 0.42, 0.02);
    sh1.castShadow = sh2.castShadow = false;
  }
  box(w + 0.3, 0.1, 0.12, M.woodDark, g, 0, -0.14, 0.05).castShadow = false;
  return g;
}

export function placeWin(parent: THREE.Object3D, M: Materials, x: number, y: number, z: number, ry = 0, w = 0.95, h = 1.35) {
  const win = makeWindow(M, w, h);
  win.position.set(x, y, z); win.rotation.y = ry;
  parent.add(win);
  return win;
}

export function makeDoor(M: Materials, w = 1.05, h = 2.05) {
  const g = new THREE.Group();
  const frame = mesh(new THREE.ShapeGeometry(archedShape(w + 0.3, h + 0.3)), M.stoneWall, g, 0, -0.12, 0.01);
  frame.castShadow = false;
  const door = mesh(new THREE.ShapeGeometry(archedShape(w, h)), M.woodBrown, g, 0, 0, 0.03);
  door.castShadow = false;
  box(w * 0.7, 0.09, 0.04, M.woodDark, g, 0, h * 0.62, 0.06).castShadow = false;
  const knob = sph(0.07, M.goldTrim, g, w * 0.3, h * 0.45, 0.1);
  knob.castShadow = false;
  return g;
}

export function makeSunEmblem(M: Materials, r = 0.42) {
  const g = new THREE.Group();
  const disc = cyl(r, r, 0.09, 20, M.goldTrim, g, 0, 0, 0);
  disc.rotation.x = Math.PI / 2; disc.castShadow = false;
  const inner = cyl(r * 0.45, r * 0.45, 0.12, 12, M.fabricRed, g, 0, 0, 0.01);
  inner.rotation.x = Math.PI / 2; inner.castShadow = false;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ray = box(0.09, r * 0.55, 0.06, M.goldTrim, g, Math.cos(a) * (r + r * 0.3), Math.sin(a) * (r + r * 0.3), 0);
    ray.rotation.z = a - Math.PI / 2; ray.castShadow = false;
  }
  return g;
}

// Gable roof. ridgeAlongX: ridge runs along X (front faces +/-Z long walls).
// Otherwise ridge runs along Z (front faces +/-Z are gable ends).
export function makeGableRoof(M: Materials, w: number, d: number, h: number, roofMat: THREE.Material, gableMat: THREE.Material, ridgeAlongX = true, overhang = 0.55) {
  // Build canonically (ridge along X), then yaw the whole roof if needed.
  const W = ridgeAlongX ? w : d;
  const D = ridgeAlongX ? d : w;
  const inner = new THREE.Group();
  const span = D / 2 + overhang;
  const length = W + overhang * 2;
  const ang = Math.atan2(h, span);
  const slabLen = Math.hypot(span, h) + 0.15;
  for (const s of [1, -1]) {
    const slab = box(length, 0.16, slabLen, roofMat, inner, 0, h / 2, s * span / 2);
    slab.rotation.x = s * ang;
  }
  box(length + 0.1, 0.14, 0.14, M.woodDark, inner, 0, h + 0.05, 0);
  // gable triangles at +/-X ends
  const tri = new THREE.Shape();
  tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, h); tri.closePath();
  const triGeom = new THREE.ShapeGeometry(tri);
  (gableMat as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  for (const s of [1, -1]) {
    const t = mesh(triGeom.clone(), gableMat, inner, s * W / 2, 0, 0);
    t.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  const g = new THREE.Group();
  g.add(inner);
  if (!ridgeAlongX) inner.rotation.y = Math.PI / 2;
  return g;
}

export function makeChimney(M: Materials, h = 1.7) {
  const g = new THREE.Group();
  box(0.72, h, 0.72, M.stoneWall, g, 0, h / 2, 0);
  box(0.95, 0.16, 0.95, M.stoneWall, g, 0, h + 0.06, 0);
  cyl(0.17, 0.22, 0.4, 8, M.fabricRed, g, 0, h + 0.3, 0);
  const top = new THREE.Object3D(); top.position.set(0, h + 0.55, 0); g.add(top);
  g.userData.smokeAnchor = top;
  return g;
}

export function makeSmoke(parent: THREE.Object3D, x: number, y: number, z: number, seed = 1, scale = 1) {
  const r = mulberry32(seed * 7919);
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const puffs: { s: THREE.Sprite; phase: number; drift: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.SpriteMaterial({ map: smokeTexRef, transparent: true, opacity: 0, depthWrite: false, color: new THREE.Color('#eef0ee') });
    const s = new THREE.Sprite(m);
    s.layers.set(1);
    g.add(s);
    puffs.push({ s, phase: i / 9 + r() * 0.05, drift: 0.7 + r() * 0.6 });
  }
  updaters.push((t) => {
    for (const p of puffs) {
      const life = (t * 0.14 + p.phase) % 1;
      p.s.position.set(life * 2.4 * p.drift + Math.sin(t * 0.8 + p.phase * 20) * 0.18 * life, life * 4.2 * scale, Math.cos(t * 0.6 + p.phase * 14) * 0.25 * life);
      const sc = (0.55 + life * 2.3) * scale;
      p.s.scale.set(sc, sc, 1);
      (p.s.material as THREE.SpriteMaterial).opacity = Math.sin(life * Math.PI) * 0.38;
    }
  });
  return g;
}

export function makeAwning(M: Materials, w: number, d = 1.5) {
  const g = new THREE.Group();
  const top = box(w, 0.08, d, M.awning, g, 0, 0, d / 2);
  top.rotation.x = 0.32;
  box(w, 0.12, 0.12, M.woodDark, g, 0, -0.2, d - 0.05);
  return g;
}

// A complete cottage: plaster walls, red/custom roof, chimney, emblem, windows, door.
export interface CottageOpts {
  w?: number; d?: number; h?: number; roofH?: number;
  wallMat?: THREE.Material; upperMat?: THREE.Material;
  roofMat?: THREE.Material; ridgeAlongX?: boolean;
  chimney?: boolean; emblem?: boolean; awning?: boolean;
  dormer?: boolean; upperFloor?: boolean; doorSide?: number; seed?: number;
}

export function makeCottage(M: Materials, opts: CottageOpts = {}) {
  const w = opts.w ?? 5.2, d = opts.d ?? 4.2, h = opts.h ?? 2.9, roofH = opts.roofH ?? 2.1;
  const wallMat = opts.wallMat ?? M.plaster;
  const roofMat = opts.roofMat ?? M.roofRed;
  const ridgeX = opts.ridgeAlongX ?? true;
  const g = new THREE.Group();
  // stone foundation
  box(w + 0.35, 0.75, d + 0.35, M.stoneWall, g, 0, 0.37, 0);
  const bodyH = h + (opts.upperFloor ? 2.4 : 0);
  box(w, bodyH, d, wallMat, g, 0, 0.7 + bodyH / 2, 0);
  if (opts.upperFloor) box(w + 0.25, 0.22, d + 0.25, M.woodDark, g, 0, 0.7 + h, 0);
  const roof = makeGableRoof(M, w, d, roofH, roofMat, opts.upperMat ?? wallMat, ridgeX);
  roof.position.y = 0.7 + bodyH;
  g.add(roof);
  const topY = 0.7 + bodyH;
  const frontZ = ridgeX ? d / 2 : d / 2;
  // door (front)
  const door = makeDoor(M);
  door.position.set((opts.doorSide ?? 1.1), 0.72, frontZ + 0.03);
  g.add(door);
  box(1.7, 0.22, 0.6, M.stoneWall, g, door.position.x, 0.62, frontZ + 0.35);
  // windows front
  placeWin(g, M, -w * 0.28, 1.45, frontZ + 0.03);
  if (opts.upperFloor) {
    placeWin(g, M, -w * 0.24, 1.45 + h, frontZ + 0.03);
    placeWin(g, M, w * 0.24, 1.45 + h, frontZ + 0.03);
  }
  // side windows
  placeWin(g, M, w / 2 + 0.03, 1.5, -d * 0.15, Math.PI / 2, 0.85, 1.2);
  placeWin(g, M, -w / 2 - 0.03, 1.5, d * 0.1, -Math.PI / 2, 0.85, 1.2);
  // sun emblem on front wall under eave (or gable if ridge runs front-back)
  if (opts.emblem) {
    const e = makeSunEmblem(M, 0.4);
    if (ridgeX) e.position.set(-w * 0.28, topY - 0.55, frontZ + 0.1);
    else e.position.set(0, topY + roofH * 0.42, frontZ + 0.12);
    g.add(e);
  }
  if (opts.awning) {
    const aw = makeAwning(M, 2.3, 1.4);
    aw.position.set(door.position.x, 3.15, frontZ + 0.05);
    g.add(aw);
    cyl(0.07, 0.07, 2.2, 6, M.woodDark, g, door.position.x - 1, 1.9, frontZ + 1.25);
    cyl(0.07, 0.07, 2.2, 6, M.woodDark, g, door.position.x + 1, 1.9, frontZ + 1.25);
  }
  if (opts.chimney) {
    const ch = makeChimney(M, 1.8);
    ch.position.set(-w * 0.3, topY + roofH * 0.45, 0);
    g.add(ch);
    makeSmoke(g, ch.position.x, topY + roofH * 0.45 + 2.35, 0, opts.seed ?? 3);
  }
  if (opts.dormer) {
    const dg = new THREE.Group();
    box(1.25, 1.25, 1.0, M.plaster, dg, 0, 0.6, 0);
    const dr = makeGableRoof(M, 1.45, 1.3, 0.75, roofMat, M.plaster, false, 0.22);
    dr.position.y = 1.25; dg.add(dr);
    placeWin(dg, M, 0, 0.35, 0.52, 0, 0.7, 1.0);
    dg.position.set(w * 0.12, topY + roofH * 0.28, frontZ - 0.75);
    dg.rotation.x = 0.12;
    g.add(dg);
  }
  return g;
}

export function makeStiltHouse(M: Materials) {
  const g = new THREE.Group();
  const w = 4.8, d = 4.0, floorY = 2.5;
  // stilts
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]] as const) {
    const leg = cyl(0.17, 0.2, floorY + 0.6, 7, M.woodDark, g, sx * (w / 2 - 0.35), (floorY + 0.6) / 2 - 0.3, sz * (d / 2 - 0.35));
    leg.rotation.z = sx * 0.05;
  }
  // cross braces
  const brace = box(w - 0.4, 0.16, 0.16, M.woodDark, g, 0, 1.1, d / 2 - 0.35);
  brace.rotation.z = 0.18;
  const brace2 = box(w - 0.4, 0.16, 0.16, M.woodDark, g, 0, 1.1, -(d / 2 - 0.35));
  brace2.rotation.z = -0.18;
  // lower white storey
  box(w, 2.9, d, M.plasterWhite, g, 0, floorY + 1.45, 0);
  box(w + 0.3, 0.28, d + 0.3, M.woodDark, g, 0, floorY + 2.95, 0);
  // upper blue timber storey
  const upH = 2.9;
  box(w + 0.35, upH, d + 0.2, M.woodBlue, g, 0, floorY + 3.1 + upH / 2, 0);
  // corner boards gold-ish trim
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    box(0.16, upH, 0.16, M.woodDark, g, sx * ((w + 0.35) / 2), floorY + 3.1 + upH / 2, sz * ((d + 0.2) / 2));
  }
  // balcony front upper
  const balY = floorY + 3.1;
  box(w * 0.78, 0.16, 1.0, M.woodDark, g, 0, balY + 0.05, d / 2 + 0.55);
  for (let i = 0; i < 9; i++) {
    cyl(0.045, 0.045, 0.85, 6, M.roofTeal, g, -w * 0.36 + i * (w * 0.72 / 8), balY + 0.55, d / 2 + 1.0);
  }
  box(w * 0.78, 0.1, 0.1, M.roofTeal, g, 0, balY + 0.98, d / 2 + 1.0);
  // steep teal roof, ridge front-back (gables front/back)
  const roofH = 2.5;
  const roof = makeGableRoof(M, w + 0.35, d + 0.2, roofH, M.roofTeal, M.woodBlue, false, 0.75);
  roof.position.y = floorY + 3.1 + upH;
  g.add(roof);
  // gold finials at apex ends
  for (const s of [1, -1]) {
    const f = sph(0.16, M.goldTrim, g, 0, floorY + 3.1 + upH + roofH + 0.12, s * ((d + 0.2) / 2 + 0.4));
    f.castShadow = false;
    const spike = cyl(0.001, 0.07, 0.4, 6, M.goldTrim, g, 0, floorY + 3.1 + upH + roofH + 0.35, s * ((d + 0.2) / 2 + 0.4));
    spike.castShadow = false;
  }
  // sun emblem on front gable
  const e = makeSunEmblem(M, 0.42);
  e.position.set(0, floorY + 3.1 + upH + roofH * 0.45, d / 2 + 0.16);
  g.add(e);
  // windows: front upper arched centre + side window; lower front/side
  placeWin(g, M, 0, balY + 0.75, d / 2 + 0.14, 0, 1.05, 1.5);
  placeWin(g, M, -w * 0.3, balY + 0.8, d / 2 + 0.14, 0, 0.9, 1.3);
  placeWin(g, M, (w + 0.35) / 2 + 0.03, balY + 0.85, 0, Math.PI / 2, 0.95, 1.4);
  placeWin(g, M, w / 2 + 0.03, floorY + 1.1, -0.4, Math.PI / 2, 0.85, 1.25);
  // lower door front + stairs down front
  const door = makeDoor(M);
  door.position.set(0.5, floorY + 0.02, d / 2 + 0.03);
  g.add(door);
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    box(1.5, 0.24, 0.52, M.stoneWall, g, 0.5, floorY - (i + 0.5) * (floorY / steps), d / 2 + 0.35 + i * 0.5);
  }
  return g;
}

export function makeWindmill(M: Materials) {
  const g = new THREE.Group();
  // stone base + tapered tower
  cyl(3.1, 3.5, 1.3, 14, M.stoneWall, g, 0, 0.65, 0);
  const tower = cyl(1.95, 2.55, 7.2, 14, M.plaster, g, 0, 1.2 + 3.6, 0);
  tower.geometry = tower.geometry.toNonIndexed();
  // timber bands
  for (const y of [3.4, 5.6]) {
    const r = 2.55 - (y - 1.2) / 7.2 * 0.6 + 0.06;
    const band = mesh(new THREE.TorusGeometry(r, 0.09, 6, 20), M.woodDark, g, 0, y, 0);
    band.rotation.x = Math.PI / 2; band.castShadow = false;
  }
  cyl(2.0, 1.9, 0.7, 14, M.woodDark, g, 0, 8.75, 0);
  // cap (teal cone)
  const cap = mesh(new THREE.ConeGeometry(2.35, 1.9, 14), M.roofTeal, g, 0, 10.0, 0);
  cap.castShadow = true;
  // balcony ring under cap
  cyl(2.45, 2.45, 0.14, 14, M.woodBrown, g, 0, 9.15, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    cyl(0.04, 0.04, 0.7, 5, M.woodDark, g, Math.cos(a) * 2.35, 9.55, Math.sin(a) * 2.35).castShadow = false;
  }
  const rail = mesh(new THREE.TorusGeometry(2.35, 0.05, 6, 24), M.woodDark, g, 0, 9.9, 0);
  rail.rotation.x = Math.PI / 2; rail.castShadow = false;
  // flag on cap
  const pole = cyl(0.03, 0.03, 1.1, 5, M.woodDark, g, 0, 11.4, 0);
  pole.castShadow = false;
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0); flagShape.lineTo(0.95, -0.16); flagShape.lineTo(0, -0.34); flagShape.closePath();
  const flag = mesh(new THREE.ShapeGeometry(flagShape), M.fabricRed, g, 0.03, 11.85, 0);
  flag.castShadow = false;
  (flag.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  updaters.push((t) => { flag.rotation.y = Math.sin(t * 2.2) * 0.35; });
  // sails (front +Z)
  const sails = new THREE.Group();
  sails.position.set(0, 9.35, 2.35);
  g.add(sails);
  const hub = cyl(0.42, 0.42, 0.5, 10, M.woodDark, sails, 0, 0, 0);
  hub.rotation.x = Math.PI / 2;
  const hubCap = sph(0.3, M.goldTrim, sails, 0, 0, 0.3); hubCap.castShadow = false;
  for (let i = 0; i < 4; i++) {
    const sailG = new THREE.Group();
    sailG.rotation.z = i * Math.PI / 2 + 0.4;
    sails.add(sailG);
    box(0.22, 5.4, 0.18, M.woodDark, sailG, 0, 2.7, 0);
    const cloth = box(1.25, 3.6, 0.07, M.fabricRed, sailG, 0.72, 3.3, 0.16);
    cloth.castShadow = true;
    box(1.25, 0.5, 0.09, M.fabricYellow, sailG, 0.72, 4.8, 0.16).castShadow = false;
    box(0.16, 3.6, 0.16, M.woodDark, sailG, 1.36, 3.3, 0.1).castShadow = false;
  }
  updaters.push((_t, dt) => { sails.rotation.z -= dt * 0.32; });
  // door + windows front
  const door = makeDoor(M);
  door.position.set(0, 1.28, 2.48);
  g.add(door);
  placeWin(g, M, -0.95, 5.9, 2.28, 0, 0.8, 1.2);
  placeWin(g, M, 0.95, 5.9, 2.28, 0, 0.8, 1.2);
  placeWin(g, M, 2.2, 4.4, 0.7, Math.PI / 2.6, 0.75, 1.1);
  // entrance steps
  for (let i = 0; i < 4; i++) box(2.0 - i * 0.12, 0.28, 0.55, M.stoneWall, g, 0, 1.05 - i * 0.3, 2.6 + i * 0.48);
  return g;
}

export function makeBarn(M: Materials) {
  const g = new THREE.Group();
  box(6.4, 0.4, 4.6, M.stoneWall, g, 0, 0.2, 0);
  // back + side walls wood
  box(6.4, 2.7, 0.22, M.woodBrown, g, 0, 1.75, -2.1);
  box(0.22, 2.7, 4.4, M.woodBrown, g, -3.1, 1.75, 0);
  box(0.22, 2.7, 4.4, M.woodBrown, g, 3.1, 1.75, 0);
  // posts front
  for (const x of [-3, -1, 1, 3]) cyl(0.14, 0.16, 2.9, 7, M.woodDark, g, x, 1.85, 2.15);
  // sloped plank roof
  const roof = box(7.2, 0.14, 5.6, M.woodBrown, g, 0, 3.55, 0.1);
  roof.rotation.x = 0.16;
  // hanging cloths inside (dyed fabric drying)
  const c1 = box(1.7, 1.35, 0.05, M.fabricRed, g, -1.5, 2.0, -1.85); c1.rotation.x = 0.06;
  const c2 = box(1.5, 1.2, 0.05, M.fabricBlue, g, 1.6, 1.95, -1.85); c2.rotation.x = -0.05;
  // hay bales
  for (const [x, z] of [[-2.1, 0.9], [-1.2, 1.2], [2.2, 0.6]] as const) {
    const bale = cyl(0.55, 0.55, 0.9, 10, M.thatch, g, x, 0.95, z);
    bale.rotation.z = Math.PI / 2;
  }
  return g;
}

// ---------------------------------------------------------------- trees
function crownGeo(rng: () => number, blobs: number, radius: number, flat = 0.78, spreadY = 0.8): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  for (let i = 0; i < blobs; i++) {
    const a = rng() * Math.PI * 2;
    const rr = radius * (0.35 + rng() * 0.75);
    const r = radius * (0.45 + rng() * 0.4);
    const x = Math.cos(a) * rr * 0.8, z = Math.sin(a) * rr * 0.8;
    const y = (rng() - 0.35) * spreadY * radius;
    const geo = new THREE.IcosahedronGeometry(r, 1);
    // slight vertex jitter for hand-painted lumpiness
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const j = 1 + (rng() - 0.5) * 0.22;
      pos.setXYZ(v, pos.getX(v) * j, pos.getY(v) * j, pos.getZ(v) * j);
    }
    parts.push({ g: geo, m: mat4(x, y, z, rng() * 3, rng() * 3, rng() * 3, 1, flat, 1) });
  }
  return mergeParts(parts);
}

function branchedTrunk(rng: () => number, h: number, lean = 0): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  parts.push({ g: new THREE.CylinderGeometry(0.22, 0.44, h, 7), m: mat4(lean * h * 0.4, h / 2, 0, 0, 0, lean) });
  const topX = lean * h * 0.8;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng();
    const bl = h * (0.34 + rng() * 0.2);
    const dir = V3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize();
    const mid = V3(topX, h * 0.82, 0).addScaledVector(dir, bl / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir);
    parts.push({
      g: new THREE.CylinderGeometry(0.05, 0.13, bl, 6),
      m: new THREE.Matrix4().compose(mid, q, V3(1, 1, 1)),
    });
  }
  return mergeParts(parts);
}

export function makeOrangeTree(M: Materials, rng: () => number, s = 1) {
  const g = new THREE.Group();
  const h = 3.1;
  const trunk = mesh(branchedTrunk(rng, h, (rng() - 0.5) * 0.12), M.trunk, g, 0, 0, 0);
  trunk.position.y = 0;
  const crown = mesh(crownGeo(rng, 9, 1.95, 0.82, 0.55), rng() > 0.5 ? M.orangeCrown : M.orangeCrown2, g, 0, h + 1.2, 0);
  crown.castShadow = true;
  g.scale.setScalar(s);
  return g;
}

export function makeGreenTree(M: Materials, rng: () => number, s = 1, pale = false) {
  const g = new THREE.Group();
  const h = 2.7;
  mesh(branchedTrunk(rng, h, (rng() - 0.5) * 0.1), pale ? M.trunk : M.trunk, g, 0, 0, 0);
  const mat = pale
    ? new THREE.MeshStandardMaterial({ color: new THREE.Color('#b9d2c4'), roughness: 0.95, flatShading: true })
    : M.greenCrown;
  const crown = mesh(crownGeo(rng, 8, 1.85, 0.8, 0.52), mat, g, 0, h + 1.05, 0);
  crown.castShadow = true;
  g.scale.setScalar(s);
  return g;
}

export function makeCypress(M: Materials, rng: () => number, s = 1) {
  const g = new THREE.Group();
  cyl(0.14, 0.2, 0.7, 6, M.trunkDark, g, 0, 0.3, 0);
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const bodyGeo = new THREE.CylinderGeometry(0.16, 0.62, 3.6, 8, 5);
  const pos = bodyGeo.attributes.position;
  for (let v = 0; v < pos.count; v++) {
    const y = pos.getY(v);
    const bulge = 1 + Math.sin((y + 1.8) / 3.6 * Math.PI) * 0.18 + (rng() - 0.5) * 0.12;
    pos.setX(v, pos.getX(v) * bulge);
    pos.setZ(v, pos.getZ(v) * bulge);
  }
  parts.push({ g: bodyGeo, m: mat4(0, 2.4, 0) });
  parts.push({ g: new THREE.SphereGeometry(0.3, 8, 6), m: mat4(0, 4.25, 0, 0, 0, 0, 0.7, 1.5, 0.7) });
  const crown = mesh(mergeParts(parts), M.cypress, g, 0, 0, 0);
  crown.castShadow = true;
  g.scale.setScalar(s);
  return g;
}

export function makeUmbrellaPine(M: Materials, rng: () => number, s = 1) {
  const g = new THREE.Group();
  const h = 3.6;
  const trunk = cyl(0.14, 0.3, h, 7, M.trunk, g, 0.3, h / 2, 0);
  trunk.rotation.z = -0.09;
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2;
    parts.push({
      g: new THREE.IcosahedronGeometry(1.5 + rng() * 0.5, 1),
      m: mat4(Math.cos(a) * 1.1, h + 0.55 + rng() * 0.3, Math.sin(a) * 1.1, rng() * 3, rng() * 3, 0, 1.25, 0.34, 1.25),
    });
  }
  parts.push({ g: new THREE.IcosahedronGeometry(1.7, 1), m: mat4(0, h + 0.85, 0, 0.4, 0.8, 0, 1.3, 0.36, 1.3) });
  const crown = mesh(mergeParts(parts), M.pineCrown, g, 0, 0, 0);
  crown.castShadow = true;
  g.scale.setScalar(s);
  return g;
}

// ---------------------------------------------------------------- props
export function makeLamp(M: Materials, ctx: SceneCtx, h = 3.1, armDir = 1) {
  const g = new THREE.Group();
  cyl(0.32, 0.42, 0.5, 8, M.stoneWall, g, 0, 0.25, 0);
  cyl(0.09, 0.13, h, 7, M.woodDark, g, 0, h / 2 + 0.3, 0);
  const arm = box(0.95, 0.11, 0.11, M.woodDark, g, armDir * 0.42, h + 0.32, 0);
  arm.castShadow = false;
  // lantern hanging at arm end
  const lx = armDir * 0.82, ly = h - 0.28;
  cyl(0.03, 0.03, 0.3, 5, M.black, g, lx, h + 0.16, 0).castShadow = false;
  const cap = mesh(new THREE.ConeGeometry(0.34, 0.24, 4), M.black, g, lx, ly + 0.28, 0);
  cap.rotation.y = Math.PI / 4; cap.castShadow = false;
  const bulb = box(0.34, 0.44, 0.34, M.lampBulb, g, lx, ly, 0);
  bulb.castShadow = false;
  // cage edges
  for (const [cx, cz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]] as const) {
    box(0.05, 0.48, 0.05, M.black, g, lx + cx, ly, cz).castShadow = false;
  }
  box(0.44, 0.06, 0.44, M.black, g, lx, ly - 0.26, 0).castShadow = false;
  const glow = new THREE.Sprite(lampGlowMat);
  glow.scale.set(2.6, 2.6, 1);
  glow.position.set(lx, ly, 0);
  glow.layers.set(1);
  g.add(glow);
  const light = new THREE.PointLight(new THREE.Color('#ffb45e'), 0, 16, 1.9);
  light.position.set(lx, ly, 0);
  g.add(light);
  ctx.pointLights.push(light);
  return g;
}

export function makeLantern(M: Materials, ctx: SceneCtx, s = 1) {
  const g = new THREE.Group();
  const cap = mesh(new THREE.ConeGeometry(0.3, 0.22, 4), M.black, g, 0, 0.3, 0);
  cap.rotation.y = Math.PI / 4; cap.castShadow = false;
  const bulb = box(0.32, 0.42, 0.32, M.lampBulb, g, 0, 0, 0);
  bulb.castShadow = false;
  for (const [cx, cz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) {
    box(0.045, 0.46, 0.045, M.black, g, cx, 0, cz).castShadow = false;
  }
  box(0.42, 0.06, 0.42, M.black, g, 0, -0.24, 0).castShadow = false;
  const glow = new THREE.Sprite(lampGlowMat);
  glow.scale.set(3.2, 3.2, 1); glow.layers.set(1);
  g.add(glow);
  const light = new THREE.PointLight(new THREE.Color('#ffb45e'), 0, 15, 1.9);
  g.add(light);
  ctx.pointLights.push(light);
  g.scale.setScalar(s);
  return g;
}

export function makeBarrel(M: Materials) {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(new THREE.Vector2(0.36 + Math.sin(t * Math.PI) * 0.09, t * 0.95));
  }
  mesh(new THREE.LatheGeometry(pts, 12), M.woodBrown, g, 0, 0, 0);
  for (const y of [0.18, 0.78]) {
    const band = mesh(new THREE.TorusGeometry(0.435, 0.028, 5, 16), M.black, g, 0, y, 0);
    band.rotation.x = Math.PI / 2; band.castShadow = false;
  }
  return g;
}

export function makeCrate(M: Materials, s = 0.85) {
  const g = new THREE.Group();
  box(s, s * 0.72, s, M.dockWood, g, 0, s * 0.36, 0);
  box(s + 0.06, 0.1, s + 0.06, M.woodDark, g, 0, s * 0.72, 0).castShadow = false;
  box(s + 0.06, 0.1, s + 0.06, M.woodDark, g, 0, 0.06, 0).castShadow = false;
  return g;
}

export function makeBasketOranges(M: Materials, rng: () => number) {
  const g = new THREE.Group();
  const basketMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c9995a'), roughness: 1, flatShading: true });
  const b = mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.42, 10, 1, true), basketMat, g, 0, 0.21, 0);
  b.material = basketMat; (basketMat as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cyl(0.3, 0.3, 0.05, 10, basketMat, g, 0, 0.03, 0);
  const orangeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#f08a1e'), roughness: 0.65 });
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2, rr = rng() * 0.24;
    parts.push({ g: new THREE.SphereGeometry(0.115, 8, 6), m: mat4(Math.cos(a) * rr, 0.42 + rng() * 0.1, Math.sin(a) * rr) });
  }
  const top = new THREE.SphereGeometry(0.12, 8, 6);
  parts.push({ g: top, m: mat4(0, 0.56, 0) });
  mesh(mergeParts(parts), orangeMat, g, 0, 0, 0).castShadow = false;
  return g;
}

export function makeClayPot(M: Materials, s = 1) {
  const g = new THREE.Group();
  const terra = new THREE.MeshStandardMaterial({ color: new THREE.Color('#b5502e'), roughness: 0.8, flatShading: true });
  const pts = [new THREE.Vector2(0.02, 0), new THREE.Vector2(0.3, 0.05), new THREE.Vector2(0.44, 0.35), new THREE.Vector2(0.38, 0.62), new THREE.Vector2(0.24, 0.72), new THREE.Vector2(0.3, 0.82)];
  mesh(new THREE.LatheGeometry(pts, 12), terra, g, 0, 0, 0);
  const rim = mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 14), terra, g, 0, 0.82, 0);
  rim.rotation.x = Math.PI / 2;
  g.scale.setScalar(s);
  return g;
}

export function makeHandcart(M: Materials) {
  const g = new THREE.Group();
  box(2.3, 0.16, 1.25, M.woodBrown, g, 0, 0.95, 0);
  box(2.3, 0.5, 0.1, M.woodBrown, g, 0, 1.25, 0.6);
  box(2.3, 0.5, 0.1, M.woodBrown, g, 0, 1.25, -0.6);
  box(0.1, 0.5, 1.25, M.woodBrown, g, -1.1, 1.25, 0);
  // wheels with spokes
  function wheel(x: number, z: number) {
    const wg = new THREE.Group(); wg.position.set(x, 0.68, z);
    const rim = mesh(new THREE.TorusGeometry(0.66, 0.07, 6, 18), M.woodDark, wg, 0, 0, 0);
    rim.castShadow = true;
    const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
    for (let i = 0; i < 6; i++) {
      parts.push({ g: new THREE.CylinderGeometry(0.035, 0.035, 1.24, 5), m: mat4(0, 0, 0, 0, 0, (i * Math.PI) / 6) });
    }
    const spokes = mesh(mergeParts(parts), M.woodBrown, wg, 0, 0, 0);
    spokes.castShadow = false;
    cyl(0.13, 0.13, 0.2, 8, M.woodDark, wg, 0, 0, 0).rotation.x = Math.PI / 2;
    g.add(wg);
    return wg;
  }
  wheel(0.55, 0.72); wheel(0.55, -0.72);
  // shafts + legs
  for (const s of [1, -1]) {
    const shaft = cyl(0.05, 0.05, 1.9, 6, M.woodDark, g, 1.85, 0.62, s * 0.42);
    shaft.rotation.z = Math.PI / 2.35;
    const leg = cyl(0.05, 0.05, 0.95, 6, M.woodDark, g, -0.95, 0.48, s * 0.42);
    leg.rotation.z = 0.15;
  }
  // load: sacks + barrel
  const sackMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#cbb489'), roughness: 1, flatShading: true });
  for (const [x, z] of [[-0.4, 0.25], [0.3, -0.2], [0.15, 0.3]] as const) {
    const sack = sph(0.42, sackMat, g, x, 1.3, z);
    sack.scale.set(1, 0.72, 1);
  }
  return g;
}

export function makeBench(M: Materials) {
  const g = new THREE.Group();
  box(2.0, 0.12, 0.5, M.woodBrown, g, 0, 0.55, 0);
  box(2.0, 0.42, 0.09, M.woodBrown, g, 0, 0.95, -0.26);
  for (const x of [-0.85, 0.85]) box(0.12, 0.55, 0.45, M.woodDark, g, x, 0.27, 0);
  return g;
}

export function makeFence(M: Materials, parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, groundY: (x: number, z: number) => number) {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const yaw = Math.atan2(dir.x, dir.z);
  const g = new THREE.Group();
  g.position.copy(from); g.rotation.y = yaw;
  const n = Math.max(2, Math.round(len / 2.2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = from.x + dir.x * t, pz = from.z + dir.z * t;
    const gy = groundY(px, pz);
    const post = box(0.16, 1.15, 0.16, M.woodDark, g, 0, 0, t * len);
    post.position.y = gy - from.y + 0.55;
    post.rotation.y = 0.2;
  }
  for (const ry of [0.95, 0.55]) {
    const rail = box(0.09, 0.13, len, M.woodBrown, g, 0, ry, len / 2);
    rail.castShadow = false;
    // approximate slope by tilting whole fence group segments is complex; rails follow endpoints average
    rail.position.y += (groundY(to.x, to.z) - groundY(from.x, from.z)) / 2;
    rail.rotation.x = Math.atan2(groundY(to.x, to.z) - groundY(from.x, from.z), len);
  }
  parent.add(g);
  return g;
}

export function makeRockCluster(M: Materials, rng: () => number, s = 1, pale = false) {
  const g = new THREE.Group();
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const n = 3 + ((rng() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const r = (0.5 + rng() * 0.9) * s;
    parts.push({
      g: new THREE.IcosahedronGeometry(r, 0),
      m: mat4((rng() - 0.5) * 1.8 * s, r * 0.45, (rng() - 0.5) * 1.4 * s, rng() * 3, rng() * 3, rng() * 3, 1.2, 0.72, 1),
    });
  }
  const m = mesh(mergeParts(parts), pale ? M.rockPale : M.rock, g, 0, 0, 0);
  m.castShadow = true;
  return g;
}

// ---------------------------------------------------------------- boat / dock
export function makeBoat(M: Materials) {
  const g = new THREE.Group();
  const L = 5.4, W = 1.9;
  const rings = 9, across = 7;
  const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings; // 0 stern, 1 bow
    const z = (t - 0.5) * L;
    const taper = t > 0.72 ? Math.max(0.06, 1 - (t - 0.72) / 0.28 * 0.94) : 1 - Math.max(0, 0.12 - t) * 0.4;
    const halfW = (W / 2) * Math.pow(taper, 0.7);
    const sheer = 0.82 + Math.pow(Math.abs(t - 0.42) * 2, 2.4) * 0.34 + (t > 0.8 ? (t - 0.8) * 1.1 : 0);
    const keelLift = Math.pow(Math.max(0, t - 0.55) / 0.45, 2) * 0.5 + Math.pow(Math.max(0, 0.1 - t) / 0.1, 2) * 0.18;
    for (let j = 0; j <= across; j++) {
      const u = j / across * 2 - 1;
      const x = u * halfW;
      const y = sheer - (sheer - keelLift) * (1 - Math.pow(Math.abs(u), 1.6));
      verts.push(x, y, z);
      uvs.push(j / across * 2, t * 3);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + across + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const hullGeom = new THREE.BufferGeometry();
  hullGeom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  hullGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeom.setIndex(idx);
  hullGeom.computeVertexNormals();
  const hull = mesh(hullGeom, M.boatTeal, g, 0, 0, 0);
  (hull.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  // interior floor + benches
  box(1.1, 0.1, 3.6, M.woodBrown, g, 0, 0.28, -0.4);
  box(1.5, 0.09, 0.42, M.woodDark, g, 0, 0.62, -1.5);
  box(1.5, 0.09, 0.42, M.woodDark, g, 0, 0.62, 0.7);
  // gunwale trim tube along sheer
  const sheerPts: THREE.Vector3[] = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const z = (t - 0.5) * L;
      const taper = t > 0.72 ? Math.max(0.06, 1 - (t - 0.72) / 0.28 * 0.94) : 1 - Math.max(0, 0.12 - t) * 0.4;
      const halfW = (W / 2) * Math.pow(taper, 0.7);
      const sheer = 0.82 + Math.pow(Math.abs(t - 0.42) * 2, 2.4) * 0.34 + (t > 0.8 ? (t - 0.8) * 1.1 : 0);
      sheerPts.push(V3(side * halfW, sheer + 0.02, z));
    }
    if (side === 1) sheerPts.push(V3(0, 1.25, L / 2 + 0.05));
  }
  const trimCurve = new THREE.CatmullRomCurve3(sheerPts, true);
  mesh(new THREE.TubeGeometry(trimCurve, 40, 0.055, 5), M.woodBrown, g, 0, 0, 0).castShadow = false;
  // mast + sail + rigging
  cyl(0.06, 0.09, 3.6, 7, M.woodDark, g, 0, 2.2, 0.55);
  const boom = cyl(0.045, 0.045, 2.1, 6, M.woodDark, g, 0, 1.05, 1.55);
  boom.rotation.x = Math.PI / 2;
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0); sailShape.lineTo(0, 2.75); sailShape.lineTo(2.0, 0.12); sailShape.closePath();
  const sailGeom = new THREE.ShapeGeometry(sailShape);
  const sailMesh = mesh(sailGeom, M.sail, g, 0, 1.1, 0.62);
  sailMesh.rotation.y = Math.PI / 2;
  sailMesh.rotation.z = 0; // triangle in XY -> rotate so plane lies along Z
  sailMesh.rotation.set(0, Math.PI / 2, 0);
  sailMesh.position.set(0.02, 1.05, 0.6);
  // rigging lines
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#4a3826') });
  const linePts = [
    V3(0, 3.9, 0.55), V3(0, 1.15, L / 2 - 0.15),
    V3(0, 3.9, 0.55), V3(0, 1.0, -L / 2 + 0.2),
    V3(0, 3.85, 0.55), V3(0, 1.02, 2.45),
  ];
  const lineGeom = new THREE.BufferGeometry().setFromPoints(linePts);
  const lines = new THREE.LineSegments(lineGeom, lineMat);
  g.add(lines);
  // gentle rocking (registered by caller positioning)
  const baseY = 0;
  updaters.push((t) => {
    g.position.y = baseY + Math.sin(t * 0.9 + 1.3) * 0.07;
    g.rotation.z = Math.sin(t * 0.75) * 0.028;
    g.rotation.x = Math.sin(t * 0.62 + 0.8) * 0.02;
  });
  return g;
}

export function makeDock(M: Materials, ctx: SceneCtx, len = 9) {
  const g = new THREE.Group(); // extends along +Z from origin
  const deckY = 1.05;
  box(3.6, 0.24, len, M.dockWood, g, 0, deckY, len / 2);
  // edge beams
  box(0.18, 0.3, len, M.woodDark, g, -1.8, deckY - 0.05, len / 2);
  box(0.18, 0.3, len, M.woodDark, g, 1.8, deckY - 0.05, len / 2);
  for (let z = 0.6; z < len; z += 2.6) {
    for (const s of [1, -1]) {
      cyl(0.14, 0.16, 2.6, 7, M.woodDark, g, s * 1.62, deckY - 1.15, z);
    }
  }
  // bollards
  for (let z = 1; z < len; z += 2.2) {
    for (const s of [1, -1]) {
      cyl(0.11, 0.13, 0.55, 7, M.woodDark, g, s * 1.68, deckY + 0.35, z);
      cyl(0.14, 0.14, 0.09, 7, M.goldTrim, g, s * 1.68, deckY + 0.64, z).castShadow = false;
    }
  }
  // striped awning near shore end (z small)
  const awn = new THREE.Group(); awn.position.set(0, deckY, 1.6); g.add(awn);
  for (const [px, pz] of [[-1.55, -1.1], [1.55, -1.1], [-1.55, 2.3], [1.55, 2.3]] as const) {
    cyl(0.1, 0.12, 2.7, 7, M.woodDark, awn, px, 1.35, pz);
  }
  const aTop = box(3.9, 0.09, 3.9, M.awning, awn, 0, 2.85, 0.6);
  aTop.rotation.x = 0.14;
  box(3.9, 0.13, 0.13, M.woodDark, awn, 0, 2.62, 2.45).castShadow = false;
  // lamp at far end corner
  const lamp = makeLamp(M, ctx, 2.7, -1);
  lamp.position.set(-1.45, deckY + 0.12, len - 0.7);
  g.add(lamp);
  // props: barrel + crates on deck
  const b = makeBarrel(M); b.position.set(1.1, deckY + 0.12, 2.2); awn.parent!.add(b); b.position.z = 3.4; b.position.x = -1.15;
  const c = makeCrate(M); c.position.set(0.2, deckY + 0.12, 4.6); g.add(c);
  const c2 = makeCrate(M, 0.65); c2.position.set(0.25, deckY + 0.7, 4.55); c2.rotation.y = 0.4; g.add(c2);
  return g;
}

// ---------------------------------------------------------------- bridge / steps
export function makeStoneBridge(M: Materials, T: TextureSet, len = 13, width = 3.4, h = 2.6) {
  const g = new THREE.Group(); // spans X, width along Z, arch opening faces +/-Z
  const archR = Math.min(len * 0.27, h - 1.0);
  const shape = new THREE.Shape();
  shape.moveTo(-len / 2, 0);
  shape.lineTo(-len / 2, h);
  shape.lineTo(len / 2, h);
  shape.lineTo(len / 2, 0);
  shape.lineTo(archR, 0);
  shape.absarc(0, 0, archR, 0, Math.PI, false);
  shape.lineTo(-len / 2, 0);
  const geom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geom.translate(0, 0, -width / 2);
  const bridgeTex = T.stoneWall.clone();
  bridgeTex.repeat.set(0.45, 0.45); bridgeTex.needsUpdate = true;
  const bridgeMat = new THREE.MeshStandardMaterial({ map: bridgeTex, bumpMap: bridgeTex, bumpScale: 0.5, roughness: 0.95 });
  mesh(geom, bridgeMat, g, 0, 0, 0);
  // arched deck slabs + parapets following a gentle arc
  const segs = 11;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const x = (t - 0.5) * len;
    const y = h + Math.sin(t * Math.PI) * 0.85;
    const slope = Math.cos(t * Math.PI) * 0.85 * (Math.PI / len) * 2.2;
    const slab = box(len / segs + 0.12, 0.22, width - 0.5, bridgeMat, g, x, y + 0.1, 0);
    slab.rotation.z = -slope * 0.55;
    for (const s of [1, -1]) {
      // parapet stones + cap
      const par = box(len / segs + 0.1, 0.55, 0.32, bridgeMat, g, x, y + 0.48, s * (width / 2 - 0.22));
      par.rotation.z = -slope * 0.55;
      const cap = box(len / segs + 0.16, 0.14, 0.44, bridgeMat, g, x, y + 0.82, s * (width / 2 - 0.22));
      cap.rotation.z = -slope * 0.55; cap.castShadow = false;
    }
  }
  // end abutments (extend below the arch springing into the banks)
  box(1.9, h + 2.4, width + 0.5, bridgeMat, g, -len / 2 - 0.4, h / 2 - 1.1, 0);
  box(1.9, h + 2.4, width + 0.5, bridgeMat, g, len / 2 + 0.4, h / 2 - 1.1, 0);
  return g;
}

export function walkBridgeY(x: number, len = 13, h = 2.6, baseY = 0): number {
  const t = THREE.MathUtils.clamp(x / len + 0.5, 0, 1);
  return baseY + h + Math.sin(t * Math.PI) * 0.85 + 0.25;
}

export function makeStaircase(M: Materials, from: THREE.Vector3, to: THREE.Vector3, width = 2.4, steps?: number) {
  const g = new THREE.Group();
  const dir = to.clone().sub(from);
  const horiz = Math.hypot(dir.x, dir.z);
  const n = steps ?? Math.max(4, Math.round(horiz / 0.85));
  const yaw = Math.atan2(dir.x, dir.z);
  g.position.copy(from); g.rotation.y = yaw;
  // solid sloped ramp under the treads so the flight sits in the hill
  const rampLen = Math.hypot(horiz, dir.y) + 0.6;
  const ramp = box(width - 0.15, 0.7, rampLen, M.stoneWall, g, 0, dir.y / 2 - 0.5, horiz / 2);
  ramp.rotation.x = -Math.atan2(dir.y, horiz);
  ramp.castShadow = false;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const y = dir.y * t;
    const treadDepth = horiz / n + 0.08;
    const step = box(width, 0.3, treadDepth, M.stoneWall, g, 0, y - 0.1, t * horiz);
    step.castShadow = true;
    // side cheek stones every few steps
    if (i % 3 === 0) {
      for (const s of [1, -1]) box(0.3, 0.6, treadDepth * 1.4, M.stoneWall, g, s * (width / 2 + 0.12), y + 0.1, t * horiz).castShadow = false;
    }
  }
  return g;
}

// ---------------------------------------------------------------- fabric / dye
export function makeFabricLine(M: Materials, length = 11, rows = 1, seed = 5) {
  const g = new THREE.Group(); // along X, fabrics hang facing +Z
  const rng = mulberry32(seed);
  const mats = [M.fabricYellow, M.fabricRed, M.fabricBlue];
  const pivots: THREE.Group[] = [];
  for (let rI = 0; rI < rows; rI++) {
    const y = 3.1 - rI * 1.45;
    const z = rI * 0.12;
    // posts
    for (let i = 0; i <= 3; i++) {
      const x = -length / 2 + (i / 3) * length;
      cyl(0.11, 0.14, y + 0.5, 7, M.woodDark, g, x, (y + 0.5) / 2, z);
    }
    // sagging rope
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = -length / 2 + t * length;
      const sag = Math.sin(t * Math.PI * 3) * -0.16 - 0.05;
      pts.push(V3(x, y + 0.32 + sag, z));
    }
    const rope = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.035, 5), M.woodDark, g, 0, 0, 0);
    rope.castShadow = false;
    const count = 7;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const x = -length / 2 + t * length;
      const sag = Math.sin(t * Math.PI * 3) * -0.16 - 0.05;
      const pivot = new THREE.Group();
      pivot.position.set(x, y + 0.3 + sag, z + 0.06);
      g.add(pivot);
      const fw = length / count - 0.55;
      const clothGeom = new THREE.PlaneGeometry(fw, 1.55, 6, 4);
      clothGeom.translate(0, -0.78, 0);
      const posA = clothGeom.attributes.position;
      for (let v = 0; v < posA.count; v++) {
        const yy = posA.getY(v);
        posA.setZ(v, Math.sin((posA.getX(v) / fw + 0.5) * Math.PI) * 0.07 * (-yy / 1.55));
      }
      clothGeom.computeVertexNormals();
      const cloth = mesh(clothGeom, mats[(i + rI * 2) % 3], pivot, 0, 0, 0);
      cloth.castShadow = true;
      pivots.push(pivot);
    }
  }
  // roof shelf over the line (like the dye shelter in refs)
  const shelf = box(length + 0.8, 0.5, 0.16, M.woodBrown, g, 0, 3.72, -0.55);
  shelf.rotation.x = 0.5;
  pivots.forEach((p, i) => {
    const phase = rng() * 6;
    const baseRx = p.rotation.x;
    updaters.push((t) => {
      p.rotation.x = baseRx + Math.sin(t * 1.6 + phase + i * 0.7) * 0.09 + Math.sin(t * 2.7 + phase * 2) * 0.03;
      p.rotation.z = Math.sin(t * 1.1 + phase) * 0.03;
    });
  });
  return g;
}

export function makeDyeVat(M: Materials, dyeColor: string) {
  const g = new THREE.Group();
  const pts = [new THREE.Vector2(0.72, 0), new THREE.Vector2(0.92, 0.25), new THREE.Vector2(0.98, 0.7), new THREE.Vector2(0.95, 1.05)];
  mesh(new THREE.LatheGeometry(pts, 14), M.woodDark, g, 0, 0, 0);
  for (const y of [0.22, 0.82]) {
    const band = mesh(new THREE.TorusGeometry(y < 0.5 ? 0.9 : 0.97, 0.035, 5, 18), M.black, g, 0, y, 0);
    band.rotation.x = Math.PI / 2; band.castShadow = false;
  }
  const dyeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(dyeColor), roughness: 0.18, metalness: 0.05 });
  const surf = mesh(new THREE.CircleGeometry(0.9, 18), dyeMat, g, 0, 0.97, 0);
  surf.rotation.x = -Math.PI / 2; surf.castShadow = false;
  // paddle
  const paddle = cyl(0.045, 0.045, 1.7, 6, M.woodBrown, g, 0.42, 1.2, 0.15);
  paddle.rotation.z = -0.5; paddle.rotation.x = 0.2;
  // dyed cloth dripping over the rim
  const drip = box(0.4, 0.55, 0.04, dyeColor === '#e9a812' ? M.fabricYellow : dyeColor === '#b3123f' ? M.fabricRed : M.fabricBlue, g, -0.55, 0.78, 0.72);
  drip.rotation.x = 0.25; drip.castShadow = false;
  return g;
}

export function makeDyePavilion(M: Materials, ctx: SceneCtx) {
  const g = new THREE.Group();
  for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]] as const) {
    cyl(0.14, 0.18, 3.4, 8, M.woodDark, g, x, 1.7, z);
  }
  const roof = mesh(new THREE.ConeGeometry(4.3, 1.9, 4), M.thatch, g, 0, 4.35, 0);
  roof.rotation.y = Math.PI / 4;
  sph(0.18, M.goldTrim, g, 0, 5.45, 0).castShadow = false;
  // vats: yellow, red, blue
  const vy = makeDyeVat(M, '#e9a812'); vy.position.set(-1.5, 0, 1.1); g.add(vy);
  const vr = makeDyeVat(M, '#b3123f'); vr.position.set(1.5, 0, 1.0); g.add(vr);
  const vb = makeDyeVat(M, '#1b3fae'); vb.position.set(0.2, 0, -1.4); g.add(vb);
  // hanging lantern
  const lant = makeLantern(M, ctx, 1.15);
  lant.position.set(0, 2.75, 0);
  g.add(lant);
  cyl(0.025, 0.025, 0.8, 5, M.black, g, 0, 3.2, 0).castShadow = false;
  // bench + pot
  const bench = makeBench(M); bench.position.set(-2.2, 0, -1.2); bench.rotation.y = 1.2; g.add(bench);
  return g;
}

function helixRibbon(phase: number, radius: number, height: number, turns: number, width: number) {
  const segs = 160;
  const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = phase + t * turns * Math.PI * 2;
    const r = radius * (1 - t * 0.22);
    const y = t * height;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    // width direction: mostly vertical with outward tilt following helix pitch
    verts.push(cx, y - width / 2, cz, cx * 1.06, y + width / 2, cz * 1.06);
    uvs.push(t * 9, 0, t * 9, 1);
    if (i < segs) {
      const b = i * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return geom;
}

export function makeSpiralTower(M: Materials, ctx: SceneCtx) {
  const g = new THREE.Group();
  cyl(2.4, 2.8, 1.1, 12, M.stoneWall, g, 0, 0.55, 0);
  // inner framed tower: slim pole + posts + rings (open, so lanterns glow through)
  const towerH = 9.4;
  cyl(0.34, 0.5, towerH, 8, M.woodDark, g, 0, 1 + towerH / 2, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    cyl(0.09, 0.11, towerH, 6, M.woodDark, g, Math.cos(a) * 1.05, 1 + towerH / 2, Math.sin(a) * 1.05);
  }
  for (let i = 0; i < 6; i++) {
    const y = 2.2 + i * 1.55;
    const ring = mesh(new THREE.TorusGeometry(1.18 - i * 0.03, 0.07, 5, 16), M.woodDark, g, 0, y, 0);
    ring.rotation.x = Math.PI / 2; ring.castShadow = false;
  }
  // three interleaved fabric helix ribbons (wide radius, open gaps between bands)
  const mats = [M.fabricBlue, M.fabricYellow, M.fabricRed];
  const phases = [0.6, 0.6 + (Math.PI * 2) / 3, 0.6 + (Math.PI * 4) / 3];
  for (let i = 0; i < 3; i++) {
    const rib = mesh(helixRibbon(phases[i], 2.55, towerH - 0.3, 1.7, 1.05), mats[i], g, 0, 1.25, 0);
    rib.castShadow = true;
  }
  // top cap + finial
  const topRing = mesh(new THREE.TorusGeometry(1.7, 0.09, 6, 18), M.woodDark, g, 0, 1.3 + towerH - 0.2, 0);
  topRing.rotation.x = Math.PI / 2;
  const cap = mesh(new THREE.ConeGeometry(1.9, 1.1, 10), M.woodDark, g, 0, 1.3 + towerH + 0.45, 0);
  cap.castShadow = true;
  sph(0.2, M.goldTrim, g, 0, 1.3 + towerH + 1.1, 0).castShadow = false;
  // warm lantern inside (glows at night in refs)
  const lant = makeLantern(M, ctx, 2.0);
  lant.position.set(0, 5.6, 0);
  g.add(lant);
  const lant2 = makeLantern(M, ctx, 1.6);
  lant2.position.set(0, 2.7, 0);
  g.add(lant2);
  const lant3 = makeLantern(M, ctx, 1.5);
  lant3.position.set(0, 8.4, 0);
  g.add(lant3);
  return g;
}

export function makeDryingRack(M: Materials, clothMat: THREE.Material) {
  const g = new THREE.Group(); // cloth slopes facing +Z, hinged low front
  for (const s of [1, -1]) {
    const post = box(0.12, 2.5, 0.12, M.woodDark, g, s * 1.15, 1.25, -0.6);
    post.rotation.x = 0.25;
    const foot = box(0.12, 0.12, 1.9, M.woodDark, g, s * 1.15, 0.1, 0.1);
    foot.castShadow = false;
  }
  box(2.5, 0.1, 0.1, M.woodDark, g, 0, 2.42, -0.92).castShadow = false;
  box(2.5, 0.1, 0.1, M.woodDark, g, 0, 0.55, 0.75).castShadow = false;
  const clothGeom = new THREE.PlaneGeometry(2.3, 3.1, 6, 6);
  const cloth = new THREE.Mesh(clothGeom, clothMat);
  cloth.position.set(0, 1.35, -0.08);
  cloth.rotation.x = -0.42;
  cloth.castShadow = true; cloth.receiveShadow = true;
  g.add(cloth);
  updaters.push((t) => {
    cloth.rotation.x = -0.42 + Math.sin(t * 1.4 + cloth.position.x * 3) * 0.02;
  });
  return g;
}

// ---------------------------------------------------------------- creatures
export function makeSheep(M: Materials, rng: () => number, s = 1) {
  const g = new THREE.Group();
  const woolMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#f2ede2'), roughness: 1, flatShading: true });
  const bodyGeom = new THREE.IcosahedronGeometry(0.58, 2);
  const pos = bodyGeom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const j = 1 + (Math.sin(x * 12.3 + y * 7.1 + z * 9.7) * 0.5 + rng() * 0.5 - 0.25) * 0.16;
    pos.setXYZ(i, x * 1.3 * j, y * 0.92 * j, z * j);
  }
  bodyGeom.computeVertexNormals();
  mesh(bodyGeom, woolMat, g, 0, 0.78, 0);
  const darkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#4a4540'), roughness: 0.9, flatShading: true });
  for (const [x, z] of [[-0.42, -0.26], [0.42, -0.26], [-0.42, 0.26], [0.42, 0.26]] as const) {
    cyl(0.055, 0.065, 0.55, 6, darkMat, g, x, 0.3, z);
  }
  // head pivot at neck front (+X local forward)
  const headPivot = new THREE.Group();
  headPivot.position.set(0.72, 1.0, 0);
  g.add(headPivot);
  const head = sph(0.21, darkMat, headPivot, 0.22, -0.05, 0);
  head.scale.set(1.25, 0.95, 0.85);
  const snout = sph(0.12, darkMat, headPivot, 0.42, -0.12, 0);
  snout.scale.set(1.2, 0.8, 0.8);
  for (const s of [1, -1]) {
    const ear = mesh(new THREE.ConeGeometry(0.09, 0.22, 5), darkMat, headPivot, 0.08, 0.06, s * 0.22);
    ear.rotation.x = s * 1.9;
  }
  const tail = sph(0.16, woolMat, g, -0.78, 0.95, 0);
  tail.scale.set(1, 0.8, 0.8);
  const phase = rng() * 10;
  updaters.push((t) => {
    const graze = Math.sin(t * 0.35 + phase) > 0.15 ? 1 : 0;
    const target = graze * (0.85 + Math.sin(t * 1.7 + phase) * 0.06);
    headPivot.rotation.z = THREE.MathUtils.lerp(headPivot.rotation.z, -target, 0.06);
    tail.rotation.y = Math.sin(t * 5 + phase) * 0.3;
  });
  g.scale.setScalar(s);
  return g;
}


export interface Goose {
  group: THREE.Group;
  neckPivot: THREE.Group;
  legL: THREE.Object3D; legR: THREE.Object3D;
  phase: number;
}

export function makeGoose(M: Materials) {
  const g = new THREE.Group();
  const white = M.white;
  const orange = new THREE.MeshStandardMaterial({ color: new THREE.Color('#f28c28'), roughness: 0.7 });
  const body = sph(0.34, white, g, 0, 0.42, 0);
  body.scale.set(1, 0.82, 1.35);
  const tail = mesh(new THREE.ConeGeometry(0.2, 0.42, 7), white, g, 0, 0.62, -0.48);
  tail.rotation.x = -2.25; tail.scale.set(1, 1, 0.55);
  for (const s of [1, -1]) {
    const wing = sph(0.24, white, g, s * 0.3, 0.5, -0.05);
    wing.scale.set(0.35, 0.55, 1.25);
  }
  // neck pivot at front (+Z forward after yaw by caller: build facing +Z)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.52, 0.36);
  g.add(neckPivot);
  const neckCurve = new THREE.CatmullRomCurve3([
    V3(0, 0, 0), V3(0, 0.22, 0.1), V3(0, 0.42, 0.12), V3(0, 0.55, 0.2),
  ]);
  mesh(new THREE.TubeGeometry(neckCurve, 10, 0.085, 7), white, neckPivot, 0, 0, 0).castShadow = false;
  const head = sph(0.14, white, neckPivot, 0, 0.6, 0.24);
  head.scale.set(0.9, 0.95, 1.2);
  const beak = mesh(new THREE.ConeGeometry(0.07, 0.24, 6), orange, neckPivot, 0, 0.57, 0.44);
  beak.rotation.x = Math.PI / 2; beak.scale.set(1, 1, 0.6); beak.castShadow = false;
  for (const s of [1, -1]) {
    const eye = sph(0.025, M.black, neckPivot, s * 0.09, 0.64, 0.32);
    eye.castShadow = false;
  }
  // legs with pivots
  function leg(x: number) {
    const p = new THREE.Group(); p.position.set(x, 0.28, 0.05); g.add(p);
    cyl(0.028, 0.028, 0.28, 5, orange, p, 0, -0.14, 0).castShadow = false;
    const foot = mesh(new THREE.ConeGeometry(0.09, 0.16, 6), orange, p, 0, -0.27, 0.05);
    foot.rotation.x = Math.PI / 2; foot.scale.set(1, 1, 0.35); foot.castShadow = false;
    return p;
  }
  const legL = leg(-0.12), legR = leg(0.12);
  const goose: Goose = { group: g, neckPivot, legL, legR, phase: Math.random() * 10 };
  return goose;
}

export interface Traveler {
  group: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  scarfTail: THREE.Group;
  body: THREE.Group;
}

export function makeTraveler(M: Materials, T: TextureSet) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const strawMat = new THREE.MeshStandardMaterial({ map: T.thatch, color: new THREE.Color('#e8cf8e'), roughness: 1 });
  const redMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c1273f'), roughness: 0.85, flatShading: true });
  const tealMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#2e7d78'), roughness: 0.9, flatShading: true });
  const creamMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#f3ead6'), roughness: 0.9, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#33526e'), roughness: 0.95, flatShading: true });
  const bootMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#7a4a28'), roughness: 0.9, flatShading: true });
  const packMat = new THREE.MeshStandardMaterial({ map: T.woodBrown, color: new THREE.Color('#c97a4a'), roughness: 0.9, flatShading: true });

  // legs (pivot at hip y=0.98), forward = +Z
  function leg(x: number) {
    const p = new THREE.Group(); p.position.set(x, 0.98, 0); body.add(p);
    const l = cyl(0.105, 0.09, 0.82, 7, pantsMat, p, 0, -0.42, 0);
    l.castShadow = true;
    box(0.17, 0.13, 0.3, bootMat, p, 0, -0.9, 0.06);
    return p;
  }
  const legL = leg(-0.16), legR = leg(0.16);
  // torso
  const torso = cyl(0.3, 0.36, 0.62, 9, tealMat, body, 0, 1.28, 0);
  torso.scale.set(1, 1, 0.78);
  const belt = mesh(new THREE.TorusGeometry(0.35, 0.055, 6, 14), bootMat, body, 0, 1.02, 0);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.8, 1); belt.castShadow = false;
  // arms (pivot at shoulder)
  function arm(x: number) {
    const p = new THREE.Group(); p.position.set(x, 1.52, 0); body.add(p);
    const a = cyl(0.085, 0.075, 0.58, 7, creamMat, p, 0, -0.28, 0);
    a.castShadow = true;
    sph(0.085, M.skin, p, 0, -0.6, 0).castShadow = false;
    // red sleeve band near shoulder
    cyl(0.1, 0.1, 0.14, 7, redMat, p, 0, -0.12, 0).castShadow = false;
    return p;
  }
  const armL = arm(-0.4), armR = arm(0.4);
  armL.rotation.z = 0.14; armR.rotation.z = -0.14;
  // scarf: neck ring + animated tail at back
  const ring = mesh(new THREE.TorusGeometry(0.2, 0.085, 7, 14), redMat, body, 0, 1.6, 0);
  ring.rotation.x = Math.PI / 2.25; ring.castShadow = false;
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.08, 1.6, -0.18);
  body.add(scarfTail);
  const tailCloth = box(0.16, 0.52, 0.04, redMat, scarfTail, 0, -0.26, -0.03);
  tailCloth.castShadow = false;
  const tailCloth2 = box(0.14, 0.4, 0.04, redMat, scarfTail, -0.05, -0.5, -0.07);
  tailCloth2.rotation.x = 0.3; tailCloth2.castShadow = false;
  // head + straw hat
  const headG = new THREE.Group(); headG.position.set(0, 1.68, 0); body.add(headG);
  const head = sph(0.215, M.skin, headG, 0, 0.1, 0);
  head.scale.set(0.95, 1.05, 0.98);
  const nose = mesh(new THREE.ConeGeometry(0.045, 0.1, 6), M.skin, headG, 0, 0.06, 0.21);
  nose.rotation.x = Math.PI / 2; nose.castShadow = false;
  for (const s of [1, -1]) {
    const eye = sph(0.022, M.black, headG, s * 0.075, 0.13, 0.19);
    eye.castShadow = false;
    const cheek = sph(0.045, redMat, headG, s * 0.13, 0.02, 0.15);
    cheek.scale.set(1, 0.7, 0.5); cheek.castShadow = false;
  }
  const brim = cyl(0.36, 0.38, 0.045, 14, strawMat, headG, 0, 0.26, 0);
  brim.castShadow = true;
  const crown = sph(0.2, strawMat, headG, 0, 0.3, 0);
  crown.scale.set(1, 0.62, 1);
  const band = mesh(new THREE.TorusGeometry(0.205, 0.035, 6, 14), redMat, headG, 0, 0.24, 0);
  band.rotation.x = Math.PI / 2; band.castShadow = false;
  // big backpack (back = -Z)
  const pack = new THREE.Group(); pack.position.set(0, 1.28, -0.36); body.add(pack);
  const main = box(0.56, 0.72, 0.34, packMat, pack, 0, 0, 0);
  main.castShadow = true;
  box(0.58, 0.2, 0.36, bootMat, pack, 0, 0.34, 0);
  const roll = cyl(0.13, 0.13, 0.62, 9, redMat, pack, 0, 0.52, 0);
  roll.rotation.z = Math.PI / 2;
  const roll2 = cyl(0.1, 0.1, 0.5, 8, tealMat, pack, 0, 0.44, 0.22);
  roll2.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) {
    box(0.16, 0.24, 0.12, bootMat, pack, s * 0.36, -0.12, 0.02);
    const bottle = cyl(0.055, 0.065, 0.2, 7, M.roofTeal, pack, s * 0.38, 0.18, 0);
    bottle.castShadow = false;
  }
  // front straps
  for (const s of [1, -1]) {
    const strap = box(0.09, 0.5, 0.03, bootMat, body, s * 0.17, 1.32, 0.27);
    strap.castShadow = false;
  }
  const traveler: Traveler = { group: g, legL, legR, armL, armR, scarfTail, body };
  return traveler;
}

// ---------------------------------------------------------------- birds & clouds
export function makeBirdFlock(M: Materials) {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: new THREE.Color('#33383f'), roughness: 1, side: THREE.DoubleSide });
  const birds: { wingL: THREE.Group; wingR: THREE.Group; phase: number }[] = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const b = new THREE.Group();
    const row = Math.ceil(i / 2);
    const side = i === 0 ? 0 : (i % 2 === 0 ? 1 : -1);
    b.position.set(side * row * 2.3, (row % 2) * 0.3, -row * 1.9);
    const body = mesh(new THREE.ConeGeometry(0.16, 0.95, 6), dark, b, 0, 0, 0.1);
    body.rotation.x = Math.PI / 2; body.castShadow = false;
    function wing(s: number) {
      const pivot = new THREE.Group(); pivot.position.set(s * 0.08, 0.05, 0.05); b.add(pivot);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.22); shape.lineTo(s * 1.25, 0.05); shape.lineTo(0, -0.28); shape.closePath();
      const w = mesh(new THREE.ShapeGeometry(shape), dark, pivot, 0, 0, 0);
      w.rotation.x = -Math.PI / 2; w.castShadow = false;
      return pivot;
    }
    const wingL = wing(-1), wingR = wing(1);
    birds.push({ wingL, wingR, phase: i * 0.7 });
    g.add(b);
  }
  updaters.push((t) => {
    for (const b of birds) {
      const f = Math.sin(t * 7 + b.phase) * 0.55;
      b.wingL.rotation.z = f; b.wingR.rotation.z = -f;
    }
  });
  return g;
}

export function makeCloud(M: Materials, T: TextureSet, rng: () => number, s = 1) {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const n = 6 + ((rng() * 4) | 0);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * 7 + (rng() - 0.5) * 1.5;
    const y = (rng() - 0.5) * 1.1;
    const r = 1.6 + rng() * 1.5;
    parts.push({
      g: new THREE.SphereGeometry(r, 10, 8),
      m: mat4(x, y, (rng() - 0.5) * 2.2, 0, rng() * 3, 0, 1.35, 0.62, 1),
    });
  }
  let merged = mergeParts(parts);
  // vertex colours: bright sunlit top, blue-grey underside
  const pos = merged.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color('#ffffff');
  const mid = new THREE.Color('#f2ede2');
  const bot = new THREE.Color('#93a9bf');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y + 1.6) / 3.4, 0, 1);
    if (t > 0.55) c.lerpColors(mid, top, (t - 0.55) / 0.45);
    else c.lerpColors(bot, mid, t / 0.55);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 0, flatShading: false,
    emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.12,
  });
  const cloud = new THREE.Mesh(merged, mat);
  cloud.castShadow = false; cloud.receiveShadow = false;
  cloud.layers.set(1);
  cloud.scale.setScalar(s * (0.8 + rng() * 0.5));
  return cloud;
}

// ---------------------------------------------------------------- instanced scatter
function bladeMaterial(vertexColors = true) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors, roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float swayPh = 0.0;
          #ifdef USE_INSTANCING
            swayPh = instanceMatrix[3][0]*1.31 + instanceMatrix[3][2]*1.73;
          #endif
          float bendF = pow(clamp(position.y/0.6, 0.0, 1.0), 2.0);
          transformed.x += sin(uWind*1.9 + swayPh) * 0.13 * bendF;
          transformed.z += cos(uWind*1.4 + swayPh*1.3) * 0.09 * bendF;
        }`);
  };
  mat.customProgramCacheKey = () => 'windblade';
  return mat;
}
let bladeMatShared: THREE.MeshStandardMaterial | null = null;
export function getBladeMaterial() {
  if (!bladeMatShared) bladeMatShared = bladeMaterial(true);
  return bladeMatShared;
}

export function makeGrassTufts(rng: () => number, count: number) {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const greens = [new THREE.Color('#5da244'), new THREE.Color('#74c24a'), new THREE.Color('#4c8f38'), new THREE.Color('#8fd35a')];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.8;
    const blade = new THREE.ConeGeometry(0.05, 0.45, 3);
    blade.translate(0, 0.225, 0);
    const col = greens[(rng() * greens.length) | 0];
    addVertexColors(blade.index ? blade : blade, col);
    parts.push({ g: blade, m: mat4(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07, Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38) });
  }
  const geom = mergeParts(parts);
  const inst = new THREE.InstancedMesh(geom, getBladeMaterial(), count);
  inst.layers.set(1);
  inst.receiveShadow = false; inst.castShadow = false;
  return inst;
}

export function makeFlowerPatchHead(kind: 'lavender' | 'poppy' | 'daisy') {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const stem = new THREE.CylinderGeometry(0.02, 0.03, 0.5, 4);
  stem.translate(0, 0.25, 0);
  addVertexColors(stem, new THREE.Color('#4c8f38'));
  parts.push({ g: stem, m: mat4(0, 0, 0) });
  if (kind === 'lavender') {
    const head = new THREE.ConeGeometry(0.075, 0.42, 6);
    head.translate(0, 0.21, 0);
    addVertexColors(head, new THREE.Color('#7a5fd0'));
    parts.push({ g: head, m: mat4(0, 0.48, 0, Math.PI) });
    const tip = new THREE.SphereGeometry(0.07, 6, 5);
    addVertexColors(tip, new THREE.Color('#8f74e0'));
    parts.push({ g: tip, m: mat4(0, 0.72, 0, 0, 0, 0, 1, 1.4, 1) });
  } else if (kind === 'poppy') {
    const head = new THREE.SphereGeometry(0.11, 7, 5);
    addVertexColors(head, new THREE.Color('#e23b26'));
    parts.push({ g: head, m: mat4(0, 0.53, 0, 0, 0, 0, 1, 0.55, 1) });
    const dot = new THREE.SphereGeometry(0.045, 6, 5);
    addVertexColors(dot, new THREE.Color('#33241c'));
    parts.push({ g: dot, m: mat4(0, 0.57, 0) });
  } else {
    const head = new THREE.SphereGeometry(0.1, 7, 5);
    addVertexColors(head, new THREE.Color('#fdfaf0'));
    parts.push({ g: head, m: mat4(0, 0.52, 0, 0, 0, 0, 1, 0.4, 1) });
    const dot = new THREE.SphereGeometry(0.04, 6, 5);
    addVertexColors(dot, new THREE.Color('#f2b705'));
    parts.push({ g: dot, m: mat4(0, 0.56, 0) });
  }
  return mergeParts(parts);
}

export function makeWheatGeometry() {
  const parts: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
  const stem = new THREE.CylinderGeometry(0.02, 0.035, 1.15, 4);
  stem.translate(0, 0.575, 0);
  addVertexColors(stem, new THREE.Color('#c9932f'));
  parts.push({ g: stem, m: mat4(0, 0, 0) });
  const head = new THREE.ConeGeometry(0.09, 0.5, 6);
  head.translate(0, 0.25, 0);
  addVertexColors(head, new THREE.Color('#dfa83e'));
  parts.push({ g: head, m: mat4(0, 1.05, 0) });
  const head2 = new THREE.ConeGeometry(0.07, 0.4, 6);
  head2.translate(0, 0.2, 0);
  addVertexColors(head2, new THREE.Color('#eab754'));
  parts.push({ g: head2, m: mat4(0.09, 0.92, 0.03, 0, 0, 0.4) });
  return mergeParts(parts);
}

export function scatterInstances(
  inst: THREE.InstancedMesh, rng: () => number,
  sampler: () => { x: number; y: number; z: number } | null,
  scaleMin = 0.8, scaleMax = 1.3,
) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let placed = 0;
  let guard = 0;
  const max = inst.count;
  while (placed < max && guard++ < max * 6) {
    const p = sampler();
    if (!p) continue;
    const s = scaleMin + rng() * (scaleMax - scaleMin);
    e.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
    q.setFromEuler(e);
    m.compose(V3(p.x, p.y, p.z), q, V3(s, s * (0.85 + rng() * 0.4), s));
    inst.setMatrixAt(placed++, m);
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}
