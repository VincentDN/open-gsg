# OpenGSG

An open-source grand strategy engine for the browser, plus a base data set. Anyone can play it and change history with it. Players describe the history they want in plain language, and an AI assistant writes the mod.

WW2044: Total War is the flagship scenario pack.

## Status

Pre-production. The engine will be split out of the WW2044: Total War vertical slice after milestone M4.

## What's here

- [World 1936](https://vincentdn.github.io/open-gsg/web/?scenario=world1936): choose a nation and move its armies on the world map.

- [`docs/PLAN.md`](docs/PLAN.md): the plan (how AI modding works, the repository, deployment, steps).
- [`data/scenarios/poland1936/`](data/scenarios/poland1936/): the first base scenario, Poland on 1 January 1936 with the real interwar borders.
- [`tools/bake-poland1936.cjs`](tools/bake-poland1936.cjs): rebuilds that scenario's map from open data.
- [`docs/WORLD-1936-PLAN.md`](docs/WORLD-1936-PLAN.md): the plan for the 1936 world map demo (pick any nation, move armies).
- [`docs/SOL-HANDOFF.md`](docs/SOL-HANDOFF.md): the prompt that hands the next task to an agent.
- [`data/SOURCES.md`](data/SOURCES.md): where the base data comes from, and the attribution it needs.

## Licences

- Engine code: MIT (see `LICENSE`).
- Base data (maps, scenarios, balance tables): CC BY 4.0 (see `DATA-LICENSE.md`).
- Mods: the licence their authors choose.

## Hosting

GitHub Pages publishes the experience homepage, playable scenarios and game design document through the **Deploy GitHub Pages** workflow. To enable the site, select **GitHub Actions** under **Settings → Pages → Build and deployment**.

- [Production](https://vincentdn.github.io/open-gsg/) publishes the `main` branch.
- [Beta](https://vincentdn.github.io/open-gsg/beta/) publishes the `beta` branch. A push to either branch rebuilds both channels from their current commits. Each channel has separate browser campaign and Barracks saves.
