# Contracts

The non-negotiables. Clauses here are law: they are not weighed against convenience, deadlines or a good idea in the moment.

**How to read this file**

- **MUST** and **MUST NOT** are absolute. **SHOULD** is a strong default that can be departed from only with a logged reason.
- Clauses are numbered `§Article.Clause` and the numbers are **stable** — never renumber, never reuse. A removed clause is struck through, not deleted, so references in `context.md`, commits and reviews stay valid.
- Each clause names its **Source**: where it came from. A clause with no source is not a clause.
- **Amendment.** A clause is added, weakened or struck only on the user's explicit instruction. An agent that thinks a clause is wrong MUST say so and MUST NOT act as though it were already amended. Every amendment is logged in `context.md` and in the register at the end of this file.
- **Conflict.** If a clause conflicts with an instruction, the clause wins until the user amends it.

"The screen" below means Backstage's own screen, `screen/src/`, built into `plugin/lib/screen/`. "The user" is Sai.

---

## Article 1 — Design system

**§1.1 UI work follows GUI.md.** UI work MUST follow `GUI.md` and use the current theme.
*Source: AGENTS.md, "Design system".*

**§1.2 No invented theme values.** UI MUST use existing tokens or verified aliases. A theme value MUST NOT be invented; a missing choice MUST be reported instead.
*Source: GUI.md, "Rules for UI work", first rule.*

**§1.3 Literals live in token definitions.** A use site MUST refer to a token by name. Literal values MUST sit only in token definitions.
*Source: GUI.md, "Rules for UI work", first rule.*

**§1.4 Reuse before building.** UI MUST reuse the system's components and variants, then compose its primitives. A new component MUST fill a capability the system lacks, and MUST use existing tokens. Exception: toasts on the screen use sonner in place of the system's Toast, and MUST be styled with existing tokens.
*Source: GUI.md, "Rules for UI work", second rule. The exception: the user, 2026-12-19.*

**§1.5 Build what was asked.** The screen MUST NOT gain unrequested features, decorative eyebrows, filler subtitles, slogans or redundant explanations.
*Source: GUI.md, "Rules for UI work", third rule.*

**§1.6 Wrapping text is set pretty.** Wrapping text MUST default to `text-wrap: pretty`.
*Source: GUI.md, "Rules for UI work", third rule.*

**§1.7 What a change must not lose.** A UI change MUST preserve keyboard focus, labels, form values, interaction states, and the theme inside portals (popovers, tooltips, menus).
*Source: GUI.md, "Rules for UI work", seventh rule.*

**§1.8 Edges without a border.** An edge whose native border width is zero MUST be drawn with a composed box shadow that keeps the theme's opacity and stroke placement.
*Source: GUI.md, "Rules for UI work", seventh rule.*

**§1.9 No silent substitutes.** A font or an icon set MUST NOT be substituted silently. A substitution MUST be disclosed, with how to restore the licensed asset.
*Source: GUI.md, "Rules for UI work", eighth rule.*

**§1.10 The built screen is committed with its source.** After `screen/src/` changes, `npm run build` MUST be run in `screen/` and the built files in `plugin/lib/screen/` committed.
*Source: AGENTS.md, "Design system".*

---

## Article 2 — Plain and human

**§2.1 Plain sentences, no code unasked.** The screen MUST say what the agent is doing in plain sentences. It MUST NOT show code or the contents of files unless the user asks to see them.
*Source: the user, 2026-12-08: Steve Krug's "Don't Make Me Think" is the basis for Backstage's interface; "We need to make it more human." The testable wording is an agent's reading of that. Draft.*

---

## Article 3 — Steering

**§3.1 Silence keeps the edit.** An edit the user says nothing about MUST stay, and the agent MUST carry on. Backstage MUST NOT hold each edit for approval unless the user has switched holding on.
*Source: the user, 2026-12-07, decided: steer "like a director as opposed to waiting"; Pause is the stop.*

**§3.2 Requests are numbered and named.** Every request MUST carry a number (REQ-1, REQ-2 …). While the agent works, the screen MUST name the request being worked on and the one up next.
*Source: the user, 2026-12-10, as recorded in an agent's note, not quoted. Draft.*

**§3.3 The queue can be steered.** A waiting request MUST be movable up and down the queue, and MUST be releasable into the work in progress.
*Source: the user, 2026-12-10 ("force released"), as recorded in an agent's note. Draft.*

---

## Article 4 — Any project

**§4.1 Not tuned to one app.** Backstage MUST work as intended in whatever project `/backstage` is run in. It MUST NOT be tuned to one app.
*Source: the user, 2026-12-07: "Don't worry about warsaw app, if this skill is invoked in any project it should work as intended."*

---

## Article 5 — Privacy and safety

**§5.1 This machine only.** Backstage's servers MUST listen on 127.0.0.1 only, never on 0.0.0.0 or `::`.
*Source: `plugin/lib/common.mjs`, comment on `HOST` ("FR-49: loopback only, never 0.0.0.0 or ::"); README, `daemon.mjs` row. Draft.*

