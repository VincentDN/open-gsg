// Bakes the Poland 1936 map data: data/poland1936.png (height + province per cell: R bit 7 and G = province id, R bits 0-6 and B = (height + 20) * 390) and data/poland1936.json
// (provinces, rivers). Run once, offline:
//   npm i pngjs@7   (anywhere on NODE_PATH)
//   node tools/bake-poland1936.cjs <geo-dir>
// <geo-dir> holds Natural Earth 10m GeoJSON (public domain: ne_10m_admin_0_countries, ne_10m_admin_1_states_provinces,
// ne_10m_lakes_europe, ne_10m_rivers_europe) and Terrain Tiles z6 terrarium PNGs in tiles/6_x_y.png (AWS open data).
// Modern borders give the coasts and the frontiers that did not move; the 1936 frontiers that did (the German-Polish
// border with the Corridor, the Free City of Danzig, the Polish-Lithuanian line and the Riga line) are hand-digitised
// below from period maps and are approximate.
const fs = require('fs'), path = require('path'), {PNG} = require('pngjs');
const GEO = process.argv[2], OUT = path.join(__dirname, '..', 'data', 'scenarios', 'poland1936');
const read = f => JSON.parse(fs.readFileSync(path.join(GEO, f + '.geojson')));

// ---------- projection (same constants as data/scenarios/poland1936/scenario.json) ----------
const W = 2400, D = 1600, LON0 = 21.75, LAT0 = 52.2, KX = 0.6129, S = 159.8; // map units per degree of latitude
const toX = lon => (lon - LON0) * KX * S, toZ = lat => -(lat - LAT0) * S;
const COLS = 1536, ROWS = 1024, SX = W / (COLS - 1), SZ = D / (ROWS - 1);
const gi = lon => (toX(lon) + W / 2) / SX, gj = lat => (toZ(lat) + D / 2) / SZ;
const lonOf = i => (-W / 2 + i * SX) / (KX * S) + LON0, latOf = j => LAT0 - (-D / 2 + j * SZ) / S;

// ---------- scanline raster of polygons (even-odd over all rings) ----------
function raster(rings, target, value) {
  const edges = [];
  for (const ring of rings) for (let k = 0; k < ring.length - 1; k++) edges.push([gi(ring[k][0]), gj(ring[k][1]), gi(ring[k + 1][0]), gj(ring[k + 1][1])]);
  let j0 = Infinity, j1 = -Infinity;
  for (const e of edges) { j0 = Math.min(j0, e[1], e[3]); j1 = Math.max(j1, e[1], e[3]); }
  for (let j = Math.max(0, Math.ceil(j0)); j <= Math.min(ROWS - 1, Math.floor(j1)); j++) {
    const xs = [];
    for (const [x0, y0, x1, y1] of edges) if ((y0 <= j) !== (y1 <= j)) xs.push(x0 + ((j - y0) / (y1 - y0)) * (x1 - x0));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let i = Math.max(0, Math.ceil(xs[k])); i <= Math.min(COLS - 1, Math.floor(xs[k + 1])); i++) target[j * COLS + i] = value;
  }
}
const polys = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const closed = pts => [...pts, pts[0]];

// ---------- modern countries and the regions that were elsewhere in 1936 ----------
const CODES = ['POL', 'DEU', 'RUS', 'BLR', 'UKR', 'LTU', 'LVA', 'EST', 'CZE', 'SVK', 'HUN', 'ROU', 'MDA', 'AUT', 'SWE', 'DNK', 'CHE', 'LIE', 'SVN', 'HRV', 'SRB', 'ITA', 'NLD', 'FIN'];
const cc = new Uint8Array(COLS * ROWS); // 0 = water, else CODES index + 1
for (const f of read('ne_10m_admin_0_countries').features) {
  const k = CODES.indexOf(f.properties.ADM0_A3);
  if (k >= 0) for (const p of polys(f.geometry)) raster(p, cc, k + 1);
}
const a1 = new Uint8Array(COLS * ROWS); // 1 Zakarpattia, 2 Chernivtsi, 3 Kaliningrad, 4 Transnistria
for (const f of read('ne_10m_admin_1_states_provinces').features) {
  const p = f.properties, v = {Zakarpattia: 1, Chernivtsi: 2, Kaliningrad: 3, Transnistria: 4}[p.name_en];
  if (v && ['UKR', 'RUS', 'MDA'].includes(p.adm0_a3)) for (const q of polys(f.geometry)) raster(q, a1, v);
}
const lakes = new Uint8Array(COLS * ROWS);
for (const f of read('ne_10m_lakes_europe').features) for (const p of polys(f.geometry)) raster(p, lakes, 1);
for (const f of read('ne_10m_lakes').features) for (const p of polys(f.geometry)) raster(p, lakes, 1);

