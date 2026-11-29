# OpenGSG plan: an open alt-history simulator

> Moved from the WW2044: Total War game design document (section 14, v0.1, 25 November 2026) on 28 November 2026. This file is now the source of truth.

**Idea.** Once the slice works, split it into an open engine and its content. **OpenGSG** is the open-source grand strategy engine plus a base data set. Anyone can play it in the browser and change history with it. WW2044: Total War becomes its flagship scenario pack. The point of the project is modding with AI: players describe the history they want in plain language, and an AI assistant writes the mod for them.

## How AI modding works

- **Mods are data packs, not code.** A mod is a folder of JSON (provinces, nations, units, research, events, scenario start) plus optional images and sounds. Data packs are safe to load in the browser, so mods can't run code on players' machines.
- **A published schema and prompt kit.** The repository ships a JSON schema and a short `MODDING.md` written for AI assistants. A player pastes both into Claude, ChatGPT or any other assistant and asks, for example, "Byzantium survives to 1960, give me a Cold War scenario for the Aegean". The assistant returns a valid pack.
- **Load and check in the browser.** Drop the pack (a zip or a URL to a gist or raw GitHub file) on the main menu. A built-in validator lists errors in plain language, so players can paste them back to the AI to fix.
- **No server and no API keys in the game.** The AI step happens in the player's own assistant. An in-game assistant where players bring their own key can come later if there is demand.

## Repository

- The project repository is `vincentdn/open-gsg` (created 28 November 2026). Engine code under MIT, base data under CC BY 4.0, and mods under the licence their authors choose.
- Only cleared, open content goes in. WW2044 models, the inspiration screenshots and the placeholder soundtrack stay in the private `vdn-ww2044` repository until their rights allow publishing.
- Community mods arrive as pull requests that add a folder under `mods/`. A GitHub Action runs the same validator, and every pull request gets a preview link to play the mod before it is merged.

## Where to deploy it

| Option | Good | Less good |
| --- | --- | --- |
| Cloudflare Pages | Already used for vincentdenil.com, free, a preview URL for every pull request (ideal for reviewing mods), custom domain such as `opengsg.vincentdenil.com` | One more Pages project to look after |
| **GitHub Pages** (current) | Buildless publishing at the familiar `github.io` address | No pull request previews without extra work, one site per repository |
| itch.io | A gaming audience, devlogs, comments and optional donations | Manual uploads, and a weaker fit for a mod catalogue that grows through pull requests |

**Current host:** GitHub Pages serves the experience homepage, the playable demos and this design document. Cloudflare previews and itch.io are future options.

## User interface and map at high zoom levels

Use the supplied Poland key image as the visual target for country zoom. Frame Poland so the Baltic coast, neighboring powers and the southern mountain belt are legible in the same view. Use painted national fills, strong international borders, quieter province lines, blue rivers and shaded terrain. Give country names room to breathe and prioritize capitals and major towns when labels compete with armies.

Use the second reference for the top bar’s compact layout. Put an original waving 3D flag for the player’s nation in the top-left corner. Keep the date and pause and speed controls prominent, and group campaign actions and resources into clearly defined clusters. Use OpenGSG’s own icons, typography and panel treatment. Use a still flag when reduced motion is enabled.

## Units on map look

At deeper zoom, use the supplied Unity of Command screenshot as the reference for miniature scale and readability. Give the models slightly cartoonish proportions, heavy directional shading and deep cast shadows so they stand out against towns, forests and snow. An infantry unit appears as three soldiers. An armored unit appears as one tank.

Use large, high-contrast type icons and strength counters that read at a glance. Keep faction and selection legible when armies bunch up, including against dark terrain. At country zoom, prioritize the counter and class icon. Reveal the miniature’s silhouette, details and shadows as the camera closes in. Use credited Riposte-derived infantry art where cleared and CC0 tank meshes where gallery models lack clearance.

## Strategic map visual roadmap

1. **Country-zoom Poland composition.** Capture a repeatable Poland 1936 view. Tune borders, relief, national colors and label priority until the coastline, neighboring powers and selected units read together.
2. **Campaign top bar.** Build an original compact top bar and test the waving flag, still-flag fallback, and access to date, pause and speed at desktop and narrow widths.
3. **Close-zoom units.** Prototype three-soldier infantry and single-tank armor with a common light direction, deep shadows and large class icons and counters. Test infantry and armor side by side on plains, forests and snow.
4. **Zoom transitions and review.** Check for counter overlap and sudden scale changes from country to close zoom. Capture both views and confirm that selection, movement orders and the camera remain responsive.

## Steps, after M4

1. Move all slice content into data files with one format (most of this is already in the data-driven plan in the WW2044 GDD, section 11).
2. Write the JSON schema, the in-browser validator and `MODDING.md`, and test them by asking both assistants on the $20 plans to write a mod.
3. Add the engine and cleared base data to the project repository and publish the demos on GitHub Pages.
4. Add the mod loader to the main menu and a `mods/` gallery page, with validation in CI.

Risks: contributions about sensitive real-world history need house rules and moderation; licences must be checked for every asset; and the engine split must not delay the slice.