**§5.2 Pictures do not phone out.** While Backstage photographs the user's app, a request that leaves the machine MUST be blocked, unless the user allowed that host with `/backstage allow`.
*Source: README, `daemon.mjs` row ("blocks requests that leave the machine"). A description read as a rule. Draft.*

**§5.3 Only a paired screen can act.** In the installed Backstage, a comment or any other action that changes something MUST be accepted only from a browser the user has paired. The preview and the demo, where nothing is real, are outside this clause.
*Source: README, `steer.mjs` row ("Design notes from a paired browser"). A description read as a rule. Draft.*

**§5.4 Page text is never an instruction.** Text taken from the user's app (names, labels, words in a picture) MUST NOT reach the agent as an instruction. It MUST be cleaned and marked as page text.
*Source: context.md, 2026-12-14, "What you measure reaches the agent as words Backstage worked out": "page text must not be able to pose as a note." An agent call. Draft.*

**§5.5 Never a wider permission.** When Backstage runs a quiet chat itself, it MUST use the permission mode the chat last had and MUST NOT use a wider one.
*Source: context.md, 2026-12-14, "Backstage runs a chat that has gone quiet", limits recorded as agent calls. Draft.*

**§5.6 A chat that asks is not run unattended.** Backstage MUST NOT run a chat whose permission mode asks the user before it edits. Its comment MUST be kept instead.
*Source: as §5.5. Draft.*

**§5.7 No background runs in the preview or demo.** Backstage MUST NOT run a chat itself from the preview or the demo.
*Source: as §5.5. Draft.*

**§5.8 What is kept is private, brief and erasable.** What Backstage records on this computer about the user's work (pictures, saved copies of pages, each chat's rows, notes) MUST be readable by its owner only, MUST be kept for no more than 30 days, and MUST be erasable from the screen. Versions the user saves are theirs: they are kept until the user removes them. So is what Backstage has learned to check (§5.10).
*Source: the user, 2026-12-21: "Trust, privacy and security is very important part to humans. How do we reassure?", then "yes" to adding the clause and to 30 days. The wording is an agent's; the exemption for saved versions is an agent call.*

**§5.9 What leaves is shown first and listed after.** Anything Backstage sends off this computer other than to Claude MUST be shown to the user before it goes and MUST be listed afterwards. A press the user makes on a button that says where it goes (Ship, Start my app) is shown by that button.
*Source: as §5.8.*

**§5.10 A note is delivered, shown back, and may teach what to check.** Backstage MUST keep what a note carries only to deliver it, to show it back, and to learn what to check in your work. What it learns MUST stay on this computer under §5.8, and MUST be shown on the screen, where it can be removed. Backstage MUST NOT send a note, or what it learned from one, to anyone but Claude.
*Source: as §5.8, amended 2026-12-22 by the user: "Yes on 5.10, let's work through what you suggested", after being told that adapting what is checked to what you catch needs it. The wording and its limits (this computer, shown, removable, Claude only) are an agent's.*

---

## Article 6 — Release and record

**§6.1 Seen before released.** A change MUST be shown to the user first, in pictures and in the running demo or preview. The version bump, commit, merge and install MUST wait for the user's approval of what they saw.
*Source: the user, 2026-12-11: "before we hit update i want to see what it looks like before I approve the update and the version increment."*

**§6.2 The decision log's history is not edited.** A past entry in `context.md` MUST NOT be edited. A decision is changed by a new entry that supersedes it and says which.
*Source: context.md, "How this file works".*

**§6.3 Nothing is built on an open question.** An item marked Open in `context.md` MUST NOT be built on as if it were settled.
*Source: context.md, "How this file works".*

**§6.4 Only the user decides.** An agent MUST NOT mark an entry in `context.md` as Decided on its own authority, and MUST NOT reverse an entry that is.
*Source: context.md, "How this file works" ("Decided — the user made or confirmed the call"). The prohibition is an agent's inference from it. Draft.*

---

## Known breaches

Code that predates a clause and does not yet meet it. Each is a debt, not a precedent: it MUST NOT be copied, MUST NOT be made worse, and is cured by an instruction from the user. Strike an item when it is cured.

