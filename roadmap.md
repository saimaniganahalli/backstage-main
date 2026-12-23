# Roadmap

Where Backstage goes next, in the order an agent would do it. **This is a proposal, not a decision:** nothing here is Decided until Sai says so (§6.4), and an item that rests on an Open question in `context.md` is marked and is not built on (§6.3). `backlog.md` holds the items' detail and files; `context.md` holds the decisions. Written 2026-12-21, against 0.0.61-m0.57 plus the unreleased walk-through.

## What Backstage is for

You steer a coding agent like a director: watch it work on your running app, point at the exact spot, say what you want, and keep or undo what it did (§3.1). Everything on the screen either helps you **see** the work (canvas, timeline, before and after, walk-through), **say** what you want (notes, pictures, queue), or **check** it (Measure, X-ray, Tokens, Ship).

## Where it stands

- **The core loop works and is what gets used.** In the three days counted (2026-12-19 to 21, one user, mostly building Backstage with Backstage): timeline 261, notes 40, notes pointed at a spot 38, Snap 34, notes with a picture 28, screen sizes 22, queue 15. Measure, X-ray, Tokens, Record, Ship and Connect were each used 2 to 5 times. Three days and one person is too little to prune on; two weeks is the line the Usage page itself names.
- **The last week went to layout and polish.** Of the 20 gaps in `backlog.md`, none is fixed. Items 1 to 3 (a note that can fail without a word, a screen that disagrees with itself about whether the agent is working, a held edit with a hidden deadline) are in the loop you use most. O-7, "which go first?", has been open since 2026-12-14.
- **It is only proven on this computer, by its author.** `test/any-project.mjs` passes on made-up projects. The one rehearsal on a real chat found two faults at once (backlog 19 and 20), both in the pictures the walk-through is built from.
- **The record is ahead of the ratification.** 11 clauses in `contracts.md` are still Draft (O-9), and 4 known breaches wait (K-1 to K-4).
- **Health check, 2026-12-21:** see the last section.

---

## Now: make the loop trustworthy

Ordered. Each item is a release or part of one. None adds a feature.

**Status, 2026-12-21: N0 to N5 are built and not yet released** (see the entry at the top of `context.md`). N1's release half was already done by 0.0.62, and what is left of N1 is Sai's call on whether the demo app files are committed. Backlog 18 and 19 turned out to be fixed already. Next on the list is the release, once Sai has seen the pictures (§6.1), then "Next".

| # | What | Why first | Backlog / open |
|---|---|---|---|
| N0 | **A private data folder (T1).** Backstage's data folder and everything in it readable by you alone (0700 and 0600), repaired on start for what exists, with a test that fails if anything is wider. No screen. Ahead of N1 on Sai's word, 2026-12-21. | The cheapest cure for known breach K-5, and §5.8 is law now. | K-5 |
| N1 | **Show and release the walk-through.** It is built (`screen/src/Walk.tsx`, `test/walk.mjs`, 33 checks) and not released; §6.1 needs Sai's look at pictures first. Tidy the tree at the same time: `next dev` wrote `app/`, `public/`, `package.json` and others that every release leaves out by hand (RELEASE.md). Decide whether they are committed, ignored or removed. | It is done work sitting unseen, and the stray files make each release a judgement call. | — |
| N2 | **One truth about "is the agent working".** The canvas, the queue, the note box and the status say it four ways; a request answered in words alone stays at "Reading"; a request stopped with Esc reads "Done"; one finished without a visible change stays at "The agent has it". | The screen's first job is to say what the agent is doing (§2.1, §3.2). Four items are one fault. | 2, 4, 6 |
| N3 | **A note never fails in silence.** A sending state (no second press sends twice), a different message when Backstage is down and when a retry cannot work, and one way of saying "Backstage is not reachable". Held edits say when they will be undone, and Keep it and Undo it say what happened. | Notes are the product. A lost note costs the user's trust, and a double send costs the agent's time. | 1, 3, 13 |
| N4 | **The pictures can be believed.** Never light Backstage's own button as a change; a picture of the browser's error page is not a change; a request released from the queue gets a picture from its start. | The walk-through and Changed regions are only as good as these pictures, and N1 puts them front and centre. | 18, 19, 20 (and O-6) |
| N5 | **First run and "not connected" tell you what to press.** One name for "your app is not running" and a button where you see it; the empty states each say the next action. | The first minute decides whether anyone else tries it (see O-19). | 7, 10 |

**Done when:** each item's backlog entry is struck, the matching check is in a test, and the Usage page shows no new "pressed, nothing happened" gaps. Run each against a real chat, not only the demo.

