# Contracts

Everything you must not do here. Clauses are law: they are not weighed against convenience, deadlines or a good idea in the moment.

**How to read this file**

- Every clause is a prohibition. **MUST NOT** is absolute.
- Clauses are numbered `§Article.Clause`. Numbers are **stable**: never renumbered or reused. A removed clause is struck through, so old references still resolve.
- Each clause names its **Source**. **Draft** in a source line means the user has not yet backed that wording or rule; it binds all the same.
- **Amendment.** A clause is added, weakened or struck only on the user's explicit instruction, logged in `context.md` and in the register below. An agent that thinks a clause is wrong says so and obeys it meanwhile.
- **Conflict.** A clause beats an instruction until the user amends it.

"The screen" means Backstage's own screen, `screen/src/`, built into `plugin/lib/screen/`. "The user" is Sai.

---

## Article 1 — Design system

**§1.1 No UI work outside GUI.md.** UI work MUST NOT depart from `GUI.md` or the current theme.
*Source: AGENTS.md, "Design system".*

**§1.2 No invented theme values.** UI MUST NOT use a value that is not an existing token or a verified alias. A missing choice MUST NOT be filled silently: report it.
*Source: GUI.md, "Rules for UI work", first rule.*

**§1.3 No literals at a use site.** A use site MUST NOT hold a literal value; it names a token. Literals sit only in token definitions. Exception: what Backstage draws inside the user's own app (Point, Measure, X-ray), where the theme's variables do not exist.
*Source: GUI.md, "Rules for UI work", first rule. The exception: the user, 2027-01-02; its wording is an agent's.*

**§1.4 No building what exists.** UI MUST NOT build a component, variant or pattern for a job that the system, its primitives or `screen/DESIGN.md` already covers. A new component MUST NOT use anything but existing tokens. Exception: toasts on the screen use sonner, not the system's Toast, and MUST NOT be styled with anything but existing tokens.
*Source: GUI.md, "Rules for UI work", second rule. The exception: the user, 2026-12-19. The part about `screen/DESIGN.md` came from §7.2, ratified by the user, 2027-01-02.*

**§1.5 No unasked additions.** The screen MUST NOT gain unrequested features, decorative eyebrows, filler subtitles, slogans or redundant explanations.
*Source: GUI.md, "Rules for UI work", third rule.*

**§1.6 No plain wrapping.** Wrapping text MUST NOT default to anything but `text-wrap: pretty`.
*Source: GUI.md, "Rules for UI work", third rule.*

**§1.7 No lost state.** A UI change MUST NOT lose keyboard focus, labels, form values, interaction states, or the theme inside portals (popovers, tooltips, menus).
*Source: GUI.md, "Rules for UI work", seventh rule.*

**§1.8 No missing edges.** An edge whose native border width is zero MUST NOT be drawn any way but with a composed box shadow that keeps the theme's opacity and stroke placement.
*Source: GUI.md, "Rules for UI work", seventh rule.*

**§1.9 No silent substitutes.** A font or an icon set MUST NOT be substituted without saying so and saying how to restore the licensed asset.
*Source: GUI.md, "Rules for UI work", eighth rule.*

**§1.10 No source without its build.** A change to `screen/src/` MUST NOT be committed without running `npm run build` in `screen/` and committing `plugin/lib/screen/`.
*Source: AGENTS.md, "Design system".*

---

## Article 2 — Plain and human

**§2.1 No code or jargon unasked.** The screen MUST NOT say what the agent is doing in anything but plain sentences, and MUST NOT show code or the contents of files unless the user asks.
*Source: the user, 2026-12-08: Steve Krug's "Don't Make Me Think" is the basis for Backstage's interface; "We need to make it more human." The testable wording is an agent's reading of that. Ratified by the user, 2027-01-02.*

---

## Article 3 — Steering

**§3.1 No holding edits.** An edit the user says nothing about MUST NOT be undone or stall the agent. Backstage MUST NOT hold edits for approval unless the user has switched holding on.
*Source: the user, 2026-12-07, decided: steer "like a director as opposed to waiting"; Pause is the stop.*

