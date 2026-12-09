import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTextures } from './textures';
import { createMaterials } from './materials';
import * as B from './builders';
import * as W from './world';
import { mulberry32 } from './textures';

type SceneName = W.SceneName;
type LightingName = W.LightingName;

const container = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // refreshed on alternate frames
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(new THREE.Color('#cfe8d8'), 130, 420);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1600);
camera.position.set(52, 38, 62);
camera.layers.enable(1); // layer 1 = detail pass (grass/flowers/clouds/smoke) excluded from water reflection

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.53;
controls.minDistance = 4;
controls.maxDistance = 190;
controls.enablePan = false;
controls.target.set(-4, 3, -8);

// ---------------------------------------------------------------- textures / materials
const T = createTextures();
const M = createMaterials(T);
B.initSharedSprites(T);

// ---------------------------------------------------------------- sky dome
const skyUniforms = {
  uTop: { value: new THREE.Color('#8fd0dd') },
  uHorizon: { value: new THREE.Color('#e6f3da') },
  uSunDir: { value: new THREE.Vector3(-0.5, 0.75, -0.28).normalize() },
  uSunColor: { value: new THREE.Color('#fff3cf') },
  uSunSize: { value: 0.9993 },
  uSunI: { value: 1.0 },
  uStars: { value: 0.0 },
};
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: /* glsl */`
    varying vec3 vDir;
    void main(){
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTop, uHorizon, uSunDir, uSunColor;
    uniform float uSunSize, uSunI, uStars;
    varying vec3 vDir;
    float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
    void main(){
      vec3 d = normalize(vDir);
      float h = clamp(d.y, -0.12, 1.0);
      vec3 col = mix(uHorizon, uTop, pow(max(h,0.0), 0.62));
      col = mix(col, uHorizon*0.92, smoothstep(0.10, -0.12, d.y));
      float sd = dot(d, normalize(uSunDir));
      float disc = smoothstep(uSunSize, uSunSize+0.0006, sd);
      float glow = pow(max(sd,0.0), 160.0)*0.55 + pow(max(sd,0.0), 8.0)*0.16;
      col += uSunColor * (disc*1.6 + glow) * uSunI;
      // stars (night)
      if(uStars > 0.001 && d.y > 0.02){
        vec3 cell = floor(d*220.0);
        float hsh = hash3(cell);
        float star = step(0.9975, hsh) * (0.5+0.5*sin(uStars*0.0+hsh*40.0));
        float tw = 0.65 + 0.35*sin(hsh*90.0);
        col += vec3(0.9,0.95,1.1) * star * tw * uStars * smoothstep(0.02,0.25,d.y);
      }
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 28, 16), skyMat);
sky.frustumCulled = false;
sky.renderOrder = -10;
scene.add(sky);

// moon disc + glow (night)
const moonGroup = new THREE.Group();
const moonDir = new THREE.Vector3(0.42, 0.62, -0.45).normalize();
const moonMesh = new THREE.Mesh(
  new THREE.CircleGeometry(17, 32),
  new THREE.MeshBasicMaterial({ color: new THREE.Color('#f6efd4'), fog: false }),
);
moonMesh.position.copy(moonDir).multiplyScalar(395);
moonMesh.lookAt(0, 0, 0);
moonGroup.add(moonMesh);
const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: T.softDot, transparent: true, opacity: 0.5, depthWrite: false, fog: false,
  color: new THREE.Color('#cfdcff'),
}));
moonGlow.scale.set(150, 150, 1);
moonGlow.position.copy(moonMesh.position);
moonGroup.add(moonGlow);
moonGroup.visible = false;
scene.add(moonGroup);

// ---------------------------------------------------------------- lights rig
const sun = new THREE.DirectionalLight(new THREE.Color('#fff2d8'), 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -80; sun.shadow.camera.right = 80;
sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 380;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.55;
scene.add(sun);
scene.add(sun.target);
const hemi = new THREE.HemisphereLight(new THREE.Color('#bfe8ff'), new THREE.Color('#7fae5f'), 0.9);
scene.add(hemi);
const amb = new THREE.AmbientLight(new THREE.Color('#ffffff'), 0.12);
scene.add(amb);
sun.layers.enable(1); hemi.layers.enable(1); amb.layers.enable(1);

// ---------------------------------------------------------------- worlds
const saffron = W.buildSaffron(M, T);
const tern = W.buildTern(M, T);
scene.add(saffron.group);
scene.add(tern.group);
const packs: Record<SceneName, W.ScenePack> = { saffron, tern };

// clouds (global, both scenes)
const cloudGroup = new THREE.Group();
{
  const rng = mulberry32(99);
  for (let i = 0; i < 10; i++) {
    const cloud = B.makeCloud(M, T, rng, 1.8 + rng() * 1.6);
    const a = (i / 10) * Math.PI * 2 + rng() * 0.5;
    const r = 150 + rng() * 110;
    cloud.position.set(Math.cos(a) * r, 58 + rng() * 30, Math.sin(a) * r - 30);
    cloud.rotation.y = rng() * Math.PI * 2;
    cloudGroup.add(cloud);
  }
}
scene.add(cloudGroup);
const cloudMats: THREE.MeshStandardMaterial[] = [];
cloudGroup.traverse((o) => {
  if (o instanceof THREE.Mesh) cloudMats.push(o.material as THREE.MeshStandardMaterial);
});
B.updaters.push((_t, dt) => {
  for (const c of cloudGroup.children) {
    c.position.x += dt * 0.7;
    if (c.position.x > 290) c.position.x = -290;
  }
});

// bird flock (global)
const flock = B.makeBirdFlock(M);
flock.traverse((o) => o.layers.set(1));
scene.add(flock);
const flockState = { angle: 2.4 };
B.updaters.push((t, dt) => {
  flockState.angle += dt * 0.016;
  const a = flockState.angle;
  const cx = Math.cos(a) * 170;
  const cz = -60 + Math.sin(a) * 95;
  const cy = 54 + Math.sin(t * 0.24) * 4;
  const nx = Math.cos(a + 0.02) * 170;
  const nz = -60 + Math.sin(a + 0.02) * 95;
  flock.position.set(cx, cy, cz);
  flock.rotation.y = Math.atan2(nx - cx, nz - cz);
});

// ---------------------------------------------------------------- traveler + geese
const traveler = B.makeTraveler(M, T);
scene.add(traveler.group);
const geese: B.Goose[] = [];
for (let i = 0; i < 4; i++) {
  const goose = B.makeGoose(M);
  goose.phase = i * 1.7;
  geese.push(goose);
  scene.add(goose.group);
}
interface GooseState { pos: THREE.Vector3; heading: THREE.Vector2 }
const gooseStates: GooseState[] = geese.map(() => ({
  pos: new THREE.Vector3(0, -50, 0),
  heading: new THREE.Vector2(0, 1),
}));

let activePack: W.ScenePack = saffron;
let sceneName: SceneName = 'saffron';
let lightingName: LightingName = 'day';

const travelerState = {
  pos: new THREE.Vector3(),
  heading: new THREE.Vector2(0, 1),
  yaw: 0,
  phase: 0,
  speedFactor: 0,
  moving: false,
};

function resetTraveler(pack: W.ScenePack) {
  travelerState.pos.copy(pack.travelerStart);
  travelerState.pos.y = pack.walkHeight(pack.travelerStart.x, pack.travelerStart.z);
  travelerState.heading.copy(pack.travelerHeading);
  travelerState.yaw = Math.atan2(pack.travelerHeading.x, pack.travelerHeading.y);
  travelerState.phase = 0;
  travelerState.speedFactor = 0;
  travelerState.moving = false;
  // geese line up behind the traveler
  const perp = new THREE.Vector2(-travelerState.heading.y, travelerState.heading.x);
  gooseStates.forEach((gs, i) => {
    const back = 1.4 + i * 1.15;
    const side = (i % 2 === 0 ? 1 : -1) * (0.35 + (i >> 1) * 0.5);
    gs.pos.set(
      travelerState.pos.x - travelerState.heading.x * back + perp.x * side,
      0,
      travelerState.pos.z - travelerState.heading.y * back + perp.y * side,
    );
    gs.heading.copy(travelerState.heading);
    gs.pos.y = pack.walkHeight(gs.pos.x, gs.pos.z);
  });
  syncTravelerMesh(0);
}

function syncTravelerMesh(t: number) {
  const s = travelerState;
  traveler.group.position.copy(s.pos);
  traveler.group.rotation.y = s.yaw;
  const amt = s.speedFactor;
  const swing = Math.sin(s.phase);
  traveler.legL.rotation.x = swing * 0.62 * amt;
  traveler.legR.rotation.x = -swing * 0.62 * amt;
  traveler.armL.rotation.x = -swing * 0.5 * amt + Math.sin(t * 1.4) * 0.04 * (1 - amt);
  traveler.armR.rotation.x = swing * 0.5 * amt + Math.cos(t * 1.3) * 0.04 * (1 - amt);
  traveler.body.position.y = Math.abs(Math.cos(s.phase)) * 0.07 * amt;
  traveler.body.rotation.x = 0.07 * amt + Math.sin(t * 1.6) * 0.012 * (1 - amt);
  traveler.scarfTail.rotation.x = 0.25 + amt * 0.85 + Math.sin(t * 3.1) * 0.1 * (0.6 + amt);
  traveler.scarfTail.rotation.y = Math.sin(t * 2.3) * 0.22 * (0.4 + amt);
}

// ---------------------------------------------------------------- camera presets
interface Preset { scene: SceneName; lighting: LightingName; pos: [number, number, number]; tgt: [number, number, number] }
const PRESETS: Record<string, Preset> = {
  saffron_t00: { scene: 'saffron', lighting: 'day', pos: [48, 26, 57], tgt: [-3, 5, -7] },
  saffron_t03: { scene: 'saffron', lighting: 'day', pos: [23, 15, 29], tgt: [-4, 4, -4] },
  saffron_t06: { scene: 'saffron', lighting: 'day', pos: [16, 8, 32], tgt: [-1, 2, 7] },
  saffron_t09: { scene: 'saffron', lighting: 'day', pos: [-44, 28, 44], tgt: [1, 4, -8] },
  saffron_t12: { scene: 'saffron', lighting: 'day', pos: [28, 19, 39], tgt: [-1, 3, -5] },
  saffron_t15: { scene: 'saffron', lighting: 'dusk', pos: [28, 15, 42], tgt: [-1, 6, -5] },
  saffron_t18: { scene: 'saffron', lighting: 'night', pos: [-46, 32, 26], tgt: [-2, 4, -6] },
  saffron_t21: { scene: 'saffron', lighting: 'night', pos: [29, 18, 44], tgt: [-1, 5, -5] },
  saffron_t24: { scene: 'saffron', lighting: 'night', pos: [15, 38, 34], tgt: [1, 1, -2] },
  tern_t00: { scene: 'tern', lighting: 'day', pos: [30, 18, 46], tgt: [2, 4, 2] },
  tern_t02: { scene: 'tern', lighting: 'day', pos: [22, 13, 34], tgt: [0, 3, 3] },
  tern_t04: { scene: 'tern', lighting: 'day', pos: [27, 11, 19], tgt: [-13, 5, -6] },
  tern_t06: { scene: 'tern', lighting: 'day', pos: [20, 6, 16], tgt: [-10, 3, 9] },
  tern_t08: { scene: 'tern', lighting: 'day', pos: [21, 9, 24], tgt: [2, 3, 4] },
  tern_t10: { scene: 'tern', lighting: 'day', pos: [10, 20, 44], tgt: [-1, 3, 0] },
  tern_t12: { scene: 'tern', lighting: 'day', pos: [20, 19, 42], tgt: [-2, 3, -1] },
};
PRESETS.saffron_wide = PRESETS.saffron_t00;
PRESETS.saffron_close = PRESETS.saffron_t03;
PRESETS.tern_wide = PRESETS.tern_t10;
PRESETS.tern_close = PRESETS.tern_t06;

// ---------------------------------------------------------------- lighting application
const LIGHT_RIGS: Record<LightingName, {
  sunColor: string; sunI: number; sunPos: [number, number, number];
  hemiSky: string; hemiGround: string; hemiI: number; ambI: number;
  fog: string; fogNear: number; fogFar: number; exposure: number;
  skyTop: string; skyHor: string; sunDiscColor: string; sunDiscI: number; stars: number;
  winEmissive: number; bulbEmissive: number; glowOp: number; lampI: number;
  waterDeep: string; waterShallow: string; reflect: number; distort: number; white: number;
  streakOp: number; foam: string; cloudEmissive: string; cloudEmissiveI: number; moon: boolean;
}> = {
  day: {
    sunColor: '#fff2d8', sunI: 2.7, sunPos: [-58, 88, -26],
    hemiSky: '#bfe8f2', hemiGround: '#7fae5f', hemiI: 1.25, ambI: 0.16,
    fog: '#d4ecd9', fogNear: 150, fogFar: 480, exposure: 1.32,
    skyTop: '#8fd0dd', skyHor: '#e9f4da', sunDiscColor: '#fff3cf', sunDiscI: 1.0, stars: 0,
    winEmissive: 0, bulbEmissive: 0.06, glowOp: 0, lampI: 0,
    waterDeep: '#2e96a8', waterShallow: '#63c8c4', reflect: 0.48, distort: 0.8, white: 0.38,
    streakOp: 0, foam: '#ffffff', cloudEmissive: '#ffffff', cloudEmissiveI: 0.14, moon: false,
  },
  dusk: {
    sunColor: '#ff9a4d', sunI: 2.6, sunPos: [-95, 24, 14],
    hemiSky: '#e0a37e', hemiGround: '#5d5a6e', hemiI: 0.85, ambI: 0.09,
    fog: '#eec39c', fogNear: 120, fogFar: 430, exposure: 1.42,
    skyTop: '#f2ad74', skyHor: '#f8cd9a', sunDiscColor: '#ffb066', sunDiscI: 1.15, stars: 0.06,
    winEmissive: 1.15, bulbEmissive: 1.7, glowOp: 0.5, lampI: 10,
    waterDeep: '#2a7284', waterShallow: '#7fb0b8', reflect: 0.45, distort: 1.2, white: 0.2,
    streakOp: 0.38, foam: '#ffd9b0', cloudEmissive: '#ff9d70', cloudEmissiveI: 0.16, moon: false,
  },
  night: {
    sunColor: '#a9c2ff', sunI: 1.45, sunPos: [62, 92, -66],
    hemiSky: '#546f9e', hemiGround: '#2a3d34', hemiI: 0.85, ambI: 0.06,
    fog: '#5d729c', fogNear: 105, fogFar: 380, exposure: 1.38,
    skyTop: '#42587e', skyHor: '#6d81a8', sunDiscColor: '#e8eeff', sunDiscI: 0.0, stars: 1.0,
    winEmissive: 2.3, bulbEmissive: 3.2, glowOp: 0.9, lampI: 16,
    waterDeep: '#2a4a66', waterShallow: '#3d647f', reflect: 0.5, distort: 1.5, white: 0.1,
    streakOp: 0.62, foam: '#8ea6c8', cloudEmissive: '#5a74a8', cloudEmissiveI: 0.4, moon: true,
  },
};

function applyLighting(mode: LightingName) {
  lightingName = mode;
  const r = LIGHT_RIGS[mode];
  sun.color.set(r.sunColor);
  sun.intensity = r.sunI;
  sun.position.set(...r.sunPos);
  sun.target.position.set(0, 0, 0);
  hemi.color.set(r.hemiSky); hemi.groundColor.set(r.hemiGround); hemi.intensity = r.hemiI;
  amb.intensity = r.ambI;
  (scene.fog as THREE.Fog).color.set(r.fog);
  (scene.fog as THREE.Fog).near = r.fogNear;
  (scene.fog as THREE.Fog).far = r.fogFar;
  renderer.toneMappingExposure = r.exposure;
  skyUniforms.uTop.value.set(r.skyTop);
  skyUniforms.uHorizon.value.set(r.skyHor);
  skyUniforms.uSunColor.value.set(r.sunDiscColor);
  skyUniforms.uSunI.value = r.sunDiscI;
  skyUniforms.uStars.value = r.stars;
  if (mode === 'night') {
    skyUniforms.uSunDir.value.copy(moonDir);
  } else {
    skyUniforms.uSunDir.value.set(r.sunPos[0], r.sunPos[1], r.sunPos[2]).normalize();
  }
  moonGroup.visible = r.moon;
  flock.visible = mode !== 'night';
  M.windowGlass.emissiveIntensity = r.winEmissive;
  M.lampBulb.emissiveIntensity = r.bulbEmissive;
  B.lampGlowMat.opacity = r.glowOp;
  for (const pack of Object.values(packs)) {
    for (const l of pack.ctx.pointLights) { l.intensity = r.lampI; l.layers.enable(1); }
    const u = pack.waterUniforms;
    (u.uDeep.value as THREE.Color).set(r.waterDeep);
    (u.uShallow.value as THREE.Color).set(r.waterShallow);
    u.uReflect.value = r.reflect;
    u.uDistort.value = r.distort;
    u.uWhite.value = r.white;
    pack.streakMat.userData.baseOp = r.streakOp;
    pack.streakMat.opacity = r.streakOp;
    for (const fm of pack.foamMats) fm.color.set(r.foam);
  }
  for (const cm of cloudMats) {
    cm.emissive.set(r.cloudEmissive);
    cm.emissiveIntensity = r.cloudEmissiveI;
  }
  renderer.shadowMap.needsUpdate = true;
  const sel = document.getElementById('lightSelect') as HTMLSelectElement;
  if (sel) sel.value = mode;
}

function setScene(name: SceneName, moveCameraToDefault = false) {
  sceneName = name;
  activePack = packs[name];
  saffron.group.visible = name === 'saffron';
  tern.group.visible = name === 'tern';
  resetTraveler(activePack);
  const sel = document.getElementById('sceneSelect') as HTMLSelectElement;
  if (sel) sel.value = name;
  const label = document.getElementById('sceneName');
  if (label) label.textContent = name === 'saffron' ? 'Saffron Reach' : 'Tern Inlet';
  if (moveCameraToDefault) {
    const p = PRESETS[name === 'saffron' ? 'saffron_t00' : 'tern_t10'];
    camera.position.set(...p.pos);
    controls.target.set(...p.tgt);
    controls.update();
  }
  renderer.shadowMap.needsUpdate = true;
}

function applyPreset(name: string): boolean {
  const p = PRESETS[name];
  if (!p) return false;
  if (p.scene !== sceneName) setScene(p.scene);
  else resetTraveler(activePack);
  applyLighting(p.lighting);
  camera.position.set(...p.pos);
  controls.target.set(...p.tgt);
  controls.update();
  return true;
}

// ---------------------------------------------------------------- input
const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'SELECT' || tag === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'h') {
    document.body.classList.toggle('ui-hidden');
    return;
  }
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

const sceneSelect = document.getElementById('sceneSelect') as HTMLSelectElement;
sceneSelect.addEventListener('change', () => {
  setScene(sceneSelect.value as SceneName, true);
  sceneSelect.blur();
});
const lightSelect = document.getElementById('lightSelect') as HTMLSelectElement;
lightSelect.addEventListener('change', () => {
  applyLighting(lightSelect.value as LightingName);
  lightSelect.blur();
});

// ---------------------------------------------------------------- debug API
const frameTimes: number[] = [];
let lastStats = { calls: 0, triangles: 0 };
const glExt = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
const rendererString = glExt
  ? String(renderer.getContext().getParameter(glExt.UNMASKED_RENDERER_WEBGL))
  : 'unknown';

function getStats() {
  const avg = frameTimes.length ? frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length : 0;
  return {
    fps: avg > 0 ? Math.round(1000 / avg) : 0,
    avgFrameMs: Math.round(avg * 10) / 10,
    drawCalls: lastStats.calls,
    triangles: lastStats.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    programs: renderer.info.programs?.length ?? 0,
    contextLost: renderer.getContext().isContextLost(),
    renderer: rendererString,
    scene: sceneName,
    lighting: lightingName,
  };
}

interface DebugApi {
  ready: boolean;
  setScene: (s: string) => void;
  setLighting: (m: string) => void;
  setCameraPreset: (n: string) => boolean;
  setCamera: (n: string) => boolean;
  getCameraPresets: () => string[];
  getStats: () => ReturnType<typeof getStats>;
  getState: () => unknown;
  measure: (seconds: number) => Promise<{ fps: number; avgFrameMs: number; frames: number; stats: ReturnType<typeof getStats> }>;
}
const debugApi: DebugApi = {
  ready: false,
  setScene: (s) => setScene(s as SceneName),
  setLighting: (m) => applyLighting(m as LightingName),
  setCameraPreset: (n) => applyPreset(n),
  setCamera: (n) => applyPreset(n),
  getCameraPresets: () => Object.keys(PRESETS).filter((k) => /_t\d/.test(k)),
  getStats,
  getState: () => ({
    scene: sceneName, lighting: lightingName,
    camera: { pos: camera.position.toArray(), tgt: controls.target.toArray() },
    traveler: { pos: travelerState.pos.toArray() },
  }),
  measure: (seconds) => new Promise((resolve) => {
    const samples: number[] = [];
    let last = performance.now();
    const start = last;
    const step = (now: number) => {
      samples.push(now - last);
      last = now;
      if (now - start < seconds * 1000) requestAnimationFrame(step);
      else {
        const avg = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length);
        resolve({ fps: Math.round(1000 / avg), avgFrameMs: Math.round(avg * 10) / 10, frames: samples.length, stats: getStats() });
      }
    };
    requestAnimationFrame(step);
  }),
};
(window as unknown as { __VIBEVILLE__: DebugApi }).__VIBEVILLE__ = debugApi;

// ---------------------------------------------------------------- init state
setScene('saffron');
applyLighting('day');
applyPreset('saffron_t00');

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- animation
const clock = new THREE.Clock();
let elapsed = 0;
let frame = 0;
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector2();

function angleLerp(a: number, b: number, t: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  const t = elapsed;
  frame++;

  B.updaters.forEach((u) => u(t, dt));
  B.windTime.value = t;
  for (const pack of Object.values(packs)) {
    (pack.waterUniforms.uTime.value as number) = t;
  }

  // --- traveler movement (WASD relative to camera)
  const fwd = tmpV.copy(controls.target).sub(camera.position);
  fwd.y = 0; fwd.normalize();
  const right = tmpV2.set(-fwd.z, fwd.x);
  const move = tmpV2.set(0, 0);
  if (keys.has('w') || keys.has('arrowup')) move.x += fwd.x, move.y += fwd.z;
  if (keys.has('s') || keys.has('arrowdown')) move.x -= fwd.x, move.y -= fwd.z;
  if (keys.has('d') || keys.has('arrowright')) move.x += right.x, move.y += right.y;
  if (keys.has('a') || keys.has('arrowleft')) move.x -= right.x, move.y -= right.y;
  const hasMove = move.lengthSq() > 0.0001;
  const prevPos = travelerState.pos.clone();
  if (hasMove) {
    move.normalize();
    const speed = 6.4;
    const nx = travelerState.pos.x + move.x * speed * dt;
    const nz = travelerState.pos.z + move.y * speed * dt;
    const groundY = activePack.walkHeight(nx, nz);
    if (groundY > 0.3) {
      travelerState.pos.x = nx;
      travelerState.pos.z = nz;
      const targetYaw = Math.atan2(move.x, move.y);
      travelerState.yaw = angleLerp(travelerState.yaw, targetYaw, Math.min(1, dt * 9));
      travelerState.heading.set(Math.sin(travelerState.yaw), Math.cos(travelerState.yaw));
      travelerState.phase += dt * speed * 1.85;
      travelerState.moving = true;
    }
  } else {
    travelerState.moving = false;
  }
  travelerState.speedFactor = THREE.MathUtils.lerp(
    travelerState.speedFactor, travelerState.moving ? 1 : 0, Math.min(1, dt * 7));
  const targetGroundY = activePack.walkHeight(travelerState.pos.x, travelerState.pos.z);
  travelerState.pos.y = THREE.MathUtils.lerp(travelerState.pos.y, targetGroundY, Math.min(1, dt * 10));
  if (hasMove) {
    const delta = travelerState.pos.clone().sub(prevPos);
    camera.position.add(delta);
    controls.target.add(delta);
  }
  syncTravelerMesh(t);

  // --- geese follow
  geese.forEach((goose, i) => {
    const gs = gooseStates[i];
    const perp = tmpV2.set(-travelerState.heading.y, travelerState.heading.x);
    const back = 1.5 + i * 1.2;
    const side = (i % 2 === 0 ? 1 : -1) * (0.4 + (i >> 1) * 0.55) + Math.sin(t * 0.7 + i * 2.1) * 0.25;
    const tx = travelerState.pos.x - travelerState.heading.x * back + perp.x * side;
    const tz = travelerState.pos.z - travelerState.heading.y * back + perp.y * side;
    const dx = tx - gs.pos.x, dz = tz - gs.pos.z;
    const dist = Math.hypot(dx, dz);
    let speedF = 0;
    if (dist > 0.25) {
      const spd = Math.min(7.2, dist * 2.1);
      const dirx = dx / dist, dirz = dz / dist;
      gs.pos.x += dirx * spd * dt;
      gs.pos.z += dirz * spd * dt;
      const targetYaw = Math.atan2(dirx, dirz);
      const curYaw = Math.atan2(gs.heading.x, gs.heading.y);
      const ny = angleLerp(curYaw, targetYaw, Math.min(1, dt * 6));
      gs.heading.set(Math.sin(ny), Math.cos(ny));
      speedF = Math.min(1, spd / 5);
    }
    const gy = activePack.walkHeight(gs.pos.x, gs.pos.z);
    gs.pos.y = THREE.MathUtils.lerp(gs.pos.y, gy, Math.min(1, dt * 8));
    goose.group.position.copy(gs.pos);
    goose.group.rotation.y = Math.atan2(gs.heading.x, gs.heading.y);
    const waddle = Math.sin(t * 9 + goose.phase * 3) * 0.09 * speedF;
    goose.group.rotation.z = waddle;
    goose.group.position.y += Math.abs(Math.sin(t * 9 + goose.phase * 3)) * 0.03 * speedF;
    // neck: bob while walking, occasional peck while idle
    const peck = Math.max(0, Math.sin(t * 0.45 + goose.phase * 2.4)) > 0.92 ? 0.55 : 0;
    goose.neckPivot.rotation.x = Math.sin(t * 8.5 + goose.phase * 2) * 0.12 * speedF
      + Math.sin(t * 1.8 + goose.phase) * 0.05 + peck;
    goose.legL.rotation.x = Math.sin(t * 9 + goose.phase * 3) * 0.5 * speedF;
    goose.legR.rotation.x = -Math.sin(t * 9 + goose.phase * 3) * 0.5 * speedF;
  });

  controls.update();
  // keep camera above terrain
  const camGround = Math.max(activePack.heightAt(camera.position.x, camera.position.z), 0) + 1.4;
  if (camera.position.y < camGround) camera.position.y = camGround;

  if (frame % 2 === 0) renderer.shadowMap.needsUpdate = true;
  const frameStart = performance.now();
  renderer.render(scene, camera);
  const frameMs = performance.now() - frameStart;
  frameTimes.push(dt * 1000);
  if (frameTimes.length > 180) frameTimes.shift();
  lastStats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  if (!debugApi.ready && frame > 3) debugApi.ready = true;
  void frameMs;
}
animate();