// Interwar Poland inside today's Poland: the 1922 Upper Silesian line, the old Posen frontier, the Corridor to the sea,
// the Vistula and the East Prussian frontier, closed round to the east and south outside today's Poland.
const WEST = closed([[18.33, 49.92], [18.45, 50.02], [18.55, 50.14], [18.62, 50.25], [18.76, 50.27], [18.88, 50.29], [18.98, 50.35], [18.92, 50.40], [18.78, 50.42], [18.68, 50.5], [18.55, 50.65], [18.5, 50.85], [18.4, 51.0], [18.2, 51.2], [18.0, 51.32], [17.75, 51.38], [17.55, 51.52], [17.35, 51.62], [17.2, 51.62], [16.95, 51.58], [16.7, 51.67], [16.45, 51.78], [16.3, 51.9], [16.05, 52.05], [15.9, 52.2], [15.85, 52.35], [15.95, 52.5], [15.88, 52.65], [16.05, 52.78], [16.2, 52.88], [16.5, 52.98], [16.75, 53.1], [16.95, 53.25], [17.15, 53.35], [17.25, 53.5], [17.38, 53.62], [17.42, 53.8], [17.45, 53.95], [17.6, 54.1], [17.75, 54.3], [17.82, 54.45], [17.95, 54.6], [18.0, 54.85], [18.0, 55.3], [18.9, 55.3], [18.83, 54.08], [18.88, 53.85], [18.9, 53.65], [18.88, 53.5], [19.1, 53.55], [19.4, 53.55], [19.6, 53.5], [19.8, 53.38], [20.1, 53.3], [20.35, 53.25], [20.6, 53.25], [20.9, 53.32], [21.3, 53.42], [21.7, 53.5], [22.1, 53.6], [22.4, 53.68], [22.55, 53.85], [22.65, 54.05], [22.6, 54.2], [22.79, 54.36], [24.5, 54.4], [24.5, 48.5], [18.0, 48.5]]);
const DANZIG = closed([[18.53, 54.5], [18.48, 54.4], [18.45, 54.28], [18.55, 54.17], [18.75, 54.14], [18.92, 54.12], [19.05, 54.1], [19.2, 54.15], [19.35, 54.22], [19.4, 54.32], [19.25, 54.42], [18.95, 54.5], [18.7, 54.6]]);
// Interwar Poland inside today's Lithuania, Belarus and Ukraine: the 1923 line with Lithuania (Wilno Polish, Kaunas
// Lithuanian), the Dvina with Latvia, the 1921 Riga line with the USSR down to the Zbruch and the Dniester.
const EAST = closed([[26.63, 55.68], [26.9, 56.0], [27.8, 55.8], [28.35, 55.55], [28.25, 55.25], [27.95, 54.95], [27.75, 54.6], [27.45, 54.3], [27.3, 54.05], [27.1, 53.75], [27.0, 53.5], [27.15, 53.2], [27.1, 52.95], [27.35, 52.6], [27.5, 52.25], [27.55, 51.95], [27.5, 51.5], [27.35, 51.2], [27.35, 50.8], [27.2, 50.55], [26.75, 50.35], [26.6, 50.2], [26.25, 49.85], [26.15, 49.5], [26.2, 49.1], [26.2, 48.8], [26.35, 48.55], [26.35, 47.5], [22.0, 47.5], [22.0, 51.0], [23.0, 53.5], [23.3, 54.0], [23.5, 54.18], [23.75, 54.15], [24.0, 54.1], [24.15, 54.17], [24.3, 54.3], [24.5, 54.45], [24.65, 54.6], [24.8, 54.75], [24.95, 54.93], [25.15, 55.1], [25.45, 55.2], [25.85, 55.4], [26.25, 55.55]]);
const mW = new Uint8Array(COLS * ROWS), mD = new Uint8Array(COLS * ROWS), mE = new Uint8Array(COLS * ROWS);
raster([WEST], mW, 1); raster([DANZIG], mD, 1); raster([EAST], mE, 1);

