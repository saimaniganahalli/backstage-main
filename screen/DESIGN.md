# Backstage screen: patterns

The screen is `screen/src/`, built into `plugin/lib/screen/`. It uses the ALOI Labs system in `screen/components/graphical/`; `GUI.md` and `contracts.md` rule over this file. This file adds the screen's own patterns. A pattern named here is the only way to do that job (contracts §1.4).

## Tokens

Components use semantic tokens (`--space-s`, `--neutral-4`, `--warning-transparent`). The rules are contracts §1.2 and §1.3; the known exceptions are K-1.

The theme names its tokens, and the built styles keep the names: `var(--space-l, 17px)`, so X-ray can read them (`namedValue` in `lib/theme-model.ts`). The `design-toggle` and popover parts still report their private `--ui-*` names (backlog 25).

## Popover: three levels

A popover reads in this order: its title (`Popover.Title`); what you came to read, in full ink (`b`, `h3`, values); and the words about it, regular and quieter (`p`, `label`, `.muted`). `.panel` sets this, so a popover does not set its own. Facts with values are rows with a hairline above each, label quiet and value at the end. What you can do next is a button, never bold text.

In a list of rows, say only what differs between them: the queue gives a wait from one minute on, not "under a minute" five times. One rule parts the rows; do not also run a line down through their numbers.

Popovers hang off the page, so the colour mode is declared on `:root`. Keep it there, or `light-dark()` takes the light value in the dark.

## Status: said in words

A coloured dot never stands alone: it sits beside the word it colours ("Connected", "Latest", "Agent idle"). Healthy is not a reason to drop the word.

## States: one way for every control

| State | How it looks | Where it is set |
|---|---|---|
| Hover | the fill one step darker; text-like controls go to full ink | the system; `screen.css` uses `--neutral-3` on a bare ground, `--neutral-4` on a tint |
| Keyboard focus | the system's ring, flush with the control | the system; hand-made controls share one rule at the end of `screen.css` |
| Pressed | sinks by `--motion-press-distance` | the same two places |

- A mouse click never leaves a control looking focused or hovered. Focus shows for the keyboard only; text fields are the exception, since you are typing in them.
- A new hand-made control is added to the shared rule at the end of `screen.css`, not given its own ring or press. Better still, use the system's `Button` (§1.4).
- `test/states.mjs` checks this.

## Icon buttons: a square

A button that is only an icon is as wide as it is tall, so the space is the same on every side. A theme button writes its padding on the element, so set it with `style`, not in `screen.css`. `test/guard-smoke.mjs` checks it.

## Quiet text and small targets

