# Plan: the 1936 world map demo

From the Poland 1936 scenario to the whole world on 1 January 1936. The player picks any nation and moves its armies around. Written 29 November 2026 for the implementing agents (Sol agents, Claude Code, Codex). Read this file, then only the files your task names.

## 1. Goal and scope

**Demo:** a static browser page in this repository. It opens on a nation picker, shows the painted world map on 1 January 1936 with every nation in its 1936 borders, and lets the player select their own armies and send them anywhere on land.

**In scope**

- World map: terrain, seas, rivers, lakes, nation fills, province and nation borders, names. Same painted look as the Poland slice.
- About 75 selectable nations (sovereign states and dominions in 1936, section 4). Colonies, mandates and protectorates are drawn in a lighter shade of their ruler's colour and are not selectable.
- Armies on the map: one to six per selectable nation, placed at real garrison towns.
- Moving armies: click or box-select your own armies, right-click a land target, and they march along a land route. A target in the sea is refused with a short message.
- Camera: pan, zoom from the whole world down to province level, a fly-to of your capital after you pick a nation.

**Out of scope (do not build):** combat, the economy, research, diplomacy, AI opponents, the clock's effects, saving, naval units, sound and music, the mod loader. The clock may be shown, but nothing happens over time except marching.

**Budget:** each task in section 9 fits one session on a $20 plan (Claude Pro or ChatGPT Plus), lands as one pull request, and changes fewer than about 600 lines.

## 2. Starting point

Already in this repository:

- `data/scenarios/poland1936/`: baked Poland map (1536 x 1024 cells, 297 provinces, 122 rivers, 15 nations) and `scenario.json`.
- `tools/bake-poland1936.cjs`: the bake. It rasterises Natural Earth countries, applies hand-digitised 1936 frontiers, shares each nation's cells out to the nearest seat town (Voronoi within a nation), samples Terrain Tiles for height and writes a WebP plus JSON. **The world bake follows the same method.**

The engine is in the private repository vdn-ww2044 under `projects/total-war/strategic-map/js/` (`world.js`, `map.js`, `overlay.js`, `units.js`, `main.js`, about 1,100 lines of buildless three.js r169). Vincent wrote it, so it can come over under MIT. **Leave behind:** the WW2044 3D models and unit renders, the audio and the YouTube soundtrack, the PSD tools, the battle hand-off ("Engage"), and the WW2044 names and branding. Use simple original unit counters instead (section 7).

What has to change for a world map:

| Poland slice | World demo | Why |
| --- | --- | --- |
| Province id in 9 bits (max 511) | 16-bit id | About 1,500 provinces |
| Distance fields (coast, borders) computed in the browser at load | Baked offline into a texture | 6 million cells: the chamfer and blur would take seconds |
| Names and rivers painted into one 4096 px overlay texture | Drawn each frame on a 2D canvas over the map, only for what is on screen | One texture cannot stay sharp from world view to province view |
| Projection centred on Warsaw, map units fixed | Plate carrée, from `scenario.json` | One place for every constant |
| Moves are straight lines | Routes along the province graph | Straight lines cross seas |
| 15 nations, hard-coded in `world.js` | `nations.json` | Data, not code |

## 3. Map specification

- **Projection:** plate carrée (equirectangular, x = longitude, z = −latitude). Central meridian 11° E, so the left and right edge falls at 169° W, in the Bering Strait. Latitudes 78° N to 56° S (no Antarctica). No east-west wrap in the demo; the camera clamps at the edges.
- **Grid:** 4096 x 1536 cells, about 0.088° per cell (around 10 km at the equator). Keep this in `scenario.json` (`cols`, `rows`, `lon0`, `lat_top`, `lat_bottom`) and read it everywhere; no constants in code.
- **Map units:** 1 unit = 0.1°, so the world is 3600 x 1340 units. Unit and camera sizes are tuned once for this in task T5.
- **Baked files** in `data/scenarios/world1936/`, all lossless WebP, no alpha channel (alpha breaks exact values on some browsers):
  - `world1936.ids.webp`: R and G = province id + 1 (0 = sea or lake), B = signed coast distance (128 = coast, step 1 = half a cell, clamped).
  - `world1936.height.webp`: R and G = height in metres + 500 (16 bits), B = distance to a nation border (0 to 255, half-cell steps, clamped).
  - `world1936.json`: `provinces` as `[name, nationIndex, x, z, isSeat, terrainClass]`, `adjacency` as an array of neighbour id arrays (land neighbours only, plus listed straits), `rivers` as `[scalerank, width, [x, z, ...]]`, `labels` (nation label anchors and sizes).
  - Province border distance is cheap to work out in the shader from neighbouring ids, so it is not baked.
