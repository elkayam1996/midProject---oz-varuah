# Roadmap

**Status: approved on 14 December 2026.** Nothing in a stage is built until you approve it. Stages 1b and 1c were added the same day, after a review of the architecture, and approved by you.

The product is described in [product-direction.md](product-direction.md). This file says in what order we build it, what each stage reuses, what each stage adds, and what code we remove.

## Where the project stands today

What already works:

- The extension captures the page: a picture of it and a list of the things on it (headings, text, buttons, links, fields).
- One AI call (the Agent) reads that and decides what the user asked for. Every new request (except one that carries feedback about a preview) is first tried with a shorter call that holds the request and only the names of the things on the page, with no picture. Pictures are shared when that list is not enough.
- It can change how a page looks with checked code, show a preview, and undo it.
- It can describe a page, and move keyboard focus to a control.
- It can answer "Where is it?": find an item anywhere on the part of the page it can read, scroll to it, dim the rest, outline it, enlarge it when there is room, and say where it is.
- The user can speak a request and hear the answer.
- After the user allows a site once, it works on every page of that site with no toolbar click.
- It remembers the conversation on one website, so a follow-up question works.
- "Show it again" highlights the last found item again, on the page where it was found.

What each feature still needs:

| Feature | What exists today | What is missing |
|---|---|---|
| 1. "Where is it?" | Finds an item on screen or elsewhere on the page, scrolls to it, highlights it, enlarges it when there is room, and says where it is. Answers follow-up questions on the same website, and shows the item again on its page. | Items in folded menus, frames and web components are not found. Follow-ups that ask to change an item are weak. |
| 2. "What just happened?" | Nothing watches the page after an answer. | Notice what changed after a click and say it. |
| 3. "Walk me through it." | Nothing. | A list of steps, one step shown at a time, a check before sending. |
| 4. "Make this work for my eyes." | Page changes on request, checked, with undo. No eyesight profile. | Describe your eyesight once. One button per page. Contrast checks. Words where only color carries meaning. |
| 5. "Same way every time." | Nothing is remembered between visits. | Remember each site and task. Re-check when the site changes. |