- Quiet text is `light-dark(var(--neutral-8), var(--neutral-7))`, hints in fields, unpicked tabs and popover words included. The theme's lighter greys sit under 4.5 to 1 in light.
- With a mouse nothing is under 24px to hit. With a finger (`pointer: coarse`) it is 44px, twice `--space-xl`: buttons grow, and what is drawn small on purpose (the strip's pieces, the grip) is reached around. The rules are at the end of `screen.css`.
- What can only be seen to be used (the grip, the strip's rails without names) is 3 to 1 or more.

## Steps: an ordered list

`screen/src/Steps.tsx`. Use it when the order is the point and each item is a short title with an optional note: a plan, a queue. Use a plain `<ul>` when order does not matter. Use the activity log when items are placed in time.

States: `done`, `current`, `todo`, `missed`. Nothing else exists. Leave `state` out when the list is not a checklist.

- Number is the place in the list, from 1. Never a label such as REQ-4 in the circle: that goes in the title.
- The title is bold and fits one line when it can. The note is muted and one short line.
- Actions sit under the title, as children of the step.

```tsx
// Correct
<Steps><Step n={1} title="Add the heading" state="done" /></Steps>

// Incorrect: a hand-made list with its own numbers and line
<ol className="my-plan"><li><span className="circle">1</span>Add the heading</li></ol>
```

## Activity log: threads

`screen/src/ActivityLog.tsx`. One line per thing done, placed in time. Claude's lines are the main line down the side; each helper has a thread that leaves it where work was handed over and returns where the results were used.

- **Two text edges, never more.** Claude's lines start at one edge. Every helper's lines step in once, to a second edge, whichever thread they are on. The thread and the name say which helper it is; a step per helper is not used.
- **Chips hang.** A line's chips sit beside its words, and a second row of chips starts under the first chip, not under the name. A chip that is a sentence (a helper's task) gets a row of its own.
- **Dots are level.** A dot sits in the middle of its line's first row, whether the line has chips, wraps, or neither. The row height is `--row` on `.trace`.
- **One grey for helpers' threads, one step stronger for the main line.** The theme has one accent colour, so helpers are not colour coded (§1.2).
- **Names.** Where work is handed to one of several helpers the line names it ("handed work to Helper 2"), so its task can be matched to its thread.

## Walk-through: one request, a press at a time

`screen/src/Walk.tsx`. It is how a finished request's before and after opens. The stops are what you asked, then each change the request made on screen, then the whole before and after. Use it for anything that is "this happened, then this": do not build a second tour.

- **It is there as often as you ask.** A finished request that changed the screen can be walked through from anywhere in it, any number of times: "Before and after" in the canvas switch, Play, any piece of the strip under the canvas, and "View a walk-through of the changes" under Done in the log, which stays when you look back at an earlier moment. The words "before and after" are offered once, in the switch. A way in that only works the first time, or only from one place, is a fault.
- **The strip under the canvas is the request in steps**, not a timeline: a piece for what you asked, one for each change, and one for the before and after, each with its name in front of it on the same line ("You asked ━ 1 ━━━ 2 ━━━ Before and after ━"). The strip is exactly as tall as the timeline it stands in for, so nothing above it moves when one gives way to the other; names under the pieces were tried and made the canvas jump. Pressing a piece opens the walk-through there. At rest no piece is lit; walking through they are seen, here, still to come. Past twelve changes the numbers are dropped, and on a narrow strip all the names are.
- **"Full timeline" brings the timeline back.** (It was called "Every moment", which did not say what it showed.) It is the system's Toggle at the end of the strip's controls: pressed, the strip is the track of every moment to drag along, and looking back at one moment shows that moment's plain before and after, with no card. The choice is kept. The track is also what shows while the work is still going on, and for a request that changed nothing on screen, where there are no steps to show.
- **You asked, I did.** The first card is headed "You asked" and carries your words. Each change is headed "I did", with its count ("2 of 4"), what the change was in the words the timeline uses for it, and what the agent said as it made it, if it said anything. Nothing is made up for a change it made without a word.
- **Nothing moves until you press.** No timer advances it. Next, Back, the arrow keys, a piece of the strip, or Enter and Space on the card.
- **It can be skipped.** "Skip" beside the way in on the first card, the cross on every card but the last, Escape, Play (now a cross), and Done at the end. Each ends it the same way: a finished request is left on its whole before and after, with the line to drag; one still being worked on puts you back where you were. Live and Changed regions in the switch leave it too.
- **A cursor takes you to each change.** It is the accent colour with a white edge, and it shows only where there is something to point at: not on "You asked", not at the end, not for a change Backstage could not locate, and not for one that fills the canvas. On a small change its tip touches the edge and the rest hangs outside, away from the card, so it never covers what changed. If the canvas is too small for the card to sit beside the change, the cursor gives way to the card.
- **The card sits beside what changed** (right, left, under, over, in that order), and at the foot of the canvas when the change fills it or there is nothing to point at. It is always wholly on the canvas.
- **What changed is lit and the rest is dimmed.** One lit region at a time; the outline is the accent colour, as it is for a changed region anywhere else.
- **Before and After are the same picture slot**, flicked between, not side by side. The flick is instant, so the eye catches the difference.

### Its motion

One thing travels: the cursor. Everything else fades in place.

| What | How | Timing (theme) |
|---|---|---|
| Cursor, from one change to the next | `transform` only | `--motion-large-duration`, `--motion-large-easing` |
| Cursor appearing and going | `opacity` | `--motion-duration`; going is a quarter quicker |
| The light on what changed | `opacity`: one fades down as the next comes up, so the dim never drops | `--motion-duration`; down is a quarter quicker |
| Card arriving at a stop | `opacity`, and `scale` from `--motion-popup-scale`, growing from the corner nearest the change | `--motion-duration`, `--motion-easing` |
| Before and After on the card, the picture between stops | nothing | instant |

- A move made with the **arrow keys** lands at once: nothing glides or fades in. A press on Next lets the cursor travel.
- With **reduced motion**, the cursor does not travel (it is simply at the next change) and the card only fades.
- Nothing waits on an animation: the card's words and its buttons are there from the first frame, and a second press while the cursor is moving sends it on from where it is.
- No position or size is animated (`left`, `top`, `width`, `height`). The theme has no ease-in-out curve, so the cursor uses the theme's longer easing: quick away, soft landing.

## Alert: a notice that stays

`screen/src/Alert.tsx`. The system has no inline alert: its Alert dialog interrupts and its Toast disappears. Tones: `info`, `warning`, `error`. Nothing else exists.

```
Did something fail?
 ├── Yes → error, with `live` so it is read out
 └── No
      ├── Could it cause harm or waste if ignored (a clash, a publish, nothing changed)? → warning
      └── Otherwise it explains → info, and only if it changes what the user does
```

- Add `live` only when the alert appears because of something the user just did.
- Muted text is for labels and footnotes, not for anything the user must act on.
- Never `<p className="warn">`: that class is gone.

```tsx
// Correct
{problem && <Alert tone="error" live>{problem}</Alert>}

// Incorrect
{problem && <p className="warn" role="alert">{problem}</p>}
```

## Dialog: one top, rows inside

`screen/src/DialogHead.tsx`. Every dialog starts with it: the title with the cross on the same line, and at most one quiet line under the title. Do not lay out a title and a close button by hand.

- A list inside a dialog is `.rows`: one outlined block with a hairline between rows. No bullets. What belongs to a row (a count, its keys) sits at the row's end.
- A short list of rows may go in two columns (`.key-groups`), so it needs no scrolling.
- What you can do with the whole dialog goes in `.doc-foot`, at the right.

## Help while a tool is on

`screen/src/Help.tsx`, in a `.mode-hint` pill at the top of the canvas. What to do, then the key as a keycap and what it does ("Esc cancels"). The two wrap between each other, never inside the key's part. Presses pass through the pill. Not in the bar above the canvas: there is no room there and it breaks across lines.

## Note box: a tool is never covered

The tools keep their words while all of them fit beside the send button, and become icons the moment they do not (`data-tight`, set by measuring in `Comment.tsx`). Never let one be cut or hidden under the button.

## The header: one filled button, at the far right

The Backstage name, top left, is the menu (chevron beside it) holding Models, Usage, Privacy, the keyboard shortcuts and the version. The right side has two levels, quietest first. Secondary: Agents, with its word, on the tinted button (the theme's outline draws no edge, so it does not count as a level). Primary: Ship, last, filled when there is something to do with it and tinted like Agents when there is not. The menu ends in a quiet line naming the version, not a row that looks pressable.

In a narrow canvas frame (560px and below) the switch is never cut or hidden: "Where it changed" becomes an icon with its name on hover, and the address and the line beside the switch step aside.

## The canvas has two views

Everything in the bar above the canvas is 28px high on one centre line: a track with 24px controls, the same corners on each group.

Live, and Before and after, side by side in one track. "Where it changed" is inside Before and after: a toggle that appears there, not a third view. The walk-through is how Before and after opens for a finished request.

## Ship: Guided and Compact

`screen/src/Ship.tsx`. Guided is where everyone starts: `ShipJourney.tsx` shows three Steps (made on your computer, sent for review, added to the project), says what the next press does and what it does not, and names a GitHub word once, beside its plain one. Compact is the facts in one line, and keeps Details open if left open. The choice is remembered. A new thing Ship can do is said in both.

## Other pages a request reached

`screen/src/Spread.tsx`, under the request's header in the panel and in view while the steps scroll. One sentence with the count in bold ("2 other pages changed too. Check that is what you meant."), then a system Button for each, filled while its before and after is on the canvas; pressing it again goes back. Quieter lines say how many look the same and which were not looked at. Words, buttons and headline share one left edge. No warning colour: a change can be meant.

## Proof for a note

`screen/src/Proof.tsx`, under Done in the log, one card for each note that pointed at a spot: your words (two lines at most), that spot Before and After side by side, then one sentence saying only what the pictures show ("This spot changed", "This spot looks the same", or why it could not be checked). Only "looks the same" asks you anything: "Send it back" (secondary) and "It's fine" (ghost).

## Summary: the answer first

`screen/src/Brief.tsx`, the Summary tab. **What changed**, as a before and after you can press to see on the canvas; **What to check**, as rows that say why each is there, with **Show** where there is a place to go; then **How it got there**, folded once the request is finished, holding the plan, what it knew, how it decided, the screens and the decisions. It describes the whole request wherever the timeline is; what is folded rewinds with it.

A row is something Backstage saw or Claude said: an error still on the page, a rule the gate let an edit through without, another page the change reached, what Claude says it did not check, a choice it made. Never a guess about whether the work is right.

## A note you save

`screen/src/Comment.tsx`, `plugin/lib/saved.mjs`. **Save to reuse** shows beside Send once something is typed; **Forget note** in its place when the box holds a saved one. "/" lists saved notes above skills and puts the words in the box, to send or change. Nothing is kept without the press (contracts §5.10).

## Show me and Try it: see it behave, then answer

`screen/src/TryIt.tsx`, under Done in the log for the request just finished, above its proof cards. One card that moves through: "Why don’t you try it?" with **Show me** and **Try it**; then "Does it behave how you wanted?" with **Yes**, **No** and **Try again**; then one line saying what you answered.

- **Show me:** Backstage tries the change on a copy of your page (`plugin/lib/act.mjs`) and lists each thing it did, with a picture and what the page said back. It saves nothing, never sends a form and never follows a link, and it names the buttons it left alone for that reason.
- **Try it:** you use your app and Backstage keeps a picture of each step. While you record, the card is away and the bar above holds Stop. The walk-through's last card offers the same **Try it**.
- **No** puts the pictures in the note box, which asks "What would you fix?". Leaving the card alone changes nothing (contracts §3.1).

## Toast: a notice that floats

`sonner`, not the system's Toast (contracts §1.4, the user's exception). The `Toaster` is mounted once, in `screen/src/Update.tsx`, at the top right, under the header's buttons (the user's choice, 2026-12-19). It measures where those buttons end, so it follows the header when it wraps.

