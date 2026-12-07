# Plan: the 1936 world map demo (revision 2)

From the Poland 1936 scenario to the whole world on 1 January 1936. The player picks a nation and moves its armies around. Nothing else.

Revision 2, 7 December 2026. It replaces revision 1 (29 November 2026, PR #2). Everything built against revision 1 came from Codex and is being deprecated (section 2); this revision starts again from the Claude-written Poland slice. Read this file, then only the files your task names.

## 1. Goal and scope

**Demo:** a static browser page. It opens on a nation picker, shows the painted world map on 1 January 1936 with every nation in its 1936 borders, and lets the player select their own armies and send them anywhere on land.

**In scope**

- World map: terrain, seas, rivers, lakes, nation fills, province and nation borders, names. Same painted look as the Poland slice in vdn-ww2044.
- About 75 selectable nations (section 6). Colonies, mandates and protectorates are drawn in a lighter shade of their ruler's colour and are not selectable.
- Armies: one to six per selectable nation, at garrison towns, shown as flat counters.
- Moving armies: click or box-select your own armies, right-click a land target, and they march along a land route. A sea target gets "No land route".
- Camera: pan, zoom from the whole world down to province level, fly to the capital after picking a nation.

**Out of scope (do not build):** combat, economy, research, diplomacy, AI, time effects, saving, naval units, sound and music, 3D models, a top bar with resources, a waving flag, a barracks, a battle mode, the mod loader, a beta channel. A date may be shown as static text.

## 2. Deprecating the Codex work

Codex (ChatGPT) wrote everything on `main` after PR #3. Vincent judged it poor, so all of it is deprecated. Nothing built on it carries forward, and agents must not read it for reference.

### 2.1 How the authorship was established

- Pull requests #4 to #14 came from `codex/*` branches.
- Thirteen commits went straight to `main` between PRs #4 and #5 (29 November, 10:38 to 13:26 CET) with Vincent's identity and no Claude trailer. They build on the Codex T1 port and match its style, so they are treated as Codex work.
- Claude's commits all carry `Claude <noreply@anthropic.com>` and a `Claude-Session` trailer: `036d7d7`, `5acc83e`, `b37f75a`, `ba35c8e` (PRs #1 to #3). The tree at `ba35c8e` is the last Claude-only state.

### 2.2 Codex inventory

| Source | Files on `main` today |
| --- | --- |
| PR #4, T1 engine port | `web/` (engine, `index.html`, `style.css`, `img/`, `vendor/`), `tools/check.mjs` |
| Direct commits to `main` (`bd9757d` to `9835749`) | `index.html`, `site.css`, `assets/`, `.gitignore`, `docs/game-design.html`, `docs/DESKTOP-HANDOFF.md`, `.github/workflows/pages.yml`, `.github/workflows/beta.yml`, `tools/prepare-assets.mjs`, `web/js/audio.js`, `web/js/models.js`, `web/img/icons.svg`, `web/barracks/`, `web/battle/`, `web/ASSET-CREDITS.md`, `web/README.md`; edits to `README.md`, `docs/PLAN.md`, `docs/WORLD-1936-PLAN.md` |
| PRs #5 to #8, T2 to T5 data and bake | all of `data/scenarios/world1936/` (`nations.json`, `scenario.json`, `units.json`, `src/owners.csv`, `src/admin1-overrides.csv`, `src/names1936.csv`, 15 files in `src/borders/`, four baked files), `tools/bake-world1936.cjs`, `tools/world1936-*.cjs`, `tools/prepare-world1936.sh`, `tools/check-data.cjs`, `tools/check-world1936.mjs`, `.github/workflows/world-data.yml`; additions to `data/SOURCES.md` |
| PRs #9 to #13, T6 to T10 renderer, labels, picker, armies, publishing | `web/js/atlas.js`, `atlas-data.js`, `atlas-view.js`, `atlas-units.js`, `labels.js`, `picker.js`, `route.js`, `web/atlas.css`, `tools/make-units-1936.cjs` |
| PR #14, map art | `tools/bake-world1936-ink.cjs`, `world1936.ink.webp`, `web/js/atlas-models.js`, `web/js/map-noise.js`, changes across `web/js/` |
| Unmerged branches | `beta`, all 14 `codex/*` branches |

About 11 MB of tracked files, of which 9 MB is baked world data.

Claude-written and kept: `LICENSE`, `DATA-LICENSE.md`, `data/scenarios/poland1936/`, `tools/bake-poland1936.cjs`, and the `ba35c8e` versions of `README.md`, `docs/PLAN.md` and `data/SOURCES.md`.

### 2.3 Recommendation: archive by tag, then remove from `main`

1. Tag the current `main` as `archive/codex-2026-12-07`, and tag each unmerged `codex/*` branch head and `beta` as `archive/codex-<branch>`. Tags keep every byte recoverable at no cost.
2. In one pull request (task D0), delete every Codex file listed above and restore `README.md`, `docs/PLAN.md` and `data/SOURCES.md` to their `ba35c8e` versions. Mostly deletions, so it is cheap.
3. Delete the `beta` and `codex/*` branches once the tags exist.
4. Vincent turns off GitHub Pages in the repository settings (Settings, then Pages), because removing the workflow leaves the last Codex build online. The demo moves to vincentdenil.com (section 9).

**Why not a `deprecated/` folder:** agents would find it and read it (tokens spent on code we do not want copied), GitHub Pages or a copy step could still serve it, and 11 MB would stay in every checkout. The tag gives the same recoverability.

**One caution:** `web/barracks/` and `web/battle/` brought WW2044 material (the strategic map's audio and model code, Riposte-derived soldier art, sound credits) into this public repository, which revision 1 had ruled out. Removing it from `main` does not remove it from public history. Rewriting history is a separate decision for Vincent; this plan does not do it.

## 3. Starting point

- `data/scenarios/poland1936/`: baked Poland map (1536 x 1024 cells, 297 provinces, 122 rivers, 15 nations) and `scenario.json`.
- `tools/bake-poland1936.cjs`: rasterises Natural Earth countries, applies hand-digitised 1936 frontiers, gives each nation's cells to the nearest seat town (Voronoi within a nation), samples Terrain Tiles for height, writes WebP plus JSON. The world bake follows the same method.
- The engine, written by Claude for Vincent: vdn-ww2044 `projects/total-war/strategic-map/js/` (`world.js`, `map.js`, `overlay.js`, `units.js`, `main.js`, about 1,100 lines, buildless three.js r169). It comes over under MIT. **Leave behind:** `audio.js` and all audio, 3D models and `GLTFLoader`, the YouTube soundtrack, the PSD tools, Engage and fog of war, and the WW2044 names and branding.

What changes for a world map:

| Poland slice | World demo | Why |
| --- | --- | --- |
| 9-bit province id (max 511) | 16-bit id | About 1,500 provinces |
| Coast and border distances computed at load | Baked into a texture | 6 million cells would take seconds |
| Names and rivers painted into one 4096 px texture | 2D canvas over the map, redrawn on camera change | One texture cannot stay sharp from world to province zoom |
| Projection centred on Warsaw | Plate carrée, constants in `scenario.json` | One place for every constant |
| Moves are straight lines | Routes on the province graph | Straight lines cross seas |
| 15 nations hard-coded in `world.js` | `nations.json` | Data, not code |

## 4. Map specification

- **Projection:** plate carrée (x = longitude, z = −latitude), central meridian 11° E so the edge falls in the Bering Strait. Latitudes 78° N to 56° S. No wrap; the camera clamps at the edges.
- **Grid:** 4096 x 1536 cells, about 0.088° per cell (10 km at the equator), in `scenario.json` as `cols`, `rows`, `lon0`, `lat_top`, `lat_bottom`. No constants in code.
- **Map units:** 1 unit = 0.1°, so the world is 3600 x 1340 units.
- **Baked files** in `data/scenarios/world1936/`, lossless WebP without alpha:
  - `world1936.ids.webp`: R and G = province id + 1 (0 = water), B = signed coast distance (128 = coast, step = half a cell).
  - `world1936.height.webp`: R and G = height in metres + 500, B = distance to a nation border (half-cell steps, clamped at 255).
  - `world1936.json`: `provinces` as `[name, nationIndex, x, z, isSeat, terrainClass]`, `adjacency` (land neighbours plus straits), `rivers` as `[scalerank, width, [x, z, ...]]`, `labels` (nation label anchor and size).
- **Size:** under 12 MB for all world data. Check with `ls -l`, never by opening files.
- **Provinces:** seats from Natural Earth `ne_10m_populated_places` by population rank, roughly one per 40,000 km² of land, at least one per selectable nation, at most 1,600. Cells go to the nearest seat of the same nation.
- **Names:** modern town names unless `src/names1936.csv` overrides: Königsberg, Danzig, Breslau, Stettin, Lwów, Wilno, Stalingrad, Leningrad, Peiping, Mukden, Hsinking, Batavia, Saigon, Bombay, Madras, Calcutta, Léopoldville, Elisabethville, Salisbury, Lourenço Marques. Istanbul, Iran and Siam stay as they are.

## 5. 1936 borders

**Method:** Natural Earth 10m countries, then admin-1 regions, then hand-drawn polygons, from three small text sources in `data/scenarios/world1936/src/`:

1. `owners.csv`: `adm0_a3, nation_id`, keyed on Natural Earth v5.1.2 `ADM0_A3`. One line per modern country (Kenya → `GBR` as ruler). Antarctica excluded.
2. `admin1-overrides.csv`: `adm1_code, nation_id, note` for whole regions: Kaliningrad → Germany; western Ukraine and Belarus oblasts and Vilnius → Poland; Moldova and Chernivtsi → Romania; Zakarpattia → Czechoslovakia; Hatay → French Syria; Korea → Japan; Heilongjiang, Jilin, Liaoning → Manchukuo; Tuva → Tannu Tuva; Xizang → Tibet.
3. `borders/*.geojson`: hand-drawn overrides, one file per change, each with a `source` property naming the period map consulted. Applied in file-name order. Reuse the Poland bake's Corridor, Danzig, Wilno and Riga lines. New: Finland's 1920 border (Karelian Isthmus, Ladoga Karelia, Petsamo); Petseri and Abrene; Budjak and Southern Dobruja; Istria, Fiume, Zara and the Dodecanese; Karafuto and the Kurils; Jehol, Hulunbuir and Kwantung; Eupen-Malmedy, Saar, Sudetes, separate Austria; the Moroccan zones, Tangier and Ifni; British and Italian Somaliland; the Cameroons and Togolands; Aden and the Gulf protectorates; Gran Chaco and Ecuador-Peru as today's lines, marked approximate.

**Rights:** Natural Earth is public domain; Terrain Tiles need the attribution in `data/SOURCES.md`. Never import geometry from historical-basemaps (GPL-3.0) or CShapes (non-commercial); they may be looked at as a cross-check only, like Wikipedia maps. Hand-drawn polygons are original work. Unclear terms go to Vincent before use, following the rights review sheet convention.

**Accuracy:** readable at the 10 km grid. Every approximation is listed in `data/SOURCES.md` with a neutral note.

## 6. Nations in 1936

`data/scenarios/world1936/nations.json`: `id` (three letters), `name`, `color`, `capital` `[lon, lat]`, `kind` (`sovereign`, `dominion`, `puppet`, `colony`, `mandate`, `protectorate`, `condominium`), `ruler` (for non-selectable kinds), `selectable`, `continent`. Muted, distinct neighbouring colours; the Poland slice keeps its 15 colours.

Selectable:

- **Europe:** United Kingdom, Irish Free State, France, Belgium, Netherlands, Luxembourg, Switzerland, German Reich, Austria, Czechoslovakia, Poland, Free City of Danzig, Lithuania, Latvia, Estonia, Finland, Sweden, Norway, Denmark, Iceland, Spain, Portugal, Italy, Hungary, Romania, Yugoslavia, Bulgaria, Albania, Greece, Turkey, Soviet Union.
- **Middle East and Africa:** Egypt, Iraq, Iran, Saudi Arabia, Yemen, Muscat and Oman, Afghanistan, Ethiopia, Liberia, Union of South Africa.
- **Asia and the Pacific:** Japan, Manchukuo, Republic of China, Mongolia, Tannu Tuva, Tibet, Nepal, Bhutan, Siam, Australia, New Zealand.
- **Americas:** United States, Canada, Mexico, Guatemala, Honduras, El Salvador, Nicaragua, Costa Rica, Panama, Cuba, Haiti, Dominican Republic, Colombia, Venezuela, Ecuador, Peru, Bolivia, Paraguay, Chile, Argentina, Uruguay, Brazil.
- Micro-states are left out.

Not selectable, coloured by ruler: British India (with Burma), Ceylon, Malaya, Hong Kong, Newfoundland, Palestine, Transjordan, French Syria and Lebanon, French Indochina, the Dutch East Indies, Portuguese Timor, the Philippines (USA), Korea, Taiwan and Karafuto (Japan), the South Seas Mandate, Libya, Eritrea, Italian Somaliland, Anglo-Egyptian Sudan, South West Africa, Greenland, and every other colony.

## 7. Engine

A static, buildless folder `web/`: plain ES modules, three.js r169 vendored with its licence, no npm at runtime. `index.html?scenario=world1936` (default) and `?scenario=poland1936` both work.

- `world.js`: projection and grid from `scenario.json`; decode textures with `createImageBitmap(..., {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})`; 16-bit ids; no distance work at load.
- `map.js`: coast and nation-border distance from textures; province borders by a neighbour-id test in the shader; colony shade (ruler colour 35% towards paper).
- `labels.js`: 2D canvas over WebGL, redrawn on camera change, culled to the screen. Nation names scale with size and fade at province zoom; seats from mid zoom; rivers by scalerank.
- `units.js`: flat counters in the nation colour with a NATO-style symbol and a strength number, drawn to a small canvas texture.
- `route.js`: A* over province adjacency, then a straight hop to the click point. Straits from `scenario.json` (Dover, Øresund, Bosporus, Gibraltar, Messina, Kerch, Bab-el-Mandeb, Malacca, Tsugaru, Bering) count as land.
- `picker.js`: opening screen, nations grouped by continent with swatch and name, plus search. Picking flies to the capital. A "Change nation" button reopens it.
- `main.js`: camera, input, selection and box select from the slice; only the player's armies take orders.

**Look:** Oswald for headings, Barlow for body text. No eyebrow or kicker text above headings anywhere.

## 8. Armies

`data/scenarios/world1936/units.json`: `[name, nationId, kind, lon, lat, strength]`, generated by `tools/make-units-1936.cjs` from a short size table. Six counters for the great powers (UK, France, Germany, Italy, USSR, Japan, USA), four for middle powers (Poland, Czechoslovakia, Romania, Yugoslavia, Spain, Turkey, China, Brazil, Argentina), two for the rest, one for the smallest. At the capital and the largest towns, with plausible names ("1st Army", "Northern Group"). Strengths are illustrative and marked so in the file.

## 9. Deployment

Build stays in open-gsg; the demo is published as a static copy on vincentdenil.com at `/projects/open-gsg/world1936/`, linked from `/projects/` and carrying `<meta name="robots" content="noindex">` and `<meta name="seo_hidden" content="true">`, per the site's rules. A small copy script in open-gsg (`tools/publish-site.sh`) copies `web/` and the scenario data into a vincentdenil-site checkout; the site PR does the rest. GitHub Pages for open-gsg stays off.

## 10. Checks

- `tools/check-data.cjs`: every province has a nation; every selectable nation has a province, an army and a capital on land; adjacency is two-way; ids unique; data under 12 MB. Prints a few lines.
- `tools/check.mjs`: Playwright, headless, muted, 1280 x 720. No console errors; picks Poland, Japan and Brazil and reaches each capital; one army crosses a land border and arrives; a sea order gets "No land route"; frame time under 16 ms at world and province zoom. Prints a short JSON summary. Screenshots go to a scratch folder.

## 11. Tasks

One pull request each, in order. Each is sized for one session on a $20 plan: under about 300 changed lines of hand-written code (copied files, data rows and deletions don't count), and only the "Reads" files are opened. All code tasks go to Claude Code (Sonnet is enough unless the task says otherwise). ChatGPT can be used as a chat for cheap fact checks, such as a list of 1936 place names, pasted into the task by Vincent; it does not write to the repository.

| # | Task | Reads | Writes | Done when |
| --- | --- | --- | --- | --- |
| D0 | Archive and remove the Codex work (section 2.3) | section 2 | tags; deletions; `README.md`, `docs/PLAN.md`, `data/SOURCES.md` restored | `main` holds only the files listed as kept, plus this plan; tags exist |
| E1 | Copy the Poland engine into `web/` with `cp`, then strip the leave-behind list | the five vdn-ww2044 `js/` files, `index.html` | `web/` | Poland opens from `web/?scenario=poland1936` with no audio, models or Engage |
| E2 | Flat counters instead of models | `web/js/units.js` | `web/js/units.js` | Poland armies show as counters and still move |
| E3 | `tools/check.mjs`, Poland smoke check | section 10, `web/js/main.js` | `tools/check.mjs` | Passes on Poland |
| N1 | `nations.json` | section 6 | `nations.json` | About 75 selectable plus colonies; unique ids |
| N2 | `owners.csv` | section 5, Natural Earth `ADM0_A3` column printed by a one-line script | `src/owners.csv` | Every Natural Earth country has an owner |
| N3 | `admin1-overrides.csv` and `names1936.csv` | section 5, admin-1 codes printed for the named countries only | both files | Every region in section 5 is listed |
| N4 | Hand-drawn borders, Europe | section 5, the Poland bake's frontier block | `src/borders/0*.geojson`, `SOURCES.md` | Each European item has a file with `source` |
| N5 | Hand-drawn borders, rest of the world | section 5 | `src/borders/1*.geojson`, `SOURCES.md` | Each remaining item has a file with `source` |
| B1 | Bake part 1: ownership raster and `check-data.cjs` | `tools/bake-poland1936.cjs`, sections 4 and 5 | `tools/bake-world1936.cjs`, `tools/check-data.cjs` | Every land cell has a nation; prints a per-nation cell count |
| B2 | Bake part 2: seats, provinces, adjacency, straits | B1 script | same | Province count 1,200 to 1,600; `check-data.cjs` passes |
| B3 | Bake part 3: height, distances, rivers, labels; write the four files | B2 script, section 4 | same, baked files | Under 12 MB; bake under ten minutes |
| E4 | World scale: `scenario.json` projection, 16-bit ids, baked distances, camera clamps (Opus) | `world.js`, `map.js`, `main.js` | same | World renders at 60 fps at world zoom; Poland still works |
| E5 | Shader province borders and colony shade (Opus) | `map.js` | `map.js` | Borders read at province zoom; colonies lighter |
| E6 | `labels.js` and rivers | `overlay.js`, section 7 | `labels.js`, remove `overlay.js` | Names readable at every zoom, no overlap at world zoom |
| E7 | Nation picker and fly-to | section 7, `index.html` | `picker.js`, `index.html` | Any selectable nation can be picked |
| E8 | `units.json` and `make-units-1936.cjs` | section 8 | both | Every selectable nation has an army |
| E9 | `route.js`, orders and "No land route" | section 7, `main.js` | `route.js`, `main.js` | Army crosses a border; sea order refused |
| C1 | World checks in `check.mjs`, accuracy screenshots | section 10 | `tools/check.mjs` | All checks pass; screenshots of seven regions reviewed by Vincent, fixes go to N2 to N5 files |
| P1 | Publish on vincentdenil.com | section 9 | `tools/publish-site.sh`; site PR | Linked from `/projects/`, `noindex` set, opens on the live site |

Parallel: D0 first. Then E1 to E3 and N1 to N5 can run side by side. B1 needs N1 and N2; B3 needs N3 to N5. E4 needs E1 and B3.

## 12. Working rules for agents

- Spend tokens on decisions, not bytes. Never open WebP, PNG, GeoJSON, baked JSON or vendored files; inspect them with a script that prints counts or a few rows.
- Copy files with `cp` and then edit, rather than retyping them.
- Never read anything under the `archive/codex-*` tags.
- Downloads go to a scratch folder outside the repository; the bake script header lists their URLs. Commit only baked outputs.
- Plain JavaScript, no frameworks, no build step, no new runtime dependencies. Bake tools may use `pngjs` and Node's standard library. Files under about 400 lines.
- Before opening a PR, run `check-data.cjs` and `check.mjs` once they exist, and paste their summaries.
- Unclear rights: don't commit, list it in the PR for Vincent.
- Update this plan in the same PR when a decision changes.

## 13. Open decisions for Vincent

1. **Deprecation method:** archive tag and removal (recommended, section 2.3) or a `deprecated/` folder.
2. **Hosting:** vincentdenil.com `/projects/open-gsg/world1936/` (recommended, matches the project brief) or re-enable GitHub Pages later with a new workflow.
3. **Public history:** whether the WW2044 material Codex pushed should be purged from history. Not part of this plan.
4. **Grid size:** 4096 x 1536 makes Poland coarser than the slice. Doubling means tiled textures and four times the data. Decide after E4.