// ---------- 1936 nations ----------
const N = {POL: 0, GER: 1, SOV: 2, DAN: 3, LIT: 4, LAT: 5, CSR: 6, ROM: 7, HUN: 8, AUT: 9, SWE: 10, DEN: 11, EST: 12, SWI: 13, OTH: 14};
const nation = new Int8Array(COLS * ROWS).fill(-1);
for (let k = 0; k < COLS * ROWS; k++) {
  const c = CODES[cc[k] - 1];
  if (!c || lakes[k]) continue;
  let n;
  if (c === 'POL') n = mD[k] ? N.DAN : mW[k] ? N.POL : N.GER;
  else if (c === 'DEU') n = N.GER;
  else if (c === 'RUS') n = a1[k] === 3 ? N.GER : N.SOV;
  else if (c === 'UKR') n = a1[k] === 1 ? N.CSR : a1[k] === 2 ? N.ROM : mE[k] ? N.POL : N.SOV;
  else if (c === 'BLR') n = mE[k] ? N.POL : N.SOV;
  else if (c === 'LTU') n = mE[k] ? N.POL : N.LIT;
  else if (c === 'MDA') n = a1[k] === 4 ? N.SOV : N.ROM;
  else n = {LVA: N.LAT, EST: N.EST, CZE: N.CSR, SVK: N.CSR, HUN: N.HUN, ROU: N.ROM, AUT: N.AUT, SWE: N.SWE, DNK: N.DEN, CHE: N.SWI, LIE: N.SWI}[c] ?? N.OTH;
  nation[k] = n;
}

