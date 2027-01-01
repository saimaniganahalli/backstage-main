# Backstage M0.71 (0.0.75-m0.71)

The smallest version of Backstage that answers the M0 questions in PRD section 15.1, plus M0.1 (PRD v1.3): the file watcher and holding each Claude edit until Sai approves the before and after, and M0.2 (PRD v1.4): the viewer as a design workspace (canvas, inspector with per-screen versions, activity stream) set in Geist and Geist Mono. Built and tested on the box only. Sai installs and runs it himself: see `INSTALL-AND-TEST.md`.

## What is in it

| Path | What it does |
| --- | --- |
| `.claude-plugin/marketplace.json` | Local marketplace `aloi-local`, listing `./plugin` |
| `plugin/.claude-plugin/plugin.json` | Plugin `aloi-backstage`, shown as Backstage |
| `plugin/hooks/hooks.json` | Sync SessionStart (link, 10 s). Async UserPromptSubmit, PreToolUse on Bash, PostToolUse and PostToolUseFailure on every tool (timeline rows). Sync PreToolUse on Edit, Write, MultiEdit (snapshot and before frame, 60 s). Sync PostToolUse on Edit, Write, MultiEdit (after frame, then the hold, 3600 s) |
| `plugin/scripts/hook.sh` | Exits at once unless the workspace is on the opt-in list; otherwise hands over to Node |
| `plugin/scripts/node.sh` | Finds Node 20+ (PATH, Homebrew, nvm, Volta, fnm) when Claude Code was opened from the Dock |
| `plugin/node_modules/playwright-core` | Bundled (1.65.2), so `/plugin install` is all it takes. Browser: Google Chrome, else Playwright's headless shell |
| `plugin/skills/backstage/SKILL.md` | `/backstage` (turns capture on and runs the setup check), `/backstage pause`, `resume`, `stop`, `status`, `diag`, `hold on`, `hold off`, `hold-timeout N`, `url <dev server>`, `allow <host>`, `release <script>` (Ship runs it after adding your work) |
| `plugin/lib/daemon.mjs` | Listens on 127.0.0.1 only; every POST needs the `x-backstage` header and every request a loopback Host header. Queues captures, finds the dev server (config, then a server running from the workspace folder, then `CONDUCTOR_PORT` to `+9`), blocks requests that leave the machine, waits for the DOM to settle, takes a WebP screenshot with system Chrome, detects Next.js and Vite error overlays, tails the transcript and joins narration by `tool_use_id`, writes decisions JSON, serves the viewer |
| `plugin/lib/target.mjs` | Finds the listening process whose working folder is inside the workspace |
| `plugin/lib/start.mjs` | Starts the app when it is not running, on a press of **Start my app** from a paired screen: the project's own `dev`, `start` or `serve` script, with the package manager its lock file names, in the project's folder. Nothing is taken from the screen, a preview starts nothing, and the app outlives a restart of Backstage |
| `plugin/lib/browser.mjs` | Launches Chrome or Playwright's headless shell, and installs the shell when there is neither |
| `plugin/lib/sample.mjs` | Rendered-style sampling, capped at 250 visible elements, timed |
| `screen/` (built into `plugin/lib/screen/`) | The one screen, in React with the ALOI Labs theme: what the agent is doing, a timeline per request, comments on the picture, saved versions and their history |
| `plugin/lib/ship.mjs`, `plugin/lib/semver.mjs` | Pull request, merge and release from the screen, and which part of the version number to raise |
| `plugin/lib/knew.mjs`, `plugin/lib/trail.mjs` | What the agent read or had loaded, the decision trail for each request, and the project's agent patterns file |
| `plugin/lib/versions.mjs` | Versions you save, where each came from, and a copy of the files behind it |
| `plugin/lib/fonts/` | Geist and Geist Mono variable woff2 (SIL OFL 1.1, licence included), served by the daemon from 127.0.0.1 |
| `plugin/lib/route.mjs` | Maps a file to its screen: Next app router and pages router routes, global styles, components through the pages that import them |
| `plugin/lib/diff.mjs` | Unified diff for the code panel |
| `plugin/lib/jev.mjs` | Optional second opinion from TypeSafe's Jev model (off by default, per project, `/backstage jev on`): whether a request may be hard to undo, and which link is the design system. Only the words of the request go; the key is read from `JEV_API_KEY`, `TYPESAFE_API_KEY` or `jev.key`, never from a project |
| `plugin/lib/fab.mjs` | A small Backstage button for your own pages, put there by a bookmark served at `/fab`; it opens that page in Backstage |
| `plugin/lib/skills.mjs` | The skills a note can name with "/" |
| `plugin/lib/saved.mjs` | Notes you press Save on, to use again with "/": at most 50, in Backstage's private folder, until forgotten or everything is erased |
| `plugin/lib/act.mjs` | **Show me**: tries a change on a copy of your page. Only reading requests leave it, no form is sent, no link followed |
| `test/keys.mjs`, `test/fab.mjs`, `test/jev.mjs`, `test/jev-design.mjs`, `test/qa.mjs`, `test/qa-point.mjs` | Keys, hints, panels and the bar between the columns; the page button; Jev; and QA mode (`npm run qa`) |
| `plugin/lib/releasestep.mjs` | Your release step: set with `/backstage release <script>`, kept in Backstage's config, shown on Ship's confirm screen and run after the merge. Backstage's own is `node scripts/release.mjs` |
| `plugin/lib/usage.mjs` | How much each feature is used: a closed list of names and a count a day, on this computer only; shown at `/usage` and by `/backstage usage` |
| `plugin/lib/steer.mjs` | Design notes from a paired browser, delivered to the agent while it works (M0.5) |
| `plugin/lib/layers.mjs` | The elements in each screenshot, so you can point at one and send a note about it |
| `plugin/lib/checks.mjs` | Design check before each edit: a colour nothing else in the project uses |
| `test/steer.mjs`, `test/bench.mjs` | M0.5: the note channel without a model, and a before and after benchmark with a real model |
| `install.sh`, `uninstall.sh` | Print exactly what they change. Dry run by default; `--yes` backs up, then applies |
| `test/any-project.mjs` | M0.3: fresh projects with no setup (static, and optionally Vite and Next.js): hold, approve, reject, timeout, blocking, restarts, upgrade |
| `test/simulate.mjs` | M0: plays the agent against a real Next.js app: transcript lines, real edits, real hook calls |
| `test/simulate3.mjs` | M0.2 box run against the old viewer, which M0.5 replaced; kept for reference |
| `test/timeline.mjs` | The screen in a real browser: requests, comments, versions, approve and undo |
| `test/bind-test.mjs` | FR-49: fails if the daemon accepts on anything but 127.0.0.1 |
| `test/sampling-bench.mjs` | Sampling cost on pages of 500 to 20,000 elements |
| `test/build-zip.sh` | Rebuilds `../backstage-m0.2.zip` (or the name given) |
| `test/last-run-*.json` | Results from the box runs |

