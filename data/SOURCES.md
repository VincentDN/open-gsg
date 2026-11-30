# Data sources

Base data in `data/` is CC BY 4.0 (see `DATA-LICENSE.md`). The third-party inputs it was made from keep their own terms:

| Data | Used for | Source and terms |
| --- | --- | --- |
| Natural Earth 1:10m (admin 0 countries, admin 1 states and provinces, Europe lakes and rivers) | Coasts, unchanged frontiers, lakes, rivers | [naturalearthdata.com](https://www.naturalearthdata.com/), public domain |
| Terrain Tiles (terrarium encoding, zoom 6) | Height | [Terrain Tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/). Attribution as the dataset requires, including: SRTM and GMTED2010 courtesy of the U.S. Geological Survey; ETOPO1 courtesy of NOAA; "Produced using Copernicus data and information funded by the European Union - EU-DEM layers". Full list: [tilezen/joerd attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| 1936 frontiers (Corridor, Danzig, Wilno line, Riga line) | Moved borders | Hand-digitised for this project from period maps; approximate |
| World 1936 nation roster | Original scenario classifications and approximate capital coordinates in WGS84, in longitude/latitude order | [World 1936 plan](../docs/WORLD-1936-PLAN.md#4-nations-in-1936), [GeoNames](https://www.geonames.org/) (capital and seat reference, CC BY 4.0), [League of Nations mandate records](https://digitallibrary.un.org/record/3927530/files/A_C.4_W.5-EN.pdf) and [U.S. Office of the Historian mandate table](https://history.state.gov/historicaldocuments/frus1919Parisv13/ch10subch1) (historical reference) |

### World 1936 roster conventions

- The playable roster follows the plan's 73 entries. Danzig is playable as a free city. Tibet is playable as a de facto polity. These and the other scenario categories are gameplay classifications.
- Dependencies carry their ruler's base color. The map will derive their lighter tint. The shared entries keep the fourteen Poland scenario nation colors. Poland's `OTH` entry is a map fallback, so it is omitted from the roster.
- Capital points are approximate city centers or administrative seats. Examples from the start date include Nanjing for China, Rio de Janeiro for Brazil, Kaunas as Lithuania's seat of government, Sucre as Bolivia's constitutional capital, and Pretoria as South Africa's executive capital. Some dependent administrations shared a seat or administered the territory from outside its borders.
- Newfoundland is grouped under Britain for gameplay during its [Commission of Government](https://www.heritage.nl.ca/articles/politics/commission-government.php), although it retained the Dominion title. The Philippines is represented as a non-playable U.S. dependency during its Commonwealth transition. Aden Settlement and Aden Protectorate have separate IDs. The settlement was [administered through British India until 1937](https://cdn.nationalarchives.gov.uk/documents/migrated-archives-guidance.pdf).
- `ruler` supplies one map color for jointly administered territories. Egypt shared Sudan's condominium, Britain and France shared the New Hebrides, and Tangier was internationally administered. Australia administered the Nauru mandate on behalf of Australia, Britain and New Zealand.

### World 1936 ownership tables

- Coverage keys are from [Natural Earth v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/10m_cultural), public domain. The tables use country `ADM0_A3` and subdivision `adm1_code`. Historical ownership and place-name choices follow the [World 1936 plan](../docs/WORLD-1936-PLAN.md#5-1936-borders), with [Europe Politique (1936)](https://www.davidrumsey.com/luna/servlet/detail/RUMSEY~8~1~36500~1201055:Europe-Politique-) and League of Nations mandate records as historical references.
- Bhutan has a selectable entry because it has a distinct country polygon at this scale. The capital marker is at Punakha. The omitted European microstates are grouped with neighboring countries for rasterization. Antarctica receives the explicit `EXCLUDED` marker.
- Natural Earth reflects modern administrative geography. The admin-1 assignments are coarse starting points for the dated frontier overrides. This includes the Riga and Vilnius frontiers, the Dniester, and Manchukuo. Tiny modern base areas and disputed features are assigned for map continuity. These choices are scenario approximations.

### World 1936 frontier overrides

The files in [the frontier directory](scenarios/world1936/src/borders/) give the source for each adjustment. Coordinates are original simplified approximations for the scenario grid. The Poland files reuse this project's hand-digitized lines. Regional references include a [1936 European atlas](https://www.davidrumsey.com/luna/servlet/detail/RUMSEY~8~1~36500~1201055:Europe-Politique-), the [1936 Japan-Manchoukuo Year Book map](https://www.rcin.org.pl/dlibra/publication/225405/edition/219024), [colonial Africa maps](https://sahistory.org.za/sites/default/files/archive-files3/john_iliffe_africans_the_history_of_a_continentbookos.org_.pdf), and [India Office correspondence and maps](https://www.qdl.qa/en/archive/81055_vdc_100000000555.0x00029b).

- Thin enclaves, islands, and frontier strips can gain or lose a grid cell. This particularly affects Fiume, Zara, Tangier, Narva and parts of the colonial mandates. Inspect them in the rendered map during the accuracy pass.
- The Arabian protectorate boundaries and the East Asian inland divisions are generalized. The South American entries document the roadmap's approximation for Gran Chaco and Ecuador–Peru using modern geometry.

### World 1936 bake

The world bake uses public-domain Natural Earth 5.1.2 populated places, lakes, rivers and boundary layers, plus the Terrain Tiles Terrarium layer at zoom 4 under the attribution above. Terrain classes are derived from height for display. Strait links are scenario rules. The Panama and Suez canals are represented by the source coastlines at this resolution.

The World 1936 starting armies use the roster's baked province seats. Unit names and strengths are illustrative scenario values. The generator is `tools/make-units-1936.cjs`.

The visual coast, country and province contours are baked separately at 8192 × 3072 with `tools/bake-world1936-ink.cjs`. The projection, province seats, historical overlays and Natural Earth sources match the route data. The movement grid remains 4096 × 1536.

Add a row here for every new third-party input. Only data whose terms allow publishing goes in this repository.
