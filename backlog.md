# Backlog

Parked work, with the files each item touches. Strike an item when it ships.

## From the state inventory of 2026-12-14

A read of every state and call to action on the screen, by flight stage. Found by reading the code, not by using the screen. The first, second and fifth were checked against the source by a second read; the rest were not.

### In flight
1. ~~**Sending a comment can fail in silence.** With Backstage down, Fix throws and shows nothing. Any refusal becomes "That did not send. Try again." even when a retry cannot work. There is no sending state, so a second press sends twice. `screen/src/Comment.tsx` (send).~~ Built, not released (2026-12-21, N3). A send says why it did not go in plain words (`screen/src/failure.ts`), keeps the note in the box, and shows Sending… so a second press is ignored. Checked in `test/stand.mjs`.
2. ~~**The screen disagrees with itself about whether the agent is working.** After two quiet minutes the canvas says "Done" while the queue says "Working on" and Comment says "The agent is busy". A request answered in words alone stays at "Reading". `screen/src/story.ts`, `Queue.tsx`, `Comment.tsx`, `Status.tsx`.~~ Built, not released (2026-12-21, N2). One word for where the agent stands (`standOf` in `story.ts`), the daemon's `idle`, used by the canvas, the queue line and the note box; a quiet chat is "quiet", not Done, until 20 minutes; a words-only answer is "Answered in words". `test/stand.mjs`, `test/steer.mjs`.
3. ~~**A held edit has a hidden time limit and silent buttons.** An unanswered hold is undone at its deadline; Keep it and Undo it show neither failure nor confirmation. `plugin/lib/daemon.mjs`, `screen/src/Bar.tsx`, `App.tsx`.~~ Built, not released (2026-12-21, N3). The bar says when an unanswered hold is undone; Keep it and Undo it say what happened, including "too late". The deadline is the daemon's own (`row.deadline`).

### Post flight
4. ~~**A request stopped with Esc is shown as "Done".** `plugin/lib/daemon.mjs` (interrupt), `screen/src/story.ts`.~~ Built, not released (2026-12-21, N2). Esc and Stop write a closing row marked `stopped`; the canvas says "Stopped before it finished" and the queue line "Stopped". `test/steer.mjs`, `test/stand.mjs`.
5. **Ship says things that are not so.** The button reads "Released" after a merge with no version; "See what changed" opens a popup that hides the merges when you have changes; the merge confirm promises "these notes" without showing them. `screen/src/Ship.tsx`, `GitHub.tsx`.
6. ~~**A comment the agent finished without a visible change stays at "The agent has it".** `screen/src/Comment.tsx` (sent list).~~ Built, not released (2026-12-21, N2). A note the agent was handed becomes "answered" ("The agent finished. Nothing on the screen changed") or "stopped" when the turn ends; a closing picture 15 s later can still turn it into "changed". `test/steer.mjs`.

