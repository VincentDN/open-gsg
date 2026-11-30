import {loadAtlas} from './atlas-data.js';
import {attachAtlasLabels} from './labels.js';
import {attachAtlasUnits} from './atlas-units.js';
import {attachNationPicker} from './picker.js';
import {createAtlasView} from './atlas-view.js';

document.title = 'World 1936 | OpenGSG';
const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = new URL('../atlas.css', import.meta.url);
const styled = new Promise((resolve, reject) => {
  style.addEventListener('load', resolve, {once: true});
  style.addEventListener('error', () => reject(Error('Could not load world map styles')), {once: true});
});
document.head.append(style);

const shell = document.createElement('main');
shell.id = 'atlas';
shell.innerHTML = `
  <nav class="module-nav" aria-label="OpenGSG">
    <a href="../">OpenGSG</a>
    <a href="../docs/game-design.html">Game Design Doc</a>
    <a href="../#demos">Play for Free</a>
    <a href="?scenario=poland1936">Poland 1936</a>
  </nav>
  <header class="topbar atlas-topbar">
    <div class="tb-left">
      <button type="button" id="atlas-change-nation" aria-label="Choose a nation">Choose a nation</button>
    </div>
    <div class="tb-centre">
      <h1>World 1936</h1>
      <time class="date" datetime="1936-01-01">1 January 1936</time>
    </div>
    <div class="tb-right"><span class="atlas-mode">Strategic Map</span></div>
  </header>
  <div id="atlas-stage"><div id="atlas-status" role="status">Loading world map…</div></div>
  <div class="atlas-controls" aria-label="Map controls">
    <button type="button" data-zoom="1.5" aria-label="Zoom in">+</button>
    <button type="button" data-zoom=".6667" aria-label="Zoom out">−</button>
    <button type="button" id="atlas-reset">World view</button>
  </div>
  <p class="atlas-help" id="atlas-help" hidden>Click to select · Shift-drag to group · Right-click to march</p>
  <output id="atlas-hover" hidden></output>
  <aside class="card" id="atlas-unit-file" aria-live="polite" hidden>
    <div class="card-head">
      <svg class="unit-emblem" aria-hidden="true"><use></use></svg>
      <div><h2></h2><p data-unit-nation></p></div>
    </div>
    <dl><dt>Strength</dt><dd data-strength></dd><dt>Selected</dt><dd data-count></dd></dl>
    <p class="card-hint">Right-click land to march. Shift-click or shift-drag to add units.</p>
  </aside>
  <div class="toast" id="atlas-order-status" role="status" hidden>
    <b class="tg-h">Field orders <i>Signal Corps</i></b><span></span>
  </div>
  <div id="atlas-box" hidden></div>`;
document.body.replaceChildren(shell);

const stage = shell.querySelector('#atlas-stage'), status = shell.querySelector('#atlas-status');
const [atlas] = await Promise.all([loadAtlas(), styled]);
const view = createAtlasView(stage, atlas);
const {canvas} = view;
const labels = attachAtlasLabels(stage, atlas, view);
const units = await attachAtlasUnits(stage, atlas, view, shell.querySelector('#atlas-order-status'), labels, shell.querySelector('#atlas-unit-file'));
const hover = shell.querySelector('#atlas-hover');
const box = shell.querySelector('#atlas-box');
let drag;
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drag = {x: event.clientX, y: event.clientY, start: {x: event.clientX, y: event.clientY}, box: event.shiftKey, moved: false};
  hover.hidden = true;
});
canvas.addEventListener('pointermove', ({clientX: x, clientY: y}) => {
  if (drag) {
    if (Math.hypot(x - drag.start.x, y - drag.start.y) > 4) drag.moved = true;
    if (drag.box && drag.moved) {
      box.hidden = false;
      Object.assign(box.style, {left: Math.min(drag.start.x, x) + 'px', top: Math.min(drag.start.y, y) + 'px',
        width: Math.abs(x - drag.start.x) + 'px', height: Math.abs(y - drag.start.y) + 'px'});
    } else if (drag.moved) view.dragBy(x - drag.x, y - drag.y);
    Object.assign(drag, {x, y});
    return;
  }
  const id = atlas.hit(...view.worldPoint(x, y)), province = atlas.data.provinces[id];
  view.setHover(id);
  hover.hidden = !province;
  if (province) hover.textContent = `${province[0]} · ${atlas.nations[province[1]].name}`;
});
function stopDrag() { drag = undefined; box.hidden = true; }
canvas.addEventListener('pointerup', event => {
  if (drag && event.button === 0) {
    if (drag.box && drag.moved) units.boxSelect(drag.start, {x: event.clientX, y: event.clientY});
    else if (!drag.moved) units.selectAt(event.clientX, event.clientY, event.shiftKey);
  }
  stopDrag();
});
canvas.addEventListener('pointercancel', stopDrag);
canvas.addEventListener('contextmenu', event => {
  event.preventDefault();
  units.order(event.clientX, event.clientY);
});
canvas.addEventListener('pointerleave', () => { hover.hidden = true; view.setHover(-1); });
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  view.zoomAt(Math.exp(-event.deltaY * .0015), event.clientX, event.clientY);
}, {passive: false});
const pan = {ArrowLeft: [48, 0], ArrowRight: [-48, 0], ArrowUp: [0, 48], ArrowDown: [0, -48]};
canvas.addEventListener('keydown', event => {
  const distance = pan[event.key];
  if (distance) view.dragBy(...distance);
  else if (['+', '='].includes(event.key)) view.zoomAt(1.5);
  else if (event.key === '-') view.zoomAt(1 / 1.5);
  else return;
  event.preventDefault();
});
for (const button of shell.querySelectorAll('[data-zoom]')) button.addEventListener('click', () => view.zoomAt(+button.dataset.zoom));
shell.querySelector('#atlas-reset').addEventListener('click', view.reset);
if (new URLSearchParams(location.search).has('check')) window.openGsgAtlasCheck = {atlas, view, labels, units};
attachNationPicker(shell, atlas, view, nation => {
  units.setPlayer(nation);
  shell.querySelector('#atlas-help').hidden = false;
});
view.onDraw(() => { status.hidden = true; canvas.dataset.ready = 'true'; });
view.requestDraw();
