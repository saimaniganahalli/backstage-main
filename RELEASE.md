# Release

When Sai says **"release"** (or "push an update"), run this top to bottom without asking again. His word is the approval
that §6.1 of `contracts.md` asks for. If he has not yet seen the change in pictures or the demo, show it first and
wait; the word "release" only counts once he has seen it.

The end state he must see: **the open Backstage screen shows the "new version available" notice with an Update
button.** If it does not, the release is not done.

## From Ship, in one press

With `/backstage release node scripts/release.mjs` set in this project, Ship's "Add and release" runs
`scripts/release.mjs` once the work is on `main`: the next version, the full suite, the merge, the install and the
health check, as below. That press is the approval §6.1 asks for, so see the change first. Ship writes the
`CHANGELOG.md` entry; there is no `context.md` entry for such a release. `node scripts/release.mjs --dry-run`
tries it without pushing. If it fails, `/backstage release` says where its log is.

## 1. Look first

```sh
git fetch -q origin && git log --oneline HEAD..origin/main      # has main moved? other chats release too
grep -n '"version"' plugin/.claude-plugin/plugin.json            # the number to move past
git status --short                                               # what is in the tree
```

Next number is `0.0.N+1-m0.M+1` of the higher of this branch and `origin/main`.

## 2. Build and test

```sh
sh scripts/verify/all.sh        # docs shape, typecheck, build (writes plugin/lib/screen/, which is committed), every suite
```

Run it in the background and look in every minute or less. Several chats share this folder, so a failure may be
another chat's half-done work: read the failing line in `.context/tmp/verify/` before blaming either. `test/qa-point.mjs`
has a known timing flake ("Failed to fetch") and is not part of the gate. Any other failure stops the release; tell Sai
what failed. The list of suites lives in `scripts/verify/suites.mjs`.

The suites run side by side, about five minutes. Code that has passed is not tested again for a day, whatever its
version number says, so run it once when the work is done and the release itself takes about a minute. `--again`
forces a full run; `JOBS=1` runs one at a time, when a failure looks like the machine being busy.

## 3. Version

Move the number everywhere it is written, to the same string:

- `plugin/.claude-plugin/plugin.json` → `"version"`
- `plugin/lib/common.mjs` → `export const VERSION`
- `.claude-plugin/marketplace.json` → `"version"`
- `README.md` → the title

Then check the three version strings match (the README title is read by people only):

```sh
grep -hoE "0\.0\.[0-9]+-m0\.[0-9]+" plugin/.claude-plugin/plugin.json plugin/lib/common.mjs .claude-plugin/marketplace.json | sort -u   # one line
```

The running screen finds out a new version exists by asking `/health` and comparing it with the number stamped in its
page, so a mismatch between the two files means no notice.

## 4. Log it

Add a new entry at the top of today's section of `context.md`: `### Released as <version>: <what is in it>`,
**Decided**, with Sai's words, what went in, what was left out, and the test results. Do not edit older entries
(§6.2); the new one supersedes their "Not released" notes.

## 5. Commit only Backstage's files

Never commit: `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`,
`eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
(`next dev` writes most of them; they are not part of the plugin.) Add files by name, not `git add -A`.
`package.json` is the exception that matters: it holds `npm run qa` and `npm run design`, which the docs name, and it has never
been committed. Do not delete it or ignore it in git; whether the demo app is committed is Sai's call (see `roadmap.md`, N1).

```sh
git add plugin/ screen/ test/ context.md contracts.md INSTALL-AND-TEST.md RELEASE.md README.md GUI.md
git commit -m "Backstage <version>: <what changed, in one line>"
```

Use only the paths that changed, and check `git diff --cached --stat` against the list above before committing.

## 6. Merge

```sh
git push origin HEAD
gh pr create --title "Backstage <version>: <short>" --body "<what changed, tests run>"
gh pr merge --merge
```

## 7. Install (the live plugin is the `~/backstage-m0` checkout itself)

```sh
git -C ~/backstage-m0 pull --ff-only
node -e "import('$HOME/backstage-m0/plugin/lib/cli.mjs').then(m => m.ensureDaemon()).then(d => console.log('daemon', d.pid, d.port))"
```

The second command replaces the running daemon with the new version at once. Without it the new daemon starts at the
next hook from any chat, which can be a while.

## 8. Check, then tell Sai

```sh
curl -s http://127.0.0.1:47820/health      # 47820 unless BACKSTAGE_PORT is set; "version" must be the new one
```

Open screens ask `/health` every few seconds and show the notice (header, top right, "Update" and "Not now").
Chats opened before the update keep the old hooks until restarted: say so.

Report in a few lines: the version, what is in it, what the tests said, and **"Press Update in Backstage."**
