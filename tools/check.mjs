import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {once} from 'node:events';
import {chromium} from 'playwright';

const mime = {
  html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json',
  svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg',
  ogg: 'audio/ogg', mp3: 'audio/mpeg', bin: 'application/octet-stream',
};
const beta = process.env.OPEN_GSG_CHECK_CHANNEL === 'beta';
const mount = beta ? '/open-gsg/beta/' : '/open-gsg/';
const server = createServer((req, res) => {
  const requestPath = new URL(req.url, 'http://localhost').pathname;
  if (!requestPath.startsWith(mount)) return res.writeHead(404).end();
  let path = requestPath.slice(mount.length - 1);
  if (path.endsWith('/')) path += 'index.html';
  if (!/^\/[\w./-]+$/.test(path) || path.includes('..')) return res.writeHead(404).end();
  const url = new URL('..' + path, import.meta.url);
  if (!existsSync(url) || !statSync(url).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', mime[path.split('.').at(-1)] || 'text/plain');
  createReadStream(url).pipe(res);
}).listen(0, '127.0.0.1');

let browser;
try {
  await once(server, 'listening');
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH,
    args: ['--mute-audio', '--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 0.65});
  page.setDefaultTimeout(20000);
  const errors = [];
  const failedAssets = [];
  page.on('pageerror', error => { errors.push(error.message); console.error(error); });
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()); });
  page.on('response', response => {
    if (response.url().includes('/open-gsg/') && response.status() >= 400) failedAssets.push(response.url());
  });
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({contentType: 'text/css', body: ''}));
  const url = `http://127.0.0.1:${server.address().port}${mount}`;
  await page.goto(url);
  assert.equal(await page.locator('link[rel=icon]').getAttribute('href'), 'assets/favicon.svg');
  await page.goto(url + 'web/?scenario=poland1936&check');
  await page.locator('canvas[data-ready]').waitFor();
  await page.locator('#go').click();
  await page.waitForFunction(() => document.querySelector('#start').classList.contains('gone'));
  await page.waitForFunction(() => Math.abs(openGsgCheck.cam.dist - 1750) < 2);
  await page.waitForFunction(() => document.querySelector('#toast span').textContent.startsWith('POLAND'));
  const point = await page.evaluate(() => openGsgCheck.unitScreen(2));
  await page.mouse.click(point.x, point.y);
  assert.match(await page.locator('#card-name').textContent(), /Armia Modlin/);
  console.log('Map selection verified');
  const sea = await page.evaluate(() => openGsgCheck.mapScreen(-560, -350));
  await page.mouse.click(sea.x, sea.y, {button: 'right'});
  await page.waitForFunction(() => document.querySelector('#toast span').textContent === 'NO LAND ROUTE');
  console.log('Sea order refusal verified');
  const land = await page.evaluate(() => openGsgCheck.mapScreen(-129, -89));
  await page.mouse.click(land.x, land.y, {button: 'right'});
  await page.waitForFunction(() => {
    const {x, z, target} = openGsgCheck.units[2];
    return !target && Math.hypot(x + 129, z + 89) < 5;
  }, undefined, {timeout: 40000});
  console.log('Land order movement verified');
  await page.mouse.wheel(0, -150);
  await page.waitForFunction(() => openGsgCheck.cam.dist < 1700);
  console.log('Zoom verified');
  await page.locator('#army-barracks').click();
  await page.locator('#loading').waitFor({state: 'hidden'});
  assert.equal(await page.locator('.left h1').textContent(), 'Armia Modlin');
  const merit = Number(await page.locator('#merit').textContent());
  await page.locator('#train').click();
  assert.equal(Number(await page.locator('#merit').textContent()), merit - 40);
  await page.reload();
  await page.locator('#loading').waitFor({state: 'hidden'});
  assert.equal(Number(await page.locator('#merit').textContent()), merit - 40);
  const bonds = Number((await page.locator('#bonds').textContent()).replaceAll(',', ''));
  await page.locator('[data-kit="tempest"]').click();
  await page.locator('#buy').click();
  assert.equal(Number((await page.locator('#bonds').textContent()).replaceAll(',', '')), bonds - 900);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  const save = 'opengsg.poland1936.campaign.v1';
  assert(keys.includes(beta ? 'beta.' + save : save));
  assert(!keys.includes(beta ? save : 'beta.' + save));
  console.log('Barracks spending and save persistence verified');
  await page.goto(url + 'web/?scenario=poland1936&check');
  await page.locator('#go').click();
  await page.evaluate(() => {
    const own = openGsgCheck.units[2], rival = openGsgCheck.units[8];
    own.x = rival.x + 50;
    own.z = rival.z;
    window.__map.select([own]);
  });
  await page.locator('#engage').click();
  await page.waitForURL('**/battle/index.html?b=*');
  console.log('Campaign battle URL verified');
  await page.waitForFunction(() => window.__battle && document.getElementById('loading').hidden);
  assert.match(await page.locator('#mode').textContent(), /Armia Modlin vs Heeresgruppe Nord/);
  assert.deepEqual(errors, []);
  assert.deepEqual(failedAssets, []);
  console.log('Strategic Map, Barracks training and kit purchase, save persistence, and tactical battle handoff passed.');
} finally {
  server.closeAllConnections();
  server.close();
  await browser?.close();
}