## Next: prove it anywhere, and say what went wrong

| # | What | Why | Backlog / open |
|---|---|---|---|
| X1 | **A rehearsal in five real projects**, written down as a routine: a Next.js app, a Vite app, a plain static site, a monorepo, and one with no dev server. Fix what turns up in Backstage, never in the project (§4.1). Make the routine a test where it can be one. | §4.1 is a contract and today it is proven on made-up projects. The first real rehearsal found two faults. | — |
| X2 | **Failures say what, not only that.** The error text Backstage already collects reaches the screen; Ship's git and GitHub errors name a next step. | "The page broke here" is a dead end. | 11, 12 |
| X3 | **Ship says only what is so.** "Released" only when a version was released; the merge confirm shows the notes it promises; the popup does not hide merges. | A button that overstates is worse than a missing one, and Ship publishes. | 5 |
| X4 | **One name per action.** "Send now" and "Release now"; "Back to now", "Jump to now" and "Now, not saved"; "Done" four times in Ship. A pass over the copy against the theatre words and Krug. | Labels are the cheapest fix with the widest reach. | 14, 15, 16, 8, 9 |
| X5 | **Release without ceremony.** Turn the steps in `RELEASE.md` into one script that builds, runs the tests in the background, and stops where a person must look. Give the 13 tests one entry point, fix the `qa-point` flake, and make the tests safe when several chats share the folder. | Releases are daily and every one repeats the same hand-run loop. | — |

## Later: choices that need Sai first

Not built until the question is answered. The plan under each is a recommendation.

| # | Question | Recommendation | Open |
|---|---|---|---|
| L1 | **Browser, or a screen in the browser you already use?** The Electron spike reads tokens exactly and would end K-2, but costs 278 MB and a second product to ship. | Decide after Now and Next. Reliability first, because a browser inherits every fault in the loop. Ask again with a month of usage data. | O-14 |
| L2 | **Who is it for?** Today Sai installs it himself (`install.sh`). Anyone else needs an installer that does not live in a home folder, signing, an update channel and a first-run page. | Say it out loud before building any of it. If it stays personal, skip it and keep X1 smaller. | O-19 |
| L3 | **Keep the checking tools?** Measure, X-ray and Tokens are a large share of the code (`live.mjs` alone is 806 lines) and 3 to 5 uses each in three days. | Do not cut yet. Look again after two weeks of counts, and ask what a "use" means for a tool you reach for rarely but need. | O-20 |
| L4 | **Ratify or strike the 11 Draft clauses and settle K-1 to K-4.** One sitting, and then nothing built can silently drift from them. | Do it before X1: a rehearsal needs clear rules to test against. | O-9 to O-13 |
| L5 | **The auto-connect line for a design-system page** (0.9, 0.7 or 0.8). | 0.7, as built. A test on real apps' links would firm it up, and X1 can supply them. | O-18 |
| L6 | **Versions per "#" page**, **drag to reorder the queue**, and **a key moment** (O-6). | Small. Take each when something in Now touches the same code. | O-15, O-6 |
| L7 | **Offered, not chosen:** hover a timeline point to preview that moment; start a note from a moment with its picture; compare a past moment with now. | They deepen "see". Take one only after the walk-through has been used for a week. | — |
| L8 | **Teach Backstage which spots matter (the traced windows).** Today the spots come from a fixed rule: 8 px cells, a colour distance over 60, at least 3 strong pixels, changed cells within 16 px joined, snapped to the words or control under them (`regionDiff` and `snapSpots` in `plugin/lib/daemon.mjs`, `lightOf` in `screen/src/story.ts`). Those numbers are guesses. Training it means giving it your judgement, in three stages: **(1) Collect.** On each window in the walk-through, one press for "this one is right / too big / not a change / you missed one", kept on this computer beside the two pictures (they are already saved, §5.8). **(2) Tune.** Score the rules against those answers (how much of each window you kept, how many you threw out, how many you missed) and choose the numbers that score best, per kind of change. No model: a search over six numbers. **(3) Only then a model**, a small ranker over each spot's size, position, text under it and what the agent said it was changing, if the tuned rules still miss. | Do (1) first and soonest: it costs one small control and every later step needs it. Do not train on pictures of your apps anywhere but here, and never send them out without showing them first (§5.9). Expect to need around 200 answers before (2) beats the guesses; at your pace that is a few weeks. Skip (3) unless (2) plateaus. | — |

## Trust and privacy: a thread through all three

People trust a tool that is **specific, checkable and in their hands**, not one that says "your data is safe". Each item below is a thing to show or a control to give. Written 2026-12-21 after a read of what Backstage keeps (Application Support, this computer).

