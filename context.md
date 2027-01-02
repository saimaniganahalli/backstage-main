# Context

The context for what we are working on, kept as a daily decision log — so the next session, workspace or agent doesn't start from scratch or quietly reverse a decision.

**How this file works**

- **Now** says what we are working on. It is the only part rewritten in place.
- Each day with work has one `## YYYY-MM-DD` section, **newest first**, starting with `**Working on:**` (days before 2026-12-25 have entries only). Entries inside a day are newest first too.
- Too long to read whole: read down to the end of the newest day, list headings with `grep -n '^## \|^### ' context.md`, then read the entries that touch your change.
- One decision per entry. State what was decided, why, and what it touches. If it changes a clause in `contracts.md`, say which.
- Every entry carries a status:
  - **Decided** — the user made or confirmed the call.
  - **Agent call** — an agent made it in the user's absence; it stands until the user says otherwise.
  - **Open** — needs the user; nothing should be built on it as if it were settled.
- Never edit history. To change a decision, add a new entry that supersedes it and say which one.
- What changed in the code lives in git; what must not be done lives in `contracts.md`.

---

## Now

Backstage is a Claude Code plugin that shows what the agent is doing on screen, so you can steer while it works. It is for people who design and build.

| | |
|---|---|
| Working on | Nothing in flight. Each project's own screen and light-mode readability are released. |
| Last release | 0.0.76-m0.72 (2027-01-02). |
| Built, not released | Nothing. |
| Where else to look | `roadmap.md` (order of work), `backlog.md` (gaps), `RELEASE.md` (releasing), `screen/DESIGN.md` (screen patterns). |

Direction to build on, each with its entry or clause: steer while it works, do not gate each edit (§3.1); plain and human (§2.1); works in any project (§4.1); seen before released (§6.1); wording draws on the theatre but stays plain (2026-12-18); becoming a browser app (2026-12-21); trust and privacy run through the roadmap (2026-12-21).

## Open

Undecided, and waiting on the user. Move an item into the log below once it's settled.

| # | Question | Raised | Notes |
|---|---|---|---|
| O-35 | Move Backstage's repository out of iCloud Drive? | 2026-12-26 | The polish PRD asks for `~/backstage-m0` to be the one true copy and says to ask before moving anything. Nothing was moved: the Conductor workspaces in this repository keep their git data inside the iCloud copy (`…/CloudDocs/ALOI Space/Development/backstage-main`), so moving or archiving it breaks them. Options: (a) after 0.0.72 ships, point Conductor at a fresh clone outside iCloud, make new workspaces there, and archive the iCloud copy once the old ones are closed (my pick); (b) leave it. |
| O-34 | Is one permission prompt per chat for note pictures acceptable? | 2026-12-25 | Pictures on a note are now kept in Backstage's own folder, outside the project. Claude Code asks before reading a file there (checked with a real model in manual and accept-edits modes); quiet chats Backstage runs are given the folder, so they do not ask. Options: (a) keep it, one prompt per chat (my pick); (b) keep pictures in the project under `.backstage/`, private (the PRD's fallback); (c) Backstage's hook allows reading its own pictures folder, which widens a permission and needs your word. |
| O-33 | Go with the patch PRD's recommended defaults for its six open calls? | 2026-12-25 | Built that way. Trails off everywhere until turned on; pictures and the patterns file in Backstage's folder; reads stay open to unpaired screens; checkbox, radio and select state kept in page copies; age by file time; old project files left until you erase them. |
| O-31 | Ratify or strike the Draft clauses in `contracts.md`, Article 7 (§7.1, §7.3 to §7.7) and the `screen/DESIGN.md` half of §1.4? | 2026-12-25 | §7.2 was merged into §1.4 in the clean-up. Each stays Draft until you say. |
| O-28 | Should a "yes" after trying a change be kept as a check, tried again after later changes? | 2026-12-22 | The other half, acting the change out, is decided (2027-01-01). A kept check needs the recording kept past 30 days, which §5.8 allows only for "what Backstage has learned to check". My pick: ask again once acting out has been used. |
| O-27 | What does Backstage sell, to whom, and under what name? | 2026-12-22 | Sai asked to brainstorm "teach Backstage how you work", a business model canvas and competitors. Draft in `.context/positioning/canvas.md`: sell "what changed that you did not ask for, and was your way followed", not point-and-steer. "Agentic agency" and "Backstage" both collide with existing names. Nothing built (§6.3). |
| O-24 | Which ways to improve the before-and-after walk-through do you want? | 2026-12-21 | Found, not built (REQ-47): (a) flick Before/After from the keyboard, today only the mouse does it; (b) keep your Before/After choice from one change to the next (it goes back to After each time, `Canvas.tsx`); (c) name the file each change was made in, on its card; (d) a link from each card to its line in the log, and back; (e) the switch says "Where it changed" and "Before and after" for two views of the same thing, and the walk-through is only reached from the second; (f) a way to share the walk-through with someone else (a link or a recording). My pick: (a), (b) and (c): small, and they remove presses. |
| O-23 | What should "track your usage" show for the person's own AI tools, and from where? | 2026-12-21 | Backstage already prices each Claude Code reply from the chat's transcript (`plugin/lib/spend.mjs`: "about 42¢" per request, the day so far) and counts its own features (`/usage`). Options: (a) local only: cost and tokens per request, day, week and month, per tool, from what Backstage sees (my pick; needs no key and no account); (b) (a) plus the provider's own totals, which need an **admin** key from an organisation (Anthropic's Usage and Cost API, OpenAI's `/v1/organization/costs`), so not for individuals; (c) plan limits left (5-hour, weekly): not found as an API in the docs I read, so (c) is only Claude Code's own `/usage`. Also open: a monthly limit the person sets, with a warning. Nothing built (§6.3). |
| O-20 | Keep Measure, X-ray and Tokens, or fold them away? | 2026-12-21 | Each was used 2 to 5 times in the three days counted (2026-12-19 to 21), against 261 for the timeline and 40 for notes. Three days and one user are too few to cut on. `roadmap.md` (L3) proposes looking again after two weeks. |
| O-18 | Where should the auto-connect line sit for a design system page Jev is sure of: 0.9 as logged, or lower? | 2026-12-19 | In the 48-link test no link reached 0.9, so 0.9 would auto-connect nothing and suggest everything. At 0.7 it would auto-connect 16 of 24 real pages with 0 wrong; at 0.8, 10 of 24 with 0 wrong; the best look-alike scored 0.37. Read off the same made-up cases, so provisional. Options: 0.7 (my pick, a 0.22 margin over the best not-a-page), 0.8, or keep 0.9 and treat Jev as a better suggester only. A test on real apps' links would firm it up. Built with 0.7 as an Agent call (see "Jev decides which link is the design system"); `CONNECT_AT` in `plugin/lib/jev.mjs` changes it. Stays Open until Sai confirms the line or names another. |
| O-15 | In an app that keeps its pages after a "#", should History keep versions per "#" page? | 2026-12-19 | Today every "#" page's changes are filed under Home, because saved versions are keyed by path alone (`routeOf` in `plugin/lib/versions.mjs`). Changing the key would leave versions already saved under Home where they are and start each "#" page as a new draft. Not touched: Sai asked about the before and after. |
| O-9 | Ratify or strike the Draft clauses in `contracts.md` (§2.1, §3.2, §3.3, §5.1 to §5.7, §6.4)? | 2026-12-15 | Eleven clauses an agent drafted from notes, code comments and agent calls. Each stays Draft until Sai says keep or strike. |
| O-10 | K-1: cure or leave the 8 literal sizes and 2 literal colours in `screen/src/screen.css` (§1.3)? | 2026-12-15 | Hairline gaps have no token (the smallest is 2.79px), and one is Sai's own 1px nudge. |
| O-11 | K-2: cure or leave the 22 literal colours Backstage draws inside your app (§1.3)? | 2026-12-15 | Point, Measure and X-ray in `plugin/lib/live.mjs`. The theme's variables do not exist inside your page. |
| O-12 | K-3: cure or leave the 11 plain buttons and 1 plain slider in the screen (§1.4)? | 2026-12-15 | Text-like controls in the log, the timeline and the sync chip; the system has `Button` and `Slider`. |
| O-13 | K-4: make `text-wrap: pretty` the default for the screen (§1.6)? | 2026-12-15 | Set in 20 rules today, not as a default. One line cures it and changes how every wrapped line breaks. |
| O-6 | Is "a change you can see, on the page you asked about" what you mean by a key moment? | 2026-12-14 | Built that way. Other readings Sai may have meant: one moment per request (only the end result), or only changes inside the area the comment marked. Either is a small change in `screen/src/story.ts` (`visible`). |

---

## 2027-01-02

**Working on:** releasing the Dia borrowings with the screen states work and the browser-app pairing.

### Released as 0.0.76-m0.72: each project keeps to its own chats, and light mode reads
**Decided.** Sai, 2027-01-02: "Let's wait for the accessibility review chat to finish, then fold and merge + release, thanks!" That is the approval §6.1 asks for; the accessibility chat's own report (demo and before and after pictures) and the pictures of the project fixes were both shown first.
- **In:** the project fixes below (a project opens on its own address, Agents lists its own project only, the bare address keeps to one project) and the accessibility chat's light-mode and touch work (branch `screen-light-polish`, folded in by hand: `screen.css`, `screen/DESIGN.md`, its log entry).
- **Tests:** on the combined code, `sh scripts/verify/all.sh --again` passed all 46 suites in 308s. A first run failed `patch-daemon` and `browser` under load, both passed alone, and a second run overlapped another chat's run and failed on held ports; the last run was alone and clean.
- **Left:** what each entry below lists under Left. The accessibility branch `screen-light-polish` is kept, not deleted.

### A project's screen shows that project's chats and no other's
**Decided.** Sai, 2027-01-02: "backstage pair on one project shouldn't cross / overlap with chats from another. If I send chats from Project A - only chats from Project A should show up and not Project. B's. Potentially a Jev use case." Supersedes the "in every project" part of "Agents sits at the top right, where Comment was" (2026-12-14). Built, not released (§6.1).
- **Agents** lists the project on screen only. A tab on the bare address keeps to the first project it shows, so a note cannot follow another one's work (closes backlog 27).
- **Agent call:** "project" is the repository, as in Conductor, so its other workspaces stay listed; a folder outside git is its own.
- **Agent call:** no Jev. The folder each chat runs in is known, so nothing needs judging, and Jev would send words off this computer (§5.9).
- **Left as it was (agent call):** notes saved to use again with "/" are offered in every project, since saving one is asking for it again.
- **Given up:** one screen no longer shows that another project's agent is waiting for you.

### Backstage opens the project you asked from
**Agent call.** 2027-01-02. Sai: "backstage opened from one project is opening the chat here instead of on that particular project, that is a bug." Built, not released (§6.1).
- **Cause.** Terminal `backstage` opened the bare address, which follows whichever project was busy last, and an open app window ignored the project it was asked from. Seen on this computer: an app address typed for another project was saved as this one's.
- **Fix.** A project has its own address, `/s/ws-…` (the stand-in id it already had), which follows the newest chat there and no other. Terminal `backstage`, `pair`, `browser`, `pause` and `status` give it; the open app window moves to it.
- **Left:** `backstage browser` in a folder where Backstage is off still opens the busy project.

### Light mode reads, and a finger gets 44px
**Agent call.** 2027-01-02. Sai: "Cosmetic: Light mode needs polish, please /emil-touch-and-accessibility this mode + do a sense check of dark mode as well." On branch `screen-light-polish` (`.context/tmp/a11y/work`), not released (§6.1).
- **Found.** In light, the note box hint was 2.49 to 1, unpicked tabs and field hints 3.73, the keyboard help 4.10; dark had one, the hint at 4.33. The grip was 1.23 to 1. No control lacked a name or a focus ring.
- **Text** takes the screen's own quiet ink, so this departs from the theme's `--neutral-6` and `--neutral-7` for hints and tabs (reversible: the block at the end of `screen.css`). The grip and the strip's rails are darker.
- **Touch.** On `pointer: coarse` buttons and fields are 44px; supersedes the Agent call of 2026-12-26 that the toolbar stays under 44px. Rows wrap or grow, and at 430px and under Agents is its icon. With a mouse, what was under 24px is now 24px.
- **Left:** some hover looks in the system's own stylesheet are not limited to a mouse; key hints show Cmd on every system. At 320px the time under the canvas is cut to "8:51 …".

### Released as 0.0.75-m0.71: the Summary leads, Try it acts out the change, and stuck states have a way out
**Decided.** Sai, 2027-01-01, to the chat that built the Dia borrowings: "merge, and release". Supersedes the "Not released" notes in the 2027-01-01 entries for the Summary lead, Try it, saved notes, the controls and stuck states, and pairing in the browser app.
- **In:** both chats' work in this folder. Dia: the Summary lead, Try it with "Show me", and notes saved to use again with "/". The other chat's, finished before the merge: hover and focus, thirteen stuck states, narrow phones, and the browser app pairing its own window.
- **Merged by hand:** `screen/src/screen.css` and `scripts/verify/suites.mjs`, where both had added to the end; both are kept.
- **Tests:** on the merged code, `sh scripts/verify/all.sh` passed all 46 suites in 308s.
- **Not checked:** "Show me" on a real or signed-in app; the "error on the page" and "another page changed" lines of the Summary seen on screen; Safari and a real phone. The merged screen was not shown again before release.

## 2027-01-01

**Working on:** releasing the one-press Ship button and the faster tests, pairing in the browser app, then borrowing from Dia.

### Controls answer the same way, and stuck states have a way out
**Agent call.** 2027-01-01. Sai asked: "Can we double check if we've missed any edge cases? OR end-to-end states? Also, component states? … make sure we work in the design system stuff?" Built, not released (§6.1).
- **States.** A mouse click no longer leaves a button looking focused, which had also stopped it answering hover; fixed in the system's own files. Hand-made controls share its focus ring and press. The rules are in `screen/DESIGN.md`, "States".
- **Ways out.** A refused Ship keeps its reason; a typed note survives a reload; words typed during a send stay; an unusable file says so; a dropped pairing offers to pair again; pairing from Privacy says where it went; an erased chat's link says so; the live app retries a dev server that was down; a finished release step shows for an hour; a note taken mid-rewrite hands your words to the note box; the queue closes with its last item; the app window opens "Open chat" and follows a changed port.
- **Phones.** At 380px and under, Agents is its icon, so Ship stays on the screen.
- **Left:** backlog 27 to 29.
- **Beside this:** the Dia work below is another chat's, on branch `dia-borrowings`. Both touch `App.tsx` and `screen.css`, so the second to land is merged by hand.

### Calls made while building the Dia borrowings
**Agent call.** 2027-01-01. On branch `dia-borrowings`, not merged or released.
- **The lead is about the whole request**, wherever the timeline is; only "How it got there" rewinds. A rule is listed under "What to check" only when the gate let an edit through unread.
- **Show me** sits beside Try it and ends in the same yes or no. It tries at most four things under the change, and only page loads leave its copy of the page.
- **"Save to reuse"** beside Send; "/" lists saved notes above skills. At most 50, for every project on this computer.
- **Also fixed:** `/tried`, brought over with Try it, was missing from the list of presses that need a paired screen (§5.3).
- **Reversible:** each is its own file on the branch (`Brief.tsx`, `act.mjs`, `saved.mjs`, `TryIt.tsx`).

### The Summary tab leads with what changed and what to check (O-36)
**Decided.** Sai, 2027-01-01, picking from three working versions in a dialog: "A: Summary leads". Resolves O-36 and O-26, and keeps the two tabs (O-25). Not released (§6.1).
- **What it is.** Before and after, then what to check, with the plan, what it knew, how it decided, screens and decisions folded under "How it got there".
- **Not picked:** a card at the end of the log with no Summary tab; a catch-up card across every request since you last looked.

### Try it comes into this repository, then Backstage acts the change out (O-30, O-28)
**Decided.** Sai, 2027-01-01, in a dialog: "Bring it over, then act". Resolves O-30, and the acting-out half of O-28. Not released (§6.1).
- **Limits, as offered and picked:** the old folder (`backstage-m0/conakry`) is left as it is; acting out runs on Backstage's own copy of the page and never presses submit.

### A note you save can be used again with "/"
**Decided.** Sai, 2027-01-01, in a dialog that named §5.8 and §5.10: "Yes, only ones I save". Both clauses are amended. Not released (§6.1).

### No peek on a log line
**Decided.** Sai, 2027-01-01, in a dialog: "Skip it". A click on a line already goes to that moment.

### The browser app pairs its own window (O-21)
**Decided** (that it is sorted out); how is an **Agent call**. Sai, 2027-01-01: "pairing - yes, we'd need to sort this out." Resolves O-21, which is taken out of the Open table. Built, not released (§6.1).
- **How.** "Pair this screen" in the app asks its own window for a key (`plugin/browser/preload.js`, `main.js`). Only Backstage's page may ask, not the app shown in its frame, and nothing new listens on the network. Supersedes O-21's options: no secret file, and no change to §5.3, since you still press to pair.
- **Trust.** The key is kept as the others are, as a hash in Backstage's private folder, which a program running as you could already write to.
- **Also.** `test/browser.mjs` is now one of the suites, and a suite that cannot run says SKIP, not PASS.

### The release script's first real run found two flaws, both fixed
**Agent call.** 2027-01-01. It released 0.0.74-m0.70 (pull request 10) and stopped at the install, which was finished by hand with its own steps.
- **It assumed `origin`.** `~/backstage-m0` takes its updates from a remote named `main-repo`. It now asks the copy which remote its `main` follows.
- **Joining unsaved notes could bring an old line back** where the release had changed the line beside them. Lines the release removed are now left out.
- **Not run since the fix:** a whole release from start to finish. The install step alone was tried on copies set up the same way.

### Released as 0.0.74-m0.70: Ship runs your release step, and the suites run side by side
**Decided.** Sai, 2027-01-01: "release + merge with main". Supersedes "Built, not released" in the two entries below about the release step (REQ-26) and the suites.
- **In it:** `/backstage release <script>` and the "and release" button in Ship; `scripts/release.mjs`; the side-by-side test run.
- **How it was released:** merged into `main`, then `scripts/release.mjs` raised the version and installed it. This was that script's first real run.
- **Then:** the step is set for this project, so Ship's next add also releases.

---

## 2026-12-26

**Working on:** making setup from a terminal one command, then the screen on an iPad.

### The suites run side by side, and passed code is not tested twice
**Agent call.** 2026-12-26. Sai asked: "Can we optimise our release strat? It's taking so damn long to run all tests, then push." Built, not released.
- **Side by side.** `scripts/verify/suites.mjs` runs the 41 suites six at a time on this Mac, never two on one port. A full run went from 1389s to 259s. `JOBS=1` runs them one at a time.
- **Once per code.** A pass is remembered for a day in the repository's git folder. The same code, whatever its version number says, is not run again, so a release after a passing run does not wait for the suites. `--again` forces them.
- **Fixes this needed.** `test/any-project.mjs` moved to port 48890, clear of the suites it used to stop. `scripts/release.mjs` no longer copies `plugin/node_modules` onto the committed one.
- **Supersedes** the "about 20 minutes" in the entry below.

### Ship runs your release step in the same press (REQ-26)
**Decided** (one press does both, by dialog). Sai, 2026-12-26. Built, not released (§6.1).
- **How it works.** `/backstage release <script>` keeps a command in Backstage's config. Ship's confirm shows it and the button says "and release"; after the merge it runs in the project, apart from the daemon, and Ship says whether it finished. Nothing in a project's files can set it (§4.1: any project, any script).
- **Agent call: a failed or running step.** A second add waits while one runs; a failure shows in Ship for a day, and `backstage release` names its log. The run is listed with what left this computer (§5.9); logs go after 30 days or on erase (§5.8).
- **Agent call: Backstage's own step** is `scripts/release.mjs`: the next version from `main`, the full suite, a release pull request, then the installed copy, keeping unsaved notes there and stopping rather than overwrite unsaved code. It takes about 20 minutes before Update appears.
- **Agent call: `test/spread.mjs` moved to port 47981;** another workspace's server has held 47984 since 2026-12-22.
- **Not done:** the step is not set in this project yet, so nothing changes until it is.

### Released as 0.0.73-m0.69: "Connected", popover levels and the queue; Ship and release to be one press (REQ-26)
**Decided.** Sai, 2026-12-26: "Release the new backstage - let's bind ship with release.", then in a dialog "Yes, release it" and, for how to bind them, "One press does both". Supersedes the "Not released" notes on the three entries below.
- **Already on main:** Sai sent and added them with Ship (pull request 7, GitHub release v0.2.1). Ship does not raise the plugin's version or update the installed copy, so no Update button showed.
- **Tests:** `sh scripts/verify/all.sh` on a frozen copy: every suite passed but `ship`, which failed once at a pretend commit in the test itself and passed when run again (backlog 26).
- **Next, not in this release:** the release step in Ship, to be seen before it goes out (§6.1).

### The queue says only what differs from row to row (REQ-25)
**Decided** (the ask). Sai, 2026-12-26, on the queue popover: "Needs polish". Not released (§6.1).
- **Agent call:** a wait shows from one minute on; the line running through the numbers is gone; your words stand out over the request number; "Combine" is quieter; "usually about under a minute" reads "usually in under a minute".
- **Kept:** every control stays in view, so any request can still be moved or run now (§3.3, §7.1).

### Popovers have three levels, and know when it is dark (REQ-24)
**Decided** (the ask). Sai, 2026-12-26: "My problem with popovers - thers no hirearchy". Not released (§6.1).
- **Cause:** popovers hang off the page body, outside the element that declares the colour mode, so in the dark their quiet text took the light-mode grey (213 on a dark ground, next to white). The mode is now declared on `:root`, which also corrects menus, dialogs and hints.
- **Agent call: the levels.** Title; what you came to read, in full ink; the words about it, quieter (7.2 to 1 against the popover). On the privacy popover the two facts are rows and "Privacy and erase" is a button.

### "Connected" is a button with words again; no dot stands alone (REQ-23)
**Decided** (the ask). Sai, 2026-12-26: "Green dots mean nothing - I liked the Paired/connected button. it was very clear." Supersedes the redline "demote `Connected` when healthy" (serif redlines, item 1) in the entries below. Not released (§6.1).
- **Agent call: the address bar's dot went too.** It only said an address was set.
- **Agent call: the branch name hides at 1000px and below.** With the word back, at 820px it was cut to its icon and a full stop.

### Released as 0.0.72-m0.68: the polish PRD, its redlines and the day's screen notes
**Decided.** Sai, 2026-12-26, after being given the preview to look at: "Release, please and thank you!" (§6.1). Supersedes the "Not released" and "Built, waiting to be seen" notes on today's entries below.
- **In:** the privacy shield; held edits kept through a restart; the backlog fixes 5, 8, 9, 11, 12, 14 to 17, 21 and 22; editing a waiting comment; one note said once; icon buttons square; token names kept in built styles; the guard tests.
- **Left out:** moving the repository (O-35); "Try it" (O-30); X-ray on toggles and popover parts (backlog 25).
- **Tests:** `sh scripts/verify/all.sh` on a frozen copy of this tree: the 4 checks and 40 of 41 suites passed. `keys` failed in that run because a server left over from a stopped run held its port; run again alone, all passed.
- **Not checked:** a real iPad, Safari.

### The polish PRD and its redlines, built into one release (0.0.72-m0.68)
**Decided** (the asks). Sai, 2026-12-26: the polish PRD, "please work these into the new release", then the serif redline addendum, "redlines identified, please apply patch". Where the two differ the addendum wins. Settles O-3 (the queue title falls back to the words of the note) and O-7 (backlog 5, 8, 9, 11, 12, 14 to 17, 21 and 22 are fixed). Not released (§6.1).
- **Agent call: one release, not several pull requests.** The PRD asked for one per milestone; nothing may be committed before it is seen (§6.1).
- **Agent call: the shield.** `screen/src/Shield.tsx`, first on the header's right; it reads flags and a day count only. With decision trails on it says "Local, trails on", never "Local only". The sentence about deleting after 30 days is the addendum's; saved versions and learned checks stay until removed (§5.8).
- **Agent call: names.** The switch beside "Live app" reads "Captured". "Run now" is used for a held note and for waking a quiet chat. The PRD's "Follow latest" has no control to rename, so the timeline shows "Latest" when you are caught up.
- **Agent call: a waiting note is said once.** A strip above the box counts it with Run now and Discard; the line under the box, the note's own bin and "on its way" step back while it shows.
- **Agent call: pages that keep ticking (backlog 21).** No framework is detected. A page with no WebSocket or EventSource cannot hot reload, so it is loaded again after three seconds whatever is moving; an element that changes four times in five seconds no longer counts as the edit arriving.
- **Agent call: proof.** Guard tests for headers, local only, labels, held edits and the first screen, plus `test/patch-states.mjs`. Each guard was made to fail on purpose once; the labels guard let a bare "Send" through and was tightened. `node scripts/check.mjs` runs the gate; no root `package.json`, pre-push hook or CI was added.
- **Agent call: held edits** are kept one file each under `holds/`, and `/seen/` page copies are no longer cached by the browser, so erasing them takes (§5.8).
- **Not done:** moving the repository (O-35).

### Icon buttons are square, and built styles keep their token names (REQ-19)
**Decided** (the asks). Sai, 2026-12-26, two notes combined: "this is my problem with icon buttons without equal padding. Also, why do none of our components have tokens associated to it? Do we even have a design system?", and on the floating dots, "Backstage connected dots are showing where? This is incorrect behaviour." Part of 0.0.72-m0.68, not released (§6.1).
- **Why X-ray said "no token":** the theme names a token for each value, and the build turned the name into its number (`8px 17px`) before writing it on the button. **Agent call:** it now writes `var(--space-l, 17px)`; computed looks were compared on 2026-12-26 and only the resized buttons differ.
- **Agent call: sizes.** The shield is 34px, level with Agents and Ship; the device and canvas tools 24px and the note tools 28px, the heights they already had.
- **Dots:** fixed earlier the same day (a class name shared with the timeline); the preview Sai was on still ran the older server code, and was restarted.
- **Not done:** X-ray on toggles and popover parts still shows `--ui-*` names (backlog 25).

