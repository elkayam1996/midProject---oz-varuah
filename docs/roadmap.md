# Roadmap

**Status: approved on 14 December 2026.** Nothing in a stage is built until you approve it.

The product is described in [product-direction.md](product-direction.md). This file says in what order we build it, what each stage reuses, what each stage adds, and what code we remove.

## Where the project stands today

What already works:

- The extension captures the page: a picture of it and a list of the things on it (headings, text, buttons, links, fields).
- One AI call (the Agent) reads that and decides what the user asked for.
- It can change how a page looks with checked code, show a preview, and undo it.
- It can describe a page, and move keyboard focus to a control.
- The user can speak a request and hear the answer.

What each feature still needs:

| Feature | What exists today | What is missing |
|---|---|---|
| 1. "Where is it?" | Finds a button or link only if it is on screen. Nothing is highlighted. | Find anything, anywhere on the page. Scroll to it, highlight it, enlarge it. |
| 2. "What just happened?" | Nothing watches the page after an answer. | Notice what changed after a click and say it. |
| 3. "Walk me through it." | Nothing. | A list of steps, one step shown at a time, a check before sending. |
| 4. "Make this work for my eyes." | Page changes on request, checked, with undo. No eyesight profile. | Describe your eyesight once. One button per page. Contrast checks. Words where only color carries meaning. |
| 5. "Same way every time." | Nothing is remembered between visits. | Remember each site and task. Re-check when the site changes. |

Speed today: in the last recorded run on real sites, half of the requests answered within 5.7 seconds (fastest 2.9, slowest 23.6). Source: [beta real-site regression evidence](research/evidence/2026-12-13-beta-real-site-regression.json). The "four minutes" in the product document is only the cut-off after which a request is cancelled.

## The stages

| Stage | What | State |
|---|---|---|
| 0 | Remove the old unused code path | Done, 14 December 2026 |
| 1 | "Where is it?" | Planned in detail, not started |
| – | Try it with real people | Recommended |
| 2 | "What just happened?" | Outlined below |
| – | Design safety for sensitive sites | Needed before stage 3 |
| 3 | "Walk me through it." | Outlined below |
| 4 | "Make this work for my eyes." | Outlined below |
| 5 | "Same way every time." | Outlined below |
| 6 | Second cleanup | Outlined below |

**"Describe this page" repair: done, 14 December 2026.** What changed:

- The answer is no longer refused because the window got taller when Chrome's debugger bar closed (commits `591f2e7`, `373be4d`).
- The text is new. It says in plain words whether there is a message on the page, what the main thing on the screen is, and what the user can use and where. It shows no code data (commit `ac65f55`).
- Only what is still true is shown. If something changes while the page is being read, that part is left out and the panel says so (commits `8adb989`, `ac65f55`).
- Only a real message is called a message, and code names are never shown as names (commit `a82acec`).

Result on 7 public sites, two runs each: 14 of 14 runs give a description, in 6 to 12 seconds. Before the repair it was 3 of 14.

**Known limits:** the AI chooses what to mention, so two runs on the same page can differ. On pages that move while they are read, something important can be left out. In one of two runs on IKEA the privacy message was missing, and the panel only said that something had changed.

**Tests:** 265 of them were deleted on 14 December 2026, because they covered the old planning path, repeated other tests or checked inner details. The rest all pass: unit 90, HTTP 14, browser 90 and 1 skipped, real Chrome 49. Two real-Chrome tests fail now and then when the window is covered or slow. From now on a feature counts as working only after it works on several real sites.

The detailed plan for stages 0 and 1 is [2026-12-14-where-is-it.md](superpowers/plans/2026-12-14-where-is-it.md). Each later stage gets its own detailed plan when we reach it, because each one depends on what we learn from the stage before.

### Stage 0. Remove the old unused code path

- **Done:** 14 December 2026, commit `f87ec08`. Unit 216, HTTP 31 and browser 168 tests pass (1 skipped). Real-Chrome tests, run later on the same commit: 68 pass, 2 fail.
- **Goal:** less code to carry before we add new code.
- **What goes:** the first version of the product sent a full copy of the page to the Agent in one request. The extension stopped using that long ago, but the code is still there on both sides.
- **Size:** about 500 lines of code, 2 tests, 1 example file, 1 README section.
- **Done when:** all remaining tests pass, and a normal request from the extension still works.

### Stage 1. "Where is it?"

- **Goal:** the user asks where something is. The helper finds it anywhere on the page, scrolls to it, dims everything else, puts a thick outline around it, enlarges it, and says where it is.
- **What the user sees:** they type or say "Where do I book an appointment?". A few seconds later the page scrolls, everything dims except the right button, the button is larger with a thick outline, and a card touching it shows its name in big letters and the word "Button". The panel says: "Book appointment" (button) is near the top of the page, on the right. It is highlighted on the page.
- **What we reuse:** the page capture, the Agent call, and the step where Chrome confirms the exact element.
- **What we build:** a new kind of answer called "locate" in the Agent service, one visual style for everything the helper draws on a page, a small highlight script that uses that style, and the panel text and a "Remove highlight" button.
- **The style:** made for poor eyesight and meant to look good, not only to be visible. Strong light-against-dark contrast, dark cards and off-white text to keep glare low, thick shapes, large text, one accent colour, and the name card always touching the item. It comes in three sizes and three colour sets. Stage 1 uses the default (yellow, standard size). You approved the look on 14 December 2026: [help-style-preview.html](design/help-style-preview.html).
- **Rules it keeps:** it never clicks, types or moves the keyboard. It only shows. The highlight has no animation and no flashing.
- **Done when:** on 10 requests across 5 real sites it highlights the right thing at least 8 times, and we have measured how long it takes.