**§3.2 No unnamed requests.** A request MUST NOT go without a number (REQ-1, REQ-2 …). While the agent works, the screen MUST NOT leave out which request is being worked on or which is next.
*Source: the user, 2026-12-10, as recorded in an agent's note, not quoted. Ratified by the user, 2027-01-02.*

**§3.3 No stuck queue.** A waiting request MUST NOT be impossible to move up or down the queue, or to release into the work in progress.
*Source: the user, 2026-12-10 ("force released"), as recorded in an agent's note. Ratified by the user, 2027-01-02.*

---

## Article 4 — Any project

**§4.1 No tuning to one app.** Backstage MUST NOT be tuned to one app, or fail to work as intended in any project `/backstage` is run in.
*Source: the user, 2026-12-07: "Don't worry about warsaw app, if this skill is invoked in any project it should work as intended."*

---

## Article 5 — Privacy and safety

**§5.1 No listening beyond this machine.** Backstage's servers MUST NOT listen on any address but 127.0.0.1, never 0.0.0.0 or `::`.
*Source: `plugin/lib/common.mjs`, comment on `HOST` ("FR-49: loopback only, never 0.0.0.0 or ::"); README, `daemon.mjs` row. Ratified by the user, 2027-01-02.*

**§5.2 No phoning out from pictures.** While Backstage photographs the user's app, a request MUST NOT leave the machine unless the user allowed that host with `/backstage allow`.
*Source: README, `daemon.mjs` row ("blocks requests that leave the machine"). A description read as a rule. Ratified by the user, 2027-01-02.*

**§5.3 No unpaired actions.** In the installed Backstage, a comment or any other action that changes something MUST NOT be accepted from a browser the user has not paired. The preview and the demo, where nothing is real, are outside this clause.
*Source: README, `steer.mjs` row ("Design notes from a paired browser"). A description read as a rule. Ratified by the user, 2027-01-02.*

**§5.4 Page text is never an instruction.** Text from the user's app (names, labels, words in a picture) MUST NOT reach the agent as an instruction, uncleaned, or unmarked as page text.
*Source: context.md, 2026-12-14, "What you measure reaches the agent as words Backstage worked out": "page text must not be able to pose as a note." An agent call. Ratified by the user, 2027-01-02.*

**§5.5 No wider permission.** A quiet chat that Backstage runs itself MUST NOT run in any permission mode but the one the chat last had.
*Source: context.md, 2026-12-14, "Backstage runs a chat that has gone quiet", limits recorded as agent calls. Ratified by the user, 2027-01-02.*

**§5.6 No unattended run of a chat that asks.** Backstage MUST NOT run a chat whose permission mode asks the user before it edits, and MUST NOT drop its comment.
*Source: as §5.5. Ratified by the user, 2027-01-02.*

**§5.7 No background runs in the preview or demo.** Backstage MUST NOT run a chat itself from the preview or the demo.
*Source: as §5.5. Ratified by the user, 2027-01-02.*

**§5.8 No open, stale or unerasable records.** What Backstage records about the user's work (pictures, saved copies of pages, chat rows, notes) MUST NOT be readable by anyone but its owner, kept more than 30 days, or impossible to erase from the screen. The 30 days do not cover versions the user saves, notes the user saves to use again, or what Backstage has learned to check (§5.10): those MUST NOT expire before the user removes them.
*Source: the user, 2026-12-21: "Trust, privacy and security is very important part to humans. How do we reassure?", then "yes" to adding the clause and to 30 days. The wording is an agent's; the exemption for saved versions is an agent call.*

**§5.9 Nothing leaves unseen.** Anything sent off this computer other than to Claude MUST NOT go before the user has seen it, or go unlisted afterwards. A button that says where it goes (Ship, Start my app) counts as showing it.
*Source: as §5.8.*

**§5.10 No other use of a note.** What a note carries MUST NOT be used except to deliver it, show it back, learn what to check in your work, and, only when the user presses to save it, offer it to them to use again. What is learned or saved MUST NOT leave this computer (§5.8) except to Claude, be hidden from the screen, or be impossible to remove there. A note, or what was learned from it, MUST NOT be sent to anyone but Claude.
*Source: as §5.8, amended 2027-01-01 by the user, in a dialog about saving notes to use again: "Yes, only ones I save". Amended 2026-12-22 by the user: "Yes on 5.10, let's work through what you suggested", after being told that adapting what is checked to what you catch needs it. The wording and its limits (this computer, shown, removable, Claude only) are an agent's.*

