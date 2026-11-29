const attr = (p, key) => p[key] ?? p[key.toUpperCase()] ?? p[key.toLowerCase()];
const sq = (x1, y1, x2, y2) => (x1 - x2) ** 2 + (y1 - y2) ** 2;

function nearestOwned(owner, geo, map, lon, lat, nation = 0, radius = 24) {
  const start = geo.cell(lon, lat);
  if (start < 0) return -1;
  const matches = k => owner[k] && (!nation || nation === owner[k]);
  if (matches(start)) return start;
  const x = start % map.cols, y = Math.floor(start / map.cols);
  let best = -1, distance = Infinity;
  for (let i = Math.max(0, y - radius); i <= Math.min(map.rows - 1, y + radius); i++) {
    for (let j = Math.max(0, x - radius); j <= Math.min(map.cols - 1, x + radius); j++) {
      const k = i * map.cols + j;
      const d = sq(j, i, x, y);
      if (d < distance && matches(k)) { best = k; distance = d; }
    }
  }
  return best;
}

function buildProvinces(owner, heights, countries, places, names, map, geo, ports) {
  const {cols, rows} = map;
  const slots = countries.map(() => []);
  const areas = new Float64Array(countries.length);
  const first = new Int32Array(countries.length).fill(-1);
  const towns = countries.map(() => []);
  const capitals = {};
  let total = 0;
  for (let y = 0; y < rows; y++) {
    const area = geo.cellArea(y);
    for (let x = 0; x < cols; x++) {
      const k = y * cols + x, index = owner[k] - 1;
      if (index < 0) continue;
      areas[index] += area;
      total += area;
      if (first[index] < 0) first[index] = k;
    }
  }
  for (const feature of places) {
    if (feature.geometry?.type !== 'Point') continue;
    const [lon, lat] = feature.geometry.coordinates;
    const k = nearestOwned(owner, geo, map, lon, lat, 0, 2);
    if (k < 0) continue;
    const name = attr(feature.properties, 'NAME');
    const alias = attr(feature.properties, 'NAMEASCII');
    if (name) towns[owner[k] - 1].push({
      k, name: names.get(name) ?? names.get(alias) ?? name,
      rank: +attr(feature.properties, 'SCALERANK') || 0,
      pop: +attr(feature.properties, 'POP_MAX') || 0,
    });
  }

  const provinces = [];
  const seatCells = [];
  const add = (index, k, name, capital) => {
    const x = k % cols, y = Math.floor(k / cols);
    const [wx, wz] = geo.point(geo.longitude(x), geo.latitude(y));
    const terrain = heights[k] > 1300 ? 'mountain' : heights[k] > 450 ? 'hill' : 'plain';
    provinces.push([name, index, +wx.toFixed(3), +wz.toFixed(3), capital, terrain]);
    seatCells.push(k);
    slots[index].push(provinces.length);
    if (capital) capitals[countries[index].id] = provinces.length - 1;
  };
  const represented = areas.filter(Boolean).length;
  for (const [i, nation] of countries.entries()) {
    if (first[i] < 0) {
      if (nation.selectable) throw Error(`No land for ${nation.id}`);
      continue;
    }
    const candidates = towns[i].sort((a, b) => a.rank - b.rank || b.pop - a.pop || a.k - b.k);
    const cap = nearestOwned(owner, geo, map, ...nation.capital, i + 1);
    if (nation.selectable && cap < 0) throw Error(`No land near the capital of ${nation.id}`);
    // Foreign administrative seats are out of bounds for some dependencies.
    const firstSeat = cap >= 0 ? cap : candidates[0]?.k ?? first[i];
    const nearestTown = candidates.reduce((best, town) => {
      const d = k => sq(firstSeat % cols, Math.floor(firstSeat / cols), k % cols, Math.floor(k / cols));
      return !best || d(town.k) < d(best.k) ? town : best;
    }, null);
    add(i, firstSeat, nearestTown && Math.abs(firstSeat - nearestTown.k) < cols * 4 ? nearestTown.name : nation.name, nation.selectable);
    for (const {k, port} of ports) {
      if (owner[k] === i + 1 && !slots[i].some(id => seatCells[id - 1] === k)) add(i, k, port, false);
    }
    const quota = 1 + Math.floor(areas[i] / total * (1550 - represented));
    for (const candidate of candidates) {
      if (slots[i].length >= quota) break;
      const k = candidate.k;
      if (slots[i].some(id => {
        const a = seatCells[id - 1];
        return sq(a % cols, Math.floor(a / cols), k % cols, Math.floor(k / cols)) < 64;
      })) continue;
      add(i, k, candidate.name, false);
    }
  }

  // A nearest-seat assignment within each owner gives the baked Voronoi provinces.
  const ids = new Uint16Array(owner.length);
  for (let k = 0; k < owner.length; k++) {
    if (!owner[k]) continue;
    const x = k % cols, y = Math.floor(k / cols);
    let best = Infinity;
    for (const id of slots[owner[k] - 1]) {
      const a = seatCells[id - 1];
      const d = sq(x, y, a % cols, Math.floor(a / cols));
      if (d < best) { best = d; ids[k] = id; }
    }
  }
  const adjacency = provinces.map(() => new Set());
  const link = (a, b) => {
    if (!a || !b || a === b) return;
    adjacency[a - 1].add(b - 1);
    adjacency[b - 1].add(a - 1);
  };
  for (let k = 0; k < ids.length; k++) {
    if (k % cols < cols - 1) link(ids[k], ids[k + 1]);
    if (k + cols < ids.length) link(ids[k], ids[k + cols]);
  }
  const labels = slots.flatMap((ids, nation) => {
    if (!ids.length) return [];
    const province = provinces[ids[Math.floor(ids.length / 3)] - 1];
    return [[nation, province[2], province[3], Math.max(10, Math.min(68, Math.sqrt(areas[nation]) / 46))]];
  });
  return {ids, provinces, adjacency, labels, capitals};
}

module.exports = {attr, nearestOwned, buildProvinces};
