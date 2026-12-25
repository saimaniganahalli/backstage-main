# Changelog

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
