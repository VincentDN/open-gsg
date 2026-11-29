import * as T from 'three';
import {NATIONS, heightAt, lonlat} from './world.js';

// The slice's illustrative starting positions and strengths.
const roster = [
  ['Armia Pomorze', 'armour', 'POL', 18.25, 53.3, 3120],
  ['Armia Poznań', 'mech', 'POL', 17.15, 52.3, 2480],
  ['Armia Modlin', 'infantry', 'POL', 20.5, 52.9, 1960],
  ['Armia Łódź', 'armour', 'POL', 19.1, 51.5, 2870],
  ['Armia Kraków', 'mech', 'POL', 19.5, 50.35, 2650],
  ['Armia Karpaty', 'infantry', 'POL', 22.5, 49.65, 1540],
  ['KOP Wilno Brigade', 'infantry', 'POL', 25.7, 54.45, 910],
  ['Armia Prusy', 'armour', 'POL', 20.4, 51.75, 3400],
  ['Heeresgruppe Nord', 'armour', 'GER', 20.6, 53.95, 4210],
  ['4. Armee', 'mech', 'GER', 16.6, 53.75, 2950],
  ['Heeresgruppe Süd', 'armour', 'GER', 17.4, 51.05, 4630],
  ['8. Armee', 'infantry', 'GER', 16.15, 51.75, 2100],
  ['Belorussian Front', 'armour', 'SOV', 28.3, 53.8, 5120],
  ['Kiev Special District', 'armour', 'SOV', 28.1, 50.2, 4870],
  ['3rd Army', 'mech', 'SOV', 28.8, 55.1, 2760],
  ['5th Army', 'infantry', 'SOV', 28.1, 51.6, 2330],
];
export const UNITS = [];
export const PLAYER = 'POL';
const ground = (x, z) => Math.max(0, heightAt(x, z)) * 0.45 + 2;

function counter(kind, color, strength, selected) {
  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 60;
  const g = canvas.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 144, 60);
  g.strokeStyle = selected ? '#ffd577' : '#252925';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 140, 56);
  g.strokeStyle = g.fillStyle = '#151918';
  g.lineWidth = 2.5;
  g.strokeRect(10, 16, 42, 28);
  g.beginPath();
  if (kind !== 'armour') {
    g.moveTo(10, 16); g.lineTo(52, 44);
    g.moveTo(52, 16); g.lineTo(10, 44);
  }
  if (kind !== 'infantry') {
    g.moveTo(44, 30);
    g.ellipse(31, 30, 13, 7, 0, 0, Math.PI * 2);
  }
  g.stroke();
  g.font = '700 25px Barlow, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(strength.toLocaleString('en-GB'), 96, 30);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function buildUnits(scene) {
  const routeMaterial = new T.LineDashedMaterial({color: 0xf2c46b, dashSize: 8, gapSize: 6, depthTest: false});
  for (const [name, kind, nation, lon, lat, strength] of roster) {
    const [x, z] = lonlat(lon, lat);
    const {color} = NATIONS.find(n => n.id === nation);
    const textures = [false, true].map(selected => counter(kind, color, strength, selected));
    const plate = new T.Sprite(new T.SpriteMaterial({map: textures[0], depthTest: false}));
    const path = new T.Line(new T.BufferGeometry(), routeMaterial);
    const unit = {name, nation, strength, x, z, textures, plate, path, target: null};
    plate.userData.unit = unit;
    plate.renderOrder = 6;
    path.renderOrder = 4;
    path.frustumCulled = false;
    path.visible = false;
    scene.add(path, plate);
    UNITS.push(unit);
  }
}
export function setSelected(u, selected) { u.plate.material.map = u.textures[Number(selected)]; }
export function order(u, x, z) {
  u.target = {x, z};
  u.path.geometry.setFromPoints([new T.Vector3(u.x, ground(u.x, u.z), u.z), new T.Vector3(x, ground(x, z), z)]);
  u.path.computeLineDistances();
  u.path.visible = true;
}
export function updateUnits(dt, zoom) {
  for (const u of UNITS) {
    if (u.target) {
      const {x, z} = u.target, distance = Math.hypot(x - u.x, z - u.z);
      const fraction = distance ? Math.min(1, 60 * dt / distance) : 1;
      u.x += (x - u.x) * fraction;
      u.z += (z - u.z) * fraction;
      if (fraction === 1) {
        u.target = null;
        u.path.visible = false;
      } else {
        const p = u.path.geometry.attributes.position;
        p.setXYZ(0, u.x, ground(u.x, u.z), u.z);
        p.needsUpdate = true;
        u.path.computeLineDistances();
      }
    }
    u.plate.position.set(u.x, ground(u.x, u.z), u.z);
    u.plate.scale.set(zoom * 2.4, zoom, 1);
  }
}
