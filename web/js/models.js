// Original placeholder models. Geometry and palettes are dedicated to the public domain under CC0 1.0.
import * as T from 'three';

export function buildMarker(kind) {
  const root = new T.Group();
  const olive = new T.MeshStandardMaterial({color: 0x77805b, roughness: 0.86});
  const dark = new T.MeshStandardMaterial({color: 0x343936, roughness: 0.92});
  const canvas = new T.MeshStandardMaterial({color: 0xafa183, roughness: 1});
  const box = (material, w, h, d, x, y, z) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  if (kind === 'infantry') {
    box(dark, .18, .72, .22, -.13, .36, 0);
    box(dark, .18, .72, .22, .13, .36, 0);
    box(olive, .48, .66, .32, 0, 1, 0);
    box(olive, .14, .5, .19, -.31, 1, .06);
    box(olive, .14, .5, .19, .31, 1, .06);
    box(canvas, .25, .24, .25, 0, 1.43, 0);
    const helmet = new T.Mesh(new T.SphereGeometry(.19, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), olive);
    helmet.position.y = 1.5;
    root.add(helmet);
  } else {
    const tank = kind === 'armour';
    const length = tank ? 3.3 : 2.9;
    for (const x of [-.83, .83]) {
      box(dark, .39, .43, tank ? length : 1.5, x, .23, tank ? 0 : -.57);
      for (const z of (tank ? [-1, 0, 1] : [.96])) {
        const wheel = new T.Mesh(new T.CylinderGeometry(.24, .24, .4, 8), dark);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, .24, z);
        root.add(wheel);
      }
    }
    box(olive, 1.52, .52, length * .91, 0, .53, 0);
    if (tank) {
      box(olive, 1, .43, 1.13, 0, .99, -.09);
      box(dark, .14, .14, 1.55, 0, 1.05, .86);
      box(olive, .23, .23, .37, 0, 1.05, 1.61);
    } else {
      box(canvas, 1.18, .42, 1.34, 0, .92, -.36);
      box(olive, 1.05, .34, .69, 0, .92, .75);
    }
  }
  return root;
}
