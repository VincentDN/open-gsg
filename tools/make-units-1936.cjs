const {readFileSync, writeFileSync} = require('node:fs');
const {join} = require('node:path');
const dir = join(__dirname, '..', 'data', 'scenarios', 'world1936');
const read = name => JSON.parse(readFileSync(join(dir, name), 'utf8'));
const {map} = read('scenario.json');
const nations = read('nations.json'), {provinces, capitals} = read(map.provinces);
const great = new Map(Object.entries({GBR: 185000, FRA: 260000, GER: 250000, ITA: 220000, SOV: 520000, JPN: 230000, USA: 155000}));
const middle = new Map(Object.entries({POL: 125000, CSR: 90000, ROM: 85000, YUG: 90000, ESP: 82000, TUR: 90000, CHI: 215000, BRA: 63000, ARG: 48000}));
const units = [];
for (const [index, nation] of nations.entries()) {
  if (!nation.selectable) continue;
  const count = great.has(nation.id) ? 6 : middle.has(nation.id) ? 4 : 2;
  const strength = great.get(nation.id) ?? middle.get(nation.id) ?? 18500;
  const capital = capitals[nation.id];
  if (!provinces[capital]) throw Error(`Missing starting seat for ${nation.id}`);
  const seats = [provinces[capital], ...provinces.filter((p, i) => i !== capital && p[1] === index)].slice(0, count);
  for (const [i, [, , x, z]] of seats.entries()) {
    const kind = great.has(nation.id) && i === 2 ? 'armour' : great.has(nation.id) && i === 3 ? 'mechanized' : 'infantry';
    const name = i === 0 ? 'Capital District' : `${i + 1}${i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'} ${kind === 'infantry' ? 'Infantry' : kind === 'armour' ? 'Armoured' : 'Mechanized'} Army`;
    const lon = ((((map.lon0 + x / map.units_per_degree + 180) % 360) + 360) % 360) - 180;
    units.push([name, nation.id, kind, +lon.toFixed(5), +(-z / map.units_per_degree).toFixed(5),
      Math.round(strength * (1.2 - .08 * i) / count / 100) * 100]);
  }
}
// Strengths are illustrative scenario values.
writeFileSync(join(dir, 'units.json'), '[\n' + units.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n');
