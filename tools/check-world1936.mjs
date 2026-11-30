import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {once} from 'node:events';
import {chromium} from 'playwright';

const mime = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp'};
const server = createServer((req, res) => {
  const raw = new URL(req.url, 'http://localhost').pathname, mount = '/open-gsg/';
  if (!raw.startsWith(mount) || raw.includes('..')) return res.writeHead(404).end();
  let path = raw.slice(mount.length);
  if (!path || path.endsWith('/')) path += 'index.html';
  const file = new URL('../' + path, import.meta.url);
  if (!existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', mime[path.split('.').at(-1)] || 'application/octet-stream');
  createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');

let browser;
try {
  await once(server, 'listening');
  browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport: {width: 960, height: 560}});
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', err => { errors.push(err.message); console.error(err); });
  page.on('console', msg => {
    if (msg.type() === 'error' && !msg.text().includes('fonts.googleapis.com')) {
      errors.push(msg.text());
      console.error(msg.text());
    }
  });
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({contentType: 'text/css', body: ''}));
  const root = `http://127.0.0.1:${server.address().port}/open-gsg/`;
  await page.goto(root);
  assert.equal(await page.locator('#demos').getByRole('link', {name: /Play World 1936/}).getAttribute('href'), 'web/?scenario=world1936');
  await page.goto(root + 'web/?check');
  await page.locator('#atlas-stage canvas[data-ready]').waitFor();
  assert(await page.evaluate(() => {
    const {atlas, view} = window.openGsgAtlasCheck;
    return view.inkReady && atlas.ink.width === 8192 && atlas.ink.height === 3072;
  }), 'The 8192 × 3072 map art must load in Chromium');
  const checks = await page.evaluate(() => {
    const {atlas, view} = window.openGsgAtlasCheck;
    const names = ['POL', 'JPN', 'BRA'].map(id => {
      const p = atlas.data.provinces[atlas.data.capitals[id]];
      const idx = atlas.hit(p[2], p[3]);
      return atlas.nations[atlas.data.provinces[idx][1]].id;
    });
    const order = view.state();
    return {names, initialZoom: order.zoom, minimum: order.minimum};
  });
  assert.deepEqual(checks.names, ['POL', 'JPN', 'BRA']);
  assert.equal(checks.initialZoom, checks.minimum);
  const picker = page.getByRole('dialog', {name: 'Choose a nation'});
  assert.equal(await picker.locator('[data-nation]').count(), 74);
  const search = picker.getByRole('searchbox', {name: 'Search nations'});
  await search.fill('poland');
  assert.equal(await picker.getByRole('button', {name: 'Poland', exact: true}).count(), 1);
  await picker.getByRole('button', {name: 'Poland', exact: true}).click();
  for (const [name, id] of [['Poland', 'POL'], ['Japan', 'JPN'], ['Brazil', 'BRA']]) {
    if (id !== 'POL') {
      await page.getByRole('button', {name: /Change nation/}).click();
      await picker.getByRole('button', {name, exact: true}).click();
    }
    await page.waitForFunction(id => {
      const {atlas, view} = window.openGsgAtlasCheck;
      const point = atlas.data.provinces[atlas.data.capitals[id]];
      return document.querySelector('#atlas').dataset.player === id &&
        Math.hypot(view.state().x - point[2], view.state().z - point[3]) < 1;
    }, id);
  }
  await page.getByRole('button', {name: 'World view'}).click();
  await page.waitForFunction(z => window.openGsgAtlasCheck.view.state().zoom === z, checks.initialZoom);
  await page.getByRole('button', {name: 'Zoom in'}).click();
  await page.waitForFunction(z => window.openGsgAtlasCheck.view.state().zoom > z, checks.initialZoom);
  await page.getByRole('button', {name: 'World view'}).click();
  await page.waitForFunction(z => window.openGsgAtlasCheck.view.state().zoom === z, checks.initialZoom);
  const labels = await page.evaluate(() => window.openGsgAtlasCheck.labels.visibleLabels());
  assert(labels.length >= 8, 'Expected readable country labels at world zoom');
  for (const [i, a] of labels.entries()) {
    assert(!labels.slice(i + 1).some(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top));
  }
  const frameMs = await page.evaluate(async () => {
    const samples = [];
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame);
      const start = performance.now();
      window.openGsgAtlasCheck.view.draw();
      samples.push(performance.now() - start);
    }
    return samples.sort((a, b) => a - b)[samples.length >> 1];
  });
  await page.getByRole('button', {name: /Change nation/}).click();
  await picker.getByRole('button', {name: 'Poland', exact: true}).click();
  await page.waitForFunction(() => {
    const {atlas, view} = window.openGsgAtlasCheck;
    const p = atlas.data.provinces[atlas.data.capitals.POL];
    return Math.hypot(view.state().x - p[2], view.state().z - p[3]) < 1 && view.state().zoom > 1.8;
  });
  await page.waitForFunction(() => window.openGsgAtlasCheck.units.visibleModels() > 0).catch(async error => {
    console.error(await page.evaluate(() => {
      const {view, units} = window.openGsgAtlasCheck;
      return {camera: view.state(), player: document.querySelector('#atlas').dataset.player,
        models: units.visibleModels(), counters: units.units.filter(unit => units.screenPosition(unit)).length};
    }));
    throw error;
  });
  const [start, sea, land] = await page.evaluate(() => {
    const {atlas, view, units} = window.openGsgAtlasCheck;
    const u = units.units.find(unit => unit.id === 'POL');
    const target = atlas.data.provinces[atlas.data.capitals.GER];
    const water = atlas.worldPoint(18.1, 56.8);
    if (atlas.hit(...water) !== -1) throw Error('Expected Baltic sea test fixture');
    return [units.screenPosition(u), view.screenPoint(...water), view.screenPoint(target[2], target[3])];
  });
  assert(await page.evaluate(() => {
    const {atlas, units} = window.openGsgAtlasCheck;
    return units.units.every(unit => {
      const province = atlas.data.provinces[atlas.hit(unit.x, unit.z)];
      return province && atlas.nations[province[1]].id === unit.id;
    });
  }), 'Every army should start on land owned by its nation');
  await page.mouse.click(...start);
  await page.locator('#atlas-unit-file').waitFor();
  assert.equal(await page.locator('[data-unit-nation]').textContent(), 'Poland');
  await page.waitForFunction(() => window.openGsgAtlasCheck.units.selection().length === 1);
  await page.mouse.click(...sea, {button: 'right'});
  await page.getByRole('status').filter({hasText: 'No land route'}).waitFor();
  await page.mouse.click(...land, {button: 'right'});
  await page.getByRole('status').filter({hasText: 'March order issued'}).waitFor();
  await page.waitForFunction(() => {
    const {atlas, units} = window.openGsgAtlasCheck;
    const [unit] = units.selection();
    const id = atlas.hit(unit.x, unit.z);
    return id >= 0 && !unit.path.length && atlas.nations[atlas.data.provinces[id][1]].id === 'GER';
  });
  const screenshots = process.env.ATLAS_SCREENSHOT_DIR;
  if (screenshots) {
    await page.mouse.move(0, 0);
    await page.getByRole('status').filter({hasText: 'March order issued'}).waitFor({state: 'hidden'});
    await mkdir(screenshots, {recursive: true});
    const regions = {
      'poland-units': [20.5, 52.0, 3.6], 'central-europe': [17, 50.5, 1.28], 'baltic-and-finland': [26, 59, 1.28], balkans: [22, 43, 1.28],
      'middle-east': [43, 29, .9], 'east-asia': [123, 37, .9], africa: [20, 2, .68], 'south-america': [-62, -18, .68],
    };
    for (const [name, point] of Object.entries(regions)) {
      await page.evaluate(point => {
        const {atlas, view} = window.openGsgAtlasCheck;
        const [x, z] = atlas.worldPoint(point[0], point[1]);
        view.flyTo(x, z, point[2]);
      }, point);
      await page.waitForFunction(point => {
        const {atlas, view} = window.openGsgAtlasCheck, {bounds} = atlas, state = view.state();
        const [x, z] = atlas.worldPoint(point[0], point[1]);
        const dx = innerWidth / (2 * point[2]), dz = innerHeight / (2 * point[2]);
        const cx = Math.max(bounds.left + dx, Math.min(bounds.right - dx, x));
        const cz = Math.max(bounds.top + dz, Math.min(bounds.bottom - dz, z));
        return Math.abs(state.zoom - point[2]) < .001 && Math.hypot(state.x - cx, state.z - cz) < 1;
      }, point);
      await page.screenshot({path: join(screenshots, name + '.png')});
    }
  }
  await page.setViewportSize({width: 1280, height: 720});
  await page.getByRole('button', {name: 'World view'}).click();
  const drawMs = await page.evaluate(async () => {
    const {atlas, view} = window.openGsgAtlasCheck;
    const gl = view.canvas.getContext('webgl2');
    async function median() {
      const samples = [];
      for (let i = 0; i < 10; i++) {
        await new Promise(requestAnimationFrame);
        gl.finish();
        const start = performance.now();
        view.draw();
        gl.finish();
        samples.push(performance.now() - start);
      }
      return samples.sort((a, b) => a - b)[5];
    }
    const world = await median();
    const [, , x, z] = atlas.data.provinces[atlas.data.capitals.POL];
    view.flyTo(x, z, 4.5);
    while (view.state().zoom < 4.49) await new Promise(requestAnimationFrame);
    return {world, province: await median()};
  });
  console.log(JSON.stringify({viewport: '1280x720', completedDrawMs: drawMs, art: '8192x3072 with 3D models'}));
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({scenario: 'world1936', capitals: checks.names, view: 'pass', route: 'land cross-border and sea refusal passed', labels: labels.length, medianDrawSubmissionMs: frameMs}));
} finally {
  server.closeAllConnections();
  server.close();
  await browser?.close();
}
