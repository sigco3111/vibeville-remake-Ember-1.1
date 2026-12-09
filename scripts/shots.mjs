import { chromium } from 'playwright';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const execFileP = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = 'http://localhost:5288';
const mode = process.argv.includes('--perf') ? 'perf' : process.argv.includes('--soak') ? 'soak' : 'shots';

const REF_PRESETS = [
  'saffron_t00', 'saffron_t03', 'saffron_t06', 'saffron_t09', 'saffron_t12', 'saffron_t15', 'saffron_t18', 'saffron_t21', 'saffron_t24',
  'tern_t00', 'tern_t02', 'tern_t04', 'tern_t06', 'tern_t08', 'tern_t10', 'tern_t12',
];

async function serverUp() {
  try {
    const r = await fetch(URL, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch { return false; }
}

async function ensureServer() {
  if (await serverUp()) return null;
  const child = spawn('pnpm', ['exec', 'vite', '--host', '0.0.0.0', '--port', '5288'], {
    cwd: root, stdio: 'ignore',
  });
  for (let i = 0; i < 40; i++) {
    if (await serverUp()) return child;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('dev server did not start');
}

async function main() {
  await mkdir(path.join(root, 'shots'), { recursive: true });
  const server = await ensureServer();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1728, height: 972 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log('[page error]', msg.text());
  });
  page.on('pageerror', (err) => console.log('[pageerror]', err.message));
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__VIBEVILLE__?.ready === true, null, { timeout: 90000 });
  const renderer = await page.evaluate(() => window.__VIBEVILLE__.getStats().renderer);
  console.log(`renderer: ${renderer}`);

  let failures = 0;
  const results = [];

  if (mode === 'shots') {
    for (const preset of REF_PRESETS) {
      await page.evaluate((p) => window.__VIBEVILLE__.setCameraPreset(p), preset);
      await page.waitForTimeout(1000);
      const stats = await page.evaluate(() => window.__VIBEVILLE__.getStats());
      if (!stats.drawCalls || stats.drawCalls <= 0 || stats.contextLost) {
        console.error(`FAIL ${preset}: drawCalls=${stats.drawCalls} contextLost=${stats.contextLost}`);
        failures++;
        continue;
      }
      const out = path.join(root, 'shots', `${preset}.png`);
      await page.screenshot({ path: out });
      // side-by-side comparison with ffmpeg
      const refPath = path.join(root, 'refs', `${preset}.jpg`);
      const cmpPath = path.join(root, 'shots', `compare_${preset}.jpg`);
      await execFileP('ffmpeg', ['-y', '-loglevel', 'error', '-i', refPath, '-i', out,
        '-filter_complex', '[0:v]scale=-2:540[a];[1:v]scale=-2:540[b];[a][b]hstack', cmpPath]);
      console.log(`${preset}: ${stats.drawCalls} calls, ${(stats.triangles / 1000).toFixed(0)}k tris, ${stats.avgFrameMs}ms`);
      results.push({ preset, ...stats });
    }
    await writeFile(path.join(root, 'shots', 'shots.json'), JSON.stringify(results, null, 2));
  } else if (mode === 'perf') {
    for (const preset of REF_PRESETS) {
      await page.evaluate((p) => window.__VIBEVILLE__.setCameraPreset(p), preset);
      await page.waitForTimeout(600);
      const m = await page.evaluate(() => window.__VIBEVILLE__.measure(3));
      console.log(`${preset}: ${m.fps} fps (${m.avgFrameMs}ms) ${m.stats.drawCalls} calls ${(m.stats.triangles / 1000).toFixed(0)}k tris`);
      results.push({ preset, fps: m.fps, avgFrameMs: m.avgFrameMs, ...m.stats });
      if (m.stats.contextLost || !m.stats.drawCalls) failures++;
    }
    await writeFile(path.join(root, 'shots', 'perf.json'), JSON.stringify({ renderer, results }, null, 2));
  } else if (mode === 'soak') {
    // warm-up: visit both scenes + all lightings once so first-render GPU uploads
    // (geometry/texture buffers) are included in the baseline
    for (const p of ['saffron_t00', 'tern_t00', 'saffron_t15', 'saffron_t21', 'tern_t10']) {
      await page.evaluate((pp) => window.__VIBEVILLE__.setCameraPreset(pp), p);
      await page.waitForTimeout(350);
    }
    await page.evaluate(() => window.__VIBEVILLE__.setCameraPreset('saffron_t00'));
    await page.waitForTimeout(800);
    const before = await page.evaluate(() => window.__VIBEVILLE__.getStats());
    const scenes = ['saffron', 'tern'];
    const lights = ['day', 'dusk', 'night'];
    for (let i = 0; i < 30; i++) {
      await page.evaluate(([s, l]) => {
        window.__VIBEVILLE__.setScene(s);
        window.__VIBEVILLE__.setLighting(l);
      }, [scenes[i % 2], lights[i % 3]]);
      await page.waitForTimeout(140);
    }
    await page.evaluate(() => window.__VIBEVILLE__.setCameraPreset('tern_t10'));
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => window.__VIBEVILLE__.getStats());
    console.log(`before: geometries=${before.geometries} textures=${before.textures}`);
    console.log(`after:  geometries=${after.geometries} textures=${after.textures}`);
    if (after.geometries > before.geometries + 4 || after.textures > before.textures + 2 || after.contextLost || !after.drawCalls) {
      console.error('FAIL soak: resource growth or context lost');
      failures++;
    } else {
      console.log('soak OK: no resource growth');
    }
    results.push({ before, after });
    await writeFile(path.join(root, 'shots', 'soak.json'), JSON.stringify(results, null, 2));
  }

  await browser.close();
  if (server) server.kill('SIGTERM');
  if (failures > 0) {
    console.error(`${failures} failure(s)`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
