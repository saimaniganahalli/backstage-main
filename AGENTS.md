# Backstage

## Design system

For UI work, follow GUI.md and use the current theme with the graphical-ui skill (`.agents/skills/`). Follow the workflow guidance in GUI.md for imports, editor changes, conversion, or audits.

The component source lives in `screen/components/graphical/` (the paths in GUI.md are relative to `screen/`). The Backstage screen is `screen/src/`, built into `plugin/lib/screen/` by `npm run build` in `screen/` (§1.10). Its own patterns (ordered lists, alerts, copy) are in `screen/DESIGN.md`.

## Context and contracts (read first, keep current)

- contracts.md — what you must not do, numbered §Article.Clause. Read before starting work. Skill: /contracts.
- context.md — what we are working on, as a daily decision log. Read **Now**, **Open** and the newest day, then the entries that touch your change. Skill: /context-log.

## Harness

- Any build, change, fix, audit or refactor runs through /sai-workflow.
- Proof: `sh scripts/verify/all.sh quick` while working (log and contract shape, typecheck, built screen current), `sh scripts/verify/all.sh` before calling work done (adds every suite that does not call a model; it takes several minutes, so run it in the background).
- `backlog.md` holds parked work, `roadmap.md` the order of work.
- Releasing: `RELEASE.md`, only when asked.
