const assert = require('node:assert/strict');
const {existsSync, readFileSync, readdirSync, statSync} = require('node:fs');
const {join} = require('node:path');

const scenarios = join(__dirname, '..', 'data', 'scenarios');
const nations = JSON.parse(readFileSync(join(scenarios, 'world1936', 'nations.json'), 'utf8'));
const poland = JSON.parse(readFileSync(join(scenarios, 'poland1936', 'scenario.json'), 'utf8'));
const playableKinds = new Set(['sovereign', 'dominion', 'puppet']);
const dependentKinds = new Set(['colony', 'mandate', 'protectorate', 'condominium']);

assert(Array.isArray(nations), 'nations.json must be an array');
const byId = new Map();
let selectable = 0;
for (const nation of nations) {
  const {id, name, long, capital, color, kind, ruler} = nation;
  assert.match(id, /^[A-Z]{3}$/, 'IDs must consist of three uppercase letters');
  assert(!byId.has(id), `Duplicate nation ID ${id}`);
  for (const label of [name, long]) {
    assert(typeof label === 'string' && label.trim(), `${id} needs both names`);
  }
  assert.match(color, /^#[0-9a-f]{6}$/i, `${id} needs a six-digit hex color`);
  assert(Array.isArray(capital) && capital.length === 2 && capital.every(Number.isFinite), `${id} needs [longitude, latitude]`);
  assert(Math.abs(capital[0]) <= 180 && Math.abs(capital[1]) <= 90, `${id} has an out-of-range capital`);
  assert(playableKinds.has(kind) || dependentKinds.has(kind), `${id} has an unknown kind`);
  assert.equal(nation.selectable, playableKinds.has(kind), `${id} has inconsistent selectability`);
  if (nation.selectable) {
    assert.equal(ruler, undefined, `${id} must omit the ruler field`);
    selectable++;
  }
  byId.set(id, nation);
}
assert(selectable >= 70 && selectable <= 80, `Expected about 75 selectable nations, got ${selectable}`);
for (const nation of nations.filter(nation => !nation.selectable)) {
  const ruler = byId.get(nation.ruler);
  assert(ruler?.selectable, `${nation.id} must reference a selectable ruler`);
  assert.equal(nation.color, ruler.color, `${nation.id} must use its ruler's base color`);
}
for (const nation of poland.nations.filter(nation => nation.id !== 'OTH')) {
  assert.equal(byId.get(nation.id)?.color, nation.color, `${nation.id} must keep its Poland scenario color`);
}

console.log(JSON.stringify({scenario: 'world1936', nations: nations.length, selectable, dependencies: nations.length - selectable, roster: 'pass'}));

function readTable(filename, header) {
  const [columns, ...rows] = readFileSync(join(scenarios, 'world1936', 'src', filename), 'utf8').trim().split(/\r?\n/);
  assert.equal(columns, header, `Invalid ${filename} header`);
  const width = header.split(',').length;
  const entries = rows.map(row => row.split(','));
  assert(entries.every(row => row.length === width && row.every(cell => cell.trim())), `Malformed ${filename} row`);
  assert.equal(new Set(entries.map(([key]) => key)).size, entries.length, `Duplicate ${filename} key`);
  return entries;
}

const owners = readTable('owners.csv', 'ne_admin0_iso,nation_id');
const overrides = readTable('admin1-overrides.csv', 'ne_admin1_code,nation_id,note');
const names = readTable('names1936.csv', 'modern_name,name_1936');
assert.equal(owners.length, 258, 'Expected Natural Earth 5.1.2 country coverage');
for (const [code, owner] of owners) {
  assert.match(code, /^[A-Z0-9]{3}$/, 'Invalid country key');
  assert(byId.has(owner) || (owner === 'EXCLUDED' && code === 'ATA'), `Unknown owner ${owner} for ${code}`);
}
assert.equal(new Map(owners).get('ATA'), 'EXCLUDED');
for (const [code, owner] of overrides) {
  assert.match(code, /^(?:[A-Z]{3}-\d+|[A-Z]{2}-[A-Z0-9]+)$/, 'Invalid admin-1 key');
  assert(byId.has(owner), `Unknown owner ${owner} for ${code}`);
}
assert(names.length > 0, 'The period names table is empty');
console.log(JSON.stringify({countries: owners.length, overrides: overrides.length, periodNames: names.length, ownership: 'pass'}));

const borderDir = join(scenarios, 'world1936', 'src', 'borders');
if (existsSync(borderDir)) {
  const files = readdirSync(borderDir).filter(file => file.endsWith('.geojson'));
  const ownerKeys = new Set(owners.map(([code]) => code));
  let polygons = 0;
  let retained = 0;
  for (const file of files) {
    const collection = JSON.parse(readFileSync(join(borderDir, file), 'utf8'));
    assert.equal(collection.type, 'FeatureCollection', file);
    assert(collection.features.length > 0, file);
    for (const feature of collection.features) {
      assert.equal(feature.type, 'Feature', file);
      const {source, note, nation_id: id, admin0, from, outside} = feature.properties;
      assert.equal(new URL(source).protocol, 'https:', file);
      assert(typeof note === 'string' && note.trim(), file);
      if (feature.geometry === null) { retained++; continue; }
      assert(byId.has(id), `${file} references an unknown nation`);
      assert(admin0?.length && admin0.every(code => ownerKeys.has(code)), `${file} has an invalid modern clip`);
      assert(!from || (from.length && from.every(id => byId.has(id))), `${file} has an invalid ownership clip`);
      assert(outside === undefined || outside === true, file);
      assert.equal(feature.geometry.type, 'Polygon', file);
      assert.equal(feature.geometry.coordinates.length, 1, file);
      const [ring] = feature.geometry.coordinates;
      assert(ring.length >= 4 && ring.every(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90), file);
      assert.deepEqual(ring[0], ring.at(-1), `${file} has an open ring`);
      const area = ring.slice(1).reduce((a, [x, y], i) => a + ring[i][0] * y - ring[i][1] * x, 0);
      assert(area > 0, `${file} must have a counterclockwise non-degenerate outer ring`);
      polygons++;
    }
  }
  assert.equal(files.length, 15);
  assert.equal(retained, 2);
  console.log(JSON.stringify({borderFiles: files.length, polygons, retainedBaselines: retained, borders: 'pass'}));
}

const world = join(scenarios, 'world1936');
if (existsSync(join(world, 'scenario.json'))) {
  const {map, straits} = JSON.parse(readFileSync(join(world, 'scenario.json'), 'utf8'));
  const worldData = JSON.parse(readFileSync(join(world, map.provinces), 'utf8'));
  const {provinces, adjacency, capitals, straitLinks} = worldData;
  assert(provinces.length >= 700 && provinces.length <= 1600, 'Unexpected province count');
  assert.equal(adjacency.length, provinces.length);
  const seen = new Set();
  for (const [i, [name, nation, x, z, seat, terrain]] of provinces.entries()) {
    assert(typeof name === 'string' && name.length, `Unnamed province ${i}`);
    assert(Number.isInteger(nation) && nations[nation], `Invalid owner for province ${i}`);
    assert(Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) <= 180 * map.units_per_degree, `Invalid position ${i}`);
    assert(z >= -map.lat_top * map.units_per_degree && z <= -map.lat_bottom * map.units_per_degree, `Invalid latitude ${i}`);
    assert(typeof seat === 'boolean' && ['plain', 'hill', 'mountain'].includes(terrain), `Invalid province metadata ${i}`);
    assert.equal(new Set(adjacency[i]).size, adjacency[i].length, `Duplicate adjacency in province ${i}`);
    seen.add(nation);
    for (const neighbor of adjacency[i]) {
      assert(Number.isInteger(neighbor) && neighbor !== i && adjacency[neighbor]?.includes(i), `Invalid adjacency ${i} to ${neighbor}`);
    }
  }
  for (const [i, nation] of nations.entries()) {
    if (!nation.selectable) continue;
    assert(seen.has(i), `Missing province for ${nation.id}`);
    const capital = provinces[capitals[nation.id]];
    assert(capital?.[1] === i && capital[4], `Invalid capital for ${nation.id}`);
  }
  for (const {name} of straits) {
    const [a, b] = straitLinks[name] ?? [];
    assert(adjacency[a]?.includes(b), `Invalid strait ${name}`);
  }
  const textures = [map.ids, map.height];
  for (const file of textures) {
    const header = readFileSync(join(world, file)).subarray(0, 16);
    assert.equal(header.toString('ascii', 0, 4), 'RIFF');
    assert.equal(header.toString('ascii', 8), 'WEBPVP8L', `${file} must be lossless WebP`);
  }
  const inkFile = join(world, 'world1936.ink.webp');
  if (existsSync(inkFile)) {
    const image = readFileSync(inkFile);
    assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8L');
    assert.equal(image[20], 0x2f);
    const bits = image.readUInt32LE(21);
    assert.equal((bits & 0x3fff) + 1, map.cols * 2);
    assert.equal(((bits >>> 14) & 0x3fff) + 1, map.rows * 2);
    textures.push('world1936.ink.webp');
  }
  const bytes = ['scenario.json', 'nations.json', map.provinces, ...textures]
    .reduce((sum, file) => sum + statSync(join(world, file)).size, 0);
  assert(bytes < 12_000_000, 'Browser map data exceeds 12 MB');
  console.log(JSON.stringify({provinces: provinces.length, capitals: Object.keys(capitals).length, straitLinks: Object.keys(straitLinks).length, bytes, bake: 'pass'}));
}

const armiesFile = join(world, 'units.json');
if (existsSync(armiesFile)) {
  const units = JSON.parse(readFileSync(armiesFile, 'utf8')), count = new Map(), names = new Set();
  for (const [name, id, kind, lon, lat, strength] of units) {
    assert(typeof name === 'string' && name.trim() && byId.get(id)?.selectable, 'Invalid army name or nation');
    assert(!names.has(id + ':' + name), `Duplicate army ${id} ${name}`);
    names.add(id + ':' + name);
    assert(['infantry', 'armour', 'mechanized'].includes(kind), 'Unknown army type');
    assert(Number.isFinite(lon) && Math.abs(lon) <= 180 && Number.isFinite(lat) && lat >= -56 && lat <= 78, 'Invalid army coordinates');
    assert(Number.isInteger(strength) && strength > 0, 'Invalid illustrative army strength');
    count.set(id, (count.get(id) ?? 0) + 1);
  }
  assert.equal(count.size, selectable, 'Every selectable nation needs a starting army');
  assert([...count.values()].every(n => n > 0 && n <= 6), 'Expected one to six armies per nation');
  console.log(JSON.stringify({armies: units.length, nations: count.size, startingArmies: 'pass'}));
}