**What the read found (checked on this computer, not from the code's intent):**
- Backstage keeps everything it has seen since 2026-12-07: 842 MB, 85 chats, about 5,000 pictures and 1,150 saved copies of pages of your app (one is a 594 KB admin page), plus each chat's rows. Nothing expires. I found no command or button to forget any of it.
- The data folder and its files are readable by any user of the Mac (`drwxr-xr-x`, `-rw-r--r--`). Pairing keys are stored as hashes, so that file is the lesser worry; the pictures and pages are not.
- Outside addresses: the only one in Backstage's own code is Jev's (`api.typesafe.ai`), off by default. A one-time browser download and Ship's `git` and `gh` are the others. The agent itself, Claude, receives what a note carries.
- Already true and worth saying out loud: loopback only (§5.1), outside requests blocked while photographing your app (§5.2), only a paired screen can act (§5.3), page text is never an instruction (§5.4), a quiet chat is never run with a wider permission (§5.5 to §5.7), and counts keep names, never what you wrote (Usage).

| # | What | Horizon |
|---|---|---|
| T1 | **Private by default.** The data folder and its files readable by you alone (0700 and 0600), repaired on start for what exists. A test that fails if one is wider. | Now, as N0, first. It needs no screen. |
| T2 | **Honest status is the first reassurance.** N2 and N3 are trust items: a "Done" that is not so, or a note that fails in silence, costs more trust than any policy page can earn. | Now |
| T3 | **Keep, and forget.** Keep things 30 days (decided) and say how much space they take; "Forget this request", "Forget this chat", "Forget everything"; and a list of pages Backstage must not photograph or keep. | Next |
| T4 | **A receipt, not a promise.** One line on the screen and `/backstage privacy` that say, with real counts, "Nothing has left this computer today. 3 outside requests blocked. 4 notes sent to Claude. 0 to Jev." Pressing it lists each. | Next |
| T5 | **See what a note carries before it goes.** Your words, each picture, each measurement, and page text shown in quotes as page text. One look, one press to send. | Next |
| T6 | **Promises in plain words, each with its proof.** A short page written from Article 5, each sentence beside the test that proves it; a test that fails if Backstage opens a connection to any address it does not name. | Next |
| T7 | **Pictures that hide what is personal.** Mask what was typed into fields, and the obvious (emails, card-like numbers), in what is saved. Not a promise to find everything, so it must say so. | Later. Needs a decision on what "personal" is, and how well it can be done. |
| T8 | **Jev shows its words.** The exact words about to go to TypeSafe are shown the first time, and each send is listed in the receipt. | With T4 |

**Voice, in the places trust is felt.** Say who did what (you, Backstage, Claude); say what happened and what to press, never "something went wrong" (X2, N5); admit limits ("I could not tell whether that worked"); and keep the theatre words only where they stay plain. This is the work of N2, N3, N5, X2 and X4, and is not a separate pass.

**Clauses, enacted 2026-12-21 on Sai's "yes".** §5.8 (what is kept is private, kept 30 days at most, and erasable; saved versions exempt), §5.9 (what leaves, other than to Claude, is shown first and listed after) and §5.10 (a note is kept only to be delivered). The code does not meet §5.8 or §5.9 yet: those are known breaches K-5 and K-6 in `contracts.md`. T1 cures the first part of K-5, T3 the rest, and T4 and T8 cure K-6.

## What to leave alone

- **The design-system page.** It took most of 12-20 and 12-21 and Hoplite's site now blocks automated reads (Vercel bot check), so "follow it exactly" cannot be checked. Keep it as it is until the owner lets us in or Sai says the source.
- **New canvas tools and new panels.** The counts do not ask for them.
- **Splitting `daemon.mjs`** (1,573 lines). Do it a piece at a time when a Now item touches that piece, not as a project.

## Questions for Sai

1. Do you agree with the order in Now, or should something move? (O-7)
2. Who is Backstage for beyond you? (L2, new O-19)
3. Ratify or strike the Draft clauses? (L4, O-9)
4. May the stray Next.js files from `next dev` be ignored in git? (N1)
5. Keep the checking tools until two weeks of counts? (L3, new O-20)

## Health check

Run on 2026-12-21 in this tree (the unreleased walk-through included), one after another: any-project, steer, snap, timeline, keys, walk, resize-working, ui-sdk, jev, models, usage, fab, hash-pages and design-find. **All 14 passed.** Not run: `qa`, `qa-point` (a known timing flake) and the benchmarks. The tests prove the screen does what it was built to do; they do not catch what the backlog lists, such as a note that fails in silence or a picture of the browser's error page.
