// Produce double-resolution cartography from the same source layers and province seats as the movement map.
// Use the scratch directory from prepare-world1936.sh and the same pngjs/cwebp dependencies.
const {mkdtempSync, readFileSync, writeFileSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {execFileSync} = require('node:child_process');
const {PNG} = require('pngjs');
const {makeRaster} = require('./world1936-raster.cjs');
const {rasterOwnership} = require('./world1936-ownership.cjs');

const input = process.argv[2];
if (!input) throw Error('Usage: node tools/bake-world1936-ink.cjs <geo-dir>');
const out = join(__dirname, '..', 'data', 'scenarios', 'world1936');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const {map} = json(join(out, 'scenario.json'));
const layer = name => json(join(input, 'ne_10m_' + name + '.geojson')).features;
const nations = json(join(out, 'nations.json'));
const {provinces} = json(join(out, map.provinces));
const cols = map.cols * 2, rows = map.rows * 2;
const detailed = {...map, cols, rows};
const geo = makeRaster(detailed);
const owner = rasterOwnership(detailed, nations, geo, join(out, 'src'), layer);
const seats = nations.map(() => []);
for (const [id, [, nation, x, z]] of provinces.entries()) {
  const col = (x / (360 * map.units_per_degree) + .5) * cols - .5;
  const row = (map.lat_top + z / map.units_per_degree) * rows / (map.lat_top - map.lat_bottom) - .5;
  seats[nation].push([col, row, id + 1]);
}

const province = new Uint16Array(owner.length);
for (let y = 0; y < rows; y++) {
  for (let x = 0; x < cols; x++) {
    const k = y * cols + x;
    if (!owner[k]) continue;
    let best = Infinity;
    for (const [sx, sy, id] of seats[owner[k] - 1]) {
      const distance = (x - sx) ** 2 + (y - sy) ** 2;
      if (distance < best) { best = distance; province[k] = id; }
    }
  }
}

// Chamfer weights of 3 and 4 approximate the straight-line distance in raster cells.
function distance(isEdge) {
  const d = new Uint8Array(owner.length).fill(255);
  for (let k = 0; k < d.length; k++) {
    if (k % cols < cols - 1 && isEdge(k, k + 1)) d[k] = d[k + 1] = 0;
    if (k + cols < d.length && isEdge(k, k + cols)) d[k] = d[k + cols] = 0;
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = y * cols + x;
    if (x) d[k] = Math.min(d[k], d[k - 1] + 3);
    if (y) d[k] = Math.min(d[k], d[k - cols] + 3,
      x ? d[k - cols - 1] + 4 : 255, x + 1 < cols ? d[k - cols + 1] + 4 : 255);
  }
  for (let y = rows - 1; y >= 0; y--) for (let x = cols - 1; x >= 0; x--) {
    const k = y * cols + x;
    if (x + 1 < cols) d[k] = Math.min(d[k], d[k + 1] + 3);
    if (y + 1 < rows) d[k] = Math.min(d[k], d[k + cols] + 3,
      x ? d[k + cols - 1] + 4 : 255, x + 1 < cols ? d[k + cols + 1] + 4 : 255);
  }
  return d;
}

const coast = distance((a, b) => !owner[a] !== !owner[b]);
const country = distance((a, b) => owner[a] && owner[b] && owner[a] !== owner[b]);
const district = distance((a, b) => province[a] && province[b] && province[a] !== province[b]);
const png = new PNG({width: cols, height: rows});
for (let k = 0; k < owner.length; k++) {
  png.data[k * 4] = 128 + (owner[k] ? 1 : -1) * Math.min(127, coast[k] + 1);
  png.data[k * 4 + 1] = country[k];
  png.data[k * 4 + 2] = district[k];
  png.data[k * 4 + 3] = 255;
}

const tmp = mkdtempSync(join(tmpdir(), 'world1936-ink-'));
try {
  const file = join(tmp, 'ink.png');
  writeFileSync(file, PNG.sync.write(png, {colorType: 2}));
  execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-z', '5', file, '-o', join(out, 'world1936.ink.webp')]);
} finally {
  rmSync(tmp, {recursive: true, force: true});
}
console.log(`Baked ${cols} × ${rows} coast, nation and province contours`);
