# Poland 1936 demo

- `index.html` opens the Strategic Map, including army selection, orders, the campaign clock and Field Radio.
- `barracks/` opens the standalone training and kit demo. Open it from a selected Polish army's card to manage that army's campaign roster.
- `battle/` runs a standalone skirmish or the engagement queued by Strategic Map. Campaign battles return results and veterancy to the campaign save.

From the repository root, run `node tools/prepare-assets.mjs` with Node.js 22 to prepare licensed textures, sounds, and Riposte-derived soldier geometry, then serve the repository with a static HTTP server. The Pages workflow prepares the same assets before publishing. See [asset credits](ASSET-CREDITS.md).