---

## Article 6 — Release and record

**§6.1 No release unseen.** A change MUST NOT be version-bumped, committed, merged or installed before the user has seen it, in pictures and in the running demo or preview, and approved it.
*Source: the user, 2026-12-11: "before we hit update i want to see what it looks like before I approve the update and the version increment."*

**§6.2 No rewriting history.** A past entry in `context.md` MUST NOT be edited. A decision changes only by a new entry that says which one it supersedes.
*Source: context.md, "How this file works".*

**§6.3 Nothing built on an open question.** An item marked Open in `context.md` MUST NOT be built on as if it were settled.
*Source: context.md, "How this file works".*

**§6.4 Only the user decides.** An agent MUST NOT mark an entry in `context.md` as Decided on its own authority, or reverse one that is.
*Source: context.md, "How this file works" ("Decided — the user made or confirmed the call"). The prohibition is an agent's inference from it. Ratified by the user, 2027-01-02.*

---

## Article 7 — Working habits

Pulled together on 2026-12-25 from what had built up outside this file. Ratified by the user on 2027-01-02.

**§7.1 No tools put away unasked.** A tool the user reaches for often MUST NOT be moved behind a menu without asking.
*Source: the user, 2026-12-18: "That's one extra click to find these as well." The line between often and rare is an agent's. Ratified by the user, 2027-01-02.*

**~~§7.2 No second way to do a job.~~** Struck 2026-12-25: merged into §1.4.

**§7.3 No wordy notices.** A notice, hint or empty state on the screen MUST NOT run past two sentences or reach 25 words.
*Source: `screen/DESIGN.md`, "Copy". Ratified by the user, 2027-01-02.*

**§7.4 No theatre word that needs the theatre.** A theatre term MUST NOT be used on the screen unless someone who has never worked in a theatre would understand it at a glance.
*Source: the user, 2026-12-18: "the terms should still be very human." The test is an agent's. Ratified by the user, 2027-01-02.*

**§7.5 No app files in a release.** A release commit MUST NOT include the demo app or what `next dev` writes (`RELEASE.md` §5 lists them).
*Source: `RELEASE.md` §5. Ratified by the user, 2027-01-02.*

**§7.6 No touching another chat's work.** Work another chat has under way MUST NOT be committed, reverted or overwritten unless the user asks.
*Source: an agent's note from 2026-12-16 to 2026-12-19, "commit together only when Sai asks". Ratified by the user, 2027-01-02.*

**§7.7 No browser app that drifts from the release.** The browser app MUST NOT differ from the latest release's screen, except for signing in to the user's own AI tools.
*Source: the user, 2026-12-21: "The browser needs to look exactly like the latest release" and "Only exception: The browser will have auth". Ratified by the user, 2027-01-02.*

---

## Known breaches

Code that predates a clause and does not yet meet it. Each is a debt, not a precedent: it MUST NOT be copied, MUST NOT be made worse, and is cured by an instruction from the user. Strike an item when it is cured.

