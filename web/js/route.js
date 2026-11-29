class MinHeap {
  items = [];
  push(node, score) {
    const next = {node, score}, heap = this.items;
    let index = heap.length;
    heap.push(next);
    while (index) {
      const parent = (index - 1) >> 1;
      if (heap[parent].score <= score) break;
      heap[index] = heap[parent]; index = parent;
    }
    heap[index] = next;
  }
  pop() {
    const heap = this.items, first = heap[0], last = heap.pop();
    if (!heap.length || !last) return first;
    let index = 0;
    while (index * 2 + 1 < heap.length) {
      let child = index * 2 + 1;
      if (child + 1 < heap.length && heap[child + 1].score < heap[child].score) child++;
      if (heap[child].score >= last.score) break;
      heap[index] = heap[child]; index = child;
    }
    heap[index] = last;
    return first;
  }
}

async function search(start, end, visit, estimate, active) {
  const queue = new MinHeap(), distance = new Map([[start, 0]]), parent = new Map();
  queue.push(start, estimate(start));
  let visited = 0;
  while (queue.items.length) {
    if (++visited % 4096 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (!active()) return null;
    }
    const {node, score} = queue.pop(), cost = distance.get(node);
    if (score > cost + estimate(node) + 1e-8) continue;
    if (node === end) {
      const path = [end];
      while (path.at(-1) !== start) path.push(parent.get(path.at(-1)));
      return path.reverse();
    }
    visit(node, (neighbor, length) => {
      const next = cost + length;
      if (next >= (distance.get(neighbor) ?? Infinity)) return;
      parent.set(neighbor, node);
      distance.set(neighbor, next);
      queue.push(neighbor, next + estimate(neighbor));
    });
  }
  return null;
}

export function createRouter(atlas) {
  const {cols, rows} = atlas.scenario.map;
  const {left, top, width, depth} = atlas.bounds;
  const sx = width / cols, sz = depth / rows;
  const {provinces, adjacency, straitLinks} = atlas.data;
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const stepCost = steps.map(([dx, dy]) => Math.hypot(dx * sx, dy * sz));
  const provinceAt = k => k < 0 ? -1 : (atlas.ids[k * 4] << 8 | atlas.ids[k * 4 + 1]) - 1;
  function cellAt([x, z]) {
    const col = Math.floor((x - left) / sx), row = Math.floor((z - top) / sz);
    return col < 0 || row < 0 || col >= cols || row >= rows ? -1 : row * cols + col;
  }
  const cellPoint = k => [left + (k % cols + .5) * sx, top + (Math.floor(k / cols) + .5) * sz];
  const distance = ([x, z], [a, b]) => Math.hypot(Math.min(Math.abs(x - a), width - Math.abs(x - a)), z - b);
  const provincePoints = provinces.map(p => [p[2], p[3]]);
  const crossings = new Map();
  for (const [a, b] of Object.values(straitLinks)) {
    const u = cellAt(provincePoints[a]), v = cellAt(provincePoints[b]);
    if (provinceAt(u) !== a || provinceAt(v) !== b) continue;
    if (!crossings.has(u)) crossings.set(u, []);
    if (!crossings.has(v)) crossings.set(v, []);
    crossings.get(u).push(v); crossings.get(v).push(u);
  }

  async function route(start, target, active = () => true) {
    const from = cellAt(start), to = cellAt(target), a = provinceAt(from), b = provinceAt(to);
    if (a < 0 || b < 0) return null;
    const estimate = p => distance(provincePoints[p], provincePoints[b]);
    const provincesInRoute = await search(a, b, (p, next) => {
      for (const q of adjacency[p]) next(q, distance(provincePoints[p], provincePoints[q]));
    }, estimate, active);
    if (!provincesInRoute || !active()) return null;
    const corridor = new Set(provincesInRoute.flatMap(p => [p, ...adjacency[p]]));
    const targetCell = cellPoint(to);
    const cellDistance = k => distance(cellPoint(k), targetCell);
    const solve = restrict => search(from, to, (k, next) => {
      const x = k % cols, y = Math.floor(k / cols);
      for (const [i, [dx, dy]] of steps.entries()) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || xx >= cols || yy < 0 || yy >= rows) continue;
        const candidate = yy * cols + xx, owner = provinceAt(candidate);
        if (owner < 0 || (restrict && !corridor.has(owner))) continue;
        // Prevent a diagonal from cutting a water corner.
        if (dx && dy && (provinceAt(k + dx) < 0 || provinceAt(k + dy * cols) < 0)) continue;
        next(candidate, stepCost[i]);
      }
      for (const across of crossings.get(k) ?? []) next(across, distance(cellPoint(k), cellPoint(across)));
    }, cellDistance, active);
    let cells = await solve(true);
    if (!cells && active()) cells = await solve(false);
    if (!cells || !active()) return null;
    const waypoints = [];
    for (const [i, k] of cells.entries()) {
      const previous = cells[i - 1], next = cells[i + 1];
      if (i === 0 || i === cells.length - 1 || k - previous !== next - k || crossings.has(k)) waypoints.push(cellPoint(k));
    }
    waypoints.push(target);
    return waypoints;
  }

  return route;
}
