const radians = Math.PI / 180;
const wrap = x => ((x + 180) % 360 + 360) % 360 - 180;

function makeRaster({cols, rows, lon0, lat_top: top, lat_bottom: bottom, units_per_degree: scale}) {
  const lonStep = 360 / cols, latStep = (top - bottom) / rows;
  const longitude = x => wrap(lon0 - 180 + (x + .5) * lonStep);
  const latitude = y => top - (y + .5) * latStep;
  const point = (lon, lat) => [wrap(lon - lon0) * scale, -lat * scale];
  const cell = (lon, lat) => {
    const x = Math.floor((wrap(lon - lon0) + 180) / lonStep);
    const y = Math.floor((top - lat) / latStep);
    return y < 0 || y >= rows ? -1 : y * cols + x;
  };

  function polygon(rings, visit) {
    for (const shift of [-cols, 0, cols]) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const edges = [];
      for (const ring of rings) {
        let previous;
        for (const [lon, lat] of ring) {
          let x = (wrap(lon - lon0) + 180) / lonStep - .5 + shift;
          const y = (top - lat) / latStep - .5;
          if (previous) {
            while (x - previous[0] > cols / 2) x -= cols;
            while (x - previous[0] < -cols / 2) x += cols;
            if (y !== previous[1]) edges.push([previous[0], previous[1], x, y]);
          }
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
          previous = [x, y];
        }
      }
      if (maxX < 0 || minX > cols - 1) continue;
      for (let y = Math.max(0, Math.ceil(minY)); y <= Math.min(rows - 1, Math.floor(maxY)); y++) {
        const crossings = [];
        for (const [x1, y1, x2, y2] of edges) {
          if ((y1 <= y) !== (y2 <= y)) crossings.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
        }
        crossings.sort((a, b) => a - b);
        for (let i = 1; i < crossings.length; i += 2) {
          const left = Math.max(0, Math.ceil(crossings[i - 1]));
          const right = Math.min(cols - 1, Math.floor(crossings[i]));
          for (let x = left; x <= right; x++) visit(y * cols + x);
        }
      }
    }
  }

  function paint(geometry, visit) {
    if (geometry?.type === 'Polygon') polygon(geometry.coordinates, visit);
    if (geometry?.type === 'MultiPolygon') for (const rings of geometry.coordinates) polygon(rings, visit);
  }

  function distance(seeds) {
    const result = Uint8Array.from(seeds, seed => seed ? 0 : 255);
    for (let k = 0; k < result.length; k++) {
      if (k % cols) result[k] = Math.min(result[k], result[k - 1] + 2);
      if (k >= cols) result[k] = Math.min(result[k], result[k - cols] + 2);
    }
    for (let k = result.length - 1; k >= 0; k--) {
      if (k % cols < cols - 1) result[k] = Math.min(result[k], result[k + 1] + 2);
      if (k + cols < result.length) result[k] = Math.min(result[k], result[k + cols] + 2);
    }
    return result;
  }

  return {longitude, latitude, point, cell, paint, distance,
    cellArea: y => 111.195 ** 2 * lonStep * latStep * Math.cos(latitude(y) * radians)};
}

module.exports = {makeRaster, wrap};