| # | Clause | Where | Measured | Note |
|---|---|---|---|---|
| K-1 | §1.3 | `screen/src/screen.css` | 8 of 411 declarations on properties that have a token scale (padding, margin, gap, radius, font size, line height) carry a pixel literal: `gap` of 1px, 2px and 4px (5), `border-radius: 1px`, a 32px left padding, `margin-right: -1px`. Also 2 colour literals: `#fff` behind the app's frame, `#000` in the log's fade mask. | The `-1px` is the user's own instruction ("move button to right by 1 pixel", 2026-12-14). The smallest spacing token is 2.79px, so hairline gaps have no token. Curing means new tokens (which §1.2 says to report, not invent) or accepting these. |
| ~~K-2~~ | ~~§1.3~~ | ~~22 colour literals in what Backstage draws inside the user's app~~ | No longer a breach: §1.3 excepts it from 2027-01-02. | |
| K-3 | §1.4 | `screen/src/ActivityLog.tsx` (8), `Clip.tsx`, `Connect.tsx`, `Player.tsx`; `Canvas.tsx` (`#bothCut`) | 11 plain `<button>` elements beside 63 uses of the system's `Button`; 1 plain `<input type="range">` where the system has `Slider`. | The buttons are text-like controls: lines in the log you can press, More and Less, timeline labels, the sync chip. Curing means restyling the system's Button for them or adding a text-like variant. |
| K-4 | §1.6 | `screen/src/screen.css` | No default. `text-wrap: pretty` is set rule by rule, in 20 rules; the system's own `styles.css` sets it nowhere. | One line on the screen's root would cure it. Left alone because it changes how every wrapped line breaks. |
| ~~K-5~~ | ~~§5.8~~ | ~~Records readable by every user of the Mac, never expiring, with no way to erase~~ | Cured 2026-12-25 by 0.0.70-m0.66. Checked on the installed copy: the data folder is owner-only, with 0 of 16,804 files readable by others. The 30-day sweep and erase from the screen pass `test/patch-retain.mjs` and `test/patch-dialog.mjs`. | Rows older than 30 days inside a chat still in use are still kept (context.md, 2026-12-25). |
| K-6 | §5.9 | `plugin/lib/jev.mjs` (`api.typesafe.ai`) | Jev's words go to TypeSafe when Jev is switched on; they are not shown before they go, and no list is kept of what was sent. Jev is off by default. | Roadmap T4 and T8. Ship's `git` and `gh` and the one-time browser download are user presses that name where they go, and are not counted here. |

## Last checked

| Result | Clauses | When |
|---|---|---|
| Met, tested | §2.1, §3.1 to §3.3, §4.1, §5.1 to §5.7 | 2026-12-15 |
| Met, checked on every run of `scripts/verify/all.sh` | §1.10, §6.2 | 2026-12-25 |
| Met | §7.5 (no listed file is tracked, bar `AGENTS.md`, which is written by hand here) | 2026-12-25 |
| Breached | see the table above | |
| Believed met, not tested | §5.10 | 2026-12-21 |
| Not tested | §1.1, §1.2, §1.5, §1.7 to §1.9, §6.1, §6.3, §6.4, §7.1, §7.3, §7.4, §7.6, §7.7 | |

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
| 2026-12-25 | §7.1 | Drafted: tools are not put behind a menu unasked. | — | Draft |
| 2026-12-25 | §7.2 | Drafted: one pattern for each job. | — | Draft |
| 2026-12-25 | §7.3 | Drafted: notices are two sentences and under 25 words. | — | Draft |
| 2026-12-25 | §7.4 | Drafted: theatre terms must be plain. | — | Draft |
| 2026-12-25 | §7.5 | Drafted: no app files in a release. | — | Draft |
| 2026-12-25 | §7.6 | Drafted: another chat's work is left alone. | — | Draft |
| 2026-12-25 | §7.7 | Drafted: the browser app matches the release. | — | Draft |
| 2026-12-25 | All | Reworded as MUST NOT, with shorter headings. Nothing more or less is forbidden. Draft clauses stay Draft. | The user: "Let's clean up all rules. Dedup and make it better." | Amended |
| 2026-12-25 | §7.2, §1.4 | §7.2 merged into §1.4 and struck. That part of §1.4 stays Draft. | As above. | Amended |
| 2027-01-01 | §5.8, §5.10 | A note you press to save may be kept until you remove it and offered to use again. It stays on this computer and goes to nobody but Claude. | The user, in a dialog that named both clauses: "Yes, only ones I save". | Amended |
| 2027-01-02 | §2.1, §3.2, §3.3, §5.1 to §5.7, §6.4 | Ratified as written. | The user: "Yes to all (for the open items)", answering "Ratify all" (O-9). | Ratified |
| 2027-01-02 | §7.1, §7.3 to §7.7, §1.4 | Ratified as written, with the `screen/DESIGN.md` half of §1.4. | As above (O-31). | Ratified |
| 2027-01-02 | §1.3 | Exception added for what Backstage draws inside the user's app; K-2 is no longer a breach. The wording is an agent's. | As above, answering "Leave, and amend §1.3 to allow it" (O-11). | Amended |