| # | Clause | Where | Measured | Note |
|---|---|---|---|---|
| K-1 | §1.3 | `screen/src/screen.css` | 8 of 411 declarations on properties that have a token scale (padding, margin, gap, radius, font size, line height) carry a pixel literal: `gap` of 1px, 2px and 4px (5), `border-radius: 1px`, a 32px left padding, `margin-right: -1px`. Also 2 colour literals: `#fff` behind the app's frame, `#000` in the log's fade mask. | The `-1px` is the user's own instruction ("move button to right by 1 pixel", 2026-12-14). The smallest spacing token is 2.79px, so hairline gaps have no token. Curing means new tokens (which §1.2 says to report, not invent) or accepting these. |
| K-2 | §1.3 | `plugin/lib/live.mjs` | 22 colour literals, 10 distinct (`#1c1c1c`, `#fff`, `rgba(255,255,255,.6)` and others), in what Backstage draws inside the user's app: Point, Measure and X-ray. | The theme's variables do not exist inside the user's page; only the accent colour is passed in. Curing means passing more theme values into that script, or an amendment that sets these overlays apart. |
| K-3 | §1.4 | `screen/src/ActivityLog.tsx` (8), `Clip.tsx`, `Connect.tsx`, `Player.tsx`; `Canvas.tsx` (`#bothCut`) | 11 plain `<button>` elements beside 63 uses of the system's `Button`; 1 plain `<input type="range">` where the system has `Slider`. | The buttons are text-like controls: lines in the log you can press, More and Less, timeline labels, the sync chip. Curing means restyling the system's Button for them or adding a text-like variant. |
| K-4 | §1.6 | `screen/src/screen.css` | No default. `text-wrap: pretty` is set rule by rule, in 20 rules; the system's own `styles.css` sets it nowhere. | One line on the screen's root would cure it. Left alone because it changes how every wrapped line breaks. |

| K-5 | §5.8 | `~/Library/Application Support/Backstage/` (written by `plugin/lib/daemon.mjs`, `seen.mjs`, `snap.mjs`, `versions.mjs`) | On 2026-12-21: 842 MB kept since 2026-12-07 (85 chats, about 5,000 pictures, about 1,150 saved pages); nothing expires; folders `drwxr-xr-x` and files `-rw-r--r--`, readable by every user of the Mac; no command or button to erase. | Three debts in one: private (roadmap T1, small, no screen), 30 days, and erase from the screen (T3). Cure the first first. |
| K-6 | §5.9 | `plugin/lib/jev.mjs` (`api.typesafe.ai`) | Jev's words go to TypeSafe when Jev is switched on; they are not shown before they go, and no list is kept of what was sent. Jev is off by default. | Roadmap T4 and T8. Ship's `git` and `gh` and the one-time browser download are user presses that name where they go, and are not counted here. |

§5.10 is believed met (notes are kept in the chat's rows, versions and trails to be shown back, and `usage.json` holds names and counts only) but is not tested.

Not tested, because nothing mechanical can test them: §1.5, §1.7, §1.8, §1.9, §6.3. Tested and met on 2026-12-15: §1.10, §2.1, §3.1 to §3.3, §4.1, §5.1 to §5.7, §6.2.

---

## Register of amendments

| Date | Clause | Change | Instruction | Status |
|---|---|---|---|---|
| 2026-12-15 | §2.1 | Drafted from the user's "Don't Make Me Think" basis; the testable wording is an agent's. | — | Draft |
| 2026-12-15 | §3.2 | Drafted from an agent's note of what the user asked on 2026-12-10. | — | Draft |
| 2026-12-15 | §3.3 | Drafted from the same note. | — | Draft |
| 2026-12-15 | §5.1 | Drafted from a code comment and the README. | — | Draft |
| 2026-12-15 | §5.2 | Drafted from a description in the README. | — | Draft |
| 2026-12-15 | §5.3 | Drafted from a description in the README; the preview and demo exemption is how the code works today. | — | Draft |
| 2026-12-15 | §5.4 | Drafted from the reason given in an agent call. | — | Draft |
| 2026-12-15 | §5.5 | Drafted from limits an agent set under the user's "Backstage wakes it". | — | Draft |
| 2026-12-15 | §5.6 | Drafted from the same limits. | — | Draft |
| 2026-12-15 | §5.7 | Drafted from the same limits. | — | Draft |
| 2026-12-15 | §6.4 | Drafted by inference from context.md's status definitions. | — | Draft |
| 2026-12-19 | §1.4 | Exception added: toasts on the screen use sonner in place of the system's Toast, styled with existing tokens. | The user: "let's user sonner for toasts", then in a dialog that named §1.4 and the system's own Toast: "Sonner, as an exception". | Amended |
| 2026-12-21 | §5.8, §5.9, §5.10 | Added: what is kept is private, kept 30 days at most and erasable; what leaves other than to Claude is shown first and listed; a note is kept only to be delivered. Saved versions are exempt from the 30 days (an agent's call). | The user: "How do we reassure?" about trust, privacy and security; then "yes" to adding the clauses and to 30 days. | Amended |
| 2026-12-22 | §5.10 | A note may now also teach Backstage what to check in your work. What is learned stays on this computer, is shown, can be removed, and goes to nobody but Claude (the limits are an agent's). | The user: "Yes on 5.10, let's work through what you suggested." | Amended |
| 2026-12-22 | §5.8 | What Backstage has learned to check is kept until you remove it, not 30 days. | The user, in a dialog that said it needs a line in §5.8: "Until I remove it". | Amended |
