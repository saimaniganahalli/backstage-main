# Backstage

## Design system

For UI work, follow GUI.md and use the current theme with the graphical-ui skill (`.agents/skills/`). Follow the workflow guidance in GUI.md for imports, editor changes, conversion, or audits.

The component source lives in `screen/components/graphical/` (the paths in GUI.md are relative to `screen/`). The Backstage screen is `screen/src/`; after changing it run `npm run build` in `screen/` and commit the built files in `plugin/lib/screen/`.

The Backstage screen's own patterns (ordered lists, alerts, copy) are in `screen/DESIGN.md`.

## Context and contracts (read first, keep current)

- contracts.md — non-negotiable clauses, numbered §Article.Clause. Read before starting work; never break one. If a clause looks wrong, say so; never act as though it were amended. Changes only on the user's explicit instruction, logged in its register and in context.md. Skill: /contracts.
