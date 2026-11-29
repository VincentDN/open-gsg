import {readAtlasFile} from './atlas-data.js';
import {createRouter} from './route.js';

const PLATE_W = 58, PLATE_H = 22;
const distance = (x, z) => Math.hypot(x, z);
const format = new Intl.NumberFormat('en', {notation: 'compact', maximumFractionDigits: 1});

export async function attachAtlasUnits(stage, atlas, view, status) {
  const roster = await readAtlasFile('units.json');
  const nations = new Map(atlas.nations.map(n => [n.id, n]));
  const units = roster.map(([name, id, kind, lon, lat, strength]) => {
    const [x, z] = atlas.worldPoint(lon, lat);
    return {name, id, kind, x, z, strength, nation: nations.get(id), path: [], request: 0, waiting: false};
  });
  const layer = document.createElement('canvas');
  layer.className = 'atlas-units';
  layer.setAttribute('aria-hidden', 'true');
  stage.append(layer);
  const ctx = layer.getContext('2d');
  const selected = new Set(), route = createRouter(atlas);
  const {left, width: worldWidth} = atlas.bounds;
  let player, camera, frame = 0, lastTime, notification;
  const wrapX = x => ((x - left) % worldWidth + worldWidth) % worldWidth + left;
  const deltaX = x => Math.abs(x) <= worldWidth / 2 ? x : x - Math.sign(x) * worldWidth;

  function say(message) {
    status.hidden = false;
    status.textContent = message;
    clearTimeout(notification);
    notification = setTimeout(() => { status.hidden = true; }, 3500);
  }
  function paint() {
    if (!camera) return;
    const {width, height, zoom, screenPoint} = camera;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!player) return;
    ctx.font = '700 11px Barlow, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const unit of [...units.filter(n => n.id !== player), ...units.filter(n => n.id === player)]) {
      if (zoom < .75 && unit.id !== player) continue;
      const [x, y] = screenPoint(unit.x, unit.z);
      if (x < -PLATE_W || x > width + PLATE_W || y < -PLATE_H || y > height + PLATE_H) continue;
      if (selected.has(unit) && unit.path.length) {
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffdb94';
        ctx.beginPath();
        ctx.moveTo(x, y);
        let previous = unit.x;
        for (const point of unit.path) {
          const next = screenPoint(...point);
          if (Math.abs(point[0] - previous) > worldWidth / 2) ctx.moveTo(...next);
          else ctx.lineTo(...next);
          previous = point[0];
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#111b22';
      ctx.fillRect(x - PLATE_W / 2 + 1, y - PLATE_H / 2 + 2, PLATE_W, PLATE_H);
      ctx.fillStyle = unit.nation.color;
      ctx.fillRect(x - PLATE_W / 2, y - PLATE_H / 2, PLATE_W, PLATE_H);
      ctx.strokeStyle = selected.has(unit) ? '#ffe29f' : '#271e17';
      ctx.lineWidth = selected.has(unit) ? 2 : 1;
      ctx.strokeRect(x - PLATE_W / 2, y - PLATE_H / 2, PLATE_W, PLATE_H);
      ctx.fillStyle = '#172128';
      ctx.fillRect(x + 1, y - PLATE_H / 2 + 2, PLATE_W / 2 - 3, PLATE_H - 4);
      ctx.fillStyle = '#fff2da';
      ctx.fillText(format.format(unit.strength), x + 15, y + .25);
      ctx.strokeStyle = '#1b2428';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 22, y - 5, 17, 10);
      ctx.beginPath();
      if (unit.kind !== 'armour') {
        ctx.moveTo(x - 22, y - 5); ctx.lineTo(x - 5, y + 5);
        ctx.moveTo(x - 5, y - 5); ctx.lineTo(x - 22, y + 5);
      }
      if (unit.kind !== 'infantry') ctx.ellipse(x - 13.5, y, 5.5, 2.2, 0, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }
  view.onDraw(snapshot => { camera = snapshot; paint(); });
  function tick(now) {
    frame = 0;
    const dt = lastTime === undefined ? 0 : Math.min(.08, (now - lastTime) / 1000);
    lastTime = now;
    for (const unit of units) {
      if (unit.waiting || !unit.path.length) continue;
      let remaining = dt * 48;
      while (remaining > 0 && unit.path.length) {
        const [x, z] = unit.path[0], dx = deltaX(x - unit.x), dz = z - unit.z;
        const span = distance(dx, dz);
        if (span <= remaining) {
          unit.x = x; unit.z = z; unit.path.shift(); remaining -= span;
        } else {
          unit.x = wrapX(unit.x + dx / span * remaining);
          unit.z += dz / span * remaining;
          remaining = 0;
        }
      }
    }
    paint();
    if (units.some(unit => unit.path.length && !unit.waiting)) frame = requestAnimationFrame(tick);
    else lastTime = undefined;
  }
  function setPlayer(nation) {
    player = nation.id;
    selected.clear();
    paint();
  }
  function selectAt(x, y, add) {
    const hit = units.findLast(unit => {
      if (unit.id !== player) return false;
      const [sx, sy] = view.screenPoint(unit.x, unit.z);
      return Math.abs(x - sx) <= PLATE_W / 2 && Math.abs(y - sy) <= PLATE_H / 2;
    });
    if (!add) selected.clear();
    if (hit) {
      if (add && selected.has(hit)) selected.delete(hit);
      else selected.add(hit);
    }
    paint();
  }
  function boxSelect(a, b) {
    const [left, right] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const [top, bottom] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
    for (const unit of units) {
      if (unit.id !== player) continue;
      const [x, y] = view.screenPoint(unit.x, unit.z);
      if (x >= left && x <= right && y >= top && y <= bottom) selected.add(unit);
    }
    paint();
  }
  async function order(x, y) {
    if (!selected.size) return;
    const target = view.worldPoint(x, y);
    if (atlas.hit(...target) < 0) { say('No land route'); return; }
    const orders = [...selected].map(unit => {
      unit.waiting = true;
      return [unit, ++unit.request];
    });
    let accepted = 0;
    // Compute one route at a time to bound memory when ordering groups.
    for (const [unit, request] of orders) {
      if (unit.request !== request) continue;
      const path = await route([unit.x, unit.z], target, () => unit.request === request);
      if (unit.request !== request) continue;
      unit.waiting = false;
      if (path) { unit.path = path; accepted++; }
    }
    if (!orders.some(([unit, request]) => unit.request === request)) return;
    if (!frame) frame = requestAnimationFrame(tick);
    say(accepted ? 'March order issued' : 'No land route');
  }

  return {setPlayer, selectAt, boxSelect, order, units, selection: () => [...selected]};
}