- Draw the toast yourself with `toast.custom`, from the system's `Button` and the theme's tokens. Sonner's own look is not used.
- A toast the user must answer stays until they do (`duration: Infinity`) and has a way to put it away.
- One sentence and one action. If it must be read before the user can carry on, it is an Alert, not a toast.

## Keys: a key presses a button

`screen/src/shortcuts.ts` is the one table of keys. Each row names the id of the button it presses, so a key and a click go the same way and a disabled button stays disabled. A letter on its own is a tool (Measure, X-ray, Spotlight), Shift and a letter opens a panel (Shift S is Ship), and 1 to 3 pick how the canvas looks back. `Keys.tsx` lists them, opened by `?`, and reads the same table, so a row added there is listed without more work. A new button that should have a key gets a row, not its own key handler.

- Keys are ignored while typing, with Ctrl, Cmd or Alt held, and (for a letter on its own) while a panel other than the note box is open. `A` and `R` for an edit waiting for your OK (without Shift), and `H` and `V` while measuring, are handled first in `App.tsx` and keep those letters.
- Spotlight, Snap and Record live in the note box, so their keys (C, P, R) open the box first when it is closed, then press the button. The one chord that is not a button is Cmd or Ctrl Shift C, a picture of the page onto the clipboard; it is taken before the Ctrl and Cmd guard so the browser's inspector does not open.
- Run now, Stop the run and the device widths have no key on purpose. Run now stays a deliberate press, so a request held as hard to undo cannot go by a stray key.
- Checked in `test/keys.mjs`.