Speed today: in the 15 December 2026 check of stage 1b on real sites, the median time to the highlight over ten "Where is it?" requests, each sent once, was 2.9 seconds (fastest 1.5, slowest 12.4), and 5 of the 10 were highlighted within 3 seconds. Source: [results](research/2026-12-15-fast-answers-live-check.md). Before stage 1b, the median in [stage 1's check](research/2026-12-15-where-is-it-live-check.md) was 7.3 seconds. Earlier, in the run of 13 December with other kinds of requests, half answered within 5.7 seconds (fastest 2.9, slowest 23.6). Source: [beta real-site regression evidence](research/evidence/2026-12-13-beta-real-site-regression.json). Four minutes is only the cut-off after which a request is cancelled. In the stage 1 demo of 14 December, a "Where is it?" answer took 5.3 to 14.5 seconds. A trial the same day showed that sending a short text list instead of pictures brings the AI call from 4 to 12 seconds down to about 1.3. Stage 1b built that.

Memory today: the helper remembers the conversation of a tab while it stays on one website. It asks once per site, and then needs no toolbar click there. A different website starts a new conversation, for now. It is all forgotten when the tab or the browser is closed.

Measured on 16 December 2026 on 5 real sites: no toolbar click was needed on any of them; the follow-up question was answered correctly on 4 of 5 (the target exactly, and one of the four is arguable); "Show it again" highlighted the same item in 9 of 10 tries (the tenth could not be tried) and never a different one. Source: [results](research/2026-12-16-stay-and-remember-live-check.md).

## Known weak spots

Recorded on 15 and 16 December 2026. None of these is fixed yet.

**Safety. Fix before use on banking, health or government sites:**

- On a button that can also be typed in (an unusual kind of page part), the typed text becomes the button's name and is sent to the AI.
- The local services do not check who is calling. Any website open while they run could spend AI calls through them. It cannot read the answers.

**Finding things:**

- A page that repeats a link's name, for example in its header and footer, can send a request down the slow route: 9 to 12 seconds, with Chrome's debugging bar.
- Large pages are slower. ynet took about 4.5 seconds in the 15 December check. The highlight step was made faster afterwards; the total time has not been measured again.
- Items inside frames and web components are not found.
- Items inside a folded menu (behind a "Menu" button) are not found, and the helper does not point to the menu. This matters for people who zoom, because a zoomed page folds its menus.
- Follow-ups that ask to change the item just shown ("Make it bigger", "click it") are weak.
- A request that took the slow route on a very long Wikipedia page crashed the tab. This was seen before stage 1c.

**What the user sees:**

- Hebrew requests get an English answer.
- A box that opens after the outline is shown is not noticed.
- The name card can cover the text just below the item.
- "Move focus" refuses an item that is partly off the screen.
- A name that is really page code, longer than 80 characters, can still be shown.
- The rule that scrolls an item out from under a fixed bar was checked on a test page only.
- On apnews.com a donation banner can cover most of a highlight, while the panel says the item is highlighted.
- The "Task:" line shows only the first question. An answer to a later question can then look wrong.
- "Start new request" during a preview keeps the page change. Only "Undo preview" is left to remove it.

## The stages

| Stage | What | State |
|---|---|---|
| 0 | Remove the old unused code path | Done, 14 December 2026 |
| 1 | "Where is it?" | Done, 15 December 2026 |
| 1b | Fast answers | Done, 15 December 2026. You decided that requests 9 and 10 do not count as wrong items |
| – | Try it with real people | Not now: there is nobody to show it to yet. Maybe after stage 3 |
| 1c | Stay and remember | Done, 16 December 2026, as far as the measured targets go. The follow-up target was met with no margin and rests on one arguable answer. Some hand checks were not tried |
| – | Design safety for sensitive sites | Postponed for the demo. Needed before anyone uses the helper on their own accounts |
| 2 | "What just happened?" | Outlined below |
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

The detailed plan for stages 0 and 1 is [2026-12-14-where-is-it.md](superpowers/plans/2026-12-14-where-is-it.md). Stages 1b and 1c share one design, [fast answers and task memory](superpowers/specs/2026-12-14-fast-answers-and-task-memory-design.md), and have one detailed plan each: [fast answers](superpowers/plans/2026-12-14-fast-answers.md) and [stay and remember](superpowers/plans/2026-12-14-stay-and-remember.md). Each later stage gets its own detailed plan when we reach it, because each one depends on what we learn from the stage before.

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
- **Done:** 15 December 2026. The right item was highlighted in 9 of 10 requests (two of the nine are arguable), with a median of 7.3 seconds to the highlight. Only 4 of the 10 requests ended with the item enlarged. See the [results](research/2026-12-15-where-is-it-live-check.md).

### Stage 1b. Fast answers

- **Goal:** a "Where is it?" request is highlighted within about 3 seconds. Stage 1's 15 December median was 7.3 seconds.
- **What the user sees:** the same answer and the same highlight as in stage 1, much sooner, and no debugger bar from Chrome.
- **How:** the extension first sends the AI only a short list of the names of the things on the page, with no picture. If the AI answers that the item is not in the list, or that the request is not a find request, the helper does what it does today, with pictures.
- **What we reuse:** the page scan, and stage 1's confirmation of the exact element, highlight and panel text.
- **What we build:** the short list in the page, one small route in the Agent service that keeps nothing afterwards, and the panel step that tries it first.
- **Rules it keeps:** the name shown to the user comes from the page, never from the AI. Nothing is highlighted unless Chrome confirms the exact element.
- **First step:** measure how long the short list takes to build on the 7 real sites, and check that requests which are not find requests are recognised. If either fails, stop and report.
- **Done when:** on 10 requests across 5 real sites the right item is highlighted at least 8 times and never a wrong one, half of the requests are highlighted within 3 seconds, and no debugger bar appears on the fast path.
- **Plan:** [2026-12-14-fast-answers.md](superpowers/plans/2026-12-14-fast-answers.md).
- **Done, 15 December 2026.** You decided that requests 9 and 10 do not count as wrong items, because the right item was named and the panel says what to do. The right item was named in 10 of 10 requests and was highlighted and visible in 8 of 10: on requests 9 and 10 it could not be seen behind the site's own box, although the panel said something was covering it. After that check the helper was changed so that a covered item is no longer outlined: the panel says "It's under the site's message. Close the message, then ask again." on any page (checked again on AP News and spiegel.de; you decided it settles requests 9 and 10). No wrong item was named. 5 of 10 were highlighted within 3 seconds (median 2.9), and no debugger bar appeared on the 8 answered by the quick path. If "never a wrong one" were applied to what the person can see, 9 and 10 would be two wrong items and that target would be missed; you decided they are not. Two requests fell back to the full request because the page repeats a link's name. See the [results](research/2026-12-15-fast-answers-live-check.md).

### Try it with real people (later)

**Decided on 15 December 2026:** there is nobody with poor eyesight to show it to yet. Maybe after stage 3. The reasons for doing it stay below.

Nobody with poor eyesight has tried this idea yet. Stage 1 is the first thing a person can try in five minutes. I recommend showing it to two or three people before building stages 3 to 5, because their reaction may change the order. I now recommend doing it after stage 1b, which is built: the median time to the highlight in its 15 December check was 2.9 seconds. This is your decision.

### Stage 1c. Stay and remember

- **Goal:** the helper stays with the user across clicks and pages, and remembers the conversation.
- **What the user sees:**
  1. The first time on a site, Chrome asks once to allow the helper there. After that no toolbar click is needed on that site.
  2. A follow-up such as "and where do I pick the day?" or "no, the other one" works after a click and on the next page of the same website.
  3. "Show it again" highlights the last found item again, also after the page reloaded. It is offered only on the page where the item was found.
  4. A different website starts a new conversation, for now. On a site that is not allowed yet, the panel names it and offers "Allow on this site".
  5. "Stop helping on this site" removes the access. "Start new request" ends the conversation.
- **What we build:** the per-site access; a conversation record per tab, kept in the browser, whose last 6 entries go with every request; a lasting description of a found item and fixed code that finds it again; the three buttons and one line naming the task.
- **Rules it keeps:** nothing of the helper runs while its panel is closed. Nothing is sent to the AI without a request from the user. "Show it again" never picks between two items that both match. The record holds words only: no picture and nothing the user typed into a page. The Agent service keeps nothing between requests.
- **Chrome permission:** the helper gets Chrome's `tabs` permission, so it can see which site a tab moved to. Chrome then warns at install that the extension can read the browsing history. Through this permission the helper sees addresses and titles only, never page content. It uses them to offer "Allow on this site", to notice a move to another website or page, and to name the pages of the conversation.
- **Done when,** on 5 real sites: a conversation of three questions across two pages needs no toolbar click; a follow-up that depends on the earlier answer is right on at least 4 sites; "Show it again" after a reload highlights the same item in at least 8 of 10 tries and never a different one; on a site that is not allowed, "Allow on this site" appears and nothing is read before it is pressed (this last part was changed on 16 December).
- **Plan:** [2026-12-14-stay-and-remember.md](superpowers/plans/2026-12-14-stay-and-remember.md).
- **Done, 16 December 2026, as far as the measured targets go.** On 5 real sites: no toolbar click on 5 of 5. The follow-up was right on 4 of 5. That is the target exactly, with no margin, and one of the four is arguable: on gov.uk the helper showed the "Passports" topic link, not the more direct "Apply online for a UK passport" link. The one that failed was "Make it bigger" on apnews.com. "Show it again" highlighted the same item in 9 of 10 tries and never a different one; the tenth could not be tried because apnews.com asked to verify a human. The button was hidden on other pages on 5 of 5 sites. On a site that was not allowed, 5 of 5 offered "Allow on this site" and read nothing. In your checks by hand, these were not tried: allowing after first saying no, opening the site in a new tab after "Stop helping", and Chrome's "On click" setting. Whether the "not allowed" note shows after a no was not confirmed. See the [results](research/2026-12-16-stay-and-remember-live-check.md).

### Design safety for sensitive sites (postponed)

**Decided on 15 December 2026:** no safety rules for now; everything is allowed for the demo. Stage 2 does not wait for this. The protections that are already built stay as they are. Demonstrations use public pages or test accounts. This design is still needed before anyone uses the helper on their own bank, health or government account.

The product document says the helper must be safe on banking, health and government sites, and that this is not designed yet. Stages 1 to 1c keep today's protections: the user allows each site once, private fields are hidden before anything is sent, the helper sends only when the user asks, and it does not click or type. Stage 2 is the first stage where the helper sends to the AI by itself, and stages 3 and 5 read more and remember more. So this needs a short design session before real use. No code.

### Stage 2. "What just happened?"

- **Goal:** after the user clicks something, the helper says what changed.
- **What the user sees:** they press "Send" on a form. The panel shows and says "The phone number is missing", or "Your appointment is booked for Thursday 9:20".
- **What we reuse:** the page map and its rules for hiding private fields, the voice output, and stage 1c's conversation record, where each change becomes one entry. What the watcher reports is already fixed in section 2.4 of the [design](superpowers/specs/2026-12-14-fast-answers-and-task-memory-design.md).
- **What we build:**
  1. A page watcher. After a real click or form submit by the user, it collects what changed for a short time: new messages, error text next to fields, opened dialogs, a new page address or title.
  2. A short summary. When there is exactly one clear message, it is shown as written, with no AI call. Otherwise one Agent call turns the changes into one or two sentences, and may only use text that is really on the page.
  3. Panel output: shown and spoken automatically, with a switch to turn the speaking off.
- **Solved before this stage:** the extension used to lose access to a tab when the page moved to a different site. Stage 1c lets the user allow each site once, and allow a new site with one button.
- **When the helper may ask the AI by itself (chosen on 14 December 2026):** only while a task is running. A task runs from the user's first request until "Start new request", moving to a different website, closing the tab or closing the browser. During a task, the summary in point 2 may be sent without a new request. Outside a task, nothing is sent unless the user asks.
- **Limits that hold in every case:**
  1. Nothing happens while the panel is closed, and only on sites the user allowed.
  2. It sends only after the user's own click or form send. Never on a timer, and never because the page changed by itself.
  3. It sends only the texts that changed. Never a picture, never anything the user typed, and private fields stay hidden.
  4. When a message can be shown as written, the AI is not asked.
  5. The panel shows that the helper is following the task, with one button that stops it.
  6. The text shown before the first send says that the helper also sends what changed after the user's clicks during a task.
- **Known risk, accepted for the demo:** texts after a click can be private, for example a transfer confirmation. The sensitive-site design above is postponed.
- **Done when:** on 5 real forms it names the missing field after a failed send, and reads the confirmation after a successful one.

### Stage 3. "Walk me through it."

- **Goal:** guide a task one step at a time, and check everything before it is sent.
- **What the user sees:** "Step 2 of 3: pick a day", with that field highlighted. When they have done it, the next step appears. Before the last button, a summary of what will be sent and a list of anything missing.
- **What we reuse:** the highlight from stage 1 shows each step. The watcher from stage 2 notices when a step is done. Stage 1c's conversation record holds the steps, and its "find again" code finds each step's item when its turn comes.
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
- **What we reuse:** the checked page change from stage 4, the steps from stage 3, and stage 1c's lasting item descriptions and "find again" code.
- **What we build:** memory per site on the user's computer; a re-check before anything remembered is used again; a fresh request when the re-check fails; a "Forget this site" button and a list of remembered sites.
- **Needs:** the per-site permission from stage 1c. The sensitive-site design is postponed for the demo.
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

## Recommended by the architecture review, not decided

The review of 14 December 2026 found four changes the architecture needs. Two became stages 1b and 1c. The other two are recorded here so they are not lost; neither has a design or your decision yet.

| What | Why | When it is needed |
|---|---|---|
| Stop depending on two Chrome permissions. `debugger` is used for every picture and shows a debugging bar. `userScripts` is needed for every general page change, and the user must switch it on in Chrome's settings. The proposal: the Programmer writes a described change (style rules and a short fixed list of operations) that the extension's own code applies. | An older person with poor eyesight will not switch on a developer setting, and both permissions are hard to justify on banking sites and in Chrome Web Store review. | Before stage 4 |
| Make content inside frames and web components visible to the helper. Today it is masked and not listed. | Booking widgets, payment forms and cookie messages are often built that way. | Before stage 3 |

Smaller points from the same review:

- The Agent service keeps its work in one process's memory, and the extension only talks to `127.0.0.1`. Fine for now; needed before anyone installs the helper themselves.
- `services/agent/context_workflow.py` is about 2,500 lines, mostly for page changes and the older planning path. New features get their own small modules, as stage 1b does.
- For finding and for step-by-step help, "checked" means today that the element exists, not that it is the right one. That needs a decision before stage 3.

## Decided

- **The look of on-page help.** Approved on 14 December 2026: [help-style-preview.html](design/help-style-preview.html).
- **Speed target for "Where is it?".** 14 December 2026: half of the requests are highlighted within 3 seconds. Stage 1b built and measured it: 5 of 10 on 15 December 2026.
- **Permission across sites.** 14 December 2026: Chrome asks once per site. The helper may see the address of every tab (Chrome's `tabs` permission), so it can offer the button on a new site.
- **Conversation.** 14 December 2026: the helper remembers the conversation of a tab until "Start new request", closing the tab or closing the browser. The panel shows only the latest answer and one line naming the task.
- **A new website starts a new conversation.** 16 December 2026, for now. "Continue here" was removed; "Allow on this site" stays.
- **"Show it again".** 16 December 2026: it works only on the page where the item was found.
- **When the helper may ask the AI by itself.** 14 December 2026: you asked me to choose. I chose: only while a task is running, with the limits listed in stage 2. The other options were a switch per site, and always while the panel is open. That moved the sensitive-site design to before stage 2; on 15 December you postponed it.
- **Safety rules for sensitive sites.** 15 December 2026: none for now, everything is allowed for the demo. What is already built stays.
- **Try-out with real people.** 15 December 2026: not yet, there is nobody to show it to. Maybe after stage 3.
- **The panel's look.** 14 December 2026: the panel's buttons and layout will be redesigned later into one coherent design. Until then, stages add controls plainly and do no layout work.

## Decisions I need from you

1. **Build order.** The roadmap uses the order proposed in the product document. Is it right?
2. **First user.** Proposed: an older person whose sight is getting worse. Still not confirmed. It affects the wording and the default sizes.
3. **The two recommended changes above** (the two Chrome permissions, and frames). Whether and when to design them.
