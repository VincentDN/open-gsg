# Scenario: Poland, 1 January 1936

Poland and its neighbours with the real interwar borders. This is the first scenario of WW2044: Total War, "Poland Is Not Yet Lost!", where 2039 technology meets Germany and the USSR. It is the base data set OpenGSG starts from.

| File | What it holds |
| --- | --- |
| `scenario.json` | Start date, the map's projection and size, and the 15 nations with their colours |
| `poland1936.webp` | Lossless 1536 x 1024 grid: height and province per cell (R bit 7 and G = province id, R bits 0-6 and B = (height + 20) * 390) |
| `poland1936.json` | Provinces as `[name, nation index, x, z, is seat]`, plus the rivers as `[width, [x, z, ...]]` |

Map units: +x east, +z south, sea level 0. Equirectangular projection centred on 21.75° E, 52.2° N.

## Rebuilding it

`tools/bake-poland1936.cjs` bakes both files offline (Node and `pngjs@7`). It writes a PNG; convert it to lossless WebP afterwards. See the comment at the top of the script for the inputs.

## Accuracy

Today's borders give the coasts and the frontiers that did not move. The 1936 frontiers that did move (the German-Polish border with the Corridor, the Free City of Danzig, the Polish-Lithuanian line and the Riga line) are hand-digitised from period maps and are approximate. Province seats are real towns, with Polish names for interwar Poland and period names elsewhere.

Sources and attribution: [`data/SOURCES.md`](../../SOURCES.md).