// ---------- provinces: real towns as seats, cells shared out to the nearest seat of their own nation ----------
// [name, lon, lat, nation, labelled]
const P = (n, lab, list) => list.map(([name, lon, lat, star]) => [name, lon, lat, n, lab || !!star]);
const SEATS = [
  ...P(N.POL, true, [['Warszawa', 21.01, 52.23], ['Gdynia', 18.53, 54.52], ['Tczew', 18.78, 54.09], ['Chojnice', 17.56, 53.7], ['Kościerzyna', 17.98, 54.12], ['Grudziądz', 18.75, 53.48], ['Toruń', 18.6, 53.01], ['Bydgoszcz', 18.0, 53.12], ['Inowrocław', 18.26, 52.8], ['Brodnica', 19.4, 53.26], ['Poznań', 16.93, 52.41], ['Gniezno', 17.6, 52.53], ['Kościan', 16.65, 52.09], ['Leszno', 16.57, 51.84], ['Ostrów', 17.81, 51.65], ['Kalisz', 18.09, 51.76], ['Konin', 18.25, 52.22], ['Czarnków', 16.56, 52.9], ['Łódź', 19.46, 51.76], ['Sieradz', 18.73, 51.6], ['Piotrków', 19.7, 51.41], ['Wieluń', 18.57, 51.22], ['Częstochowa', 19.12, 50.81], ['Katowice', 19.02, 50.26], ['Kraków', 19.94, 50.06], ['Tarnów', 20.99, 50.01], ['Nowy Sącz', 20.69, 49.62], ['Nowy Targ', 20.03, 49.48], ['Rzeszów', 22.0, 50.04], ['Przemyśl', 22.77, 49.78], ['Sanok', 22.2, 49.56], ['Kielce', 20.63, 50.87], ['Radom', 21.15, 51.4], ['Sandomierz', 21.75, 50.68], ['Lublin', 22.57, 51.25], ['Zamość', 23.25, 50.72], ['Chełm', 23.47, 51.13], ['Siedlce', 22.29, 52.17], ['Łuków', 22.38, 51.93], ['Płock', 19.71, 52.55], ['Włocławek', 19.07, 52.65], ['Kutno', 19.36, 52.23], ['Skierniewice', 20.15, 51.96], ['Mława', 20.38, 53.11], ['Ciechanów', 20.62, 52.88], ['Ostrów Maz.', 21.89, 52.8], ['Łomża', 22.07, 53.18], ['Białystok', 23.16, 53.13], ['Grajewo', 22.45, 53.65], ['Suwałki', 22.93, 54.1], ['Grodno', 23.83, 53.68], ['Wołkowysk', 24.47, 53.15], ['Lida', 25.3, 53.89], ['Wilno', 25.28, 54.69], ['Święciany', 26.15, 55.14], ['Głębokie', 27.69, 55.14], ['Brasław', 27.03, 55.64], ['Mołodeczno', 26.85, 54.31], ['Oszmiana', 25.94, 54.42], ['Nowogródek', 25.82, 53.6], ['Baranowicze', 26.01, 53.13], ['Słonim', 25.32, 53.09], ['Brześć', 23.7, 52.1], ['Kobryń', 24.36, 52.21], ['Pińsk', 26.1, 52.11], ['Łuniniec', 26.8, 52.25], ['Prużana', 24.46, 52.56], ['Kowel', 24.72, 51.21], ['Łuck', 25.32, 50.75], ['Włodzimierz', 24.32, 50.85], ['Sarny', 26.6, 51.34], ['Równe', 26.25, 50.62], ['Krzemieniec', 25.73, 50.1], ['Dubno', 25.73, 50.42], ['Brody', 25.15, 50.08], ['Tarnopol', 25.59, 49.55], ['Czortków', 25.8, 49.02], ['Lwów', 24.03, 49.84], ['Stryj', 23.85, 49.26], ['Drohobycz', 23.5, 49.35], ['Stanisławów', 24.71, 48.92], ['Kołomyja', 25.04, 48.53], ['Złoczów', 24.9, 49.8], ['Sambor', 23.2, 49.52], ['Jarosław', 22.68, 50.02], ['Biała Podlaska', 23.12, 52.03], ['Postawy', 26.84, 55.11], ['Stołpce', 26.73, 53.48]]),
  ...P(N.GER, false, [['Berlin', 13.4, 52.52, 1], ['Stettin', 14.55, 53.43, 1], ['Köslin', 16.18, 54.19], ['Stolp', 17.03, 54.46, 1], ['Neustettin', 16.7, 53.71], ['Schneidemühl', 16.74, 53.15, 1], ['Landsberg', 15.24, 52.73], ['Frankfurt', 14.55, 52.35, 1], ['Glogau', 16.09, 51.66], ['Breslau', 17.04, 51.11, 1], ['Liegnitz', 16.16, 51.21], ['Oppeln', 17.92, 50.67, 1], ['Gleiwitz', 18.67, 50.3, 1], ['Görlitz', 14.99, 51.15], ['Cottbus', 14.33, 51.76], ['Dresden', 13.74, 51.05, 1], ['Leipzig', 12.37, 51.34, 1], ['Chemnitz', 12.92, 50.83], ['Magdeburg', 11.63, 52.13, 1], ['Halle', 11.97, 51.48], ['Erfurt', 11.03, 50.98], ['Nürnberg', 11.08, 49.45, 1], ['Regensburg', 12.1, 49.02], ['München', 11.58, 48.14, 1], ['Passau', 13.43, 48.57], ['Augsburg', 10.9, 48.37], ['Würzburg', 9.93, 49.79], ['Kassel', 9.5, 51.31], ['Hannover', 9.73, 52.37], ['Hamburg', 9.99, 53.55, 1], ['Lübeck', 10.69, 53.87], ['Kiel', 10.13, 54.32], ['Rostock', 12.1, 54.09, 1], ['Schwerin', 11.41, 53.63], ['Stralsund', 13.09, 54.31], ['Neubrandenburg', 13.26, 53.56], ['Potsdam', 13.06, 52.39], ['Braunschweig', 10.52, 52.27], ['Bamberg', 10.89, 49.89], ['Hof', 11.92, 50.31], ['Königsberg', 20.51, 54.71, 1], ['Elbing', 19.4, 54.16, 1], ['Allenstein', 20.48, 53.78, 1], ['Gumbinnen', 22.19, 54.57, 1], ['Insterburg', 21.8, 54.63], ['Lyck', 22.36, 53.83], ['Marienwerder', 18.93, 53.73], ['Tilsit', 21.88, 55.08], ['Ortelsburg', 20.99, 53.56], ['Bartenstein', 20.77, 54.25]]),
  ...P(N.DAN, true, [['Danzig', 18.65, 54.35]]),
  ...P(N.LIT, false, [['Kaunas', 23.9, 54.9, 1], ['Memel', 21.13, 55.71, 1], ['Šiauliai', 23.32, 55.93, 1], ['Panevėžys', 24.36, 55.73], ['Ukmergė', 24.75, 55.25], ['Marijampolė', 23.35, 54.56], ['Tauragė', 22.29, 55.25], ['Telšiai', 22.25, 55.98], ['Alytus', 24.05, 54.4], ['Utena', 25.6, 55.5], ['Raseiniai', 23.12, 55.38], ['Biržai', 24.75, 56.2], ['Rokiškis', 25.58, 55.96]]),
  ...P(N.LAT, false, [['Rīga', 24.11, 56.95, 1], ['Daugavpils', 26.53, 55.88, 1], ['Jelgava', 23.72, 56.65], ['Liepāja', 21.01, 56.51, 1], ['Rēzekne', 27.33, 56.51], ['Jēkabpils', 25.86, 56.5], ['Bauska', 24.19, 56.41], ['Kuldīga', 21.97, 56.97], ['Madona', 26.22, 56.85], ['Ludza', 27.72, 56.55]]),
  ...P(N.SOV, false, [['Minsk', 27.56, 53.9, 1], ['Slutsk', 27.55, 53.03], ['Bobruisk', 29.22, 53.14], ['Mogilev', 30.33, 53.9, 1], ['Gomel', 30.98, 52.44, 1], ['Mozyr', 29.25, 52.05], ['Vitebsk', 30.2, 55.19, 1], ['Polotsk', 28.78, 55.49], ['Orsha', 30.42, 54.51], ['Borisov', 28.5, 54.23], ['Smolensk', 32.05, 54.78, 1], ['Roslavl', 32.86, 53.95], ['Velikiye Luki', 30.53, 56.34], ['Nevel', 29.92, 56.02], ['Sebezh', 28.49, 56.29], ['Opochka', 28.65, 56.71], ['Zhitomir', 28.66, 50.25, 1], ['Korosten', 28.64, 50.95], ['Novograd-Volynsky', 27.62, 50.59], ['Shepetovka', 27.06, 50.18], ['Proskurov', 27.0, 49.42], ['Kamenets-Podolsky', 26.58, 48.68], ['Vinnitsa', 28.47, 49.23, 1], ['Berdichev', 28.58, 49.89], ['Kiev', 30.52, 50.45, 1], ['Chernigov', 31.29, 51.5], ['Belaya Tserkov', 30.12, 49.8], ['Uman', 30.22, 48.75], ['Cherkassy', 32.06, 49.44], ['Mogilev-Podolsky', 27.79, 48.45], ['Tulchin', 28.85, 48.67], ['Ovruch', 28.8, 51.32], ['Rechitsa', 30.39, 52.36], ['Klintsy', 32.24, 52.75], ['Bryansk', 34.36, 53.25], ['Gaysin', 29.39, 48.81], ['Zvenigorodka', 30.96, 49.08], ['Pereyaslav', 31.45, 50.07], ['Nezhin', 31.88, 51.05], ['Kremenchug', 33.42, 49.07], ['Rybnitsa', 29.12, 47.72], ['Tiraspol', 29.6, 46.84], ['Krichev', 31.71, 53.71], ['Lepel', 28.69, 54.88]]),
  ...P(N.CSR, false, [['Praha', 14.42, 50.08, 1], ['Brno', 16.61, 49.2, 1], ['Ostrava', 18.29, 49.83, 1], ['Olomouc', 17.25, 49.59], ['Plzeň', 13.38, 49.75], ['Budějovice', 14.47, 48.97], ['Hradec Králové', 15.83, 50.21], ['Liberec', 15.06, 50.77], ['Ústí', 14.03, 50.66], ['Karlovy Vary', 12.87, 50.23], ['Jihlava', 15.59, 49.4], ['Zlín', 17.67, 49.22], ['Bratislava', 17.11, 48.15, 1], ['Nitra', 18.09, 48.31], ['Trenčín', 18.04, 48.89], ['Žilina', 18.74, 49.22], ['Banská Bystrica', 19.15, 48.74], ['Poprad', 20.3, 49.06], ['Košice', 21.26, 48.72, 1], ['Prešov', 21.24, 49.0], ['Michalovce', 21.92, 48.75], ['Užhorod', 22.3, 48.62, 1], ['Mukačevo', 22.72, 48.44], ['Chust', 23.29, 48.17], ['Rachiv', 24.2, 48.05], ['Lučenec', 19.67, 48.33], ['Pardubice', 15.78, 50.04], ['Opava', 17.9, 49.94]]),
  ...P(N.ROM, false, [['Cernăuți', 25.94, 48.29, 1], ['Hotin', 26.49, 48.51], ['Suceava', 26.25, 47.65], ['Botoșani', 26.67, 47.75], ['Iași', 27.59, 47.16, 1], ['Bălți', 27.93, 47.76], ['Soroca', 28.3, 48.16], ['Orhei', 28.82, 47.38], ['Chișinău', 28.86, 47.01], ['Satu Mare', 22.88, 47.79], ['Baia Mare', 23.58, 47.66], ['Sighet', 23.89, 47.93], ['Bistrița', 24.5, 47.13], ['Câmpulung', 25.55, 47.53], ['Piatra Neamț', 26.37, 46.93], ['Cluj', 23.6, 46.77], ['Oradea', 21.92, 47.07]]),
  ...P(N.HUN, false, [['Budapest', 19.04, 47.5, 1], ['Miskolc', 20.78, 48.1], ['Debrecen', 21.63, 47.53], ['Nyíregyháza', 21.72, 47.96], ['Eger', 20.38, 47.9], ['Győr', 17.63, 47.69], ['Salgótarján', 19.8, 48.1], ['Sopron', 16.59, 47.68], ['Tatabánya', 18.4, 47.58], ['Szolnok', 20.2, 47.17]]),
  ...P(N.AUT, false, [['Wien', 16.37, 48.21, 1], ['Linz', 14.29, 48.31], ['St. Pölten', 15.62, 48.2], ['Salzburg', 13.04, 47.81], ['Innsbruck', 11.4, 47.27], ['Graz', 15.44, 47.07], ['Krems', 15.6, 48.41], ['Kufstein', 12.17, 47.58], ['Wiener Neustadt', 16.25, 47.81], ['Zwettl', 15.17, 48.6]]),
  ...P(N.SWE, false, [['Malmö', 13.0, 55.6], ['Kristianstad', 14.16, 56.03], ['Karlskrona', 15.59, 56.16], ['Kalmar', 16.36, 56.66, 1], ['Växjö', 14.81, 56.88], ['Visby', 18.3, 57.64], ['Halmstad', 12.86, 56.67], ['Helsingborg', 12.69, 56.05], ['Jönköping', 14.16, 57.78], ['Västervik', 16.64, 57.76], ['Borgholm', 16.66, 56.88]]),
  ...P(N.DEN, false, [['København', 12.57, 55.68, 1], ['Rønne', 14.7, 55.1], ['Odense', 10.39, 55.4], ['Nykøbing', 11.87, 54.77], ['Aarhus', 10.2, 56.16], ['Vejle', 9.53, 55.71], ['Næstved', 11.76, 55.23], ['Roskilde', 12.08, 55.64]]),
  ...P(N.EST, false, [['Valga', 26.05, 57.78], ['Võru', 27.0, 57.83]]),
  ...P(N.SWI, false, [['St. Gallen', 9.38, 47.42]]),
  ...P(N.OTH, false, [['Ljubljana', 14.5, 46.05], ['Zagreb', 15.98, 45.81], ['Trento', 11.12, 46.07], ['Helsinki', 24.94, 60.17]]),
];
const seeds = SEATS.map(([name, lon, lat, n, lab]) => ({name, n, lab, x: toX(lon), z: toZ(lat)}));
for (const s of seeds) {
  const i = Math.round((s.x + W / 2) / SX), j = Math.round((s.z + D / 2) / SZ);
  if (i >= 0 && j >= 0 && i < COLS && j < ROWS && nation[j * COLS + i] !== s.n && nation[j * COLS + i] !== -1) console.warn('seat outside its nation:', s.name, nation[j * COLS + i]);
}
const byN = {};
seeds.forEach((s, k) => (byN[s.n] ||= []).push(k));
const wob = (x, z) => [x + 9 * Math.sin(z * 0.05 + 1.7) + 4 * Math.sin(z * 0.17 + x * 0.06), z + 9 * Math.sin(x * 0.047 + 0.3) + 4 * Math.sin(x * 0.15 - z * 0.05)];
const pid = new Uint16Array(COLS * ROWS).fill(511);
if (seeds.length > 510) throw new Error('too many provinces');
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
  const k = j * COLS + i, n = nation[k];
  if (n < 0) continue;
  const [x, z] = wob(-W / 2 + i * SX, -D / 2 + j * SZ);
  let best = 0, bd = Infinity;
  for (const s of byN[n]) { const d = (seeds[s].x - x) ** 2 + (seeds[s].z - z) ** 2; if (d < bd) { bd = d; best = s; } }
  pid[k] = best;
}

