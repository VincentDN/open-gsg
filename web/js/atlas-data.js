const root = new URL('../../data/scenarios/world1936/', import.meta.url);

export async function readAtlasFile(file, kind = 'json') {
  const response = await fetch(new URL(file, root));
  if (!response.ok) throw Error(`World map asset ${file} returned HTTP ${response.status}`);
  return response[kind]();
}

async function decode(file, width, height) {
  const bitmap = await createImageBitmap(await readAtlasFile(file, 'blob'), {
    colorSpaceConversion: 'none', premultiplyAlpha: 'none',
  });
  try {
    if (bitmap.width !== width || bitmap.height !== height) throw Error(`Wrong dimensions for ${file}`);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    context.drawImage(bitmap, 0, 0);
    return new Uint8Array(context.getImageData(0, 0, width, height).data.buffer);
  } finally { bitmap.close(); }
}

export async function loadAtlas() {
  const scenario = await readAtlasFile('scenario.json');
  const {map} = scenario;
  const [nations, data, ids, height, ink] = await Promise.all([
    readAtlasFile(scenario.nations), readAtlasFile(map.provinces),
    decode(map.ids, map.cols, map.rows), decode(map.height, map.cols, map.rows),
    readAtlasFile('world1936.ink.webp', 'blob').then(blob => createImageBitmap(blob, {
      colorSpaceConversion: 'none', premultiplyAlpha: 'none',
    })).catch(() => null),
  ]);
  const scale = map.units_per_degree;
  const left = -180 * scale, right = 180 * scale;
  const top = -map.lat_top * scale, bottom = -map.lat_bottom * scale;
  const width = right - left, depth = bottom - top;
  const worldPoint = (lon, lat) => [((((lon - map.lon0 + 180) % 360) + 360) % 360 - 180) * scale, -lat * scale];
  function hit(x, z) {
    if (x < left || x >= right || z < top || z >= bottom) return -1;
    const col = Math.floor((x - left) / width * map.cols), row = Math.floor((z - top) / depth * map.rows);
    const k = (row * map.cols + col) * 4;
    return (ids[k] << 8 | ids[k + 1]) - 1;
  }
  return {scenario, nations, data, ids, height, ink, bounds: {left, right, top, bottom, width, depth}, hit, worldPoint};
}
