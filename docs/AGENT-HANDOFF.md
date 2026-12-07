# Handoff prompt for a Claude Code session

Paste everything between the two lines into a new Claude Code session on this repository.

---

You are working on OpenGSG, an open-source browser grand strategy engine, in the public GitHub repository `vincentdn/open-gsg`. Your job: one task of the 1936 world map demo.

1. Read `docs/WORLD-1936-PLAN.md`. It is the spec. Read nothing else until your task names it.
2. Pick your task from section 11: the first one in table order with no merged or open pull request titled `<id>: …` and whose prerequisites are merged. E1 needs read access to the private repository `vincentdn/vdn-ww2044`.
3. Do that one task only, on a new branch, and open one pull request titled `<id>: <task name>`. Do not start a second task.
4. Follow section 12. Never read files from the `archive/codex-*` tags. Copy files with `cp` instead of retyping them.
5. Before opening the PR, run `node tools/check-data.cjs` and `node tools/check.mjs` once they exist. Paste their short summaries in the PR description, with the task's "Done when" line and whether it is met.
6. Open decisions (section 13) are Vincent's: ask, don't decide.

Finish with a three-line report: the task, the PR link, and the check results.

---