// ---------- terrain (Terrain Tiles, terrarium encoding) ----------
const tiles = {};
const tile = (x, y) => (tiles[x + '_' + y] ||= PNG.sync.read(fs.readFileSync(path.join(GEO, 'tiles', `6_${x}_${y}.png`))));
function elev(lon, lat) {
  const n = 64 * 256, r = (lat * Math.PI) / 180;
  const X = ((lon + 180) / 360) * n - 0.5, Y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n - 0.5;
  const px = (x, y) => { const t = tile(x >> 8, y >> 8), o = ((y & 255) * 256 + (x & 255)) * 4; return t.data[o] * 256 + t.data[o + 1] + t.data[o + 2] / 256 - 32768; };
  const x0 = Math.floor(X), y0 = Math.floor(Y), u = X - x0, v = Y - y0;
  return px(x0, y0) * (1 - u) * (1 - v) + px(x0 + 1, y0) * u * (1 - v) + px(x0, y0 + 1) * (1 - u) * v + px(x0 + 1, y0 + 1) * u * v;
}
const png = new PNG({width: COLS, height: ROWS});
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
  const k = j * COLS + i, e = elev(lonOf(i), latOf(j));
  const h = nation[k] >= 0 ? 0.8 + 62 * (1 - Math.exp(-Math.max(0, e) / 1800)) : Math.max(-20, -3 - Math.max(0, -e) / 12);
  const q = Math.round((h + 20) * 390); // 15 bits of height; the top bit of red is the province id's ninth bit
  png.data[k * 4] = (q >> 8) | ((pid[k] >> 8) << 7); png.data[k * 4 + 1] = pid[k] & 255; png.data[k * 4 + 2] = q & 255; png.data[k * 4 + 3] = 255;
}
fs.mkdirSync(OUT, {recursive: true});
fs.writeFileSync(path.join(OUT, 'poland1936.png'), PNG.sync.write(png, {colorType: 6, deflateLevel: 9}));

