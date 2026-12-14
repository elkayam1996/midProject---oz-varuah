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

## Still open

- **First user.** Proposed: an older person whose sight is getting worse. Not confirmed.
- **Build order.** Proposed: 1 "Where is it?", 2 "What just happened?", 3 "Walk me through it", 4 "Make this work for my eyes", 5 "Same way every time". Not confirmed.
- **Speed.** A request may take up to four minutes today. "Where is it?" needs an answer within seconds.
- **Sensitive sites.** How the helper stays safe there is not designed yet.
- **User evidence.** No one with poor eyesight has tried this idea yet.

## Background

[Vision needs and tool gaps](research/2026-12-14-vision-needs-and-tool-gaps.md) holds the research. Its recommended product, a page fixer, was rejected. Its evidence and tool checks still apply.
