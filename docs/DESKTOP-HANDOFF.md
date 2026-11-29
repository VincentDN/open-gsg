# OpenGSG desktop handoff

Status verified 29 November 2026 against `vincentdn/open-gsg` on `main`.

## Shipped to main

- [PR #4](https://github.com/VincentDN/open-gsg/pull/4) completed T1 and is merged. The buildless Poland 1936 slice lives at `web/?scenario=poland1936`. It has the painted map, original army counters, selection, direct land movement, sea-target refusal, and zoom.
- `index.html` is the experience homepage. It follows the Partisan-style shared navigation with **Game Design Doc** and **Play for Free**. The design document lives at `docs/game-design.html`. The **Playable demos** destination is the players section at `#demos`. It links to Poland 1936. World 1936 is in development.
- The latest experience copy is in [62a12e0](https://github.com/VincentDN/open-gsg/commit/62a12e0772a96d1301a1f795987467b3c23b6222). Keep the approved hero heading **OpenGSG** and tagline **The open source (alt)history simulator**. The homepage describes forking and modding, links to the MIT engine license and CC BY 4.0 data license, and has **oGSG for world builders** and **oGSG for players** sections. Focus-tree authoring is presented as planned.
- `node tools/check.mjs` previously passed for Poland with zero console errors. It needs Playwright and Chromium locally. Set `CHROMIUM_PATH` only if using a custom executable. Homepage links and layout passed at 320, 360, 768, and 1280 pixels. `tools/check-data.cjs` did not exist at handoff.

## Finish GitHub Pages

GitHub Pages is Vincent's chosen host for now. The latest [Deploy GitHub Pages run](https://github.com/VincentDN/open-gsg/actions/runs/46249084535) failed in `actions/configure-pages@v5` with `Get Pages site failed` and `Not Found`. The prior session reached the GitHub sign-in page and could not access repository settings. GitHub reported the repository as private.

1. Check for a newer successful deploy. If the site is still unavailable, use the signed-in owner/admin session to open [Settings → Pages](https://github.com/VincentDN/open-gsg/settings/pages). Under **Build and deployment**, select **GitHub Actions** as the source.
2. Rerun **Deploy GitHub Pages** from `.github/workflows/pages.yml` if selecting the source does not start a run. Use the deployment job's published URL. If private-repo Pages eligibility or admin access blocks deployment, relay the exact GitHub message to Vincent. Repository visibility changes require a separate decision.
3. Verify that the homepage loads, **Game Design Doc** opens the published document, and **Play for Free** takes readers to the demo list. Open **Poland 1936** and confirm the published map and counters load. Report the actual URL and verification results.

## 1936 world map roadmap

[WORLD-1936-PLAN.md](WORLD-1936-PLAN.md) is the spec. T1 is merged. At handoff, T2 **nations.json for 1936** was the next eligible task. Recheck open and merged PRs before claiming it. Use [SOL-HANDOFF.md](SOL-HANDOFF.md) for the one-task and one-PR process when Vincent asks to continue the world map.

## Paste into a new agent

> Continue OpenGSG in vincentdn/open-gsg. Read docs/DESKTOP-HANDOFF.md and verify the current main branch and GitHub Actions status. Your task is to finish the GitHub Pages deployment of the existing experience homepage, Game Design Doc, and Poland 1936 demo. Use the signed-in repository-admin session if available. In Settings → Pages, set the publishing source to GitHub Actions, then rerun Deploy GitHub Pages if needed and wait for it to finish. Keep repository visibility as it is. If GitHub blocks Pages because of permissions or plan eligibility, report the exact blocker for Vincent. Verify the public homepage, both top-bar links, and that the Poland map loads from the published site. Return the live URL and check results. Leave T2 and other roadmap work for a separate session.