Diagnostics are log-only: `~/Library/Application Support/Backstage/diag/m0.jsonl` (`hook_fired` with the payload keys and the Conductor environment seen, `target`, `join_ok` or `join_miss`, `thinking`, `frame`, `sampling`).

## On the Mac

See `INSTALL-AND-TEST.md`.

## Re-running the box tests

```sh
cd /workspace/apps/build-replay
export HOME=$PWD/m0-testbed/fakehome PATH=$PWD/m0-testbed/node_modules/.bin:$PATH BACKSTAGE_CHROME=/usr/bin/google-chrome
./m0/install.sh --yes
P=$HOME/.claude/plugins/cache/aloi-local/aloi-backstage/0.0.1-m0
node m0/test/simulate.mjs m0-testbed/next-app $P
SIM_REDACTED=1 node m0/test/simulate.mjs m0-testbed/next-app $P
node m0/test/bind-test.mjs
```

M0.1 run (no install step needed for the source copy):

```sh
cd /workspace/apps/build-replay/m0-testbed
HOME=$PWD/fakehome3 PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb BACKSTAGE_BROWSER=bundled node ../m0/test/simulate3.mjs next-app ../m0/plugin
HOME=$PWD/fakehome3 node ../m0/test/bind-test.mjs
```
# backstage-main
