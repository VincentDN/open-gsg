const riverBounds = points => {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    left = Math.min(left, points[i]); right = Math.max(right, points[i]);
    top = Math.min(top, points[i + 1]); bottom = Math.max(bottom, points[i + 1]);
  }
  return {left, right, top, bottom};
};

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

export function attachAtlasLabels(stage, atlas, view) {
  const canvas = document.createElement('canvas');
  canvas.className = 'atlas-labels';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const context = canvas.getContext('2d');
  const rivers = atlas.data.rivers.map(([rank, width, points]) => ({rank, width, points, bounds: riverBounds(points)}));
  const nations = atlas.data.labels.map(([country, x, z, size]) => ({country, x, z, size}))
    .sort((a, b) => b.size - a.size);
  const provinces = atlas.data.provinces.map(([name, , x, z, capital]) => ({name, x, z, capital}))
    .sort((a, b) => Number(b.capital) - Number(a.capital));
  let boxes = [], lastKey;

  function paint({width, height, zoom, screenPoint, worldPoint}) {
    const origin = worldPoint(0, 0), far = worldPoint(width, height);
    const key = [width, height, zoom, ...origin].join('/');
    if (lastKey === key) return;
    lastKey = key;

    const pixelRatio = Math.min(devicePixelRatio, 1.5);
    if (canvas.width !== Math.round(width * pixelRatio) || canvas.height !== Math.round(height * pixelRatio)) {
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
    }
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    const extent = {left: origin[0] - 2, top: origin[1] - 2, right: far[0] + 2, bottom: far[1] + 2};
    context.globalAlpha = clamp(.40 + zoom * .17, .40, .88);
    context.strokeStyle = '#467b92';
    context.lineJoin = context.lineCap = 'round';
    const rankLimit = zoom < .55 ? 2 : zoom < 1.6 ? 4 : zoom < 3 ? 7 : Infinity;
    for (const river of rivers) {
      if (river.rank > rankLimit || river.bounds.left > extent.right || river.bounds.right < extent.left ||
          river.bounds.top > extent.bottom || river.bounds.bottom < extent.top) continue;
      context.lineWidth = clamp(river.width * (.45 + zoom * .16), .45, 2.1);
      context.beginPath();
      context.moveTo(...screenPoint(river.points[0], river.points[1]));
      for (let i = 2; i < river.points.length; i += 2) {
        context.lineTo(...screenPoint(river.points[i], river.points[i + 1]));
      }
      context.stroke();
    }

    boxes = [];
    function label(text, x, y, fontSize, alpha, capital = false) {
      context.font = `${capital ? '700' : '600'} ${fontSize}px Oswald, system-ui, sans-serif`;
      const span = context.measureText(text).width;
      const b = {left: x - span / 2 - 4, right: x + span / 2 + 4, top: y - fontSize / 2 - 4, bottom: y + fontSize / 2 + 4};
      if (b.left < 7 || b.right > width - 7 || b.top < 92 || b.bottom > height - 42 || boxes.some(other => overlaps(b, other))) return;
      boxes.push({...b, text});
      context.globalAlpha = alpha;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineWidth = fontSize >= 18 ? 3 : 2;
      context.strokeStyle = '#222726c9';
      context.fillStyle = capital ? '#f1e7cd' : '#e2ddcf';
      context.strokeText(text, x, y);
      context.fillText(text, x, y);
    }
    if (zoom < 5) {
      for (const {country, x, z, size} of nations) {
        const nation = atlas.nations[country];
        if (!nation.selectable && zoom < .53) continue;
        const [sx, sy] = screenPoint(x, z);
        label(nation.name.toUpperCase(), sx, sy, clamp(8 + size * (.23 + Math.sqrt(zoom) * .42), 11, 30), clamp((5 - zoom) / 2, 0, 1));
      }
    }
    if (zoom >= .82) {
      for (const {name, x, z, capital} of provinces) {
        if (!capital && zoom < 1.3) continue;
        const [sx, sy] = screenPoint(x, z);
        label(name, sx, sy - 5, capital ? 13 : 11, clamp((zoom - .7) * 2, 0, 1), capital);
      }
    }
    context.globalAlpha = 1;
  }
  view.onDraw(paint);
  document.fonts.ready.then(() => { lastKey = undefined; view.requestDraw(); });
  return {visibleLabels: () => boxes};
}