- **Size target:** under 12 MB for all world data. Check with `ls -l` in the task, never by opening the files.
- **Provinces:** seats are towns from Natural Earth populated places (`ne_10m_populated_places`), picked by population rank so that land gets roughly one seat per 40,000 km², with at least one seat per selectable nation and at most about 1,600 in all. Each nation's cells go to the nearest seat of the same nation (same as the Poland bake). Deserts, tundra and jungle get bigger provinces automatically because they have fewer towns.
- **Names:** 1936 names. Use the town's modern name unless `data/scenarios/world1936/src/names1936.csv` overrides it. Seed that file with the obvious ones: Königsberg, Danzig, Breslau, Stettin, Lwów, Wilno, Stalingrad, Leningrad, Peiping, Mukden, Hsinking (the Manchukuo capital, today's Changchun), Batavia, Saigon, Bombay, Madras, Calcutta, Léopoldville, Elisabethville, Salisbury and Lourenço Marques. Some stay as they are: Istanbul (official since 1930), Iran (renamed from Persia in 1935) and Siam (renamed Thailand only in 1939).

## 4. Nations in 1936

`data/scenarios/world1936/nations.json`, one entry per nation: `id` (three letters), `name`, `long`, `color`, `capital` `[lon, lat]`, `kind` (`sovereign`, `dominion`, `puppet`, `colony`, `mandate`, `protectorate`, `condominium`), `ruler` (id, for the non-selectable kinds), `selectable` (true for sovereign, dominion and puppet). Colours: muted, distinct neighbours, the Poland slice colours kept for its 15 nations.

Selectable (about 75):

- **Europe:** United Kingdom, Irish Free State, France, Belgium, Netherlands, Luxembourg, Switzerland, German Reich, Austria, Czechoslovakia, Poland, Free City of Danzig, Lithuania, Latvia, Estonia, Finland, Sweden, Norway, Denmark, Iceland, Spain (the Republic; the civil war starts in July), Portugal, Italy, Hungary, Romania, Yugoslavia, Bulgaria, Albania, Greece, Turkey, Soviet Union.
- **Middle East and Africa:** Egypt, Iraq, Iran, Saudi Arabia, Yemen, Muscat and Oman, Afghanistan, Ethiopia (at war with Italy since October 1935), Liberia, Union of South Africa.
- **Asia and the Pacific:** Japan, Manchukuo, Republic of China, Mongolia, Tannu Tuva, Tibet (de facto), Nepal, Bhutan, Siam, Australia, New Zealand.
- **Americas:** United States, Canada, Mexico, Guatemala, Honduras, El Salvador, Nicaragua, Costa Rica, Panama, Cuba, Haiti, Dominican Republic, Colombia, Venezuela, Ecuador, Peru, Bolivia, Paraguay, Chile, Argentina, Uruguay, Brazil.
- Micro-states (Andorra, Liechtenstein, Monaco, San Marino, Vatican) are not on a 10 km grid; leave them out.

