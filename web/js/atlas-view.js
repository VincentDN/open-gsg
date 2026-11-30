import * as T from 'three';
import {GLSL_NOISE} from './map-noise.js';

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
uniform sampler2D provinces, elevation, palette, inkMap;
uniform vec2 cell, paperSize;
uniform float paletteH, hoverId, useInk, inkStep;
varying vec2 grid;
${GLSL_NOISE}

float provinceId(vec2 uv) {
  vec2 bytes = floor(texture2D(provinces, uv).rg * 255.0 + 0.5);
  return dot(bytes, vec2(256.0, 1.0));
}
float heightAt(vec2 uv) {
  return dot(texture2D(elevation, uv).rg, vec2(65280.0, 255.0)) - 500.0;
}
vec3 seaPaint(vec2 p, float coast, float px) {
  float dep = max(0.0, -coast);
  float wash = fbm3(p * .034 + 3.0);
  float whitecaps = fbm3(p * .67 + vec2(wash * 2.0, 0.0));
  float shelf = (1.0 - smoothstep(1.5, 13.0, dep + 3.5 * (wash - .5)));
  vec3 sea = mix(vec3(.065,.103,.133), vec3(.15,.225,.266), wash * .85);
  sea = mix(sea, vec3(.46,.56,.60), shelf * (.19 + .47 * smoothstep(.34, .72, whitecaps)));
  float contour = 1.0 - smoothstep(.23, .23 + px, abs(dep - 7.0 - (wash - .5) * 2.0));
  float wave = 1.0 - smoothstep(.035, .035 + px * .17, abs(fract(p.y * .47 + whitecaps * .52) - .5));
  wave *= smoothstep(.47, .67, vn(vec2(p.x * .27, p.y * .41)));
  sea += vec3(.12,.15,.17) * (contour * .44 + shelf * wave * .38);
  return sea;
}
void main() {
  vec2 p = grid * paperSize;
  float px = max(length(fwidth(p)), .035);
  vec3 distances = texture2D(inkMap, grid).rgb * 255.0;
  float id = provinceId(grid);
  float coast = useInk > .5 ? (distances.r - 128.0) * inkStep : (texture2D(provinces, grid).b * 255.0 - 128.0) * cell.x * paperSize.x * .5;
  float paperGrain = vn(p * 3.1);
  float wobble = (vn(p * 1.47) - .5) * .14;
  float shore = coast + wobble;
  float land = smoothstep(-px * .45, px * .45, shore);
  if (land <= .001) {
    gl_FragColor = vec4(seaPaint(p, shore, px), 1.0);
    return;
  }
  // Recover the adjacent land color where a detailed coast extends beyond a routing cell.
  if (id < .5) {
    id = max(max(provinceId(grid + vec2(cell.x, 0)), provinceId(grid - vec2(cell.x, 0))),
             max(provinceId(grid + vec2(0, cell.y)), provinceId(grid - vec2(0, cell.y))));
  }
  vec2 entry = vec2((mod(id,256.0)+.5)/256.0, (floor(id/256.0)+.5)/paletteH);
  vec3 ink = texture2D(palette, entry).rgb;
  float grain = fbm3(p * .29);
  float hx = heightAt(grid + vec2(cell.x,0)) - heightAt(grid - vec2(cell.x,0));
  float hz = heightAt(grid + vec2(0,cell.y)) - heightAt(grid - vec2(0,cell.y));
  float relief = dot(normalize(vec3(-hx, 1200.0, -hz)), normalize(vec3(-.65, .9, -.58)));
  float mountains = smoothstep(500.0, 3000.0, heightAt(grid));
  vec3 col = mix(ink, vec3(.64,.61,.54), .33) * (.85 + .14 * grain + .05 * paperGrain);
  col *= .89 + relief * .18;
  col = mix(col, vec3(.72,.71,.65), mountains * (.12 + .22 * grain));
  float forest = smoothstep(.52,.7,fbm3(p*.085)) * (1.0 - mountains);
  col *= 1.0 - forest * (.10 + paperGrain * .13);
  float nationEdge = useInk > .5 ? distances.g * inkStep : texture2D(elevation,grid).b * 255.0 * cell.x * paperSize.x * .5;
  float provinceEdge = useInk > .5 ? distances.b * inkStep : 9.0;
  float border = 1.0 - smoothstep(.21, .21 + px * .72, nationEdge + wobble);
  float district = (1.0 - smoothstep(.07, .07 + px * .6, provinceEdge + wobble)) * (1.0 - smoothstep(.7, 2.0, px));
  col *= 1.0 - max(border * .63, district * .33);
  float rim = 1.0 - smoothstep(.18, .18 + px * .8, abs(shore));
  col = mix(col, vec3(.055,.09,.093), rim * .76);
  if (id == hoverId) col = mix(col, vec3(.86,.77,.57), .17);
  if (land < .999) col = mix(seaPaint(p, shore, px), col, land);
  gl_FragColor = vec4(col,1.0);
}`;

export function createAtlasView(stage, atlas) {
  const {bounds, data, nations, scenario} = atlas;
  const {cols, rows} = scenario.map;
  const paletteH = Math.ceil((1 + data.provinces.length) / 256);
  const colors = new Uint8Array(256 * paletteH * 4);
  for (const [i, province] of data.provinces.entries()) {
    const nation = nations[province[1]], rgb = new T.Color(nation.color);
    const paper = [153, 139, 111];
    for (const [channel, color] of [rgb.r, rgb.g, rgb.b].entries()) {
      const value = color * 255;
      colors[(i + 1) * 4 + channel] = nation.selectable ? value : Math.round(value * .65 + paper[channel] * .35);
    }
    colors[(i + 1) * 4 + 3] = 255;
  }

  const renderer = new T.WebGLRenderer({antialias: false, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'World map. Drag or use the arrow keys to pan. Scroll or use plus and minus to zoom.');
  stage.prepend(canvas);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 2500);
  camera.up.set(0, 0, -1);
  const scene = new T.Scene();
  scene.background = new T.Color('#171c1c');
  const elevation = texture(atlas.height, cols, rows);
  elevation.minFilter = elevation.magFilter = T.LinearFilter;
  const inkReady = Boolean(atlas.ink && atlas.ink.width <= renderer.capabilities.maxTextureSize);
  const ink = inkReady ? new T.Texture(atlas.ink) : elevation;
  if (inkReady) {
    ink.flipY = false;
    ink.generateMipmaps = false;
    ink.minFilter = ink.magFilter = T.LinearFilter;
    ink.needsUpdate = true;
  } else atlas.ink?.close();
  const uniforms = {
    provinces: {value: texture(atlas.ids, cols, rows)}, elevation: {value: elevation},
    inkMap: {value: ink}, useInk: {value: inkReady ? 1 : 0}, inkStep: {value: inkReady ? bounds.width / (atlas.ink.width * 3) : 1},
    palette: {value: texture(colors, 256, paletteH)}, paletteH: {value: paletteH},
    cell: {value: new T.Vector2(1 / cols, 1 / rows)}, paperSize: {value: new T.Vector2(bounds.width, bounds.depth)}, hoverId: {value: -1},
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
    for (const fn of listeners) fn({width: w, height: h, zoom, minimum, screenPoint, worldPoint});
    renderer.render(scene, camera);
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
  return {canvas, scene, inkReady, draw, requestDraw, reset, zoomAt, dragBy, flyTo, setHover, screenPoint, worldPoint,
    state: () => ({x: cx, z: cz, zoom, minimum}),
    onDraw(fn) { listeners.add(fn); return () => listeners.delete(fn); }};
}
