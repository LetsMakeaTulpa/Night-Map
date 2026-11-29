import { chromium } from 'playwright';
import fs from 'node:fs';
import zlib from 'node:zlib';

const OUT = '.logs/haze';
fs.mkdirSync(OUT, { recursive: true });

function decodePng(buf) {
  let off = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8) throw new Error('unsupported bit depth ' + bitDepth);
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 4;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? cur[x - channels] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= channels ? prev[x - channels] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 0xff;
    }
  }
  return { width, height, channels, data: out };
}

const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function compare(a, b) {
  if (a.width !== b.width || a.height !== b.height) throw new Error('size mismatch');
  const { width, height, channels } = a;
  let changed = 0;
  let sumOn = 0;
  let sumOff = 0;
  let darker = 0;
  let brighter = 0;
  let total = 0;
  const points = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      const d = Math.max(
        Math.abs(a.data[i] - b.data[i]),
        Math.abs(a.data[i + 1] - b.data[i + 1]),
        Math.abs(a.data[i + 2] - b.data[i + 2]),
      );
      total++;
      if (d > 8) {
        changed++;
        const lon = lum(a.data[i], a.data[i + 1], a.data[i + 2]);
        const loff = lum(b.data[i], b.data[i + 1], b.data[i + 2]);
        sumOn += lon;
        sumOff += loff;
        if (lon < loff) darker++;
        else brighter++;
        points.push({ x, y, d });
      }
    }
  }
  points.sort((p, q) => q.d - p.d);
  // Spread the sample across the frame instead of clustering on one marker.
  const sampled = [];
  for (const p of points) {
    if (sampled.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > 24)) sampled.push(p);
    if (sampled.length >= 40) break;
  }
  return {
    width,
    height,
    changedPct: +((changed / total) * 100).toFixed(2),
    meanLumOn: changed ? +(sumOn / changed).toFixed(1) : null,
    meanLumOff: changed ? +(sumOff / changed).toFixed(1) : null,
    dimmerPct: changed ? +((darker / changed) * 100).toFixed(1) : null,
    sampled,
  };
}

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.goto('http://127.0.0.1:3000/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => Boolean(window.__nightmap) && window.__nightmap.isStyleLoaded(), null, {
  timeout: 90_000,
});

// Enable 3D through the real control, which also switches the building layers on.
await page.getByRole('button', { name: '3D view' }).click();
await page.waitForFunction(() => (window.__nightmap?.getPitch() ?? 0) > 40, null, { timeout: 20_000 });

const setHaze = (visible) =>
  page.evaluate((v) => {
    const map = window.__nightmap;
    map.setLayoutProperty('buildings-haze', 'visibility', v ? 'visible' : 'none');
    map.triggerRepaint();
  }, visible);

const POSES = [
  { name: 'montgomery-california', center: [-122.4027, 37.7924], zoom: 16.4, pitch: 62, bearing: 20 },
  { name: 'california-battery', center: [-122.4004, 37.7931], zoom: 16.2, pitch: 64, bearing: 300 },
  { name: 'market-montgomery', center: [-122.4013, 37.7895], zoom: 16.0, pitch: 60, bearing: 35 },
  { name: 'kearny-bush', center: [-122.4036, 37.7907], zoom: 16.5, pitch: 66, bearing: 130 },
  { name: 'salesforce', center: [-122.3966, 37.7897], zoom: 15.9, pitch: 60, bearing: 250 },
];

const results = [];

for (const pose of POSES) {
  await page.evaluate((p) => {
    window.__nightmap.jumpTo({ center: p.center, zoom: p.zoom, pitch: p.pitch, bearing: p.bearing });
  }, pose);
  await page.waitForTimeout(1500);
  await page.waitForFunction(
    () => {
      const map = window.__nightmap;
      return map.querySourceFeatures('buildings').length > 0 && !map.isMoving();
    },
    null,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(1200); // tile paint settle

  await setHaze(true);
  await page.waitForTimeout(400);
  const on = await page.screenshot();
  await setHaze(false);
  await page.waitForTimeout(400);
  const off = await page.screenshot();
  await setHaze(true);

  const stats = compare(decodePng(on), decodePng(off));
  const layerIds = await page.evaluate((pts) => {
    const map = window.__nightmap;
    const hits = {};
    for (const p of pts) {
      for (const f of map.queryRenderedFeatures([p.x, p.y])) {
        const id = f.layer?.id ?? '?';
        if (id === 'buildings-haze' || id === 'buildings-3d') continue;
        hits[id] = (hits[id] ?? 0) + 1;
      }
    }
    return hits;
  }, stats.sampled);

  if (stats.changedPct > 0.15) {
    fs.writeFileSync(`${OUT}/${pose.name}-on.png`, on);
    fs.writeFileSync(`${OUT}/${pose.name}-off.png`, off);
  }
  results.push({ pose: pose.name, ...stats, sampled: undefined, layerIds });
  console.log(JSON.stringify(results.at(-1)));
}

console.log('errors:', errors.slice(0, 5));
console.log('RESULT', JSON.stringify(results));
await browser.close();