### A waiting comment can be edited; the two-copies warning is one line (REQ-16)
**Decided** (the asks). Sai, 2026-12-26, two notes combined: "This is terrible, please fix" on the two-copies warning in the header, and "We need the ability to Edit queued messages - also, can we look into polishing the queued popover?" Not released (§6.1).
- **Agent call: the warning.** "Two copies of this chat are running" and **Stop Backstage's copy**; the rest of the sentence is on hover and read aloud.
- **Agent call: editing.** A pencil on each waiting comment opens its words in place, with Save and Cancel (Esc; ⌘ or Ctrl+Enter saves). It keeps its number, place and pictures. A combined request is taken apart first. New words are checked again for hard-to-undo (§5.3: paired screens only, `/note/edit`).
- **Agent call: the popup.** One row of actions per comment, order controls at its far end, hairlines between comments and above the footer.
- **Proof:** tried in a sandbox demo at 390, 820 and 1440; five new checks in `test/steer.mjs` pass (the suite's 21 other failures are unchanged).

### The read card shows what was read (REQ-14)
**Decided** (the ask). Sai, 2026-12-26, a note on the card for a file Claude read: "Would be good to see what exactly was read - same for contracts as well. What contracts were looked up to inform the decision." Not released (§6.1).
- **Agent call: what the card shows.** The lines that were read, or what the command printed, in a box that scrolls. For contracts, the clauses in that text by number and name; for the log, its entry headings. The note asked for file contents, which §2.1 otherwise keeps off.
- **Agent call: "Claude named it".** Marks the clauses whose number Claude wrote while working on that request. It does not claim the others had no say.
- **Agent call: how much is kept.** Up to 12,000 characters of a read, from 3,000, and only the lines asked for. It stays on this Mac (§5.1). **Reversible:** `peek` in `plugin/lib/daemon.mjs`, `screen/src/ReadText.tsx`.
- **Proof:** a sandbox demo at 1440×900 and 820×790, with a three-clause contracts file read and one clause named.

### The screen's picture of your app fills the width at tablet sizes (REQ-13)
**Decided** (the ask). Sai, 2026-12-26, a note on Home at 820×790: "Why not span the browser window the entire width until the padding of the components?" Not released (§6.1).
- **Agent call: how.** At 1100px and under, a live desktop view fills the card: the app gets the card's own height in place of a fixed 16:10, so there are no side gaps. Still pictures, comparisons and phone or tablet views keep their shape, centred. Wider windows are unchanged.
- **Not done:** the note asked for /emil-product-thinking, which only Sai can start. The change was made without it.
- **Proof:** at 820×736 the app spans 776px of the card; 1440×900 and 1180×746 are unchanged.

### The background notice, the queue box and sent pictures (REQ-9, REQ-11, REQ-12)
**Decided** (the asks). Sai, 2026-12-26, three notes: fold the "running in the background" banner into the preview's window; "Too many UI controls" on the queue; open a picture in a lightbox with its message, "One chat, multiple images". Not released (§6.1).
- **Agent call: where the notice goes.** Beside "Working", bottom left of the card, where the arrow pointed (the words said bottom right): "In the background" and **Stop it**, the full sentence on hover; a narrow card keeps the button. It stays in the header when two copies are running, or when the card is out of sight.
- **Agent call: the queue.** Picture and buttons together; arrows and the box to tick only with two or more waiting; **Combine** only once one is ticked; the two grey lines are one. Every request can still be moved or released (§3.3); nothing went behind a menu (§7.1).
- **Agent call: "one chat".** The large view holds every picture sent in this chat, each with its own words, opened at the one you pressed, with arrows. Not other chats.
- **Proof:** tried in a sandbox demo (the background run faked in the page); `keys`, `resize-working`, `walk`, `timeline`, `pictures`, `snap`, `jev`, `start`, `stand` pass. `test/snap.mjs` now expects no **Combine** button until something is ticked.

### A short, narrow window shows the screen or the log, one at a time (REQ-10)
**Decided** (the ask). Sai, 2026-12-26, a note on the two columns at 820×736: "That would be too squished for iPad, can we find a smarter way to re-arrange the layout for tablet and below?" Not released (§6.1).
- **Agent call: one at a time.** At 760px and under, or up to 1000px wide and under 1000px tall, the request's row gains a **Screen** tab beside Activity and Summary. The screen or the log takes the room; the note box stays under either. Anything that points at the screen (Spotlight, Snap, Record, the timeline, a line in the log) brings the screen up.
- **Unchanged:** an upright iPad (820×1106) is tall enough for both; 1001px and wider keeps two columns.
- **Supersedes** REQ-8's "who stacks" for these sizes. Canvas width at 820×736: 399 → 469 in the demo, and the log is the full width.
- **Reversible:** `SINGLE` in `screen/src/App.tsx` and the "One at a time" block in `screen/src/screen.css`.
- **Proof:** typecheck and quick check; `keys`, `resize-working`, `walk`, `timeline`, `pictures`, `snap` pass. `test/timeline.mjs`'s half-window check asked for the old stacking at 720px and now checks one at a time there and both at 820×1106. `steer` fails 21 checks, the same 21 on the last commit without this work; cause not looked into. Not tried on a real iPad.

### On an iPad the canvas gets the room (REQ-8)
**Decided** (the ask). Sai, 2026-12-26, a note marking the whole screen at 820×790: "find a way to make the layout work better on iPad". Not released (§6.1).
- **Cause:** every window up to 1100px stacked, and the canvas took its size from 44% of the height: 238px wide at 1032×700.
- **Agent call: who stacks.** Only a window taller than it is wide, or 760px and under. A wider one keeps two columns and the splitter. Supersedes "half a window" stacking by width alone.
- **Agent call: stacked, the canvas is full width**, up to 56% of the height. Canvas width before → after: 820×1106, 494 → 712; 820×790, 272 → 399; 1032×700, 238 → 611; 1180×746 and 1440×900 unchanged.
- **Agent call: one header row**; a long project or branch name is cut with "…".
- **Touch (emil-mobile-native):** safe areas, no tap flash or page bounce, no double-tap wait, hover looks only with a mouse, a wider grip on the splitter.
- **Not done:** fields under 16px still make iOS zoom. There is no 16px token (§1.2, §1.3). The toolbar buttons stay under 44px: growing them would overlap. Not tried on a real iPad.


### Released as 0.0.71-m0.67: the `backstage` terminal command and the changes since 0.0.70
**Decided.** Sai, 2026-12-26, in a dialog that named the command, where it is written and PR #4: "Yes, release it".
- **In it:** the `backstage` command (below) and what was merged as PR #4, among it deleting a queued comment. This supersedes the "Not released" notes on those entries.
- **Tests:** every suite in `scripts/verify/all.sh`, 40 of 40, on a frozen copy (`spread` on another port: another workspace held its own). `test/quiet.mjs` not run: nothing it covers changed here.

### `backstage` in a terminal sets a project up, with no chat
**Decided** (the ask). Sai, 2026-12-26: "Is there a terminal command i can run to pair backstage (if I'm working via the terminal)? … Can we simplify?" Not released (§6.1).
- **Agent call: one word.** `backstage` turns capture on for the folder, opens the screen and pairs it; `backstage pair` pairs another browser; `status`, `pause` and `stop` are what `/backstage` has. A word it does not know prints help.
- **Agent call: pair only the first time.** Five browsers are kept, and each new pairing pushes out the oldest.
- **Agent call: where it goes.** Written when `/backstage` runs, into the first of `/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin` that is on the PATH and writable. Another program's `backstage` is left alone; `uninstall.sh` removes ours. **Reversible:** `command()` in `plugin/lib/cli.mjs`.
- **Touches:** §5.3 (pairing still goes through the daemon opening the browser; any program running as you could already ask for that), §4.1. Proof: `test/terminal.mjs`.

---

## 2026-12-25

**Working on:** moving Backstage to its new GitHub repository and setting up the harness so sessions here start with what was built up before.

### Released as 0.0.70-m0.66: the privacy patch, the menu on the name, full-height columns
**Decided.** Sai, 2026-12-25: "update the tool", then in a dialog, "Yes, update it", "0.0.70-m0.66" and "New repository".
- **In it:** the 0.0.70 patch, REQ-2 and REQ-3. This supersedes their "not committed" and "Not released" notes above and below.
- **The installed copy now updates from `saimaniganahalli/backstage-main`** (closes O-29). Its old history stays on a backup branch; the "Try it" work is not touched (O-30 stays open).
- **Not the number on the merged commit.** PR #2 says "Release 0.1.0"; Backstage reads only `0.0.N-m0.M` and would take 0.1.0 as older.
- **Tests:** every suite in `scripts/verify/all.sh` passes on the merged code, and `test/quiet.mjs` with a real model. `spread` ran on another port (another workspace held its own). After the version change: the quick check, `patch-daemon` and `patch-retain`.
- **A test was passing falsely.** `test/any-project.mjs` never paired, so its Approve was refused and the hold timed out; "Nobody approved this edit" still matched. It now pairs, fails on a refused press and matches the whole sentence.
- **Still open:** O-33, O-34.

### Combined requests, long lists, popups, copy, the empty Send and waiting time (REQ-11, REQ-17 to REQ-19)
**Decided** (the asks). Sai, 2026-12-26: combined REQ-n "needs to be treated a certain way" and "fix this - fix what?"; "handle modals / popups better. Barely any contrast here"; the request list is truncated, "don't show more than 10"; "reduce unneccessary ui bloat (I specifically mean copy)"; Send with no words should say so ("make this even better"); "adding wait time in queue? can this be determined though?"; two visual bugs from long lists of numbers.
- **Combined. Agent calls:** a numbered list in the log and the queue, each note with what it was about ("On Home · …") and its pictures; a row for several numbers reads "REQ-10 +5"; a list of four or more that do not run on reads "REQ-16 and 6 more". Reversible: `Notes` in `ActivityLog.tsx`, `tags` in `Queue.tsx`, the `lead` line in `App.tsx`.
- **List. Agent call:** ten a page with "Newer" and "older" rows, two lines each, opening on the page with the one you are on. Reversible: `PAGE` in `RequestSelect.tsx`.
- **Popups:** one rule gives every popup an edge and a shadow. Reversible: the last popup rule in `screen.css`.
- **Copy:** the queue's four-sentence footnote is one; "About the screen" shows only when it says something; "Note (optional)". Supersedes the footnote's "Release now" and "tick to combine" sentences; the Combine button's hint still says it.
- **Empty Send. Agent call:** the reason sits directly under the box, and with a picture attached the box asks "What should change in this picture?".
- **Waiting. Agent call:** how long a comment has waited is known and shown; when it will start is not, so the queue says what "a request here usually takes" (the middle of the last finished ones, shown from three). Reversible: `usual` in `Queue.tsx`.
- **Proof:** `keys`, `snap`, `timeline`, `walk` pass with old checks moved to the new wording; typecheck; built screen. The usual-time line was not seen: the rehearsal has too few finished requests. Pictures: `.context/r11-*.png`.
- **Touches:** §1.4, §1.5, §1.7, §1.10. Not released (§6.1).

### Dark hover states get lighter, a queued comment can be deleted, and sent pictures show (REQ-6, REQ-8, REQ-10)
**Decided** (the asks). Sai, 2026-12-25: "the dark mode hover states are absolute shit - can we pelase audit and fix?", "we'll need the ability to delete queued messages", "a small preview to reassure the user that the snapshot/screenshot they've attached has been successfully ingested", and "where do you think we stand in terms of UI?"
- **Hover, measured in dark mode.** Tinted buttons went from mid-brown to near black, plain ones changed by a few shades. **Agent call:** one step towards the text colour in both modes (secondary `neutral-4`, ghost and outline `neutral-3`, primary `neutral-9`, select `neutral-4`, Agents rows `neutral-3`). Reversible: the `:hover` entries in `screen/components/graphical/theme.ts`.
- **Delete.** A trash button in the queue and on the line under the note box, pressed twice; `/note/delete` needs a paired screen and refuses a comment the agent already has. **Agent call:** two presses, not a dialog. Reversible: `screen/src/Delete.tsx`.
- **Pictures.** Thumbnails under your words in the log and in the queue; press to open. Served from Backstage's own folder at `/shots/`, on this computer. **Agent call:** 56px high. Reversible: `.sent-pictures` in `screen/src/screen.css`.
- **Proof:** hover colours re-measured; `snap`, `timeline`, `keys`, `walk`, `resize-working`, `patch-dialog` pass (`patch-dialog` failed once under load, passed alone). `steer` has 21 failures that happen identically on the last commit; the two new delete checks pass.
- **Touches:** §1.3, §1.4, §1.10, §5.3, §5.8. Not released (§6.1).

### The notice moves into the header and stops pushing the page (REQ-5, REQ-9)
**Decided** (the asks). Sai, 2026-12-25: "Let's find nicer ways to show this banner. Could be so much more elegant. it pushes the whole layout down currently." and "banner in general needs a lot more elegant implementation."
- **Agent call: where.** A compact card centred in the header's spare middle; longer words wrap and grow over the gaps, and nothing moves. Below 1101px there is no spare middle, so it floats at the foot, over the player's caption. Reversible: `.bar-slot` and `.bar` in `screen/src/screen.css`, `<Bar>` in `App.tsx`.
- **Agent call: the look.** A neutral raised card in place of the full-width amber strip, an amber dot when it has no status dot of its own, small buttons. Reversible: the same `.bar` rules.
- **Proof:** `test/patch-dialog.mjs`, `snap`, `timeline`, `keys` pass; typecheck; built screen rebuilt. Pictures with a stand-in message put into the card: `.context/backstage-notice-wide.png`, `-narrow.png`.
- **Touches:** §1.3, §1.4, §1.7, §1.10. Not released (§6.1).

### Both columns stay full height while you drag, and the walk-through is a button (REQ-3)
**Decided** (the asks). Sai, 2026-12-25: a recording, "Dancing layouts /refine-prompt", and a mark on the two links under Done, "Improve this as well."
- **Cause:** the panel's height followed the canvas card until the card was 80px short (`ROOMY`), then jumped to full height, so the note box leapt up and down as you dragged.
- **Agent call: full height always.** The card and the panel fill the room at every width; the canvas keeps 16:10 and centres in the card. Measured at seven widths, 1440×900: card, panel and note box do not move vertically. Reversible: the `@media (min-width: 1101px) { .frame … }` line in `screen/src/screen.css` (the removed height effect is in git).
- **Supersedes** "the two columns end on the same line as before" below 80px, and "the card now stays at the top of its column" (REQ-58). Narrow (stacked) windows are unchanged.
- **Agent call: the links.** The walk-through is a small tinted button with "Track usage" plain beside it. Reversible: `doneNext` in `screen/src/App.tsx`.
- **Proof:** `test/keys.mjs`, `walk`, `resize-working`, `timeline` all pass; typecheck; built screen rebuilt. Pictures: `.context/backstage-columns.png`, `.context/backstage-done.png`.
- **Touches:** §1.3, §1.4, §1.7, §1.10. Not released (§6.1).

### The header's "…" menu moves onto the Backstage name (REQ-2)
**Decided** (the ask). Sai, 2026-12-25, a note marking the "…" in the header: "three dot menu looks weird here, find a better spot."
- **Agent call: the spot.** "Backstage ⌄", top left, opens the same menu; the three dots are gone. Everything in it is about Backstage itself, and the right side keeps only Agents and Ship. Models opens under the name too. Reversible: the `<More>` line in the header in `screen/src/App.tsx` (the icon and alignment are in `More.tsx`).
- **Supersedes** where "…" sits in REQ-12, REQ-11 and REQ-16; what is in the menu is unchanged.
- **Proof:** `test/keys.mjs` all pass, typecheck, built screen rebuilt. Picture: `.context/backstage-menu.png`.
- **Touches:** §1.4 (the kit's Button and Menu), §1.7, §1.10. Not released (§6.1).

### The 0.0.70 patch is built, not committed
**Decided** (the ask). Sai, 2026-12-25, with the patch PRD attached: "we need to address this first before we do anything else."
- **Built:** pairing for every action, safe file names and size limits; the live proxy refuses other sites; trails off unless on; records private, swept after 30 days and erasable from a new Privacy box, with what left this computer listed; held edits survive a restart and Undo never writes over your own change; an older copy no longer replaces a newer one.
- **Touches:** §5.3, §5.8, §5.9. Known breaches K-5 and K-6 stay listed: K-5 is cured only once this is installed, and K-6 only partly (below).
- **Still short of the clauses:** Jev's words are not shown before they go (one line in the design panel says they do); Backstage's background reads of GitHub are not in the list; rows older than 30 days inside a chat still in use are kept; "Erase everything" leaves the diagnostic logs, the list of what left, usage counts and saved versions.
- **Open:** O-33, O-34.

### Agent calls made while building the patch
**Agent call.**
- **Typed text leaves page copies and recordings.** "Where it changed" and a recording now show fields empty. Snap and Screenshot still show what you typed, drawn from memory and never saved. This takes away part of one reason given on 2026-12-21 for keeping both canvas buttons ("your own view (scroll and form state)"); that decision stands. **Reversible:** `copy()` in `plugin/lib/live.mjs`.
- **A field's first value is noted when you click into it**, because a React app writes what you type into the field's own `value`.
- **The Privacy box** is under "…", with no key of its own. Each erase asks once; unpair does not ask. It says "Nothing listed", not "Nothing left", because not everything is listed.
- **After an erase the screen empties itself**, and a box opened from a box now dims the one behind (`screen/src/kit/`).
- **"Show the file"** opens what Claude changed. The screen had no file viewer, and this is the only code it shows, on your press (§2.1).
- **A held edit that cannot be written down** (over 20 MB, or an odd id) behaves as before. While Backstage is stopped, the agent waits out the hold's own time limit.
- **The bundle is 11.3% smaller** (1,325 kB to 1,175 kB) by letting the build drop components the screen never uses. The library's files are unchanged. **Reversible:** `dropUnused` in `screen/build.mjs`.
- **The empty "Up next:" (O-3) could not be reproduced**: every waiting note has a number, also in a chat long enough to drop rows. Now kept by `test/patch-feed.mjs`.

### `/sai-workflow` is the one command for the whole harness
**Decided** (the ask). Sai, 2026-12-25: "I need one command - skill command to trigger it all."
- **Agent call: which command.** `/sai-workflow`, not a new one. Alone it catches up, or sets a project up if `contracts.md` or `context.md` is missing; with words after it, it runs them (`setup`, `approve`, `clean up`, `wrap up`, or any request). It loads `/contracts`, `/context-log` and `/unsettled-direction` itself.
- **Reversible:** the route table in `~/.claude/skills/sai-workflow/SKILL.md`.

### The rules are cleaned up: every clause is a MUST NOT, and the duplicate is merged
**Decided** (the ask). Sai, 2026-12-25: "Let's clean up all rules. Dedup and make it better. Also, re: skills lets apply /emil-writing-skills".
- **Agent call: what merged.** Only §7.2 into §1.4. The other 35 clauses each forbid something no other does. Numbers are unchanged.
- **Agent call: rewording.** Every clause now says MUST NOT, meant to forbid exactly what it did before. Resolves O-32.
- **Agent call: other files.** `AGENTS.md` and `screen/DESIGN.md` cite clause numbers where they restated a rule. `GUI.md` is left as downloaded.
- **Agent call: skills.** `/context-log`, `/contracts` and `/sai-workflow` rewritten to `/emil-writing-skills`; the prototyping section is now `/unsettled-direction`.
- **Not decided:** O-9 and O-31. Draft clauses stay Draft.
- **Reversible:** `git diff contracts.md` shows every change while it is uncommitted; the skills as they were are in `.context/skills-backup/`.

### `context.md` is the daily decision log, `contracts.md` is what not to do
**Decided.** Sai, 2026-12-25: "I need to document context in a daily decision log. Context is context for what we're working on. Contracts is everything you shouldn't do."
- **Agent call: one file.** A day is a section of `context.md`, not its own file, because Backstage's read-first check finds the log by that name (`plugin/lib/gate.mjs`). Today's addition of **Now** and `Working on:` lines is in the `/context-log` and `/contracts` skills.
- **Agent call: read by section.** The file was 284 KB, so it is no longer read whole.
- **Reversible:** the skills as they were are in `.context/skills-backup/` of the workspace that made the change; in this file, delete **Now**.

### The harness is set up, and what was built up before is brought over
**Decided** (the ask). Sai, 2026-12-25: "setup /sai-workflow on this repo", "extract all the context and contracts built up so far so you don't start from scratch".
- **Brought over:** the two 2026-12-22 entries and O-28 that were uncommitted in `backstage-m0/conakry`, word for word; 13 memory notes filed under the old `~/backstage-m0` path; Article 7 of `contracts.md`.
- **Agent call:** `scripts/verify/all.sh` is the one list of checks, and `RELEASE.md` §2 runs it. It adds suites the last releases ran that the old list did not name, and leaves out the three that call a real model.
- **First full run:** 29 of 30 suites passed. `spread` failed because a sandbox daemon left running since 2026-12-22 held its port; on a free port it passed. The script now names a held port.
- **Not brought over:** code from the old workspaces (O-30), and old chat transcripts.
- **Reversible:** delete `scripts/verify/` and restore the loop in `RELEASE.md` §2.

### The repository is `saimaniganahalli/backstage-main`
**Decided.** Sai, 2026-12-25: "Let's create a branch called sai-wips, then push all commits there. Once done, let's PR and merge." Done as PR #1. The repository is public.
- **Touches:** O-29.

## 2026-12-22

### Whatever the summary becomes, it says how this one change affects the other screens
**Decided** (the content). Sai, 2026-12-22, after the Activity/Summary sense check: "Something to add as well is: how this one change affects the other screens." Nothing new built.
- **What is there already.** "Backstage names the other pages a change reached" (released in 0.0.69-m0.65) puts this above both Activity and Summary: how many other pages changed, a button each for their before and after, how many look the same, and which were not looked at.
- **For O-25 and O-26:** any new summary keeps it. Under O-26 option (a) it belongs with the answer at the top, not under "How it got there".
- **Open within it:** whether what is there now is enough (it names pages and shows pictures; it does not say in words how each one differs, and looks at five other pages at most).

### Try it: after a change you use it and say whether it behaves how you wanted
**Decided** (the direction and the first piece). Sai, 2026-12-22: "why don't you try it - does it behave like you wanted? Yes? great. No? What would you fix? And that entire interaction goes into the chat as context - like a recording", then "Heck yeah! Let's do it!". **Built, not released** (§6.1).
- **What it does.** Under Done, and on the walk-through's last card, **Try it** records you using your app and then asks. **No** puts the recording in the note box ("What would you fix?"), and Claude is told it does not behave as you wanted. Leaving it alone changes nothing (§3.1).
- **Agent call: "yes" does not wake Claude.** It goes with your next message as one line with what you did, not the whole recording: there is nothing to fix, and it costs next to nothing.
- **Agent call: you are asked again** when a file changes after your answer. It is offered for the newest request only, when it changed a file.
- **Agent call: a field is named by its label** in recordings ("typed in “Email”", not "typed something").
- **Not built:** acting the change out for you, and keeping a "yes" as a check (O-28). The recording starts on the page the canvas is on.
- **Where:** `screen/src/TryIt.tsx`, `/tried` and the `tried` field of `/note` in `daemon.mjs`, `approvals` in `steer.mjs`. Proof: `test/tryit.mjs`.

### Released as 0.0.69-m0.65: proof for every note, other pages a change reached, and the screen changes of the day
**Decided.** Sai, 2026-12-22: "push all updates made and update backstage as well", then "This is taking too long to run, please release right away".
- **In it:** proof for every note with the pale-change fix; the other-pages check; help pills and dialog headings; Ship (Guided and Compact); Live and Before and after; the header and canvas bar; the narrower menu; hiding Agentation in pictures; §5.8 and §5.10 as amended. Supersedes the "Not released" notes in today's entries.
- **Tests:** every suite on the release list passes, with proof, ship, devtools and spread. `stand`, `devtools` and `pictures` failed once when run from a copy that lacked the screen's packages, and pass in the folder.
- **Left out:** `AGENTS.md`, the demo app and its files (`RELEASE.md` §5).

### A pale change now counts as a change to the spot
**Decided** (the fix). Sai, 2026-12-22: "Sure let's do that", to fixing the miss found after "Proof for every note: what was built": white to off-white read as "This spot looks the same".
- **Agent call: how.** The spot is compared pixel for pixel on two lossless pictures taken for that, and they are deleted once compared. The stored pictures are compressed, so a much stricter check on them could report changes that never happened. A pixel counts when red, green and blue together differ by more than 3, and 8 such pixels make a change (`TINY`, `LEAST` in `proof.mjs`).
- **Not changed:** "Where it changed", the walk-through and the other-pages check still use the looser comparison, so they can miss a change this pale.
- **Proof.** `node test/proof.mjs` (the off-white case failed before the fix).

### Proof for every note: what was built
**Agent call** on the details of the decided step. **Built, not released** (§6.1).
- **What it does.** A note that points at a spot has its page pictured as you send it, scrolled as you had it; when the request is done it is pictured again and only that spot is compared. The log shows both under Done.
- **"Changed", never "fixed".** Sending it back makes a new note with the same spot.
- **Not checked:** notes at phone or tablet width, on a picture from earlier, asked from X-ray, or with nothing pointed at. A spot that moved because something above it changed reads as changed.
- **Cost:** two more pictures per pointed note, kept like the others; nothing expires yet (K-5).
- **Where:** `plugin/lib/proof.mjs`, `spotShot`/`spotsAfter` and `/note/fine`, `/note/again` in `daemon.mjs`, `screen/src/Proof.tsx`; the pick now carries the scroll (`live.mjs`). Proof: `test/proof.mjs`.

### Proof for every note is built first; a spot that looks the same is told to you
**Decided.** Sai, 2026-12-22, in a dialog: "Tell me" (when the spot you pointed at looks the same, you choose whether to send it back; it is not sent back by itself), "Until I remove it" (what is learned to check) and "Build step 1 now". Amends `contracts.md` §5.8 (learned things are kept until removed) and its register. The order after it: a polish check before "done", "Same here" (other places with the same problem), then adapting to what you catch.

### Backstage may learn from notes what to check (§5.10 amended)
**Decided.** Sai, 2026-12-22: "Yes on 5.10, let's work through what you suggested."
- **The clause.** A note may teach what to check. **Agent call, the limits:** what is learned stays on this computer (§5.8), is shown and removable on the screen, and goes to nobody but Claude. So Jev cannot be used for it without a further change.
- **Supersedes** "nothing is learned from a note (§5.10 stands)" in "Backstage names the other pages a change reached", and the "Waits on Sai" line of the Jev test. Amends `contracts.md`: §5.10 and its register.
- **Nothing built.**

### The other-pages check, tried on a real project
**Agent call** (finding, nothing changed). Sai, 2026-12-22: "warsaw has a real project." Run on a throwaway clone of it (`node .context/warsaw/try.mjs`); the original was only read.
- An edit that changed nothing on screen flagged nothing. A change to the shared table's headings flagged three pages, with real pictures; the two called the same were checked and do not use those headings.
- 32 pages use the table and only 5 were looked at, taken in file order.
- A request typed in the chat, with no note and the canvas elsewhere, was pictured on the first page using the file, not the page the words named.
- The first edit of each request waited 8 s and 6 s. Only the first 1440 by 900 of a page is compared.

### Backstage is for people who design and build
**Decided.** Sai, 2026-12-22: "people who design and build. period." Settles O-19, and the "to whom" in O-27. Not settled by this: what O-19 noted others would need (an installer, signing, an update channel), and the name.

### The bar above the canvas has one height (REQ-13)
**Decided** (the ask). Sai, 2026-12-22: "Alignment and sizes of these buttons need to be better, please fix." 28px for every group and for "Where it changed", 24px inside, same corners. Not released (§6.1).

### Backstage names the other pages a change reached
**Decided** (the direction). Sai, 2026-12-22: "Sure let's implement this", to step 1 of the order above ("See it"). Built, not released: shown first (§6.1).
- **What it does.** Before the first edit of a file that other pages use (a shared component, a layout, a global stylesheet), those pages are pictured; when the request ends they are pictured again. The panel says which look different, with a button each that puts their before and after on the canvas, how many look the same, and which were not looked at. The headline counts them as changed screens.
- **Agent call: at most five other pages, 15 seconds before an edit.** The edit waits for the pictures; that is the only way to have a "before".
- **Agent call: looking only.** Nothing is undone, blocked or sent to the agent, and nothing is learned from a note (§5.10 stands).
- **Agent call: the words.** "N other pages changed too. Check that is what you meant." / "N other pages use what changed, and they look the same." / "Not looked at: …". Counted on Usage as "Another page a change reached, opened".
- **Limits.** Edits by shell commands are compared only where Backstage already had a picture of the page. A page that needs an id, sign-in-only states and anything behind a click are not seen. A page that shows the time or live data can read as changed.
- **Proof.** `node test/spread.mjs` (18 checks, a made-up app where a shared table loses its pager on two of four pages).
- **Reversible:** `plugin/lib/spread.mjs`, `screen/src/Spread.tsx`, the `lookBefore`/`lookAfter` lines in `daemon.mjs`, `reachOf` in `route.mjs`.

### "?" folds into "…" (REQ-14)
**Decided** (the ask). Sai, 2026-12-22: "Looks better but the three dot menu + the ? can be folded into one three dot menu? Unless there's a better pattern on /mobbin ?"
- **Built.** "Keyboard shortcuts" is a row in "…", showing its key. No better pattern found (Mobbin: Loom keeps Help under "…").
- **Supersedes** the "?" button in REQ-11 and REQ-12, and the rule that hid it at a phone's width.
- **Touches:** §1.5, §1.7. Not released (§6.1).

### The header's buttons have three levels (REQ-12)
**Decided** (the ask). Sai, 2026-12-22, a note on the header: "Buttons set not having any hierachy, can we please look into this?"
- **Agent calls:** order "?", "…", Agents, Ship (quietest to loudest); "?" and "…" are a dimmed pair; Agents is the tinted secondary button; Ship stays the one filled button.
- **Supersedes** the header order and "Agents quiet" in "\"Where it changed\" folds into…" (REQ-11).
- **Touches:** §1.4, §1.5. Not released (§6.1).

### The aim of learning from your work is fewer regressions, and better handling of them
**Decided** (the aim). Sai, 2026-12-22: "Btw, the whole point of this exercise is to reduce and handle regressions better." It frames the skills-blob and learning-loop talk above.
- **Found.** A change is photographed on one page (`captureChange`, `plugin/lib/daemon.mjs`), even when its file is used on many: in one real project the shared table is used on 32. Backstage's record of 227 requests shows 1 clear break (a shared-table change that removed pagination) and 2 fixes that did not hold, counting only what Sai noticed and wrote.
- **Agent call: proposed order, not agreed, nothing built.** (1) Picture the other pages a shared change touches, before and after, and say which changed. (2) Keep a check for each break you had fixed and re-run it. (3) Lesson lines, with Jev matching "told before". (1) learns from no note, so §5.10 does not stand in its way; (2) and (3) need it changed.

### A first test of Jev for learning from your corrections: good at "you have told it this before", not needed to spot a correction
**Agent call** (a finding; nothing is built). Sai, 2026-12-22: "pattern log would need to learn for this to work. I think jev would be great, let's see if we can optimise?", then in a dialog "Send as they are" for the test's questions (links, attachments, file and project names removed). Scratch in `.context/learn/`.
- **Data.** 25 requests Backstage had marked as corrected, 30 it had not. Labels are an agent's, not checked by Sai: of the 25, 21 clear corrections, 2 not, 2 unsure. 14 read as lasting lessons (9 lines cover them), 9 as one-offs. 4 lessons came up more than once (5 repeats of 23).
- **Same lesson as before:** 87% on held-out halves (plain word matching 48%). The strongest use. The lesson lines were written from these same corrections, so new wording will score lower.
- **Lesson or one-off:** 61% as first asked (it said lesson to everything); 83% held out with a threshold of 0.65, which is narrow. Do not let it decide alone.
- **Was this a correction:** 75% held out against 73% for plain word rules. Keep the summary Backstage already makes; do not add Jev here.
- **Not measured:** which lessons to hand an agent before it edits.
- **Waits on Sai:** contracts.md §5.10 says Backstage must not learn from a note. A loop needs it changed.

### In a narrow window the canvas switch stays whole and in view (with REQ-11)
**Agent call.** Measured after folding "Where it changed" in: an old rule hid "Before and after" under a 640px frame (a way in that no longer exists elsewhere), and the two controls were cut off in frames around 300px, as in an 1100px window.
- "Before and after" shows at every width.
- Frame 560px and below: "Where it changed" is an icon with its name on hover; the address and the line beside the switch are hidden.
- Window 420px and below: "?" is hidden (the `?` key still works), so the header can stay one row and the walk-through card fits the canvas.
- **Touches:** `screen/src/screen.css`, `screen/src/Canvas.tsx`, `screen/DESIGN.md`. Not released (§6.1).

### Ship has a Guided and a Compact view (REQ-10)
**Decided** (the ask). Sai, 2026-12-22: "The ship popover needs the most work. Think someone who knows nothing about github, we need to guide the user what's what. what the implications are. Also, advanced users and basic users might need different views." Named: a designer unsure what GitHub does; a developer or lead who knows how they want it set up.
- **Built.** A Guided/Compact control by the title, remembered in this browser. Guided: three steps with plain words and what each press does; "Send for review", "Add to the project", and a sentence before the merge saying what it means. Compact: as before.
- **Agent calls:** Guided is the default; the words; Compact keeps "Details" open once opened; the settings (version, branch, files) are the same in both.
- **Fixed on the way.** Ship's "Show all changes" button and the header's "…" shared the id `moreBtn`; Ship's is now `shipMoreBtn`. That was why `test/ship.mjs` had been failing.
- **References:** Mobbin (Retool, Snowflake, AirOps publish dialogs).
- **Touches:** §1.4 (Steps, and the kit's Segmented), §1.5, §2.1. Not released (§6.1).

### "Where it changed" folds into "Before and after"; the header ends in Ship (REQ-11)
**Decided** (the asks). Sai, 2026-12-22: "We need to make Live and Before and after look much more cleaner. I feel like the where it changed and before and after is just a double up, no? I think we should fold where it changed under the before and after button?" and, of Ship, Agents and "…": "can we find better patterns on /mobbin? also the "?" for keyboard shortcuts, where would that sit?"
- **Supersedes "keep both buttons, rename one"** (2026-12-21, in "The page broke…"). The three things a merged view would have lost are kept: your own view at that moment, the chips for other changed screens, and pressing the old page are all under the "Where it changed" toggle inside Before and after.
- **Keys. Agent call:** 2 is now Before and after and 3 is Where it changed (they were the other way round), so the numbers follow the nesting.
- **Header. Agent call** on the pattern: Agents, "?", "…", then Ship, filled when there is something to ship (Mobbin: Loop, Retool, Snowflake). The menu's version row is a quiet last line.
- **Fixed on the way:** step notes had picked up the activity log's quote bar (`.note`).
- **Touches:** §1.5, §1.7. Not released (§6.1).

### The Dev tools button hides Agentation again: version 3 wraps itself in a new element
**Decided** (the fix asked for). Sai, 2026-12-22, on a picture of the accra app: "when I click the hide framework's dev tools, the bottom right button isn't getting hidden". Fixed, **not released**.
- **Cause:** the list held `[data-agentation-portal]` and `agentation-toolbar`; Agentation 3.0.2, as installed in accra, renders neither. It wraps everything in `[data-agentation-root]`. So the button stayed in the preview and in every before-and-after picture.
- **Agent call: `[data-agentation-root]` and `[data-agentation-toolbar]` added** to `plugin/lib/devtools.mjs`, both Agentation's own names (not the looser `data-feedback-toolbar`, which an app could use for its own bar). The old two stay.
- **Checked:** `test/devtools.mjs` now carries a version 3 stand-in and fails without the fix; on the running accra app the toolbar went from 206 visible elements to none.
- **Found on the way, not fixed (backlog 21):** an app with no hot reload and something that changes all the time in the page is photographed before the edit arrives.

### Help text, dialogs and the note box, on two notes from the canvas (REQ-8, REQ-9)
**Decided** (the asks). Sai, 2026-12-22, two Backstage notes: on the hint "Click what you mean in your app. Esc to cancel." broken over two lines, "Now help text - we need to do a fix across backstage."; on the patterns dialog and the note box, "Modals in general need to be prettified. Please look at the design system to find patterns." and "chatbox needs improvement."
- **Help text. Agent call** on what "across" covers: the hints shown while a tool is on. Spotlight's and Snap's are one pill at the top of the canvas with "Esc" as a keycap; Measure's guide keys are keycaps; the text in "Your app" and "Your design system" is regular weight. "to cancel" is now "cancels".
- **Dialogs.** One top (`DialogHead.tsx`), lists as outlined rows, and the list of keys in two columns with each key at its row's end. **Agent call:** the drop-down panels keep their layout; they already matched each other.
- **Note box. Agent call** on what "improvement" means: the send button covered "Record" when it read "Add to queue". The tools now turn to icons when they would not fit. An attached picture is shown whole in its small frame, not cropped.
- **Design system.** https://studio.hoplite.sh/ opened only as a title, so the patterns are the project's own system and kit.
- **Touches:** contracts §1.2 and §1.3 (no new colour; spacing and type from tokens), §1.4, §1.5, §1.10. Not released (§6.1).

## 2026-12-21

### Released as 0.0.68-m0.64: everything that was waiting in the folder, in one release, without the test suites
**Decided** (the release, what it covers, and skipping the tests). Sai, 2026-12-21: "let's release the update."; asked what that should cover, in a dialog: "Everything waiting (Recommended)"; then, while the suites were running: "Can we skip the test this time?" Resolves the "Not released" notes on the entries named below (their text is not edited, §6.2).
- **In it,** each under its own entry below: Agent idle is grey, the canvas card stays at the top and the panel's header is one row; keycaps and Geist Mono; the five notes in one request (read card, "Full timeline", the fuller "…" menu, the looking-for-opportunities list, the sweeping loader); a finished request leaves the note box and "Agent busy" or "Agent idle" is said under it; your framework's dev tools are left out of pictures, with a button to hide them; the traced spots; the walk-through's rounded lit windows; "The page broke" says what happened, and "Changed regions" is "Where it changed"; the Queue count; the Now list N0 to N5; the Backstage browser app (`plugin/browser/`) and its sign-in entries; `roadmap.md`; §5.8 to §5.10, K-5 and K-6 in `contracts.md`; `backlog.md`, `RELEASE.md` and `INSTALL-AND-TEST.md` as the other chats left them.
- **One thing put back (Agent call).** In the folder, "Before and after" had gone from the canvas switch on an earlier request, and a second press on the two pictures opened the walk-through only at the end of a request. Both were in 0.0.67 and are named in "Released as 0.0.67-m0.63" below; the entry "Keys are keycaps…" had found the first and left it. The two lines in `screen/src/Canvas.tsx` (the `#modeBoth` condition and the switch's empty press) are again what 0.0.67 released. Reversible: those two lines.
- **Tests: skipped, at Sai's word.** The run on a copy of the whole folder was stopped after the first suite: `test/walk.mjs` had passed 64 checks and failed one, the check that found the missing button above. It was not run again after the two lines went back, and the other seventeen suites of `RELEASE.md` were not run on this build. What did run: `npx tsc --noEmit` in `screen/` (clean) and `npm run build`.
- **Left out,** as before: `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
- **Not checked:** every suite but the first; whether each piece was shown to Sai in the chat that built it (§6.1: he chose "Everything waiting" from a list of them); nothing in `contracts.md` is struck, K-5 included, since no test was run to prove a cure.

### Agent idle is grey, a short canvas card stays at the top, and the panel's header is one row at every width
**Decided** (the asks). Sai, 2026-12-21: REQ-57 "Agent idle should be grey." REQ-58 "resizing is causing layout issues" (a recording: a wide panel leaves the canvas card floating with a gap above and below). REQ-59 "To avoid the dancing of layouts, we should have min width on the right panel and not let activity/summary be pushed under the req. dropdown."
- **Idle is grey.** The footer dot is lit only while the agent is busy; idle and stopped share the quiet grey (`screen/src/Queue.tsx`).
- **Supersedes in part "…the panel takes the whole height and the card sits in the middle of its column" (REQ-28, 2026-12-19, item 4).** **Agent call:** the card now stays at the top of its column, on the line the panel starts on, and the panel still takes the full height; the 80 px rule (`ROOMY`) is unchanged. Centred, it floated with a gap above that matched nothing. Reverse: `align-content: start` back to `center` on `.stage[data-roomy] .view` in `screen/src/screen.css`.
- **The panel has a least width of 320 px** (was 300; `PANEL_MIN` in `App.tsx`, `min-width` on `.record`), and its header never wraps: the request list takes what the tabs leave and is cut with an ellipsis, the tabs stay at the right. Before, under about 340 px the tabs dropped to a second row, so the header changed shape while you dragged. **Agent call: 320** (the first snap stop). Touches: contracts §1.5. Not released (§6.1).

### Keys are keycaps with icons, code and keys are in Geist Mono, and two things that looked off are fixed
**Decided** (the asks). Sai, 2026-12-21: REQ-52 "Icons please - update all across" (the keys "Shift M" and "Shift U") and "This needs to be fixed" (the version pill sitting on its label); REQ-54 "Mono fonts - please use geist mono"; REQ-55 "UI Bug - needs fixing" (the same menu); REQ-56 "there's a line with the green dot - looks awful" (the Agents list).
- **Keycaps (`screen/src/Keycaps.tsx`).** Wherever a shortcut is written (the "…" menu, the list of keys under "?") each key is a keycap: Shift is the up-arrow icon, Command is the ⌘ icon, ← and → are arrows, and a letter is the letter. A screen reader hears the words ("Shift plus M"). **Agent call:** the tooltips that end "(Shift M)" stay as words, because a tooltip is plain text.
- **Geist Mono for anything set as code.** `code, kbd, samp, pre` and the version pill use the theme's `--font-data` (Geist Mono, already loaded for the design page). The screen had no mono face before, so the browser's own was showing.
- **The "…" menu's last row no longer spills.** The version pill ("v0.0.59-m0.55") was wider than the kit's fixed 15-letter menu and ran over its label and the edge. The menu is now as wide as its widest row (never narrower than before), and the label is "Backstage" with a tick when up to date.
- **Cause of the green-dot line in Agents:** the timeline's faint ticks used the class `mark`, and the same class was the status dot's cell in the Agents list, so every dot there got the tick's position, 2 px width and grey. The ticks are now `track-mark`.
- **Agent call, not done:** `test/walk.mjs` fails one check ("an earlier request shows its steps, and Before and after is offered straight away": the walk bar is there, the Before and after switch is not). It passes on the committed 0.0.66 and fails in this folder, where several chats have unfinished edits in `Canvas.tsx`, `App.tsx`, `Queue.tsx` and `Comment.tsx`, so I could not tell whose change it is. Left as it is.
- **Touches:** contracts §1.2, §1.3, §1.4, §1.5. Not released (§6.1).

### Released as 0.0.67-m0.63: the strip under the canvas is the request in steps, and the walk-through opens as often as you ask
**Decided** (the release, and where the names sit). Sai, 2026-12-21, after the pictures and a rehearsal on a copy of his accra chat, in a dialog: "Release it (Recommended)"; then, shown the one thing changed since (the names in line with their pieces, not underneath), again "Release it (Recommended)" over "Names underneath". Resolves the "Built, not released" note on the entry "The strip under the canvas is the request in steps, and the walk-through opens as often as you ask" below (its text is not edited, §6.2).
- **Supersedes two lines of that entry:** the names are not "underneath" or "centred under its own piece". Each name sits in front of its piece on one line ("You asked ━ 1 ━━━ 2 ━━━ Before and after ━"), and the strip is exactly as tall as the timeline it stands in for (22 px, as in 0.0.66). Names underneath made the strip about 12 px taller, and the tests caught what that did: the panel changed width when work began (`test/keys.mjs`), the card no longer fitted the canvas at 320 wide (`test/walk.mjs`), and the canvas stopped gaining room when the panel was dragged narrower (`test/resize-working.mjs`). Reversible: the `.walk-bar` rules in `screen/src/screen.css`.
- **In it:** the strip and "Every moment" (`screen/src/Player.tsx`, `App.tsx`, `screen.css`), the walk-through from anywhere in a finished request (`Canvas.tsx`, `App.tsx`), the lines under Done kept when looking back (`ActivityLog.tsx`), the pattern in `screen/DESIGN.md`, and `test/walk.mjs`, `test/timeline.mjs`, `test/hash-pages.mjs`, `test/keys.mjs`.
- **Tests, in a clean copy of 0.0.66 with only this work added:** all fifteen suites of `RELEASE.md` passed on the final build, 830 checks, none failed (walk 67, was 49; timeline 126, snap 151, steer 134, keys 69, ui-sdk 58, jev 44, usage 38, any-project 33, models 27, sees 23, hash-pages 21, fab 19, design-find 13, resize-working 7). On earlier runs of the day, while other chats were running their own tests on this Mac, two checks failed once each and passed on the final run with nothing changed that touches them: "six chats starting at once leave one viewer" (any-project) and "at now the canvas is the running app" (timeline).
- **Left out:** work other chats have waiting in the same folder (the one "Changed" button in place of "Changed regions" and "Before and after", the five notes, the Queue count, the Now list N0 to N5, `roadmap.md`, §5.8 to §5.10 in `contracts.md`, `plugin/browser/`, and their entries here), and, as before, `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`. The released switch still has two buttons; in the folder this work is already fitted to the one "Changed" button, for whoever releases that.
- **Not checked:** the strip while an agent is working on real work, and with more than a dozen changes on real work; the light theme on real work.

### Five notes in one request: a read card, a clearer timeline label, a fuller "…" menu, a looking-for-opportunities list, and a loader that sweeps
**Decided** (the asks). Sai, 2026-12-21, REQ-47 (five combined notes).
- **"Claude read DESIGN.md" opens a card.** Any file chip in the log (a rule file, or any file Claude opened) is now a button; its card names the file, gives its path in the project, says what kind of thing it is (your design system, contracts or decision log, in the words already used for them, or "A file in your project that Claude opened"), when it was read, and a **Show this moment** button. **Agent call:** the card does not show the file's contents, because the feed keeps only where Claude looked, not what the file said; showing contents would mean the daemon keeping them. Reverse: `Popover` block in `screen/src/ActivityLog.tsx`.
- **"Every moment" is now "Full timeline".** "Every moment what?" Agent call on the new word (it is the name Backstage already uses for the track); the tooltip says what it shows. Reverse: the label in `screen/src/Player.tsx`; `test/walk.mjs` and `screen/DESIGN.md` follow.
- **The "…" menu** has icons on Models and Usage, a divider, and a last row for which Backstage this is: **Backstage is up to date** with the version in a pill, or, when a newer one is running than the page was served by, **Update Backstage** with the new version in a green pill (one press loads it). The version is the one the page was stamped with (`meta backstage-version`) against `/health`, shared with the update notice through `useVersions` in `screen/src/Update.tsx`. **Agent call:** the pill reads "v" plus the whole version (for example v0.0.66-m0.62); the notice that appears when an update lands is unchanged.
- **Loading bars sweep, not pulse.** The `.bone` placeholder is a light that passes across it (1.6 s, linear) in place of fading in and out; with motion turned down it holds still as before. Only the loading bars, not the "working" dot.
- **Looking for ways to improve the before-and-after walk-through: nothing built, listed as O-24** (the note asked to find opportunities, not which to build; §6.3).
- **Touches:** contracts §1.2 and §1.3 (no new colours or sizes outside tokens; I dropped a monospace font because the theme has none), §1.4, §1.5, §6.3. Not released (§6.1).

### A finished request leaves the note box, and "Agent busy" or "Agent idle" is always said under it
**Decided** (two notes). Sai, 2026-12-21, REQ-45 on the line "REQ-7 … The screen changed. Have a look": "IF request already finished, why show here? adds ui bloat." REQ-46 on the footer: "Agent busy and agent idle - we need this at all time."
- **What changed (`screen/src/Comment.tsx`, `screen/src/Queue.tsx`).** The line above the box (your last note and where it got to) now shows only while that note is still on its way (held, queued, or handed to the agent); once the request has ended (answered, stopped, or the screen changed) it goes, because the log and the timeline already say how it ended. The footer under the box now always shows whether the agent is busy or idle; the request line above the box still appears only while work is in progress or waiting.
- **Agent call: "Finished" is now worded "Agent idle"** (the words Sai used); "Agent quiet" and "Stopped" stay as they were. Reverse: the word in `Queue.tsx`'s `stand === 'stopped' ? 'Stopped' : …`.
- **Agent call: the line above the box shows only the last note, as before, and hides when that one has ended** (an older note does not come back in its place).
- **Touches:** contracts §1.5, §1.4. Not released (§6.1).

### Your framework's dev tools are left out of every picture, and the preview has a button to hide them
**Decided** (the ask). Sai, 2026-12-21: "the next js dev fab and the agentation fab are captured as changes in the before and after which is weird, so we should ignore that. also, would be nice to toggle those on and off in our browser preview perhaps?"
- **Agent call: the pictures never show them, always.** The camera (`shot()` in `plugin/lib/daemon.mjs`) sets `display:none` on every match of the list in `plugin/lib/devtools.mjs` while it takes a picture and puts it back after, so a badge that ticks, pulses or moves cannot count as a change; the element layers saved beside each picture (`layers.mjs`) skip them too. Not a setting: nobody wants a dev badge in a before-and-after.
- **Agent call: the list is two tools, Next.js (`nextjs-portal`) and Agentation (`[data-agentation-portal]`, `agentation-toolbar`).** Only what was read from their own source; add another by adding a line to `devtools.mjs` (one list, used by the camera and by the page script).
- **Agent call: Next.js's error screen is never hidden.** The same element that draws the badge draws the error; a portal showing an error (`ERROR_MARKS`) stays in view, in the pictures and in the preview, so a broken page is never hidden from you.
- **Agent call: the preview shows them by default; one press hides them.** A **Dev tools** button in the canvas bar beside Measure, X-ray and Tokens (one press, no menu, no new key), pressed = hidden. The choice is kept in this browser (`localStorage` `backstage.hideDevTools`) and told to each page as it loads, so it survives a reload and an edit. It only touches the page in the preview, never your project.
- **Why:** the daemon's picture comparison saw the badges as changed cells (a ticking badge counts every time). I could not reproduce a visible Next badge on the local Next 16.5 dev servers, so this is built on the tools' documented DOM, not on a reproduction; `test/devtools.mjs` checks it with stand-in badges (and fails with an empty list).
- **Reversible:** empty `DEV_TOOLS` in `plugin/lib/devtools.mjs` to put them back in pictures; remove the `Toggle id="devtools"` line in `screen/src/Canvas.tsx` to drop the button.
- **Touches:** contracts §4.1 (a list of tools, not tuned to one app), §1.4 (kit `Toggle`), §1.5, §5.4. Not released (§6.1).

### Traced spots: seven things that would have looked off, fixed before Sai sees it; training it is parked as L8
**Decided** (Sai, 2026-12-21: "How do we train the traced spots bit? ... Would be good to have that in 'Later'. Then predict and solve any inconsistencies or draw attention to things that may be looking a bit off"). Built and tested (`test/trace.mjs`), **not released**. Supersedes the open call in the entry below on windows that start mid-word.
- **Training is in `roadmap.md` as L8**, in three stages: collect Sai's right / too big / not a change / missed on each window, tune the numbers against those answers, and only then think of a model. The recommendation is to do the first stage first; nothing of it is built.
- **Agent call: more than 16 spots are joined (closest first), never dropped.** At 8 the small ones were cut and sat under the dim; with 8 joined, twelve squares became tall bars lighting the gaps between them, so the cap is 16. A crowded page still joins some neighbours (the first column of the 20-square test).
- **Agent call: windows snap to the words or control under them** (`snapSpots`, `plugin/lib/daemon.mjs`), only bigger, at most 8 times the spot and a quarter of the page. "Made by hand, in the shed, with care" is lit whole.
- **Agent call: `lightOf` in `screen/src/story.ts` is the one rule for where a change is lit.** 6 px of room, never smaller than 32, windows that touch are made one, biggest first. The walk-through, the card and cursor (they now point at the biggest window, not the empty middle of a box round all of them) and "Where it changed" (which now boxes each spot, so its count of regions is the real count) all use it.
- **Agent call: when the windows cover half the page or more, nothing is dimmed**, only outlined; a dim with nothing left to dim says nothing.
- **Seen, not fixed:** the card is placed beside the biggest window only, so on a change in many places it can sit over another window (see `many.png` from `test/trace.mjs --shots`). Noise on pages that animate (a spinner, a clock, a carousel) will still make spots; that is the picture comparison's, not the windows'.

### The walk-through lights the places that really changed, in rounded windows with a soft glow
**Decided** (the direction). Sai, 2026-12-21, on a picture of the walk-through: "THIS IS BRILLIANT! I know we have only changes made to a particular layer - what if we could highlight the changes in a prettier way?" From three pictured options he chose "Trace the real changes". Built and tested (`test/trace.mjs`, `test/walk.mjs`), **not released**, and not yet shown to Sai.
- **What it does.** The daemon's picture comparison (`regionDiff`) now also returns `spots`: the changed cells within 16 px of each other make one spot, up to 8, each with its own box. The walk-through draws the page dimmed with a window cut at each spot, edged by a rounded accent outline with a faint tint and glow (`Trace` in `screen/src/Walk.tsx`, `.lights` in `screen.css`). One edit that changes the heading and the footer lights two windows, and the page between them stays dim. Before, one box was drawn round both.
- **Agent call: older changes keep their one box.** Rows kept before this have no `spots`, so they light their one box, now with the same rounded outline.
- **Agent call: a window is exactly the pixels that changed, plus 6 px.** So it can start mid-word where only the new text differs ("Add a plant": the window begins inside "Add"). Open to snapping each window to the element it belongs to.
- **Not changed:** the cursor and the card still point at the one box round all the spots.
- **Seen, not mine:** `test/walk.mjs`'s last check ("an earlier request shows its steps, and Before and after is offered straight away") fails in the shared folder; it does not touch the lights.

### "The page broke" now says what happened: an error was left on the page, with the error's own words
**Decided** (the wording). Sai, 2026-12-21: "'The page broke' - that's unhelpful. Page broke meaning layout changed?" It never meant layout: it meant a framework error screen (Vite's or Next.js's) was still up after the agent's edit. Built and tested (`test/error-line.mjs`), **not released**.
- **What it says now.** "left an error on the page", then the error's first line in the card, for example `Failed to resolve import "./Missing" from "src/App.tsx"`. The Player, Status, walk-through and activity chip use the same plain words (`errorLine` in `screen/src/copy.ts`).
- **Agent call: the daemon reads the error's message and file, not the whole shadow root.** Rows kept before this hold the overlay's stylesheet as text; `errorLine` returns nothing for those, so they show "error on screen" and no junk. Reversible: `overlay()` in `plugin/lib/daemon.mjs`.
- **Decided: keep both buttons, rename one.** Sai chose "Keep both, rename" once the three losses were stated. "Changed regions" is now **"Where it changed"** (a picture of the step with a box round what changed, in your own view); "Before and after" keeps its name. The system's own wording for the tour stays "walk-through". Built; **not released**.
- **Superseded: merging "Changed regions" and "Before and after" into one button.** Sai picked "One button, Changed" from a dialog that named only click-to-comment as the loss. It is more: the pictures cannot show **your own view** at that moment (scroll and form state), the **Screens that changed** chips, or hover and pick on the old page. The merge was taken back out of the shared folder (the script is kept at `.context/changed-merge.py`); both buttons stay until Sai decides again.

### The strip under the canvas is the request in steps, and the walk-through opens as often as you ask
**Decided** (the direction). Sai, 2026-12-21, on 0.0.66: "the walkthrough only shows up once - we need to be able to see that on demand. Potentially thinking if we could also hide the timeline? Idk - let's think through the ux." Then, in a dialog with three pictures of the strip (steps in place of the timeline; keep the timeline and label the button; no timeline): "Steps, not a timeline (Recommended)". Built, not released: shown first (§6.1).
- **What was wrong in 0.0.66** (found by pressing through the installed one on REQ-37). Two of the three ways in vanished as soon as you moved: "Before and after" opened the walk-through only with the timeline at the very end of a finished request, did nothing when pressed again at an earlier moment, and was not in the switch at all on a request just picked from the list (which opens at its first moment); the lines under Done went when you looked back one moment. Only Play always worked, and it is a triangle with no words.
- **What it is now.** For a finished request that changed the screen, the strip shows a piece for what you asked, one for each change, and one for the before and after, each named underneath. Pressing a piece opens the walk-through there; Play and "Before and after" open it at what you asked. "Every moment", at the end of the strip's controls, puts the timeline of every moment back, and the choice is kept. Work still going on, and a request that changed nothing on screen, keep the timeline as it was.
- **Agent call: the walk-through opens from anywhere in a finished request.** "Before and after" in the switch, pressed again on the two pictures, opens it wherever you are; the lines under Done stay when you look back, and are not shown while it is open. With "Every moment" on, a first press at an earlier moment still shows that moment's own before and after, so "Scrubbing timeline should show before and after" (Sai, 2026-12-14) stands there as it was. This supersedes "only a whole request's before and after is guided" in the entry "The before and after opens as a walk-through with a cursor…" below (its text is not edited, §6.2). Reversible: `guide` in `screen/src/App.tsx` and `Canvas.tsx`.
- **Agent call: at rest no piece of the strip is lit.** The pieces are ways in; they say where you are only while you walk through. Reversible: the `seg` class names in `screen/src/Player.tsx`.
- **Agent call: the arrows beside Play open the walk-through at the change before or after where you are**, in place of moving along the timeline, when the strip shows steps. Reversible: `#prevChange` and `#nextChange` in `Player.tsx`.
- **Agent call: names and their limits.** "You asked" (or "You commented"), the changes by number, each centred under its own piece, "Before and after". Past 12 changes the numbers are dropped (`MOST_NAMED`); on a strip narrower than 420 px all the names are. "Every moment" is the system's `Toggle`, as Measure and X-ray are (§1.4). Reversible: `Player.tsx` and the `.walk-bar` rules in `screen/src/screen.css`.
- **Not changed:** an earlier request still opens at its first moment ("an earlier request starts at what you asked", `test/timeline.mjs`); the walk-through's card, cursor and motion.
- **Seen and left alone:** on an earlier request, pressing Live shows its before and after, since only the newest request has a live page. It was so before this.
- **Another chat is folding "Changed regions" and "Before and after" into one "Changed" button** in the same folder (Sai, 2026-12-21, there: "I think we can combine changed regions and before and after"). In the folder this work is fitted to that button; the copy to be released keeps the two buttons of 0.0.66, so whichever is released second is laid over the other.
- **Hoplite** opened as a title only again ("Hoplite Studio"), so this uses `GUI.md`, the theme's tokens and the system's `Toggle`.
- **Proof.** `test/walk.mjs`, 66 checks (was 49): the strip at rest and its names, a piece opening the walk-through at its change, "Before and after" opening it a second and a third time, the last piece, the arrows, "Every moment" on and off and kept, the log's line from an earlier moment, a request with nothing to show, and an earlier request picked from the list. `test/timeline.mjs` and `test/hash-pages.mjs` ask for "Every moment", since the timeline is what they test.

### Released as 0.0.66-m0.62: the before and after is a walk-through with a cursor, offered once, and Done says what next
**Decided** (the release, and two of the calls in its entry). Sai, 2026-12-21, after the pictures and a rehearsal on a copy of his accra chat, in a dialog: "Release it (Recommended)"; on which "Before and after" stays, "Keep the switch (Recommended)"; on the cost being reachable from two places, "Keep both (Recommended)". Resolves the "Built, not released" note on the entry "The before and after opens as a walk-through with a cursor, is offered once, and Done in the log says what next" below (its text is not edited, §6.2), and makes two of its Agent calls Sai's: the switch is the one way in, and the figure under the canvas stays beside "Track usage".
- **In it:** the walk-through's card, cursor and motion (`screen/src/Walk.tsx`, `Canvas.tsx`, `App.tsx`, `Player.tsx`, `screen.css`), the two lines under Done (`ActivityLog.tsx`, `Record.tsx`, `Cost.tsx`), the pattern in `screen/DESIGN.md`, and `test/walk.mjs` and `test/timeline.mjs`.
- **Built on 0.0.65**, which another chat released while this was being shown. Its changes to `App.tsx` and `screen.css` went in under mine without a clash, and the suites were run again on the two together.
- **Tests, in a clean copy of 0.0.65 with only this work added:** all fifteen suites of `RELEASE.md` passed, 812 checks, none failed (walk 49, timeline 126, snap 151, steer 134, keys 69, ui-sdk 58, jev 44, usage 38, any-project 33, models 27, sees 23, hash-pages 21, fab 19, design-find 13, resize-working 7). On the run before 0.0.65 arrived, "six chats starting at once leave one viewer" in any-project failed once while two other test runs were going on this Mac, then passed alone and again here; this release does not touch the code it tests.
- **Left out:** work other chats have waiting in the same folder (the Queue count, the Now list N0 to N5 with `test/private.mjs`, `test/stand.mjs` and `test/pictures.mjs`, `roadmap.md`, §5.8 to §5.10 in `contracts.md`, `plugin/browser/`, and their entries here), and, as before, `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
- **Not checked:** how the motion feels on Sai's own screen; the walk-through while an agent is working on real work; the light theme on real work.

### The Queue button shows how many are waiting
**Decided.** Sai, 2026-12-21, marking the Queue button in a picture: "we'll need a queue count here, btw." The button now reads **Queue 2**, the number in a small round chip (`.count`: 18 px, `--neutral-5`, tabular figures). It shows only while something waits, as before, so the number is never 0. The list's title already said "Queue (n)". The accessible name still says "Queue, 2 waiting", and the hover hint still says what is next. `test/snap.mjs` reads the count; it passes. Built into `plugin/lib/screen/`. Not released.

### The before and after opens as a walk-through with a cursor, is offered once, and Done in the log says what next
**Decided** (the direction). Sai, 2026-12-21, on a picture of REQ-36 with arrows to "Before and after" in the canvas switch and "See before and after" under the canvas: "appears in two places - we need to ditch one."; "when we see a before and after - it should be a cursor guiding the user. Here's what changed - you asked, i did format with the ability to go to the next step. this walkthrough can be skipped."; "we'll need to do a nice animation for the walkthrough too". Then, on a picture of Done in the log: "here we should say, view a walk through of the changes, then track usage." Built, not released: shown first (§6.1).
- **What it is.** "Before and after" in the canvas switch opens a finished request's walk-through: "You asked" with your words, then each change headed "I did" with its count, a cursor resting on what changed, and Next; then the whole before and after with the line to drag. "Skip" is on the first card, beside the way in. Under Done in the log are two lines: "View a walk-through of the changes", then "Track usage". "See before and after" under the canvas is gone.
- **Agent call: the link under the canvas is the one that goes; the switch stays.** The switch is where the canvas's other views are, and the foot keeps to how the work went. Reversible: the `choose` function and the one `#seeBoth` line taken out of `screen/src/Canvas.tsx`.
- **Agent call: every way out of a finished request leaves you on its whole before and after** (Skip, Done, the cross, Escape, Play). That is what the walk-through was guiding you through, and Live is one press from there. A request still being worked on has no such pair, so leaving puts you back where you were. This supersedes, for finished requests only, "leaving puts you back where you started" in "Play on the timeline is a walk-through of the request, a press at a time" (its text is not edited, §6.2). Reversible: `leaveWalk` in `screen/src/App.tsx`.
- **Agent call: only a whole request's before and after is guided.** Looking back at one moment keeps its plain before and after, and moving along the timeline never starts the walk-through by itself, so "Scrubbing timeline should show before and after" (Sai, 2026-12-14) stands as it was. When the two pictures are already showing, a second press on "Before and after" starts it. Reversible: `guided` in `Canvas.tsx`.
- **Agent call: where the cursor shows.** Only where there is one place to point at: not on "You asked", not at the end, not for a change that fills the canvas, and not when the canvas is too small for the card to sit beside the change. On a small change its tip touches the edge and the rest hangs outside, so it never covers what changed. On REQ-36 itself all three changes fill the page, so that request has no cursor; REQ-37 has one on each change. Reversible: `tipOf` and `clear` in `screen/src/Walk.tsx`.
- **Agent call: the motion** (the table is in `screen/DESIGN.md`, "Its motion"). One thing travels, the cursor, by transform alone on the theme's longer timing. The light on what changed fades from one change to the next, so the dim never drops. The card no longer slides across the page: it arrives beside the change. No position or size is animated any more (the lit box and the card both were). A move made with the arrow keys lands at once, and with reduced motion nothing travels. **Missing from the theme, reported and not invented (§1.2):** an ease-in-out curve for something already on screen that moves; the cursor uses the theme's longer easing in its place. Reversible: the `.walk-cursor`, `.changed.lit` and `.walk-card` rules in `screen/src/screen.css`.
- **Agent call: wording.** "I did" over each change, answering "You asked". "Skip the walk-through" for the cross, Escape and Play, in place of "Leave the walk-through": one name for it, and Sai's word. The cross is not shown at the end, where Done is. Reversible: `Walk.tsx`, `Player.tsx`.
- **Agent call: "Track usage" opens what Backstage already has**: what this request cost and the day so far, the same panel as the figure under the canvas. It is not the usage tracking of O-23, which stays Open and is not built on (§6.3). The cost can now be reached from two places, the figure under the canvas and this line; the figure is left where it is until Sai says. Reversible: `doneNext` in `App.tsx`.
- **Patterns it follows** (Mobbin, 2026-12-21): a card pinned to the thing with a count and Next, ending in "End demo" or "Done" (Front, Jasper, Superhuman Docs); a way past it named in a word beside the way in ("Skip tour", Mailchimp; "I'll explore myself", Pitch; "Skip", Monarch); and a cursor shown on the real screen as the guide (Canva's guided tour, Pitch).
- **Hoplite** opened as a title only again ("Hoplite Studio", no content), so this uses `GUI.md` and the theme's own motion values.
- **Not checked:** how the motion feels on Sai's own screen; the walk-through while an agent is working on real work. The rehearsal ran on a copy of one real chat (accra, REQ-36 and REQ-37).
- **Proof.** `test/walk.mjs` (49 checks, was 33) and `test/timeline.mjs` cover the one way in, Skip, the cursor resting on the change, the arrow keys and reduced motion, the end, and the two lines under Done.

### The Now list of the roadmap is built, N0 to N5: private data, honest status, notes that say why, pictures that can be believed, a first run with a next step
**Decided** (that the Now list is built). Sai, 2026-12-21: "Let's do all the now features, please. N0 -> N5". Everything below is an **Agent call** unless it says otherwise. Built, **not released**: shown first (§6.1). It touches the daemon and the screen, so a release needs `RELEASE.md` and Sai's look at the pictures.
- **N0, a private data folder.** Backstage's folder is 0700 and what it writes in it 0600 (`PRIVATE_DIR`, `ensureHome`, `writeJSON`, `diag` and the other write sites); at start the daemon repairs what an earlier version left open (`lockdown` in `plugin/lib/common.mjs`), keeping the owner's bits so a stored script stays runnable, and notes only a count in the diary. **No process-wide `umask`**, because it would also reach your project's files and the dev server Backstage starts. Cures the first part of K-5; K-5 is struck down to the 30 days and the erase button (T3) when this is released. `test/private.mjs`: 14 checks, 3 of them fail with the repair switched off.
- **N1, tidy.** The walk-through was **already released** as 0.0.62 by another chat, so nothing was left to release. The stray `next dev` files are not ignored in git: the untracked root `package.json` is the one that holds `npm run qa` and `npm run design`, which the docs name, so ignoring it would hide a file that matters. `RELEASE.md` now says so. **Open:** whether the demo app (`package.json`, `app/`, `public/`, the configs) is committed; that is Sai's call.
- **N2, one word for where the agent stands.** `standOf` in `screen/src/story.ts`: the daemon's `idle` is the only word; the screen adds only how long it has been quiet. Past 20 minutes (the daemon's own "silent") a working chat says "Quiet for 21 min. It may still be working" and is never Done. A request answered in words alone ends as "Answered in words". Esc and Stop write a closing row marked `stopped`; the canvas says "Stopped before it finished" and the queue line "Stopped". A note the agent was handed becomes "answered" or "stopped" when the turn ends (`settleNotes` in `daemon.mjs`), and the closing picture can still make it "changed" within 15 s. Backlog 2, 4 and 6.
- **N3, a note never fails in silence.** `screen/src/failure.ts`: a refusal is said in plain words with what to do ("This screen is not paired…", "Backstage is not watching that chat any more…"), the note stays in the box, Send says Sending… and a second press is ignored. One sentence for Backstage being down ("Backstage is not running. Type /backstage in the chat to start it.") under the canvas, in the top bar, in the panels and in the note box. A held edit says when it is undone if nobody answers, and Keep it and Undo it say what happened, including "Too late" when it was already undone. Backlog 1, 3 and 13.
- **N4, pictures that can be believed.** The browser's own error page is flagged when photographed: never a change, never a "before", never the last picture of a screen; older pictures are caught by their `chrome-error:` address. **Backlog 19 had already been fixed in 0.0.64** (the lit button was the app's own toolbar, not Backstage's). **Backlog 18 was already true** (`carriedOn`, since 0.0.39): the entry was written from a read of the code, not from use, as the backlog says. I first built a second hook for it, found it duplicated `carriedOn`, and took it out; `test/pictures.mjs` keeps the behaviour. 
- **N5, a first run with a next step.** Looked at in a picture, not guessed from the code: the same thing had four names ("out of sync", "No app running", "Not connected to your app", "Backstage cannot see your app"), a raw `/backstage url …` line and no button. Now it is "Not connected" / "Connected" everywhere, and the empty canvas says "Your app is not connected" with a **Connect your app** button. "Nothing asked yet", the activity panel says what will fill it, the timeline says "Nothing to look back on yet", and Ship says after 10 seconds when it is taking too long. **Not found on a first run:** a bare "/" in the top bar (it is the project's name beside it), and a Comment box disabled without a reason (it says to pair). Backlog 7 and 10.
- **Agent call: the chip words changed** from "in sync" / "out of sync" to "Connected" / "Not connected". The tests (`snap`, `ship`, `start`) and `INSTALL-AND-TEST.md` follow. Reverse: `Connect.tsx`.
- **Agent call: 20 minutes of quiet, and "Answered in words".** Both are mine. Reverse: `QUIET_MS` and the `doing` line in `story.ts`.
- **Hoplite** opened as a title only again ("Hoplite Studio"); the screen changes use our tokens and the system's `Button`.
- **The activity log says it too.** A request that was stopped ends under "Stopped" with "You stopped it", not "Done" and "Claude finished"; the dot on the canvas foot and the queue line is grey, not green. Looked at in a picture (`test/stand.mjs` cannot reach it); no automated check yet.
- **Proof.** New: `test/private.mjs` (14), `test/stand.mjs` (31), `test/pictures.mjs` (11). `test/steer.mjs` gained 3 checks and one was widened ("delivered, or answered once the turn ended").
- **Tests, run on this tree on 2026-12-21.** Passed: stand, private, pictures, any-project, design-find, hash-pages, steer, jev, models, usage, fab, ui-sdk, keys (also on the final build), sees, start, and resize-working (it failed once under load on a missing pair file and passed alone).
- **Failed, and not from this work** (several chats share this folder, as `RELEASE.md` says): `snap` fails 1 check, the footer line "Agent busy · This waits its turn", which is another chat's unfinished change (`hintSlot` in `Comment.tsx` and the check beside it in `test/snap.mjs`); `timeline` fails on `#activity li` (a new "done-next" element in `ActivityLog.tsx`, also another chat's); `walk` fails "Space starts it" (`Walk.tsx` and `test/walk.mjs` are being rewritten by another chat). `ship` fails at `#reasons` and **fails the same way on a clean copy of the released 0.0.64**, so it was already failing; it is not in the release gate. **Open:** `ship` needs a look of its own.
- **Release.** Not released. The built screen in `plugin/lib/screen/` already contains the other chat's unfinished screen work, since the folder is shared; a release has to be built from a clean copy with only this work added, as 0.0.64 was. Known breach K-5 in `contracts.md` is struck down only then.

### Released as 0.0.65-m0.61: the busy hint joins the footer, and what you type survives the agent finishing
**Decided** (the release). Sai, 2026-12-21: "this state would need clean up - let's patch this and release", then, as a bug: "when the agent finishes its work, it clears my typed text in the chatbox." Asked in a dialog what to carry, Sai chose **only these two**, built and tested from a clean copy of 0.0.64. The other chat's Now list (N0 to N5) stays in the shared folder, unreleased, until Sai has seen it (§6.1). Their hunks in the same files are not in this commit.
- **The clean-up:** a note typed while the agent works showed two lines saying the same thing ("The agent is busy, so this waits its turn. Send it now instead", then, under a hairline, "Agent busy"). It is one line now, in the footer: **● Agent busy · This waits its turn. Send it now instead**. Every other hint (an error, "pair this screen", the chat has gone quiet) stays under the tools, where it was. `Queue` gives the box a slot in its footer (`hintRef`); the box fills it (`hintSlot`).
- **The bug, and my own:** the card (0.0.63) drew the box as the second thing in the card while the agent worked and as the only thing once it finished, so React rebuilt the box when the work ended and the typed words went with it. The box now has a `key`, so it is the same box either way. Reproduced first: `test/resize-working.mjs` types words, lets the agent finish with nothing waiting, and reads the box; it failed, then passed.
- **Tests, in the clean copy:** passed: resize-working, keys, snap, timeline, steer, any-project, design-find, hash-pages, jev, models, usage, fab, ui-sdk. `snap` failed once on the old wording of the busy hint, was changed to the new line and passes.
- **Left out:** the whole unreleased tree except these hunks (`AGENTS.md`, `app/`, `public/`, `package.json`, `plugin/browser/`, `roadmap.md`, and the Now-list changes).

### Released as 0.0.64-m0.60: the camera photographs the page at rest, and opens it the way your canvas has it
**Decided** (the release). Sai, 2026-12-21, after the pictures (among them his own report page at its full address) and the test results, in a dialog: "Release it (Recommended)". Resolves the "Built, not released" note on the entry "The camera photographs the page at rest, and opens it the way your canvas has it" below (its text is not edited, §6.2).
- **In it:** pictures at rest, the note's whole address, and the sign-in copied from a paired canvas (`plugin/lib/daemon.mjs`, `live.mjs`, `layers.mjs`, `steer.mjs`, `screen/src/useLiveApp.ts`), `test/sees.mjs` (new, and added to the suites in `RELEASE.md`), and backlog 19 struck.
- **Left out:** work other chats have waiting in the same folder (`roadmap.md`, the new clauses §5.8 to §5.10 in `contracts.md`, `plugin/browser/`, `plugin/lib/cli.mjs`, the skill's text, `test/browser.mjs`, and their entries here). It was built from a clean copy of 0.0.63 with only this work added. Also left out, as before: `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
- **Against §5.8 and K-5** (added today by another chat, not yet committed): the sign-in itself is never recorded, so §5.8 does not reach it. The pictures the camera takes can now show a signed-in page, and they are kept where every other picture is, so they fall under the same debt (no 30-day limit yet, nothing to erase them from the screen). **Agent call: this does not make K-5 worse.** Saved copies of pages from your own signed-in canvas were already kept there, and on this Mac the folders above Backstage's are open to their owner alone. Say if signed-in pictures should wait for the private folder (T1) instead.
- **Not checked:** the fix photographing a real app through a real request; that needs a new request after the update. Requests made before it keep their old pictures.
- **Tests, on the exact copy released:** all fifteen suites passed, 792 checks and none failed: any-project 33, design-find 13, hash-pages 21, snap 151, steer 134, timeline 123, jev 44, models 27, usage 38, fab 19, ui-sdk 58, keys 69, resize-working 6, walk 33, sees 23. The typecheck was clean and the screen was built from that copy.

### The person can track their usage of their own AI tools in Backstage
**Decided** (the direction); what it shows is O-23. Sai, 2026-12-21: "We'll also need to think of usage as well - allowing the ability for the user to track their usage on backstage." Follows "The browser gets sign-in for the person's own AI tools". Nothing built.
- **Found in the docs.** Anthropic's [Usage and Cost API](https://platform.claude.com/docs/en/build-with-claude/usage-cost-api) needs an Admin key (`sk-ant-admin01-…`), made only by an organisation admin, and is "unavailable for individual accounts". OpenAI's `/v1/organization/costs` and `/organization/usage/*` also need an admin key. So a person with their own login or ordinary key cannot be shown the provider's totals; Backstage can only count what it sees. I found no API for remaining plan limits.
- **Agent call: Backstage never asks for an admin key by default.** It is an optional extra for organisations (O-23 b). Reverse: say so.
- **Touches** the Usage page (`/usage`, feature counts only; this is a different thing and must stay separate: it never holds words, pages or keys), `plugin/lib/spend.mjs`, and the keys in "Claude sign-in is the person's own Claude Code…".

### Claude sign-in is the person's own Claude Code; OpenAI is an API key for now
**Decided** (both choices), in a dialog that named the docs' limits. Sai, 2026-12-21: Claude, "Their own Claude Code login (Recommended)"; OpenAI, "API key now, request a client later (Recommended)". Resolves O-22. Nothing built yet.
- **Claude.** The browser runs the person's own unmodified Claude Code and lets it complete its own login through Anthropic's flow. Backstage never sees a Claude.ai login or token. A Console API key (or Bedrock or Vertex credential) kept in the Mac's keychain is the other way in.
- **OpenAI.** The person pastes an API key (keychain). "Sign in with ChatGPT" for plan use waits until a client is requested from OpenAI; Backstage is a private client, so it must apply. When granted, it uses PKCE and a loopback callback on `127.0.0.1`.
- **Agent call: any other AI tool** signs in with an API key the person owns, kept in the keychain, until its own docs are read and say otherwise. Reverse: say which tool and how.
- **Agent call: keys are stored in the keychain, shown only as the last four characters, and sent only to that tool's own address.** They are never written to a project, `config.json` or a log.
- **Touches** §5 (a clause is proposed, not added) and O-21 (pairing the browser).

### The browser gets sign-in for the person's own AI tools: the one way it may differ from the release
**Decided** (the direction); the reading of the docs is an **Agent call**. Sai, 2026-12-21: "Only exception: The browser will have auth - byo AI tools - Sign in to Claude or Open AI or any other ai tool people want to use. Check docs for this, please." Qualifies "Backstage becomes a browser app…" (below): the browser looks exactly like the release except for this. Nothing built; the way to sign in is O-22.
- **Claude (Anthropic, code.claude.com legal-and-compliance, "Authentication and credential use").** "Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users. Moreover, developers may not collect, store, or intermediate Claude.ai credentials or session tokens — sign-in to a Claude account must complete through Anthropic's own flow." The Agent SDK page adds "Unless previously approved…"; the only route named is contact sales. Allowed: API key through Claude Console, Bedrock, Vertex or Foundry, each billed to the key's owner; and "an end user [signing] in to the unmodified Claude Code binary with their own Claude subscription".
- **OpenAI (developers.openai.com/siwc).** "Sign in with ChatGPT" lets a user sign in and, when eligible (Plus and Pro), "use their ChatGPT plan for AI requests", with no API key. Needs OAuth with PKCE, a registered client, and a loopback callback on `127.0.0.1` (not `localhost`); plan use needs the scope `chatgpt.tokens.use.direct`. Plan usage is "available to all open-source partners and selected private clients"; the website flow is a limited trial through an OpenAI representative. Backstage is `UNLICENSED`, so it is a private client: it would have to ask. Not read: the pages on models and errors, and a custom URI scheme is not mentioned.
- **Any other tool.** Not checked; an API key the person owns is the common way. Gemini and others should be read before promising them.
- **What this rules out, whatever the choice:** Backstage's own code must never see, keep or forward a Claude.ai login or token. Keys the person pastes go in the Mac's keychain, not in a project or `config.json`, and are never read from a project's `.env`. Proposed for `contracts.md`, not added (only Sai amends): a clause under Article 5 to that effect.

### Backstage becomes a browser app that opens the release's own screen and updates with the plugin
**Decided** (the direction); how it is done is an **Agent call**. Sai, 2026-12-21: "The browser needs to look exactly like the latest release. How do we make that happen? When i update, it needs to update the browser as well.", then in a dialog that named O-14: "Yes, build it that way (Recommended)". Resolves O-14. Supersedes the spike's own window (`spike/browser/shell.html`, which drew its own page and so could never match). Built, not released and not committed: shown first (§6.1). Touches O-19 (it is for Sai's own install, run in place, so no installer or update channel is built) and §5.3 (see O-21).
- **How it looks the same.** The app draws nothing of its own. Its one window loads the screen the daemon serves (`http://127.0.0.1:47820/`, or `/s/<chat>`), the files in `plugin/lib/screen/`. `test/browser.mjs` checks the script and styles it loads are those files byte for byte, and that its picture at the same size matches the viewer in an ordinary browser (under 2 percent of pixels differ; the time format follows the Mac's language settings, as a browser's would).
- **How it updates.** The app lives in `plugin/browser/`, so updating the plugin replaces it. Every 5 seconds it reads the plugin's version from disk; when that changes it starts again from the new files, which starts or replaces the daemon, and opens the new screen on the same chat. The test makes a "new release" in a copy of the plugin and watches that happen.
- **Agent call: how you open it.** `/backstage browser` (or `node plugin/browser/launch.mjs [chat]`). The first time it downloads Electron into Backstage's own folder (about 100 MB, once, shared by every project); that download path is not tested (the test uses the spike's copy). Reverse: delete `plugin/browser/` and the `browser` branch in `plugin/lib/cli.mjs`.
- **Agent call: links out.** A link or new tab in the app opens in your default browser; the window only ever shows the screen. The canvas still shows your app in a frame, as in the viewer; a native view for it (the spike's X-ray through the browser) is not built.
- **Not done:** pairing in the app (O-21), so it is view-only for now; no app icon, menu or signing; the spike's X-ray card is not carried over.

### The camera photographs the page at rest, and opens it the way your canvas has it
**Decided** (the direction: fix both faults). Sai, 2026-12-21, after the walk-through of REQ-26 in another project showed a sign-in wall with a button in the corner lit, in a dialog that named both faults: "Fix both (Recommended)". Built, not released: shown first (§6.1).
- **What was wrong, as measured.** The two stops in that walk-through were a throwaway check script and a decision-log file, not screen changes. What was lit was the app's own annotate toolbar, photographed part-way through sliding in: on that page, 1 reload in 5 gave a different picture, and none did once running animations were let finish. The page was photographed as a signed-out visitor because that app keeps who you view as after the "?" of its address, and a note kept only the page. The real edits were photographed on another page, where nothing looked different.
- **At rest.** Before every picture, animations that are running are let finish (up to 1.5 s), and ones that never end (a spinner) are held at their start for the picture and then let go. `rest` in `plugin/lib/daemon.mjs`.
- **The address.** A note keeps the whole address it was given on (`address` on the note), and the request is photographed there. The agent is still told the page alone: what follows a "?" is page text (§5.4).
- **The sign-in.** When a page opens on the canvas, the app's page says what it keeps in the browser; a paired screen passes it on (`/kept`; an unpaired one is refused, §5.3); the cookies are the ones your browser sent through Backstage's own pass-through when it opened that page, so a cookie the page cannot read is carried too. Backstage holds all of it in memory only: not written down, not logged, not told to the agent. The camera puts it in place on an empty page at the app's address before any of the app runs. `asYou` in `daemon.mjs`, `kept` and `cookiesOf` in `plugin/lib/live.mjs`.
- **Corrects backlog 19**, which said the lit button was Backstage's own. It was the app's.
- **Agent call: wait for the page to rest, do not ignore small regions.** A filter on size would also hide a real one-pixel border change. Reversible: the two `rest` calls in `shot`.
- **Agent call: the sign-in is copied when a page opens or changes on the canvas, not on every click.** Otherwise what you do in the app while the agent works would show up later as the agent's change. So signing in without the page changing address is not picked up until the next page. Reversible: the `kept()` call in `at`, `live.mjs`.
- **Agent call: under a megabyte, smallest values first.** A sign-in is small; what is large is a store of data. An app that needs a large stored value to show a page will still be photographed without it.
- **Not done.** A file that is not a screen is still photographed (now it honestly shows no change). Snap's own pictures use a separate browser and are not signed in. A change made on a page other than the one the note was given on is photographed at that other page's bare address.
- **Agent call: a picture from before you signed in or out is not used as the "before" of a later change.** A change made by a command has no picture from just before it, so the last picture of that page stands in; across a sign-in the difference would be the sign-in, so that change shows without a before. Reversible: the `as` test on `before` in `captureChange`, `daemon.mjs`.
- **Proof:** `test/sees.mjs` (new), 23 checks, all pass; 13 of them fail on 0.0.63, which is what they are for.

### Released as 0.0.63-m0.59: the note box is one card, and a note can be 5,000 characters
**Decided** (the release and what it carries). Sai, 2026-12-21, with a picture of the rehearsal's note box marked "correct" and the installed one marked "older ui on prod?"; then in a dialog: "Release both (Recommended)". Resolves the "Not released" notes on the two entries below, "The note box, the request it answers and the queue are one card" and "A note can be as long as a brief" (their text is not edited, §6.2). It supersedes the choice made for 0.0.62, "Only the walk-through", which had left this work waiting.
- **In it:** the one-card note box (`screen/src/Queue.tsx`, `Comment.tsx`, `App.tsx`, `screen.css`), notes up to 5,000 characters (`Comment.tsx`, `Snap.tsx`, `plugin/lib/steer.mjs`, one line of `plugin/lib/daemon.mjs`), and the four suites whose wording moved with it (`test/keys.mjs`, `resize-working.mjs`, `snap.mjs`, `timeline.mjs`).
- **Left out:** the camera work begun the same day (pictures taken at rest, and the camera opening a page the way the canvas has it), which is half built and not yet shown; `roadmap.md` and its entry, which belong to another chat. It was built from a clean copy of 0.0.62 with only this work added. Also left out, as before: `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
- **Tests, on the exact copy released:** all fourteen suites passed, 769 checks and none failed: any-project 33, design-find 13, hash-pages 21, snap 151, steer 134, timeline 123, jev 44, models 27, usage 38, fab 19, ui-sdk 58, keys 69, resize-working 6, walk 33. The typecheck was clean and the screen was built from that copy.

### Released as 0.0.62-m0.58: Play on the timeline is a walk-through
**Decided** (the release, what it carries, and the sixth item). Sai, 2026-12-21, with the request: "can we also update once done?"; then, after the pictures and a rehearsal on a copy of his own chats, in a dialog: "Install it (Recommended)", "Only the walk-through (Recommended)" and, on the sixth item (a note written on a step being about that change), "Leave it out (Recommended)". Resolves the "Built, not released" note on the walk-through entry below (its text is not edited, §6.2), and settles its first Agent call: the sixth item is not built, on Sai's word.
- **In it:** the walk-through (`screen/src/Walk.tsx`, and its parts in `Player.tsx`, `Canvas.tsx`, `App.tsx`, `useFeed.ts`, `Keys.tsx`, `screen.css`), its pattern in `screen/DESIGN.md`, `test/walk.mjs`, two parked items in `backlog.md`, and `walk` added to the suites in `RELEASE.md`.
- **Left out, on Sai's word:** the other work waiting in the same folder (the note box as one card, notes up to 5,000 characters). It was built from a clean copy of 0.0.61 with only this change added. Also left out, as before: `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
- **Tests, on the exact copy released:** all fourteen suites passed, 767 checks and none failed: any-project 33, design-find 13, hash-pages 21, snap 151, steer 134, timeline 123, jev 44, models 27, usage 38, fab 19, ui-sdk 58, keys 69, resize-working 4, walk 33. The typecheck was clean and the screen was built from that copy.

### Clauses §5.8 to §5.10 are added, things are kept 30 days, and a private data folder comes first
**Decided.** Sai, 2026-12-21, answering two questions: "1. yes" (add §5.8 to §5.10 to `contracts.md`, and keep things 30 days) and "2. yeah, i agree" (put T1, the private data folder, into Now ahead of the walk-through release; Forget waits until N2 and N3 are done). Resolves O-21, which is taken out of the Open table. Amends `contracts.md`: §5.8, §5.9, §5.10 added, K-5 and K-6 recorded, register row added.
- **What the clauses say.** §5.8: what Backstage records about your work is readable by you alone, kept at most 30 days, and erasable from the screen. §5.9: anything sent off the computer other than to Claude is shown first and listed after. §5.10: a note is kept only to be delivered and shown back.
- **Agent call: saved versions are exempt from the 30 days.** You save them on purpose; expiring them would delete your work. Say if that should change.
- **Agent call: Ship's `git` and `gh` and Start my app are not "shown first" breaches**, because their buttons name where they go. Only Jev is a known breach (K-6).
- **Known breaches, from today's read:** K-5 (842 MB, no expiry, folder readable by every Mac user, nothing erasable) and K-6 (Jev's words not shown or listed). They are debts, not precedents: nothing may make them worse.
- **Not built.** No code changed. T1 is next in line on Sai's word; the 30-day expiry and Forget are T3 and come after N2 and N3. Until then the code does not meet §5.8, which is why it is a known breach and not a pass.

### Trust and privacy is a thread through the roadmap, and what Backstage keeps is found to be everything, for ever
**Decided** (the direction). Sai, 2026-12-21: "how can we make the whole experience more human! Trust, privacy and security is very important part to humans. How do we reassure?" The items are **Agent calls**, in `roadmap.md` ("Trust and privacy"): private by default, keep and forget, a receipt of what left the computer, seeing what a note carries before it goes, promises in plain words with their tests, and masking what is personal in pictures. Nothing built; not released.
- **Found, on this computer (read, not run):** 842 MB kept since 2026-12-07 (85 chats, about 5,000 pictures, 1,150 saved pages of the app, each chat's rows), none expiring, with no command or button to forget; the data folder and files are readable by every user of the Mac. The only outside address in Backstage's own code is Jev's, off by default.
- **Agent call: reassure by showing, not claiming.** A line saying "your data is safe" is not checkable; a count of outside requests blocked today is. Reverse: drop T4 and T6.
- **Agent call: the first reassurance is an honest status.** N2 and N3 are the trust items that matter most; they are already first.
- **Agent call: clauses §5.8 to §5.10 are drafted and not added** (O-21), because clauses change only on Sai's instruction (§6.4).
- **Not checked:** how the saved pages are used (what in them is personal), and whether Claude's own transcript store holds the same pictures. Only Backstage's folder was read.

### A roadmap: make the loop trustworthy, then prove it anywhere, then the choices that need Sai
**Decided** (that there is a roadmap). Sai, 2026-12-21: "State of tool. What do you think about the current state? Let's build out a roadmap too." Everything in it is an **Agent call**: a proposed order, not a ruling (§6.4). It is `roadmap.md` (new). It does not settle O-7 ("which gaps go first?"), which stays Open with this order as the answer on offer. Not released; no code changed.
- **Now:** show and release the walk-through and tidy the stray `next dev` files; one truth about whether the agent is working (backlog 2, 4, 6); a note never fails in silence (1, 3, 13); the pictures can be believed (18, 19, 20); first run and "not connected" say what to press (7, 10).
- **Next:** a rehearsal in five real projects (§4.1); failures say what; Ship says only what is so (5); one name per action (14, 15, 16, 8, 9); release as one script.
- **Later, each waiting on Sai:** the browser (O-14), who it is for (O-19), the checking tools (O-20), the Draft clauses (O-9 to O-13), the auto-connect line (O-18).
- **Agent call: trust before features.** The last week went to layout and the design-system page while none of the 20 backlog gaps was fixed, and three of them are in the note-sending loop. Reverse by moving items in `roadmap.md`.
- **Agent call: the usage counts are read as a hint, not a verdict.** Three days, one user, mostly Backstage built with Backstage. They are the reason for O-20, not for cutting anything.
- **Agent call: the design-system page is left alone** until Hoplite lets automated reads in (see 2026-12-20), since "follow it exactly" cannot be checked.
- **Not verified:** backlog items 3, 4 and 6 to 20 were written from a read of the code, not from use (the backlog says so); the roadmap inherits that.

### Play on the timeline is a walk-through of the request, a press at a time
**Decided** (the direction, and that Play no longer runs by itself). Sai, 2026-12-21: "what if the timeline playthrough was a step by step. You asked - this is what I changed, and this and this. like a little walkthrough? like an onboarding pattern?", then, after the patterns from Mobbin and a list of what it would be: "great, let's action the 5 items for backstage." Supersedes "Play" as it was (it stepped through every step on a timer, 1.5 s each); "the keys, Play and the arrows are as they were" in "The timeline shows the chat's requests…" no longer holds for Play and Space. Built, not released: shown first (§6.1).
- **What it is.** Play starts with what you asked and how many changes there are ("See the 3 changes"). Each change then shows the page after it, with what changed lit and the rest dimmed, and a card beside it: "2 of 3", what the change was in the timeline's own words, and what the agent said as it made it. Before and After on the card flick that one change in place. After the last change: "That's everything for REQ-8", with the whole request's before and after and the line to drag. While you walk through, the track is one piece for each change. The arrow keys step, Space starts and leaves, Escape leaves, and leaving puts you back where you started.
- **Patterns it follows** (Mobbin, 2026-12-21): a card pinned to the thing with a count and Next (Ditto, beehiiv, Front), an answer that lists its steps and then plays them on the real screen (Deel), a list of steps beside a stage (Navattic), and one bar segment per step (the phone "What's new" screens).
- **Agent call: five of the six items, as said.** The sixth, a note written on a step being about that change, is not built. A note can still be given on a step's picture the usual way, outside the walk-through.
- **Agent call: the segments stand in for the track only while you walk through.** Outside it the track keeps its dots and faint marks, which are Sai's earlier calls (REQ-19, REQ-28). Reversible: the `walking` test in `screen/src/Player.tsx`.
- **Agent call: the stops are the same "changes you can see" the dots are** (`visible` in `screen/src/story.ts`), so the walk-through follows whatever O-6 becomes and does not settle it.
- **Agent call: the card's words are the agent's own**, said just before the change, with its bookkeeping ("Done: 2. Step 3:") taken off. They are what it said, not a description Backstage wrote, and a change made without a word shows none. Reversible: `saidOf` in `screen/src/Walk.tsx`.
- **Agent call: placement, dim and wording.** The card goes right, left, under or over what changed, else the foot of the canvas; the dim is the theme's darkest neutral at 45%; "See the 3 changes", "That's everything for REQ-8", "Leave the walk-through". Reversible: `place` in `Walk.tsx`, `.changed.lit` in `screen/src/screen.css`.
- **Agent call: Play is off when a request changed nothing on screen**, and its hint says why. Jump to now is not shown while walking through; the way out is Play.
- **Hoplite** opened as a title only again (one fetch, "Hoplite Studio", no content), so the card uses our tokens and the system's Button and Toggle.
- **Found in a rehearsal on real chats, not fixed** (both are about the pictures Backstage already keeps, and show the same way in Changed regions): one change was lit on Backstage's own small button in the corner of the app; and a change photographed while the app was down is a blank browser error page. Both are in `backlog.md`.
- **Proof.** `test/walk.mjs` (new, 33 checks). `screen/DESIGN.md` has the pattern ("Walk-through").

### A note can be as long as a brief: 5,000 characters, not 500
**Decided.** Sai, 2026-12-21: "There's a character limit which is annoying. Let's allow more words." The number is an **Agent call**: 5,000 characters is about 800 words, past any note typed so far, and it still stops a runaway paste. Say if it should be higher.
- **Four places cut a note, all moved:** the box (`maxLength` 500 → 5,000), the server's stored note (`steer.mjs`, 500 → 5,000), the joined text of combined requests (4,000 → 20,000, so several long notes still combine whole), and a note on one picture (300 → 1,000, `NOTE_MAX` and the server).
- **Not changed:** the activity log already folds a long note behind "More"; the hand-over to Claude carries the stored text as it is.
- **Test:** `test/resize-working.mjs` types 4,000 characters, sends them, and reads the stored note back at 4,000. `steer` passes. Built into `plugin/lib/screen/`. Not released.

### The note box, the request it answers and the queue are one card
**Decided** (the direction). Sai, 2026-12-21, REQ-30, with a lo-fi: "thinking chat box needs a bit of a glow up. here's a lo-fi of what the component should look like. make no changes to what it is today." REQ-31 (same day): the key hint on the send button showed as raw text; "we need icons." Supersedes in part the entry below that cut the "Working on" line to the request's number: the lo-fi puts the request's number and its words back, in the card's header, where they are cut to fit and cannot widen the panel.
- **One card** (`.notebox`, made by `Queue`, which now wraps the box): a header strip with the request number (still a button to see its work) and its words, and a **Queue** button with a chevron; the box; a footer with the dot and **Agent busy** (or Finished), and the "with REQ-n" and "REQ-n on its way" notes. Hairlines set the parts apart; the card carries the one outline and focus ring.
- **Same behaviour, new look.** Nothing was added or removed in what the box, the queue or the list do. The Queue button says what is next when pointed at (its hint) instead of in its words. In the list, the title is **Queue (n)** and **Combine** sits beside it: greyed until two are ticked, then "Combine 2" (it used to appear only then, as "Combine 2 into one request").
- **Agent call: icons for the keys** (REQ-31): lucide's Command and Corner-down-left in two small caps on the send button, drawn in child elements so the button's words stay its own. They show when the panel is wider than 440 px and go first when it is narrower, so the tools keep their names.
- **Agent call: no drag handle.** The lo-fi's rows show a grip; reordering today is the up and down buttons, and a grip that does not drag would mislead. **Open:** drag to reorder, if Sai wants it.
- **Hoplite** would not open for this either (a blank page behind its bot check); the card uses our own tokens and the system's Button.
- **Tests:** snap, keys, timeline and resize-working pass, with their assertions moved to the new wording. Built into `plugin/lib/screen/`. Not released.

### Released as 0.0.61-m0.57: the panel resizes while an agent runs, a pill grip, and a shorter "Working on" line; and releasing is now a written script
**Decided** (the release). Sai, 2026-12-21: "Okay, let's push an update to backstage." Resolves the "Not released" notes on the two entries below (their text is not edited, §6.2). In the same message stream he asked for the steps to be written down so they are not re-found each time: "when I say release, update backstage, and I need to see a new version of backstage is available update." That is `RELEASE.md` (new): build, test, bump both version strings, log, commit only Backstage's files, PR and merge, pull into `~/backstage-m0`, replace the running daemon, and confirm the screen shows the update notice.
- **In it:** the panel-width fix (`min-width: 0` on `.record`), the pill grip on the bar, "Working on REQ-n" with no words after it, and the design-system page work already in the tree from REQ-39 (Colours grouped by role, swatch names, playground and shell styling), as far as it got, as in 0.0.60.
- **Left out, as before:** `AGENTS.md`, `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `skills-lock.json`, `.agents/skills/ui-sdk/`, `.claude/`, `spike/`, `agent-patterns.md`.
- **Tests:** passed: any-project, design-find, hash-pages, snap, steer, timeline, jev, models, usage, fab, ui-sdk, keys, resize-working. `snap` failed once on a check that wanted the request's words on the "Working on" line; that check was changed to match the new line (Sai's call, below) and it passes.
- **Agent call: the hook asked to read studio.hoplite.sh before any screen change.** It could not be opened (Vercel bot check, see the Hoplite entry below); the grip follows the design system's own tokens and pill/handle pattern in our `--neutral-*` set, nothing invented (§1.2).

### The line above the note box says "Working on REQ-8" and nothing more
**Decided.** Sai, 2026-12-21, marking the line in a screenshot: "I think this is causing trouble for resizing. can we please remove this altogether. let's just have working on req-8." Supersedes the line's earlier form, which also printed the request's words after the number (cut with an ellipsis).
- The request's words are gone from `#queue` (`Queue.tsx`, and the `.queue .what` rule). They are still in the log above, on the "You asked" row and in the request picker, so nothing is lost, only said once.
- `min-width: 0` on `.record` from the entry below stays: it keeps any other long line from widening the panel.
- `test/keys.mjs` now checks the line has the number and not the words (it used to check the words were cut to fit); `test/resize-working.mjs` and `test/keys.mjs` pass. Built into `plugin/lib/screen/`; not released.

### The activity panel can be resized while an agent runs, and the bar's grip is a small rounded pill
**Decided** (the grip: Sai, 2026-12-21, "make the splitter a little rounded rectangle in the centre"); the fix is an **Agent call**. Sai: when the agent is running the panel takes more than half the space and cannot be dragged.
- **Cause:** `.record` is a flex item that does not shrink and had the default minimum width, so the one-line "Working on REQ-n …" text set the panel's smallest width. In a window about 1720 px wide the panel measured 2113 px inside a 1676 px stage, and no drag changed anything. The 0.0.60 test only ran at 1280 px, where the line fits.
- **Fix:** `min-width: 0` on `.record`; the line is already cut with an ellipsis. With it the panel is 400 px, goes to 550 px when dragged left, and back to 382 px, which is as narrow as the card's shape allows (§ unchanged: the card keeps 16:10, columns run edge to edge).
- **Grip:** a 4 × 40 px rounded pill in the middle of the bar, quiet (`--neutral-4`) at rest, `--neutral-6` and 48 px tall on hover, `--color-1` while dragging. It replaces the full-height line that only showed on hover.
- **Test:** `test/resize-working.mjs` (new; 1720 × 1040, agent running, long request); `test/keys.mjs` still passes. Built into `plugin/lib/screen/`. Not released: no version bump or install until Sai has seen it.

## 2026-12-20

### The Hoplite 1:1 capture stopped: the site put up a Vercel bot check
**Agent call.** Sai asked for a 1:1 copy of studio.hoplite.sh's design system, docs and all, then a critique. Four parallel crawlers (about 150 page loads in minutes) tripped Vercel's security checkpoint: every page now answers "Failed to verify your browser, Code 21" (HTTP 403, `x-vercel-mitigated: challenge`, `retry-after: 30`, still the same after two waits).
- **Agent call: I do not try to get past the check** (no stealth, no proxies, no rotating addresses). It is the owner's protection, and it is not mine to defeat.
- **Kept:** all 9 stylesheets, the 994 authored token declarations (`authored.json`), the resolved light and dark values (`runtime-vars.json`), the 76-route map (`nav.json`), and text and pictures of six pages from the earlier run. Per-page text, usage code and screenshots for the other System pages were lost when I cleared a bad run, and cannot be taken again until the site lets us in.
- **Open:** how to get the rest, either a slow single-reader crawl (about one page every 5 seconds) once the check lifts, or the source from Hoplite's owner. Nothing has been written into `GUI.md`, `.agents/skills/graphical-ui` or contracts §1.1; replacing them still waits for Sai's go.

### The design-system page is restyled to look like Hoplite Studio's, in our tokens
**Decided** (the direction); the details are an **Agent call**. Sai, REQ-39, 2026-12-20, after release 0.0.60: "the design system does not look at https://studio.hoplite.sh at all." Supersedes in part "The design-system page follows Hoplite's documentation…" (below, which kept our heavy frames). Built, not released and not committed: shown first (§6.1).
- **Compared against Hoplite's captured pages** (`.context/hoplite/`): a playground is now one card (dotted canvas, Properties panel and the code inside it, every combination under it); colours sit bare on the page in groups by role with a one-line job (Surfaces, Edges, Ink, then Accents, Meaning, Tints) and a mono name and value; Typography and size rows are one card with the job under each sample; System pages carry no code under each section (Usage holds it); the page has a ~90 px gutter beside the sidebar; sidebar links are muted with the current page in full ink.
- **Agent call: values are hex, not oklch.** Hoplite shows oklch; our tokens are hex, and showing another notation would not be ours. **Agent call: Neutrals are split Surfaces 1–3, Edges 4–6, Ink 7–10**; the split is mine, from how the screen uses them. Reverse: `colors` in `screen/design/pages/system.tsx`.
- **Not done:** Hoplite's breadcrumb icon, a Home page, and Input and the kit pages in a playground.

### Released as 0.0.60-m0.56: the edge-to-edge columns, the design-system page's new form, and the collapse fix
**Decided** (the release). Sai, 2026-12-20, after being told the edge-to-edge fix was built but not released and that his screenshot showed the old build: "Release please." Resolves the "Built, not released" note on the two entries below (their text is not edited, §6.2). The sidebar-collapse fix he asked for (REQ-36) ships with it: the page took a 0-wide column when the sidebar was hidden, and the button to bring it back was inside the hidden sidebar; it is now in the page.
- **Agent call: what went in the commit.** The layout change, the design-system work of REQ-34 as far as it got (Button playground, Usage on every page, values, Motion and Icons pages; Input has no playground and Colours is not regrouped by role yet) and the collapse fix. Left out, as last time: the Next.js files `next dev` wrote (`AGENTS.md`, `app/`, `public/`, `package.json`, `tsconfig.json` and the rest), `.claude/`, `spike/`, `agent-patterns.md`.
- **What the tests said.** Passed: any-project, design-find, fab, hash-pages, jev, jev-design, models, qa, snap, steer, ui-sdk, usage, timeline, keys; all 28 design-system pages, light and dark, no errors or sideways overflow. `test/qa-point.mjs` failed on "no errors in the screen" ("Failed to fetch") in 4 of 4 runs in this tree; the same test on the **unmodified** 0.0.59 commit failed in 2 of 3 runs, so it is a timing flake in the test or the screen's polling when QA is stopped, not this change. Not fixed. `test/qa.mjs` and `test/timeline.mjs` each failed once under load and passed on a rerun; a stale daemon left by an earlier run on a test port caused the `qa` failure.

### The canvas and the activity panel run edge to edge: the panel takes all the width the canvas card can't use
**Decided** (the direction); how it is done is an **Agent call**. Sai, 2026-12-20, with a picture of a wide window showing blank bands beside the canvas card and a gap before the panel: "layout for col 1 and 2 need to go edge to edge, optimise for any browser window (desktop and above.)" Supersedes in part "A bar between the two columns sets the activity panel's width" (the width is now a minimum, not an exact size) and "No Expand button…" point 4(b) (the card no longer sits in the middle of a wider column). Built, not released and not committed: shown first (§6.1).
- **What it does.** The canvas column is exactly as wide as its card can be for the window's height (the card keeps the shape of a screen); the activity panel takes every pixel left. Measured at 1280×800, 1440×900, 1920×1080, 2560×1300 and 3440×1300, light and dark: the card starts at the header's left edge, the panel ends at its right edge, and the two end on the same line as the timeline above them. On a very wide window the panel is wide (about 1,780 px at 3440), where it was a void on each side before.
- **Agent call: the canvas does not stretch to the width.** A free-shaped canvas would change the viewport the page is drawn in and every coordinate that notes and pictures rely on (see "No Expand button…" point 4). Reverse: give `.view` back `flex: 1` and `.record` `flex: none` with a fixed width in `screen/src/screen.css`.
- **Agent call: the bar can make the panel wider but not narrower than the window leaves.** A width you drag to is kept as the panel's minimum; if the window leaves more room, the panel is wider than that (otherwise a void returns). Home on a 1280 px window gives 326, not 300. `test/keys.mjs` now checks "the narrowest the window allows, edge to edge" in place of exactly 300.
- **Agent call: no maximum width for the panel.** A cap (tried at 960) put the voids back beyond about 2,900 px. Reverse: `max-width` on `.record`.
- **Not touched:** the stacked layout under 1100 px.

### The design-system page follows Hoplite's documentation: playground, values, Usage, and Motion and Icons pages
**Decided** (the direction); how each part is done is an **Agent call**. Sai, REQ-34, 2026-12-20: "polish the design system page based on my design system … hoplite documentation is better than our current state. please follow it exactly to the tee - keep our components and tokens but make sure the design system reflects that level of rigour." Built, not released and not committed: shown first (§6.1). Nothing in `screen/src/`, the components or the tokens changed.
- **What Hoplite does (read in a headless browser; a plain fetch saw only its title).** Each page: breadcrumb, title, one sentence; component pages a Properties panel beside a dotted canvas, a gallery of every labelled combination, then Usage and Examples; system pages values beside every token, and a Usage rule with a snippet.
- **What changed.** Page ground is the app's own (neutral-1, not the warm neutral-3); one frame per demo (the double frame is gone); a **Usage** section on every page (`pages/usage.ts`); a Button playground (`Playground.tsx`); px values on Typography, Spacing and Radii read from the live tokens; Typography says what each size is for; new **Motion** and **Icons** pages under System.
- **Agent call: the playground is on Button only.** Input and the rest have no variants to pick, and Hoplite's Size row is not copied since our system has no Size. Reverse or widen: `pages/controls.tsx`.
- **Agent call: the Usage rules are my wording**, drawn from GUI.md, `screen/DESIGN.md` and ui-sdk. Each is one line in `pages/usage.ts`; correct any that is wrong.
- **Agent call: our Button defaults to primary** (Hoplite's to secondary), so the code shown omits `variant` for primary.
- **Agent call: "Not used on the screen yet"** is said of sizes xxs, xl and xxl, counted from `screen.css`.
- **Not done:** Hoplite's Examples section (size ladder, with icons) beyond the gallery; no Input playground.
- **Touches** §1.2 and §1.3 (tokens only, no literals), §1.4 (kit controls reused), §1.5 (the page, nothing else).

## 2026-12-19

### No Expand button, no request bubbles in the strip, a tidier request list, notes say the screen size, and the bar snaps
**Decided** (each of the five asks); the way each is done is an **Agent call**. Sai, REQ-28, 2026-12-19, five notes with pictures. Supersedes "With hundreds of requests the strip is a window that slides" and the request pills in "The timeline shows the chat's requests…" (the marks on the track stay), and in part "The two columns start and end on the same lines" (see 4). Built, not released and not committed: shown first (§6.1).
1. **"first icon and expand required? Let's sense check."** Expand is gone: the bar between the columns hides and shows the activity panel (and so does the key E), so the button said the same thing twice, and what it hid took the note box with it. **Not removed: the first icon (open this page in a new tab).** It is the only way out to the app at full size, so I kept it; say if it should go too. Reverse: the `Button id="expand"` line in `screen/src/Canvas.tsx` (git has it). E is still the key; the list says "Hide or show the activity panel".
2. **"Feedback is contextual … desktop, tablet or mobile … wysiwyg."** Every note written with the app live now says the screen size it was written at, including desktop ("as seen in a 1440x900 view (desktop width)"); before, only tablet and phone did. Pictures of a page you are not looking at live are always desktop and say nothing extra. Touches `plugin/lib/daemon.mjs` (`/note`) and `screen/src/Comment.tsx`.
3. **"unnecessary to add REQ bubbles there."** The row of REQ pills is gone from the strip, with its "earlier" and "later" paging; the picker above the log is the one place to choose a request. This undoes what Sai chose in REQ-19 and REQ-20 ("Requests along the track"); it is his own later call, so it stands. The faint marks on the track stay.
4. **"Resizing left / right columns needs to be fixed. Potentially snapping to breakpoints?"** His recording: a wide panel made the canvas small and left a void under both columns. Now (a) a drag settles on a set width when it ends within 14 px of one (320 compact, 380 usual, 480 roomy, 640 wide); (b) when the canvas card is more than 80 px shorter than its room, the panel takes the whole height and the card sits in the middle of its column, so nothing stops short; otherwise the two columns end on the same line as before. **Agent call: the widths 320, 380, 480, 640 and the 80 px are mine**; `STOPS` in `screen/src/Splitter.tsx` and `ROOMY` in `screen/src/App.tsx`. The canvas keeps the shape of a screen (a free shape would move every coordinate the notes and pictures rely on).
5. **"Looks pretty messy" (the request list).** Each row is the tag (REQ-6) in a column of its own and one line of words, cut with an ellipsis, in a quieter colour; the full words are the row's hint. Before, long requests wrapped to two lines and the tag ran into the words. `RequestSelect.tsx`, `.opt` in `screen.css`. `/refine-prompt` was named in the note; I did the design directly and did not run the skill.
- **Proof.** `test/keys.mjs`: no bubbles in the strip, 14 rows each a tag and one line, choosing a row goes to the request, a drag near 485 rests on 480, a wide panel leaves nothing short, E hides and shows the panel, no Expand.

### Live is the default; Changed regions is offered only when something changed, with a chip for each screen that did
**Decided** (the direction); the chips and the test for "something changed" are **Agent calls**. Sai, REQ-24, 2026-12-19, on the Live and Changed regions switch: "The default is live, changed regions should show up when we have changed regions. also, changed regions doesn't really work correctly, so if there's a few screens changes are made, show the changes there." Built, not released and not committed: shown first (§6.1).
- **What changed.** With the canvas live and nothing changed in the request, there is no switch at all: just the running app. Once a step changed the screen (or has a measured region) the switch appears with Live, Changed regions and, when there is one, Before and after. Looking at an earlier step always shows it, so the way back to Live is never lost.
- **Screens.** When one request changed more than one screen, Changed regions shows a chip for each (named as the timeline names them, "Home", "pricing"). Choosing one goes to the last edit on that screen, with every region changed on that screen boxed. Before, only the screen of the step you were on was shown, so the others could not be reached except by stepping through the timeline.
- **Agent call: "something changed" is a step that changed the screen or has a region.** Reverse: `hasRegions` in `screen/src/Canvas.tsx`.
- **Not done:** "doesn't really work correctly" named no other fault, and I found none beyond the single screen. Say what looked wrong. A chat with edits that never changed the screen no longer has a switch, so its "picture at this step" is reached by stepping back along the timeline; four checks in `test/timeline.mjs` and one in `test/snap.mjs` now do that.
- **Proof.** `test/hash-pages.mjs` (one request that changed Home and about: a chip for each, each shows its own boxes, Live removes them), `test/timeline.mjs`, `test/snap.mjs`.

### A bar between the two columns sets the activity panel's width, and hides it
**Decided** (the direction). Sai, REQ-24, 2026-12-19: "Maybe a bar in between the adjust the width of the two columns? And a way to hide the agents panel?" Supersedes in part "The activity column is narrower" (the width is now a default, not fixed). Built, not released and not committed: shown first (§6.1).
- **What it does.** A thin bar sits between the canvas and the panel (it takes the gap that was there). Drag it left to widen the panel; arrow keys move it by 16 px (Shift 64), Home and End go to the narrowest (300 px) and widest (720 px or 60 percent of the room). Enter or a double press hides the panel; the bar stays at the edge and the same press, or a drag, brings it back. The width is remembered in the browser. Under 1100 px wide the bar is not shown (the layout is stacked).
- **Agent call: hiding is the same as the Expand button** (it already hid the panel, which is also why the note box goes with it). The bar is a second way to reach it, not a new state. Reverse: delete `Splitter` from `screen/src/App.tsx`.
- **Agent call: 300 px is the narrowest you can drag**, below the 360 px default, since a tooltip now names the tools when the note box shows icons only.
- **A new component** (§1.4: the kit has no splitter), built on the window-splitter pattern, using tokens only: `screen/src/Splitter.tsx`.
- **Proof.** `test/keys.mjs`: drag, arrow keys, Home and End, Enter hides and a double press shows, the width is remembered, the two columns still start and end together at any width.

### One hint for every control, and one rule for closing a panel (the design-system audit)
**Decided** (the direction); the design is an **Agent call**. Sai, REQ-26 and REQ-27, 2026-12-19, on the note box's tools with no words: "Missing tooltips. Can we do a design system audit? I feel like it's just not been consistent component behaviour. Let's do a quick end to end audit, check behaviour against ui sdk. apply on the design system first before the instances on the webapp show up." and, in a recording, that pressing "Agents" again does not close its panel. Built, not released and not committed: shown first (§6.1).
- **Audit, against ui-sdk's tooltip and popup pages (quick, two behaviours only).** (1) Hints: about 55 controls used the browser's own `title` (slow, unstyled, not shown on keyboard focus); only the timeline had a themed tooltip. ui-sdk says a tooltip names a control or hints on hover and on keyboard focus, closes on Escape, never takes focus. (2) Panels: Agents and Models closed on a press outside but Ship, Your app, Design system and Waiting did not, and Agents and Models reopened at once when their own button was pressed (the bug in the recording: the press outside closed it, then the click opened it again).
- **Applied on the design system first.** `Hints` (`screen/components/graphical/components/library/hints.tsx`) is mounted by the kit's `GraphicalProvider`, so the app and the design-system page both get it: any element with a `title` shows a themed hint after the pointer rests for 350 ms (at once on keyboard focus, and at once on a second control within half a second), Escape or a press hides it, and the browser's own is held back meanwhile with the name kept for a screen reader. A new control needs only a `title`. Then the screen's panels: `screen/src/panel.ts` is the one rule (Escape or a press outside closes; a press on the panel's own button is that button's click), used by Agents, Models, Ship, Your app, Design system and Waiting.
- **Agent call: Tokens, the cost popover and History keep their own rules**, since Tokens has to stay open while you press the canvas, and History is no longer in the header. Say if they should follow the same rule.
- **Not done: the rest of an end-to-end audit.** Menus, selects, comboboxes, dialogs, tabs and sliders in the kit were not walked through against their ui-sdk pages; that is a larger piece. Say which first.
- **Reversible:** delete `<Hints />` in `graphical-theme-provider.tsx` (back to the browser's hints); `dismissing` in `panel.ts` per panel.
- **Proof.** `test/keys.mjs`: a press outside, Escape and the panel's own button each close Agents, Ship and Models; resting on Measure shows "Check sizes and spacing (M)", the browser's own hint is held back and put back, focus shows it, Escape hides it; and an audit lists any control that is only an icon with no hint (none).

### The activity column is narrower (360 to 400 px), so the canvas grows to fill the height
**Decided** (the direction); the width is an **Agent call**. Sai, REQ-23, 2026-12-19, with a picture of the gap between the canvas card and the timeline: "Lots of empty space between the browser view and the chat. can we optimise the browser window? maximise the view, make the right side agents a bit smaller." Built, not released and not committed: shown first (§6.1).
- **Why the gap.** The card is as wide as the room beside the activity column allows, and its height follows from that, so with a wide column it ended well above the timeline.
- **What changed.** The activity column went from `clamp(360px, 31vw, 460px)` to `clamp(360px, 25vw, 400px)` (442 to 360 px at 1440 wide). The canvas takes the width, so it grows until the height is full.
- **Agent call: 360 px is the floor**, because below it the note box drops the words on Spotlight, Snap and Record (the 360 px container rule). Reverse: `.record` in `screen/src/screen.css`.
- **Not done:** the narrower column is all that was changed on the right; text sizes are as they were. Say if "smaller" meant something else too.
- **Proof.** `test/keys.mjs` (42 checks) measures the card and the panel top and bottom within 2 px, the panel 360 to 400 wide, and under 40 px left between them and the timeline.

### The two columns start and end on the same lines, and "Done" is said once
**Decided** (the two asks); the layout is an **Agent call**. Sai, REQ-21, 2026-12-19, from his own Backstage, with two pictures: "Left column and right column content is not aligned, let's please fix that." and "Done and timeline show the same info, anyway to optimise the layout? less is better." Supersedes in part "The timeline shows the chat's requests…" (the pills sat in their own row above the track; not edited). Built, not released and not committed: shown first (§6.1).
- **Columns.** The canvas keeps the shape of a screen, so its card is often shorter than the room it has, and the activity panel ran on past it (his picture: card ends at 667, note box at 711). The activity panel now takes the card's height (measured, `--frame-h` set on the stage), so the request picker lines up with the address bar and the note box ends where the foot of the card ends. Any slack is left under both, above the timeline. In the half-window layout (under 1100 px) nothing changes.
- **"Done".** The foot under the canvas keeps "Done, but nothing on screen changed in 23 s". The timeline line no longer repeats how a finished step went: it says the time and where you are on the track ("7:45 PM · after the change"). Steps still being worked on keep what the agent is doing in the line.
- **Less.** The request pills moved from their own row above the track into the controls row, at the right, so the strip is two rows (track, controls) and not three.
- **Reversible:** the `--frame-h` effect in `screen/src/App.tsx` and `.record` in `screen/src/screen.css`; the `here.phase !== 3` test in `screen/src/Player.tsx`; the `requests` block in the same file.
- **Proof.** `test/keys.mjs` (39) and `test/timeline.mjs` pass; the timeline test now expects "7:xx PM · after the change" in the strip and "Done" in the foot.

### With hundreds of requests the strip is a window that slides, not the newest six
**Decided** (the need); the way is an **Agent call**. Sai, REQ-20, 2026-12-19, on the request pills: "There could be hundreds of requests - we need to handle this smartly." Supersedes "the last six" in "The timeline shows the chat's requests, and marks work that did not change the screen" (not edited). Built, not released and not committed: shown first (§6.1).
- **What it does.** The strip shows five requests at a time, centred on the one you are on. At each end a small pill says how many are out of sight ("‹ 9 earlier", "5 later ›"); pressing it slides the window by five without changing the request you are on, and it stops at the first and the newest. Choosing a request (in the strip or the picker) brings the window back round it. Chats with five or fewer look as before.
- **Why this way.** Six newest were a dead end for a long chat: the earlier ones could only be reached from the picker. A window keeps the strip one short line whatever the count and says where you are in the whole.
- **Not done, on purpose:** a search over requests, and a picker that groups by day. The picker at the top still lists every request in one scrolling list; if that becomes hard to use at hundreds, say so and I will give it a search.
- **Reversible:** `WINDOW` and the `from` state in `screen/src/Player.tsx`; `.requests .req.more` in `screen/src/screen.css`.
- **Proof.** `test/keys.mjs` (now 39 checks, with 14 requests in the chat): five around the current one with "9 earlier", paging earlier slides and does not change the request, stops at the first, pressing a request goes to it and the picker agrees, paging later reaches the newest, and choosing the newest brings the window back.

### The timeline shows the chat's requests, and marks work that did not change the screen
**Decided** (the idea); the look is an **Agent call**. Sai, REQ-19, 2026-12-19: "I've never really used the timeline, but I feel it should be more used, is there a few ideas we can implement here?" I offered four in a dialog; he chose "Requests along the track". Built, not released and not committed: shown first (§6.1).
- **Why it goes unused.** When nothing on screen has changed (his picture) the track is an empty bar that says "nothing on screen has changed yet", so there is nothing to touch.
- **What changed.** A row of small pills above the track names the chat's requests (REQ-1, REQ-2 …, the last six; the picker at the top still lists all). The one you are on is lit; pressing another goes to it, the same as choosing it in the picker. Along the track, everything the agent did that did not change the screen (reading, planning, editing a file) is a faint mark, taller where a file was edited, so the bar is never empty. Changes to the screen keep their dots; the keys, Play and the arrows are as they were.
- **Agent call: pills, not stretches.** I first drew the requests as equal bands across the width, but the track under them belongs to the lit request only, so full-width bands lied. Reverse: `.requests` in `screen/src/screen.css` and the `requests` block in `screen/src/Player.tsx`.
- **Agent call: marks are sampled to at most 120** so a long request does not turn the bar into a wall.
- **Offered, not chosen, so not built and not open:** hover a point to preview the page at that moment; start a note from a moment with its picture; compare a past moment with now and a faster Play. Say if any should come next.
- **Proof.** `test/keys.mjs` (now 36 checks, with a second request in the chat): the pills name both requests with the current one lit, marks appear on the track, pressing a request goes to it and back.

### Fewer shapes, not fewer controls: grouped canvas bar, page actions at the foot, quiet Spotlight, Snap and Record
**Decided** (the direction); the layout is an **Agent call**. Sai, REQ-17 and REQ-18, 2026-12-19, from his own Backstage: on the canvas bar, "Lots of icons here, we'll need to tweak the ux. Can you take a look at /mobbin for patterns? we'll need to keep the functionality intact though."; on the note box, "Spotlight snap and record ... are all utility based functionality. let's make sure these are cleaned up as well."; on the foot, "These need to be tweaked". Supersedes in part "The header is Ship, Agents and a …" (the canvas bar's icon-only tools). Built, not released and not committed: shown first (§6.1).
- **References looked at (Mobbin, generic searches only, nothing from this project sent):** Webflow, Figma, Luma and FLORA group tools into joined pills with one selected state; Figma's composer keeps `+` and send and quiets the rest; Canva puts words only on the few primary controls.
- **Canvas bar.** Screen sizes are one joined pill and Measure, X-ray and Tokens are another, each a single shape. Screenshot and "open in a new tab" act on the page, not on looking closer, so they moved to the foot beside Expand as two equal squares; Expand is a quiet button, not an underlined link. Nothing is folded and nothing removed (Sai's "no extra click to add a comment").
- **Note box.** Spotlight, Snap and Record are muted, regular weight, with a lift on hover and a little more room before Send, so Send is the one loud button (foundations: one primary action). They keep their words. Reverse: the `.composer .aim` rules and `.frame-bar .device/.tools/.page-tools` in `screen/src/screen.css`, and the two buttons in `Canvas.tsx`.
- **Agent call: the kit sets button colour, weight and size inline, so a few of these rules use `!important`**, each with a comment. Touches §1.3 not at all (tokens only), §1.4 (kit components).
- **Not done:** Expand still reads brighter than the two icons beside it (the kit's inline colour wins); the "Working on" chip from the last request is not pictured yet.
- **Proof.** `test/keys.mjs` (32 checks): the three tools are named icons with no menu, the page actions are at the foot, and the sizes and tools are each one joined group. `test/snap.mjs` follows Screenshot to the foot.

### The header is Ship, Agents and a "…" for Models and Usage; Draft is gone; the canvas bar has no menu
**Decided** (the three directions). Sai, REQ-16, 2026-12-19, sent from his own Backstage (the QA route working): on the header, "Potentially good to keep agents, and ship. Ditch drafts, we've never used this before. then fold models and usage in an ellipsis menu."; on the canvas bar, "it feels like there's too much. let's not fold anything behind an ellipsis menu - and the reason being it's an extra click for the user to add a comment"; on the note box, "UX needs to be improved. also, hover states inside the chat needs to be improved, please run /emil-design-foundations". Built, not released and not committed: shown first (§6.1).
- **Header.** Ship and Agents stay in view. The Draft button is gone, and with it Shift D and the way to save a version from the screen. Models and Usage are two rows of one "…" menu (kit `Menu`), each row showing its key; Shift M and Shift U still work with the menu closed, and Models opens under the "…". Reverse the Draft part: put `<History …/>` back in `screen/src/App.tsx` (the component, the server and the saved versions are untouched).
- **Canvas bar.** Not folded. **Agent call:** its four tools (Measure, X-ray, Tokens, Screenshot) are icons without words, each named for a screen reader and, on hover, with what it does and its key; Live, Changed regions and Before and after keep their words. Reverse: delete the `.frame-bar .tools .label` rule in `screen/src/screen.css`.
- **Note box and chat: agent calls, since the note named no specific fault.** Following the foundations rules (every state designed, a hit area, pressed and focus states, colour and scale only on 120 to 150 ms): the pressable lines in the log (`.jump`) lift onto a soft ground on hover and sink when pressed instead of only underlining; stage names, chips, More and "Show the working" answer a press and a hover; the note box's tool buttons and send button sink a little when pressed; "Working on REQ-6" shows the request as a small named chip, not underlined words. All switch off under reduced motion. Say what else felt wrong and I will go further.
- **Touches:** §1.4 (kit `Menu`, `Button`), §1.5 (the menu holds only what was there), §1.2 (existing tokens only). Supersedes in part "Keyboard shortcuts for the screen's actions" and "The keys are Sai's" (Draft key removed; Models and Usage rows).
- **Proof.** `test/keys.mjs` (now 31 checks): the header keeps Ship and Agents, has no Draft, and the menu lists Models and Usage with their keys; Shift M opens Models under the "…" with the menu closed; Shift D opens nothing; the canvas bar has four named icons and no menu. `test/timeline.mjs` swaps its Draft and version checks for "no Draft button"; `test/models.mjs` and `test/snap.mjs` go through the menu.

### A rehearsal says plainly that nothing picks a waiting note up
**Agent call.** Sai, 2026-12-19, in a screenshot of "Backstage rehearsal / fern-and-co" showing "2 notes are waiting for this chat, which had gone quiet. It gets them with the next message you send it": "there's no way to trigger the chat once it goes quiet. why?" The cause is not a bug: a rehearsal (preview or demo) may not run a chat itself (§5.7) and has no real chat behind it, so the sentence written for a real quiet chat was a dead end there. The wording is mine; the direction (do not leave Sai stuck) follows from his message.
- **What changed.** In a rehearsal the bar reads "N notes are waiting, and nothing here will pick them up. This is a rehearsal, with no real chat behind it. Write notes for your chat in your own Backstage." and the note box says the same in a sentence. A real chat's wording is untouched.
- **Not changed:** the wake feature itself (a real quiet chat is still run by Backstage, with a "Run it now" button for notes already kept). Measured on 2026-12-19: this chat's live Backstage reports it can wake it.
- **Reversible:** the `D.preview` branches in `screen/src/Bar.tsx` and `screen/src/Comment.tsx`.
- **Touches:** §5.7, §1.5 (copy only, no new element).

### `npm run qa` is for tweaking the screen's UI and UX, so notes from it reach this chat, through your own Backstage
**Decided** (the direction and the route). Sai, 2026-12-19: "npm run qa means I want to make UI-related tweaks ... to the UI and the UX of the experience", then in two dialogs: "Send them to this chat", and, once I said a QA copy cannot act as his paired screen, "Point this project's canvas at it". Supersedes the Agent call in "A QA mode for the screen" that notes from the nested screen stay in the rehearsal and QA is "for looking and critiquing, not for sending real work" (that entry is not edited). Built, not released and not committed: shown first (§6.1).
- **Why not send from the rehearsal.** §5.3: only a browser the user has paired can act, and the daemon keeps only a hash of the key and opens the browser itself, so no other process can stand in for it. The route that keeps that whole is to use the Backstage already paired with this chat as the critique screen.
- **What QA does now.** If Backstage is on for the folder, it sets the project's app address (`url` in the installed Backstage's `config.json`) to the screen under test, nudges the installed daemon to look for the app again (the same `/setup` call its hooks make, which needs no pairing), and prints the link to this folder's newest chat. Critique there; the note box there is the real one. On exit it puts the old address back.
- **Agent call: the old address is kept in `.context/qa/pointed.json`**, so a QA run that was killed is put right at the next start; an address you changed yourself while QA ran is left alone. Touches §4.1 not at all (any project), §5.3 not at all.
- **Agent call: it edits your installed Backstage's config for this folder while QA runs**, which is outside this working tree. It does nothing when Backstage is off for the folder (then the rehearsal on the first port is still where to critique). Reverse: delete `pointAt`, `putBack` and `nudge` in `screen/qa.mjs`.
- **Agent call: the rehearsal Backstage stays** (first port), so QA still works on a machine with no installed Backstage and the tests keep their stage.
- **Not tried:** against the real installed Backstage on this Mac; the proof is on a sandbox one. Your Backstage can take up to half a minute to notice a new address if the nudge fails. While QA runs, this folder's canvas shows the screen under test, so the app you are building is not on it.
- **Proof.** `test/qa-point.mjs` (12 checks, real daemon, hooks and browser in a sandbox): the address is set, the link is printed, the canvas shows the screen under test with its note box, a note written in your Backstage reaches the chat, stopping, a killed run and a hand-changed address are all put right or left alone, and nothing changes when Backstage is off. `test/qa.mjs` (15) now runs in a sandbox home so it can never touch a real config.
- **Reversible:** as above, plus `test/qa-point.mjs`.

### Each button's hover text shows its key: "Measure (M)", "Ship (Shift S)"
**Agent call.** Sai, 2026-12-19: "Also, need to show keyboard shortcut keys too." The direction is Sai's; that it is the hover text, and not a visible label on each button, is mine. Answers the question I put to Sai about hover tips. Built, not released: shown first (§6.1).
- **Why hover text.** Every tool is a small icon or short label in a tight row; a visible key on each would crowd them (§1.5, "tools one press"). The full list is still `?`, and Cmd Shift C is in it.
- **How.** One watcher in `App.tsx` reads `shortcuts.ts` and puts the key at the end of each button's title, once, whenever a button appears or changes its own title. A new row in the table shows its key with no other work.
- **Reversible:** a visible key on the buttons instead or as well is a small change in the same place. Say which you want.
- **Proof.** `test/keys.mjs` (26 checks): the hover text of Measure, X-ray, Tokens and Ship ends with its key, once.

### The keys are Sai's: C Spotlight, P Snap, R Record, X X-ray, M Measure, Cmd Shift C copies the page
**Decided** (the keys). Sai, 2026-12-19: "cmd+shift+c - screenshot copied to clipboard / x - xray / m - measure / p - snap / r - record / c - spotlight". Supersedes the key map in "Keyboard shortcuts for the screen's actions" (below, not edited); the how and the rest of that entry stand. Built, not released and not committed: shown first (§6.1).
- **What changed.** C is Spotlight (was "write a note"), P is Snap (was Point), R is Record (was V; Snap was S). M and X are as they were. Cmd Shift C, or Ctrl Shift C, puts a picture of the whole page on the clipboard, with a short notice, the same picture the Screenshot button saves. V and the old S-for-Snap are gone.
- **Agent call: C, P and R open the note box first when it is closed**, since Spotlight, Snap and Record are buttons inside it; the key opens the box and presses the button as soon as it can. Reverse: drop the `inNoteBox` lines in `App.tsx`.
- **Agent call: A and R keep their old meaning while an edit waits for your OK** (Keep and Undo come first), so R is Record only when nothing is held. Shift A (Agents) no longer approves a held edit. Say if Record should win instead.
- **Agent call: the chord is taken before the Ctrl and Cmd guard and its default is prevented**, so the browser's own inspector shortcut does not open. A browser may still keep it for itself in some setups; not testable in a headless browser. It needs a paired, live screen; it says so in a notice when the browser refuses.
- **Agent call: I (save the page picture as a file) stays**, since you did not say to drop it; the note-writing key is gone, because the cursor goes to the box when it opens. Reverse: delete the row in `screen/src/shortcuts.ts`.
- **Agent call: closing the note box takes the cursor out of it**, so a key works straight after Escape.
- **Proof.** `test/keys.mjs` (now 25 checks): the list shows the new keys, C, P and R each start their tool with the box closed and Escape ends it, Cmd or Ctrl Shift C puts a PNG on the clipboard and says so, typing is only text.
- **Reversible:** `screen/src/shortcuts.ts` (one table), the chord in `App.tsx` and `Canvas.tsx` (`copyShot`).

### A small Backstage button on your own pages, put there by a bookmark
**Decided** (the direction). Sai, 2026-12-19: "If someone's run backstage before, it could sit as a small FAB to trigger backstage on that page?", then in a dialog: "Browser bookmark button (Recommended)" for how it gets onto the page, and "Open this page in Backstage (Recommended)" for what pressing does. Built, not released: shown first (§6.1).
- **What it does.** `http://127.0.0.1:<daemon port>/fab` holds one bookmark. Pressed on a page of your app that runs on this computer, it puts a 44 px round button at the bottom right. Pressing the button opens a Backstage tab (the same named tab each time) on the chat of the project that runs that page, with the canvas on that very page, query string included. Pressing the bookmark again removes the button. Nothing is added to the project (§4.1: it works in any project).
- **Agent call: "has run Backstage before" means the daemon is running and Backstage is on for that project.** The page is matched to a project by the port of its app. If nothing matches, or the page is not on this computer, the button stays and says why in a sentence; it never opens another project's chat. If the daemon is not running the bookmark says so (it cannot start it).
- **Agent call: no request leaves, nothing is asked.** The bookmark loads a script from `127.0.0.1` (§5.1, §5.2); the button sends nothing, it only opens an address written into it when it loaded. It opens a screen and changes nothing, so no pairing is needed to show it (§5.3). A page's own address is never treated as an instruction (§5.4): the path is accepted only if it starts with a single `/`.
- **Agent call: the button's look.** It sits on your page, outside the theme, so it uses the page's own light or dark colours (system colours, no new theme values, §1.2) and a plain shadow, with focus ring, reduced motion respected, and a name for screen readers. It does not appear inside a frame, so never inside Backstage's own canvas.
- **Agent call: the bookmark page is plain.** `/fab` is a static page with three steps, not part of the React screen, and is not linked from the screen (§1.5: no unrequested button). Say if you want a link to it from the screen or from the `/backstage` message.
- **Agent call: counted** on the Usage page as "The Backstage button put on one of your own pages" (loads, not presses).
- **Also:** the screen takes `?page=/path` on its address once, to start the canvas there, and tidies the address afterwards.
- **Not tried:** pages that block outside scripts (a strict content security policy) will say Backstage could not be reached; Safari may refuse a script from `127.0.0.1` on an https page; a project run on two ports.
- **Proof.** `test/fab.mjs` (19 checks): the bookmark page, the button appears and has a name and size and place, the keyboard reaches it, pressing opens Backstage on the right chat and page, the address is tidied, the bookmark again removes it; other hosts, other projects, a path that tries to leave, frames and an unreachable script are handled.
- **Reversible:** `plugin/lib/fab.mjs`, the `/fab` routes in `daemon.mjs`, the `fab` line in `usage.mjs`, the `asked` lines in `useLiveApp.ts`, `test/fab.mjs`.

### A QA mode for the screen: `npm run qa` shows the screen inside a Backstage, and reloads on every save
**Decided** (the direction). Sai, 2026-12-19: "We need a QA mode to polish the shell - so maybe a way to get into critiquing the shell inside an instance of backstage ... see changes instantly before release", then "make sure the npm run qa works and is added part of the scripts". Built, not released: shown first (§6.1).
- **What it does.** `npm run qa` (from the top of the repository or from `screen/`; `npm run qa 47930` for another port) starts two rehearsal instances from the working tree: the screen alone (port + 1, with its sample shop), and a Backstage whose canvas shows that screen as its app (the port itself). Spotlight, Measure, X-ray, Tokens and Snap then work on the screen. Saving a file under `screen/` rebuilds and reloads both with no refresh; a build that fails keeps the last good screen and says so in plain words at the foot of the page. Ctrl+C stops both.
- **Agent call: a developer tool, not a button (§1.5).** Nothing shows in the shipped screen. The reload and the failed-build notice exist only when `BACKSTAGE_QA=1`.
- **Agent call: builds go to `.context/qa/screen/`**, not `plugin/lib/screen/`, so the installed Backstage and the committed build are untouched. `npm run build` is still run before a commit (§1.10).
- **Agent call: one exemption to the rule that Backstage never frames a Backstage.** The daemon refuses to frame another Backstage as the app. In QA only, the single port named by `BACKSTAGE_QA_APP_PORT` is allowed, so the nested screen can be framed.
- **Agent call: notes from the nested screen** go where notes from any rehearsal go (the installed Backstage as usual); the QA instance is for looking and critiquing, not for sending real work.
- **Agent call: the root `package.json`.** It is the untracked Next demo project's file; I added `qa` and `design` pass-through scripts to it so they work from the top of this worktree. Whether that file ships with the release is Open (see below).
- **Decided: the design system is in QA mode too.** Sai, 2026-12-19: "Am I also able to qa the design system itself? Shouldn't that also be allowed?" The design-system page is built beside the screen and served by the shell under test at `/design-system/` (QA only), so it opens in the canvas of the critiquing Backstage (type it in the address bar) or alone, with Measure, X-ray and Tokens, and reloads on every save. `npm run design` is unchanged. A failed build of either keeps its last good version and says so.
- **Also in this batch:** the "/" list shows six rows and scrolls (Sai: "maybe let's show 5 or 6").
- **Proof.** `test/qa.mjs` (15 checks, including the design system opening in the canvas and reloading on a save): both scripts exist, both instances start and print two links, the canvas shows the screen with its note box, an edit to `Comment.tsx` reloads both with no refresh in under 8 s, a failing build keeps the last good screen with the plain-words notice, a mended build clears it, no page errors, `plugin/lib/screen/` unchanged, stopping stops both.
- **Reversible:** `screen/qa.mjs`, the `qa` scripts, the `QA` lines in `plugin/lib/daemon.mjs`, the `BACKSTAGE_QA_TARGET` lines in `test/demo.mjs`, `test/qa.mjs`.
- **Open:** does the root `package.json` ship with the release, so `npm run qa` works from the main checkout? Otherwise the scripts live in `screen/` only. Also: `test/design-find.mjs` fails at "not this one" on this tree since `Design.tsx` gained the other chat's Jev edits; not mine, not fixed here.

### A "/" list in the note box offers every installed skill, inside the sentence
**Decided** (the direction). Sai, 2026-12-19, in a dialog ("In the Backstage note box"), after: "maybe enabling all skills that are available on the local machine? like if i type slash emil-design-foundations, then it should show up as a skill", then "skills should show inline in a sentence". Built, not released: shown first (§6.1). Needs no Jev.
- **What it does.** Typing `/` in the note box lists the skills found on this computer, narrowed as you type, with one line each on what it is for. Choosing one completes its name in the sentence ("make it calmer with /emil-design-foundations"), marked where it stands. Any `/name` in the sentence that is an installed skill goes with the note, up to five, and the agent is told to load it by name with the Skill tool.
- **Agent call: where skills are read from.** Folders only: this project's `.claude/skills` and `.agents/skills`, then `~/.claude/skills` and `~/.agents/skills`, then installed plugins (as `plugin:skill`, newest version of each). Nothing is fetched. Skills built into Claude Code itself are not files, so they are not listed. A project's skill hides a personal one of the same name.
- **Agent call: names only to the agent.** The note carries the skill's name; its description stays on this computer (§5.4: the agent is told only a name that was installed when the note was sent, and a made-up name is dropped by the daemon). Counted as "A note with a skill picked from the / list".
- **Agent call: the placeholder.** "What needs fixing? Type / to pick a skill." A new feature with no other way to find it.
- **Proof.** The "skills from the / list" section of `test/snap.mjs`: the list narrows, Escape keeps the words, a bare `/` lists personal, project and plugin skills (not an old plugin version), Enter completes in place, only the skill is marked and wraps as the box does, the sentence goes as typed, the agent is told the name and none of the skill's text, a made-up or repeated name is dropped.
- **Reversible:** `plugin/lib/skills.mjs`, `/api/skills` and the `skills` lines in `daemon.mjs` and `steer.mjs`; the Autocomplete field and the marked-words layer in `Comment.tsx` and `screen.css`.

### Keyboard shortcuts for the screen's actions: a letter is a tool, Shift and a letter opens a panel
**Agent call.** Sai, 2026-12-19: "Let's have keyboard shortcuts for actions as well." The direction is Sai's; the keys and when they work are mine. Built, not released and not committed: shown first (§6.1).
- **The keys.** Tools, a letter on its own: C write a note, P point, M measure, X X-ray, T tokens, S snap, V record, I screenshot. Panels, Shift and a letter: D Draft, S Ship, M Models, U Usage, A Agents, Q waiting requests. 1, 2, 3 for Live, Changed regions and Before and after; E expands the canvas; ? lists them all. A and R (an edit waiting for your OK), H and V (guides while measuring), the arrows, Space and Escape are as they were and are handled first.
- **Why these.** One rule to remember (a letter is a tool, Shift is a panel) over keys that each have a reason; the letters that were already taken keep their meaning. Change a key in one place, `screen/src/shortcuts.ts`.
- **How.** A key presses the button with that id, as a click would: one way for each action, and a disabled button stays disabled. Ignored while typing, with Ctrl, Cmd or Alt held, and (a letter on its own) while a panel other than the note box is open. `Keys.tsx` is the list, in the kit's Dialog in the document dialog's look, reading the same table. Each button also says its key to a screen reader (`aria-keyshortcuts`). Counted on the Usage page as one feature, "A keyboard shortcut pressed".
- **Agent call: no key for Release now,** so a request held as hard to undo (the Jev check, above) can only go by a deliberate press, not a stray key. Also none for Stop the run, the device widths, or the design system chip.
- **Not done.** A hover tip does not show the key (the list and the screen reader attribute do). No setting to turn keys off or change them from the screen. Keyboard layouts where Shift and a letter print something else, and the Option key on a Mac, were not tried. The list is long enough to scroll in a short window.
- **Proof.** `node test/keys.mjs` (19 checks, in the real screen; shown to fail when the panel rule was removed), then `design-find` 13, `jev` 44, `jev-design` 13, `usage` 38, `steer` 134, `any-project` 33 and `snap` 151 all pass, and `npm run typecheck` in `screen/` is clean. Picture: `.context/keys-shots/list.png`.
- **Reversible:** delete `screen/src/shortcuts.ts` and `Keys.tsx`; in `App.tsx` remove the `Keys` import, `help` state, the `?` and table block in the key handler, and the `aria-keyshortcuts` effect; remove `shortcut` from `plugin/lib/usage.mjs`.
- **Touches:** §1.4 (the kit's Dialog; no new component), §1.5 (the list is the only addition, and no new button), §3.3, §6.1.

### Jev decides which link is the design system: connected for you when it is sure, built and waiting for Sai's look
**Agent call.** The build of what Sai decided on 2026-12-19 ("Yeah, auto-connect when Jev is sure or manual connect", after the dialog logged below). Not released and not committed (§6.1). Needs `/backstage jev on` in the project.
- **What it does.** Links in the running app with an unusual name are now collected as well (names or addresses holding tokens, theme, brand, components, patterns, primitives, foundations, kitchen-sink, playground, kit, dls or design). Where Jev is on, each is judged by Jev through the daemon (`POST /design/judge`, a paired screen only). Sure: connected, with a notice (the existing `say`) and a line in the design system panel, "Connected for you because Jev was sure this is your design system. Remove the link if it is not." Fairly sure: offered with one click, as before. Unlikely: left alone. Without Jev, only the plainly named links are offered, exactly as before.
- **Agent call: the lines.** 0.7 and 0.5, `CONNECT_AT` and `SUGGEST_AT` in `plugin/lib/jev.mjs`. Not 0.9: no link reached it in the benchmark. O-18 stays Open until Sai confirms the line.
- **Agent call: what is sent.** This widens the earlier entry's "the same ones Backstage already finds": up to 10 links of the app's own address, 40 characters of words and 40 of address each, never a page's contents. A hostile label is cut at 40 characters and never reaches the agent (§5.4).
- **Agent call: it cannot be overruled by a guess.** A link is marked "connected for you" only if the daemon itself just judged that link as sure; the mark is kept with the project and cleared when the link is changed or removed, by the screen or by `/backstage design`. With Jev on, Remove the link also remembers "not this one" in that browser, so Jev does not connect it again; with Jev off it brings the suggestion back, as before.
- **Found while building.** The first version of the daemon forgot the links it had judged sure whenever a later judging had other candidates; and the in-page net kept only 3 unusual names, so a fourth in a nav was never asked about. Both fixed; both would have shown up in a real app.
- **Proof.** `node test/jev.mjs` (44 checks, 14 of them on this) and the new `node test/jev-design.mjs` (13, in the real screen: connected, noticed, asked once each, removal sticks across a reload); the second was shown to fail with the remembering line taken out. `design-find`, `usage`, `steer`, `any-project` and `snap` pass; `design-find` is the proof that nothing changes with Jev off. Pictures in `.context/jev-shots/`.
- **Not checked.** A call to the real TypeSafe service from the plugin (only the benchmark has made one). Links from real apps, in other languages, or with no words. A phone width. The 0.7 line, which comes from 48 made-up links.
- **Not done.** Route files in the project are still found by the four plain names only. "Not this one" is remembered in the browser, so a second browser can connect a link that was removed in the first.
- **Reversible:** `/backstage jev off`, or remove `designVerdict` in `plugin/lib/jev.mjs`; `/design/judge`, `sure` and `auto` in `plugin/lib/daemon.mjs`; `WIDE` in `plugin/lib/live.mjs`; the judging in `screen/src/Design.tsx`; `designAll` in `screen/src/useLiveApp.ts`; `designAuto` in `common.mjs` and `cli.mjs`.
- **Touches:** §4.1, §5.4, §6.1, §1.4 (reuses the notice, adds no component), §1.5; follows "Jev says how sure a page is a design system".

### Jev reads a design system page well from its link, but never as sure as 0.9
**Agent call.** A measurement for the entry above, nothing built. `.context/jev-bench/bench3.mjs`, results in `results3.json` (not committed; key from `.env.local`, never printed). 48 links made up from common conventions, not from one app (§4.1): 24 design system pages (14 with unusual names such as /foundations, /kitchen-sink, /dls) and 24 that are not, 12 of those look-alikes (API tokens, a shop's Components, a Press kit, a brand of goods). The labels are my reading, not Sai's ruling. Only a link's words and address, 40 characters each, went to TypeSafe.
- **Result.** Found: today's four names 6 of 24 (none of the 14 unusual ones); a longer list of names 21 of 24, but wrongly yes to 10 of the 12 look-alikes; Jev at 0.5 or more 23 of 24 with no wrong yes. About 208 ms and 344 tokens a call.
- **The lines.** No link scored 0.9: the highest was 0.89, so the 0.9 line in the entry above would connect nothing and suggest everything. The best look-alike scored 0.37 and the best not-a-page 0.48; the lowest real page 0.49. At 0.7 or more: 16 real pages, 0 wrong; at 0.8: 10, 0 wrong. Those cut-offs are read off these same 48 cases, so they are optimistic.
- **Not measured.** Links from real apps, in other languages, or with the words missing. A wrong connect made in earnest, which is the cost the 2026-12-18 entry was about.
- **Reversible:** nothing is built; the question is Open as O-18.

### Jev says how sure a page is a design system: connect it when sure, suggest it when not
**Decided.** Sai, 2026-12-19, in a dialog that named the 2026-12-18 choice of one click, picked "Auto-connect only when Jev is sure". **Supersedes** "Backstage suggests your design system, and one click connects it" (2026-12-18), only in its choice of one click over connecting automatically, and only for a page Jev is sure of. Everything else in that entry stands: where Backstage looks, only the app's own links, "Not this one" remembered, and the agent opens the page, not Backstage.
- **Agent call: the lines.** Jev at 0.9 or more: connected, with the chip saying so and one press to undo. At 0.5 up to 0.9: suggested, one click, as today. Below 0.5: nothing. The two numbers are mine (0.5 is the line used for "hard to undo"); change them in one place once there is a measurement.
- **Agent call: what is sent.** Only where `/backstage jev on` is set, and only the names of the links and route files (the same ones Backstage already finds, cut to 40 characters), never what is on a page. A page's words cannot instruct the agent through this: Jev answers with a chance, not text (§5.4).
- **Not built.** Nothing is measured yet, so nothing is built (§6.3): the benchmark comes first, and if Jev is no better than plain name rules the answer to Sai is that, with the numbers.
- **Touches:** §4.1 (no per-project tuning), §5.4, §6.1; supersedes the 2026-12-18 entry named above.

### The check for "hard to undo" is built and waits for Sai's look; two wording calls
**Agent call.** Built on the 2026-12-19 decision that brings Jev in; not released and not committed (§6.1). Slice 1 of the order logged there.
- **What it does.** With `/backstage jev on` in a project, each request sent from the screen is asked about once (`plugin/lib/jev.mjs`). A request read as hard to undo, by Jev at 0.5 or more or by the local rules when Jev cannot answer, is held with a line saying so. A finish does not hand it over; only Release now does, and marking it "cannot wait" does not get round that. Combine keeps the mark, Take apart gives each note back its own. Jev answers only that one question; the lane is not asked for, because nothing reads it yet.
- **Agent call: wording.** On the request: "May be hard to undo, so it waits for you", in the same muted line as "With a picture". The queue's footer gains "One that may be hard to undo goes only when you press Release now." only while such a request is waiting, because "These go together … when the work in progress is finished" would otherwise be untrue for it. No new component and no new button (§1.4, §1.5).
- **Proof.** `node test/jev.mjs` (30 checks: the client against a stand-in for TypeSafe, then a real daemon), also shown to fail with the hand-over line removed; `test/steer.mjs`, `test/usage.mjs`, `test/any-project.mjs`, `test/snap.mjs`, `npm run typecheck` in `screen/`, and a rebuilt `plugin/lib/screen/`. Pictures: `.context/jev-queue-dark.png` and `.context/jev-queue-light.png`.
- **Not checked.** A call to the real TypeSafe service from the plugin: every test used a stand-in, and the plugin was never given a key. The 8 of 8 caught and 2 of 42 false alarms come from the 2026-12-19 benchmark, not from this code. A phone or tablet width of the queue.
- **Reversible:** `/backstage jev off`, or remove `plugin/lib/jev.mjs` and its call sites: `read` in the `/note` route of `daemon.mjs`; `hard` and the `releaseNext` filter in `steer.mjs`; the `jev` command in `cli.mjs`; `jev` in `wsConfig`; `hard` in `Queue.tsx` and `story.ts`; `jev_hard` in `usage.mjs`.
- **Touches:** §3.3, §6.1, §6.4; follows "Jev is brought into Backstage, starting with a check on each request, off by default".

### Jev is brought into Backstage, starting with a check on each request, off by default
**Decided** (that Jev comes in, for the judgments where it fits). Sai, 2026-12-19: "I think I agree with where jev fits, let's bring this in." Resolves O-16 and O-17. Built, not released: shown first (§6.1).
- **Agent call: the order.** (1) A check on each request for whether it may be hard to undo, in this change. (2) A lane for each request, once a lane is shown to save time or money on real tasks; it was not measured on 2026-12-19. (3) A suggestion of which waiting requests belong together. (4) A classifier for the decision log and contracts (is a message a clause, Decided, an Agent call, Open or nothing; which clauses an edit touches), only after a spike on Sai's real messages, because a choice among 26 clauses was not tested. Jev never marks anything Decided and never edits a past entry (§6.4, §6.2).
- **Agent call: what is sent, and when.** Off until Sai runs `/backstage jev on` in a project. Only the words of a request (500 characters at most) go to TypeSafe: no files, pictures, chat history, paths or page text. The key is read from `TYPESAFE_API_KEY` or a file named `jev.key` in Backstage's own folder, never from the project's files, and is never printed. When Jev is off, has no key, takes over 2 seconds or fails, plain local rules decide instead.
- **Agent call: what "hard to undo" does.** A request Jev (at 0.5 or more) or the local rules read as hard to undo does not go with the finish hand-over. It waits in the queue with a line saying why, until Sai presses Release now (§3.3). Measured on 50 requests: 8 of 8 caught, 2 of 42 false alarms (a request that only mentions a release or an install).
- **Reversible:** `/backstage jev off`, or delete `plugin/lib/jev.mjs` and its three call sites (`/note` in `daemon.mjs`, `releaseNext` in `steer.mjs`, the `jev` command in `cli.mjs`).
- **Touches:** §3.3, §5.2 (in spirit: its words cover the screenshot browser, not this), §6.1, §6.3, §6.4. No clause is amended or added; a clause for what may leave this machine is Sai's to ask for.

### A benchmark of Jev routing requests, on how we worked today
**Agent call.** Sai, 2026-12-19: "All set, choices made [by] jev to smartly route work. Let's run a test and benchmark based on how we work today." A spike only: nothing in the plugin calls Jev, and O-16 stays Open on whether Backstage ships it (§6.3). Scratch code and results are in `.context/jev-bench/` (not committed); the key is read from `.env.local` and never printed.
- **What was run.** 36 requests (28 are Sai's own words from today, with names, paths and links taken out; 8 made up to cover lanes today had few of) and 14 fresh ones written before the second wording was tried. Each went to Jev as one Choice (five lanes: quick, build, deep, careful, talk) and one Noul (could it be irreversible). The "right" lane is my reading, not Sai's ruling. Only request wording was sent to TypeSafe: no files, pictures, chat history or personal details.
- **Result.** On the 36: Jev right on 72%, plain code rules 64%, always "build" 33%. A reworded set of lane descriptions reached 81%, but it was tuned on those same 36, so that figure is optimistic. On the 14 fresh: 93% both ways (cleaner than real messages, so also optimistic). When Jev was at least 0.8 sure it was right 83% to 100% of the time, and 95% at 0.9 or more. Irreversible: 4 to 5 of 5 caught, 6% false alarms. About 220 ms and 690 tokens a call.
- **Where it fails.** Real messages that lean on what was on screen or just said ("Can these also be utility buttons?", "Let us do the whole batch", "Can you pick up where the model last left off?") read as talk or build, because Jev sees only the sentence. A policy of "trust Jev when 0.8 sure, else build, stop for approval if it may be irreversible" missed no careful request and stopped for approval needlessly on 4 of 36.
- **Not measured.** Whether a lane saves time or money, because no agent was run on the lanes. The lane-to-model mapping was not tried.

### The theme gains Listbox, Select with a filter and Password field; Usage has a header button; a combined request can be taken apart
**Decided** (the three directions). Sai, 2026-12-19, answering three questions: "yes to all these questions: Should the theme gain Listbox, Filter dropdown and Password field? Should the Usage page get a header button? Should a combined request be un-combinable?" Built, not released: shown first (§6.1). Supersedes the open question at the end of "The design system behaves as ui-sdk's components do" (should the theme gain them), the 0.0.58 choice that the Usage page has no link from the screen, and "the numbers given up by combining are not handed out again" for a combined request that is taken apart.
- **Theme parts.** Listbox, Select with a filter (`Select.FilterProvider`, `Select.Input`, `Select.Empty`, `Select.Clear`) and Password field (`Group`, `Input`, `Toggle`) are in the system. Pages for each are under Controls in the design system, with light and dark pictures. **Agent call: they borrow existing looks.** The theme has no part ids for them, and §1.2 says no value is invented, so Listbox wears the Select popup and options, the filter field and password group wear the Input look, and the toggle and clear buttons are ghost Buttons. If Sai wants them to have looks of their own, that is a theme change, which is Sai's to make. They are previews in Base UI 1.10: their API may change.
- **Usage button.** A **Usage** button sits in the screen's header, beside Models and Agents, and opens `/usage` in a new tab so the live screen stays where it was. One press, no menu. **Agent call: a new tab** (a link), so it works the same from the demo and the preview, and nothing is lost on the screen. Opening it from the screen is counted as "Usage opened" (the closed list in `usage.mjs` now has 29 names).
- **Take apart.** A combined request in the queue has a **Take apart** button. Each note comes back as its own waiting request with the number it had (REQ-n kept, so §3.2 holds), in the place the combined one held, with its picture, measurements and the part of the page it was about. It can be combined again. **Agent call: the old numbers come back**, rather than new ones, because a combined request records them and a person reading the log will look for them. Counted as "A combined request taken apart".
- **Proof.** `test/steer.mjs` (refused unpaired, refused when it was never combined, numbers and order restored, can be combined again), `test/snap.mjs` (the button on the real screen, the queue still fits, the Usage button opens the page beside the screen), `test/usage.mjs` (both are counted, only from a paired screen) and `test/ui-sdk.mjs` (listbox keys, the filter, the password toggle).
- **Reversible:** `split` in `plugin/lib/steer.mjs` and `/note/split` in `daemon.mjs`; the button in `Queue.tsx` and `App.tsx`; the three parts in `consumer.tsx` (and `Eye`, `EyeOff` in `control-icons.tsx` and `icon.tsx`, the `.themed-password` rules in `styles.css`).

### Combine, the update notice, Screenshot, the snap fix, Usage and the ui-sdk behaviour are released together
**Decided.** Sai, 2026-12-19, after the pictures and the live rehearsal: "let's do the whole 0.0.57 batch, please and thank you!" Released as 0.0.58-m0.54, not 0.0.57: another chat had released the tidied helper view as 0.0.57-m0.53 in between, so that number was taken. In it: waiting requests can be combined, the open screen offers Update when a newer Backstage is installed, the Screenshot button, the snap number landing on its section at phone and tablet width, the Usage page and `/backstage usage`, the design system's ui-sdk behaviour, and Base UI 1.10.0. Not in it, still in the folder: the Next.js app at the root, the ui-sdk skill files and the `AGENTS.md` lines (nobody asked for those to be released), and the browser spike (O-14).

### The tidied helper view is released
**Decided.** Sai, 2026-12-19, in a dialog after the before and after and the rehearsal: "Install it (Recommended)". Released as 0.0.57-m0.53, on its own: the other work under way in the same folder is not in it. Asked in the same dialog whether helpers' reading should fold into one line as Claude's does, Sai gave no answer: it is not built.

### The design system behaves as ui-sdk's components do, on Base UI 1.10.0
**Decided** (the direction). Sai, 2026-12-19: "also audit out component behaviour against ui sdk. let's make sure it's in line with what ui sdk should have. Apply this to the design system first which should then change all instances on Backstage." Then: "base ui has been upgraded to 1.10.0 - let's please normalise all our components with the new version, thanks. Bring those in :)". The system is changed, not the use sites. Built, not released: shown first (§6.1).
- **How it was audited.** ui-sdk's own components (already installed in the folder's root Next.js app, by the "ui-sdk setup" chat) were rendered beside the system's, and the same keys and presses were run on both in a real browser, for 17 controls: Button, Toggle, ToggleGroup, Checkbox, Radio, Popover, Dialog, AlertDialog, Tooltip, Tabs, Slider, Progress, Collapsible, Input, Select, Autocomplete, ScrollArea. The docs were read for what ui-sdk promises (keys, focus, ARIA, dismissal). Most of it already matched, because the system is Base UI with the theme on it.
- **Four differences, now set in the system** (`screen/components/graphical/components/library/`): Tabs select the tab an arrow key reaches (`activateOnFocus`), where Base UI only moved focus; Dialog and AlertDialog carry `aria-modal`; Autocomplete keeps the typed text when Escape shuts the list, where Base UI emptied the field on a second Escape; a Tooltip has the `tooltip` role and its trigger points at it while it is open.
- **Agent call: the tooltip is linked only while open.** ui-sdk keeps every tip in the page, hidden, so a trigger is described before it is focused. Doing that for each of the timeline's dots would put every tip in the page at once, and each dot's own label already carries the same words, so the system links the tip only while it is open. An icon-only trigger still needs its own `aria-label`.
- **Agent call: not changed.** Where ui-sdk differs only in how it is built (a native button for a checkbox where Base UI uses a span with the role; ids; `aria-label` against `aria-labelledby`; which of `html` or `body` gets the scroll lock) nothing a person or a screen reader meets differs, so nothing was changed. `Dialog` and `AlertDialog` are marked modal by default; a Dialog with `modal={false}` has to pass `aria-modal={false}`.
- **Base UI 1.9.0 to 1.10.0** in `screen/` (`@base-ui/react` and the packages it uses; lockfile updated). Nothing in the system needed changing for it. It adds three components the system does not wrap: Listbox (preview), Filter dropdown and Password field. The theme has no part ids for them, and §1.2 says a missing choice is reported, not invented, so they are not wrapped. Nothing on the screen uses them. Open: should the system's theme gain them?
- **Not changed, from ui-sdk's own docs.** The system has no equivalent of ui-sdk's `pending` Button, `deselectable` toggle groups or the controller objects. Those are features, not behaviour a use site meets today.
- **Proof.** `test/ui-sdk.mjs` (48 checks: the system's controls alone, with the keys, focus and names ui-sdk documents, on 1.10.0); every earlier screen suite rerun on 1.10.0 (see the report).
- **Reversible:** the wrappers in `primitives.tsx` (`DialogPopup`, `AlertDialogPopup`, `AutocompleteInput`, `TooltipRoot`, `TooltipTrigger`, `TooltipPopup`) and `activateOnFocus` in `tabs.tsx`; the Base UI line in `screen/package.json` and its lockfile.

### Helpers in the log: one edge for all of them, chips in blocks, even bends
**Agent call.** Sai, 2026-12-19, on a picture of the log with three helpers at work: "deploying multi agents looks really good, however, we need to make this view look visually nice too". That it should look better is Sai's; what was changed is mine. Built, not released: shown first (§6.1).
- **Two text edges.** Each helper's lines used to step in further than the last, so three helpers made four edges. Now Claude's lines start at one edge and every helper's at a second. The thread and the name say which helper it is. This replaces "each thread is indented", an agent's choice from 0.0.15 that was never logged.
- **Chips hang.** A second row of chips starts under the first chip, not under the name. A chip longer than 24 letters (a helper's task) gets a row of its own.
- **Rows.** A line's first row is 24 pixels (`--row`), and its dot sits in the middle of it, also when the words wrap.
- **Threads.** A thread leaves the main line and returns to it in the same even bend. Helpers' threads are one grey (`--neutral-4`); the main line is a step stronger (`--neutral-5`).
- **Wording.** Where work goes to one of several helpers, the line names it: "Claude handed work to Helper 2". One helper by itself is still "a helper", and several handed over together are still "3 helpers".
- **Not done: colour per helper.** The theme has one accent colour, so there is nothing to tell helpers apart by without inventing values (§1.2). **Not done: a lighter weight for helper names.** In this theme medium and heavy are the same weight (600), so it would change nothing.
- **Not changed.** The lines stay in the order things happened, helpers mixed together. Folding each helper's reading into one line, as Claude's is, would shorten the view a lot; that changes what the log shows, so it is Sai's call and is not built.
- **Proof.** `test/timeline.mjs`: helpers share one edge stepped in from Claude's, and every dot is level with its line. `test/words.mjs`: the naming.
- **Reversible:** `INDENT`, `ROW`, `BEND`, `LONG` and the `.chips` block in `screen/src/ActivityLog.tsx`; the `.trace` rules in `screen/src/screen.css`; the `handed` line in `screen/src/activity.ts`; "Activity log: threads" in `screen/DESIGN.md`.

### Backstage counts how much each feature is used, on this computer, and shows it on a Usage page
**Decided** (the direction). Sai, 2026-12-19: "let's look at tracking features - how much they're used (overused or underused) - to make informed decisions. I want this to sit somewhere where I can track and access." Asked in a dialog where the counts should live, Sai chose "A page on this computer (Recommended)", and asked whose use is counted, "This computer only (Recommended)". The other answers (a Notion page, a plain file, other people's installs) were offered and not chosen. Built, not released: shown first (§6.1).
- **What is kept.** A name from a closed list of 27 features, and a count for each day (`plugin/lib/usage.mjs`, in `usage.json` in Backstage's own folder). Nothing else can get in: a name not on the list is refused. Never what anyone wrote, which page or file, which chat, a picture or the pairing key. 400 days are kept.
- **What is counted.** Notes (sent, about a pointed spot, with a picture, with measurements, with a recording, Spotlight), pictures (Snap, Record, Screenshot), the tools (Measure, X-ray, Tokens, Tablet or phone width), looking back (Changed regions, Before and after, timeline, History, which is the Draft button), the queue (opened, moved, released, combined), and the panels and buttons around the work (Ship, Models, Agents, Connect, Design system, Update).
- **Who counts it.** Backstage counts what it does itself: notes, snaps, recordings, screenshots, moves, releases, combines. The screen reports what only it sees: a tool turned on, a panel opened, the timeline played. A press that did nothing (a note refused, a combine that failed) is not counted. Turning something off, and closing a panel, are not counted.
- **Where to see it.** `http://127.0.0.1:47820/usage` (the same port as the screen), or `/backstage usage` in a chat, which prints the same as plain lines and gives the link. For each feature: the last 7 days, the last 30, the share of the month's use, all time, and when it was last used. Above them: what is used most, what was used before but not in the last 30 days, and what has never been used (named when six or fewer, counted when more). On the first days it says that is too few to judge by; two weeks is the line.
- **Agent call: overused and underused.** Sai's words. The page does not judge. It shows each feature's share of the month and greys out what is not used, and leaves "too much" and "too little" to Sai. A feature that is rarely pressed may be fine, and one that is pressed a lot may be pressed because it is in the way.
- **Agent call: paired screens only (§5.3).** A press reported by a screen that is not paired is refused, as every other action is, so Measure and X-ray used on an unpaired screen are not counted. In the rehearsal and in tests the counts go to the rehearsal's own folder.
- **Agent call: no link to the page from the screen.** Sai asked for somewhere to access it, and a command and an address are that. A button in the header would be a thing every user sees. Open: should there be one?
- **Not counted, and why.** Anything on the command line other than `/backstage usage` itself, because the command line has no record of a press. Counts before today: there are none, so the first weeks show less than the truth.
- **Open: contract.** "Backstage records only feature names and counts, never what someone wrote" is a rule worth a clause. It is not added, because clauses change only on Sai's instruction.
- **Proof.** `test/usage.mjs` (35 checks: the store with a held clock, what the daemon counts and refuses, nothing written reaches the file, the page and its width) and `test/snap.mjs` ("what was pressed was counted": the screen's own presses arrive, and none of the words that went with them).
- **Reversible:** `plugin/lib/usage.mjs`; its lines in `plugin/lib/daemon.mjs` (`usage.hit`, `/usage`, `/api/usage`) and `plugin/lib/cli.mjs`; `track` in `screen/src/useFeed.ts` and its calls in `App.tsx`, `Canvas.tsx`, `Update.tsx`; `screen/src/Usage.tsx` and its line in `main.tsx`; `.usage` in `screen/src/screen.css`.

### At phone and tablet width, the number on a snapped section sits on that section
**Agent call.** Sai, 2026-12-19, on a picture of a snapped chart with the numbered box drawn in empty space to its left: "it's snapped the correct section but the highlight shows up somewhere else. this needs to be fixed." That it is a fault is Sai's; the cause and the fix are mine. Built, not released: shown first (§6.1).
- **Cause.** A box dragged on the canvas is measured on the canvas, then turned into your app's own pixels, because at phone or tablet width the app is shown smaller than the canvas and centred in it. The picture was cut from the right place. The number was then drawn from those app pixels as if they were canvas pixels, so it landed left of and above where it was dragged. At desktop width the two are the same, so it never showed there.
- **Now.** The box is turned back into canvas pixels (`SnapMarks` in `screen/src/Snap.tsx`) with the same scale and offset it was turned with.
- **Agent call: at another width the number is hidden.** A section snapped at phone width has no place on a tablet-width canvas, so it is not drawn there, and is drawn again when the phone width is back. What the agent is told is unchanged: the region, in app pixels, with the width it was marked at.
- **Proof.** `test/snap.mjs`, three checks in the phone-width section: the number sits on the dragged area to within 3 pixels, is gone at tablet width, and is back at phone width. The same drag in the rehearsal gives a number that matches it to the pixel.
- **Reversible:** `SnapMarks` and its two props in `screen/src/Canvas.tsx`.

### A Screenshot button saves the whole page, with hover and focus as you left them
**Decided** (the direction). Sai, 2026-12-19: "what if we can take a screenshot of the whole page in whatever state I've had a component on, like hover, etc. would be awesome to set this up to share to clients as well." The how is mine. Built, not released: shown first (§6.1).
- **What it does.** A fourth button beside Measure, X-ray and Tokens, "Screenshot". One press saves a picture of the whole page, top to bottom, as a PNG named for the page and the day (`home-2026-12-19.png`), at twice the size. Backstage's own screen is not in it; the framework's development badge is left out as in every picture.
- **Holding a state.** Pressing a button outside your app takes the pointer away, and a picture has no pointer, so hover is lost. So the page remembers the thing the pointer last rested on (still for a quarter of a second) and what had focus. In the copy, those are marked and the page's own `:hover`, `:focus`, `:focus-visible` and `:focus-within` styles are made to match the marks. Nothing else about the copy changes: pictures for notes and recordings are not held.
- **Agent call: tips and menus that open on hover.** They close as the pointer leaves, before a button can be pressed. So the moment the pointer leaves, a copy is kept, and a Screenshot pressed within 30 seconds uses it. Longer ago, or after the pointer is back in the app, it takes a fresh copy.
- **Agent call: a file, not a link.** A link for a client would have to put the picture, or the page, somewhere off this computer. Backstage never sends your app anywhere (§5.1, §5.2), so the picture is a file you send yourself. Open: should there ever be a link, and where would it live?
- **Agent call: size.** Twice the size, and a page taller than 6000 pixels is cut there, so the file can be opened by anything.
- **Agent call: paired screens only (§5.3).** Same rule as Snap: the button is greyed out until the screen is paired.
- **Limits.** Hover is read from what the page's styles say; a hover effect done by script on every pointer move (a parallax, a cursor follower) is not held. The press state (`:active`) is not held. The picture is of the page at the width the canvas shows (desktop, tablet or phone). In a narrow window (the canvas under 560 pixels wide) the tools hide, and Screenshot with them: its icon beside them squeezed "Changed regions".
- **Proof.** `test/snap.mjs`, "a picture of the whole page, as you left it": saved name and size, whole height, the hovered block green and a hover tip open, nothing held when the pointer rested elsewhere, a focused field keeping its focus style.
- **Reversible:** `holding`, the `keep` branch of `copy`, and the pointer listeners in `plugin/lib/live.mjs`; `whole` in `plugin/lib/snap.mjs` and its branch of `/snap` in `plugin/lib/daemon.mjs`; `#page` and `screenshot` in `screen/src/Canvas.tsx`; `say` in `screen/src/Update.tsx`.

### Combine and the update notice wait for more work before they are released
**Decided.** Shown both again and asked whether to release them as 0.0.57, Sai, 2026-12-19: "I've got more tickets in the queue, let's action those first before releasing." Both stay built and uncommitted in the folder. No version bump, commit, merge or install until Sai says so after the further work (§6.1).

### The update notice sits at the top right, under the header's buttons
**Decided.** Supersedes the placement in "An open screen notices a newer Backstage and offers Update" (below), which had it at the top centre. Shown the pictures and asked whether to release, Sai chose "Change something first", then "Move the notice": to the top right, under the Draft, Ship and Models buttons, so it covers nothing in the header.
- **Agent call:** it measures where those buttons end and follows them when the header wraps or the page scrolls, and keeps clear of the window's edge on a narrow screen, where the buttons run past it.
- **What it covers now.** At 1440 wide, the right end of the request picker and the Activity and Summary switch, until it is answered. Nothing in the header.
- **Reversible:** `under` and `measure` in `screen/src/Update.tsx`.

### Waiting requests can be combined into one
**Decided** (the direction). Sai, 2026-12-19: "Combining queued messages? Ooft - that would be so helpful. So rearrage + combine. or select which queued messages to combine, then also be able to release." Asked in a dialog what combining should do, Sai chose "Merge into one request". Built, not released: shown first (§6.1).
- **On screen.** With more than one request waiting, each has a "Combine" tick box beside its Move and Release buttons. Tick two or more and a button reads "Combine 2 into one request". The result sits where the first of them sat, lists its notes as numbered lines under its REQ number, and says "2 notes combined". It can be moved, released, or combined again with another.
- **Numbers (§3.2).** The combined request keeps the first one's number. The other numbers are retired and never handed out again.
- **What the agent gets.** One request, told that it is "N notes the user combined into one request. Do them as one piece of work", with each note kept whole: its own page, its own pictures and measurements.
- **Agent call:** the wording; that order is the queue's order, not the order of ticking; that the stored words are the notes joined with " · ", as for notes that go together, with the numbered lines drawn only in the queue; that tick boxes appear only when more than one request waits; that only a paired screen can combine (§5.3).
- **Not built.** Taking a combined request apart again. Dragging to reorder (the arrows stay). Editing a waiting request's words. Sai did not ask for these.
- **Proof.** `test/steer.mjs` (eight checks: refused unpaired, refused for one or a stale one, order, number, moving, taking another in, what the agent is told, numbers not reused) and `test/snap.mjs` (six on screen, with mouse and keyboard).
- **Reversible:** `combine`, `partOf` and the `parts` branch of `deliver` in `plugin/lib/steer.mjs`; `/note/combine` in `plugin/lib/daemon.mjs`; the tick boxes and `#combine` in `screen/src/Queue.tsx`.

### An open screen notices a newer Backstage and offers Update
**Agent call.** Sai, 2026-12-19: "Once a new version is released, we need to have a listener for updates, then user clicks update - that reloads the browser." That it should exist is Sai's; how is mine. Built, not released: shown first (§6.1).
- **"Released" is read as installed on this computer.** The screen asks its own Backstage, on 127.0.0.1, which version is running. Nothing is asked of GitHub and nothing is fetched or installed (§5.1). Update reloads the page, no more.
- **How it notices.** The page is stamped with the version that served it. It asks `/health` every 30 seconds, and whenever the tab is looked at again. A different answer brings the notice.
- **The notice.** A sonner toast at the top centre: "A new version of Backstage is ready", an Update button, and a cross labelled "Not now". It stays until answered. "Not now" puts it away for that version in this tab; a later version brings it back. Top centre because the bottom corners hold Send and the timeline; at 1440 wide it covers the "add design system" chip until answered.
- **Limit.** A screen opened before this release has no listener, so the first update after this one still needs a reload by hand.
- **Proof.** `test/snap.mjs`, seven checks, with the running version faked in the browser.
- **Reversible:** `screen/src/Update.tsx` and its line in `main.tsx`; `.update` in `screen/src/screen.css`; the `backstage-version` stamp in `plugin/lib/daemon.mjs`.

### Toasts on the screen use sonner: an exception to §1.4
**Decided.** Sai, 2026-12-19: "let's user sonner for toasts". The design system has a Toast of its own, and §1.4 says the screen reuses the system's components, so Sai was asked in a dialog that named both, and chose "Sonner, as an exception". §1.4 now carries that exception, and the register in `contracts.md` has the row. It covers toasts only, and they must still be styled with the theme's tokens (§1.2, §1.3). Sonner is a new package in `screen/`.

### Everything waiting in the folder is released together
**Decided.** Sai, 2026-12-19: "Wait until other agents finish, and make sure oyu gather everything the other chats are doing before you release." Once every chat had stopped, in a dialog after the pictures and a rehearsal of the combined folder: "Release all of it (Recommended)", and for the kit and the design-system page, "Yes, commit the source (Recommended)". Released as 0.0.56-m0.52. In it: the edits-only timeline, the before and after on "#" pages, numbered snapped sections with their own notes, the "design system found" chip, asking about a token from the held X-ray card, and the kit with its design-system page (source only; the installed screen does not use them). Not in it, still in the folder: the browser spike (O-14), the Next.js app at the folder's root with its `AGENTS.md` lines, and the ui-sdk skill files. Nobody asked for those to be released.

### The queue going together, and short waits, are released
**Decided.** Sai, 2026-12-19, in a dialog after the pictures and the demo: "Install it (Recommended)". Released as 0.0.55-m0.51, on its own: the other work under way in the same folder is not in it.

### A design-system page, opened with one command, laid out like Studio
**Decided.** Sai, 2026-12-19, in a dialog, asked for "a design-system page that I can access to audit components". Asked where, Sai chose "Standalone page, one command", so the shipped screen and `plugin/lib/screen/` are not touched. Asked what to check, Sai chose "Every variant and state, should look exactly like https://studio.hoplite.sh". Built in `screen/design/`, opened with `npm run design` in `screen/`, which serves it on 127.0.0.1 only. It has Studio's frame (sidebar of groups, a ⌘K page finder, Light/Dark/Auto, a dotted canvas per demo with its code and a Copy button) and 23 pages: the system's colours, type, spacing and radii; its controls; and the kit. Built, not released; shown first (§6.1).

### The design page copies Studio's layout, not its colours or code
**Agent call.** "Exactly like" was read as the layout and structure, from the pictures taken before Studio's firewall began challenging page loads. Colours, type and corners are this system's, because Sai's earlier call was to "flavour it to have our bits". Hover and focus are forced for Button and Input by handing the control its own themed style for that state; the other controls show the states their props allow, and say so.

### Kit pieces must not depend on a screen-only variable
**Agent call.** `--btn` is defined only inside the screen's token panel (`.tokens`), so kit styles that used it silently did nothing elsewhere. The kit now uses theme tokens (`--space-xl`), and `InputGroup`'s buttons are `GroupAction`s, which pass their size as `style`, because a Button's inline padding beats any stylesheet rule.

### How the queue goes together, and how Claude is asked to wait
**Agent call.** The two directions are Sai's (below: "When Claude finishes, it gets everything waiting, together" and "Long waits: Claude is asked to wait in short steps"). How they are built is mine. Built, not released: shown first (§6.1).
- **At a finish.** Every note waiting goes to the agent in one handover, in the queue's order (yours, if you moved any), each with its own REQ number. The agent is told how many there are and to do them all, in that order, and to say in one line each what changed. One note waiting by itself goes as before.
- **Release now is unchanged.** It still sends that one note into the work in progress, by itself. If it has not landed when the agent finishes, it lands then, alone, and the rest follow together at the next finish.
- **One handover per finish.** The fix of 0.0.54 stays: the hook that hands over at a finish goes first; the listening hook gets the queue only when that one said nothing. Either way it is the whole queue, once.
- **On screen (§3.2).** Notes handed over together are one request on the timeline and in the picker. It carries every number: "Working on REQ-4 to REQ-6", "REQ-4 and REQ-5" for two, a list when you had reordered them. Its words are the notes joined with " · ". The queue's last line reads "These go together, in this order, when the work in progress is finished. Release now sends one in straight away."
- **Old records read as before.** Notes handed over one by one, minutes apart, are still a request each. Only notes handed over within a second of each other are joined.
- **Short waits.** One sentence in the standing instructions every chat gets: a note can only reach the agent between its steps, so when something slow needs waiting for, wait in steps of a minute or less. It is a request to the agent, not a limit Backstage enforces: an agent that ignores it still makes a note wait. A chat already running gets the sentence with its next note, or when it is next started.
- **Not done.** The before picture for a batch is of the first note's page only; notes about other pages in the same batch do not get their own. Backstage running a quiet chat itself still says "a comment … is waiting" when several are.
- **Proof.** `test/steer.mjs` (the handover, both hooks in either order, a listener, the grouping, the sentence) and `test/snap.mjs` (the queue's line and "Working on REQ-a to REQ-c" on screen).
- **Reversible:** `releaseNext`, `NEXT`, `IDLE` and the sentence in `brief` in `plugin/lib/steer.mjs`; `together` and `SAME` in `plugin/lib/turns.mjs`; `tags` in `screen/src/Queue.tsx`.

### In an app that keeps its pages after a "#", the before and after are of the page you asked about
**Agent call.** Sai, 2026-12-19, on a picture of the timeline reading "A change on Home": "for some reason only the root page shows up in the before and after." That it is a fault is Sai's; the cause and the fix are mine. Built, not released: shown first (§6.1).
- **Cause.** Sai's app keeps its pages after a "#" (`localhost:5173/#/ux/design-system`). A note sent from Backstage recorded its page without that part, so every note was "about /", and the request it began was photographed on "/". The screen read a picture's page the same way, so every change was named "Home".
- **Now.** A page is its path and, when the app has one, its "#" route (`plugin/lib/page.mjs`, used by the daemon and the screen). A note keeps it, whether typed, pointed, measured, X-rayed or snapped; the agent is told it ("path /#/pricing"); the before and after are taken there; and the timeline and the Screens list name it ("pricing").
- **A "#" that only names a place on a page** ("/pricing#plans") is still that page. "/" and "/#/" are one page.
- **Also changed: each edit's own before and after follow the note's page.** They used to be taken on whatever page the canvas had moved to, while the whole request's were taken on the note's page. Now both are on the page the note was about, then the canvas's. This is so for every app, not only "#" ones.
- **Proof.** `test/hash-pages.mjs`, 18 checks. Run against 0.0.53 it fails 7: the note's before and after are both of "/".
- **Not fixed.** With nothing on the canvas and no note, Backstage cannot know which "#" page a file is on (only Next.js apps are mapped from files), so it stays where it is. History still files every "#" page under Home: see O-15.
- **Reversible:** `page.mjs`; `pageOf` in `layers.mjs` and `story.ts`; `page()` in `live.mjs`; `routeName` and the `s` passed to `pageFor` in `daemon.mjs`.

### The timeline marks edits only, and says when the agent is editing
**Decided** (the direction). Sai, 2026-12-19, on a picture of the timeline with its stage names run together ("Reading / Planning Building"): "Let's also simplify this, would be nice to make it more obvious that edits are being made", then in a dialog: "Edits only (Recommended)". Built, not released: shown first (§6.1).
- **What is on the track.** One kind of mark: each change the agent made to the screen. The stage names (Reading, Planning, Building, Done) and the marks for your notes are gone from the strip. The log keeps its four stage headings, and pressing one still goes there.
- **While the agent works.** The end of the track pulses and the line beside it starts "Editing now" (or "Reading now", "Planning now", "Reading your note now"), then the change it is on. It stops when the request is done, and does not move for people who ask for less motion.
- **"Live" is gone.** The button at the end showed "Live" when you were already at now. Now it appears only when you have gone back, as "Jump to now".
- **Agent call:** the wording above, the pulse (opacity, 1.6 s), and dropping the note marks.
- **Reversible:** `screen/src/Player.tsx`, the `.player.working` rules in `screen/src/screen.css`, the strip's checks in `test/timeline.mjs`.

### The row of picture tiles in the note box gave way to numbered sections
**Agent call.** Supersedes "Several pictures in the note box sit in a row, at one size" (filed under 2026-12-18). Another chat built "Snapped sections are numbered, and each can carry its own note" (below) on the same pictures the same day: each is now a row with its number, a small picture, a note and a remove button. The tiles and their rule are removed. What stays from the earlier fix: the pictures' holder is `pic`, not `shot`, so the log's card rule no longer stretches it. That clash was the cause of the stacked, uneven pictures Sai reported.

### Hoplite Studio's components, flavoured with our system, go into the Backstage screen
**Decided.** Sai, 2026-12-19, in a dialog, after sharing Hoplite Studio (`studio.hoplite.sh`), "I love the components from here, let's flavour it to have our bits, the design system is more thought through." Asked where, Sai chose "Backstage screen"; asked which, Sai chose all four groups: form controls, settings pieces, feedback and status, layout and data. New pieces go in `screen/src/kit/`, on the ALOI Labs tokens, and are documented in `screen/DESIGN.md`. Touches §1.4 (the system already wraps Switch, Tabs, Dialog, Toast, Meter, Progress, Avatar, Toggle group; only the composites are new) and §1.5 (a gallery that is not shipped, so the screen gains nothing unasked). To be shown first (§6.1).

### Studio's components are rebuilt from how they look, not from its code
**Agent call.** Sai left the question "is Studio ours, or not?" unanswered, so Claude took the cautious reading: rebuild each piece on our Base UI components from what shows on screen, and do not copy Studio's bundled code. Studio's firewall (a Vercel security checkpoint) also began to challenge repeated page loads, so Claude stopped fetching; clean pictures exist for 10 of its pages (breadcrumb, chips, confirm dialog, input group, kbd, meter, save bar, settings rows, status, tabs). The other pieces are built from our own system's patterns. If Studio is Sai's own, say so and the code can be read to match behaviour exactly.

### Long waits: Claude is asked to wait in short steps
**Decided.** Sai, 2026-12-19, in a dialog, asked what Backstage should do about a step that runs for minutes (a note can only reach Claude between steps): "Ask Claude to wait in short steps". Not built yet; to be shown first (§6.1).

### When Claude finishes, it gets everything waiting, together
**Decided.** Sai, 2026-12-19, in a dialog, asked what Claude should get when it finishes and several notes are waiting: "Everything waiting, together". The option said each note keeps its own REQ number, Claude does them in one round, and the timeline shows them as one stretch of work. It supersedes "one request at a time" in how the queue is handed over (the comment at the head of `plugin/lib/steer.mjs`, and "Taken one at a time, from the top" on the screen). Not built yet; to be shown first (§6.1).

### The two queue fixes are released
**Decided.** Sai, 2026-12-19, in a dialog after the pictures and the rehearsal: "Install both (Recommended)". Released as 0.0.54-m0.50, on its own: the other work under way in the same folder is not in it.

### Two faults in the queue: requests lost their numbers in a long chat, and a finish could hand over two at once
**Agent call.** Sai, 2026-12-19, on a picture of the queue line reading "Working on your request … Up next: and 4 more": "for some reason queues are not being released correctly, this is a performance bug, please look into this." What was found is from Backstage's own record of that chat (06f6fba1, the AuraLx project); the fixes are mine. Built, not released: shown first (§6.1).
- **Fault 1, numbers (§3.2).** A chat keeps its newest 2,000 rows. Numbering remembered where it had got to as a place in that list, so once the list stopped growing nothing new was numbered: every note after REQ-61 had no number, the queue line said "your request", and "Up next:" had nothing after it. This is the cause of O-3. Now the place is kept as a row's id, and the last number is saved with the chat so a restart carries on from it.
- **Fault 2, two at once.** When the agent finishes, two hooks run side by side: one reports the finish, one hands over the next request. With a hook listening as well, the report handed the first waiting note to the listener and, a millisecond later, the other hook handed over the second. It happened at 12:48 and 12:52 AM. Now the report leaves the handover hook two seconds; if that hook has kept the agent going, nothing more is sent.
- **Not a fault, and the main reason for the wait.** Notes reach the agent only between its steps. At 12:36 AM the agent began one step that slept for nine minutes waiting on its tests, so "Release now", pressed at 12:41, landed at 12:45 when the step ended. And the queue hands over one request per finish, each of which took the agent 3 to 20 minutes, while notes came every minute or two: they waited 11 to 25 minutes. Whether to change either is Sai's call and is asked, not built.
- **Also seen, not changed:** that chat's record is 9 MB and the screen is sent 4.4 MB each time it changes, most of it the lists of files each change touched.
- **Reversible:** `numbered` in `plugin/lib/steer.mjs`; `reqLast` in `session` and `save`, and the delayed `steer.wake` in `turnOver`, in `plugin/lib/daemon.mjs`.

### Snapped sections are numbered, and each can carry its own note
**Agent call.** Sai, 2026-12-19: "Snapping could potentially be improved even further: what if we snapped a section - we label that 1, 2, 3 like measure, then that goes into the chatbox as context. also we can have individual comments per snapped section." The how is mine.
- **On the canvas.** Each section you snap keeps a numbered box on the canvas while you write, like Measure's numbers, and the next snap shows the number it will be as you drag. Only for the page you snapped on.
- **In the comment box.** Each picture is a row: its number, a small picture, its own note (optional, up to 300 characters) and a remove button. The main note stays, for the whole thing. A comment can be sent with only section notes. Pasted screenshots are numbered the same way and can have a note, but have no box on the canvas.
- **What the agent is told.** The pictures are listed in the same order and numbers, each with where it was marked and its own note ("1. file (they marked the area at …), their note on this one: …"). The notes are the user's own words, typed on the paired screen, like the main note; the words inside the pictures are still the screen's, not instructions (§5.4).
- **Kept as it was.** One box per press of Snap (up to four pictures a comment), so the tool does not stay armed the way Measure does. Say if it should.
- **Reversible:** `Sections.tsx`, `SnapMarks` in `Snap.tsx`, the `note` of a picture in `daemon.mjs` and `steer.mjs`.

---

## 2026-12-18

### Several pictures in the note box sit in a row, at one size
**Agent call.** Sai, 2026-12-19, on a picture of the note box with two pictures attached, stacked, each a different size, their remove buttons far to the right: "attaching multiple images - this looks really weird." That it must be fixed is Sai's; the look is mine. Built, not released: shown first (§6.1).
- **Why it looked like that.** The attached pictures had the class `shot`, which the log's cards also have. The log's rule (full width, padded) won, so each picture's holder spanned the box: one picture a line, its cross at the far edge.
- **Now.** The holder is `pic` and is as wide as its picture. Several pictures are tiles of one size, 96 by 72, cropped from the top, in a row that wraps. Each has its cross on its own corner.
- **One picture alone** keeps its shape, but is never narrower than a tile: a tall, thin one was hidden behind its cross.
- **Reversible:** `.attached` rules in `screen/src/screen.css`, the `pic` class in `screen/src/Comment.tsx`, one check in `test/snap.mjs` ("several sections in one comment").

### A design system link on this computer is released
**Decided.** Sai, 2026-12-18, on a second picture of "Your design system" refusing `localhost:5173/#/ux/design-system`: "this needs fixing", then in a dialog after the fix was live in a rehearsal: "Release the link fix now (Recommended)". Released as 0.0.53-m0.49, on its own. The fix is the one in "A design system link on this computer is accepted" below, built in another chat and not released until now. That chat's later work, a chip that finds a design system page by itself, is not in it: Sai has not seen it yet.

### "Start my app" is released
**Decided.** Sai, 2026-12-18, in a dialog after it was live in a rehearsal with the shop stopped: "Release it on its own (Recommended)". Released as 0.0.52-m0.48, on its own: the other work under way in the same folder is not in it. The pictures were not in the dialog itself, only a sketch of the panel and the rehearsal's address.

### "Start my app" in the Connect panel starts a project's dev server
**Agent call.** Sai, 2026-12-18: "sometimes the server would get shut, can connect also trigger npm run dev command?" Starting the app from Connect is Sai's direction; the limits below are mine. Built, not released: shown first (§6.1).
- **Where.** While nothing answers, the "Your app" panel (the out of sync chip) shows **Start my app**, with a line naming what it runs, such as "Runs npm run dev in this project." It is the panel's main button then, and Connect steps back.
- **Only on a press.** Backstage never starts an app by itself, and only a paired screen can ask (§5.3). A preview, which shows real projects on a copy of their data with no pairing, neither offers it nor runs it. The demo does, on its own made-up shop.
- **Which command.** The project's own: the `dev` script in its `package.json`, else `start`, else `serve`, run with pnpm, yarn or bun when their lock file is there, else npm (§4.1). Nothing is taken from the screen. A project with none of these is told to start the app itself.
- **Where it runs.** In the project's folder, without Backstage's own settings, and asked through `PORT` to use the address you saved or Conductor's port. An app that ignores `PORT` and comes up elsewhere is named, with its address put in the field for Connect.
- **It outlives Backstage.** The app keeps running when Backstage restarts, so an update does not stop it. There is no Stop button: Sai did not ask for one.
- **Not built:** a project whose app starts some other way (no `package.json`, or a script in a subfolder); starting from the empty canvas.
- **Reversible:** `plugin/lib/start.mjs`, the `/app/start` address and `setup.start` in `plugin/lib/daemon.mjs`, the `start` block in `screen/src/Connect.tsx`; `test/start.mjs`; `test/demo.mjs` takes `stopped`.

### The canvas bar's three buttons are released
**Decided.** Sai, 2026-12-18, in a dialog after the change was live in the rehearsal: "Release it on its own (Recommended)". Released as 0.0.51-m0.47, on its own: the other work under way in the same folder is not in it. The pictures were not in the dialog itself, only a sketch of the bar and the rehearsal's address.

### Measure, X-ray and Tokens are buttons in the canvas bar, with no Inspect menu
**Agent call.** Sai, 2026-12-18, on a picture of the open Inspect menu: "can these also be utility buttons? That's one extra click to find these as well." Taking them out of the menu is Sai's direction; how they look and behave is mine. Built, not released: shown first (§6.1).
- **Supersedes** the "Canvas bar" and "A tool that is on" lines of "The canvas tools fold into 'Inspect', the note box's into '+'" below. With the note box entry above, neither menu from that entry is left.
- **Three buttons** where Inspect was: Measure, X-ray, Tokens, each its icon and its name. Pointing at one says what it is for.
- **One button, on and off.** A tool that is on stays pressed and the same press turns it off, so the separate pressed chips with a cross are gone. The count of tokens tried sits on the Tokens button.
- **A narrower canvas.** Under 860 px of canvas the three keep only their icons, named for a screen reader and on hover, like the sizes of screen beside them. Under 560 px they are hidden, as Inspect was.
- **Fixed on the way.** Pressing Tokens while its panel was open closed it and opened it again. The panel now leaves that press to the button.
- **Reversible:** the `.tools` group in `screen/src/Canvas.tsx`, its rules in `screen/src/screen.css`, one line in `screen/src/Tokens.tsx`; the checks in `test/snap.mjs` and `test/tokens.mjs`.

### Snap and Record in view is released
**Decided.** Sai, 2026-12-18, in a dialog after the change was live in the rehearsal: "Release it on its own (Recommended)". Released as 0.0.50-m0.46, on its own: the other work under way in the same folder is not in it. The pictures were not in the dialog itself, only a sketch of the row and the rehearsal's address.

### "+" in the note box attaches a picture, with no menu
**Agent call.** With Snap and Record back in view (the entry below), "+" would have opened a menu holding one thing, the same extra press Sai objected to. So "+" opens the picture chooser straight away, as it did before 0.0.49. Built, not released: shown first (§6.1).
- **Reversible:** the `#attach` button in `screen/src/Comment.tsx`.

### Snap and Record sit in view in the note box
**Decided.** Sai, 2026-12-18, on a picture of the note box with "+" ringed: "snap, record is an extra click on the +, why? Let's make sure that's not the case. Let snap and record sit outside". The row reads +, Spotlight, Snap, Record, with Send on the right: one press each. Built, not released: shown first (§6.1).
- **Supersedes** the "Note box" line of "The canvas tools fold into 'Inspect', the note box's into '+'" below, and its "Lost" line as far as Snap and Record go. The canvas's Inspect menu is unchanged: Sai did not name it.
- **A narrow box.** Under 360 px the three keep only their icons, as before 0.0.49.
- **Reversible:** the tools row in `screen/src/Comment.tsx`; the checks in `test/snap.mjs` ("record what happens").

### The two menus and the tablet and phone view are released
**Decided.** Sai, 2026-12-18, in a dialog after the pictures and the rehearsal: "Release it (Recommended)". Released as 0.0.49-m0.45, on its own: the other work under way in the same folder (asking about a token from the held X-ray card, the design link change, the browser spike) is not in it.

### The canvas tools fold into "Inspect", the note box's into "+", and the canvas can be a tablet or a phone
**Agent call.** Sai, 2026-12-18, on a picture with arrows at the canvas bar (Measure, X-ray, Tokens, Live, Changed regions) and the note box (Point, Snap, Record): "we have lots of controls, we'll need to find a way to make this more elegant?" and "also, switching between desktop, tablet and mobile breakpoints would be nice too." Asked which way to tidy, in a dialog: "Fold into two menus (Recommended)". The direction is Sai's; the rest is mine. Built, not released: shown first (§6.1).
- **Canvas bar.** Measure, X-ray and Tokens sit in one menu, "Inspect", each with a line saying what it is for. Live, Changed regions and Before and after stay in view: they are what the canvas shows, not tools.
- **A tool that is on** shows as its own pressed button beside Inspect, with a cross, so turning it off is still one press and X-ray and Tokens can be on together.
- **Note box.** "+" opens a menu: a picture from your computer, Snap, Record. Spotlight stays in view, as the option Sai picked said.
- **Sizes.** Desktop 1440, Tablet 820, Phone 390 wide: common sizes, not taken from any one app (§4.1). Three icons beside the address, named on hover and for a screen reader. The choice is remembered in the browser.
- **True size.** A tablet or a phone is shown at its real width in the middle of the canvas, as tall as the canvas allows, and made smaller only when the canvas is narrower than it. Never enlarged.
- **Live only.** The sizes apply to your running app. A kept picture, changed regions and before and after stay desktop-sized, so the switch is not offered there.
- **What follows the size.** Snap, Record and Measure take their pictures at the width you chose. A note given at a tablet's or a phone's width tells Claude so ("in a 390x583 view (phone width)"), or it would fix the desktop layout.
- **A narrow canvas.** The bar's rule for hiding the tools measured the column, not the canvas, so at half a window the Live switch was pushed out of view. It now measures the canvas itself and gives way in order: the address shrinks, a tool that is on keeps only its icon and cross, "Before and after" leaves the switch (the line under the canvas still offers it), and last the address field goes.
- **Lost:** Measure, X-ray, Tokens, Snap and Record are each one press further away. Under 560 px of canvas the sizes are hidden with the tools, as the tools were before.
- **Not done:** a size of your own, turning a phone on its side, and kept pictures at a phone's width.
- **Reversible:** `screen/src/device.ts`, the bar in `Canvas.tsx`, the menu in `Comment.tsx`, `Tokens.tsx` (its own button is gone), `.tools-menu` and the `frame` container rules in `screen.css`, `viewIn` in `plugin/lib/snap.mjs` and its uses in `daemon.mjs`.

### Backstage suggests your design system, and one click connects it
**Decided.** Sai, 2026-12-18, asked "what if we do an auto check for /design-system or similar and load it up as context? then show connected to design system as well?"; in a dialog chose "Suggest, one click (Recommended)" over connecting automatically, over also handing Claude the app's tokens, and over leaving it. The rest is the agent's call.
- **Why one click.** A connected design system sends Claude to read that page before every screen change. A wrong guess costs time and money on every request, so Backstage shows what it found and you say yes.
- **Where it looks.** The links in your running app, as the page shows them (a nav link named design system, style guide, ui kit, storybook or design tokens, in its words or its address, `#` routes included), and route files in the project with such a name (`app/design-system/page.tsx` is `/design-system` on your app). Probing paths on the server was not chosen: a dev server answers 200 to every path, and a `#` route cannot be seen from the server at all. No per-project settings (§4.1).
- **Safe by default (§5.4).** Only links to the app's own address, plain, and at most five; a link's words are shown cut to 40 characters and are never sent to the agent. What is saved goes through the same check as a pasted link.
- **The chip.** "add design system" becomes "design system found" while something is suggested and nothing is connected; once connected it reads "design system". "Not this one" is remembered in this browser for that link.
- **Not done.** Backstage still does not open the link or hand the agent its text (the agent opens it, as before). The app's own tokens as context was not chosen. Storybook is not found by its port.
- **Reversible:** the `links` message in `plugin/lib/live.mjs`, `designRoutes` in `plugin/lib/gate.mjs`, `Design.tsx`.

### A design system link on this computer is accepted
**Decided.** Sai, 2026-12-18, on a picture of the "Your design system" popover refusing `localhost:5173/#/ux/design-system` ("That is not a link Backstage can use"): "can also be a localhost link too". The browser idea waits: "we deal with browser later" (O-14 stays Open).
- **Why it was refused.** The daemon took `localhost:` for a link scheme (like `https:`) and so did not put a scheme in front; the link then was not a web address. `/backstage design` had the same gap.
- **Now.** One function, `designAddress` in `gate.mjs`, is used by both. A word and then a number is a host and a port. With no scheme, https is assumed, and http for this computer (`localhost`, `127.0.0.1`, `[::1]`, `*.localhost`), since a dev server is not served over https. A `#` route is kept. Still refused: a bare word, `javascript:`, `file:`, `ftp:`, a link with a name and password.
- **The note after saving** says "the app has to be running" for a link on this computer, not "it has to be public".
- **Not done, and worth knowing.** Backstage does not open the link; Claude does, with its own tools. A page like this one is drawn by JavaScript, so a plain fetch gets an empty shell: Claude needs a browser tool to see it. The agent is not told that. Say if it should be.
- **Reversible:** `designAddress` in `plugin/lib/gate.mjs`, its two uses in `daemon.mjs` and `cli.mjs`, `onThisComputer` in `Design.tsx`.

### What the browser spike showed
**Agent call.** Written by the agent from the spike's own tests, 2026-12-18; it does not settle O-14. The spike is `spike/browser/` (Electron 39); run `SPIKE_TEST=1 npx electron try.js` there, and `node spike/browser/compare.mjs` for today's script on the same page. Not shipped, nothing in the plugin, daemon or screen changed.
- **Read through the DevTools protocol, 16 checks pass:** padding and gap written as `calc(var(--spacing) * 5)` come out as `--spacing × 5`; colours name their tokens (a body colour inherited); a `border` shorthand splits into "no token" for its width and a token for its colour; a stylesheet from another origin is read; a thing inside a shadow root is read. Trying another value for a token changes the page at once, putting it back restores it, a value that is not plain is refused, nothing is left in the page. Pressing a token puts "About --brand (background #0055ff): " in the comment box and offers to try a value beside it.
- **Today's script on the same page, honestly:** exact for the ordinary case (the same card gives the same tokens). Quiet where the browser is not: a rule from another origin gives no tokens at all and not even "no token", so a token check would miss it; a thing inside a shadow root cannot be held, the host is held instead.
- **Not shown, so not claimed:** the browser drawing its own padding and margin highlight (which would end K-2) did not appear in the window picture, and the real screen could not be photographed from here. It needs a look by Sai. Also not tried: a real app (Next.js, Tailwind from a build), size and signing of the app, the screen (React) loading inside the shell, and a mixed-in iframe.
- **Cost seen:** Electron is 39.8, 278 MB installed in `spike/browser/node_modules`, which `spike/browser/.gitignore` keeps out of git.

### The browser, if it is built, is end-to-end tools for a design engineer
**Agent call.** Sai, 2026-12-18, mid-work, in one line: "End-to-end design engineer tools". My reading: if Backstage becomes a browser (O-14), what it is for is the whole run of a design engineer's work in one place, inspect, try a value, ask the agent, see it change, check it, and not only the X-ray. So the spike shows that run on one element (inspect with exact tokens, try another value live, send a question to a comment box) and does not build Measure, Snap or Record again; those come from the browser's own protocol if the idea goes on. This stands until Sai says otherwise and does not settle O-14.

### Electron, not Rust, for a browser spike
**Decided.** Sai, 2026-12-18: "Okay, electron then." after being told Rust would mean Tauri, whose Mac webview has no DevTools protocol, and that embedding Chromium from Rust costs as much as Electron for nothing gained. This chooses the tool for a spike only. Whether Backstage becomes a browser at all is O-14 and stays Open (§6.3): nothing is built on it as if settled, and the plugin, the daemon and the screen are not changed by it.
- **Where it lives:** `spike/browser/`, with its own `package.json`, so the repo root (which holds the Next.js demo's `package.json`) is not touched.
- **The question it answers:** does reading X-ray tokens through the DevTools protocol (matched rules, exact) beat today's script (which guesses by trying declarations)? Compared on a Tailwind-style page.
- **Reversible:** delete `spike/`.


### The six theatre words are released
**Decided.** Sai, 2026-12-18, in a dialog after the pictures and the demo: "Release all six (Recommended)". Released as 0.0.48-m0.44, on its own: asking about a token from the held X-ray card, which another chat has under way in the same folder, is not in it. The install guide's current section uses the new words; its older sections are left as written.

### Six words from the theatre, each one still plain
**Agent call.** Sai, 2026-12-18: "What does the word backstage mean? Behind the scenes. Like in a theatre, we need elements from theatre to juxtapose. Let's actually see if we can build our ui vocabs around that?" Asked how far the terms should go, after a table of candidates: "good enough but the terms should still be very human." The direction and the limit are Sai's; which words, and where, are mine. Built, not released: shown first (§6.1).
- **The frame.** The stage is your app as its users see it. Backstage is how it got made. You are the director, Backstage is the stage manager who takes your notes and keeps the order, Claude is the crew.
- **The test for a word:** someone who has never worked in a theatre gets it at a glance (§2.1), and it takes the place of a weaker word instead of sitting beside it.
- **The six.** Comment becomes note ("You gave a note on the heading", "Give a note on this", "Your note is kept"). "Waiting their turn" becomes "Waiting in the wings". "Waiting for the agent to start" becomes "Standing by". "On screen" in Agents becomes "On stage". The Point tool becomes Spotlight. "Backstage preview" becomes "Backstage rehearsal".
- **Left as they were, on purpose.** "Up next", "Add to queue" and "Release now": already plain. REQ numbers (§3.2). Pause, since "hold" already means each edit waits for an OK. Ship, Create pull request, Merge, Remove and every error: anything that leaves the machine or cannot be undone says exactly what it does. "Teacher's comment" on the Models report cards, which is a school word. What Backstage says to Claude.
- **Not built:** House rules for contracts, Crew for helpers, and the curtain, spotlight and wings as things you see instead of words.
- **Reversible:** the wording in `screen/src/` (Status, Queue, Agents, Cost, Bar, History, Player, Comment, Canvas, App, story, copy, activity), three sentences in `plugin/lib/daemon.mjs`, two in `plugin/lib/cli.mjs`.

### The quieter log and "Backstage is handling it" are released
**Decided.** Sai, 2026-12-18, in a dialog after the pictures and the demo: "Release it (Recommended)". Released as 0.0.47-m0.43, on its own: asking about a token from the held X-ray card, which another chat has under way in the same folder, is not in it. The theatre vocabulary Sai asked to brainstorm the same day is not decided and not in it.

### A waiting comment stays out of the log while the agent works, and the working line reads "Backstage is handling it"
**Agent call.** Sai, 2026-12-18, on a picture of the log ending "You queued REQ-32", the comment, and "Claude is working": "no need to show queued messages while the agent is working. Instead of claude, let's call it "Backstage is handling it"? Would be nice." The how is mine. Built, not released: shown first (§6.1).
- **The log.** While the agent works, a comment waiting its turn is not a line in the log. The queue line under the log still names it ("Up next: REQ-2"), so §3.2 holds, and its words are in the list that button opens. Once the comment reaches the agent it is a line, as before. In a chat that is not working, a kept comment still shows.
- **The line at the foot** reads "Backstage is handling it" in place of "Claude is working".
- **Only that line.** The lines above still say "Claude read", "Claude changed": they record who did what. "Working on REQ-1" on the queue line, "Working · Build" on the canvas and "The agent is working" in Ship are unchanged.
- **Lost:** the words of a waiting comment are one press away ("Up next") instead of in view.
- **Reversible:** `waiting` in `screen/src/activity.ts`, the filter and the line in `screen/src/ActivityLog.tsx`, `VERB.working` in `screen/src/copy.ts`.

## 2026-12-17

### The new Tokens panel and the design system chip are released
**Decided.** Sai, 2026-12-17, in a dialog after the pictures and the demo: "Release both (Recommended)". Released as 0.0.46-m0.42, on its own: asking about a token from the held X-ray card, which another chat has under way in the same folder, is not in it.

### The design system link can be set on the screen
**Agent call.** Sai, 2026-12-17, after the link was released with only a command to set it: "can we also have the backstage design system link insert in the backstage ui - no? that would be much better." Where and how are mine. Built, not released: shown first (§6.1). It supersedes "No place on the screen to set the link" in "A design system kept in Figma or on the web is used by its link" below.
- **Where.** A second chip beside "in sync" in the top bar. With no link it reads "add design system", quieter and without a dot, since nothing linked is not a fault. With one it reads "design system" with the green dot.
- **The panel** is built like "Your app": one sentence, one field ("Where it is kept"), Save. With a link set, the sentence names it ("your Figma file", or the site) as a link you can open, and "Remove the link" sits under the field, apart from Save.
- **Same rules as the command.** Only a paired screen can change it (§5.3). An address typed without `https://` is completed; anything that is not a web address is turned down in a sentence. Backstage still opens nothing.
- **At once.** A link set on the screen counts from the very next edit, with no wait.
- **Reversible:** `screen/src/Design.tsx`, its line in `App.tsx`, `.chip.none` in `screen.css`, `/design` and `designOf` in `plugin/lib/daemon.mjs`, `lookAgain` in `plugin/lib/gate.mjs`.

### The Tokens panel is one list that scrolls, a kind at a time
**Agent call.** Sai, 2026-12-17, on a picture of the Tokens panel in an app with 338 variables: "absolutely giving me the shits, let's please /emil-design-foundations crit and fix." The crit and the fixes are mine. Built, not released: shown first (§6.1). It supersedes "Kept light: a group shows six until you ask for the rest" in "Tokens: try other values for your app's variables" below.
- **What was wrong.** The panel grew to the height of the window over the log and the comment box. Three groups were stacked with "Show all" under each. Names were cut at the end, where one token differs from the next (`--color-red-10…`), while a third of each row was kept empty for two hover buttons. Colours read as `lab(96.5005% 4.185…`, cut off. The search field was squashed to a sliver.
- **Now.** The title, search and tabs stay put and one list scrolls inside, at most 400 px tall. Colour, Size and Number are tabs with their counts; a tab lists everything, so "Show all" is gone. A search takes you to the kind that has a match.
- **A row** is swatch, name, value, and one slot for "Ask". Names are never cut: a long one wraps. Rows are 28 px fields on a 31 px pitch instead of 40.
- **Colours are shown as hex,** however the app wrote them, the way X-ray shows them. Only what is shown changes: the app keeps its own value until you type another, and typing the colour it already is changes nothing. A see-through colour is left as written.
- **"Put back"** moved from a hover button to a line under the name, beside "was …".
- **Found on the way.** A field that is the panel's own child makes the system draw a focus ring round the whole panel; the search field now sits in a box of its own.
- **Not done, and why.** The names are not in the data font: the theme has one, but the screen has no token for it (§1.2 says report, not invent). The first colours you see are still whatever the app lists first (Tailwind's reds), not the ones the app uses most.
- **Reversible:** `screen/src/Tokens.tsx` and the Tokens block at the end of `screen/src/screen.css`.

### The design system link is released
**Decided.** Sai, 2026-12-17, in a dialog after the pictures and the demo: "Release it (Recommended)". Released as 0.0.45-m0.41, on its own: asking about a token from the held X-ray card, which another chat has under way in the same folder, is not in it.

### A design system kept in Figma or on the web is used by its link
**Agent call.** Sai, 2026-12-17: "What if I'm able to connect my design system - could just be a URL and it understands the context from there?", then, after a think-through of ways to do it: "if a design system is already hosted somewhere, be it figma or on the web - let's just use that for context. simple." The direction is Sai's; the how is mine. Built, not released: shown first (§6.1).
- **What it is.** `/backstage design https://…` keeps one link for the project. A new chat is told where the design system is kept and to follow it, and the first change to a file that draws the screen is sent back until Claude has opened the link, the same way `GUI.md` is read first. `/backstage design` shows the link, `/backstage design off` forgets it. The setup check names it.
- **Backstage opens nothing.** It hands the link to Claude, who reads it with its own web or Figma tools. So nothing new leaves the machine through Backstage (§5.1, §5.2 untouched), and what Claude can read is what Claude can reach: a public page, or a Figma file with the Figma connector on.
- **A link that will not open does not trap the chat.** A try that failed counts as having gone there, and Claude is told to say so. A page opened through a helper counts for the chat; a helper that edits opens it itself. Asked again after a chat is summarised, and off with `/backstage checks off`, like the files.
- **In the log.** "Backstage sent Claude to read first" names it "your Figma file", or the site, never the whole address. Claude opening it is a line that stays, "Claude read your Figma file", the way reading `DESIGN.md` stays instead of folding into "looked things up". Any other Figma call reads "looked at Figma", not "looked around the project".
- **Only a plain web address is taken:** http or https, no sign-in details in it, no quotes or spaces, 300 characters at most, since it is put in front of Claude as written.
- **Works beside a file.** A project with both `GUI.md` and a link is sent to both. Any project, any link (§4.1).
- **Not in it.** No place on the screen to set the link, only the command. X-ray does not compare what it finds against the linked system. Backstage does not check that the link is a design system, or that Claude followed it.
- **Reversible:** `designLink`, `linkFor` and the link lines in `plugin/lib/gate.mjs`; `design` in `plugin/lib/steer.mjs`; the `design` command in `plugin/lib/cli.mjs`; `linksIn` and the `design` mark on a tool row in `plugin/lib/daemon.mjs`; the two Figma lines in `screen/src/activity.ts`.

### A token on the held X-ray card can be asked about
**Agent call.** Sai, 2026-12-17, on a picture of the held card ("why am I not able to add individual tokens as context into the chat?"), then in a dialog: "Click a token to ask (Recommended)". The how is mine.
- **What it does.** On a held X-ray card, each token that is a plain name (`--ui-text-primary`, `--spacing × 5`) is underlined with dots and can be pressed. It puts "About --ui-text-primary (text colour #2e2925, on the “1” block): " in the comment box, added after anything already typed, and the thing stays held. "no token" is not pressable. The card stays the size it was; a token that is not a plain name (a font stack) is not offered.
- **Why not before.** Only the whole held thing could be commented on ("Comment on this"), with all its tokens in the note. The Tokens panel could ask about one variable, but only from the list of what the app sets on its root, which is a different list from what is on a thing.
- **Safe by default.** The name must be plain, the row must be one of the card's ten, the value is kept only if it is plain (§5.4), in the app's script and again in the screen.
- **K-2.** One more written colour in the card (the hover highlight, white at 16%), with the others.
- **Said on screen.** While something is held, the bar under the canvas says "Click a token to ask about it." Sai's next message showed the Tokens panel and said "I meant not here": the card feature was already built but not released, and nothing told him it was there.
- **Mouse only.** The card is drawn in your app's page, so the tokens cannot be reached by Tab. The Tokens panel can.
- **Reversible:** `ASKABLE` and the click handler in `plugin/lib/live.mjs`, `cleanAsked` in `useLiveApp.ts`, the callback in `App.tsx`.

### Tokens, the comment box wording and the Steps and Alerts are released
**Decided.** Sai, 2026-12-17, "update, please", after the pictures of the Tokens panel and the tests passing. Released as 0.0.44-m0.40: Tokens (try other values for your app's variables), Steps for ordered lists, Alerts for notices, the shorter wording, the Models report cards, and the DESIGN.md of the screen's own patterns. Not in it: curing the written-out colours and sizes (O-10, O-11) and grading models only on projects both used, which are still Sai's to answer.

### Tokens: try other values for your app's variables, live, and ask about them
**Agent call.** Sai, 2026-12-17, in a dialog: "Build v1 (Recommended)", after the idea of tweaking tokens and seeing the change in the canvas, "doesn't make the change but adds to chat". Then, mid-work: send one token to the chat ("Ask about this token"), and "we need to make sure we're not bloating the view. The whole point is to cross check, experiment, tweak and revert."
- **What it is:** a "Tokens" button beside Measure and X-ray. It lists the CSS variables your app sets on its root (colours, sizes, numbers), found in any project and not tuned to one (§4.1). Typing a value, or Up and Down on a size, changes your app at once. Nothing is written to your project: a tried value lives on the page's own root until you put it back or reload.
- **Kept light:** a group shows six until you ask for the rest or search; the two small buttons on a row (put it back, ask about it) show on hover or focus, and always on a row you have tried; the button carries a count while anything is tried; the panel sits beside the canvas, not over it.
- **Asking:** one token goes to the comment box as "About --gap (20px → 23px): ", ready to finish. "Ask for these" puts everything you tried there, with what each was. Both are your words once in the box, so the daemon needed no change.
- **Safe by default:** names and values from your page are kept only if they are plain (a name of letters, digits and dashes; a colour, size or number), both in your app's script and again in the screen (§5.4). A half-typed value, or one of a different kind, changes nothing.
- **Agent calls:** fonts, shadows and other values that are not a colour, size or number are not listed; tokens are read from the root only, in the colour mode showing now; the wording of the buttons.
- **Reversible:** `Tokens.tsx`, the tweak state in `useLiveApp.ts`, and the "Tokens" block in `plugin/lib/live.mjs`.

### X-ray tokens are released
**Decided.** Sai, 2026-12-17, in a dialog after the pictures of the small card and the demo: "Release it (Recommended)". Released as 0.0.43-m0.39, on its own: the Steps, Alert, shorter wording and token-trying work another chat has under way in the same folder are not in it.

### Breach marks: a list, sent when ready
**Decided.** Sai, 2026-12-17, in a dialog, asked which first version to build for marking a contract breach during a check: "A list, sent when ready (Recommended)". The option read: mark a breach on a held thing, pick the clause, and it joins a list with its picture; you send one or all to Claude when your check is done. Sai had asked: "if a component violates a contract during QA checks, I need to be able to annotate those as well. Can we think through this?" Not built yet. Still an agent's proposal, not decided: that "accepted" is written into the contracts file by Claude on Sai's click, that only Sai's marks feed the list for now, and that pins on the live canvas come second.

### The X-ray card stays small until you hold the thing
**Agent call.** Sai, 2026-12-17, on a picture of the new card with all ten rows open over the app: "Progressive disclosure - it doesn't ahve to cover the entire screen." The how is mine. It supersedes "What it shows" and "Rows" in the entry below as far as the card you see while pointing. Built, not released: shown first (§6.1).
- **While you point,** the card is the size it was before tokens: Padding, Margin, Type on one line, and Gap, Radius or Border when set. One line is added when it applies: "2 values have no token".
- **When you click to hold,** the card opens up: every row, with colours, and the token beside each value. Holding was already the step for "I want to look at this one", so there is no new control.
- **The hint under the canvas** says so: "Click holds one and shows its tokens."
- **Reversible:** `full` in `paintX`, `plugin/lib/live.mjs`.

### X-ray tokens: release approved, then held
**Decided.** Sai, 2026-12-17, in a dialog after the pictures and the demo: "Release it on its own (Recommended)", meaning without the wording work another chat has under way in the same folder. **Agent call:** before anything was committed Sai sent the note in the entry above, so I held the release to change the card first. Nothing was released; the version is still 0.0.42-m0.38.

### X-ray shows the token behind each value
**Agent call.** Sai, 2026-12-17: "another part of the QA process is to check if the correct tokens have been applied, can you please make sure when we use xray it shows tokens + values, please?" X-ray showed values only. Built, not released: shown first (§6.1). The choices are mine.
- **What it shows.** Each row of the card is now name, value, token: `Padding  8 12  --space-s · --space-m`. A sum on a token is shown as written (`--spacing × 4`). One token that holds every side is named once.
- **How it knows.** The browser only reports what a value came out as. So the script reads the page's own style rules, finds the lines that apply to the thing, takes the one that wins, and tries that line on a hidden box. A token is named only when it gives exactly the value the thing has. Rules for another screen size are left out; a token that is empty gives way to its fallback, and the fallback is what is named.
- **"no token", and silence.** A value set by a plain number or a written colour says "no token", in the line colour, since that is what a token check is looking for. A browser default says nothing. So does anything Backstage cannot trace: a percentage, a style sheet served from another site, a value in the middle of a transition. It does not guess.
- **Rows.** "Type" is now Font, Size (with line height) and Weight, so each can carry its token. Text colour and Background are new, shown as hex whatever way the page wrote them. Border also gives its colour, and reads the first side that has a border instead of only the top, so a rule under a heading is no longer missed.
- **The agent is told.** A comment made from X-ray carries the tokens: "padding 10 16 tokens none / --space-m, colour #ffffff token --card". It is cleaned like all page text (§5.4); only the `#` of a colour is let through as well.
- **The demo shop has tokens now,** used in most places and not all, so there is something to check there.
- **K-2.** The card's colours are named once inside X-ray instead of written at each use, so `plugin/lib/live.mjs` holds 13 colour literals where it held 22. The breach is smaller, not cured, and its row in `contracts.md` is not edited.
- **Not covered.** A project where the class is the token and the style sheet holds plain numbers (Tailwind 3) will read "no token" throughout. The token named is the one at the place of use, not the one it points to in turn. Things inside a shadow root are not read.
- **Checked.** A page covering each case; the compiled style sheet of a real Tailwind 4 app (2,500 rules, about 2 ms a thing); a made-up sheet of 6,000 rules (about 1.5 ms after the first).
- **Reversible:** the block above `facts` in `plugin/lib/live.mjs`, `facts` and the card in `paintX`, the `style` line in `plugin/lib/layers.mjs`, the hint in `screen/src/Canvas.tsx`, and the styles at the top of `test/demo.mjs`.

---

## 2026-12-16

### The address field is released
**Decided.** Sai, 2026-12-16, in a dialog after the pictures and the demo: "Release it (Recommended)". Released as 0.0.42-m0.38.

### The canvas has an address you can type into
**Agent call.** Sai, 2026-12-16, with a screenshot of a chat whose agent had built three versions under `/proto/dashboard`, reachable by address only: "Would be nice to have a way to view my /proto/ links as well… There would be cases where I would switch between prod and proto. Can we allow the user to go to proto?" The canvas could only be moved by clicking inside the app, or to a page the request had changed. Built, not released: shown first (§6.1). The choices are mine.
- **An address field, like a browser's.** The app's address in the bar above the canvas is now a field. Type a page (`/proto/dashboard`, `proto/dashboard`, `localhost:5173/proto/dashboard`) or paste a whole link, press Enter, and the canvas goes there. It is the design system's Autocomplete (§1.4). The open-in-a-new-tab link stays beside it as an icon.
- **Pages on offer under it,** each with why: "changed here" (this request), "Claude mentioned" (a link to your app in what the agent said), "you were here" (pages you have been on, remembered in this browser, eight at most). Switching between prod and proto is a click on the field and a click on the page.
- **It replaces the "Page on the canvas" picker,** so there is one control for where you are.
- **You stay where you went.** A page you typed or picked is yours: Backstage does not take the canvas back to the page being changed while you are there, and a refresh keeps it.
- **Only your app.** A link to another site is not opened, and the bar says "Only pages of your app open here." Whatever is typed is opened as a page inside the app's own address, so nothing typed can point the canvas elsewhere (§5.2).
- **Not built:** making links in the activity log clickable; a named prod/proto switch (it would tune Backstage to one project's folders, §4.1).
- **Seen and left alone:** in a half-width window the bar above the canvas was already too narrow for its toggles; the field makes it about 30 px tighter.
- **Reversible:** `screen/src/Address.tsx`, `screen/src/pages.ts`, `go` in `useLiveApp.ts`, and the bar in `Canvas.tsx` (the picker it replaced is in git).

### The X-ray card fix is released
**Decided.** Sai, 2026-12-16, in a dialog after the before and after pictures: "Release it (Recommended)". Released as 0.0.41-m0.37.

### The X-ray card is placed by its real size
**Agent call.** Sai, 2026-12-16, with a screenshot of the card cut off by the bottom edge of the app: "edge case - please fix." The card chose "under" or "above" from a guess at its own height (109 px for three rows) that was about 16 px short, more when the canvas is shown small, so in that band it went under and ran past the edge. It now measures itself: under the thing, above it when there is no room under, and otherwise against the nearest edge, never cut off; the same for the right edge. Built, not released: shown first (§6.1). Reversible: the last lines of `paintX` in `plugin/lib/live.mjs`.

### Read first is released
**Decided.** Sai, 2026-12-16, after the picture, the two runs with a real agent and the demo: "update the app, please". Released as 0.0.40-m0.36. The three choices put to Sai with it (the edit goes through after three rounds, a search does not count as reading, on by default for every project that keeps these files) were not changed, so they stand as agent calls in the entry below. Next is step 3 of the order, the mechanical checks during and after a request.

### Read first: an edit is sent back until the project's rules have been read
**Agent call**, as step 2 of the order below (Sai approved the order with "Sounds good, go!"; every choice here is mine). Built, not released: it is shown first (§6.1).
- **What it does.** Before Claude's edit lands, Backstage looks at whether this chat has read the project's contracts, its decision log and, for a file that draws the screen, its design system. If not, the edit is not applied and Claude is told which files to read and to make the edit again. The activity log gets one line: "Backstage sent Claude to read first", with the files.
- **Which files.** One of each kind, looked for in the project folder, `docs/`, `.claude/` and `.claude/rules/`: `contracts.md`; `context.md`, `decisions.md` or `decision-log.md`; `GUI.md`, `DESIGN.md` or `design-system.md`. A project that keeps none is left alone and told nothing (§4.1). Files outside the project, and scratch folders, are never held back.
- **What counts as reading.** Opening the file with Read, or printing it with a command (cat, head, sed -n). A search or a listing does not count, because the point is that the rules are in front of the agent. A file Claude Code loads into the chat by itself counts. A file the agent just created counts.
- **When it is asked again.** After the chat is summarised (compacted) or cleared, since the words are gone from what the agent can see. A helper has to read them itself: its reading and the main chat's are counted apart.
- **It cannot trap a chat.** Edits decided together are sent back as one round. After three rounds in one request the edit goes through and the log says, in red, "Backstage let Claude go on without reading". This is there for a read Backstage fails to notice, not as a way round.
- **Off switch.** `/backstage checks off` for a project, `checks on` to bring it back. It also turns off the colour check, so "checks off" means no checks. On by default.
- **Not covered.** Changes made by a command (`sed -i`, a script) do not pass through this, only Edit and Write do. It checks that the files were opened, not that they were understood. It does not notice that a contract changed after it was read.
- **Reversible:** `plugin/lib/gate.mjs`, its call at the top of `onPre` in `daemon.mjs`, the `checks` command in `cli.mjs`, and the `gate` line in `screen/src/activity.ts`.

### Step 1 of the checks, the preview's page and the Models card are released
**Decided.** Sai, 2026-12-16, after the pictures and the demo: "great! update! :)". Released as 0.0.39-m0.35: the time a request took is the time the agent worked, work stays with its request, a hand-over to the next comment is clean, helpers are counted in the cost, and the preview keeps its page on refresh. The Models card from the other chat sits in the same files (`daemon.mjs`, `App.tsx`, `screen.css`), so it ships in this release too; Sai was told so before saying update. Next is step 2 of the order below, the pre-flight gate.

### A request's time is the time the agent worked, its work stays with it, and helpers are counted
**Agent call**, as step 1 of the order below. Found in the record of the warsaw chat:
- **Time counted waiting.** A request's time ran from its first row to its last, and a "session resumed" row hours later counted as its last. REQ-15 read 6 h 10 min for 27 minutes of work; REQ-20 read 5 h 33 min for under 6. Now Backstage records when the agent stops (an `end` row), and time taken leaves out every stretch after a stop and before a chat is started or resumed (`worked` in `plugin/lib/turns.mjs`). A comment that waited for a quiet chat is timed from when the agent got it.
- **Work went missing.** `/backstage wake on`, typed in a second copy of the chat while Backstage was running REQ-17, opened a "command" bucket that took the last 18 minutes of the run with it and was then dropped. A command bucket that holds edits now goes back to the request that was going on.
- **Hand-over.** When the agent is handed the next request as it finishes, nothing says it stopped, the request that finished gets its closing picture, and the new one gets a picture of the page as it starts (it had none, so its before and after was a guess). Either of the two finish hooks can arrive first.
- **Helpers.** What a helper (subagent) used is read from its own transcript and counted with the request it worked for. The cost panel's first sentence says how much went on helpers.
- **Limit:** chats recorded before today have no `end` rows, so for them only the waits before a resume are left out.
- **Reversible:** `worked`, `lastWorked` and the command fold in `plugin/lib/turns.mjs`; `headOf`, `turnOver`, `carriedOn` and `pollHelpers` in `plugin/lib/daemon.mjs`; `helpers` in `screen/src/spend.ts`. Not released.

### Checks before, during and after a request, built in this order
**Decided.** Sai, 2026-12-16, to the order proposed: "Sounds good, go!" (1) Make each request's boundaries, time and cost right, helpers included. (2) A pre-flight gate: no edit until the agent has read the contracts, the decision log, and the design system for UI files. (3) Mechanical checks during and after: "that edit changed nothing", console errors, an accessibility scan, overflow at three widths, the clauses that can be searched for; run side by side, shown as one folded line. (4) Stop and use it for a week.
- **Held back until after that week:** a reviewer subagent at the end of a request. Not planned: subagents for pre-flight or in-flight, or more than one agent building.
- **Why:** Sai asked whether subagents could force agents "to work in a way that works for us". Gates and checks Backstage runs itself enforce; a subagent can only be asked for. The reviewer is the one part that costs on every request.

### The preview keeps its page when Backstage is refreshed
**Decided.** Sai, 2026-12-16: "the internal preview window on refresh goes back to the root page which is annoying - i think the refresh should only affect the backstage, not the preview."
- **Agent calls:** remembered per browser tab and per chat (`sessionStorage`), so a new tab still opens on the page being changed. If Backstage had put you on a page to follow the work, and the work has since moved, it follows the work.
- **Reversible:** `kept` and the first branch of `followPages` in `screen/src/useLiveApp.ts`.

### Ordered lists are Steps, notices are Alerts, and the copy is shorter
**Agent call.** Sai, 2026-12-17, on a screenshot of a numbered list (a circle with its number, a line down to the next, a bold title, a muted note): "make sure we follow this for ordered lists", "less is more, there is still too much text", "if a component can be an alert, make it an alert", and an audit against GUI.md and the design-system-docs skill.
- **Steps** (`screen/src/Steps.tsx`) is that pattern. It replaces the plan and the waiting queue. I took "ordered list" to mean a list where the order is the point; History, the activity log, recording moments, measured sizes and the ranked patterns are left as they are.
- **Alert** (`screen/src/Alert.tsx`) has three tones, info, warning and error, from tokens that already exist. The system had no inline alert (its Alert dialog interrupts and its Toast goes away), so §1.4 allows adding one. It replaces eight copy-pasted `.warn` and `.tip` rules and every notice that used them.
- **Copy:** 27 long sentences became 15 and the longest are shorter. Two sentences that said the same thing in Cost (what changed, and the tip) became one alert.
- **`screen/DESIGN.md`** records the two patterns and the copy rule, written from the code, with a pointer in `AGENTS.md`.
- **Reversible:** `Steps.tsx`, `Alert.tsx` and their blocks at the end of `screen/src/screen.css`.

### A Models card says how each model has done
**Agent call.** Sai, 2026-12-16: it would be worth seeing, after using Backstage for a while, which model is better for design work, and asked for "a small overview, neatly arranged like in a dashboard widget." Sai approved building the table; the choices below are mine.
- **Where:** a "Models" button in the header, between Ship and Agents, opening a card with one tile for each model (the busiest first, four at most) and one sentence on what the two busiest can honestly be said to show. It reads every saved chat on this machine from the last 90 days: nothing new is recorded, and nothing leaves the machine.
- **What it measures:** requests (each credited to the model that wrote most of its reply), "right the first time", typical time, typical cost. Typical is the median.
- **"Right the first time"** is an agent's reading, not Sai's: a request that changed something on screen and was not followed, within half an hour, by a comment from the screen. It is judged only in chats where Sai comments from the screen at all, and only once half an hour has passed.
- **What it will not say:** it will not compare until each of the two busiest has five judged requests, and it says so when the two never worked in the same project. On the saved chats here, a first look gave Sonnet 10% and Fable 100%, but the two worked in different projects with different habits, so a bare gap would have misled.
- **Then a report card (same day, Sai: "thinking more like a report card. Sonnet-5.5 report card. would be fun!").** Each tile became a report card: a letter for right the first time, speed and cost, an overall letter, and a one-line teacher's comment. The bands are mine and fixed, so a letter means the same for every model: right the first time 90% / 75% / 60% / 40% for A to D; typical time 2 / 5 / 10 / 20 minutes; typical cost 10¢ / 50¢ / $1 / $2. The overall counts the first time double. Below five judged requests a card is Incomplete, with no letter. Reversible: `card()` in `screen/src/compare.ts`.
- **Not built:** comparing by kind of request, counting notes sent mid-work, or running a request on two models at once. Each is a later step if the card proves useful.
- **Reversible:** `plugin/lib/models.mjs`, the `/api/models` route in `daemon.mjs`, and `Models.tsx` with `compare.ts` in `screen/src/`.

---

## 2026-12-15

### The recording fix and contracts.md are released
**Decided.** Sai, 2026-12-15, in a dialog after seeing the before and after pictures: "Release it (Recommended)". Released as 0.0.38-m0.34: the recording's moments in one row, `contracts.md` with its pointer in `AGENTS.md`, and the "Up next" button's spacing token. The eleven Draft clauses stay Draft (O-9).

### A recording's moments sit in one row again
**Agent call.** Sai, 2026-12-15, on a picture of the comment box with a recording attached: "UI Bug: needs urgent fix." The dots for each moment were stacked one per line. The row was styled only inside the old comment popup (`.panel .clip-track`); when the box moved to the foot of the activity panel (0.0.33) that stopped applying, and the panel's own rule for lists (`.record ol`, a one-column grid) took over. The rule is now named through `.clip`, so it holds wherever a recording is shown, and `test/snap.mjs` checks the dots share one row.
- **Not touched:** the recording's picture is as wide as the box, so with one attached the log above is left very little height. Said to Sai, not changed.
- **Reversible:** two rules under "One dot for each moment" in `screen/src/screen.css`.

### This repo has a contracts.md
**Decided.** Sai, 2026-12-15: "Open item O-4 is approved. Need contracts.md. Please set it up based on the context.md file." Resolves O-4. `contracts.md` holds the numbered rules; this file keeps the decisions and their reasons. What is still Sai's to settle in it is O-9 to O-13.

### The calmer comment box and the X-ray card are released together
**Decided.** Sai, 2026-12-15: "Let's update please. I made changes to the Xray feature as well on the other chat, so let's consolidate and ship!" Released as 0.0.37-m0.33. Both changes sat uncommitted in the same folder (this chat's comment box, the other chat's X-ray card in `plugin/lib/live.mjs` and its check in `test/snap.mjs`), so consolidating was one commit of both, tested together.

### The X-ray card is a labelled card
**Decided.** Sai asked for it in the chat "Backstage app design system cleanup" and shipped it here on 2026-12-15. The card drawn in your app leads with the thing's name, then its tag and size in whole pixels, then labelled rows: Padding and Margin (each with a swatch matching its shaded band, and "none" when zero), Type as "family · size / line height · weight name", and Gap, Radius or Border only when the thing has them.
- **Agent calls (the other chat's):** the wording and order of the rows, weight names in place of numbers, the soft shadow.
- **Unchanged:** what the agent is told when you comment on an X-rayed thing.
- **Reversible:** `paintX` and `facts` in `plugin/lib/live.mjs`.

### One line of status above the comment box, not three around it
**Agent call.** Sai, 2026-12-15, on a screenshot of the foot of the activity panel: "Too many things happening here, btw." The picture had four stacked things: the queue line ("Working on REQ-18 …"), the last comment and its status (the same REQ-18 again), the box, and a note under it ("The agent is busy, so this waits its turn. Send it now instead") that repeats the button, which already reads "Add to queue". Sai did not say what to remove; these are my choices:
- While the queue line is on screen (the agent is busy, or something is waiting), the box does not show the "last comment" line. The queue line already names the request, what joined it, what is on its way and what is up next. With no queue line, the last comment and where it got to is the one line.
- The note under the box that explains what sending will do (busy: waits its turn, with "Send it now instead"; quiet chat that Backstage can run itself) shows once you have typed something. Anything that stops you sending or means the chat cannot be reached (not paired, did not send, too old, gone quiet and cannot be run, a failed run) still shows at once.
- The "Up next" button is 24px and no longer pushes the box down 10px when it appears; the foot is the same height in every state.
- **Lost:** "With a picture / With what you measured" on the last comment is not shown while the queue line is up. The queue list still says "With a picture".
- **Not touched:** the same request is still named in the head of the panel, in "You commented" in the log and on the bar under the canvas. Sai's picture was of the foot only.
- **Reversible:** `said` in `screen/src/Comment.tsx`, `queueShows` in `screen/src/Queue.tsx`, `typed` in the hint in `Comment.tsx`, `margin-block` on `.queue #queueBtn` in `screen/src/screen.css`. Not released.

## 2026-12-14

### Agents, the comment box fixes and the popover gap are released
**Decided.** Sai, 2026-12-14: "update!". Released as 0.0.36-m0.32.

### Agents sits at the top right, where Comment was
**Decided.** Sai, 2026-12-14: "I don't know what if any agents are even running, queued or paused or completed. I need an agents tab on the top right instead of comments. Let's use the same agents loading icon to show if anything's running." The Comment button is gone (the comment box lives at the foot of the activity panel). In its place: Agents, with the nine moving blocks and a count while anything is running. Behind it, every chat Backstage has seen in the last day, in every project, under Running, Queued, Paused and Completed, each with its project and branch, what it was asked, and where it has got to. A row opens that chat's screen.
- **Agent calls on what each word means:** Running is working now, including a run Backstage started itself. Queued is not running, with a comment waiting. Paused is waiting for your OK on a change, stopped by you, or silent for 20 minutes mid-request with nothing listening ("Stopped without finishing"). Completed is everything else. A chat nothing was asked of (a spare process Conductor keeps ready) is not listed. Completed shows the latest six.
- **Reversible:** `agents()` and `/api/agents` in `plugin/lib/daemon.mjs`, `screen/src/Agents.tsx`, `screen/src/Blocks.tsx`.
- **Touches:** helpers (subagents) inside a chat are not listed as agents of their own yet.

### Waiting comments sit above the comment box, the Send button is 1px further right, and every popover stands 8px off its button
**Decided.** Sai, 2026-12-14, on annotated pictures: "queued messages go up", "move button to right by 1 pixel", and "look at how close the modals are when I click each button on the top right, please fix that too".
- **Touches:** Agents, Ship, History, the app chip, the queue and the cost panel all use the same 8px gap and keep 12px from the window's edge.

### The panel polish and the running-chat fixes are released
**Decided.** Sai, 2026-12-14: "update". Released as 0.0.35-m0.31.

### A chat Backstage is running counts as working until that run ends, and can be stopped
**Agent call.** While Backstage's own run of a chat is alive, the chat is shown as working whatever else happens: a second copy of the chat finishing a turn elsewhere (you messaged it in Conductor) no longer marks it idle. A bar says "Backstage is running this chat in the background", warns when two copies are running, and has "Stop it". When the run ends, a comment that waited goes next. After a stop, a failure, or a run that ended without taking the comment, nothing starts again by itself.
- **Why:** Sai, 2026-12-14: "I have a request in queue but there's no way that it gets pushed from the queue?!" Found in the record: REQ-17 was handed over at 22:16:46 and the background run was still working on it 25 minutes later (30 tool calls, 7 changes). The screen said "Done" because `/backstage wake on` and `/backstage pair`, typed in Conductor at 22:26 and 22:28, opened a second copy of the chat, and its short turns ending marked the chat idle. The line under the comment box showed the comment with its status cut off, so it read as stuck.
- **Also found by test:** a run that ended without taking the comment would have been started again every 1.5 seconds. Guarded: Backstage tries once.
- **Reversible:** `turnOver`, `ended` and `tried` in `plugin/lib/daemon.mjs`; `stop`, `since` and `fail` in `plugin/lib/resume.mjs`; the `running` branch in `screen/src/Bar.tsx`.
- **Touches:** two copies of one chat still cannot be prevented, only said. Backstage cannot stop Conductor opening one.

### The comment box is one surface with one filled button
**Agent call.** After Sai's "there needs to be some kind of visual polish here" (2026-12-14, on the activity panel with the docked box): the field, what is attached and the row of tools sit on one surface (`--neutral-2`, a 1px inner line, `--radius-m`; inner corners are that radius less the padding). Attach, Point, Snap and Record are ghost buttons. The one filled button is the one that sends. "Send now" became a link beside the sentence that explains it ("Send it now instead"). The top bar's Comment button is secondary while the box is on screen. The log fades out over its last 24px in place of a rule. The status of the last comment is pinned so it is never cut off. "Show the working" sits on the line with the summary. Below 360px the tools keep their icons and lose their words.
- **Why:** two white buttons competed (Comment and Add to queue); six pills of equal weight sat under the field; the log was cut mid-line by a rule; the status that mattered was truncated.
- **Reversible:** `.composer` in `screen/src/screen.css`, the `field` wrapper and `tool` style in `screen/src/Comment.tsx`.
- **Touches:** supersedes "+, Point, Snap, Record on the left and the send button on the right" only in weight, not in order.

### Backstage runs a chat that has gone quiet, when you comment on it
**Decided.** Sai, 2026-12-14, asked in a dialog how a comment should reach a chat with no process: "Backstage wakes it". When a comment is queued for a chat that is idle with nothing listening, Backstage waits 1.5 seconds for a listener, then runs Claude Code's own resume on that chat in the background (`plugin/lib/resume.mjs`). The comment reaches it through the usual note hook. Comments already kept get a "Run it now" button in the bar. Resolves O-8.
- **Limits, agent calls:** it runs with the permission mode the chat last had and never a wider one; a chat that asks before it edits is not run, and its comment is kept as before. It uses the model the chat last used, and the copy of Claude Code that wrote the chat when Conductor still has it. It never runs in the preview or demo. `/backstage wake off` turns it off for a project.
- **Why:** Sai's choice. Measured: resuming keeps the same chat id and transcript; in a real-model test (`node test/quiet.mjs`) a comment sent to a chat whose process had ended was applied 14 seconds later with nothing typed.
- **Known costs:** the work shows in Backstage and may not appear in Conductor's chat view. If you message the same chat in Conductor while Backstage is running it, two processes share one chat.
- **Reversible:** `plugin/lib/resume.mjs`, `wakeQuiet` and `/note/wake` in `plugin/lib/daemon.mjs`, the `wake` branches in `screen/src/Comment.tsx` and `screen/src/Bar.tsx`.
- **Touches:** supersedes the wording in "A chat that has gone quiet says so, keeps the comment, and links to itself" for chats Backstage can run; that entry still describes the ones it cannot.

### X-ray, the docked comment box and the smaller loader are released, with the quiet-chat message
**Decided.** Sai, 2026-12-14: "Once you're done with my request, let's push the update." Released as 0.0.33-m0.29.

### A chat that has gone quiet says so, keeps the comment, and links to itself
**Agent call.** When no Claude Code process is listening for a chat, the comment box reads "This chat has gone quiet in Conductor, so nothing can reach it until you message it there. Your comment is kept and goes with that message.", with a link "Open the chat" that opens that exact chat in Conductor. The button reads "Save for the chat". A bar at the top says a comment is waiting. Outside Conductor there is no link.
- **Why:** Sai, 2026-12-14, on "This chat is not listening right now" beside a button reading "Fix": "this needs to be fixed, so how do we make the chat listen?" Found: Conductor runs a chat's process only around its turns. Backstage's own records show a comment waking a chat that had been idle for 31 minutes, and not one idle for 102 or 266 minutes; at the time of the screenshot the warsaw chat had no process at all. The four processes Conductor keeps ready for new chats do stay up, and their listeners belong to no chat.
- **Reversible:** `home` in `plugin/lib/daemon.mjs` (onEvent and the feed's `chat`), the `asleep` hint in `screen/src/Comment.tsx`, the `kept` branch in `screen/src/Bar.tsx`.
- **Touches:** O-8. This does not make the chat listen; it stops Backstage from implying it will, and makes handing the comment over one click and one message. Strikes backlog 8 in part.

### The comment box sits at the foot of the activity panel, with the queue above it
**Decided.** Sai, 2026-12-14, on an annotated picture: an arrow from the comment popup to the foot of the panel, "Queues (if any)" above a box reading "All comment controls can go here?", with +, Point, Snap, Record on the left and the send button on the right. Built that way. The Comment button in the top bar stays and takes you to the box, showing the panel first if it was hidden.
- **Why:** Sai's sketch. A box that is always there does not cover the work and keeps a half-written comment in view while you snap or record.
- **Agent calls inside it:** "+" attaches a picture from your computer. The idle send button reads "Send", not "Fix" (backlog 14). "About the screen" and the "Cmd+Enter" hint show only when they have something to say, and the box grows as you type, so the log keeps its room: in a half-width window the panel takes 56% of the height, up from 48%.
- **Reversible:** `screen/src/Comment.tsx` (the `composer` block), the `foot` passed to `Record` in `screen/src/App.tsx`, `.composer` in `screen/src/screen.css`.
- **Touches:** only the latest sent comment is listed under the box; the activity log and the queue row carry the rest.

### X-ray is its own switch, and reads what the page was told to do
**Decided** as a feature (Sai, 2026-12-14: "component x-rays. Meaning, you see padding, margins, font sizes, etc. when toggled on - measure and x-ray are separate features"); **agent call** in its details. Pointing at something shows its padding (darker band, dark numbers), its margin (lighter band, numbers in the accent colour), and a card with its size, padding, margin, font, and any gap, radius and border. A click holds it; "Comment on this" sends the comment about that element with those values.
- **Why:** the ruler measures the space you can see; X-ray reads the element's own settings. They take turns: switching one on switches the other off.
- **Reversible:** the block starting "// X-ray:" in `plugin/lib/live.mjs`; `xrayMode` in `screen/src/useLiveApp.ts`; the `style` line in `plugin/lib/layers.mjs`.
- **Touches:** it shows one element at a time, the one under the pointer, not every component at once.

### The running indicator is 14px across, down from 17px
**Decided.** Sai, 2026-12-14: "make this loading indicator 20% smaller". Supersedes the size in "Timeline markers are buttons, the time taken is shown, and the running indicator is bolder", 2026-12-14; it keeps that entry's stronger fade.

### What a request cost is released
**Decided.** Sai, 2026-12-14: "Okay, update." Released as 0.0.32-m0.28: the cost figure under the canvas and the panel that explains it.
- **Why:** Sai saw it in the demo and approved the update.
- **Touches:** telling the agent, while it is still working, that an edit changed nothing on screen is not built; Sai has been offered it as the next step.

### A request says what it cost, in three plain parts
**Agent call.** Under the canvas a request shows one figure ("about 42¢"). Behind it: Writing (what Claude wrote, thinking included), New reading (what it read for the first time) and Re-reading (the chat so far, read again on every reply), each with its cost, its tokens and one sentence on what it is. The panel says whether the request changed anything on screen, and totals the day, with how much went on requests that changed nothing.
- **Why:** Sai, 2026-12-14: "token wastage - we need to measure that", then "make them very human friendly and explain what each means". Claude Code records four token counts per reply; fresh input and cache writes are one idea to a person ("read for the first time"), so they are one line.
- **Where the numbers come from:** the chat's own transcript (`plugin/lib/spend.mjs`). Prices are Anthropic's list prices looked up on 2026-11-03 and kept in that file; a model without a price is shown in tokens only. Helpers' own transcripts are not counted yet.
- **Reversible:** `plugin/lib/spend.mjs`, `screen/src/spend.ts`, `screen/src/Cost.tsx`, and the `<Cost>` line in `screen/src/App.tsx`.
- **Touches:** "Nothing changed on screen" is flagged, not called waste: a decision written down or an answer in words costs tokens and changes no pixels.

### Measure, before and after, the folded log and the rest of the batch are released
**Decided.** Sai, 2026-12-14: "great - update :)". Released as 0.0.31-m0.27: Measure as a ruler, before and after for a moment and for a request, the right page photographed, the folded activity log, the request dropdown in the panel head, markers you can press, time taken, the bolder running indicator, and Ship's wording after a merge. Resolves O-5.
- **Why:** Sai saw each in the demo and approved the update.
- **Touches:** O-6 and O-7 stay open; `backlog.md` is unchanged.

### Measure is a ruler for the space, as PixelSnap is
**Decided.** Sai, 2026-12-14, with a video of PixelSnap: "measure doesn't work the way it should." Measure no longer asks you to click one thing and then another. Two arms reach from the pointer to the nearest edges and the label gives the space between them; a click keeps it; dragging measures an area, which tightens round what is wholly inside it; H and V drop guide lines, which can be dragged and which the arms stop at.
- **Why:** Sai's call. Supersedes "Measure works on the things in the page, not on pixels", 2026-12-14, which was an agent call.
- **How it finds edges:** from the page itself, not from pixels: text, pictures, controls, and boxes with a background, a border or a shadow (`survey` in `plugin/lib/live.mjs`). Wrappers that draw nothing are not edges. So an edge inside a photograph or a gradient is not found, which PixelSnap would find.
- **Touches:** O-5. The agent is told a space as "Npx across, from X to Y; and Npx down, from X to Y", and an area with what it was drawn round (`plugin/lib/measure.mjs`). A guide line is labelled with its position, where PixelSnap labels its length.

### The request dropdown heads the activity panel
**Decided.** Sai, 2026-12-14, on an annotated picture: "bring this here, sits better here. [Requests dropdown] <space between> Activity | Summary". The dropdown left the top bar and sits at the left of the activity panel's head, with the Activity and Summary tabs at the right. With the panel hidden (Expand) it returns to the top bar so it stays in reach.
- **Why:** Sai's call. The panel is about the request the dropdown names.
- **Touches:** Supersedes, in part, "The screen keeps its current layout", 2026-12-13: the rest of that layout stands. The rule that wrapped the dropdown under the top bar below 1000px now applies only while the panel is hidden.

### Looking back shows a moment's before and after, opened on the After
**Agent call.** Moving along the timeline to a change shows that change's before and after, not the plain picture. The line starts just left of what changed, the After label carries the accent ring, and what changed is boxed on the After side. "Changed regions" is still there, and choosing it is remembered. At the end of a request the pair is the whole request's.
- **Why:** Sai, 2026-12-14: "Moment should show after", "Scrubbing timeline should show before and after. the after needs to be highlighted."
- **Reversible:** `pairAt` in `screen/src/story.ts`; `view` and `cut` in `screen/src/Canvas.tsx`.
- **Touches:** in this view you cannot click the picture to comment on a part of it; choose Changed regions for that.

### Timeline markers are buttons, the time taken is shown, and the running indicator is bolder
**Agent call.** Each marker has a tooltip, "Go to moment" with what it was, and pressing it goes there. A finished request says how long it took under the canvas ("Done in 2 min 5 s") and on the timeline's line. The nine blocks beside "Claude is working" are 5px each (were 4px) and fade to 55% (was 35%).
- **Why:** Sai, 2026-12-14: "tooltip + text: Go to Moment", "time taken for an agent to finish not showing?", "agent running indicators not showing?". Watched in the demo, the indicator did show for the whole run; it was small and pale.
- **Reversible:** the marker block in `screen/src/Player.tsx`; `took` in `screen/src/story.ts`; `.blocks` in `screen/src/screen.css`.
- **Touches:** nothing else.

### A timeline marker is a change you can see, on the page the request is about
**Agent call.** A file used on several pages is now photographed on the page the request's comment was made on, then on the page on the canvas, and only then on the first page that uses it. What a framework adds in development (`nextjs-portal`, unless it shows an error) is left out of every picture. A picture is taken when a request starts, so its first change is measured against something.
- **Why:** Sai, 2026-12-14: "timeline moments should reflect correct changes." The record for REQ-3 in warsaw showed five edits and four markers, of which one was real: the pictures were of `/pages/dla` when the comment was on `/pages/dashboard`, a 32x48px Next.js badge counted as a change, and an edit with no earlier picture counted as one.
- **Reversible:** `pageFor`, `subjectOf`, `baseline` and the `hush` lines in `shot`, all in `plugin/lib/daemon.mjs`.
- **Touches:** O-6.

### A finished request offers its before and after
**Agent call.** When a request is done and the page differs, the canvas gains a third view, "Before and after", and a link "See before and after" under it. The two pictures sit on top of each other with a line you drag between them. They are the page when the request started and when it finished; without those, the page before its first change and after its last.
- **Why:** Sai, 2026-12-14: "once the agent has run, let's show a before and after snapshot for QA." A dragged line keeps both pictures at full size and in register, which side by side at half size does not.
- **Reversible:** `compareOf` in `screen/src/story.ts`, the `both` block in `screen/src/Canvas.tsx`, `outcome` in `plugin/lib/daemon.mjs`.
- **Touches:** backlog 18.

### The agent's reading and thinking is folded in the activity log
**Agent call.** Each stretch of reading code, searching and thinking aloud is one grey line ("Claude looked things up and thought it through", "4 steps"). "Show the working" unfolds them all and is remembered. Always shown: what you said, your rules being read, the plan, decisions, changes, checks run or missed, failures, helpers, and the agent's closing words.
- **Why:** Sai, 2026-12-14: "claude thinking is great but unimportant to the design output. maybe we should condense thinking info somehow."
- **Reversible:** `folded` and `isWorking` in `screen/src/activity.ts`; the switch in `screen/src/ActivityLog.tsx`.
- **Touches:** nothing else.

### In Ship, a link says where it goes and a GitHub job's name is quoted
**Agent call.** After a merge the popup is titled "Shipped" and reads "Your work is on main, released as v0.5.0." with the link "View release v0.5.0". A job GitHub runs is written as GitHub is running “Deploy to GitHub Pages”… with the link "Watch it run" ("View the run" once finished, "See why" when it failed). The list below is "Last 5 merges into main". No link in Ship reads "See it".
- **Why:** Sai, 2026-12-14, on the merged popup: "UX copy is poor." Two links both read "See it", and the job's name ran into our own sentence.
- **Reversible:** `RAN` in `screen/src/GitHub.tsx` and the `shipDone` block in `screen/src/Ship.tsx`.
- **Touches:** the wording checks in `test/ship.mjs`.

### Measure works on the things in the page, not on pixels
**Agent call.** In the live preview, pointing at something shows its size; a click starts from it and a second click on another thing keeps the space between the two (across and down, or the four insets when one is inside the other). H and V drop a guide line at the pointer, taking the nearest edge of what is pointed at when it is within 12px. At most 6 measurements and 8 guide lines.
- **Why:** Sai's reference was PixelSnap, which finds edges in the pixels on screen. Inside the app Backstage can read each element's real box, which is exact and gives the agent a name for each thing ("the Add button"), which a pixel distance cannot.
- **Reversible:** the block starting "// Measuring." in `plugin/lib/live.mjs`.
- **Touches:** O-5.

### What you measure reaches the agent as words Backstage worked out, with a picture
**Agent call.** "Comment on these" opens the comment box with the measurements listed and a picture of them attached. The comment tells the agent each measurement in CSS pixels. The numbers are recomputed in the daemon from the boxes (`plugin/lib/measure.mjs`); element names from the page are cleaned and marked as page text, not instructions.
- **Why:** Sai asked to "prompt the agent to fix up anything that needs to be fixed". An agent acts on "20px apart across" more reliably than on a picture of a line, and page text must not be able to pose as a note.
- **Reversible:** `describeMeasure` in `plugin/lib/measure.mjs` and the `sizes` line in `plugin/lib/steer.mjs`.
- **Touches:** O-5.

### Measure is hidden when the canvas is under 560px wide, and a reload of the app clears it
**Agent call.** Below 560px the canvas shows the app at under four tenths of its size, so the Measure switch is not shown. When the app reloads its page, what was measured is dropped and the hint comes back.
- **Why:** at 320 wide the labels covered the app (pictured on 2026-12-14). Measurements hold on to elements, and a reloaded page has new ones.
- **Reversible:** one `@container (max-width: 560px)` rule in `screen/src/screen.css`.
- **Touches:** O-5.

### The loader and the breadcrumb top bar are released
**Decided.** Sai, 2026-12-14: "update". Released as 0.0.30-m0.26: the "Claude is working" line with nine blocks, the lighter activity panel, and the top bar as a path. Resolves O-2.
- **Why:** Sai saw both in the demo and approved the update.
- **Touches:** the layout exploration (see "The screen keeps its current layout", 2026-12-13) was swept in the same release: `screen/src/proto/` and the `proto:layouts` block in `screen/src/App.tsx` are gone, and `App.tsx` is back to one inline layout.

## 2026-12-13

### The screen keeps its current layout
**Decided.** Sai, 2026-12-13, after seeing all four in the demo: "Nah, I think I like it as it is." The arrangement stays: one top bar, the app on the left, the activity on the right, the timeline across the bottom. Resolves O-1.
- **Why:** Sai's call. Rejected, so the same question is not asked again:
  - **Under canvas** (timeline under the app, activity full height): the track is about a third shorter.
  - **Two rows** (request on a second row beside what the agent is on): 45px less height for the app.
  - **Activity first** (request and activity on the left, app on the right): the app no longer starts at the left edge.
- **Touches:** `screen/src/proto/` and the `proto:layouts` block in `screen/src/App.tsx` stay until the next pull request, then are swept. The breadcrumb top bar and the loader are a separate question, O-2.

### The request picker takes a row of its own below 1000px, not 760px
**Agent call.** In `screen/src/screen.css` the rule that wraps `.request` under the top bar now starts at `max-width: 1000px`. The project path is still hidden only below 760px.
- **Why:** with the breadcrumb top bar (O-2) the path and the buttons left the picker 5px wide at 768 and 137px at 900. Measured in the demo at 768, 900 and 1440.
- **Reversible:** one media query in `screen/src/screen.css`, marked by the comment "Below this the path and the buttons leave the request under 240px".
- **Touches:** O-2. If the breadcrumb is rejected, this goes back to 760px with it.

### The layout picker leaves the arrow keys alone
**Agent call.** The picker in `screen/src/proto/Layouts.tsx` switches on the number keys 1 to 4 and on click. The prototype skill's specification also binds the left and right arrows; here they are not bound.
- **Why:** the arrows already step the timeline, and the request was to change no behaviour.
- **Reversible:** one `keydown` handler in `screen/src/proto/Layouts.tsx`.
- **Touches:** O-1.

### Layout options are shown in the demo and the preview only
**Agent call.** The picker and the three new layouts render only when the feed says `preview`, which is true for `node test/demo.mjs` and `sh plugin/scripts/preview.sh`. The installed Backstage renders the current screen, unchanged. Every layout is built from the same live parts as the real screen, and "Current" is the real screen itself, not a copy.
- **Why:** Sai asked for layouts "without changing functionality"; this repo has no routes to hold a `/proto` page, and the demo is where Sai already looks at unreleased work.
- **Reversible:** delete the block between `proto:layouts start` and `proto:layouts end` in `screen/src/App.tsx`, its import, and the folder `screen/src/proto/`, then rebuild.
- **Touches:** O-1.
