import {loadAtlas} from './atlas-data.js';
import {attachAtlasLabels} from './labels.js';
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
  <header class="atlas-header">
    <a class="atlas-brand" href="../">OpenGSG</a>
    <h1>World 1936</h1>
    <button type="button" id="atlas-change-nation" aria-label="Choose a nation">Choose a nation</button>
    <time datetime="1936-01-01">1 January 1936</time>
    <a href="../docs/game-design.html">Game Design Doc</a>
  </header>
  <div id="atlas-stage"><div id="atlas-status" role="status">Loading world map…</div></div>
  <div class="atlas-controls" aria-label="Map controls">
    <button type="button" data-zoom="1.5" aria-label="Zoom in">+</button>
    <button type="button" data-zoom=".6667" aria-label="Zoom out">−</button>
    <button type="button" id="atlas-reset">World view</button>
  </div>
  <output id="atlas-hover" hidden></output>`;
document.body.replaceChildren(shell);

const stage = shell.querySelector('#atlas-stage'), status = shell.querySelector('#atlas-status');
const [atlas] = await Promise.all([loadAtlas(), styled]);
const view = createAtlasView(stage, atlas);
const {canvas} = view;
const labels = attachAtlasLabels(stage, atlas, view);
const hover = shell.querySelector('#atlas-hover');
let drag;
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drag = {x: event.clientX, y: event.clientY};
  hover.hidden = true;
});
canvas.addEventListener('pointermove', ({clientX: x, clientY: y}) => {
  if (drag) {
    view.dragBy(x - drag.x, y - drag.y);
    drag = {x, y};
    return;
  }
  const id = atlas.hit(...view.worldPoint(x, y)), province = atlas.data.provinces[id];
  view.setHover(id);
  hover.hidden = !province;
  if (province) hover.textContent = `${province[0]} · ${atlas.nations[province[1]].name}`;
});
function stopDrag() { drag = undefined; }
canvas.addEventListener('pointerup', stopDrag);
canvas.addEventListener('pointercancel', stopDrag);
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
if (new URLSearchParams(location.search).has('check')) window.openGsgAtlasCheck = {atlas, view, labels};
attachNationPicker(shell, atlas, view);
view.onDraw(() => { status.hidden = true; canvas.dataset.ready = 'true'; });