## Behaviour: what ui-sdk does, set in the system

The system is Base UI with the theme on it (`screen/components/graphical/`). Where Base UI's default differs from what ui-sdk's component does, the system carries the ui-sdk behaviour, so every use on the screen has it. Set there, never at a use site.

- **Tabs** select a tab as the arrow keys reach it (`activateOnFocus`). Pass `activateOnFocus={false}` on `Tabs.List` for a tab that does slow work.
- **Dialog and AlertDialog** carry `aria-modal`. Pass `aria-modal={false}` for a Dialog with `modal={false}`.
- **Autocomplete** keeps the typed text when Escape shuts the list. The first Escape shuts it; a second does not empty the field.
- **Tooltip** has the `tooltip` role, and its trigger points at it (`aria-describedby`) while it is open. Give an icon-only trigger an `aria-label`: the tip is not its name.
- **Hints** are one tooltip for the whole page (`Hints`, mounted by `GraphicalProvider`). Any element with a `title` gets a themed hint on a resting pointer (350 ms) or keyboard focus; Escape or a press hides it. Give every control that is only an icon a `title`; do not build a Tooltip for it. A frame's `title` is its name, not a hint, and is skipped. Use `Tooltip` itself only when the hint must hold more than a line of plain text.
- **Panels** (Popover on a button) close the same way everywhere: `dismissing(onToggle, button)` in `src/panel.ts`. Escape or a press outside closes it; a press on its own button is that button's click, so it toggles.
- **Splitter** (`src/Splitter.tsx`, the kit has none): the bar between the canvas and the activity panel. A focusable `separator` with its value, the arrow keys (16 px, Shift 64), Home and End, and Enter or a double press to hide and show.

