const {readdirSync, readFileSync} = require('node:fs');
const {join} = require('node:path');
const {attr} = require('./world1936-provinces.cjs');

function rasterOwnership(map, nations, geo, src, layer) {
  const json = file => JSON.parse(readFileSync(file, 'utf8'));
  const parse = name => readFileSync(join(src, name + '.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(row => row.split(','));
  const nationIndex = new Map(nations.map(({id}, i) => [id, i + 1]));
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
  return owner;
}

module.exports = {rasterOwnership};
