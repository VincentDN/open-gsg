import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream, existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {once} from 'node:events';

const {chromium} = createRequire(import.meta.url)('playwright');
const mime = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp'};
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path !== '/site.css' && (!/^\/(web|data\/scenarios\/poland1936)\/[\w./-]+$/.test(path) || path.includes('..'))) return res.writeHead(404).end();
  const url = new URL('..' + path, import.meta.url);
  const type = mime[path.split('.').at(-1)];
  if (!type || !existsSync(url)) return res.writeHead(404).end();
  res.setHeader('Content-Type', type);
  createReadStream(url).pipe(res);
}).listen(0, '127.0.0.1');
let browser;
try {
  await once(server, 'listening');
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH,
    args: ['--mute-audio', '--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({contentType: 'text/css', body: ''}));
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html?scenario=poland1936&check`);
  await page.waitForSelector('canvas[data-ready]');
  const click = async (point, button) => page.mouse.click(point.x, point.y, {button});
  await click(await page.evaluate(() => openGsgCheck.unitScreen(2)), 'left');
  assert.match(await page.locator('#selection').innerText(), /Armia Modlin/);
  const [land, sea] = await page.evaluate(() => [openGsgCheck.mapScreen(-129, -89), openGsgCheck.mapScreen(-560, -350)]);
  await click(sea, 'right');
  await page.waitForFunction(() => document.querySelector('#status').textContent === 'No land route');
  await click(land, 'right');
  await page.waitForFunction(() => Math.abs(openGsgCheck.units[2].x + 129) < 1 && !openGsgCheck.units[2].target);
  await page.mouse.wheel(0, -150);
  await page.waitForFunction(() => openGsgCheck.cam.dist < 1750);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({scenario: 'poland1936', consoleErrors: 0, counterSelection: 'pass', landMove: 'pass', seaRefusal: 'pass', zoom: 'pass'}));
} finally {
  await browser?.close();
  server.close();
}
