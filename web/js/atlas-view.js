import * as T from 'three';

function texture(bytes, w, h) {
  const result = new T.DataTexture(bytes, w, h, T.RGBAFormat);
  result.needsUpdate = true;
  return result;
}

const vertexShader = `
varying vec2 grid;
void main() {
  grid = vec2(uv.x, 1.0 - uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragmentShader = `
uniform sampler2D provinces, elevation, palette;
uniform vec2 cell;
uniform float paletteH, cellPixels, hoverId;
varying vec2 grid;
vec3 bytes(sampler2D tex, vec2 uv) { return floor(texture2D(tex, uv).rgb * 255.0 + 0.5); }
float number(vec3 v) { return 256.0 * v.r + v.g; }
void main() {
  vec3 p = bytes(provinces, grid);
  float id = number(p), coast = abs(p.b - 128.0) * .5;
  if (id < .5) {
    gl_FragColor = vec4(mix(vec3(.23,.38,.43), vec3(.09,.18,.24), min(coast / 14.0, 1.0)), 1.0);
    return;
  }
  vec3 h = bytes(elevation, grid);
  vec3 ink = texture2D(palette, vec2((mod(id, 256.0) + .5) / 256.0, (floor(id / 256.0) + .5) / paletteH)).rgb;
  float relief = clamp((number(bytes(elevation, grid + cell)) - number(bytes(elevation, grid - cell))) / 1500.0, -.22, .22);
  vec3 color = mix(vec3(.82,.77,.64), ink, .74) + relief + smoothstep(1000.0, 4100.0, number(h)) * .09;
  if (cellPixels > 1.25) {
    float east = number(bytes(provinces, grid + vec2(cell.x, 0.0)));
    float south = number(bytes(provinces, grid + vec2(0.0, cell.y)));
    if (id != east || id != south) color *= 1.0 - smoothstep(1.25, 5.0, cellPixels) * .18;
  }
  float shore = 1.0 - smoothstep(.25, 1.5, coast);
  float boundary = 1.0 - smoothstep(0.0, 4.0, h.b);
  color *= 1.0 - max(shore * .22, boundary * .38);
  if (id == hoverId) color = mix(color, vec3(.98,.84,.57), .24);
  gl_FragColor = vec4(color, 1.0);
}`;

export function createAtlasView(stage, atlas) {
  const {bounds, data, nations, scenario} = atlas;
  const {cols, rows} = scenario.map;
  const paletteH = Math.ceil((1 + data.provinces.length) / 256);
  const colors = new Uint8Array(256 * paletteH * 4);
  for (const [i, province] of data.provinces.entries()) {
    const nation = nations[province[1]], rgb = Number.parseInt(nation.color.slice(1), 16);
    const paper = [209, 196, 166];
    for (const [channel, shift] of [16, 8, 0].entries()) {
      const value = (rgb >> shift) & 255;
      colors[(i + 1) * 4 + channel] = nation.selectable ? value : Math.round(value * .65 + paper[channel] * .35);
    }
    colors[(i + 1) * 4 + 3] = 255;
  }

  const renderer = new T.WebGLRenderer({antialias: false, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'World map. Drag or use the arrow keys to pan. Scroll or use plus and minus to zoom.');
  stage.prepend(canvas);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 2500);
  camera.up.set(0, 0, -1);
  const scene = new T.Scene();
  scene.background = new T.Color('#182631');
  const uniforms = {
    provinces: {value: texture(atlas.ids, cols, rows)}, elevation: {value: texture(atlas.height, cols, rows)},
    palette: {value: texture(colors, 256, paletteH)}, paletteH: {value: paletteH},
    cell: {value: new T.Vector2(1 / cols, 1 / rows)}, cellPixels: {value: 1}, hoverId: {value: -1},
  };
  const mesh = new T.Mesh(new T.PlaneGeometry(bounds.width, bounds.depth).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({vertexShader, fragmentShader, uniforms}));
  const centerZ = (bounds.top + bounds.bottom) / 2;
  mesh.position.z = centerZ;
  scene.add(mesh);

  let w, h, minimum = 1, zoom = 1, cx = 0, cz = centerZ, repaint = 0, animation = 0;
  const listeners = new Set();
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const screenPoint = (x, z) => [w / 2 + (x - cx) * zoom, h / 2 + (z - cz) * zoom];
  const worldPoint = (x, y) => [cx + (x - w / 2) / zoom, cz + (y - h / 2) / zoom];
  function draw() {
    repaint = 0;
    const dx = w / (2 * zoom), dz = h / (2 * zoom);
    cx = dx * 2 >= bounds.width ? 0 : clamp(cx, bounds.left + dx, bounds.right - dx);
    cz = dz * 2 >= bounds.depth ? centerZ : clamp(cz, bounds.top + dz, bounds.bottom - dz);
    camera.left = -dx; camera.right = dx; camera.top = dz; camera.bottom = -dz;
    camera.position.set(cx, 1600, cz);
    camera.lookAt(cx, 0, cz);
    camera.updateProjectionMatrix();
    uniforms.cellPixels.value = zoom * bounds.width / cols;
    renderer.render(scene, camera);
    for (const fn of listeners) fn({width: w, height: h, zoom, minimum, screenPoint, worldPoint});
  }
  function requestDraw() { if (!repaint) repaint = requestAnimationFrame(draw); }
  function resize() {
    const old = minimum;
    w = stage.clientWidth; h = stage.clientHeight;
    minimum = Math.min(w / bounds.width, h / bounds.depth);
    zoom = clamp(zoom * minimum / old, minimum, 22);
    renderer.setSize(w, h);
    requestDraw();
  }
  function dragBy(x, y) {
    cancelAnimationFrame(animation);
    cx -= x / zoom; cz -= y / zoom;
    requestDraw();
  }
  function zoomAt(factor, x = w / 2, y = h / 2) {
    cancelAnimationFrame(animation);
    const [wx, wz] = worldPoint(x, y);
    zoom = clamp(zoom * factor, minimum, 22);
    cx = wx - (x - w / 2) / zoom; cz = wz - (y - h / 2) / zoom;
    requestDraw();
  }
  function reset() {
    cancelAnimationFrame(animation);
    cx = 0; cz = centerZ; zoom = minimum;
    requestDraw();
  }
  function flyTo(x, z, nextZoom) {
    cancelAnimationFrame(animation);
    const start = performance.now(), ox = cx, oz = cz, ozm = zoom;
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 650;
    function tick(now) {
      const t = Math.min(1, (now - start) / duration), ease = t * t * (3 - 2 * t);
      cx = ox + (x - ox) * ease; cz = oz + (z - oz) * ease;
      zoom = ozm * (clamp(nextZoom, minimum, 22) / ozm) ** ease;
      requestDraw();
      if (t < 1) animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
  }
  const setHover = id => {
    if (uniforms.hoverId.value === id + 1) return;
    uniforms.hoverId.value = id + 1;
    requestDraw();
  };
  new ResizeObserver(resize).observe(stage);
  resize();
  reset();
  return {canvas, draw, requestDraw, reset, zoomAt, dragBy, flyTo, setHover, screenPoint, worldPoint,
    state: () => ({x: cx, z: cz, zoom, minimum}),
    onDraw(fn) { listeners.add(fn); return () => listeners.delete(fn); }};
}