// ---------- rivers ----------
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  let idx = 0, dmax = 0;
  const [ax, az] = pts[0], [bx, bz] = pts[pts.length - 1], L = Math.hypot(bx - ax, bz - az) || 1;
  for (let k = 1; k < pts.length - 1; k++) { const d = Math.abs((bx - ax) * (az - pts[k][1]) - (ax - pts[k][0]) * (bz - az)) / L; if (d > dmax) { dmax = d; idx = k; } }
  return dmax > tol ? [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)] : [pts[0], pts[pts.length - 1]];
}
const rivers = [];
for (const f of read('ne_10m_rivers_europe').features) {
  const {scalerank, strokeweig} = f.properties;
  if (scalerank > 10) continue;
  const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const l of lines) {
    const pts = l.filter(([lo, la]) => lo > 9 && lo < 34.6 && la > 46.8 && la < 57.6).map(([lo, la]) => [toX(lo), toZ(la)]);
    if (pts.length < 2) continue;
    const s = simplify(pts, 0.8).map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
    rivers.push([Math.round((strokeweig || 0.5) * 100) / 100, s.flat()]);
  }
}
fs.writeFileSync(path.join(OUT, 'poland1936.json'), JSON.stringify({cols: COLS, rows: ROWS, provinces: seeds.map(s => [s.name, s.n, Math.round(s.x * 10) / 10, Math.round(s.z * 10) / 10, s.lab ? 1 : 0]), rivers}));
const count = new Array(15).fill(0);
for (let k = 0; k < COLS * ROWS; k++) if (nation[k] >= 0) count[nation[k]]++;
console.log('cells per nation', count.join(' '), 'provinces', seeds.length, 'rivers', rivers.length);
