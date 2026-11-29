// Paint rivers and labels onto the Poland slice's overlay texture.
import * as T from 'three';
import {WORLD, PROVINCES, NATIONS, RIVERS, nationAt} from './world.js';

function nationLabels(g, px, pz, zoom) {
  const C = 240, R = Math.round(C * WORLD.d / WORLD.w), owner = new Int16Array(C * R);
  const xAt = i => ((i + 0.5) / C - 0.5) * WORLD.w;
  const zAt = j => ((j + 0.5) / R - 0.5) * WORLD.d;
  for (let k = 0; k < owner.length; k++) owner[k] = nationAt(xAt(k % C), zAt(Math.floor(k / C)));
  const pieces = [];
  for (let k = 0; k < owner.length; k++) {
    const nation = owner[k];
    if (nation < 0) continue;
    const stack = [k];
    let count = 0, sumX = 0, sumZ = 0;
    owner[k] = -1;
    while (stack.length) {
      const cell = stack.pop(), i = cell % C, j = Math.floor(cell / C);
      count++; sumX += xAt(i); sumZ += zAt(j);
      for (const q of [i > 0 ? cell - 1 : -1, i < C - 1 ? cell + 1 : -1, cell - C, cell + C]) {
        if (owner[q] === nation) { owner[q] = -1; stack.push(q); }
      }
    }
    if (count >= 40) pieces.push({nation, count, x: sumX / count, z: sumZ / count});
  }
  g.textAlign = 'center';
  g.fillStyle = 'rgba(236,240,230,.82)';
  g.strokeStyle = 'rgba(10,14,14,.55)';
  for (const {nation, count, x, z} of pieces) {
    const label = NATIONS[nation];
    if (label.id === 'OTH') continue;
    const name = (label.id === 'GER' && x > 0 ? 'East Prussia' : label.name).toUpperCase();
    const size = T.MathUtils.clamp(Math.sqrt(count) * WORLD.w / C * zoom / name.length, 23, 88);
    g.font = `600 ${size}px Oswald, sans-serif`;
    g.strokeText(name, px(x), pz(z));
    g.fillText(name, px(x), pz(z));
  }
}

export async function buildOverlay() {
  await Promise.allSettled([document.fonts.load('600 40px Oswald'), document.fonts.load('20px Barlow')]);
  const canvas = document.createElement('canvas');
  const zoom = 4096 / WORLD.w;
  const px = x => (x + WORLD.w / 2) * zoom, pz = z => (z + WORLD.d / 2) * zoom;
  canvas.width = 4096;
  canvas.height = Math.round(WORLD.d * zoom);
  const g = canvas.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(40,74,96,.8)';
  for (const [width, points] of RIVERS) {
    g.beginPath();
    for (let k = 0; k < points.length; k += 2) (k ? g.lineTo : g.moveTo).call(g, px(points[k]), pz(points[k + 1]));
    g.lineWidth = 1.2 + Math.min(4, width * 1.6);
    g.stroke();
  }
  g.lineWidth = 4;
  g.textBaseline = 'middle';
  g.font = '17px Barlow, sans-serif';
  g.strokeStyle = 'rgba(15,18,17,.6)';
  g.fillStyle = '#efe9d8';
  for (const {name, x, z, seat} of PROVINCES) {
    if (!seat || Math.abs(x) > WORLD.w / 2 - 20 || Math.abs(z) > WORLD.d / 2 - 20) continue;
    g.fillRect(px(x) - 4, pz(z) - 4, 8, 8);
    g.strokeText(name, px(x) + 8, pz(z));
    g.fillText(name, px(x) + 8, pz(z));
  }
  nationLabels(g, px, pz, zoom);
  return new T.CanvasTexture(canvas);
}
