import * as THREE from 'three';

// Seeded RNG so textures are stable between loads.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return `#${c.getHexString()}`;
}

function makeCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Short directional gouache strokes over a base fill.
function strokes(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number,
  colors: string[], count: number, angle: number, lenMin: number, lenMax: number, widthMin: number, widthMax: number, alpha = 0.5) {
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rand() * w, y = rand() * h;
    const a = angle + (rand() - 0.5) * 0.7;
    const len = lenMin + rand() * (lenMax - lenMin);
    const wd = widthMin + rand() * (widthMax - widthMin);
    ctx.strokeStyle = colors[(rand() * colors.length) | 0];
    ctx.globalAlpha = alpha * (0.5 + rand() * 0.5);
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export interface TextureSet {
  grass: THREE.Texture;
  dirt: THREE.Texture;
  rock: THREE.Texture;
  stoneWall: THREE.Texture;
  stoneSteps: THREE.Texture;
  plaster: THREE.Texture;
  woodBrown: THREE.Texture;
  woodDark: THREE.Texture;
  woodBlue: THREE.Texture;
  dockWood: THREE.Texture;
  roofRed: THREE.Texture;
  roofTeal: THREE.Texture;
  thatch: THREE.Texture;
  awning: THREE.Texture;
  sail: THREE.Texture;
  orangeCrown: THREE.Texture;
  greenCrown: THREE.Texture;
  pineCrown: THREE.Texture;
  cypress: THREE.Texture;
  fabricRed: THREE.Texture;
  fabricYellow: THREE.Texture;
  fabricBlue: THREE.Texture;
  smoke: THREE.Texture;
  glow: THREE.Texture;
  softDot: THREE.Texture;
}

export function createTextures(): TextureSet {
  const grass = makeCanvas(512, 512, (ctx, w, h) => {
    const r = mulberry32(11);
    // near-neutral light base: terrain vertex colours drive the hue (map multiplies them)
    ctx.fillStyle = '#d9e8c4'; ctx.fillRect(0, 0, w, h);
    strokes(ctx, w, h, r, ['#eef6da', '#c3dcA4', '#f4f9e6', '#b3d18e', '#e2efc9'], 2600, -Math.PI / 2.6, 8, 26, 2.5, 5, 0.55);
    strokes(ctx, w, h, r, ['#ffffff', '#cfe6ae'], 500, -Math.PI / 2.2, 10, 30, 2, 4, 0.35);
  });
  grass.repeat.set(46, 46);

  const dirt = makeCanvas(256, 256, (ctx, w, h) => {
    const r = mulberry32(23);
    ctx.fillStyle = '#b98d5f'; ctx.fillRect(0, 0, w, h);
    strokes(ctx, w, h, r, ['#cda26e', '#a67c50', '#d9b27e', '#96703f'], 900, 0.3, 6, 18, 2, 5, 0.5);
  });
  dirt.repeat.set(26, 26);

  const rock = makeCanvas(512, 512, (ctx, w, h) => {
    const r = mulberry32(37);
    ctx.fillStyle = '#b6baac'; ctx.fillRect(0, 0, w, h);
    // strata bands
    for (let y = 0; y < h; y += 22 + r() * 26) {
      ctx.fillStyle = ['#a8ac9c', '#c4c8b8', '#9aa092', '#bfc2ae'][(r() * 4) | 0];
      ctx.globalAlpha = 0.55; ctx.fillRect(0, y, w, 14 + r() * 18); ctx.globalAlpha = 1;
    }
    strokes(ctx, w, h, r, ['#cdd0bf', '#989c8e', '#d6d8ca', '#8b9183'], 1400, 0.06, 18, 52, 3, 7, 0.5);
    strokes(ctx, w, h, r, ['#7d9b62', '#8fae72'], 220, 0.1, 10, 26, 3, 6, 0.3);
  });

  const stoneWall = makeCanvas(512, 256, (ctx, w, h) => {
    const r = mulberry32(41);
    ctx.fillStyle = '#6f766a'; ctx.fillRect(0, 0, w, h);
    const rowH = 42;
    for (let row = 0; row * rowH < h; row++) {
      let x = -r() * 40;
      while (x < w) {
        const sw = 55 + r() * 70;
        const tone = ['#b9bdb0', '#c6c9b8', '#a9ada0', '#bfc0ae'][(r() * 4) | 0];
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.roundRect(x + 3, row * rowH + 3, sw - 6, rowH - 6, 9);
        ctx.fill();
        ctx.save();
        ctx.clip();
        strokes(ctx, w, h, r, ['#cfd2c2', '#9ea294', '#d8dac9'], 0, 0, 0, 0, 0, 0, 0);
        for (let i = 0; i < 7; i++) {
          const sx = x + r() * sw, sy = row * rowH + r() * rowH;
          ctx.strokeStyle = r() > 0.5 ? '#cfd2c2' : '#9ea294';
          ctx.globalAlpha = 0.45; ctx.lineWidth = 3 + r() * 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 12 + r() * 26, sy + (r() - 0.5) * 6); ctx.stroke();
        }
        ctx.restore(); ctx.globalAlpha = 1;
        x += sw;
      }
    }
  });

  const stoneSteps = stoneWall.clone();
  stoneSteps.needsUpdate = true;

  const plaster = makeCanvas(256, 256, (ctx, w, h) => {
    const r = mulberry32(53);
    ctx.fillStyle = '#f1e7d0'; ctx.fillRect(0, 0, w, h);
    strokes(ctx, w, h, r, ['#f8f1dd', '#e6d9bd', '#efe3c6', '#dccdaa'], 1100, 0.2, 14, 40, 3, 7, 0.4);
  });

  function planks(base: string, dark: string, light: string, seed: number) {
    return makeCanvas(256, 256, (ctx, w, h) => {
      const r = mulberry32(seed);
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      const ph = 36;
      for (let y = 0; y < h; y += ph) {
        ctx.fillStyle = shade(base, 0.92 + r() * 0.16);
        ctx.fillRect(0, y, w, ph - 3);
        ctx.fillStyle = dark; ctx.fillRect(0, y + ph - 3, w, 3);
        ctx.fillStyle = light; ctx.globalAlpha = 0.5; ctx.fillRect(0, y, w, 2); ctx.globalAlpha = 1;
      }
      strokes(ctx, w, h, r, [light, dark, shade(base, 1.12), shade(base, 0.8)], 700, 0.03, 14, 44, 2, 4, 0.35);
    });
  }
  const woodBrown = planks('#8a5f3a', '#5f3f24', '#a97c4f', 61);
  const woodDark = planks('#6e4a2f', '#4a2f1c', '#8a623f', 67);
  const woodBlue = planks('#2b588a', '#1a3a5e', '#3e6fa8', 71);
  const dockWood = planks('#9a8568', '#77634a', '#b5a07e', 73);

  function shingles(base: string, shadesArr: string[], seed: number, rows: number, cols: number) {
    return makeCanvas(512, 512, (ctx, w, h) => {
      const r = mulberry32(seed);
      ctx.fillStyle = shade(base, 0.62); ctx.fillRect(0, 0, w, h);
      const rh = h / rows, cw = w / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * cw * 0.5;
        for (let col = -1; col < cols + 1; col++) {
          const x = col * cw + off, y = row * rh;
          ctx.fillStyle = shadesArr[(r() * shadesArr.length) | 0];
          ctx.beginPath();
          ctx.moveTo(x + 2, y);
          ctx.lineTo(x + cw - 2, y);
          ctx.lineTo(x + cw - 2, y + rh * 0.62);
          ctx.arc(x + cw / 2, y + rh * 0.62, cw / 2 - 2, 0, Math.PI);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = shade(base, 0.55); ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
          ctx.strokeStyle = shade(base, 1.25); ctx.globalAlpha = 0.35; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(x + 6, y + 5); ctx.lineTo(x + cw - 8, y + 4); ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
      strokes(ctx, w, h, r, [shade(base, 1.18), shade(base, 0.82)], 500, 0.2, 10, 26, 2, 4, 0.22);
    });
  }
  const roofRed = shingles('#c53d2a', ['#c53d2a', '#d34a30', '#b83724', '#da5a38', '#cd4430'], 79, 9, 11);
  roofRed.repeat.set(2.2, 2.2);
  const roofTeal = shingles('#2e7d78', ['#2e7d78', '#358c84', '#276b66', '#3f9a92', '#2f857f'], 83, 9, 11);
  roofTeal.repeat.set(2.2, 2.2);

  const thatch = makeCanvas(256, 256, (ctx, w, h) => {
    const r = mulberry32(89);
    ctx.fillStyle = '#8a6b42'; ctx.fillRect(0, 0, w, h);
    strokes(ctx, w, h, r, ['#a3804f', '#77592f', '#b8925d', '#6d5028', '#c2a06b'], 2400, Math.PI / 2, 10, 30, 1.6, 3.4, 0.55);
  });
  thatch.repeat.set(3, 2);

  const awning = makeCanvas(256, 256, (ctx, w, h) => {
    const r = mulberry32(97);
    ctx.fillStyle = '#f3e5c3'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b8402f';
    for (let x = 18; x < w; x += 64) ctx.fillRect(x, 0, 13, h);
    ctx.fillStyle = 'rgba(184,64,47,.75)';
    for (let x = 24; x < w; x += 64) for (let y = 16; y < h; y += 32) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    }
    strokes(ctx, w, h, r, ['#e8d5a8', '#faf0d2', '#dcc493'], 500, 0.05, 12, 30, 2.5, 5, 0.35);
  });

  const sail = makeCanvas(256, 256, (ctx, w, h) => {
    const r = mulberry32(101);
    ctx.fillStyle = '#f0e2bd'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b8402f'; ctx.fillRect(0, 52, w, 26);
    ctx.fillStyle = 'rgba(184,64,47,.8)';
    for (let x = 20; x < w; x += 36) {
      ctx.save(); ctx.translate(x, 130); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore();
    }
    strokes(ctx, w, h, r, ['#e2d0a2', '#f8eed2'], 500, 0.05, 12, 30, 2.5, 5, 0.35);
  });

  function crown(base: string, lights: string[], seed: number) {
    return makeCanvas(256, 256, (ctx, w, h) => {
      const r = mulberry32(seed);
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      // daubs: short angled strokes clustered
      for (let i = 0; i < 2600; i++) {
        const x = r() * w, y = r() * h;
        ctx.fillStyle = lights[(r() * lights.length) | 0];
        ctx.globalAlpha = 0.35 + r() * 0.45;
        ctx.save(); ctx.translate(x, y); ctx.rotate((r() - 0.5) * 1.6);
        ctx.beginPath(); ctx.ellipse(0, 0, 4 + r() * 7, 2.5 + r() * 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    });
  }
  const orangeCrown = crown('#d97a1f', ['#e8892a', '#efa03c', '#c95f16', '#e2701d', '#f2b04e', '#b34f12'], 103);
  const greenCrown = crown('#5da244', ['#6db54e', '#7fc75c', '#4c8f38', '#93d170', '#3f7d33'], 107);
  const pineCrown = crown('#35703c', ['#408547', '#2c6234', '#4c9455', '#26552d'], 109);
  const cypressTex = crown('#24593a', ['#2c6b44', '#1c4a30', '#35784c'], 113);

  function fabric(base: string, motif: string, seed: number) {
    return makeCanvas(256, 256, (ctx, w, h) => {
      const r = mulberry32(seed);
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      // border bands
      ctx.fillStyle = motif; ctx.globalAlpha = 0.9;
      ctx.fillRect(0, 0, w, 14); ctx.fillRect(0, h - 26, w, 12);
      ctx.globalAlpha = 1;
      // sun / star motifs grid
      ctx.fillStyle = motif;
      for (let gx = 32; gx < w; gx += 64) {
        for (let gy = 44; gy < h - 30; gy += 54) {
          ctx.save(); ctx.translate(gx, gy);
          ctx.beginPath();
          ctx.moveTo(0, -11); ctx.lineTo(3, -3); ctx.lineTo(11, 0); ctx.lineTo(3, 3); ctx.lineTo(0, 11);
          ctx.lineTo(-3, 3); ctx.lineTo(-11, 0); ctx.lineTo(-3, -3); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
      strokes(ctx, w, h, r, [shade(base, 1.14), shade(base, 0.86)], 700, Math.PI / 2.15, 12, 34, 3, 6, 0.3);
    });
  }
  const fabricRed = fabric('#c1273f', '#f6d9a0', 127);
  const fabricYellow = fabric('#f2b705', '#fff3d0', 131);
  const fabricBlue = fabric('#24479e', '#cfe0ff', 137);
  [fabricRed, fabricYellow, fabricBlue].forEach((t) => t.repeat.set(1, 1));

  const smoke = makeCanvas(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.55, 'rgba(245,245,245,0.38)');
    g.addColorStop(1, 'rgba(240,240,240,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  smoke.wrapS = smoke.wrapT = THREE.ClampToEdgeWrapping;

  const glow = makeCanvas(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,220,150,1)');
    g.addColorStop(0.3, 'rgba(255,180,80,0.55)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  glow.wrapS = glow.wrapT = THREE.ClampToEdgeWrapping;

  const softDot = makeCanvas(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  softDot.wrapS = softDot.wrapT = THREE.ClampToEdgeWrapping;

  return {
    grass, dirt, rock, stoneWall, stoneSteps, plaster, woodBrown, woodDark, woodBlue, dockWood,
    roofRed, roofTeal, thatch, awning, sail, orangeCrown, greenCrown, pineCrown, cypress: cypressTex,
    fabricRed, fabricYellow, fabricBlue, smoke, glow, softDot,
  };
}
