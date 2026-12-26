# Changelog

## 0.2.1 (2026-12-26)

### What changes

- The change is to the shared styling used across the screens, so spacing, colour and motion details may look slightly different.
- The visible part of the diff is the old styling, and the new version was cut off, so I could not confirm exactly what changed.
- If the cut-off part adds a new control or section, this should be raised to minor.

### Decided

- The queue says only what differs from row to row (REQ-25)
- Agent call: a wait shows from one minute on; the line running through the numbers is gone; your words stand out over the request number; Combine is quieter; usually about under a minute reads usually 
- Kept: every control stays in view, so any request can still be moved or run now (§3.3, §7.1).
- Popovers have three levels, and know when it is dark (REQ-24)
- Cause: popovers hang off the page body, outside the element that declares the colour mode, so in the dark their quiet text took the light-mode grey (213 on a dark ground, next to white). The mode is n
- Agent call: the levels. Title; what you came to read, in full ink; the words about it, quieter (7.2 to 1 against the popover). On the privacy popover the two facts are rows and Privacy and erase is a 
- Connected is a button with words again; no dot stands alone (REQ-23)
- Agent call: the address bar's dot went too. It only said an address was set.
- Agent call: the branch name hides at 1000px and below. With the word back, at 820px it was cut to its icon and a full stop.
- Popover: three levels
- Status: said in words

### Asked for

- Green dots mean nothing - I liked the Paired/connected button. it was very clear.
- My problem with popovers - thers no hirearchy
- Needs polish

## 0.2.0 (2026-12-25)

### What changes

- A paired screen can now delete a waiting comment before it reaches the agent.
- If the agent has already received the comment, people see a message saying it has already gone.
- A picture sent with a comment can now be shown in the log, so people can see it arrived.

### Decided

- Combined requests, long lists, popups, copy, the empty Send and waiting time (REQ-11, REQ-17 to REQ-19)
- Combined. Agent calls: a numbered list in the log and the queue, each note with what it was about (On Home · …) and its pictures; a row for several numbers reads REQ-10 +5; a list of four or more that
- List. Agent call: ten a page with Newer and older rows, two lines each, opening on the page with the one you are on. Reversible: PAGE in RequestSelect.tsx.
- Popups: one rule gives every popup an edge and a shadow. Reversible: the last popup rule in screen.css.
- Copy: the queue's four-sentence footnote is one; About the screen shows only when it says something; Note (optional). Supersedes the footnote's Release now and tick to combine sentences; the Combine b
- Empty Send. Agent call: the reason sits directly under the box, and with a picture attached the box asks What should change in this picture?.
- Waiting. Agent call: how long a comment has waited is known and shown; when it will start is not, so the queue says what a request here usually takes (the middle of the last finished ones, shown from 
- Proof: keys, snap, timeline, walk pass with old checks moved to the new wording; typecheck; built screen. The usual-time line was not seen: the rehearsal has too few finished requests. Pictures: .cont
- Touches: §1.4, §1.5, §1.7, §1.10. Not released (§6.1).
- Dark hover states get lighter, a queued comment can be deleted, and sent pictures show (REQ-6, REQ-8, REQ-10)
- Hover, measured in dark mode. Tinted buttons went from mid-brown to near black, plain ones changed by a few shades. Agent call: one step towards the text colour in both modes (secondary neutral-4, gho
- Delete. A trash button in the queue and on the line under the note box, pressed twice; /note/delete needs a paired screen and refuses a comment the agent already has. Agent call: two presses, not a di

### Asked for

- If an image has been attached a small preview to reassure the user that the snapshot/screenshot they've attached has been successfully ingested for considerati…
- <system_instruction> You are working inside Conductor, a Mac app that lets the user run many coding agents in parallel. Your work should take place in the /Use…
- REQ-n when combined needs to be treated a certain way, can we look into this? Also, on the screenshot attached, I said "fix this" - fix what? I also attached a…
- This is good, but let's make this even better. /emil-ui-research
- Visual bug that needs fixing.
- Another visual bug that needs fixing! let's /emil-ui-research

## 0.1.0 (2026-12-25)

### What changes

- Decision trails are now off by default, so summaries and the patterns file stop appearing until someone types /backstage trails on.
- Several actions in the viewer, such as approving or rejecting an edit, sending notes and shipping, now need the screen to be paired first.
- A new Privacy box lets people erase a chat, a project or everything, and lists what was sent outside the computer.
- Anything kept for more than 30 days is now cleared automatically.
- Edits held for approval now survive a restart, and an undo no longer overwrites changes the person made in the meantime.

### Decided

- Now says what we are working on. It is the only part rewritten in place.
- Each day with work has one ## YYYY-MM-DD section, newest first, starting with Working on: (days before 2026-12-25 have entries only). Entries inside a day are newest first too.
- Too long to read whole: read down to the end of the newest day, list headings with grep -n '^## \|^### ' context.md, then read the entries that touch your change.
- What changed in the code lives in git; what must not be done lives in contracts.md.
- Now
- The header's … menu moves onto the Backstage name (REQ-2)
- Agent call: the spot. Backstage ⌄, top left, opens the same menu; the three dots are gone. Everything in it is about Backstage itself, and the right side keeps only Agents and Ship. Models opens under
- Supersedes where … sits in REQ-12, REQ-11 and REQ-16; what is in the menu is unchanged.
- Proof: test/keys.mjs all pass, typecheck, built screen rebuilt. Picture: .context/backstage-menu.png.
- Touches: §1.4 (the kit's Button and Menu), §1.7, §1.10. Not released (§6.1).
- The 0.0.70 patch is built, not committed
- Built: pairing for every action, safe file names and size limits; the live proxy refuses other sites; trails off unless on; records private, swept after 30 days and erasable from a new Privacy box, wi

### Asked for

- I need one command - skill command to trigger it all.
- (attachment) Alright, so we need to address this first before we do anything else.
- What's the progress - why is it taking so long?
- three dot menu looks weird here, find a better spot.
- Backstage: a comment from the user is waiting for you. It arrives with this message, as a Backstage note. Do what it asks, then say in one line what changed.
- Dancing layouts /refine-prompt · Improve this as well.