### Empty and first run
7. ~~**First run gives no next action.** A bare "/" in the top bar, "Waiting for the agent to start", "No activity yet.", a blank timeline, a Ship popup that loads forever, and a Comment box disabled without a reason. `screen/src/App.tsx`, `Status.tsx`, `Record.tsx`, `Player.tsx`, `Ship.tsx`, `Comment.tsx`.~~ Built, not released (2026-12-21, N5), in part. Done: the canvas says your app is not connected and has a Connect your app button; "Nothing asked yet"; the activity panel and the timeline say what will fill them; Ship says after 10 s when it is taking too long. Not found on a first run: a bare "/" (the project's name sits beside it) and a Comment box disabled without a reason (it says to pair). Not touched: nothing else.

### Pre flight
8. **A comment parked on you is invisible once the popup closes.** "Not listening" is explained only in the Comment hint; after Esc the queue reads "Finished … Up next" as if the next one were starting. `screen/src/Comment.tsx`, `Queue.tsx`, `Bar.tsx`.
9. **On an older request the Live switch does nothing and there is no way back.** No notice, no "Jump to now", no queue row when idle. `screen/src/App.tsx`, `Player.tsx`, `Queue.tsx`.

### Error and blocked
10. ~~**"Your app is not connected" has five names and no button where you see it.** "out of sync", "No app running", "Not connected to your app", "Backstage cannot see your app", and "No dev server … no frames … /backstage url". One empty state points to a control called "Your app, live", which does not exist. `screen/src/Connect.tsx`, `Canvas.tsx`, `plugin/lib/daemon.mjs`.~~ Built, not released (2026-12-21, N5). One name, "Not connected" / "Connected", in the chip, the bar, the canvas and the panel, with a button where you see it. The control "Your app, live" is no longer pointed at. The daemon's own NO_SERVER sentence is kept for the log and the notes.
11. **Failures say that something failed, never what.** "did not work", "the page broke here" and "error on screen" carry no error text, though it is collected. `screen/src/activity.ts`, `Status.tsx`, `story.ts`.
12. **Ship's git and GitHub errors are raw.** "This repository has no GitHub remote yet.", "gh is not installed", and git's own output, with no next action. `plugin/lib/ship.mjs`, `screen/src/Ship.tsx`.
13. ~~**Backstage being down is said two ways.** "Backstage is not running. Type /backstage in the chat." under the canvas; "Backstage is not reachable." everywhere else, and the top bar says nothing. `screen/src/Status.tsx`, `useFeed.ts`.~~ Built, not released (2026-12-21, N3). One sentence for Backstage being down (`DOWN` in `failure.ts`), under the canvas, in the top bar, in the panels and in the note box.

### Calls to action
14. **Labels that do not say what happens.** "Fix" sends a comment; "Draft" opens history; "in sync" opens the app popup; "Expand" and "Show activity" are not a pair; "Show it" names two different chats. `screen/src/Comment.tsx`, `History.tsx`, `Connect.tsx`, `Canvas.tsx`, `Bar.tsx`.
15. **One action, two names.** "Send now" in Comment and "Release now" in the queue; "Back to now", "Jump to now" and "Now, not saved". "Live" means your running app on the canvas and following the work on the timeline. `screen/src/Comment.tsx`, `Queue.tsx`, `Bar.tsx`, `Player.tsx`, `Canvas.tsx`.
16. **"Done" is a button in Ship four times and the last stage of the timeline.** `screen/src/Ship.tsx`.

## Other
17. **The queue button can read "Up next:" with nothing after it** (context.md O-3). `screen/src/Queue.tsx`.
18. ~~**A request released from the queue has no picture from its start**, so its before and after falls back to the first and last change. `plugin/lib/daemon.mjs` (baseline runs on a typed message only).~~ Found already true (2026-12-21): `carriedOn` in `daemon.mjs` has photographed a released request from its start since 0.0.39. The entry was written from a read, not from use. `test/pictures.mjs` now keeps it so.
19. ~~**A change can be lit on Backstage's own button.** In a rehearsal on a real chat (2026-12-21) the region marked as changed was the small Backstage button in the corner of the app, not what the request changed. Shows in Changed regions and in the walk-through. `plugin/lib/daemon.mjs` (the region), `plugin/lib/fab.mjs`.~~ Shipped in 0.0.64. The button was the app's own toolbar, photographed part-way through sliding in, not Backstage's; pictures are now taken with the page at rest (see context.md, "The camera photographs the page at rest").
20. ~~**A picture taken while the app was down counts as a change.** The picture is the browser's own error page (its address starts `chrome-error://`), and it is a stop on the track and in the walk-through. `plugin/lib/daemon.mjs`, `visible` in `screen/src/story.ts` (see O-6).~~ Built, not released (2026-12-21, N4). The browser's own error page is flagged `down` when photographed: never a change, never a "before", never the last picture of a screen; older pictures are caught by their `chrome-error:` address. `test/pictures.mjs`, `test/stand.mjs`.
21. **With no hot reload, a page that keeps changing is photographed stale.** `settle()` in `plugin/lib/daemon.mjs` takes any change to the page after the edit as the edit arriving, so a clock or ticker stops the reload and the change reads "nothing on screen changed". Seen with a test stand-in (2026-12-22), not on a real app.