Not selectable, coloured by ruler: British India (with today's Pakistan, Bangladesh and Burma), Ceylon, Malaya, Hong Kong, Newfoundland, Palestine, Transjordan, French Syria and Lebanon (with Hatay), French Indochina, the Dutch East Indies (with western New Guinea), Portuguese Timor, the Philippine Commonwealth (USA), Korea, Taiwan and Karafuto (Japan), the South Seas Mandate, Libya, Eritrea and Italian Somaliland, Anglo-Egyptian Sudan, South West Africa (South Africa), Greenland, and every African, Caribbean, Pacific and South American colony.

## 5. 1936 borders

**Method:** start from Natural Earth 10m countries, then admin-1 regions (states, provinces, oblasts), then hand-drawn polygons. Three source files, all small text, all in `data/scenarios/world1936/src/`:

1. `owners.csv`: `ne_admin0_iso, nation_id`. The key is Natural Earth v5.1.2 `ADM0_A3`, which also identifies features without an ISO 3166 code. Most of the world is one line per modern country (Kenya → `KEN` with `GBR` as ruler). Antarctica is explicitly excluded.
2. `admin1-overrides.csv`: `ne_admin1_code, nation_id, note`. Use Natural Earth `adm1_code`, with `iso_3166_2` as a fallback where it names one region. For whole regions that changed hands (Kaliningrad → German Reich, western Ukraine and Belarus oblasts → Poland, Vilnius → Poland, Moldova and Chernivtsi → Romania, Zakarpattia → Czechoslovakia, Hatay → Syria (France), Korea → Japan, Heilongjiang, Jilin, Liaoning → Manchukuo, Tuva → Tannu Tuva, Xizang → Tibet).
3. `borders/*.geojson`: hand-drawn polygons that override everything else, one file per change, each with a `source` property naming the period map consulted. Reuse the Poland bake's Corridor, Danzig, Wilno and Riga lines. New ones:
   - Finland's 1920 border: Karelian Isthmus, Ladoga Karelia, Petsamo.
   - Estonia's Petseri and Latvia's Abrene.
   - Romania's Budjak (south of Bessarabia) and Southern Dobruja.
   - Italy's Istria, Fiume and Zara; the Dodecanese.
   - Karafuto (Sakhalin south of 50° N) and the Kurils to Japan.
   - Manchukuo's Jehol and Hulunbuir; Kwantung to Japan.
   - Germany's 1936 western and southern lines where today's differ (Eupen-Malmedy is Belgian, Saar is German since 1935, Sudetes are Czechoslovak, Austria is separate).
   - Morocco's French and Spanish zones and Tangier; Ifni; British and Italian Somaliland; the Cameroons and Togolands split French and British.
   - Aden and its protectorate apart from Yemen; Kuwait, Bahrain, Qatar and the Trucial States as British protectorates.
   - Gran Chaco and Ecuador-Peru: use today's lines and mark them approximate in `SOURCES.md` (both were disputed in 1936).

**Overlay order:** read the numbered GeoJSON files in lexical order and each feature in file order. Use `properties.admin0` to clip to the original Natural Earth land ownership and optional `properties.from` to restrict the currently assigned nation. `outside: true` applies the feature outside its polygon within that clip. Features with null geometry document a retained baseline.

**Rights:** Natural Earth is public domain and Terrain Tiles need the attribution already in `data/SOURCES.md`. Do **not** import geometry from historical border datasets: aourednik/historical-basemaps is GPL-3.0 and CShapes 2.0 is non-commercial, so neither fits CC BY 4.0 base data. They may be opened side by side as a visual cross-check only. Hand-drawn polygons are original work. Wikipedia and Wikimedia maps are for reading only, too. Anything with unclear terms goes to Vincent for review before it is used.

**Accuracy:** good enough to read correctly at the 10 km grid. Every approximation goes in `data/SOURCES.md`. Contested or sensitive borders get a neutral note there, not an opinion.

## 6. Engine changes

Build the demo as a static, buildless folder `web/` (plain ES modules, three.js r169 vendored under MIT with its licence file, no npm at runtime). One `index.html`, a `?scenario=world1936` parameter (default) and `?scenario=poland1936` still working. In T1, Poland is the default until world support lands.

- `world.js`: read `scenario.json` for the projection and grid; decode the two textures with `createImageBitmap(..., {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})`; 16-bit ids; no distance transforms at load.
- `map.js`: take the coast and nation border distance from the textures; province borders from a neighbour-id test in the shader; a colony shade (ruler colour mixed 35% towards paper); a plane of about 1,024 x 384 segments, or two levels of detail if frame time is above 16 ms on the test machine.
- `labels.js` (new, replaces the label and river half of `overlay.js`): a 2D canvas over the WebGL canvas, redrawn on camera change only. Nation names scale with the nation's size and fade out at province zoom; province seats appear from mid zoom; rivers by Natural Earth scalerank (big rivers at world zoom, all at province zoom). Cull to the screen.
- `units.js`: original counters (a flat plate in the nation's colour with a NATO-style symbol for infantry, armour or mechanised and the strength number), drawn on a small canvas texture. No 3D models. Icons from game-icons.net are fine if credited (CC BY 3.0).
- `route.js` (new): A* over the province adjacency graph from the province under the army to the target province, then a straight hop to the exact click point. Straits listed in `scenario.json` (Dover, Øresund, Bosporus, Gibraltar, Messina, Kerch, Bab-el-Mandeb, Malacca, Tsugaru, Bering) count as land links. No route: show "No land route" and do nothing.
- `picker.js` (new): the opening screen. Selectable nations grouped by continent, each as a colour swatch and name, plus a search box. Picking sets the player nation, closes the picker and flies the camera to the capital. A small "Change nation" button reopens it.
- `main.js`: keep the camera, input, selection and box select from the slice; drop Engage, sound and the PSD hooks; only the player's armies can be ordered.

## 7. Armies at the start

`data/scenarios/world1936/units.json`: `[name, nationId, kind, lon, lat, strength]`. Generate it with `tools/make-units-1936.cjs` from a short table of army sizes. Six counters for the great powers (UK, France, Germany, Italy, USSR, Japan, USA), four for the middle powers (Poland, Czechoslovakia, Romania, Yugoslavia, Spain, Turkey, China, Brazil, Argentina), two for the rest, one for the smallest. Place them at the capital and the largest towns of the nation, with period-plausible names (for example "Western Military District", "1st Army", "Northern Group"). Strength numbers are illustrative only and should be marked as such in the data file.

## 8. Checks

- `tools/check.mjs` starts in T1 as a Poland smoke check. Run it with Playwright and its Chromium installed as local test tools. T9 extends it to the following world checks (headless, muted, 1280 x 720, device scale 1): no console errors; it picks Poland, then Japan, then Brazil and the camera reaches each capital; it orders one army across a land border and it arrives; it orders an army into the sea and gets "No land route"; frame time is under 16 ms at world zoom and province zoom. Prints a JSON summary of a few lines. Saves screenshots to a scratch folder, not the repository.
- `tools/check-data.cjs`: every province has a nation, every selectable nation has at least one province, one army and a capital on land, every adjacency is two-way, `nations.json` ids are unique, total data under 12 MB.
- Accuracy screenshots (task T9): Central Europe, the Baltic and Finland, the Balkans, the Middle East, East Asia, Africa, South America. Compared against the list in section 5.

## 9. Tasks

One pull request each, in this order. "Reads" lists the only files to open. Data tasks suit ChatGPT or Codex; engine and shader tasks suit Claude.

| # | Task | Reads | Writes | Done when |
| --- | --- | --- | --- | --- |
| T1 | Port the Poland engine to `web/`, with counters instead of models and nothing from section 2's leave-behind list | the five vdn-ww2044 `js/` files, `scenario.json` | `web/`, `web/vendor/`, `tools/check.mjs` | Poland demo runs from `web/`, `check.mjs` passes for Poland |
| T2 | `nations.json` for 1936 | sections 4 and 5 | `data/scenarios/world1936/nations.json` | About 75 selectable entries plus rulers' colonies; `check-data.cjs` part for nations passes |
| T3 | Ownership tables | sections 4 and 5, Natural Earth attribute lists (print the columns only, never whole GeoJSON) | `src/owners.csv`, `src/admin1-overrides.csv`, `src/names1936.csv` | Every Natural Earth country has an owner |
| T4 | Hand-drawn 1936 borders | section 5, the Poland bake's frontier block | `src/borders/*.geojson`, `data/SOURCES.md` | Every item in the section 5 list has a file with a `source` |
| T5 | World bake | `tools/bake-poland1936.cjs`, sections 3 and 5 | `tools/bake-world1936.cjs`, the four baked files | Bake runs in under ten minutes; `check-data.cjs` passes; sizes under target |
| T6 | Engine to world scale: projection, 16-bit ids, baked distances, shader province borders, camera limits, colony shade | `web/js/world.js`, `web/js/map.js`, `web/js/main.js` | same | World map renders, 60 frames per second at world zoom |
| T7 | Labels and rivers layer | `web/js/overlay.js`, section 6 | `web/js/labels.js` | Names readable at every zoom, no overlap at world zoom |
| T8 | Nation picker and fly-to | section 6 | `web/js/picker.js`, `web/index.html` | Picking any selectable nation works |
| T9 | Armies, routes and the full check | sections 6 to 8 | `units.json`, `tools/make-units-1936.cjs`, `web/js/route.js`, `tools/check.mjs` | Every check in section 8 passes; accuracy screenshots reviewed, fixes go back to T3 or T4 files |
| T10 | Publish the world demo | GitHub Pages workflow and experience homepage | OpenGSG experience homepage | World 1936 is linked from the homepage and opens on GitHub Pages |

T2, T3 and T4 can run in parallel with T1. T5 needs T2 to T4. T6 needs T1 and T5.

## 10. Working rules for agents

- **Spend tokens on decisions, not on bytes.** Never open WebP, PNG, GeoJSON, baked JSON or vendored files. Inspect them with a script that prints counts, sizes, a few sample rows or one property list.
- Downloads (Natural Earth, Terrain Tiles) go to a scratch folder outside the repository and are listed in the bake script's header with their URLs. Only baked outputs are committed.
- Plain JavaScript, no frameworks, no build step, no new runtime dependencies. Bake tools may use `pngjs` and Node's standard library.
- Keep each file under about 400 lines. Comment the why, not the what.
- Before opening a PR, run `tools/check-data.cjs` and, from T1 on, `tools/check.mjs`. Paste their summaries in the PR description.
- Fonts: Oswald for headings, Barlow for body text, from Google Fonts. No antique serifs.
- Anything with unclear rights (an image, a font, a dataset) is not committed. List it in the PR for Vincent to clear.
- Update this plan when a decision changes, in the same PR.

## 11. Open decisions for Vincent

1. **Hosting (decided):** use this repository’s GitHub Pages site for now. The experience homepage links to the playable demos and the game design document. A separate domain or link from vincentdenil.com can be considered later.
2. **Grid size:** 4096 x 1536 keeps the download small but makes Poland coarser than in the slice. Doubling it to 8192 x 3072 means tiled textures and about four times the data. Start small; decide after T6.
3. **Colonies:** not selectable in the demo. Making them selectable later is a data change (`selectable: true`), not an engine change.
