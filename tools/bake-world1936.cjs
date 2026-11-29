// Inputs in <geo-dir>, downloaded by prepare-world1936.sh in scratch:
// Natural Earth v5.1.2 10m GeoJSON (public domain) and AWS Terrain Tiles z4 Terrarium PNGs.
// Requires pngjs and the cwebp command. Output textures use RGB, lossless WebP.
const {readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {execFileSync} = require('node:child_process');
const {PNG} = require('pngjs');
const {makeRaster, wrap} = require('./world1936-raster.cjs');
const {attr, nearestOwned, buildProvinces} = require('./world1936-provinces.cjs');

const input = process.argv[2];
if (!input) throw Error('Usage: node tools/bake-world1936.cjs <geo-dir>');
const started = Date.now();
const out = join(__dirname, '..', 'data', 'scenarios', 'world1936');
const src = join(out, 'src');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const parse = name => readFileSync(join(src, name + '.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(row => row.split(','));
const layer = name => json(join(input, 'ne_10m_' + name + '.geojson')).features;
const {map, straits} = json(join(out, 'scenario.json'));
const nations = json(join(out, 'nations.json'));
const nationIndex = new Map(nations.map(({id}, i) => [id, i + 1]));
const geo = makeRaster(map);
const owners = new Map(parse('owners'));
const adminKeys = new Map([...owners.keys()].map((id, i) => [id, i + 1]));
const owner = new Uint16Array(map.cols * map.rows);
const modern = new Uint16Array(owner.length);

const seenCountries = new Set();
for (const f of layer('admin_0_countries')) {
  const id = attr(f.properties, 'ADM0_A3'), nation = owners.get(id);
  if (!nation) throw Error(`Missing owner for Natural Earth country ${id}`);
  seenCountries.add(id);
  if (nation === 'EXCLUDED') continue;
  geo.paint(f.geometry, k => { modern[k] = adminKeys.get(id); owner[k] = nationIndex.get(nation); });
}
if (seenCountries.size !== owners.size) throw Error('Ownership keys differ from the Natural Earth country layer');
const overrides = new Map(parse('admin1-overrides'));
const seenRegions = new Set();
for (const f of layer('admin_1_states_provinces')) {
  const modernKey = adminKeys.get(attr(f.properties, 'adm0_a3'));
  const code = [attr(f.properties, 'adm1_code'), attr(f.properties, 'iso_3166_2')].find(key => overrides.has(key));
  if (!code) continue;
  seenRegions.add(code);
  const newOwner = nationIndex.get(overrides.get(code));
  geo.paint(f.geometry, k => { if (modern[k] === modernKey) owner[k] = newOwner; });
}
if (seenRegions.size !== overrides.size) throw Error('At least one Natural Earth admin-1 key was not found');
const borders = join(src, 'borders');
for (const file of readdirSync(borders).sort()) {
  if (!file.endsWith('.geojson')) continue;
  for (const f of json(join(borders, file)).features) {
    if (!f.geometry) continue;
    const p = f.properties;
    const clip = new Set(p.admin0.map(key => adminKeys.get(key)));
    const from = p.from && new Set(p.from.map(id => nationIndex.get(id)));
    const to = nationIndex.get(p.nation_id);
    const apply = k => { if (clip.has(modern[k]) && (!from || from.has(owner[k]))) owner[k] = to; };
    if (!p.outside) geo.paint(f.geometry, apply);
    else {
      const inside = new Uint8Array(owner.length);
      geo.paint(f.geometry, k => { inside[k] = 1; });
      for (let k = 0; k < owner.length; k++) if (!inside[k]) apply(k);
    }
  }
}
for (const f of layer('lakes')) geo.paint(f.geometry, k => { owner[k] = 0; });

const tileCount = 16, textureSize = tileCount * 256;
const tiles = new Map();
const terrain = new Int16Array(owner.length);
const mercX = Array.from({length: map.cols}, (_, i) => ((wrap(geo.longitude(i)) + 180) / 360 * textureSize) | 0);
for (let y = 0; y < map.rows; y++) {
  const rad = geo.latitude(y) * Math.PI / 180;
  const py = Math.floor((1 - Math.asinh(Math.tan(rad)) / Math.PI) * textureSize / 2);
  for (let x = 0; x < map.cols; x++) {
    const k = y * map.cols + x;
    if (!owner[k]) continue;
    const px = mercX[x];
    const key = `${px >> 8}_${py >> 8}`;
    if (!tiles.has(key)) tiles.set(key, PNG.sync.read(readFileSync(join(input, 'tiles', key + '.png'))).data);
    const j = ((py & 255) * 256 + (px & 255)) * 4, tile = tiles.get(key);
    terrain[k] = Math.max(-499, Math.round(tile[j] * 256 + tile[j + 1] + tile[j + 2] / 256 - 32768));
  }
}
const crossings = straits.map(({name, ends, ports}) => {
  const sides = ends.map((point, i) => ({k: nearestOwned(owner, geo, map, ...point, 0, 18), port: ports[i]}));
  if (sides.some(({k}) => k < 0) || sides[0].k === sides[1].k) throw Error(`Missing distinct land for ${name}`);
  return {name, sides};
});
const {ids, provinces, adjacency, labels, capitals} =
  buildProvinces(owner, terrain, nations, layer('populated_places'), new Map(parse('names1936')), map, geo, crossings.flatMap(({sides}) => sides));
const straitLinks = {};
for (const {name, sides} of crossings) {
  const [a, b] = sides.map(({k}) => k);
  if (ids[a] === ids[b]) throw Error(`Strait ${name} shares a province`);
  const p = ids[a] - 1, q = ids[b] - 1;
  adjacency[p].add(q); adjacency[q].add(p);
  straitLinks[name] = [p, q];
}
const rivers = [];
for (const {geometry, properties} of layer('rivers_lake_centerlines')) {
  const rank = +attr(properties, 'SCALERANK') || 1;
  const width = Math.max(.5, 2.2 - rank * .2);
  const paths = geometry?.type === 'MultiLineString' ? geometry.coordinates : geometry?.type === 'LineString' ? [geometry.coordinates] : [];
  for (const line of paths) {
    let points = [];
    const flush = () => { if (points.length > 2) rivers.push([rank, width, points]); points = []; };
    for (const [lon, lat] of line) {
      const [x, z] = geo.point(lon, lat).map(v => +v.toFixed(1));
      if (geo.cell(lon, lat) < 0 || (points.length && Math.abs(x - points[points.length - 2]) > 1800)) flush();
      if (geo.cell(lon, lat) >= 0 && (x !== points[points.length - 2] || z !== points[points.length - 1])) points.push(x, z);
    }
    flush();
  }
}
const coasts = new Uint8Array(owner.length), bordersNear = new Uint8Array(owner.length);
function mark(a, b) {
  if (Boolean(owner[a]) !== Boolean(owner[b])) coasts[a] = coasts[b] = 1;
  if (owner[a] && owner[b] && owner[a] !== owner[b]) bordersNear[a] = bordersNear[b] = 1;
}
for (let k = 0; k < owner.length; k++) {
  if (k % map.cols < map.cols - 1) mark(k, k + 1);
  if (k + map.cols < owner.length) mark(k, k + map.cols);
}
const sea = geo.distance(coasts), borderDistance = geo.distance(bordersNear);

const tmp = mkdtempSync(join(tmpdir(), 'opengsg-world1936-'));
try {
  function writeTexture(name, values, blue) {
    const png = new PNG({width: map.cols, height: map.rows});
    for (let k = 0; k < values.length; k++) {
      const v = values[k], i = k * 4;
      png.data[i] = v >> 8;
      png.data[i + 1] = v & 255;
      png.data[i + 2] = blue(k);
      png.data[i + 3] = 255;
    }
    const file = join(tmp, 'texture.png');
    writeFileSync(file, PNG.sync.write(png, {colorType: 2}));
    execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-z', '6', file, '-o', join(out, name)]);
  }
  writeTexture(map.ids, ids, k => 128 + (owner[k] ? 1 : -1) * Math.min(127, sea[k] + 1));
  writeTexture(map.height, Uint16Array.from(terrain, n => n + 500), k => borderDistance[k]);
} finally {
  rmSync(tmp, {recursive: true, force: true});
}
writeFileSync(join(out, map.provinces),
  JSON.stringify({provinces, adjacency: adjacency.map(set => [...set].sort((a, b) => a - b)), rivers, labels, capitals, straitLinks}) + '\n');
console.log(JSON.stringify({provinces: provinces.length, capitals: Object.keys(capitals).length, rivers: rivers.length, straits: Object.keys(straitLinks), seconds: (Date.now() - started) / 1000}));
