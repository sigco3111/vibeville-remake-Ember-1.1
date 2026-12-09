import * as THREE from 'three';
import type { TextureSet } from './textures';

export const paintUniforms: { value: number }[] = [];

// Inject world-space brush modulation: short stretched strokes in the
// dominant world plane modulate diffuse value + temperature, so the
// light/shadow transition itself breaks up like gouache.
function injectPaint(mat: THREE.MeshStandardMaterial, strength: number, stretch = 3.2) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaintStrength = { value: strength };
    paintUniforms.push(shader.uniforms.uPaintStrength as { value: number });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaintWp;\nvarying vec3 vPaintWn;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 pw4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pw4 = instanceMatrix * pw4;
        #endif
        vPaintWp = (modelMatrix * pw4).xyz;
        vPaintWn = normalize(mat3(modelMatrix) * objectNormal);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPaintWp; varying vec3 vPaintWn; uniform float uPaintStrength;
        float paintHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float paintNoise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(paintHash(i),paintHash(i+vec2(1.,0.)),f.x),
                     mix(paintHash(i+vec2(0.,1.)),paintHash(i+vec2(1.,1.)),f.x),f.y);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 an = abs(normalize(vPaintWn));
          vec2 pc = an.x > an.y && an.x > an.z ? vPaintWp.zy : (an.y > an.z ? vPaintWp.xz : vPaintWp.xy);
          float n1 = paintNoise(vec2(pc.x*0.85, pc.y*0.85*${stretch.toFixed(2)}));
          float n2 = paintNoise(vec2(pc.x*2.6+13.7, pc.y*2.6*${stretch.toFixed(2)}+7.3));
          float stroke = n1*0.72 + n2*0.28;
          float k = uPaintStrength;
          diffuseColor.rgb *= (1.0 - k*0.17) + k*0.34*stroke;
          diffuseColor.rgb *= mix(vec3(0.97,1.0,1.05), vec3(1.06,1.0,0.93), stroke);
        }`);
  };
  mat.customProgramCacheKey = () => `painted${strength}${stretch}`;
  return mat;
}

export interface Materials {
  grassGround: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  rockPale: THREE.MeshStandardMaterial;
  stoneWall: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  plasterWhite: THREE.MeshStandardMaterial;
  woodBrown: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodBlue: THREE.MeshStandardMaterial;
  dockWood: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  roofTeal: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  awning: THREE.MeshStandardMaterial;
  sail: THREE.MeshStandardMaterial;
  orangeCrown: THREE.MeshStandardMaterial;
  orangeCrown2: THREE.MeshStandardMaterial;
  greenCrown: THREE.MeshStandardMaterial;
  pineCrown: THREE.MeshStandardMaterial;
  cypress: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  trunkDark: THREE.MeshStandardMaterial;
  fabricRed: THREE.MeshStandardMaterial;
  fabricYellow: THREE.MeshStandardMaterial;
  fabricBlue: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  boatTeal: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
}

function cloneTex(t: THREE.Texture, rx: number, ry: number) {
  const c = t.clone();
  c.repeat.set(rx, ry);
  c.needsUpdate = true;
  return c;
}

export function createMaterials(T: TextureSet): Materials {
  const std = (opts: THREE.MeshStandardMaterialParameters, strength = 0.55, stretch = 3.2) =>
    injectPaint(new THREE.MeshStandardMaterial(opts), strength, stretch);

  const windowGlass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3d848c'), roughness: 0.3, metalness: 0.15,
    emissive: new THREE.Color('#ffb84d'), emissiveIntensity: 0,
  });
  const lampBulb = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff1c8'), roughness: 0.4,
    emissive: new THREE.Color('#ffc766'), emissiveIntensity: 0,
  });

  return {
    grassGround: std({ map: T.grass, bumpMap: T.grass, bumpScale: 0.6, roughness: 0.95, vertexColors: true }, 0.5, 2.2),
    dirt: std({ map: T.dirt, roughness: 1 }, 0.6, 2.4),
    rock: std({ map: T.rock, bumpMap: T.rock, bumpScale: 0.8, roughness: 0.95, flatShading: true }, 0.5, 1.4),
    rockPale: std({ map: cloneTex(T.rock, 3, 2), roughness: 0.95, flatShading: true, color: new THREE.Color('#d4d8cc') }, 0.45, 1.3),
    stoneWall: std({ map: T.stoneWall, bumpMap: T.stoneWall, bumpScale: 0.5, roughness: 0.95 }, 0.4, 1.6),
    plaster: std({ map: T.plaster, bumpMap: T.plaster, bumpScale: 0.25, roughness: 0.92 }, 0.4, 2.6),
    plasterWhite: std({ map: cloneTex(T.plaster, 1, 1), color: new THREE.Color('#fdfaf0'), roughness: 0.9 }, 0.35, 2.6),
    woodBrown: std({ map: T.woodBrown, bumpMap: T.woodBrown, bumpScale: 0.4, roughness: 0.88 }, 0.5, 2.2),
    woodDark: std({ map: T.woodDark, roughness: 0.9 }, 0.5, 2.2),
    woodBlue: std({ map: T.woodBlue, bumpMap: T.woodBlue, bumpScale: 0.4, roughness: 0.85 }, 0.5, 2.2),
    dockWood: std({ map: cloneTex(T.dockWood, 3, 1), roughness: 0.95 }, 0.5, 2.0),
    roofRed: std({ map: T.roofRed, bumpMap: T.roofRed, bumpScale: 0.7, roughness: 0.82 }, 0.5, 1.8),
    roofTeal: std({ map: T.roofTeal, bumpMap: T.roofTeal, bumpScale: 0.7, roughness: 0.8 }, 0.5, 1.8),
    thatch: std({ map: T.thatch, bumpMap: T.thatch, bumpScale: 0.8, roughness: 1 }, 0.55, 1.8),
    awning: std({ map: cloneTex(T.awning, 1.6, 1.6), roughness: 0.9, side: THREE.DoubleSide }, 0.35, 2.4),
    sail: std({ map: T.sail, roughness: 0.9, side: THREE.DoubleSide }, 0.3, 2.4),
    orangeCrown: std({ map: cloneTex(T.orangeCrown, 2, 2), roughness: 0.95, flatShading: true }, 0.65, 2.6),
    orangeCrown2: std({ map: cloneTex(T.orangeCrown, 2, 2), color: new THREE.Color('#f0a04a'), roughness: 0.95, flatShading: true }, 0.65, 2.6),
    greenCrown: std({ map: cloneTex(T.greenCrown, 2, 2), roughness: 0.95, flatShading: true }, 0.65, 2.6),
    pineCrown: std({ map: cloneTex(T.pineCrown, 2, 2), roughness: 0.95, flatShading: true }, 0.6, 2.6),
    cypress: std({ map: cloneTex(T.cypress, 1.5, 3), roughness: 0.95, flatShading: true }, 0.6, 3.4),
    trunk: std({ map: cloneTex(T.woodDark, 1, 2), roughness: 1, flatShading: true }, 0.5, 3.0),
    trunkDark: std({ color: new THREE.Color('#5a4030'), roughness: 1, flatShading: true }, 0.5, 3.0),
    fabricRed: std({ map: T.fabricRed, roughness: 0.92, side: THREE.DoubleSide }, 0.35, 2.8),
    fabricYellow: std({ map: T.fabricYellow, roughness: 0.92, side: THREE.DoubleSide }, 0.35, 2.8),
    fabricBlue: std({ map: T.fabricBlue, roughness: 0.92, side: THREE.DoubleSide }, 0.35, 2.8),
    goldTrim: new THREE.MeshStandardMaterial({ color: new THREE.Color('#e8b64c'), roughness: 0.45, metalness: 0.55, emissive: new THREE.Color('#7a5510'), emissiveIntensity: 0.15 }),
    windowGlass,
    lampBulb,
    boatTeal: std({ color: new THREE.Color('#2f97a8'), roughness: 0.55 }, 0.4, 2.2),
    white: std({ color: new THREE.Color('#f7f4ec'), roughness: 0.95, flatShading: true }, 0.4, 2.4),
    skin: new THREE.MeshStandardMaterial({ color: new THREE.Color('#e8b088'), roughness: 0.8 }),
    black: new THREE.MeshStandardMaterial({ color: new THREE.Color('#2b2b30'), roughness: 0.9 }),
  };
}
