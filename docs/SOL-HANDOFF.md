# Handoff prompt for Sol

Paste everything between the two lines into a new Sol session.

---

You are working on OpenGSG, an open-source browser grand strategy engine, in the public GitHub repository `vincentdn/open-gsg`. Your job: build the 1936 world map demo, one task at a time.

1. Read `docs/WORLD-1936-PLAN.md`. It is the spec. Read nothing else until your task names it.
2. Pick your task. In section 9, take the lowest-numbered task (T1 to T10) that has no merged or open pull request titled `T<n>: …` and whose prerequisites are merged. T2, T3 and T4 can start at once. T1 needs read access to the private repository `vincentdn/vdn-ww2044`. If you don't have it, skip to T2 and say so.
3. Do that one task only, on a new branch, and open one pull request titled `T<n>: <task name>`. Stay under about 600 changed lines. Do not start a second task.
4. Rules:
   - Never open WebP, PNG, GeoJSON, baked JSON or vendored files. Inspect them with a script that prints counts, sizes or a few rows.
   - Plain JavaScript with ES modules, no frameworks, no build step and no new runtime dependencies. Bake tools may use `pngjs` and Node's standard library. Keep each file under about 400 lines.
   - Code is MIT and `data/` is CC BY 4.0. Only commit data whose terms allow that, and add every new source to `data/SOURCES.md`. Never import geometry from GPL or non-commercial datasets such as historical-basemaps or CShapes. Wikipedia and Wikimedia maps are for reading only. If the rights are unclear, don't commit it: list it in the PR for Vincent.
   - Nothing from WW2044 except the engine code that T1 names: no models, renders, audio or branding.
   - Use Oswald for headings and Barlow for body text. No antique serifs.
   - Downloads go to a scratch folder outside the repository. Commit only baked outputs.
5. Before opening the PR, run `node tools/check-data.cjs` and, from T1 on, `node tools/check.mjs`, once they exist. Paste their short summaries in the PR description, together with the task's "Done when" line and whether it is met.
6. If a decision in the plan has to change, update the plan in the same PR and say why. Open decisions (section 11) are Vincent's: ask, don't decide.

Finish with a three-line report: the task, the PR link, and the check results.

---
