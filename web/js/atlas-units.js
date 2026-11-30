import {readAtlasFile} from './atlas-data.js';
import {createAtlasModels} from './atlas-models.js';
import {createRouter} from './route.js';

const PLATE_W = 69, PLATE_H = 26;
const distance = (x, z) => Math.hypot(x, z);
const format = new Intl.NumberFormat('en', {notation: 'compact', maximumFractionDigits: 1});

export async function attachAtlasUnits(stage, atlas, view, status, labels, dossier) {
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
  const models = createAtlasModels(view.scene, view);
  const selected = new Set(), route = createRouter(atlas);
  let screenPositions = new Map();
  const {left, width: worldWidth} = atlas.bounds;
  const fileTitle = dossier.querySelector('h2');
  const fileIcon = dossier.querySelector('use');
  const fileNation = dossier.querySelector('[data-unit-nation]');
  const fileStrength = dossier.querySelector('[data-strength]');
  const fileCount = dossier.querySelector('[data-count]');
  function updateDossier() {
    const selection = [...selected];
    const first = selection[0];
    dossier.hidden = !first;
    if (!first) return;
    fileTitle.textContent = selection.length === 1 ? first.name : 'Army Group';
    fileIcon.setAttribute('href', `img/icons.svg#i-${first.kind === 'infantry' ? 'helmet' : 'tank'}`);
    fileNation.textContent = first.nation.name;
    fileStrength.textContent = selection.reduce((total, army) => total + army.strength, 0).toLocaleString('en');
    fileCount.textContent = selection.length;
  }
  let player, camera, frame = 0, lastTime, notification;
  const wrapX = x => ((x - left) % worldWidth + worldWidth) % worldWidth + left;
  const deltaX = x => Math.abs(x) <= worldWidth / 2 ? x : x - Math.sign(x) * worldWidth;

  function say(message) {
    status.hidden = false;
    status.querySelector('span').textContent = message;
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
    screenPositions = new Map();
    models.clear();
    const showModels = zoom >= .78;
    if (!player) return;
    ctx.font = '700 13px Barlow, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const occupied = [];
    const labelBoxes = labels.visibleLabels();
    const friendly = units.filter(unit => unit.id === player);
    const foreign = zoom >= 1.45 ? units.filter(unit => unit.id !== player) : [];
    const offsets = [[0, 0], [0, -55], [0, 55], [-41, -32], [41, 32], [-76, 0], [76, 0], [-70, 45], [70, -45]];
    for (const unit of [...friendly, ...foreign]) {
      const [baseX, baseY] = screenPoint(unit.x, unit.z);
      if (baseX < -PLATE_W || baseX > width + PLATE_W || baseY < -PLATE_H || baseY > height + PLATE_H) continue;
      const tries = unit.id === player ? offsets : offsets.slice(0, 5);
      for (const [dx, dy] of tries) {
        const x = baseX + dx, y = baseY + dy + (showModels ? 36 : 0);
        const b = {left: x - PLATE_W / 2, right: x + PLATE_W / 2, top: y - PLATE_H / 2 - (showModels ? 53 : 0), bottom: y + PLATE_H / 2};
        if (b.top < 87 || b.bottom > height || b.left < 0 || b.right > width) continue;
        const collides = a => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        if (occupied.some(collides) || (unit.id !== player && labelBoxes.some(label =>
          label.left < b.right && label.right > b.left && label.top < b.bottom && label.bottom > y - PLATE_H / 2
        ))) continue;
        occupied.push(b);
        screenPositions.set(unit, [x, y]);
        break;
      }
    }
    for (const unit of [...foreign, ...friendly]) {
      if (!screenPositions.has(unit)) continue;
      const [x, y] = screenPositions.get(unit);
      const [baseX, baseY] = screenPoint(unit.x, unit.z);
      const modelY = y - (showModels ? 36 : 0);
      if (showModels) models.set(unit, x, modelY, zoom);
      if (x !== baseX || modelY !== baseY) {
        ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(x, modelY);
        ctx.strokeStyle = '#e1c388'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (selected.has(unit) && unit.path.length) {
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffdb94';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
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
      ctx.save();
      ctx.shadowColor = '#0a0e10e0';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#1a2022';
      ctx.fillRect(x - PLATE_W / 2 - 1, y - PLATE_H / 2 - 1, PLATE_W + 2, PLATE_H + 2);
      ctx.restore();
      ctx.fillStyle = unit.nation.color;
      ctx.fillRect(x - PLATE_W / 2, y - PLATE_H / 2, PLATE_W, PLATE_H);
      ctx.strokeStyle = selected.has(unit) ? '#ffe29f' : '#271e17';
      ctx.lineWidth = selected.has(unit) ? 3.5 : 2.5;
      ctx.strokeRect(x - PLATE_W / 2, y - PLATE_H / 2, PLATE_W, PLATE_H);
      ctx.fillStyle = '#172128';
      ctx.fillRect(x + 1, y - PLATE_H / 2 + 2, PLATE_W / 2 - 3, PLATE_H - 4);
      ctx.fillStyle = '#fff2da';
      ctx.fillText(format.format(unit.strength), x + 16, y + .5);
      ctx.strokeStyle = '#1b2428';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 26, y - 6, 21, 12);
      ctx.beginPath();
      if (unit.kind !== 'armour') {
        ctx.moveTo(x - 26, y - 6); ctx.lineTo(x - 5, y + 6);
        ctx.moveTo(x - 5, y - 6); ctx.lineTo(x - 26, y + 6);
      }
      if (unit.kind !== 'infantry') ctx.ellipse(x - 15.5, y, 6.2, 2.8, 0, 0, 2 * Math.PI);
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
    view.requestDraw();
    if (units.some(unit => unit.path.length && !unit.waiting)) frame = requestAnimationFrame(tick);
    else lastTime = undefined;
  }
  function setPlayer(nation) {
    player = nation.id;
    selected.clear();
    updateDossier();
    view.requestDraw();
  }
  function selectAt(x, y, add) {
    const hit = units.findLast(unit => {
      const screen = screenPositions.get(unit);
      if (unit.id !== player || !screen) return false;
      const [sx, sy] = screen;
      if (Math.abs(x - sx) > PLATE_W / 2) return false;
      return Math.abs(y - sy) <= PLATE_H / 2 || (camera.zoom >= .78 && Math.abs(y - (sy - 36)) <= 22);
    });
    if (!add) selected.clear();
    if (hit) {
      if (add && selected.has(hit)) selected.delete(hit);
      else selected.add(hit);
    }
    updateDossier();
    view.requestDraw();
  }
  function boxSelect(a, b) {
    const [left, right] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const [top, bottom] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
    for (const unit of units) {
      const screen = screenPositions.get(unit);
      if (unit.id !== player || !screen) continue;
      const [x, y] = screen;
      if (x >= left && x <= right && y >= top && y <= bottom) selected.add(unit);
    }
    updateDossier();
    view.requestDraw();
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

  return {visibleModels: models.visible, setPlayer, selectAt, boxSelect, order, units, screenPosition: unit => screenPositions.get(unit), selection: () => [...selected]};
}
