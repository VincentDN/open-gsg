// Poland uses the original 9-bit province grid and runtime distance fields.

export const WORLD = {};
export const NATIONS = [];
let projection;
export const lonlat = (lon, lat) => {
  const {lon0, lat0, kx, units_per_degree_lat: scale} = projection;
  return [(lon - lon0) * kx * scale, (lat0 - lat) * scale];
};

export const PROVINCES = []; // {name, nation, x, z, seat}
export let RIVERS = []; // [width, [x, z, x, z, ...]]
let G;

async function fetchData(url, type) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url.pathname} (HTTP ${response.status})`);
  return response[type]();
}

/** Load the baked world and derive the coast and border distance fields. */
export async function loadWorld(scenarioUrl) {
  const scenario = await fetchData(scenarioUrl, 'json');
  Object.assign(WORLD, scenario.map.world);
  NATIONS.splice(0, NATIONS.length, ...scenario.nations);
  projection = scenario.map.projection;
  const [meta, blob] = await Promise.all([
    fetchData(new URL(scenario.map.provinces, scenarioUrl), 'json'),
    fetchData(new URL(scenario.map.heightmap, scenarioUrl), 'blob'),
  ]);
  const bmp = await createImageBitmap(blob, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const cv = new OffscreenCanvas(bmp.width, bmp.height), cx = cv.getContext('2d', {willReadFrequently: true});
  if (bmp.width !== meta.cols || bmp.height !== meta.rows) throw new Error('Map grid and texture dimensions differ');
  cx.drawImage(bmp, 0, 0);
  bmp.close();
  const px = cx.getImageData(0, 0, cv.width, cv.height).data;
  PROVINCES.splice(0, PROVINCES.length, ...meta.provinces.map(([name, nation, x, z, seat]) => ({name, nation, x, z, seat: !!seat})));
  RIVERS = meta.rivers;
  const cols = meta.cols, rows = meta.rows, n = cols * rows;
  const h = new Float32Array(n), pid = new Int16Array(n);
  for (let k = 0; k < n; k++) {
    const r = px[k * 4], id = ((r >> 7) << 8) | px[k * 4 + 1];
    h[k] = (((r & 127) << 8) | px[k * 4 + 2]) / 390 - 20;
    pid[k] = id === 511 ? -1 : id;
  }
  const sx = WORLD.w / (cols - 1), sz = WORLD.d / (rows - 1);
  G = {cols, rows, sx, sz, h, pid};
  // seeds for the distance transforms: the coast, and the cells either side of a province or a nation border
  const land = k => pid[k] >= 0, nat = k => PROVINCES[pid[k]].nation;
  const dl = new Float32Array(n), ds = new Float32Array(n), dp = new Float32Array(n).fill(1e6), dn = new Float32Array(n).fill(1e6);
  const s = (sx + sz) / 2;
  for (let k = 0; k < n; k++) { dl[k] = h[k] > 0 ? 1e6 : 0; ds[k] = h[k] > 0 ? 0 : 1e6; }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i;
    if (!land(k)) continue;
    for (const q of [i < cols - 1 ? k + 1 : -1, j < rows - 1 ? k + cols : -1]) {
      if (q < 0 || !land(q) || pid[q] === pid[k]) continue;
      dp[k] = dp[q] = s / 2;
      if (nat(q) !== nat(k)) dn[k] = dn[q] = s / 2;
    }
  }
  for (const D of [dl, ds, dp, dn]) chamfer(D, cols, rows, s);
  for (const D of [dp, dn]) for (let r = 0; r < 2; r++) blur(D, cols, rows); // soften the cell steps along borders
  const sd = new Float32Array(n);
  for (let k = 0; k < n; k++) sd[k] = h[k] > 0 ? dl[k] - s / 2 : -(ds[k] - s / 2);
  Object.assign(G, {sd, dp, dn});
  return {grid: G, scenario};
}
function blur(D, cols, rows) {
  const t = new Float32Array(D.length);
  for (let j = 0; j < rows; j++) for (let i = 1; i < cols - 1; i++) { const k = j * cols + i; t[k] = (D[k - 1] + D[k] + D[k + 1]) / 3; }
  for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) { const k = j * cols + i; D[k] = (t[k - cols] + t[k] + t[k + cols]) / 3; }
}
function chamfer(D, cols, rows, s) {
  const dg = s * Math.SQRT2;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i; let v = D[k];
    if (i > 0) v = Math.min(v, D[k - 1] + s);
    if (j > 0) { v = Math.min(v, D[k - cols] + s); if (i > 0) v = Math.min(v, D[k - cols - 1] + dg); if (i < cols - 1) v = Math.min(v, D[k - cols + 1] + dg); }
    D[k] = v;
  }
  for (let j = rows - 1; j >= 0; j--) for (let i = cols - 1; i >= 0; i--) {
    const k = j * cols + i; let v = D[k];
    if (i < cols - 1) v = Math.min(v, D[k + 1] + s);
    if (j < rows - 1) { v = Math.min(v, D[k + cols] + s); if (i < cols - 1) v = Math.min(v, D[k + cols + 1] + dg); if (i > 0) v = Math.min(v, D[k + cols - 1] + dg); }
    D[k] = v;
  }
}
const cell = (x, z) => {
  const i = Math.round((x + WORLD.w / 2) / G.sx), j = Math.round((z + WORLD.d / 2) / G.sz);
  return i < 0 || j < 0 || i >= G.cols || j >= G.rows ? -1 : j * G.cols + i;
};
/** The province under a point, or -1 over water and off the map. */
export function provinceAt(x, z) { const k = cell(x, z); return k < 0 ? -1 : G.pid[k]; }
export const nationAt = (x, z) => { const p = provinceAt(x, z); return p < 0 ? -1 : PROVINCES[p].nation; };
export const heightAt = (x, z) => sampleGrid(G, G.h, x, z);
export function sampleGrid(g, arr, x, z) {
  const fx = (x + WORLD.w / 2) / g.sx, fz = (z + WORLD.d / 2) / g.sz;
  const i = Math.max(0, Math.min(g.cols - 2, Math.floor(fx))), j = Math.max(0, Math.min(g.rows - 2, Math.floor(fz)));
  const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j)), k = j * g.cols + i;
  const a = arr[k], b = arr[k + 1], c = arr[k + g.cols], d = arr[k + g.cols + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
