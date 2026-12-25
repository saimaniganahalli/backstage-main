# Backstage M0.5 (0.0.6-m0.5): watch it build, comment, save versions

A workspace in Backstage is a folder on a branch. Call `/backstage` from another repository, another worktree, or the same folder on another branch, and you are in a different workspace: its saved versions, its Ship choices and its "newer chat" pointer are its own, and the pill at the top left names the folder and the branch. The app's address stays with the folder, since one folder runs one dev server.

To try Backstage without a project of your own, run `node test/demo.mjs` from this repository and open the link it prints. It starts a made-up shop on its own server, a chat that has already done two requests, a stand-in GitHub and a stand-in agent that acts on the notes you send, all in a temporary folder, and runs this copy of Backstage as a rehearsal on port 47907 beside the installed one. Everything in it can be pressed, Ship included. `sh plugin/scripts/preview.sh` does the same on a copy of your real data, with shipping switched off.

1. Start your dev server, type `/backstage` in a chat, and open the link. There is one screen. (The plugin's own command is spelled `/aloi-backstage:backstage`; the first time it runs, Backstage also leaves a personal skill at `~/.claude/skills/backstage` so that the plain `/backstage` works.) It also leaves a `backstage` command in the first of `/opt/homebrew/bin`, `/usr/local/bin` or `~/.local/bin` that is on your PATH and can be written to. After that, `backstage` in a project folder turns Backstage on, opens the screen and pairs it the first time, with no chat; then start `claude` there.
2. The canvas is your running app: click through it to the exact spot and watch it change there. Refreshing Backstage leaves your app on the page you were on. The address above the canvas is a field: type a page (`/proto/dashboard`) or paste a link to your app and press Enter, or click it and pick a page Claude mentioned or one you were on. A page you went to yourself stays put while the work carries on elsewhere. Backstage opens the page being changed, and you can pick another from the menu. **Spotlight** lets you click what you mean; **Snap**, beside it in the note box, lets you drag a box to send a picture of it, and you can paste a screenshot instead. A note wakes an idle chat only while its Claude Code process is still running. Conductor ends that process when a chat has been quiet for a while; then, when you give a note, Backstage runs that chat itself in the background, with the permissions and model it already had, and the work shows on this screen (it may not appear in Conductor's chat). A chat that asks before it edits is not run: its note is kept, with a link to the chat. `/backstage wake off` turns this off for a project. While Backstage is running a chat, a bar says so and has **Stop it**; the chat counts as working until that run ends. **Agents**, at the top right, lists every chat Backstage has seen in the last day, in every project, as Running, Queued, Paused or Completed, with what each was asked; its button shows moving blocks while anything is running. The note box sits at the foot of the activity panel, with anything waiting in the wings just above it. **Tokens**, a button above the canvas, lists the colours, sizes and numbers your app sets as CSS variables on its root. Type another value and the canvas changes at once; nothing is saved to your project, and a reload puts it back. **Ask about** a row, or **Ask for these**, puts the change in the note box as plain words to finish and send. Test: `node test/tokens.mjs`. **X-ray**, the button beside it, shows the padding, margin and type of whatever you point at, on a small labelled card (Padding, Margin, Type, and Gap, Radius or Border when it has them), with a line such as "2 values have no token" when some were set by plain numbers. Click to hold one and the card opens up: every value, colours included, with the token that set it beside it (`--space-m`), read from your app's own styles. A value set by a plain number says "no token", and a browser default says nothing. **Give a note on this** sends the values and their tokens to Claude with your note. **Measure**, beside those, is a ruler for your running app: as you move over it, two arms reach from the pointer to the nearest edges and say how wide and tall that space is. Click to keep a measurement, drag to measure an area (it tightens round what is inside), and press H or V to drop a guide line, which you can drag and which the arms stop at. **Give a note on these** sends what you measured to the agent, in pixels and as a picture, with whatever you ask for. Looking back along the timeline shows pictures instead. The canvas is a framed card: the bar above it has your app's address and two views: **Live**, your running app (shown as soon as Backstage is connected to it, even before the chat has done anything), and **Changed regions**, the picture at the step you are on with a box round what each edit changed; the bar below it says where the work has got to, and **Expand** hides the activity side. The top bar reads as a path: Backstage, then the project and its branch. The chip beside the project name says whether Backstage is connected to your running app (**Connected**) or cannot see it (**Not connected**); press it to say where the app runs. When main on GitHub has moved past your branch, the Ship button says so. The bar at the bottom has four stages; drag it to see any step again. Every change to the screen is a stop on it, and the line underneath says which change you are on, when it happened and what it was ("Change 2 of 3 · 3:40 PM · Typography on Home: “Windowsill”"). The controls are one row under the track: Play, between two arrows that step to the change before and after, and **Jump to now** at the right end while you are looking back. Pick an earlier request from the menu. The three small screens beside the address show your running app at a desktop's width, a tablet's (820) or a phone's (390); Snap, Measure, Record and your notes follow the width you chose, and Claude is told which it was. A tool that is on (Measure, X-ray or Tokens) stays pressed; press it again to turn it off.
3. To give a note, pair the screen once: a screen that is not paired says so and has a **Pair this screen** button (typing `/backstage pair` in the chat still works, and so does `backstage pair` in a terminal). Then click the thing on the picture, type, and press Cmd+Enter. Every request is numbered (REQ-1, REQ-2 …). An idle chat wakes up for a note: Backstage listens from the moment a chat starts or is resumed, with each message, and after each turn, and it notices when you stop a turn with Esc. If a chat is not listening (one started before this version, say), the note box says so before you send, and the note is kept until you next message the chat. A busy agent finishes what it is on first: the note joins a queue, the one line above the note box says which request is being worked on and which is up next, and the queue can be reordered. Requests in it can be combined: tick two or more and press **Combine**, and they become one request under the first one's number, which can be moved or released like any other, or taken apart again with **Take apart**: each note comes back with the number it had, in the same place. When the agent finishes, everything in the queue goes to it together, in that order, and the line names every request in it (REQ-4 to REQ-6). **Send it now instead**, which appears under the box once you have typed something, or **Release now** in the queue, sends a note into the work in progress instead. Type **/** in the note box to pick a skill: the list shows every skill installed on this computer (yours, this project's and your plugins'), with what each is for, and choosing one completes its name inside your sentence ("make it calmer with /emil-design-foundations"), marked where it stands. The agent is told to load the skills the sentence names, by name only; the list is read from folders on this computer and nothing is fetched. Test: the "skills" section of `node test/snap.mjs`. One note can carry up to four snapped sections or pasted screenshots. They are numbered 1, 2, 3 on the canvas and in the note box, and each can have a note of its own (up to 300 characters); the agent is told them by number, each with its note. **Record**, next to Snap, shows behaviour instead of one state: choose it, use your app, press Stop. Backstage keeps a picture of the app at each moment something happened (a click, typing, a key, the page changing), up to eight, and the agent gets them in order with what you did before each one. It records states, not motion: what happens between two moments, and hover effects, are not captured.
The request you are looking at is chosen at the top of the activity panel. The timeline under the canvas marks one thing: each change the agent made to the screen. Press a mark for that change's before and after, on the After, with what changed boxed. While the agent is working, the end of the track pulses and the line beside it says **Editing now** (or Reading now, Planning now); **Jump to now** appears only when you have gone back. In an app that keeps its pages after a `#` (`/#/pricing`), the before and after are of the page you were on when you asked, and the change is named by it. Under the canvas a request says what it cost ("about 42¢"); press it for each part in plain words: what Claude wrote, what it read for the first time and what it read again, whether the request changed anything on screen, and the day so far. Helpers the agent sends off are counted with the request they worked for, and the first line says how much went on them. The time a finished request shows ("Done in 2 min 5 s") is the time the agent worked on it: the hours a chat then sat stopped, and the wait before a quiet chat picked a note up, are left out. When a request is finished and the page looks different, the canvas offers **Before and after**: the page when you asked and the page now, with a line to drag between them. The right column opens on **Activity**, where the agent's reading and thinking is folded to one line per stretch until you press **Show the working**: one line for each thing the agent did, grouped Read, Plan, Build and Check, with what it touched (design rules, contracts, decision log, screens), its plan, reasoning and decisions as notes, helpers on their own branches and failures in red. Click a line to go to that moment, or a screen chip to open that screen. Under **Summary** are the agent's **Plan** (ticked as it goes), its **Decisions** (what it says and what it writes to your decision log) and your **Contracts** (not opened, read, or what changed). Backstage asks the agent to write these down; it can only show what gets written. While the agent is working, the log ends with **Backstage is handling it** beside nine small blocks that move.
4. When the screen is right, press **Save as v1**. Versions are only the ones you save. **History** (the Draft or v1 button) shows each version, what you asked, or the note you gave, to get there, and keeps a copy of the files.

Claude no longer waits for your OK on each edit. `/backstage hold on` turns that back on, with **Keep it** and **Undo it** on the same screen. **Screenshot**, beside Measure, X-ray and Tokens, saves the whole page as a PNG (named for the page and the day, twice the size) to share. Rest the pointer on something, or leave a field focused, then press it: the picture shows the page with that hover and focus, and a tip that opens on hover stays open. **Other pages a change reaches**: when a request edits a file that other pages use (a shared component, a layout, global styles), Backstage pictures up to five of those pages before the edit and again when the request is done. The panel names the ones that look different (press one for its before and after), how many look the same, and which were not looked at (a page that needs an id in its address, more than five, or one a shell command changed before it could be pictured). It only looks; you decide whether a change was meant. The first edit of a shared file waits a few seconds for the pictures. Test: `node test/spread.mjs`.

**A Backstage button on your own pages**: open `http://127.0.0.1:47820/fab` (the daemon's port), drag the Backstage bookmark to your bookmarks bar, then press it on any page of your app that runs on this computer. A small button appears at the bottom right; pressing it opens that page in Backstage, on the chat for that project. Press the bookmark again to remove the button. Nothing is added to your project. If Backstage is not on for that project, or the page is not on this computer, the button says so in a sentence. Test: `node test/fab.mjs`.

**Keys.** Press `?` on the Backstage screen for the list. A letter on its own is a tool: `C` Spotlight, `P` Snap, `R` record, `M` measure, `X` X-ray, `T` tokens, `I` save a screenshot of the page. `Cmd Shift C` (`Ctrl Shift C` elsewhere) copies a picture of the page to the clipboard. C, P and R open the note box first when it is closed. Controls show a themed hint on hover or keyboard focus (any element with a `title`). The bar between the canvas and the activity panel drags (or arrow keys, Home, End) to set the panel's width: the canvas card keeps the shape of a screen and the panel takes all the room it leaves, so both columns run edge to edge at any window size, and the width you set is the least the panel takes; Enter or a double press hides and shows it. Shift and a letter opens a panel: `Shift S` Ship, `Shift A` Agents, `Shift Q` waiting requests, and `Shift M` Models and `Shift U` Usage, which live under the header's `…` menu (its rows show their keys). There is no Draft button or key any more. `1`, `2`, `3` choose Live, Changed regions and Before and after, and `E` expands the canvas. Keys are ignored while you type. While an edit waits for your OK, `A` keeps it and `R` undoes it, ahead of R as Record. There is no key for Release now, so a request held as hard to undo only goes when you press it. Test: `node test/keys.mjs`

**QA mode** (for polishing the Backstage screen itself; not part of the installed product): from the top of the repository, or from `screen/`, run `npm run qa` (`npm run qa 47930` for another port). It starts two rehearsal instances from the working tree, beside the installed Backstage and without touching it: the screen on its own (port + 1), and a Backstage whose canvas shows that screen as its app (the port itself), so Spotlight, Measure, X-ray, Tokens and Snap all work on the screen. Save a file under `screen/` and both reload by themselves; a build that fails keeps the last good screen and says so at the foot of the page. Builds go to `.context/qa/screen/`, so `plugin/lib/screen/` is untouched, and you still run `npm run build` before committing. The design-system page is in it too: type `/design-system/` in the canvas address bar of the first (or open `http://127.0.0.1:<port + 1>/design-system/` alone), and it reloads on every save under `screen/design/` and `screen/components/`. **Tweaking the screen's UI and UX from it:** when Backstage is on for the folder, `npm run qa` also points that project's app address (in the installed Backstage's config) at the screen under test, and prints the link to this chat's screen in your own Backstage. Critique there with Spotlight, Snap, Measure and X-ray, and write the note in its note box: it goes to the chat as any note does. Ctrl+C puts the old address back (a run that was killed is put right the next time; an address you changed yourself meanwhile is left alone). Your Backstage can take up to half a minute to notice a change of address. With Backstage off for the folder nothing is changed, and the rehearsal on the first port is where to critique. Ctrl+C stops everything. Tests: `node test/qa.mjs`, `node test/qa-point.mjs`. **Usage**: Backstage counts how often each of its features is used, on this computer only (a feature's name and a count a day, never words, pages or pictures). `/backstage usage` prints it, and `http://127.0.0.1:47820/usage` shows it as a page, which the **Usage** button in the screen's header opens in a new tab: the last 7 and 30 days, what is used most, what is never used. Test: `node test/usage.mjs`. After updating, start a new chat. A Backstage screen that was already open notices the new version within half a minute and offers **Update**, which reloads it; it does not fetch or install anything. Tests: `node test/timeline.mjs`, `node test/hash-pages.mjs`, `node test/steer.mjs`, `node test/any-project.mjs`, `node test/words.mjs` (the activity log's wording); with a real model (costs money): `node test/wake.mjs`, `node test/quiet.mjs`, `node test/bench.mjs /tmp/bench`.

**Ship** (top right, paired browser only) turns your uncommitted changes into a pull request in one click, then merges it after one confirm that says whether merging publishes anything. When you open it, Claude reads the changed code and writes a title and a plain summary of what changes, and suggests a version (small fix, new feature or big change). That sends the code to Claude and costs a few cents. If Claude cannot read it, you get a rough count of screens and controls instead. Merging writes the number to `package.json` and `CHANGELOG.md` and creates a GitHub release. A pull request merged on GitHub instead is noticed on its own: Ship then says it is merged, how any deploy it set off went, and counts the next version from what was merged. While the screen is open and paired, Backstage looks at GitHub once a minute: the Ship button says where things stand (`3 files`, `#6 open`), a note under it says when something is merged into main or a deploy finishes, and the popup lists what was recently merged and what changed. Before anything is sent it points out saved work that is already in main, an open pull request that changes the same files, and a main that has moved past your branch. The popup opens small: what the change is, one line about it, one line of facts (the version, where it goes, how many files) and the button. **Show all** opens the whole summary and **Details** opens the facts into three sentences, each with a link to change it. Changing where it goes chooses the repository (when the project is connected to more than one; the one that publishes the site is the default), the branch, and whether to open a pull request into main or only save to the branch. A repository that keeps a history of its own gets the new work carried onto its branch as one commit, and only when that branch holds something the work was built on, so nobody's work is overwritten. When main has moved on, or has taken your branch's work in as one squashed commit, Ship offers **Get the latest from main**: it merges main into your branch so you carry on from what was merged and the next pull request shows only what is new. Open changes stay where they are, and if main and your branch clash it backs out and changes nothing. It never commits to main directly, leaves out files that look like secrets, and waits while the agent is working. Needs `gh` signed in. Test: `node test/ship.mjs`.

**Read first.** In a project that keeps `contracts.md`, a decision log (`context.md`) or a design system file (`GUI.md`, `DESIGN.md`), Claude's first edit is sent back until it has read them: the contracts and the log before any change, the design system before changing a file that draws the screen. The activity log says "Backstage sent Claude to read first" and names the files. It is asked again after a chat is summarised, and a helper reads them itself. `/backstage checks off` turns it off for a project (and the colour check with it). A project that keeps none of these files is left alone.

**When your app is not running.** The chip at the top says **Not connected** (and the canvas has a **Connect your app** button). Press either, then **Start my app**: Backstage runs your project's own dev command (the panel names it, such as `npm run dev`) in the project's folder and connects when the app answers. It only does this on your press, from a paired browser. The app keeps running when Backstage restarts; stop it the way you would stop any dev server. If your project has no `dev`, `start` or `serve` script, start the app yourself and press **Connect**.

**A design system kept somewhere else.** If yours lives in Figma or on a web page, give Backstage the link: press **add design system** beside "Connected" at the top of the Backstage screen and paste it (a page on your own computer works too, `localhost:5173/#/design-system`; when Backstage finds a page like that in your app's links, or a route file named design-system, the button reads **design system found** and one click connects it. Test: `node test/design-find.mjs`), or type `/backstage design https://…`. A new chat is told where it is, and Claude's first change to a file that draws the screen is sent back until it has opened the link (the log names it "your Figma file", or the site). Backstage never opens the link itself. Claude does, with its own web or Figma tools, so it has to be something Claude can reach: a public page, or a Figma file with the Figma connector on. If it will not open, Claude is told to say so and the edit goes ahead. The chip then reads **design system**; press it to see, change or remove the link. `/backstage design` shows it too, and `/backstage design off` forgets it.

**How the agent works** (the Summary tab): **What it knew** shows the design system, decision log, contracts and instructions, each looked up before changing, looked up afterwards, loaded automatically or not looked at. **How it decided** is a trail Claude writes from the agent's own record when a request finishes (looked for, found, chose, because, did not check, your correction), and **Screens changed** lists the pages. Recurring habits are kept in `context/agent-patterns.md` in the project, which Backstage rewrites. Each trail sends that request's record to Claude and costs a few cents; `/backstage trails off` stops it. It is the agent's account, not proof of why.

---

# Backstage M0.4 (0.0.5-m0.4): use it in a project

Backstage is installed once, for your whole Mac. You turn it on per project.

1. Start the project's dev server as usual.
2. In a chat in that project, type `/backstage`. It turns capture on for that project and runs a setup check: capture, screenshot browser, dev server, a test screenshot, and whether Backstage's hooks run in this chat. Each line is marked with a tick or a cross, and a cross says what to do.
3. When it says **Ready**, open the link and ask Claude for a visible change. It shows with before and after and waits for your OK (A approves, R rejects).

`/backstage status` runs the same check without changing anything. The viewer shows the same list until the first change arrives.

---

# Backstage M0.3 (0.0.4-m0.3): works in any project

- **Dev server:** Backstage screenshots the server running from the project's own folder, on any port, then `CONDUCTOR_PORT` to `+9`. It no longer guesses port 3000, which could show a different project. A server in Docker or started elsewhere needs `/backstage url http://localhost:PORT/`.
- **Browser:** if there is none, `/backstage` downloads Playwright's headless shell once (about 100 MB, from Playwright's servers). Every project shares it.
- **Outside requests:** the screenshot browser loads from this machine only. `/backstage allow fonts.gstatic.com` adds a host for one workspace.
- **Servers without hot reload** are reloaded after an edit.
- One viewer at a time, "Why" starts from when Backstage began watching, and a missing browser or server is named in the viewer.

After updating, start a new chat: a chat that was already open keeps the old hook list. Test: `node test/any-project.mjs`.

---

# Backstage M0.2: update

M0.2 turns the viewer into a design workspace. The canvas shows your running screen with the latest edit outlined; the right panel names the screen and its version and shows the change; the stream along the bottom lists file changes only. Capture, the edit hold, reverts and the file watcher are unchanged from M0.1. This section is for your existing install (`aloi-backstage@aloi-local`, folder `/Users/smaniganahalli/backstage-m0`, now at 0.0.2-m0.1).

## Update (three commands, then a new chat)

Download `backstage-m0.2.zip` to `~/Downloads`, then in Terminal:

```sh
cd ~ && unzip -oq ~/Downloads/backstage-m0.2.zip
claude plugin marketplace update aloi-local
claude plugin update aloi-backstage@aloi-local
```

The last command should say `updated from 0.0.2-m0.1 to 0.0.3-m0.2`. If it doesn't, reinstall instead:

```sh
claude plugin uninstall aloi-backstage@aloi-local --scope user && claude plugin install aloi-backstage@aloi-local --scope user
```

Then start a **new** chat in the warsaw workspace in Conductor. The first hook from the new version replaces the old viewer process on 127.0.0.1:47820 by itself, and your opt-in and hold settings carry over. Reload the viewer tab at http://127.0.0.1:47820/.

## Roll back to 0.0.2-m0.1 (one line)

```sh
cd ~ && unzip -oq ~/Downloads/backstage-m0.1.zip && pkill -f 'aloi-backstage/0.0.3-m0.2/lib/daemon.mjs'; claude plugin marketplace update aloi-local && claude plugin update aloi-backstage@aloi-local
```

Then start a new chat. (To go back to the very first build, use `backstage-m0.zip` the same way.)

## What the new viewer shows

- **Canvas (left, large):** the current screen as an artboard, Fit or 100%. The latest change's region is outlined like a selection, and the element is tagged. When an edit is held you see Before and After side by side; the buttons above switch to After, Before or a Slider.
- **Inspector (right):** the screen name with its route and file, and a version badge. A screen starts at 1.0.0 and each applied change bumps the last number. Rejected and timed-out edits don't count. A status dot shows Live (green), Waiting for your OK (amber), Error overlay (red) or Idle (grey). Below it: the element, the source (Claude edit, Claude via command, You), design decision chips (font, colour, spacing, radius), a compact diff, and Why and Steps (collapsed). Approve (A), Reject (R) and the note box sit at the top when an edit is held. The list of screens touched in the session lets you switch screens.
- **Activity stream (bottom):** one row per file change: time, screen, element or file, +/- count, source and state. Tabs: All, Edited, Added, Removed. Click a row, or use Up and Down, to jump the canvas and inspector to it.
- **Where the thoughts went:** Claude's reasoning (Thought and Said), your prompt and the Bash, Read and Grep steps are no longer a feed. They sit behind **Why** and **Steps** on the change they led to. A session with no edits yet shows a calm canvas and one line such as "Claude is running commands, 12 steps, no edits yet."
- **Keys:** A approve, R reject (ignored while typing a note), Up and Down select, F toggles Fit and 100%, L jumps back to the latest change.
- **Type:** Geist for text and Geist Mono for numbers, code, paths and tokens. Both fonts ship inside the plugin and load from 127.0.0.1, never from the internet.
- **Narrow layout:** below 900 px wide the canvas, inspector and stream stack in one column, for Conductor's side browser.

## New limits

- A screen's version is Backstage's own counter, kept in `~/Library/Application Support/Backstage/versions.json`. It isn't written to your project.
- Design decision chips come from the diff (declared) and the page's computed styles for the located element (rendered). They don't cover every token system.
- Everything in the M0.1 limits below still applies.

## M0.2 checklist

1. New chat, then `/backstage status`, then open http://127.0.0.1:47820/.
2. Ask Claude something read-only. The canvas shows your screen and a one-line status says it's running commands.
3. Ask for a small visible change. Look at the outlined region, the element, the chips and the version, then press A.
4. Ask for another change and press R with a note.
5. Send back `/backstage diag` and a screenshot of the viewer.

---

# Backstage M0.1: update, then test (earlier build)

M0.1 shows everything that happens in the session, not just edits, and holds each of Claude's edits until you approve the before and after. This section is for your existing install (`aloi-backstage@aloi-local`, folder `/Users/smaniganahalli/backstage-m0`). The original M0 guide follows below.

Backstage now writes to your project files in one case only: when you reject an edit, or a hold times out, it puts the file back exactly as it was (or deletes a file Claude just created). It never writes anything else.

## Update (three commands, then a new chat)

Download `backstage-m0.1.zip` to `~/Downloads`, then in Terminal:

```sh
cd ~ && unzip -oq ~/Downloads/backstage-m0.1.zip
claude plugin marketplace update aloi-local
claude plugin update aloi-backstage@aloi-local
```

The zip holds a folder called `backstage-m0`, so unzipping it in your home folder writes over `/Users/smaniganahalli/backstage-m0` in place. The last command should say `updated from 0.0.1-m0 to 0.0.2-m0.1`. If it doesn't, reinstall instead:

```sh
claude plugin uninstall aloi-backstage@aloi-local --scope user && claude plugin install aloi-backstage@aloi-local --scope user
```

Then start a **new** chat in the warsaw workspace in Conductor. The first hook from the new version replaces the old viewer process on 127.0.0.1:47820 by itself. Your opt-in for warsaw carries over. Reload the viewer tab at http://127.0.0.1:47820/.

## Roll back to 0.0.1 (one line)

```sh
cd ~ && unzip -oq ~/Downloads/backstage-m0.zip && pkill -f 'aloi-backstage/0.0.2-m0.1/lib/daemon.mjs'; claude plugin marketplace update aloi-local && claude plugin update aloi-backstage@aloi-local
```

Then start a new chat. A few new M0.1 files stay in the folder; 0.0.1 ignores them.

## What you see now

- **A live timeline.** Every step lands as a row as it happens: your prompt, what Claude said, Bash commands with a short piece of their output, Reads, Greps and test runs. Rows are grouped under the prompt that started them. A Bash-only session no longer sits on "Waiting for the first edit".
- **Edits with before and after.** Each change gets a before frame and an after frame side by side, the code diff, the screen (route) it maps to, and the element on the page. The changed area is outlined in yellow and the element in dashed blue. Each change is labelled:
  - **Claude edit**: Claude used Edit, Write or MultiEdit. These are held (below).
  - **Claude via command**: a file changed while Claude was running a Bash command (for example `sed`). Recorded, not held.
  - **You**: a file changed while Claude wasn't doing anything. Recorded, not held.
- **The newest chat.** The viewer follows the most recently active session in the workspace, so an old link never pins you to an old chat.

## Approving edits

When Claude makes an edit, it lands in the file, Backstage takes the after frame, and then Claude waits. The viewer shows **Waiting for your OK** at the top, with a countdown, the before and after, the screen and element, and the diff. The tab title changes too. There's no sound.

- **Approve**: press **A** or click Approve. Claude carries on.
- **Reject**: press **R** or click Reject and revert. Backstage restores the file byte for byte (or deletes a file Claude had just created) and tells Claude the edit was rejected and reverted, along with your note if you typed one. Keys are ignored while you're typing in the note box.
- **No answer**: after 10 minutes the edit is reverted and Claude is told why.

| Type | Does |
| --- | --- |
| `/backstage hold off` | Record edits without holding them (this workspace) |
| `/backstage hold on` | Hold again (the default) |
| `/backstage hold-timeout 5` | Revert after 5 minutes instead of 10 (maximum 55) |
| `/backstage jev on` | Ask TypeSafe's Jev model two things. (1) Whether each request you send may be hard to undo (a release, a merge, a push, a delete): one that may be waits in the queue until you press **Release now**. (2) Which link in your running app is its design system, even with an unusual name such as `/foundations`: where Jev is sure (0.7 or more) it is connected for you, with a notice and a note in the **design system** panel, and **Remove the link** keeps it from coming back; where it is fairly sure (0.5 up to 0.7) it is offered with one click, as before. Off by default. Only short words go: a request's words (500 characters at most), or a link's words and address (40 each), never files, pictures or page text. The key goes in `TYPESAFE_API_KEY` or `JEV_API_KEY`, or in a file named `jev.key` in Backstage's own folder (`~/Library/Application Support/Backstage/` on a Mac), never in your project. With no key, or if Jev is slow or down, plain local rules decide, and nothing is ever connected on those. Test: `node test/jev.mjs` and `node test/jev-design.mjs` |
| `/backstage jev off` | Stop asking, stop holding requests back, and go back to offering only links named design system, style guide, ui kit, storybook or design tokens |
| `/backstage browser` | Open Backstage as its own app window. It loads the same screen as the viewer (nothing is drawn separately, so it looks like the latest release) and starts itself again when the plugin is updated. The first time it downloads Electron (about 100 MB, once, shared by every project). It cannot send notes yet: pairing in the app is an open question (O-21 in `context.md`). Test: `node test/browser.mjs` (opens a window briefly) |
| **Dev tools** button (canvas bar) | Hides the Next.js badge and Agentation's toolbar in the preview; press again to show them. The pictures always leave them out, and a Next.js error screen is never hidden. Test: `node test/devtools.mjs` |
| `/backstage status` | Shows capture, hold and timeout for this workspace |
| `/backstage diag` | Now also counts holds, decisions, reverts and watcher changes |

## Limits you should know about

- **Claude stops while an edit is held.** It can't work on anything else until you decide.
- **The held edit is already in the file**, so your dev server and Conductor's preview show it while you decide. Reject takes it back out.
- **Pressing Esc in Claude Code while it waits** cancels the hold: the edit stays in the file, and within about 90 seconds the viewer marks it "abandoned". The same happens if the chat closes while an edit is held.
- **Only Edit, Write and MultiEdit are held.** Changes made through Bash, by other tools or by you are recorded with a before and after, not held.
- **Who made a change is a best guess** for watcher changes: a change during a Bash command, or within 2.5 seconds of one, counts as Claude via command.
- **For watcher changes, the before frame** is the last frame Backstage took of that screen, which may be some seconds old. The before text is the last version Backstage saw, or the git HEAD copy.
- **Element finding** uses the text and class names in the edit (React 19 doesn't expose source locations). When nothing matches, the pixel diff outline is what you get.
- **Hold inside Conductor is unproven.** The box tests ran the hooks the way Claude Code runs them, not inside Conductor. The first real edit will show whether Conductor lets a hook wait this long.

## M0.1 checklist

1. New chat, then `/backstage status`: it should say `Hold: on, reverts after 10 min`.
2. Ask Claude something read-only (for example "why is this page slow? don't change anything"). The timeline should fill with rows.
3. Ask for a small visible change. Check the screen and element labels, then press A.
4. Ask for another change and reject it with a note. Check that the file is back as it was, and read Claude's reply: it should mention your note.
5. Edit a file yourself in your editor. It should appear as **You**.
6. Send back `/backstage diag`.

---

# Backstage M0: install and test

Backstage puts a frame of your running app next to what the agent said, after every edit, in a viewer on your own Mac (127.0.0.1 only). This is the M0 test build: rough, log-only, and easy to remove.

M0 note (v1.2.1): the guide originally said to avoid NDA work. You've since chosen to run it on BioData SA, your current project.

## 1. Before you start

- **Node 20 or later.** Check with `node -v`. Backstage finds Homebrew, nvm, Volta and fnm installs even when Conductor was opened from the Dock.
- **Claude Code with plugin support.** Tested with 2.1.337.
- **A browser for screenshots.** If Google Chrome is installed, there's nothing to download. If it isn't, run this once to get Playwright's headless browser:
  `npx -y playwright-core@1.65.2 install chromium-headless-shell`
  It downloads about 106 MB on Apple silicon (112 MB on Intel) and uses about 280 MB on disk, in `~/Library/Caches/ms-playwright`.
- **Disk.** The plugin is 14 MB (it includes `playwright-core`). A frame is roughly 15 to 60 KB.

## 2. Install (two commands)

Unzip `backstage-m0.zip` into `~/Backstage/`, so the package sits at `~/Backstage/backstage-m0`. Leave it there, because Claude Code points at that folder.

In Terminal (this works for Conductor too, since it reads the same `~/.claude`):

```sh
claude plugin marketplace add ~/Backstage/backstage-m0
claude plugin install aloi-backstage@aloi-local --scope user
```

Or inside a Claude Code session:

```
/plugin marketplace add /Users/<you>/Backstage/backstage-m0
/plugin install aloi-backstage@aloi-local
/reload-plugins
```

If you'd rather see the plan and get a backup first, run `~/Backstage/backstage-m0/install.sh` (it's a dry run until you add `--yes`).

## 3. What changes

`~/.claude/settings.json` gets two entries and nothing else. Claude Code rewrites the file in its own two-space format, so spacing or key order may shift.

```diff
 {
   "model": "...your existing settings, unchanged...",
+  "extraKnownMarketplaces": {
+    "aloi-local": {
+      "source": {
+        "source": "directory",
+        "path": "/Users/<you>/Backstage/backstage-m0"
+      }
+    }
+  },
+  "enabledPlugins": {
+    "aloi-backstage@aloi-local": true
+  }
 }
```

In `~/.claude/plugins/`:

```diff
+ known_marketplaces.json     entry "aloi-local", pointing at ~/Backstage/backstage-m0
+ installed_plugins.json      entry "aloi-backstage@aloi-local": scope user, version 0.0.1-m0
+ cache/aloi-local/aloi-backstage/0.0.1-m0/    a copy of the plugin (this is what runs)
```

Backstage's own data goes in `~/Library/Application Support/Backstage/` once you use it: the opt-in list, frames, the viewer state and the diagnostics log.

Nothing else is touched: your projects, `.claude/` folders inside projects, Conductor's settings, your shell profile, login items. Nothing starts at login.

What it adds to every Claude Code session is a hook that exits in a few milliseconds unless you've turned Backstage on in that workspace.

## 4. Roll back (one line)

```sh
claude plugin uninstall aloi-backstage@aloi-local --scope user && claude plugin marketplace remove aloi-local
```

This removes both settings entries; they stay behind as empty `{}`. Claude Code also cleans up the cached copy. To delete captured frames and logs too, run `rm -rf ~/Library/Application\ Support/Backstage`. `uninstall.sh --yes` does all of this and also stops the viewer.

## 5. Turn it on for one workspace

1. In Conductor, open a workspace on your chosen project and start its dev server as usual.
2. In that workspace's chat, type `/backstage`.
3. The reply is: `Backstage is capturing, watch at http://127.0.0.1:47820/s/<session>`. Open it beside Conductor.

Other commands:

| Type | Does |
| --- | --- |
| `/backstage` again | Shows the link again |
| `/backstage pause` / `resume` | Stops and restarts capture in this workspace |
| `/backstage stop` | Turns it off here (frames already captured stay) |
| `/backstage url http://localhost:3001/` | Use this if no frames appear; it tells Backstage where your dev server is |
| `/backstage diag` | The M0 answer sheet (section 6) |

If the bare `/backstage` ever clashes with another command, `/aloi-backstage:backstage` always works.

Where the link appears:
- in the reply to `/backstage`
- as a message when a new session starts in a workspace that's already on, if Conductor shows it (that's one of the things M0 checks)
- always at http://127.0.0.1:47820/, which lists every session

## 6. M0 checklist

Ask the agent for a real UI change on your project, about 10 edits' worth, including one deliberate syntax error. Then type `/backstage diag`. Each line answers one question. The raw log is `~/Library/Application Support/Backstage/diag/m0.jsonl`.

| Question | Read it in `/backstage diag` | Raw log lines |
| --- | --- | --- |
| Does the hook fire in Conductor? | Line 1: yes or no, with the count | `hook_fired` |
| Does `CONDUCTOR_PORT` reach it? | Line 2: the port seen, and whether the dev server was found through it | `hook_fired` (`env`), `target` |
| Is thinking text present? | Line 3: present or hidden, plus the Claude Code version and how many edits got narration | `thinking`, `join_ok`, `join_miss` |
| Do error overlays show up? | Line 4: frames with an overlay and its text | `frame` (`overlay`) |
| About 10 frames of a real build? | Line 5: count, sizes and settle time. Look at them in the viewer | `frame` |
| Style sampling cost | Line 6: p50 and p95 in ms | `sampling` |
| Bound to 127.0.0.1 only? | Line 7: PASS or FAIL. Or run `node ~/Backstage/backstage-m0/test/bind-test.mjs` | `daemon_listening` |
| Anything broken? | "Problems" line: no browser, no Node, no dev server found, capture failed | `no_browser`, `no_node`, `no_target`, `capture_failed` |

Optional extras:
- Turn on `"showThinkingSummaries": true` in `~/.claude/settings.json` for one session to see whether line 3 changes.
- Make one edit through Bash (for example `sed`); no frame is expected for it.

When you're done, send back the `/backstage diag` output and a look at the frames, then roll back (section 4) if you want to.