### Try it with real people (recommended)

Nobody with poor eyesight has tried this idea yet. Stage 1 is the first thing a person can try in five minutes. I recommend showing it to two or three people before building stages 3 to 5, because their reaction may change the order. This is your decision.

### Stage 2. "What just happened?"

- **Goal:** after the user clicks something, the helper says what changed.
- **What the user sees:** they press "Send" on a form. The panel shows and says "The phone number is missing", or "Your appointment is booked for Thursday 9:20".
- **What we reuse:** the page map and its rules for hiding private fields, and the voice output.
- **What we build:**
  1. A page watcher. After a real click or form submit by the user, it collects what changed for a short time: new messages, error text next to fields, opened dialogs, a new page address or title.
  2. A short summary. When there is exactly one clear message, it is shown as written, with no AI call. Otherwise one Agent call turns the changes into one or two sentences, and may only use text that is really on the page.
  3. Panel output: shown and spoken automatically, with a switch to turn the speaking off.
- **Open problem:** today the extension loses access to a tab when the page moves to a different site (for example to a payment page). To follow a task across pages, the user must allow the helper on that site once. This needs your decision before stage 2 starts.
- **Done when:** on 5 real forms it names the missing field after a failed send, and reads the confirmation after a successful one.

### Design safety for sensitive sites

The product document says the helper must be safe on banking, health and government sites, and that this is not designed yet. Stage 1 keeps today's protections: the user allows each site once, private fields are hidden before anything is sent, and the helper does not click or type. Stages 3 and 5 read more and remember more, so before stage 3 we need a short design session on this. No code.

### Stage 3. "Walk me through it."

- **Goal:** guide a task one step at a time, and check everything before it is sent.
- **What the user sees:** "Step 2 of 3: pick a day", with that field highlighted. When they have done it, the next step appears. Before the last button, a summary of what will be sent and a list of anything missing.
- **What we reuse:** the highlight from stage 1 shows each step. The watcher from stage 2 notices when a step is done.
- **What we build:** an Agent call that turns the request into a list of steps for the current page; a step runner in the panel; a check of required and invalid fields before sending, done by fixed code, not by AI. The user always presses the buttons.
- **What we delete:** the old "click" answer type, which names a button but never did anything.
- **Done when:** a three-step booking on a real site works from start to finish.

### Stage 4. "Make this work for my eyes."

- **Goal:** the user describes their eyesight once, and every page is adjusted to it.
- **What the user sees:** a short one-time set of questions (text size, glare, contrast, colors that are hard to tell apart). After that, one button on any page. Grey text turns dark. Red and green seats get the words "taken" and "free".
- **What we reuse:** almost everything: the Programmer writes the change, the validators check it, the preview and undo already work. The request already has a place for standing instructions that is empty today.
- **What we build:** the eyesight profile, saved on the user's computer only; sending it with every request; a measured contrast check; the rule about color-only meaning.
- **The style from stage 1 does the rest:** the profile picks one of its three sizes, one of its three colour sets, and how much a found item is enlarged. The words added to a page ("taken", "free") and the panel itself use the same style, so everything the helper shows looks like one product.
- **Decision at this stage:** today there is a separate path that only enlarges text, and a reading view in the panel. The page script for it alone is about 500 lines, with more in the panel and the services. The product is "not a zoom tool", so they may go. We decide here, when we can see whether the general path covers the need.
- **Done when:** with one saved profile, one button gives a checked, readable page on 5 real sites.

### Stage 5. "Same way every time."

- **Goal:** the helper remembers each site and each task.
- **What the user sees:** on the next visit the page is already adjusted. "Book my eye doctor" takes two steps. If the site changed, the helper says so and adjusts.
- **What we reuse:** the checked page change from stage 4, the steps from stage 3.
- **What we build:** memory per site on the user's computer; a re-check before anything remembered is used again; a fresh request when the re-check fails; a "Forget this site" button and a list of remembered sites.
- **Needs:** the per-site permission from stage 2, and the sensitive-site design.
- **Done when:** a second visit to 3 real sites needs fewer steps than the first, and a changed page is noticed.

### Stage 6. Second cleanup

The service still contains an older way to plan a request from the page code alone, without the picture. The extension no longer uses it. It is large (hundreds of lines and many tests), and removing it is not needed for any feature, so it waits until the features are stable. The matching fallback switches in the panel go at the same time.

## Planned deletions in one place

| What | Why | When |
|---|---|---|
| Old full-page-copy request path (service route, its AI prompts, its checks, the capture code in the extension, its example) | Nothing uses it | Stage 0 |
| "Click" answer type | It never clicked; stage 1 and 3 replace it | Stage 3 |
| Text-only enlargement path and reading view | "Not a zoom tool"; may be covered by stage 4 | Decide in stage 4 |
| Older planning path and panel fallback switches | The extension no longer uses them | Stage 6 |

## Decided

- **The look of on-page help.** Approved on 14 December 2026: [help-style-preview.html](design/help-style-preview.html).

## Decisions I need from you

1. **Build order.** The roadmap uses the order proposed in the product document. Is it right?
2. **First user.** Proposed: an older person whose sight is getting worse. Still not confirmed. It affects the wording and the default sizes.
3. **Try-out after stage 1.** Yes or no.
4. **Speed target for "Where is it?".** My proposal: half of the requests highlight within 6 seconds. We measure in stage 1 and decide then whether a speed-up task is needed.
5. **Permission across sites.** Needed before stage 2.
