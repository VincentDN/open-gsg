import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {once} from 'node:events';
import {chromium} from 'playwright';

const mime = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp'};
const server = createServer((req, res) => {
  const raw = new URL(req.url, 'http://localhost').pathname, mount = '/open-gsg/';
  if (!raw.startsWith(mount) || raw.includes('..')) return res.writeHead(404).end();
  let path = raw.slice(mount.length);
  if (path.endsWith('/')) path += 'index.html';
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
  await page.goto(`http://127.0.0.1:${server.address().port}/open-gsg/web/?scenario=world1936&check`);
  await page.locator('#atlas-stage canvas[data-ready]').waitFor();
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
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({scenario: 'world1936', capitals: checks.names, view: 'pass', labels: labels.length, medianDrawSubmissionMs: frameMs}));
} finally {
  server.closeAllConnections();
  server.close();
  await browser?.close();
}