Checked against ui-sdk's own components by `test/ui-sdk.mjs`, which runs the same keys and presses and expects these results.

### Parts Base UI 1.10 added, and how they wear the theme

The theme has no part ids of its own for these, so each one borrows an existing component's look. No new value was made (§1.2). They are previews in Base UI 1.10, so their API may change; see the pages under Controls in the design system.

- **Listbox**: an always-showing list of options, one or several (`multiple`). It wears the Select popup and its options (`Listbox.Root`, `Label`, `List`, `Item`, `ItemIndicator`). Use it where the choices should all be in view; use Select where space is short.
- **Select with a filter**: wrap `Select.Root` in `Select.FilterProvider` and put `Select.Input`, `Select.Empty` and `Select.List` in the popup. `Select.Input` wears the Input look; `Select.Empty` says nothing matched. `Select.Clear` is a ghost button with a cross. Give the trigger a width: the popup is as wide as the trigger.
- **Password field**: `PasswordField.Root`, `Group`, `Input`, `Toggle`. The group wears the Input look, in its rest, hover, focus and disabled states; the toggle is a ghost button that swaps an open eye for a struck-through one and is named "Show password". Use it for any secret a person types.

Behaviour is checked in `test/ui-sdk.mjs`: a listbox chooses with the keys, a filter narrows by typing and chooses from the keyboard, and the password toggle flips `type` without losing what was typed.

