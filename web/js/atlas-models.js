import * as T from 'three';
import {buildMarker} from './models.js';

export function createAtlasModels(scene, view) {
  const light = new T.DirectionalLight(0xffebcb, 2.4);
  light.position.set(-280, 950, -410);
  scene.add(light, new T.HemisphereLight(0xe3ecf0, 0x373a32, 1.8));

  const infantry = new T.Group();
  const soldier = buildMarker('infantry');
  for (const [x, z, yaw] of [[-.38, .22, -.1], [.02, -.28, .12], [.42, .20, .24]]) {
    const model = soldier.clone();
    model.position.set(x, 0, z);
    model.rotation.y = yaw;
    infantry.add(model);
  }
  const templates = {infantry, armour: buildMarker('armour'), mechanized: buildMarker('mech')};
  const markers = new Map();
  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = 64;
  const ctx = shadow.getContext('2d');
  const fade = ctx.createRadialGradient(32, 30, 9, 32, 32, 32);
  fade.addColorStop(0, '#000c');
  fade.addColorStop(.43, '#0009');
  fade.addColorStop(1, '#0000');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const shadowMaterial = new T.MeshBasicMaterial({map: new T.CanvasTexture(shadow), transparent: true, depthWrite: false});
  const shadowGeometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  function set(unit, x, y, zoom) {
    let root = markers.get(unit);
    if (!root) {
      root = new T.Group();
      const skin = templates[unit.kind].clone();
      skin.rotation.x = .48;
      skin.position.y = .20;
      root.add(skin);
      const under = new T.Mesh(shadowGeometry, shadowMaterial);
      under.scale.set(unit.kind === 'infantry' ? 2.6 : 3.9, 1, unit.kind === 'infantry' ? 2.5 : 4.0);
      under.position.set(.30, .06, .24);
      root.add(under);
      markers.set(unit, root);
      scene.add(root);
    }
    const [wx, wz] = view.worldPoint(x, y);
    root.position.set(wx, .16, wz);
    const size = Math.min(50, Math.max(32, 30 + zoom * 5));
    root.scale.setScalar(size / zoom / (unit.kind === 'infantry' ? 1.5 : 3.9));
    const goal = unit.path[0];
    if (goal && Math.hypot(goal[0] - unit.x, goal[1] - unit.z) > .025) {
      root.rotation.y = Math.atan2(goal[0] - unit.x, goal[1] - unit.z);
    } else if (!root.visible) root.rotation.y = .65;
    root.visible = true;
  }

  return {
    clear() { for (const marker of markers.values()) marker.visible = false; },
    set,
    visible: () => [...markers.values()].filter(marker => marker.visible).length,
  };
}
