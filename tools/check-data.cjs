const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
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