## The design-system page: how a page is written

`screen/design/`, modelled on Hoplite Studio's documentation (which only renders in a browser; a plain fetch sees its title). Every page has the same parts, in this order:

1. A breadcrumb, the title and one sentence.
2. For a control with variants, a **playground** (`Playground.tsx`): a Properties panel (the variant, Disabled, Label, "Combination n of m") beside a canvas, the code for what is showing with Copy, and a gallery of every labelled combination ("Primary · Disabled"). Only a control that really has the property gets the row; no Size is shown because the system has none.
3. Sections of demos. One frame each: a dotted canvas on the page ground, with the code under it as its own surface.
4. **Usage**: one rule in a sentence, and the import or the line that follows it (`pages/usage.ts`, one entry per page).

System pages carry values, not just pictures: sizes show the pixel pair the page computes, spacing and radii show their pixels, Typography says what each size is for, Motion plays each duration and easing, Icons names the library and its stroke. Values are read from the live tokens (`useStyle` in `pages/system.tsx`), so they cannot drift from the theme.

## QA mode: polishing the screen inside a Backstage

`npm run qa` (from the repository's top or from `screen/`) shows the screen inside a Backstage's canvas, with Measure, X-ray, Tokens and Snap on it, and reloads on every save. Use it before release to look at a change in place: X-ray reads the spacing, type and token of anything in the screen, and a note about it goes to the agent in the usual way. The design-system page can be critiqued the same way: type `/design-system/` in the canvas address bar. It runs on made-up data and changes nothing that ships. (`npm run design` still serves the page alone, and needs a reload by hand.)

## Kit: pieces the system lacks

`screen/src/kit/`, flavoured from Hoplite Studio and built from the system's own controls and tokens. Nothing in the screen uses them yet; `npm run design` in `screen/` shows them all, in light and dark, in every tone and state. Each is the only way to do its job.

| Need | Use | Not |
|---|---|---|
| One choice out of a few, side by side (a setting) | `Segmented` | `Tabs` (those are places), a row of `Button`s |
| A box for several lines | `Textarea` | a bare `<textarea>` |
| A copy button, stepper or unit inside an input | `InputGroup` with `GroupAction`s | an absolutely placed button |
| A titled card of settings, each with a control at the end | `SettingGroup` and `SettingRow` | a hand-made list of `<label>`s |
| A filter on or off, or a value you can remove | `ToggleChip`, `RemovableChip` | a `Badge` that is pressed |
| One choice with a title and a line of explanation | `ChoiceCards` | `Radio` rows with extra text |
| Unsaved changes | `SaveBar` | a disabled Save button alone |
| Before something that cannot be undone | `ConfirmDialog` | `window.confirm` |
| A state in a word: Active, Past due | `Badge` | coloured text |
| A state on a line of text | `Status` | an emoji |
| Nothing to show yet | `EmptyState` | a blank panel |
| A notice that stays | `Alert` (above) | `EmptyState` |
| A raised surface, a list in one card, rows with columns | `Card`, `CardList`, `Table` | nested `div`s |
| Where you are, a key, a few values | `Breadcrumb`, `Kbd`, `BarChart` | |

- Tones are `ok`, `warn`, `error`, `info`, `neutral`. The dot and the tint carry the tone; the words stay in the normal text colour, because the theme's yellow cannot be read as text on white.
- `info` uses the theme's `color-2`: the palette has no blue.
- A chart's bars are set from the data, so their height is inline. Its label carries the numbers.

## Copy

Less is more. Every line must change what the user does, or it goes. Length and wrapping: contracts §7.3 and §1.6.

- In a notice, hint or empty state the second sentence is the action.
- Say it once. Do not repeat what a button, heading or number already says.
- Plain words (§2.1): no code, file contents or internal terms unless asked.
