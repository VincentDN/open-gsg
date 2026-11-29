import * as T from 'three';
import {WORLD, PROVINCES, NATIONS, loadWorld, provinceAt} from './world.js';
import {buildMap} from './map.js';
import {buildOverlay} from './overlay.js';
import {UNITS, PLAYER, buildUnits, setSelected, order, updateUnits} from './units.js';

const byId = id => document.getElementById(id);
const scenarioId = new URLSearchParams(location.search).get('scenario') ?? 'poland1936';
if (scenarioId !== 'poland1936') throw new Error('Only the Poland 1936 slice is available.');
const {grid, scenario} = await loadWorld(new URL('../../data/scenarios/poland1936/scenario.json', import.meta.url));
byId('scenario').textContent = scenario.title;
const overlay = await buildOverlay();
overlay.flipY = false;
await Promise.allSettled([document.fonts.load('700 25px Barlow')]);

const renderer = new T.WebGLRenderer({antialias: true});
const canvas = renderer.domElement;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(32, 1, 10, 20000);
const cam = {x: -20, z: 30, dist: 1850, want: 1850};
const MIN = 260, MAX = 2300;
const clamp = T.MathUtils.clamp;
scene.background = new T.Color('#0c0e0e');
byId('stage').append(canvas);
const uniforms = buildMap(scene, grid, overlay);
buildUnits(scene);
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
function placeCamera() {
  const pitch = 0.92 + 0.32 * (cam.dist - MIN) / (MAX - MIN);
  cam.x = clamp(cam.x, 80 - WORLD.w / 2, WORLD.w / 2 - 80);
  cam.z = clamp(cam.z, 80 - WORLD.d / 2, WORLD.d / 2 - 80);
  camera.position.set(cam.x, Math.sin(pitch) * cam.dist, cam.z + Math.cos(pitch) * cam.dist);
  camera.lookAt(cam.x, 0, cam.z);
  camera.updateMatrixWorld();
}
const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
const aim = (x, y) => ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
function groundAt(x, y) {
  aim(x, y);
  return ray.ray.intersectPlane(plane, new T.Vector3());
}
function unitAt(x, y) {
  aim(x, y);
  return ray.intersectObjects(UNITS.map(u => u.plate))[0]?.object.userData.unit;
}
function screen(point) {
  const p = point.clone().project(camera);
  return {x: (p.x + 1) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2};
}
const selected = new Set(), panel = byId('selection');
function select(units, extend) {
  if (!extend) selected.clear();
  for (const u of units) selected.add(u);
  for (const u of UNITS) setSelected(u, selected.has(u));
  panel.hidden = !selected.size;
  panel.textContent = [...selected].map(u => `${u.name} · ${u.strength.toLocaleString('en-GB')}`).join(' / ');
}
const status = byId('status'), tip = byId('tip'), box = byId('box');
let drag, anchor;
canvas.oncontextmenu = e => e.preventDefault();
canvas.onpointerdown = e => {
  if (e.button === 2 && selected.size) {
    const p = groundAt(e.clientX, e.clientY);
    status.hidden = !!p && provinceAt(p.x, p.z) >= 0;
    status.textContent = 'No land route';
    if (status.hidden) for (const u of selected) order(u, p.x, p.z);
  }
  if (e.button !== 0 || drag) return;
  canvas.setPointerCapture(e.pointerId);
  const {clientX: x, clientY: y} = e;
  drag = {id: e.pointerId, x, y, camX: cam.x, camZ: cam.z, start: groundAt(x, y), box: e.shiftKey, moved: false};
};
const bounds = (x, y) => ({
  left: Math.min(drag.x, x), top: Math.min(drag.y, y),
  width: Math.abs(drag.x - x), height: Math.abs(drag.y - y),
});
canvas.onpointermove = ({clientX: x, clientY: y, pointerId}) => {
  if (drag) {
    if (drag.id !== pointerId) return;
    drag.moved ||= Math.hypot(x - drag.x, y - drag.y) > 4;
    if (drag.moved && drag.box) {
      box.hidden = false;
      for (const [key, value] of Object.entries(bounds(x, y))) box.style[key] = `${value}px`;
    } else if (drag.moved && drag.start) {
      canvas.classList.add('dragging');
      Object.assign(cam, {x: drag.camX, z: drag.camZ});
      placeCamera();
      const p = groundAt(x, y);
      if (p) { cam.x += drag.start.x - p.x; cam.z += drag.start.z - p.z; placeCamera(); }
    }
    tip.hidden = true;
    return;
  }
  const u = unitAt(x, y), p = groundAt(x, y), id = p ? provinceAt(p.x, p.z) : -1;
  const province = PROVINCES[id];
  uniforms.uHover.value = u ? -1 : id;
  tip.textContent = u ? u.name : province ? `${province.name} · ${NATIONS[province.nation].name}` : '';
  tip.hidden = !tip.textContent;
  if (!tip.hidden) Object.assign(tip.style, {left: `${Math.min(x + 14, innerWidth - tip.offsetWidth - 6)}px`,
    top: `${Math.min(y + 14, innerHeight - tip.offsetHeight - 6)}px`});
};
function clearDrag() { drag = null; box.hidden = true; canvas.classList.remove('dragging'); }
canvas.onpointerup = ({button, pointerId, clientX: x, clientY: y}) => {
  if (button !== 0 || drag?.id !== pointerId) return;
  if (drag.box && drag.moved) {
    const {left, top, width, height} = bounds(x, y);
    select(UNITS.filter(u => {
      const p = screen(u.plate.position);
      return u.nation === PLAYER && p.x >= left && p.x <= left + width && p.y >= top && p.y <= top + height;
    }), true);
  } else if (!drag.moved) {
    const u = unitAt(x, y), p = groundAt(x, y);
    status.hidden = true;
    if (u?.nation === PLAYER && drag.box && selected.has(u)) selected.delete(u);
    else if (u?.nation === PLAYER && drag.box) selected.add(u);
    select(u?.nation === PLAYER && !drag.box ? [u] : [], drag.box);
    uniforms.uSel.value = !u && p ? provinceAt(p.x, p.z) : -1;
  }
  clearDrag();
};
canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) clearDrag(); };
canvas.onpointerleave = () => { tip.hidden = true; uniforms.uHover.value = -1; };
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const {clientX: x, clientY: y} = e;
  anchor = {x, y, point: groundAt(x, y)};
  cam.want = clamp(cam.want * Math.exp(e.deltaY * 0.0012), MIN, MAX);
}, {passive: false});
addEventListener('keydown', e => { if (e.key === 'Escape') select([]); });
addEventListener('blur', clearDrag);
addEventListener('resize', resize);
resize();
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (Math.abs(cam.want - cam.dist) > 0.5) {
    cam.dist += (cam.want - cam.dist) * Math.min(1, dt * 9);
    placeCamera();
    const p = anchor?.point && groundAt(anchor.x, anchor.y);
    if (p) { cam.x += anchor.point.x - p.x; cam.z += anchor.point.z - p.z; }
  }
  placeCamera();
  updateUnits(dt, cam.dist * 0.011);
  uniforms.uTime.value = clock.elapsedTime;
  renderer.render(scene, camera);
  if (!canvas.dataset.ready) { canvas.dataset.ready = 'true'; status.hidden = true; }
});
if (new URLSearchParams(location.search).has('check')) {
  window.openGsgCheck = {
    cam, units: UNITS,
    unitScreen: i => screen(UNITS[i].plate.position),
    mapScreen: (x, z) => screen(new T.Vector3(x, 0, z)),
  };
}
