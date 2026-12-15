# Product direction

Decided on 14 December 2026. This is the center of the project. Where an older document describes a different product goal, this one wins.

## The product

A helper inside the browser that gets a person with poor eyesight through any task, on any website, by themselves, without calling someone for help.

It is a browser extension. Behind it are three AI roles on Amazon Bedrock: an agent, a programmer and validators.

## The five features

1. **"Where is it?"** The user says what they are looking for. The helper finds it on the page and brings it into view, large and clear.
   *Example: "Where do I book an appointment?" The right button is highlighted and enlarged.*
2. **"Walk me through it."** The helper guides the user through a task one step at a time, and checks everything before it is sent.
   *Example: "Step 2 of 3: pick a day."*
3. **"What just happened?"** After every click, the helper shows and says what changed on the page.
   *Example: "Your appointment is booked for Thursday 9:20," or "The phone number is missing."*
4. **"Make this work for my eyes."** The page is adjusted to the user's eyesight: readable text, better contrast, less glare, and words added where only color carries the meaning. The user describes their eyesight once, for every site.
   *Example: grey text turns dark. Red and green seats get the labels "taken" and "free."*
5. **"Same way every time."** The helper remembers each site and each task. If the site changes, it notices and adjusts.
   *Example: "Book my eye doctor" takes two steps on the next visit.*

## Where the help appears

On the real page. Everything else dims, and the next step is enlarged where it already is. A clean, separate view is used only for very crowded pages.

## Rules

- **The user stays in control.** The helper never clicks or types without asking first.
- **Every change is checked** before the user relies on it.
- **It must be safe on sensitive sites,** such as banking, health and government.

## What it is not

- Not a zoom tool. Browsers already do that.
- Not a robot that does the task for the user.
- Not an accessibility menu for one website.

## Decided after the architecture review (14 December 2026)

- **The helper remembers the conversation.** Within one task it keeps what was asked, what it answered and what it found, across clicks and pages of one website. A follow-up such as "and where do I pick the day?" works on the next page. It forgets when the user presses "Start new request", moves to a different website (decided on 16 December 2026, for now), closes the tab or closes the browser. Asking another question does not make it forget. Remembering between visits is feature 5.
- **Site access is asked once per site.** After that the helper stays on that site while its panel is open. It may see the address of every tab, so it can offer "Allow on this site" on a new site and notice that the website changed.
- **Speed target.** Half of the "Where is it?" requests are highlighted within 3 seconds.
- **When the helper may ask the AI by itself.** Only while a task is running: from the user's first request until "Start new request", moving to a different website, closing the tab or closing the browser. Then it may send what changed after the user's own click, and only the texts that changed. Outside a task it sends only when the user asks. The limits are in the [roadmap](roadmap.md), stage 2. The user left this choice to the planner.
- **The panel's look** will be redesigned later into one coherent design.
- **"Show it again"** works only on the page where the item was found (16 December 2026).
- **Measured on 16 December 2026** on 5 real sites, with stage 1c built: no toolbar click was needed; a follow-up question was answered correctly on 4 of 5 sites (the target exactly, and one of the four is arguable); "Show it again" highlighted the same item in 9 of 10 tries (the tenth could not be tried) and never a different one; a site that was not allowed was not read on 5 of 5. See the [results](research/2026-12-16-stay-and-remember-live-check.md).

The design is [fast answers and task memory](superpowers/specs/2026-12-14-fast-answers-and-task-memory-design.md). The build order is in the [roadmap](roadmap.md), stages 1b and 1c.

## Still open

- **First user.** Proposed: an older person whose sight is getting worse. Not confirmed.
- **Build order.** Proposed: 1 "Where is it?", 2 "What just happened?", 3 "Walk me through it", 4 "Make this work for my eyes", 5 "Same way every time". Not confirmed.
- **Speed.** Measured on 15 December 2026 on 5 real sites, with stage 1b built: over ten requests, each sent once, the median time to the highlight was 2.9 seconds (fastest 1.5, slowest 12.4), and 5 of the 10 were highlighted within 3 seconds. See the [results](research/2026-12-15-fast-answers-live-check.md). The agreed target, 3 seconds for half of the requests, was met with none to spare; on the two largest pages of the check (ynet and AP News) no request was within 3 seconds.
- **Sensitive sites.** How the helper stays safe there is not designed yet. The user postponed it on 15 December 2026: everything is allowed for the demo. It is needed before anyone uses the helper on their own accounts.
- **User evidence.** No one with poor eyesight has tried this idea yet.

## Background

[Vision needs and tool gaps](research/2026-12-14-vision-needs-and-tool-gaps.md) holds the research. Its recommended product, a page fixer, was rejected. Its evidence and tool checks still apply.
